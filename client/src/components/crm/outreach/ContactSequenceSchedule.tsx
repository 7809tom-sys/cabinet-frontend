// Email 1 date for one outreach contact. Emails 2 and 3 are shown five business
// days apart (or the contact's saved gap). Scheduling uses sequenceSchedule the
// first time and sequenceReschedule when Email 1 already has a date. Neither
// call sends email.

import { Component, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  DEFAULT_SPACING_BUSINESS_DAYS,
  followUpDates,
  formatSequenceDate,
  isIsoDate,
  isWeekday,
} from "@shared/crmSequenceDates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useCrmSequenceApi,
  type SequencePreviewResult,
  type SequenceProcedureError,
  type SequenceSlotView,
} from "@/lib/crmSequenceProcedures";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const STATUS_LABELS: Record<string, string> = {
  unscheduled: "Not scheduled",
  queued: "Queued",
  sent: "Sent",
  paused: "Paused",
  stopped_reply: "Stopped after a reply",
};

const SCHEDULE_UNAVAILABLE = "Sequence scheduling isn't available yet.";

type Props = {
  dealId: number;
  contactLabel: string;
  defaultOpen?: boolean;
  /** Sample preview for the dev page. Skips the network and never schedules. */
  fixture?: SequencePreviewResult;
};

class ScheduleBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return <p className="text-xs text-muted-foreground">{SCHEDULE_UNAVAILABLE}</p>;
    return this.props.children;
  }
}

export function ContactSequenceSchedule(props: Props) {
  return (
    <ScheduleBoundary>
      <ContactSequenceScheduleBody {...props} />
    </ScheduleBoundary>
  );
}

function slotOn(preview: SequencePreviewResult | undefined, step: 1 | 2 | 3): SequenceSlotView | undefined {
  return preview?.slots.find((slot) => slot.step === step);
}

function procedureMissing(error: SequenceProcedureError): boolean {
  const code = error.data?.code;
  if (code === "PRECONDITION_FAILED") return true;
  return /no procedure|not found on path|sequence tables|failed to fetch/i.test(error.message);
}

