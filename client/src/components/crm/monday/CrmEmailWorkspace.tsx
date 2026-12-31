import { useEffect, useMemo, useRef, useState } from "react";
import {
  CRM_EMAIL_MERGE_FIELDS,
  CRM_SMTP_PRESETS,
  applyCrmMergeFields,
  type CrmEmailProvider,
  type PublicAffiliateEmailSettings,
} from "@shared/crmMailbox";
import {
  ADMIN_CRM_SENDER_PROFILE,
  crmFormLetterMergeFields,
  crmFormLettersForRole,
  fillCrmFormLetter,
  composeHasTypedText,
  type CrmFormLetter,
  type CrmFormLetterRole,
  type CrmSenderProfile,
} from "@shared/crmFormLetters";
import { CRM_STAGES, CRM_STAGE_LABELS, type CrmStage } from "@shared/crm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCrmFormLetterContext } from "@/lib/crmFormLetterContext";
import { trpc } from "@/lib/trpc";
import { useAffiliateEmailSettingsProcedures, type AffiliateDomainRecordCheck } from "@/lib/affiliateEmailSettingsProcedures";
import { CrmSenderStatus } from "@/components/crm/monday/CrmSenderStatus";
import { toast } from "sonner";
import { useAdminCopy } from "@/hooks/useAdminCopy";


export type MailboxRow = {
  kind: "sent" | "draft";
  id: number;
  dealId: number | null;
  toEmail: string;
  subject: string;
  body: string;
  at: string | Date;
  title: string;
  stage: string | null;
  contactName: string | null;
};

export type EmailContact = {
  id: number;
  title: string;
  contactName: string | null;
  contactEmail: string | null;
  stage: string;
  estimatedValue?: string | number | null;
};

export type EmailTemplateRow = { id: number; name: string; subject: string; bodyHtml: string; affiliateId?: number | null };

export type EmailConnectionRow = {
  affiliateId: number;
  storeName: string;
  publicEmail: string;
  connected: boolean;
  provider: string | null;
  fromName: string;
  replyTo: string;
  smtpUser: string;
  enabled: boolean;
  hasPassword: boolean;
  lastTestOk: boolean | null;
};

export type EmailPrefill = {
  dealId: number;
  to?: string;
  contactName?: string;
  dealTitle?: string;
  estimatedValue?: string;
  stage?: string;
  designLink?: string;
  quoteLink?: string;
  storeName?: string;
};

type SetupDraft = {
  provider: CrmEmailProvider;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  fromName: string;
  replyTo: string;
  signatureHtml: string;
  enabled: boolean;
};

const emptySetup = (): SetupDraft => ({
  provider: "gmail",
  smtpHost: CRM_SMTP_PRESETS.gmail.host,
  smtpPort: CRM_SMTP_PRESETS.gmail.port,
  smtpUser: "",
  smtpPass: "",
  smtpFrom: "",
  fromName: "",
  replyTo: "",
  signatureHtml: "",
  enabled: true,
});

