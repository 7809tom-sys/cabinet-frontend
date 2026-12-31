import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { KITCHEN_RULE_SEED } from "@/lib/kitchenRulesCatalog";
import { RICH_QUESTIONS_CATEGORY } from "@/lib/kitchenRulesRichQuestions";
import {
  GUIDANCE_LABEL,
  customRuleSettingKey,
  kitchenRuleDiffers,
  kitchenRuleKindLabel,
  kitchenRuleLastChanged,
  kitchenRuleValueLabel,
  mergeKitchenRuleSettings,
  useKitchenRuleSettingMutations,
  useKitchenRuleSettings,
  visibleKitchenRuleSettings,
  type KitchenRuleSetting,
} from "@/lib/kitchenRuleSettingsApi";
import { KITCHEN_RULE_APPLIED_BY_LABEL, kitchenRuleDefinition } from "@/lib/kitchenRuleRegistry";
import {
  downloadTextFile,
  kitchenRulesToCsv,
  kitchenRulesToMarkdown,
  useKitchenRuleUpdate,
  useKitchenRulesList,
  type KitchenRuleRecord,
} from "@/lib/kitchenRulesApi";
import {
  isMissingTableError,
  readLocalRichAnswer,
  richAnswerRecord,
  richAnswerSaveState,
  richAnswerText,
  richAnswerUpdateInput,
  richAnswersToMarkdown,
  writeLocalRichAnswer,
  type RichAnswerSaveState,
} from "@/lib/kitchenRulesRichAnswers";
import { Lock, MessageSquareText, Pencil, Plus, RotateCcw, Undo2 } from "lucide-react";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const SETTING_PREFIX = "setting:";

/** The documented catalog, kept for the CSV/Markdown export and the Rich questions. */
function seedAsRecord(rule: (typeof KITCHEN_RULE_SEED)[number], index: number): KitchenRuleRecord {
  return {
    id: -(index + 1),
    ruleCode: rule.ruleCode,
    category: rule.category,
    title: rule.title,
    ruleDescription: rule.ruleDescription,
    parameters: rule.parameters,
    enforcementKind: rule.enforcementKind,
    sourceText: rule.sourceText,
    implementationStatus: rule.implementationStatus,
    enabledFlag: true,
    notesText: rule.notesText,
    readsParameters: rule.readsParameters,
    updatedByName: null,
    createdAt: null,
    updatedAt: null,
  };
}

/** The catalog rows, always from the built-in seed so exports work offline. */
const CATALOG: KitchenRuleRecord[] = KITCHEN_RULE_SEED.map(seedAsRecord);

/**
 * "Questions for Rich" are open questions, not settings. Rich types his answer
 * on each card; it is saved in that question's Notes (kitchen_rules.notesText)
 * and never changes a plan, the plan review list, or the AI prompt.
 */
const RICH_QUESTION_ROWS = CATALOG.filter((rule) => rule.category === RICH_QUESTIONS_CATEGORY);

