// Admin CRM → Outreach tab, first card.
// Shop and fabricator sequence settings: cadence switch, daily cap, contact
// line (email or phone), and demo link. Saving calls saveSequenceConfig. It does not send
// email and it does not turn the cadence on unless an admin confirms, then saves.
//
// Until cabinet-backend has these procedures (and the SQL has been run), the
// query errors and this card shows a friendly unavailable state. The rest of
// the Outreach tab is a sibling, so that error cannot replace it.

import { Component, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CADENCE_CAP, SEQUENCE_SETTINGS_UNAVAILABLE, formatSequenceDate } from "@shared/crmSequenceDates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import {
  useCrmSequenceApi,
  type CadenceStatusResult,
  type SequenceConfigResult,
  type SequenceProcedureError,
} from "@/lib/crmSequenceProcedures";
import {
  DEFAULT_CONTACT_LINE,
  formFromSequenceConfig,
  savedCadenceEnabled,
  sequenceSettingsInput,
  sequenceSettingsProblem,
  type SequenceSettingsForm,
} from "./sequenceSettingsForm";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const SEGMENT_LABELS: Record<"A" | "B" | "C", string> = {
  A: "Shops with no website",
  B: "Shops with a website",
  C: "Fabricators",
};

export type SequenceSettingsFixture = {
  config: SequenceConfigResult;
  status: CadenceStatusResult | null;
};

type CardProps = {
  /** Sample data for the dev preview. Skips the network and never saves. */
  fixture?: SequenceSettingsFixture;
  /** Force the friendly unavailable state (dev preview and error boundary). */
  unavailable?: boolean;
};

class SequenceBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function SequenceSettingsUnavailable() {
  const { tx } = useAdminCopy();
  return (
    <section className="rounded-lg border border-border bg-card p-4 space-y-2" data-testid="sequence-settings-unavailable" aria-live="polite">
      <h4 className="font-semibold text-foreground">{tx("Sequence settings")}</h4>
      <p className="text-sm text-muted-foreground">{SEQUENCE_SETTINGS_UNAVAILABLE}</p>
    </section>
  );
}

export function SequenceSettingsCard(props: CardProps) {
  return (
    <SequenceBoundary fallback={<SequenceSettingsUnavailable />}>
      <SequenceSettingsForm {...props} />
    </SequenceBoundary>
  );
}