function ContactSequenceScheduleBody({ dealId, contactLabel, defaultOpen = false, fixture }: Props) {
  const { tx } = useAdminCopy();
  const api = useCrmSequenceApi();
  const [open, setOpen] = useState(defaultOpen || Boolean(fixture));
  const previewQuery = api.sequencePreview.useQuery({ dealId }, { retry: false, enabled: open && !fixture });
  const [preview, setPreview] = useState<SequencePreviewResult | undefined>(fixture);
  const [email1, setEmail1] = useState(slotOn(fixture, 1)?.scheduledOn ?? "");
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (fixture || !previewQuery.data) return;
    setPreview(previewQuery.data);
  }, [fixture, previewQuery.data]);

  useEffect(() => {
    if (dirty) return;
    const scheduled = slotOn(preview, 1)?.scheduledOn ?? "";
    setEmail1(scheduled);
  }, [preview, dirty]);

  const schedule = api.sequenceSchedule.useMutation({
    onSuccess: (next) => {
      setPreview(next);
      setDirty(false);
      setNotice("Email 1 is scheduled. Nothing was sent.");
      toast.success(tx("Email 1 is scheduled. Nothing was sent."));
    },
    onError: (error) => setNotice(procedureMissing(error) ? SCHEDULE_UNAVAILABLE : error.message),
  });
  const reschedule = api.sequenceReschedule.useMutation({
    onSuccess: (next) => {
      setPreview(next);
      setDirty(false);
      setNotice("Email 1 date updated. Nothing was sent.");
      toast.success(tx("Email 1 date updated. Nothing was sent."));
    },
    onError: (error) => setNotice(procedureMissing(error) ? SCHEDULE_UNAVAILABLE : error.message),
  });

  if (!open) {
    return (
      <Button type="button" size="sm" variant="ghost" data-testid={`email-dates-${dealId}`} onClick={() => setOpen(true)}>
        {tx("Email 1 date")}
      </Button>
    );
  }

  const livePreview = fixture ?? preview ?? previewQuery.data;
  const spacing = livePreview?.spacingBusinessDays ?? DEFAULT_SPACING_BUSINESS_DAYS;
  const saved1 = slotOn(livePreview, 1)?.scheduledOn ?? "";
  const email1Status = slotOn(livePreview, 1)?.status ?? "unscheduled";
  const locked = email1Status === "sent" || email1Status === "stopped_reply";
  const draft = email1 && isIsoDate(email1) ? followUpDates(email1, spacing) : null;
  const showingDraft = Boolean(draft && email1 !== saved1);
  const email2 = showingDraft ? draft?.email2On : slotOn(livePreview, 2)?.scheduledOn ?? draft?.email2On ?? null;
  const email3 = showingDraft ? draft?.email3On : slotOn(livePreview, 3)?.scheduledOn ?? draft?.email3On ?? null;
  const pending = schedule.isPending || reschedule.isPending;
  const unavailable = !fixture && previewQuery.error && procedureMissing(previewQuery.error);

  const apply = () => {
    if (!email1 || !isIsoDate(email1) || locked) return;
    if (fixture) {
      const dates = followUpDates(email1, spacing);
      setPreview({
        dealId,
        segment: fixture.segment,
        segmentLabel: fixture.segmentLabel,
        spacingBusinessDays: spacing,
        sendsEmail: false,
        slots: [
          { step: 1, label: "Email 1", status: "queued", scheduledOn: email1 },
          { step: 2, label: "Email 2", status: "queued", scheduledOn: dates.email2On },
          { step: 3, label: "Email 3", status: "queued", scheduledOn: dates.email3On },
        ],
      });
      setDirty(false);
      setNotice("Preview only. Nothing was scheduled.");
      return;
    }
    if (!saved1) schedule.mutate({ dealId, email1On: email1, spacingBusinessDays: spacing });
    else reschedule.mutate({ dealId, step: 1, scheduledOn: email1 });
  };

  return (
    <div className="space-y-2 rounded border border-border bg-white p-3" data-testid={`sequence-schedule-${dealId}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-foreground">{tx("Email dates ·")} {contactLabel}</p>
        {livePreview ? <p className="text-xs text-muted-foreground">{livePreview.segmentLabel}</p> : null}
      </div>
      {unavailable ? <p className="text-sm text-muted-foreground">{SCHEDULE_UNAVAILABLE}</p> : null}
      {!unavailable && previewQuery.isLoading && !livePreview ? <p className="text-xs text-muted-foreground">{tx("Loading email dates…")}</p> : null}
      {!unavailable && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor={`email-1-${dealId}`}>{tx("Email 1 date")}</Label>
              <Input
                id={`email-1-${dealId}`}
                type="date"
                value={email1}
                disabled={locked || pending}
                className="bg-white w-44"
                data-testid={`email-1-${dealId}`}
                onChange={(event) => {
                  setDirty(true);
                  setNotice(null);
                  setEmail1(event.target.value);
                }}
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={locked || pending || !draft || email1 === saved1}
              data-testid={`schedule-email-1-${dealId}`}
              onClick={apply}
            >
              {saved1 ? tx("Update Email 1 date") : tx("Schedule Email 1")}
            </Button>
          </div>
          {email1 && isIsoDate(email1) && !isWeekday(email1) ? (
            <p className="text-xs text-muted-foreground">{tx("The send cadence runs Monday to Friday, so a weekend Email 1 waits until the next weekday.")}</p>
          ) : null}
          {locked ? (
            <p className="text-xs text-muted-foreground">
              {email1Status === "sent" ? tx("Email 1 was already sent.") : tx("A reply stopped this sequence.")}
            </p>
          ) : null}
          <dl className="grid gap-1 text-sm sm:grid-cols-3">
            <DateLine label={tx("Email 1")} iso={email1 && isIsoDate(email1) ? email1 : null} status={email1Status} testId={`email-1-shown-${dealId}`} />
            <DateLine label={tx("Email 2")} iso={email2 ?? null} status={slotOn(livePreview, 2)?.status} testId={`email-2-shown-${dealId}`} />
            <DateLine label={tx("Email 3")} iso={email3 ?? null} status={slotOn(livePreview, 3)?.status} testId={`email-3-shown-${dealId}`} />
          </dl>
          <p className="text-xs text-muted-foreground">{tx("Emails 2 and 3 are")} {spacing === 5 ? tx("five") : spacing} {tx("business days apart. Scheduling does not send them.")}</p>
        </>
      )}
      {notice ? <p className="text-sm text-muted-foreground" role="status">{notice}</p> : null}
      {!fixture && previewQuery.error && !procedureMissing(previewQuery.error) ? (
        <p className="text-sm text-destructive" role="alert">{previewQuery.error.message}</p>
      ) : null}
    </div>
  );
}

function DateLine({ label, iso, status, testId }: { label: string; iso: string | null; status?: string; testId: string }) {
  const { tx } = useAdminCopy();
  return (
    <div data-testid={testId} data-date={iso ?? ""}>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd>{iso ? formatSequenceDate(iso) : tx("Not scheduled")}{status && status !== "unscheduled" ? tx(" · {0}", { "0": STATUS_LABELS[status] ?? status }) : ""}</dd>
    </div>
  );
}