export default function KitchenRulesAdmin() {
  const { tx } = useAdminCopy();
  const query = useKitchenRuleSettings();
  const mutations = useKitchenRuleSettingMutations();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [showDeleted, setShowDeleted] = useState(false);
  const [editing, setEditing] = useState<KitchenRuleSetting | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<KitchenRuleSetting | null>(null);
  const [richOpen, setRichOpen] = useState(false);
  const [answering, setAnswering] = useState<KitchenRuleRecord | null>(null);
  const [localAnswersVersion, setLocalAnswersVersion] = useState(0);
  const richList = useKitchenRulesList({ enabled: richOpen });
  const richUpdate = useKitchenRuleUpdate();

  const [editError, setEditError] = useState<string | null>(null);
  const [richSaveError, setRichSaveError] = useState<string | null>(null);

  // The saved values could not be loaded. Show the server's own error; the 0254
  // hint only when the error says the table is missing. Save stays available:
  // a failed save shows its real error in the dialog.
  const tableUnavailable = query.isError;
  const tableMissing = tableUnavailable && isMissingTableError(query.error?.message);
  const rows = useMemo(() => mergeKitchenRuleSettings(query.data), [query.data]);
  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return visibleKitchenRuleSettings(rows, showDeleted)
      .filter((row) => category === "all" || row.category === category)
      .filter((row) => {
        if (!needle) return true;
        return `${row.settingKey} ${row.title} ${row.description} ${row.category}`.toLowerCase().includes(needle);
      })
      .sort((left, right) => left.category.localeCompare(right.category) || left.title.localeCompare(right.title));
  }, [rows, category, search, showDeleted]);

  const categories = useMemo(
    () => Array.from(new Set(rows.map((row) => row.category))).sort(),
    [rows],
  );
  const activeRows = useMemo(() => visibleKitchenRuleSettings(rows), [rows]);
  const changedCount = activeRows.filter(kitchenRuleDiffers).length;
  const deletedCount = rows.filter((row) => row.deletedAt != null).length;

  // List-level banner: only whether the answers API responds. A missing row is per question (in the editor).
  const richListState: RichAnswerSaveState = richList.isError
    ? richAnswerSaveState({ isLoading: false, isError: true, errorMessage: richList.error?.message, record: null })
    : { kind: richList.isLoading ? "loading" : "ready" };

  /** A saved server answer wins; otherwise one kept on this computer after a failed save. */
  function richAnswerFor(ruleCode: string): { text: string | null; where: "server" | "this computer" | null } {
    void localAnswersVersion;
    const server = richAnswerText(richAnswerRecord(richList.data, ruleCode)?.notesText);
    if (server) return { text: server, where: "server" };
    const local = readLocalRichAnswer(ruleCode);
    if (local) return { text: local, where: "this computer" };
    return { text: null, where: null };
  }

  async function afterChange(message: string) {
    toast.success(message);
    await query.refetch();
  }

  return (
    <div className="space-y-4" data-testid="kitchen-rules-admin">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-bold">{tx("Kitchen Rules")}</h2>
          <p className="text-sm text-muted-foreground">
            {tx("Admin only. Every value the auto-designer reads is here, one row per rule with its own value.\n            Saving a value changes the Designer; leaving it alone keeps the code default.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => downloadTextFile("kitchen-rules.csv", kitchenRulesToCsv(CATALOG), "text/csv")}>
            {tx("Download CSV")}
          </Button>
          <Button type="button" variant="outline" onClick={() => downloadTextFile("kitchen-rules.md", kitchenRulesToMarkdown(CATALOG), "text/markdown")}>
            {tx("Download Markdown")}
          </Button>
          <Button type="button" onClick={() => setCreating(true)} disabled={tableUnavailable} data-testid="kitchen-rules-add">
            <Plus className="mr-1 h-4 w-4" /> {tx("Add rule")}
          </Button>
        </div>
      </div>

      {query.isLoading && <div className="flex justify-center py-8"><Spinner className="h-6 w-6" /></div>}

      {tableUnavailable && tableMissing && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950" data-testid="kitchen-rules-table-missing">
          {tx("The kitchen rule settings table is not on the database yet, so this list shows the code defaults. Run")}{" "}
          <span className="font-mono">{tx("docs/sql/0254_kitchen_rule_settings.tidb.sql")}</span> {tx("in the TiDB editor, then reload.")}
          {query.error ? tx(" {0}", { "0": query.error.message }) : ""}
        </p>
      )}

      {tableUnavailable && !tableMissing && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950" data-testid="kitchen-rules-load-error">
          {tx("The saved rule values could not be loaded, so this list shows the code defaults:")} {query.error?.message ?? tx("unknown error")}
        </p>
      )}

      <p className="text-sm text-muted-foreground" data-testid="kitchen-rules-edit-hint">
        {tx("To change a rule, press")} <span className="font-medium text-foreground">{tx("Edit")}</span> {tx("on its row (the Edit column stays\n        pinned on the right).")}
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryTile label={tx("Rules")} value={String(activeRows.length)} note={`${activeRows.filter((row) => row.locked).length} locked`} />
        <SummaryTile label={tx("Changed from default")} value={String(changedCount)} note="Saved by an admin" />
        <SummaryTile label={tx("Deleted")} value={String(deletedCount)} note="Restorable" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={tx("Search rules")}
          aria-label={tx("Search kitchen rules")}
          className="max-w-xs"
        />
        <select
          className="h-9 rounded-md border bg-background px-2 text-sm"
          aria-label={tx("Filter by category")}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          <option value="all">{tx("All categories")}</option>
          {categories.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showDeleted} onChange={(event) => setShowDeleted(event.target.checked)} />
          {tx("Show deleted")}
        </label>
        <Button
          type="button"
          variant={richOpen ? "default" : "outline"}
          onClick={() => setRichOpen((open) => !open)}
          data-testid="kitchen-rules-rich-filter"
        >
          {tx("Questions for Rich (")}{RICH_QUESTION_ROWS.length})
        </Button>
      </div>

      {richOpen && (
        <div className="space-y-2 rounded-lg border p-3" data-testid="kitchen-rules-rich-help">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="max-w-3xl text-sm text-muted-foreground">
              {tx("Rich: these are open questions, not designer settings. Each one records what NKBA says, what Auto-Design does\n              today, and your answer. Press")} <span className="font-medium text-foreground">{tx("Answer")}</span> {tx("on a question to type\n              what you do on a real job. Answers are reference-only and never change the Designer; Tom turns an answer into a\n              rule in a separate change.")}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => downloadTextFile("rich-answers.md", richAnswersToMarkdown(RICH_QUESTION_ROWS, richAnswerFor), "text/markdown")}
              data-testid="kitchen-rules-rich-download"
            >
              {tx("Download answers")}
            </Button>
          </div>
          {richListState.kind === "error" && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950" data-testid="kitchen-rules-rich-error">
              {richListState.message}
            </p>
          )}
          {RICH_QUESTION_ROWS.map((rule) => {
            const answer = richAnswerFor(rule.ruleCode);
            return (
              <div key={rule.ruleCode} className="rounded-md border px-3 py-2" data-testid={`rich-question:${rule.ruleCode}`}>
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium">{rule.title}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant={answer.text ? "outline" : "default"}
                    className="shrink-0"
                    onClick={() => setAnswering(rule)}
                    data-testid={`rich-question:${rule.ruleCode}-answer`}
                  >
                    <MessageSquareText className="mr-1 h-3.5 w-3.5" />
                    {answer.text ? tx("Edit answer") : tx("Answer")}
                  </Button>
                </div>
                <p className="mt-1 text-xs leading-relaxed">{rule.ruleDescription}</p>
                {answer.text ? (
                  <p className="mt-2 whitespace-pre-wrap rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-950" data-testid={`rich-question:${rule.ruleCode}-saved`}>
                    <span className="font-medium">{tx("Rich's answer")}{answer.where === "this computer" ? tx(" (kept on this computer only, not saved to the server)") : ""}:</span>{" "}
                    {answer.text}
                  </p>
                ) : (
                  rule.notesText && <p className="mt-1 text-xs text-muted-foreground">{rule.notesText}</p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="min-w-[9rem] px-3 py-2 md:min-w-[16rem]">{tx("Rule")}</th>
              <th className="hidden min-w-[7rem] px-3 py-2 md:table-cell">{tx("Category")}</th>
              <th className="min-w-[4rem] px-3 py-2 md:min-w-[7rem]">{tx("Value")}</th>
              <th className="hidden min-w-[5rem] px-3 py-2 md:table-cell">{tx("Default")}</th>
              <th className="hidden min-w-[9rem] px-3 py-2 lg:table-cell">{tx("Kind")}</th>
              <th className="hidden min-w-[8rem] whitespace-nowrap px-3 py-2 lg:table-cell">{tx("Last changed")}</th>
              <th className="sticky right-0 z-10 w-px whitespace-nowrap bg-muted px-3 py-2 text-right shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.25)]">{tx("Edit")}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              // The setting key is unique and is the identity of the row, so two
              // rules can never share a React key or a stored value.
              <tr key={row.settingKey} className="border-t align-top" data-testid={`${SETTING_PREFIX}${row.settingKey}`}>
                <td className="min-w-[9rem] px-3 py-3 md:min-w-[16rem]">
                  <div className="flex items-start gap-2">
                    {row.locked && <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={tx("Locked rule")} />}
                    <div>
                      <p className="font-medium">
                        {row.title}
                        {row.deletedAt != null && <span className="ml-2 text-xs font-normal text-destructive">{tx("deleted")}</span>}
                        {row.enabled === false && row.deletedAt == null && (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">{tx("off")}</span>
                        )}
                      </p>
                      <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{row.settingKey}</p>
                      <p className="mt-1 max-w-xl text-xs leading-relaxed">{row.description}</p>
                    </div>
                  </div>
                </td>
                <td className="hidden px-3 py-3 md:table-cell">{row.category}</td>
                <td className="min-w-[4rem] px-3 py-3 font-mono text-xs [overflow-wrap:anywhere] md:min-w-[7rem]" data-testid={`${SETTING_PREFIX}${row.settingKey}-value`}>
                  {kitchenRuleValueLabel(row)}
                  {kitchenRuleDiffers(row) && <Badge variant="secondary" className="ml-2 text-[10px]">{tx("changed")}</Badge>}
                  {row.enabled === false && row.deletedAt == null && (
                    <div className="mt-1 text-[11px] text-muted-foreground">{tx("Off — the Designer uses the default.")}</div>
                  )}
                </td>
                <td className="hidden min-w-[5rem] px-3 py-3 font-mono text-xs text-muted-foreground [overflow-wrap:anywhere] md:table-cell">{row.valueType === "toggle" ? (row.defaultValue === "0" ? tx("Off") : tx("On")) : row.defaultValue}</td>
                <td className="hidden min-w-[9rem] px-3 py-3 text-xs lg:table-cell">{kitchenRuleKindLabel(row)}</td>
                <td className="hidden min-w-[8rem] px-3 py-3 text-xs lg:table-cell">{kitchenRuleLastChanged(row)}</td>
                <td className="sticky right-0 z-10 w-px whitespace-nowrap bg-background px-3 py-3 text-right shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.25)]">
                  <div className="flex items-center justify-end gap-1">
                    {row.deletedAt != null ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void onRestore(row)}
                        data-testid={`${SETTING_PREFIX}${row.settingKey}-restore`}
                      >
                        <Undo2 className="mr-1 h-3.5 w-3.5" /> {tx("Undo delete")}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-label={tx("Edit {0}", { "0": row.title })}
                        title={tx("Edit {0}", { "0": row.title })}
                        onClick={() => setEditing(row)}
                        data-testid={`${SETTING_PREFIX}${row.settingKey}-edit`}
                      >
                        <Pencil className="mr-1 h-3.5 w-3.5" /> {tx("Edit")}
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visible.length === 0 && !query.isLoading && (
        <p className="text-sm text-muted-foreground">{tx("No rule matches that search.")}</p>
      )}

      {editing && (
        <RuleEditor
          key={editing.settingKey}
          rule={editing}
          saveError={editError}
          pending={mutations.save.isPending || mutations.reset.isPending}
          onClose={() => { setEditing(null); setEditError(null); }}
          onAskDelete={() => setDeleting(editing)}
          onSave={async (input) => {
            setEditError(null);
            try {
              await mutations.save.mutateAsync(input);
              setEditing(null);
              await afterChange("Kitchen rule saved");
            } catch (error) {
              const message = error instanceof Error ? error.message : "The rule was not saved";
              setEditError(`The rule was not saved: ${message}`);
              toast.error(message);
            }
          }}
          onReset={async () => {
            setEditError(null);
            try {
              await mutations.reset.mutateAsync({ settingKey: editing.settingKey });
              setEditing(null);
              await afterChange("Rule reset to its default");
            } catch (error) {
              const message = error instanceof Error ? error.message : "The rule was not reset";
              setEditError(`The rule was not reset: ${message}`);
              toast.error(message);
            }
          }}
        />
      )}

      {answering && (
        <RichAnswerEditor
          key={answering.ruleCode}
          question={answering}
          savedAnswer={richAnswerText(richAnswerRecord(richList.data, answering.ruleCode)?.notesText)}
          localAnswer={readLocalRichAnswer(answering.ruleCode)}
          saveState={richAnswerSaveState({
            isLoading: richList.isLoading,
            isError: richList.isError,
            errorMessage: richList.error?.message,
            record: richAnswerRecord(richList.data, answering.ruleCode),
          })}
          saveError={richSaveError}
          pending={richUpdate.isPending}
          onClose={() => { setAnswering(null); setRichSaveError(null); }}
          onKeepLocal={(answer) => {
            writeLocalRichAnswer(answering.ruleCode, answer);
            setLocalAnswersVersion((version) => version + 1);
            setAnswering(null);
            setRichSaveError(null);
            toast.success(answer.trim() ? "Answer kept on this computer" : "Answer cleared on this computer");
          }}
          onSave={async (answer) => {
            const record = richAnswerRecord(richList.data, answering.ruleCode);
            if (!record) return;
            setRichSaveError(null);
            try {
              await richUpdate.mutateAsync(richAnswerUpdateInput(record, answer));
              // The server copy is the answer now; drop any copy kept on this computer.
              writeLocalRichAnswer(answering.ruleCode, "");
              setLocalAnswersVersion((version) => version + 1);
              setAnswering(null);
              toast.success(tx("Rich's answer saved"));
              await richList.refetch();
            } catch (error) {
              const message = error instanceof Error ? error.message : "The answer was not saved";
              setRichSaveError(`The answer was not saved: ${message}`);
              toast.error(message);
            }
          }}
        />
      )}

      {creating && (
        <RuleCreator
          takenKeys={rows.map((row) => row.settingKey)}
          pending={mutations.create.isPending}
          onClose={() => setCreating(false)}
          onSave={async (input) => {
            try {
              await mutations.create.mutateAsync(input);
              setCreating(false);
              await afterChange("Rule added");
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "The rule was not added");
            }
          }}
        />
      )}

      <AlertDialog open={deleting != null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Delete this rule?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting
                ? tx("\"{0}\" stops applying in the auto-designer immediately, and the Designer goes back to the code default. You can undo the delete from \"Show deleted\".", { "0": deleting.title })
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tx("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const target = deleting;
                setDeleting(null);
                if (target) void onDelete(target);
              }}
            >
              {tx("Delete rule")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );

  async function onDelete(row: KitchenRuleSetting) {
    try {
      await mutations.remove.mutateAsync({ settingKey: row.settingKey });
      setEditing(null);
      await afterChange("Rule deleted");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The rule was not deleted");
    }
  }

  async function onRestore(row: KitchenRuleSetting) {
    try {
      await mutations.restore.mutateAsync({ settingKey: row.settingKey });
      await afterChange("Rule restored");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The rule was not restored");
    }
  }
}

function SummaryTile({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
      <p className="text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

type SaveInput = {
  settingKey: string;
  title: string;
  description: string;
  category: string;
  valueType: KitchenRuleSetting["valueType"];
  value: string | null;
  enabled: boolean;
};

function RuleEditor({
  rule,
  pending,
  saveError,
  onClose,
  onSave,
  onReset,
  onAskDelete,
}: {
  rule: KitchenRuleSetting;
  pending: boolean;
  /** The server's error from the last failed Save or Reset, shown in the dialog. */
  saveError?: string | null;
  onClose: () => void;
  onSave: (input: SaveInput) => Promise<void>;
  onReset: () => Promise<void>;
  onAskDelete: () => void;
}) {
  const { tx } = useAdminCopy();
  // Every field is created from THIS rule at mount and the dialog is keyed by
  // settingKey, so opening a second rule can never inherit the first one's text.
  const [title, setTitle] = useState(rule.title);
  const [description, setDescription] = useState(rule.description);
  const [category, setCategory] = useState(rule.category);
  const [value, setValue] = useState(rule.value ?? rule.defaultValue);
  const [enabled, setEnabled] = useState(rule.enabled);
  const definition = kitchenRuleDefinition(rule.settingKey);
  const locked = rule.locked;
  const numeric = rule.valueType === "number";
  const toggle = rule.valueType === "toggle";
  const choice = rule.valueType === "choice";

  const numericInvalid = numeric && value.trim() !== "" && !Number.isFinite(Number(value));
  const outOfRange = numeric && Number.isFinite(Number(value)) && (
    (definition?.min != null && Number(value) < definition.min)
    || (definition?.max != null && Number(value) > definition.max)
  );

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {locked && <Lock className="h-4 w-4" aria-label={tx("Locked rule")} />}
            {tx("Edit")} {rule.title}
          </DialogTitle>
          <DialogDescription>
            <span className="font-mono text-xs">{rule.settingKey}</span>
            {definition ? tx(" · {0}", { "0": KITCHEN_RULE_APPLIED_BY_LABEL[definition.appliedBy] ?? definition.appliedBy }) : tx(" · {0}", { "0": GUIDANCE_LABEL })}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          {saveError && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert" data-testid="kitchen-rule-save-error">
              {saveError}
            </p>
          )}
          {locked && (
            <p className="rounded-md border border-sky-300 bg-sky-50 px-3 py-2 text-sm text-sky-950" data-testid="kitchen-rule-locked-note">
              {tx("This is one of Tom's mandatory rules. It cannot be switched off or deleted, and the Designer always applies it.\n              Its value is shown for reference only.")}
            </p>
          )}

          <Label>
            {tx("Name")}
            <Input className="mt-1" value={title} onChange={(event) => setTitle(event.target.value)} data-testid="kitchen-rule-title" />
          </Label>

          <Label>
            {tx("Category")}
            <Input className="mt-1" value={category} onChange={(event) => setCategory(event.target.value)} />
          </Label>

          <Label>
            {tx("What this rule says")}
            <Textarea
              className="mt-1"
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              data-testid="kitchen-rule-description"
            />
          </Label>

          {toggle ? (
            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <div>
                <p className="text-sm font-medium">{tx("On")}</p>
                <p className="text-xs text-muted-foreground">{tx("Off means the Designer ignores this rule and uses the default.")}</p>
              </div>
              <Switch
                checked={value !== "0" && value !== ""}
                onCheckedChange={(next) => setValue(next ? "1" : "0")}
                disabled={locked}
                aria-label={tx("Rule is on")}
                data-testid="kitchen-rule-toggle"
              />
            </div>
          ) : choice ? (
            <Label>
              {tx("Value")}
              <select
                className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                data-testid="kitchen-rule-choice"
              >
                {(definition?.options ?? [value]).map((option) => <option key={option} value={option}>{option}</option>)}
              </select>
            </Label>
          ) : numeric ? (
            <Label>
              {tx("Value")}
              <div className="mt-1 flex items-center gap-2">
                <Input
                  type="number"
                  inputMode="decimal"
                  step={definition?.step ?? "any"}
                  min={definition?.min}
                  max={definition?.max}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  data-testid="kitchen-rule-value"
                  className={numericInvalid || outOfRange ? "border-destructive" : ""}
                />
                {definition?.unit && <span className="text-sm text-muted-foreground">{definition.unit}</span>}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {tx("Default")} {rule.defaultValue}
                {definition?.unit ? tx(" {0}", { "0": definition.unit }) : ""}
                {definition?.min != null && definition?.max != null ? tx(" · allowed {0} to {1}", { "0": definition.min, "1": definition.max }) : ""}
              </p>
              {numericInvalid && <p className="mt-1 text-xs text-destructive">{tx("Enter a number.")}</p>}
              {outOfRange && <p className="mt-1 text-xs text-destructive">{tx("That is outside the range this rule allows.")}</p>}
            </Label>
          ) : (
            <Label>
              {tx("Value")}
              <Textarea
                className="mt-1 font-mono text-xs"
                rows={3}
                value={value}
                onChange={(event) => setValue(event.target.value)}
                data-testid="kitchen-rule-text"
              />
            </Label>
          )}

          {!locked && (
            <div className="flex items-center justify-between rounded-md border px-3 py-2">
              <div>
                <p className="text-sm font-medium">{tx("Rule active")}</p>
                <p className="text-xs text-muted-foreground">{tx("Off stops the rule applying and returns it to the code default.")}</p>
              </div>
              <Switch checked={enabled} onCheckedChange={setEnabled} aria-label={tx("Rule is active")} data-testid="kitchen-rule-enabled" />
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            {tx("Last changed:")} {kitchenRuleLastChanged(rule)}
            {rule.isBuiltIn ? tx(" · built-in rule") : tx(" · added by an admin")}
          </p>
        </div>

        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => void onReset()} disabled={pending} data-testid="kitchen-rule-reset">
              <RotateCcw className="mr-1 h-3.5 w-3.5" /> {tx("Reset to default")}
            </Button>
            {locked ? (
              <Button type="button" variant="outline" disabled title={tx("Locked rules cannot be deleted")} data-testid="kitchen-rule-delete-locked">
                <Lock className="mr-1 h-3.5 w-3.5" /> {tx("Locked")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="text-destructive"
                onClick={onAskDelete}
                disabled={pending}
                data-testid="kitchen-rule-delete"
              >
                {tx("Delete")}
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{tx("Cancel")}</Button>
            <Button
              type="button"
              disabled={pending || numericInvalid || outOfRange || !title.trim()}
              onClick={() => void onSave({
                settingKey: rule.settingKey,
                title: title.trim(),
                description: description.trim() || title.trim(),
                category: category.trim() || rule.category,
                valueType: rule.valueType,
                value: value.trim() === "" ? null : value.trim(),
                enabled: locked ? true : enabled,
              })}
              data-testid="kitchen-rule-save"
            >
              {tx("Save")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RuleCreator({
  takenKeys,
  pending,
  onClose,
  onSave,
}: {
  takenKeys: readonly string[];
  pending: boolean;
  onClose: () => void;
  onSave: (input: SaveInput) => Promise<void>;
}) {
  const { tx } = useAdminCopy();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Guidance");
  const [description, setDescription] = useState("");
  const [value, setValue] = useState("");
  const settingKey = customRuleSettingKey(title, takenKeys);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{tx("Add a rule")}</DialogTitle>
          <DialogDescription>
            {tx("A new rule is guidance: it shows on the plan review list and in the AI prompt, and moves no cabinet.\n            A developer maps it to the auto-designer if it should place cabinets on its own.")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Label>
            {tx("Name")}
            <Input
              className="mt-1"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={tx("Leave 2 inches of filler at a window")}
              data-testid="kitchen-rule-new-title"
            />
          </Label>
          <Label>
            {tx("Category")}
            <Input className="mt-1" value={category} onChange={(event) => setCategory(event.target.value)} data-testid="kitchen-rule-new-category" />
          </Label>
          <Label>
            {tx("What the rule says")}
            <Textarea
              className="mt-1"
              rows={5}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={tx("Write it the way a person on site would read it.")}
              data-testid="kitchen-rule-new-description"
            />
          </Label>
          <Label>
            {tx("Optional number")}
            <Input
              className="mt-1"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={tx("Leave blank when the rule has no number")}
              data-testid="kitchen-rule-new-value"
            />
          </Label>
          <p className="text-xs text-muted-foreground">
            {tx("Stored as")} <span className="font-mono">{settingKey}</span> · {GUIDANCE_LABEL}
          </p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{tx("Cancel")}</Button>
          <Button
            type="button"
            disabled={pending || !title.trim()}
            onClick={() => void onSave({
              settingKey,
              title: title.trim(),
              description: description.trim() || title.trim(),
              category: category.trim() || "Guidance",
              valueType: value.trim() ? "number" : "text",
              value: value.trim() === "" ? null : value.trim(),
              enabled: true,
            })}
            data-testid="kitchen-rule-create"
          >
            {tx("Add rule")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RichAnswerEditor({
  question,
  savedAnswer,
  localAnswer,
  saveState,
  pending,
  onClose,
  onSave,
  onKeepLocal,
  saveError,
}: {
  question: KitchenRuleRecord;
  savedAnswer: string | null;
  localAnswer: string | null;
  saveState: RichAnswerSaveState;
  pending: boolean;
  onClose: () => void;
  onSave: (answer: string) => Promise<void>;
  onKeepLocal: (answer: string) => void;
  /** The server's error from the last failed save; only then is "Keep on this computer" offered. */
  saveError?: string | null;
}) {
  const { tx } = useAdminCopy();
  // Created from THIS question at mount; the dialog is keyed by ruleCode.
  const [answer, setAnswer] = useState(savedAnswer ?? localAnswer ?? "");
  const canSave = saveState.kind === "ready";
  // Keeping an answer only in this browser is a fallback for a save that failed
  // (or answers that could not be loaded), never the normal path.
  const offerKeepLocal = Boolean(saveError) || saveState.kind === "error";
  const unchanged = answer.trim() === (savedAnswer ?? "").trim();

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl" data-testid="rich-answer-editor">
        <DialogHeader>
          <DialogTitle>{tx("Rich's answer:")} {question.title}</DialogTitle>
          <DialogDescription>
            <span className="font-mono text-xs">{question.ruleCode}</span> {tx("· reference only, never changes the Designer")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <p className="rounded-md bg-muted/50 px-3 py-2 text-xs leading-relaxed">{question.ruleDescription}</p>

          {saveError && (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert" data-testid="rich-answer-save-error">
              {saveError}
            </p>
          )}

          {(saveState.kind === "row-missing" || saveState.kind === "error") && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950" data-testid="rich-answer-save-blocked">
              {saveState.message}
            </p>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="rich-answer-text">{tx("Your answer")}</Label>
            <Textarea
              id="rich-answer-text"
              className="min-h-40"
              rows={7}
              maxLength={4000}
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder={tx("Write what you do on a real job, and any number you use.")}
              data-testid="rich-answer-text"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {tx("Saved in this question's Notes. Leave it blank and save to mark it not answered again.")}
          </p>
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onClose}>{tx("Cancel")}</Button>
          {offerKeepLocal && (
            <Button type="button" variant="outline" onClick={() => onKeepLocal(answer)} data-testid="rich-answer-keep-local">
              {tx("Keep on this computer")}
            </Button>
          )}
          <Button
            type="button"
            disabled={!canSave || pending || unchanged}
            title={saveState.kind === "loading" ? tx("Loading saved answers") : undefined}
            onClick={() => void onSave(answer)}
            data-testid="rich-answer-save"
          >
            {tx("Save answer")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
