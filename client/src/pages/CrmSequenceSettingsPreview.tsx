import { SequenceSettingsCard, SequenceSettingsUnavailable } from "@/components/crm/outreach/SequenceSettingsCard";
import { ContactSequenceSchedule } from "@/components/crm/outreach/ContactSequenceSchedule";
import type { CadenceStatusResult, SequenceConfigResult, SequencePreviewResult } from "@/lib/crmSequenceProcedures";

/**
 * Dev-only view of the Outreach tab's sequence settings, on sample data shaped
 * like crmOutreach.sequenceConfig / cadenceStatus / sequencePreview.
 * Nothing calls the API, nothing is saved, and the cadence stays off.
 */

const config: SequenceConfigResult = {
  // Blank on purpose: the card prefills sales@oldguyscabinetry.com until a line is saved.
  cabinetdealzLine: "",
  demoLink: "",
  cadenceEnabled: false,
  cadenceDailyCap: 30,
  fromDisplayName: "Old Guys Cabinetry",
  capBounds: { min: 20, max: 50, default: 30 },
};

const status: CadenceStatusResult = {
  experimentEnabled: false,
  dailyCap: null,
  capBounds: { min: 20, max: 50, default: 30 },
  today: "2026-12-16",
  weekday: true,
  sendsOnWeekends: true,
  activeSegment: "A",
  activeSegmentRemaining: 180,
  email1sHeldUntil: null,
  overallRemaining: 400,
  overall: { total: 420, started: 20, remaining: 400 },
  fromDisplayName: "Old Guys Cabinetry",
  segments: [
    { segment: "A", label: "Shops with no website", total: 200, started: 20, remaining: 180, paused: 2, queued: 15, sentToday: 0 },
    { segment: "B", label: "Shops with a website", total: 150, started: 0, remaining: 150, paused: 0, queued: 0, sentToday: 0 },
    { segment: "C", label: "Fabricators", total: 70, started: 0, remaining: 70, paused: 0, queued: 0, sentToday: 0 },
  ],
  log: [],
};

const harbor: SequencePreviewResult = {
  dealId: 8801,
  segment: "B",
  segmentLabel: "Shops with a website",
  spacingBusinessDays: 5,
  fromDisplayName: "Old Guys Cabinetry",
  sendsEmail: false,
  slots: [
    { step: 1, label: "Email 1", status: "unscheduled", scheduledOn: null },
    { step: 2, label: "Email 2", status: "unscheduled", scheduledOn: null },
    { step: 3, label: "Email 3", status: "unscheduled", scheduledOn: null },
  ],
};

export default function CrmSequenceSettingsPreview() {
  return (
    <main className="min-h-screen bg-slate-100 p-6">
      <header className="mb-4 max-w-3xl">
        <p className="text-xs uppercase tracking-wide text-[#c9a227]">Old Guys Cabinetry</p>
        <h1 className="text-2xl font-semibold text-[#1a2b4a]">Sales CRM · Outreach</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          The Sequence settings card sits at the top of the Outreach tab. This page uses sample answers with no saved contact line, so that field shows sales@oldguyscabinetry.com. The cadence is off, and nothing is saved or sent.
        </p>
      </header>
      <div className="max-w-3xl space-y-6">
        <SequenceSettingsCard fixture={{ config, status }} />
        <ContactSequenceSchedule dealId={harbor.dealId} contactLabel="Harbor Cabinets" defaultOpen fixture={harbor} />
        <div data-testid="sequence-settings-missing">
          <SequenceSettingsUnavailable />
        </div>
      </div>
    </main>
  );
}