export function CrmEmailWorkspaceView({
  audience,
  contacts,
  mailbox,
  templates,
  settings,
  connections,
  prefill,
  setupInitiallyOpen = false,
  senderRole,
  senderProfile,
  senderUnavailable = false,
  hasOwnDomain = false,
  domainRecords = null,
  onSend,
  onSaveDraft,
  onDeleteDraft,
  onSaveSetup,
  onTestSetup,
  onSaveTemplate,
  onDeleteTemplate,
}: {
  audience: "affiliate" | "admin";
  contacts: EmailContact[];
  mailbox: MailboxRow[];
  templates: EmailTemplateRow[];
  settings: PublicAffiliateEmailSettings | null;
  connections: EmailConnectionRow[];
  prefill: EmailPrefill | null;
  setupInitiallyOpen?: boolean;
  /** Picks which form-letter set the one-click picker offers. */
  senderRole?: CrmFormLetterRole;
  /** Company, location, and contact details the letter introduces. */
  senderProfile?: CrmSenderProfile | null;
  /** The sender settings could not be read (pending database update). */
  senderUnavailable?: boolean;
  /** The store has its own domain (Domain Setup). */
  hasOwnDomain?: boolean;
  /** Read-only DNS check result for the store's mail domain. */
  domainRecords?: AffiliateDomainRecordCheck | null;
  onSend: (input: { dealId: number; to: string; subject: string; body: string; html: string; draftId?: number }) => Promise<void>;
  onSaveDraft: (input: { id?: number; dealId: number | null; toEmail: string; subject: string; bodyHtml: string }) => Promise<void>;
  onDeleteDraft: (id: number) => Promise<void>;
  onSaveSetup: (input: SetupDraft) => Promise<void>;
  onTestSetup: (input: SetupDraft & { to: string }) => Promise<void>;
  onSaveTemplate: (input: { id?: number; name: string; subject: string; bodyHtml: string }) => Promise<void>;
  onDeleteTemplate: (id: number) => Promise<void>;
}) {
  const { tx } = useAdminCopy();
  const [setupOpen, setSetupOpen] = useState(setupInitiallyOpen);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [status, setStatus] = useState<"all" | "sent" | "draft">("all");
  const [stage, setStage] = useState<"all" | CrmStage>("all");
  const [dealFilter, setDealFilter] = useState<string>("all");
  const [draftId, setDraftId] = useState<number | undefined>();
  const [dealId, setDealId] = useState<number | "">("");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [setup, setSetup] = useState<SetupDraft>(emptySetup);
  const [testTo, setTestTo] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [editingTemplateId, setEditingTemplateId] = useState<number | undefined>();
  const [pendingFill, setPendingFill] = useState<{ name: string; apply: () => void } | null>(null);
  const [letterPickerOpen, setLetterPickerOpen] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  // The body as it was last written programmatically (greeting, saved draft, or
  // a letter). Text equal to this is nothing to lose, so replacing it does not
  // need a confirmation.
  const baselineBodyRef = useRef("");
  const role: CrmFormLetterRole = senderRole ?? (audience === "affiliate" ? "affiliate" : "admin");

  useEffect(() => {
    if (!settings) return;
    setSetup((current) => ({
      ...current,
      provider: (CRM_SMTP_PRESETS[settings.provider as CrmEmailProvider] ? settings.provider : "custom") as CrmEmailProvider,
      smtpHost: settings.smtpHost,
      smtpPort: settings.smtpPort,
      smtpUser: settings.smtpUser,
      smtpFrom: settings.smtpFrom,
      fromName: settings.fromName,
      replyTo: settings.replyTo,
      signatureHtml: settings.signatureHtml,
      enabled: settings.enabled,
      smtpPass: "",
    }));
  }, [settings]);

  useEffect(() => {
    if (!prefill) return;
    setDealId(prefill.dealId);
    setTo(prefill.to ?? "");
    setSubject("");
    if (editorRef.current) {
      editorRef.current.innerHTML = prefill.contactName ? `<p>Hi ${prefill.contactName},</p>` : "";
    }
    baselineBodyRef.current = editorRef.current?.innerText ?? "";
  }, [prefill]);

  const selected = contacts.find((contact) => contact.id === dealId);
  const mergeFields = {
    contactName: selected?.contactName || prefill?.contactName || "",
    contactEmail: to,
    dealTitle: selected?.title || prefill?.dealTitle || "",
    storeName: prefill?.storeName || "Old Guys Cabinetry",
    estimatedValue: selected?.estimatedValue != null ? String(selected.estimatedValue) : prefill?.estimatedValue || "",
    stage: selected?.stage || prefill?.stage || "",
    designLink: prefill?.designLink || "",
    quoteLink: prefill?.quoteLink || "",
    signature: setup.signatureHtml,
  };
  const formLetters = crmFormLettersForRole(role);
  const letterMergeFields = crmFormLetterMergeFields({
    role,
    profile: senderProfile ?? (role === "admin" ? ADMIN_CRM_SENDER_PROFILE : null),
    deal: mergeFields,
  });

  const visibleMail = useMemo(() => mailbox.filter((row) => {
    if (status !== "all" && row.kind !== status) return false;
    if (stage !== "all" && row.stage !== stage) return false;
    if (dealFilter !== "all" && String(row.dealId ?? "") !== dealFilter) return false;
    return true;
  }), [mailbox, status, stage, dealFilter]);

  function html() {
    return editorRef.current?.innerHTML ?? "";
  }

  function insertHtml(snippet: string) {
    editorRef.current?.focus();
    document.execCommand("insertHTML", false, snippet);
  }

  function writeTemplate(subjectTemplate: string, bodyTemplate: string) {
    setSubject(applyCrmMergeFields(subjectTemplate, mergeFields));
    if (editorRef.current) editorRef.current.innerHTML = applyCrmMergeFields(bodyTemplate, mergeFields);
    baselineBodyRef.current = editorRef.current?.innerText ?? "";
    setPendingFill(null);
  }

  /** Saved templates replace the subject and body too, so they confirm the same way. */
  function applyTemplate(name: string, subjectTemplate: string, bodyTemplate: string) {
    if (!composeHasTypedText({ subject, bodyText: editorRef.current?.innerText ?? "", baselineBodyText: baselineBodyRef.current })) {
      writeTemplate(subjectTemplate, bodyTemplate);
      return;
    }
    setPendingFill({ name, apply: () => writeTemplate(subjectTemplate, bodyTemplate) });
  }

  function writeFormLetter(letter: CrmFormLetter) {
    const filled = fillCrmFormLetter(letter, letterMergeFields);
    setSubject(filled.subject);
    if (editorRef.current) editorRef.current.innerHTML = filled.bodyHtml;
    baselineBodyRef.current = editorRef.current?.innerText ?? "";
    setLetterPickerOpen(false);
    setPendingFill(null);
  }

  /**
   * A picked letter replaces the subject and body. If the user already typed
   * something, ask first. Nothing is ever sent from here.
   */
  function chooseFormLetter(letter: CrmFormLetter) {
    if (!composeHasTypedText({ subject, bodyText: editorRef.current?.innerText ?? "", baselineBodyText: baselineBodyRef.current })) {
      writeFormLetter(letter);
      return;
    }
    setPendingFill({ name: letter.name, apply: () => writeFormLetter(letter) });
  }

  return (
    <div className="space-y-4" data-testid="crm-email-workspace">
      {audience === "affiliate" ? (
        <CrmSenderStatus settings={settings} unavailable={senderUnavailable} records={domainRecords} hasOwnDomain={hasOwnDomain} />
      ) : null}
      <section className="rounded-xl border border-slate-200 bg-white">
        <button className="flex w-full items-center justify-between px-4 py-3 text-left" onClick={() => setSetupOpen((open) => !open)}>
          <span>
            <span className="block text-sm font-semibold text-[#1a2b4a]">{tx("Email setup")}</span>
            <span className="text-xs text-slate-500">
              {audience === "affiliate"
                ? (settings?.connected ? tx("Connected via {0}", { "0": settings.provider }) : tx("Not connected — CRM mail falls back to Old Guys Cabinetry"))
                : tx("Affiliate connection status. Passwords stay on the server.")}
            </span>
          </span>
          <span className="text-xs text-[#c9a227]">{setupOpen ? tx("Hide") : tx("Show")}</span>
        </button>
        {setupOpen && (
          <div className="border-t border-slate-100 px-4 py-4">
            {audience === "affiliate" ? (
              <div className="grid gap-3 md:grid-cols-2">
                <label className="text-xs font-medium text-slate-600">{tx("Provider")}
                  <select className="mt-1 w-full rounded-md border px-2 py-2 text-sm" value={setup.provider} onChange={(event) => {
                    const provider = event.target.value as CrmEmailProvider;
                    const preset = CRM_SMTP_PRESETS[provider];
                    setSetup((current) => ({ ...current, provider, smtpHost: preset.host || current.smtpHost, smtpPort: preset.port }));
                  }}>
                    {Object.entries(CRM_SMTP_PRESETS).map(([key, preset]) => <option key={key} value={key}>{preset.label}</option>)}
                  </select>
                </label>
                <p className="text-xs text-slate-500 md:col-span-2">{CRM_SMTP_PRESETS[setup.provider].hint}</p>
                <Field label={tx("SMTP host")}><Input value={setup.smtpHost} onChange={(event) => setSetup({ ...setup, smtpHost: event.target.value })} /></Field>
                <Field label={tx("Port")}><Input type="number" value={setup.smtpPort} onChange={(event) => setSetup({ ...setup, smtpPort: Number(event.target.value) })} /></Field>
                <Field label={tx("Username")}><Input value={setup.smtpUser} onChange={(event) => setSetup({ ...setup, smtpUser: event.target.value })} autoComplete="off" /></Field>
                <Field label={settings?.hasPassword ? tx("Password (leave blank to keep saved)") : tx("Password")}>
                  <Input type="password" value={setup.smtpPass} onChange={(event) => setSetup({ ...setup, smtpPass: event.target.value })} autoComplete="new-password" />
                </Field>
                <Field label={tx("From address")}><Input value={setup.smtpFrom} onChange={(event) => setSetup({ ...setup, smtpFrom: event.target.value })} /></Field>
                <Field label={tx("From name")}><Input value={setup.fromName} onChange={(event) => setSetup({ ...setup, fromName: event.target.value })} /></Field>
                <Field label={tx("Reply-to")}><Input value={setup.replyTo} onChange={(event) => setSetup({ ...setup, replyTo: event.target.value })} /></Field>
                <label className="flex items-center gap-2 text-sm md:col-span-2">
                  <input type="checkbox" checked={setup.enabled} onChange={(event) => setSetup({ ...setup, enabled: event.target.checked })} />
                  {tx("Use this mailbox for CRM sends")}
                </label>
                <label className="text-xs font-medium text-slate-600 md:col-span-2">{tx("Signature")}
                  <textarea className="mt-1 min-h-20 w-full rounded-md border px-2 py-2 text-sm" value={setup.signatureHtml} onChange={(event) => setSetup({ ...setup, signatureHtml: event.target.value })} />
                </label>
                <div className="flex flex-wrap gap-2 md:col-span-2">
                  <Button type="button" onClick={() => onSaveSetup(setup)}>{tx("Save connection")}</Button>
                  <Input className="max-w-xs" placeholder={tx("Send test to")} value={testTo} onChange={(event) => setTestTo(event.target.value)} />
                  <Button type="button" variant="outline" onClick={() => onTestSetup({ ...setup, to: testTo })}>{tx("Send test")}</Button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-slate-500">
                    <tr><th className="py-1">{tx("Store")}</th><th>{tx("Status")}</th><th>{tx("Provider")}</th><th>{tx("Mailbox")}</th><th>{tx("Reply-to")}</th><th>{tx("Last test")}</th></tr>
                  </thead>
                  <tbody>
                    {connections.map((row) => (
                      <tr key={row.affiliateId} className="border-t">
                        <td className="py-2 font-medium">{row.storeName}</td>
                        <td>{row.connected ? tx("Connected") : tx("Platform fallback")}</td>
                        <td>{row.provider ?? "—"}</td>
                        <td>{row.smtpUser || "—"}</td>
                        <td>{row.replyTo || row.publicEmail}</td>
                        <td>{row.lastTestOk == null ? "—" : row.lastTestOk ? tx("OK") : tx("Failed")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-xs text-slate-500">{tx("House mail still uses Admin → Email Settings. Stored passwords are not shown.")}</p>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <aside className="rounded-xl border border-slate-200 bg-white">
          <div className="space-y-2 border-b border-slate-100 p-3">
            <select aria-label={tx("Mailbox status")} className="w-full rounded border px-2 py-1 text-xs" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}>
              <option value="all">{tx("Sent and drafts")}</option>
              <option value="sent">{tx("Sent")}</option>
              <option value="draft">{tx("Drafts")}</option>
            </select>
            <select aria-label={tx("Mailbox stage")} className="w-full rounded border px-2 py-1 text-xs" value={stage} onChange={(event) => setStage(event.target.value as typeof stage)}>
              <option value="all">{tx("All stages")}</option>
              {CRM_STAGES.map((item) => <option key={item} value={item}>{CRM_STAGE_LABELS[item].en}</option>)}
            </select>
            <select aria-label={tx("Mailbox deal")} className="w-full rounded border px-2 py-1 text-xs" value={dealFilter} onChange={(event) => setDealFilter(event.target.value)}>
              <option value="all">{tx("All deals")}</option>
              {contacts.map((contact) => <option key={contact.id} value={String(contact.id)}>{contact.contactName || contact.title}</option>)}
            </select>
          </div>
          <ul className="max-h-[28rem] overflow-y-auto">
            {visibleMail.length === 0 && <li className="p-3 text-xs text-slate-500">{tx("No messages in this view.")}</li>}
            {visibleMail.map((row) => (
              <li key={`${row.kind}-${row.id}`}>
                <button
                  className="w-full border-b border-slate-100 px-3 py-2 text-left hover:bg-amber-50"
                  onClick={() => {
                    if (row.kind === "draft") {
                      setDraftId(row.id);
                      setDealId(row.dealId ?? "");
                      setTo(row.toEmail);
                      setSubject(row.subject);
                      if (editorRef.current) editorRef.current.innerHTML = row.body;
                      baselineBodyRef.current = editorRef.current?.innerText ?? "";
                      setPendingFill(null);
                    }
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-1.5 text-[10px] font-semibold ${row.kind === "draft" ? "bg-slate-200 text-slate-700" : "bg-emerald-100 text-emerald-800"}`}>{row.kind}</span>
                    <span className="text-[10px] text-slate-400">{new Date(row.at).toLocaleDateString()}</span>
                  </div>
                  <div className="truncate text-sm font-medium text-[#1a2b4a]">{row.subject || tx("(no subject)")}</div>
                  <div className="truncate text-xs text-slate-500">{row.contactName || row.title} · {row.toEmail}</div>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <form className="space-y-3 rounded-xl border border-slate-200 bg-white p-4" onSubmit={async (event) => {
          event.preventDefault();
          if (dealId === "") { toast.error(tx("Choose a deal")); return; }
          const bodyHtml = html();
          const text = editorRef.current?.innerText?.trim() ?? "";
          await onSend({ dealId, to, subject, body: text || subject, html: bodyHtml, draftId });
          setDraftId(undefined);
        }}>
          <div className="flex flex-wrap gap-2">
            <select aria-label={tx("To")} className="min-w-48 flex-1 rounded border px-2 py-2 text-sm" value={to} onChange={(event) => {
              const contact = contacts.find((item) => item.contactEmail === event.target.value);
              setTo(event.target.value);
              if (contact) setDealId(contact.id);
            }}>
              <option value="">{tx("Choose a CRM contact")}</option>
              {contacts.map((contact) => <option key={contact.id} value={contact.contactEmail ?? ""}>{contact.contactName || contact.title} · {contact.contactEmail}</option>)}
            </select>
            <Input className="max-w-xs" placeholder={tx("Or type an email")} value={to} onChange={(event) => setTo(event.target.value)} aria-label={tx("Recipient email")} />
          </div>
          <Input placeholder={tx("Subject")} value={subject} onChange={(event) => setSubject(event.target.value)} aria-label={tx("Subject")} />
          <section className="rounded-lg border border-amber-200 bg-amber-50/60 p-2" aria-label={tx("Ready-made form letters")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#1a2b4a]">
                {tx("Form letters ·")} {role === "admin" ? tx("Old Guys Cabinetry") : role === "affiliate" ? tx("your store") : tx("your business")}
              </span>
              <Button type="button" size="sm" variant="outline" aria-expanded={letterPickerOpen} onClick={() => setLetterPickerOpen((open) => !open)}>
                {letterPickerOpen ? tx("Hide form letters") : tx("Insert a form letter")}
              </Button>
            </div>
            {letterPickerOpen && (
              <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label={tx("Form letters")}>
                {formLetters.map((letter) => (
                  <Button key={letter.key} type="button" size="sm" variant="outline" className="h-auto whitespace-normal py-1 text-left" data-testid={`crm-form-letter-${letter.key}`} onClick={() => chooseFormLetter(letter)}>
                    {letter.name}
                  </Button>
                ))}
              </div>
            )}
            {pendingFill && (
              <div className="mt-2 rounded-md border border-amber-300 bg-white p-2 text-xs" role="alertdialog" aria-label={tx("Replace the current email")}>
                <p className="text-slate-700">
                  {tx("Replace the subject and body with “")}{pendingFill.name}{tx("”? Your current text will be replaced. Nothing is sent until you press Send.")}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button type="button" size="sm" onClick={() => pendingFill.apply()}>{tx("Replace text")}</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setPendingFill(null)}>{tx("Keep my text")}</Button>
                </div>
              </div>
            )}
            <p className="mt-1 text-[11px] text-slate-500">{tx("Fills the subject and body for you to edit. [Brackets] are details only you know — fill them in before sending.")}</p>
          </section>
          <div className="flex flex-wrap gap-1">
            <EditorButton label={tx("Bold")} onClick={() => document.execCommand("bold")} />
            <EditorButton label={tx("Italic")} onClick={() => document.execCommand("italic")} />
            <EditorButton label={tx("Link")} onClick={() => {
              const url = window.prompt("Link URL");
              if (url) document.execCommand("createLink", false, url);
            }} />
            <EditorButton label={tx("Image")} onClick={() => {
              const url = window.prompt("Image URL");
              if (url) insertHtml(`<img src="${url.replace(/"/g, "")}" alt="" style="max-width:100%" />`);
            }} />
            {CRM_EMAIL_MERGE_FIELDS.map((field) => (
              <EditorButton key={field} label={tx("{{{0}}}", { "0": field })} onClick={() => insertHtml(`{{${field}}}`)} />
            ))}
            <EditorButton label={tx("Design link")} onClick={() => insertHtml(prefill?.designLink || "{{designLink}}")} />
            <EditorButton label={tx("Quote link")} onClick={() => insertHtml(prefill?.quoteLink || "{{quoteLink}}")} />
            <EditorButton label={tx("Signature")} onClick={() => insertHtml(setup.signatureHtml || "{{signature}}")} />
          </div>
          {templates.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{tx("Saved templates")}</span>
              {templates.map((template) => (
                <Button key={template.id} type="button" size="sm" variant="outline" data-testid={`crm-saved-template-${template.id}`} onClick={() => applyTemplate(template.name, template.subject, template.bodyHtml)}>{template.name}</Button>
              ))}
            </div>
          )}
          <div
            ref={editorRef}
            className="min-h-40 rounded-md border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#c9a227]"
            contentEditable
            role="textbox"
            aria-label={tx("Email body")}
            suppressContentEditableWarning
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit">{tx("Send")}</Button>
            <Button type="button" variant="outline" onClick={() => onSaveDraft({ id: draftId, dealId: dealId === "" ? null : dealId, toEmail: to, subject, bodyHtml: html() })}>{tx("Save draft")}</Button>
            {draftId != null && <Button type="button" variant="ghost" onClick={() => onDeleteDraft(draftId)}>{tx("Delete draft")}</Button>}
          </div>
          <p className="text-xs text-slate-500">{tx("Mail goes out only when you click Send. Affiliate deals use that store's mailbox, or Old Guys Cabinetry with the store name and public reply-to.")}</p>
        </form>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <button className="flex w-full items-center justify-between px-4 py-3 text-left" onClick={() => setTemplatesOpen((open) => !open)}>
          <span className="text-sm font-semibold text-[#1a2b4a]">{tx("Template manager")}</span>
          <span className="text-xs text-[#c9a227]">{templatesOpen ? tx("Hide") : tx("Show")}</span>
        </button>
        {templatesOpen && (
          <div className="space-y-3 border-t border-slate-100 px-4 py-3">
            <p className="text-xs text-slate-500">{tx("Follow-up, Quote ready, and Design ready are built in. Save your own copies below.")}</p>
            <div className="flex flex-wrap gap-2">
              <Input className="max-w-xs" placeholder={tx("Template name")} value={templateName} onChange={(event) => setTemplateName(event.target.value)} />
              <Button type="button" variant="outline" onClick={async () => {
                if (!templateName.trim()) return;
                await onSaveTemplate({ id: editingTemplateId, name: templateName.trim(), subject, bodyHtml: html() });
                setTemplateName("");
                setEditingTemplateId(undefined);
              }}>{editingTemplateId ? tx("Update template") : tx("Save template")}</Button>
            </div>
            <ul className="space-y-1">
              {templates.map((template) => (
                <li key={template.id} className="flex items-center justify-between gap-2 text-sm">
                  <button type="button" className="text-left hover:underline" onClick={() => { setEditingTemplateId(template.id); setTemplateName(template.name); applyTemplate(template.name, template.subject, template.bodyHtml); }}>{template.name}</button>
                  <button type="button" className="text-xs text-red-600" onClick={() => onDeleteTemplate(template.id)}>{tx("Delete")}</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="text-xs font-medium text-slate-600">{label}<div className="mt-1">{children}</div></label>;
}

function EditorButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="rounded border border-slate-200 px-2 py-1 text-[11px] text-[#1a2b4a] hover:bg-amber-50" onClick={onClick}>{label}</button>;
}

export function CrmEmailWorkspace({
  audience,
  showConnections = false,
  prefill,
}: {
  audience: "affiliate" | "admin";
  showConnections?: boolean;
  prefill: EmailPrefill | null;
}) {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const sender = useCrmFormLetterContext(audience);
  const contacts = trpc.crm.emailContacts.useQuery();
  const mailbox = trpc.crm.emailMailbox.list.useQuery();
  const templates = trpc.crm.emailTemplates.list.useQuery();
  const setup = trpc.crm.emailSetup.get.useQuery(undefined, { enabled: audience === "affiliate" });
  const connections = trpc.crm.emailSetup.connections.useQuery(undefined, { enabled: showConnections });
  const setupExtra = setup.data as { affiliateId?: number; customDomain?: string | null; unavailable?: boolean } | undefined;
  const senderApi = useAffiliateEmailSettingsProcedures();
  const domainRecords = senderApi.affiliateEmailSettings.domainRecords.useQuery(
    { affiliateId: setupExtra?.affiliateId ?? 0 },
    { enabled: audience === "affiliate" && (setupExtra?.affiliateId ?? 0) > 0 && !setupExtra?.unavailable, retry: false },
  );
  const send = trpc.crm.sendEmail.useMutation();
  const saveDraft = trpc.crm.emailDrafts.save.useMutation();
  const deleteDraft = trpc.crm.emailDrafts.remove.useMutation();
  const saveSetup = trpc.crm.emailSetup.save.useMutation();
  const testSetup = trpc.crm.emailSetup.testSend.useMutation();
  const saveTemplate = trpc.crm.emailTemplates.save.useMutation();
  const deleteTemplate = trpc.crm.emailTemplates.remove.useMutation();

  async function refresh() {
    await Promise.all([
      utils.crm.emailMailbox.list.invalidate(),
      utils.crm.emailDrafts.list.invalidate(),
      utils.crm.emailTemplates.list.invalidate(),
      utils.crm.board.invalidate(),
    ]);
  }

  return (
    <CrmEmailWorkspaceView
      audience={audience}
      contacts={(contacts.data ?? []) as EmailContact[]}
      mailbox={(mailbox.data ?? []) as MailboxRow[]}
      templates={(templates.data ?? []) as EmailTemplateRow[]}
      settings={setup.data?.settings ?? null}
      connections={(connections.data ?? []) as EmailConnectionRow[]}
      prefill={prefill}
      senderRole={sender.role}
      senderProfile={sender.profile}
      senderUnavailable={Boolean(setupExtra?.unavailable) || (audience === "affiliate" && setup.isError)}
      hasOwnDomain={Boolean(setupExtra?.customDomain)}
      domainRecords={domainRecords.data ?? null}
      onSend={async (input) => {
        await send.mutateAsync(input);
        toast.success(tx("Email sent"));
        await refresh();
      }}
      onSaveDraft={async (input) => {
        await saveDraft.mutateAsync(input);
        toast.success(tx("Draft saved"));
        await refresh();
      }}
      onDeleteDraft={async (id) => {
        await deleteDraft.mutateAsync({ id });
        toast.success(tx("Draft deleted"));
        await refresh();
      }}
      onSaveSetup={async (input) => {
        await saveSetup.mutateAsync(input);
        toast.success(tx("Email connection saved"));
        await utils.crm.emailSetup.get.invalidate();
      }}
      onTestSetup={async (input) => {
        await testSetup.mutateAsync(input);
        toast.success(tx("Test email sent"));
      }}
      onSaveTemplate={async (input) => {
        await saveTemplate.mutateAsync(input);
        toast.success(tx("Template saved"));
        await utils.crm.emailTemplates.list.invalidate();
      }}
      onDeleteTemplate={async (id) => {
        await deleteTemplate.mutateAsync({ id });
        await utils.crm.emailTemplates.list.invalidate();
      }}
    />
  );
}
