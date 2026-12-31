import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { editableDraftText, isAgreementDraftSlot, seedLegalSlots, type LegalSheet } from "@shared/legalPages";
import { isSpreadsheetName, sheetFromArrayBuffer } from "@/lib/legalSheetFile";
import { agreementDraftDocx, agreementDraftPdf, downloadBlob } from "@/lib/legalDraftExport";
import { useMembershipProgramProcedures } from "@/lib/membershipProgramProcedures";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function readFile(file: File): Promise<ArrayBuffer> {
  return file.arrayBuffer();
}

export default function LegalPagesOperationsAdmin() {
  const { tx } = useAdminCopy();
  const api = useMembershipProgramProcedures();
  const query = api.legalPages.list.useQuery(undefined, { retry: false });
  const utils = api.useUtils();
  const fallback = useMemo(() => seedLegalSlots("2026-11-11T00:00:00.000Z", "Site pages"), []);
  const slots = query.data?.slots?.length
    ? query.data.slots
    : fallback.map((slot) => ({
        slug: slot.slug,
        title: slot.title,
        publicPath: slot.publicPath,
        publishedVersion: slot.publishedVersion,
        versions: slot.versions.map((version) => ({
          version: version.version,
          source: version.source,
          bodyText: version.bodyText,
          fileName: version.file?.fileName ?? null,
          uploadedAt: version.uploadedAt,
          uploadedBy: version.uploadedBy,
          hasSheet: Boolean(version.sheet),
        })),
        presentation: { render: "site-page" as const, bodyText: null, file: null, sheet: null, version: 1, versionLabel: `${slot.slug}@1` },
      }));
  const [slug, setSlug] = useState(slots[0]?.slug ?? "warranty");
  const [body, setBody] = useState("");
  const [sheet, setSheet] = useState<LegalSheet | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [fileBase64, setFileBase64] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newPath, setNewPath] = useState("");
  const active = slots.find((slot) => slot.slug === slug) ?? slots[0];
  const draftSlot = active ? isAgreementDraftSlot(active.slug) : false;
  const editorSeed = active ? editableDraftText(active) : "";

  useEffect(() => {
    setBody(editorSeed);
    setSheet(null);
    setFileName(null);
    setFileBase64(null);
    setMimeType(null);
  }, [active?.slug, editorSeed]);

  const saveDraft = api.legalPages.saveDraft.useMutation({
    onSuccess: () => {
      toast.success(tx("Draft saved. It is not on the public page until you publish it."));
      void utils.legalPages.list.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });
  const publish = api.legalPages.publish.useMutation({
    onSuccess: () => {
      toast.success(tx("Published. The public page now uses this version."));
      setBody("");
      setSheet(null);
      setFileName(null);
      setFileBase64(null);
      void utils.legalPages.list.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });
  const rollback = api.legalPages.rollback.useMutation({
    onSuccess: () => {
      toast.success(tx("Rolled back. That version is public again."));
      void utils.legalPages.list.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });
  const addSlot = api.legalPages.addSlot.useMutation({
    onSuccess: () => {
      toast.success(tx("Page added."));
      setNewTitle("");
      setNewPath("");
      void utils.legalPages.list.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  async function onFile(file: File | undefined) {
    if (!file) return;
    const bytes = await readFile(file);
    if (active?.slug === "warranty" && isSpreadsheetName(file.name)) {
      const parsed = sheetFromArrayBuffer(bytes, file.name);
      if ("error" in parsed) {
        toast.error(parsed.error);
        return;
      }
      setSheet(parsed);
      setFileName(file.name);
      toast.success(tx("Spreadsheet read. Saving publishes it under the warranty wording."));
      return;
    }
    if (isSpreadsheetName(file.name)) {
      const parsed = sheetFromArrayBuffer(bytes, file.name);
      if ("error" in parsed) {
        toast.error(parsed.error);
        return;
      }
      setSheet(parsed);
      setFileName(file.name);
      return;
    }
    if (file.name.toLowerCase().endsWith(".txt")) {
      setBody(new TextDecoder().decode(bytes));
      setFileName(file.name);
      return;
    }
    const binary = new Uint8Array(bytes);
    let encoded = "";
    for (let i = 0; i < binary.length; i += 1) encoded += String.fromCharCode(binary[i]);
    setFileBase64(btoa(encoded));
    setFileName(file.name);
    setMimeType(file.type || "application/octet-stream");
  }

  return (
    <div className="space-y-6" data-testid="legal-pages-operations">
      <div>
        <h2 className="font-serif text-2xl font-bold">{tx("Warranties and legal pages")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {tx("Pick a page, then upload the document or sheet. Warranty, Terms, and Privacy stay on their current wording until you publish a replacement.\n          The Affiliate Agreement and Sales Rep Agreement open as drafts. Save keeps your edit private. Publish is what puts that text on the public page.\n          The warranty spreadsheet is shown under the warranty text and does not rewrite it.")}
        </p>
        {query.data?.schemaMissing && (
          <p className="mt-2 text-sm text-amber-800">{tx("The legal-page tables are not in the database yet. Run docs/sql/0278_affiliate_membership_checkout.tidb.sql, then save again.")}</p>
        )}
      </div>

      <div className="max-w-md space-y-2">
        <Label>{tx("Page")}</Label>
        <Select value={active?.slug} onValueChange={setSlug}>
          <SelectTrigger aria-label={tx("Legal page")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {slots.map((slot) => (
              <SelectItem key={slot.slug} value={slot.slug}>{slot.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {active && (
          <p className="text-xs text-muted-foreground">
            {tx("Public address:")} {active.publicPath}. {active.publishedVersion > 0 ? tx("Published version {0}.", { "0": active.publishedVersion }) : tx("No version is public yet.")}
            {draftSlot ? tx(" The copy in the editor is a DRAFT.") : ""}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="legal-body">{tx("Edit the text")}</Label>
        <Textarea id="legal-body" rows={8} value={body} onChange={(event) => setBody(event.target.value)} placeholder={tx("Paste replacement text. Leave this empty to upload a file or a warranty sheet only.")} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="legal-file">{tx("Upload a document or sheet")}</Label>
        <Input
          id="legal-file"
          type="file"
          accept={active?.slug === "warranty" ? ".pdf,.docx,.txt,.csv,.xlsx,.xls" : ".pdf,.docx,.txt,.csv,.xlsx"}
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
        {fileName && <p className="text-xs text-muted-foreground">{tx("Ready:")} {fileName}{sheet ? tx(" ({0} data rows)", { "0": sheet.rows.length }) : ""}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {draftSlot && (
          <Button
            type="button"
            variant="outline"
            disabled={!active || !body.trim() || saveDraft.isPending}
            onClick={() => active && saveDraft.mutate({ slug: active.slug, bodyText: body })}
          >
            {saveDraft.isPending ? tx("Saving draft…") : tx("Save draft")}
          </Button>
        )}
        <Button
          className="bg-[var(--color-navy)] text-white"
          disabled={!active || publish.isPending}
          onClick={() => active && publish.mutate({
            slug: active.slug,
            bodyText: body.trim() ? body : null,
            fileName,
            mimeType,
            fileBase64,
            sheet,
          })}
        >
          {publish.isPending ? tx("Publishing…") : draftSlot ? tx("Publish") : tx("Save and publish")}
        </Button>
        {draftSlot && (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(body).then(
                  () => toast.success(tx("Draft copied. Nothing was emailed.")),
                  () => toast.error(tx("Could not copy the draft.")),
                );
              }}
            >
              {tx("Copy draft")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const name = active?.slug ?? "agreement";
                downloadBlob(agreementDraftPdf(active?.title ?? "Agreement", body), `${name}-draft.pdf`);
              }}
            >
              {tx("Download PDF")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const name = active?.slug ?? "agreement";
                void agreementDraftDocx(active?.title ?? "Agreement", body).then((blob) => {
                  downloadBlob(blob, `${name}-draft.docx`);
                });
              }}
            >
              {tx("Download DOCX")}
            </Button>
          </>
        )}
      </div>

      {active && (
        <div className="space-y-2">
          <h3 className="font-semibold">{tx("Version history")}</h3>
          <ul className="space-y-2 text-sm">
            {active.versions.map((version) => (
              <li key={version.version} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
                <span>
                  {tx("Version")} {version.version} · {version.source} · {version.uploadedBy} · {new Date(version.uploadedAt).toLocaleString()}
                  {version.version === active.publishedVersion && active.publishedVersion > 0 ? tx(" · public") : ""}
                  {version.source === "draft" ? tx(" · DRAFT") : ""}
                  {version.hasSheet ? tx(" · spreadsheet") : ""}
                </span>
                {version.version !== active.publishedVersion && (
                  <Button size="sm" variant="outline" disabled={rollback.isPending} onClick={() => rollback.mutate({ slug: active.slug, version: version.version })}>
                    {tx("Roll back to this")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-border p-4 space-y-3">
        <h3 className="font-semibold">{tx("Add a page")}</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input aria-label={tx("New page name")} placeholder={tx("Page name")} value={newTitle} onChange={(event) => setNewTitle(event.target.value)} />
          <Input aria-label={tx("New public address")} placeholder="/your-page" value={newPath} onChange={(event) => setNewPath(event.target.value)} />
        </div>
        <Button variant="outline" disabled={addSlot.isPending} onClick={() => addSlot.mutate({ title: newTitle, publicPath: newPath })}>
          {tx("Add page")}
        </Button>
      </div>
    </div>
  );
}