function SequenceSettingsForm({ fixture, unavailable = false }: CardProps) {
  const { tx } = useAdminCopy();
  const api = useCrmSequenceApi();
  const live = !fixture && !unavailable;
  const configQuery = api.sequenceConfig.useQuery(undefined, { retry: false, enabled: live });
  const statusQuery = api.cadenceStatus.useQuery(undefined, {
    retry: false,
    enabled: live && Boolean(configQuery.data) && !configQuery.error,
  });
  const [form, setForm] = useState<SequenceSettingsForm>(() => formFromSequenceConfig(fixture?.config));
  const [hydrated, setHydrated] = useState(Boolean(fixture));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cadenceConfirmed, setCadenceConfirmed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (fixture || hydrated || !configQuery.data) return;
    setForm(formFromSequenceConfig(configQuery.data));
    setHydrated(true);
  }, [fixture, hydrated, configQuery.data]);

  const save = api.saveSequenceConfig.useMutation({
    onSuccess: (next) => {
      setForm(formFromSequenceConfig(next));
      setNotice(null);
      toast.success(tx("Sequence settings saved. No email was sent."));
    },
    onError: (error: SequenceProcedureError) => {
      const message = /no procedure|sequence tables|not found on path/i.test(error.message)
        ? SEQUENCE_SETTINGS_UNAVAILABLE
        : error.message;
      setNotice(message);
      toast.error(message);
    },
  });

  if (unavailable || (!fixture && configQuery.error)) return <SequenceSettingsUnavailable />;
  if (!fixture && (!configQuery.data || !hydrated)) {
    return (
      <section className="rounded-lg border border-border bg-card p-4" data-testid="sequence-settings-loading" aria-busy="true">
        <h4 className="font-semibold text-foreground">{tx("Sequence settings")}</h4>
        <p className="text-sm text-muted-foreground">{tx("Loading sequence settings…")}</p>
      </section>
    );
  }

  const savedOn = savedCadenceEnabled((fixture?.config ?? configQuery.data)?.cadenceEnabled);
  const problem = sequenceSettingsProblem(form);
  const status = fixture ? fixture.status : statusQuery.data;
  const statusError = fixture ? null : statusQuery.error;

  const patch = (next: Partial<SequenceSettingsForm>) => {
    setNotice(null);
    setForm((current) => ({ ...current, ...next }));
  };

  const onSave = () => {
    const input = sequenceSettingsInput(form);
    if (!input) return;
    if (input.cadenceEnabled && !savedOn && !cadenceConfirmed) {
      setConfirmOpen(true);
      return;
    }
    if (fixture) {
      setNotice("Preview only. Nothing was saved.");
      return;
    }
    save.mutate(input);
  };

  return (
    <section className="rounded-lg border border-border bg-card p-4 space-y-4" data-testid="sequence-settings">
      <div className="space-y-1">
        <h4 className="font-semibold text-foreground">{tx("Sequence settings")}</h4>
        <p className="text-sm text-muted-foreground">
          {tx("Old Guys Cabinetry shop and fabricator emails. Email 1 is scheduled on each contact. Emails 2 and 3 follow five business days later. Nothing on this card sends email.")}
        </p>
      </div>

      <div className="flex items-start gap-3">
        <Switch
          id="cadence-enabled"
          checked={form.cadenceEnabled}
          data-testid="cadence-enabled"
          aria-describedby="cadence-enabled-help"
          onCheckedChange={(checked) => {
            if (checked) {
              setConfirmOpen(true);
              return;
            }
            patch({ cadenceEnabled: false });
          }}
        />
        <div className="space-y-1">
          <Label htmlFor="cadence-enabled">{tx("Send cadence (Mon to Fri)")}</Label>
          <p id="cadence-enabled-help" className="text-xs text-muted-foreground">
            {tx("Off until you turn it on and save. Weekday sending only. Saving other fields leaves this off.")}
          </p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="cadence-daily-cap">{tx("Daily send cap (20 to 50)")}</Label>
          <Input
            id="cadence-daily-cap"
            type="number"
            inputMode="numeric"
            min={CADENCE_CAP.min}
            max={CADENCE_CAP.max}
            step={1}
            value={form.cadenceDailyCap}
            aria-invalid={Boolean(problem && problem.startsWith("Daily send cap"))}
            aria-describedby="cadence-daily-cap-help"
            className="bg-white max-w-xs"
            onChange={(event) => patch({ cadenceDailyCap: event.target.value })}
          />
          <p id="cadence-daily-cap-help" className="text-xs text-muted-foreground">{tx("Default")} {CADENCE_CAP.default} {tx("emails per weekday.")}</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="cabinetdealz-line">{tx("Contact line (email or phone)")}</Label>
          <Input
            id="cabinetdealz-line"
            value={form.cabinetdealzLine}
            maxLength={64}
            placeholder={DEFAULT_CONTACT_LINE}
            autoComplete="off"
            className="bg-white"
            onChange={(event) => patch({ cabinetdealzLine: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">{tx("Shown in the email signature. Defaults to")} {DEFAULT_CONTACT_LINE}{tx(". A saved email or phone replaces it.")}</p>
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label htmlFor="sequence-demo-link">{tx("Demo link")}</Label>
          <Input
            id="sequence-demo-link"
            value={form.demoLink}
            maxLength={512}
            placeholder="https://"
            className="bg-white"
            onChange={(event) => patch({ demoLink: event.target.value })}
          />
          <p className="text-xs text-muted-foreground">{tx("Sample page used as the demo link in Email 2.")}</p>
        </div>
      </div>

      {problem && <p className="text-sm text-destructive" role="alert" data-testid="sequence-settings-error">{problem}</p>}
      {notice && <p className="text-sm text-muted-foreground" role="status" data-testid="sequence-settings-notice">{notice}</p>}

      <Button type="button" disabled={Boolean(problem) || save.isPending} onClick={onSave} className="bg-[var(--color-navy,#1a2b4a)] text-white" data-testid="sequence-settings-save">
        {save.isPending ? tx("Saving…") : tx("Save sequence settings")}
      </Button>

      <CadenceStatusReadout status={status} error={statusError} loading={!fixture && statusQuery.isLoading} />

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent
          data-testid="cadence-confirm"
          onCloseAutoFocus={(event) => {
            // Returning focus to the switch delivers another click and would
            // open this dialog again. Cancel must leave the cadence off.
            event.preventDefault();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Turn on the send cadence?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tx("Old Guys Cabinetry will queue shop and fabricator emails Monday through Friday, up to the daily cap. This does not save the change and does not send email. The cadence stays off until you confirm, then click Save sequence settings.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="cadence-confirm-cancel">{tx("Keep cadence off")}</AlertDialogCancel>
            <AlertDialogAction
              data-testid="cadence-confirm-on"
              onClick={() => {
                setCadenceConfirmed(true);
                setForm((current) => ({ ...current, cadenceEnabled: true }));
              }}
            >
              {tx("Turn cadence on")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function CadenceStatusReadout({
  status,
  error,
  loading,
}: {
  status: CadenceStatusResult | null | undefined;
  error: SequenceProcedureError | null | undefined;
  loading: boolean;
}) {
  const { tx } = useAdminCopy();
  return (
    <div className="rounded-md border border-border bg-muted/30 p-3 space-y-2" data-testid="cadence-status">
      <h5 className="text-sm font-semibold text-foreground">{tx("Cadence status")}</h5>
      {loading && !status ? <p className="text-sm text-muted-foreground">{tx("Loading cadence status…")}</p> : null}
      {error ? <p className="text-sm text-muted-foreground">{tx("Cadence status isn't available yet.")}</p> : null}
      {status ? <CadenceStatusBody status={status} /> : null}
    </div>
  );
}

function CadenceStatusBody({ status }: { status: CadenceStatusResult }) {
  const { tx } = useAdminCopy();
  const active = status.activeSegment ? status.segments.find((segment) => segment.segment === status.activeSegment) : null;
  const activeLabel = active?.label ?? (status.activeSegment ? SEGMENT_LABELS[status.activeSegment] : "None");
  return (
    <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
      <div>
        <dt className="inline font-medium">{tx("Cadence:")} </dt>
        <dd className="inline" data-testid="cadence-status-state">{status.experimentEnabled ? tx("On (Mon to Fri)") : tx("Off")}</dd>
      </div>
      <div>
        <dt className="inline font-medium">{tx("Today:")} </dt>
        <dd className="inline">{formatSequenceDate(status.today)}{status.weekday ? tx(" (weekday)") : tx(" (weekend)")}</dd>
      </div>
      <div>
        <dt className="inline font-medium">{tx("Daily cap:")} </dt>
        <dd className="inline">{status.experimentEnabled && status.dailyCap != null ? status.dailyCap : tx("Not applied while the cadence is off")}</dd>
      </div>
      <div>
        <dt className="inline font-medium">{tx("From name:")} </dt>
        <dd className="inline">{status.fromDisplayName}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="inline font-medium">{tx("Active segment:")} </dt>
        <dd className="inline">{status.activeSegment ? tx("{0} · {1} Email 1s remaining", { "0": activeLabel, "1": status.activeSegmentRemaining }) : tx("No segment waiting")}</dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="inline font-medium">{tx("Contacts:")} </dt>
        <dd className="inline">{status.overall.started} {tx("started ·")} {status.overall.remaining} {tx("remaining ·")} {status.overall.total} {tx("in the sequence")}</dd>
      </div>
      {status.email1sHeldUntil ? (
        <div className="sm:col-span-2">
          <dt className="inline font-medium">{tx("Next segment waits until:")} </dt>
          <dd className="inline">{formatSequenceDate(status.email1sHeldUntil)}</dd>
        </div>
      ) : null}
      <div className="sm:col-span-2">
        <dt className="font-medium">{tx("Sent today")}</dt>
        <dd className="text-muted-foreground">
          {status.segments.map((segment) => `${segment.label} ${segment.sentToday}`).join(" · ") || tx("None")}
        </dd>
      </div>
      <div className="sm:col-span-2">
        <dt className="font-medium">{tx("Recent send days")}</dt>
        <dd className="text-muted-foreground">
          {status.log.length === 0
            ? tx("No send days recorded.")
            : status.log.slice(0, 6).map((row) => `${formatSequenceDate(row.day)} · ${SEGMENT_LABELS[row.segment] ?? row.segment} · ${row.sentCount}`).join("; ")}
        </dd>
      </div>
    </dl>
  );
}
