// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SequenceSettingsCard } from "./SequenceSettingsCard";
import { ContactSequenceSchedule } from "./ContactSequenceSchedule";
import type { CadenceStatusResult, SequenceConfigResult, SequencePreviewResult } from "@/lib/crmSequenceProcedures";

const calls: Array<{ kind: string; input: unknown }> = [];

const config: SequenceConfigResult = {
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
  activeSegmentRemaining: 12,
  email1sHeldUntil: null,
  overallRemaining: 12,
  overall: { total: 12, started: 0, remaining: 12 },
  fromDisplayName: "Old Guys Cabinetry",
  segments: [
    { segment: "A", label: "Shops with no website", total: 12, started: 0, remaining: 12, paused: 0, queued: 0, sentToday: 0 },
    { segment: "B", label: "Shops with a website", total: 0, started: 0, remaining: 0, paused: 0, queued: 0, sentToday: 0 },
    { segment: "C", label: "Fabricators", total: 0, started: 0, remaining: 0, paused: 0, queued: 0, sentToday: 0 },
  ],
  log: [],
};

const state: {
  configData?: SequenceConfigResult;
  configError: { message: string; data?: { code?: string } } | null;
  configLoading: boolean;
  statusData?: CadenceStatusResult;
  preview?: SequencePreviewResult;
  previewError: { message: string; data?: { code?: string } } | null;
} = {
  configData: config,
  configError: null,
  configLoading: false,
  statusData: status,
  previewError: null,
};

vi.mock("@/lib/crmSequenceProcedures", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/crmSequenceProcedures")>();
  return {
    ...actual,
    useCrmSequenceApi: () => ({
      sequenceConfig: {
        useQuery: () => ({ data: state.configData, isLoading: state.configLoading, error: state.configError }),
      },
      cadenceStatus: {
        useQuery: () => ({ data: state.statusData, isLoading: false, error: null }),
      },
      saveSequenceConfig: {
        useMutation: () => ({
          mutate: (input: unknown) => { calls.push({ kind: "save", input }); },
          isPending: false,
        }),
      },
      sequencePreview: {
        useQuery: () => ({ data: state.preview, isLoading: false, error: state.previewError }),
      },
      sequenceSchedule: {
        useMutation: () => ({
          mutate: (input: unknown) => { calls.push({ kind: "schedule", input }); },
          isPending: false,
        }),
      },
      sequenceReschedule: {
        useMutation: () => ({
          mutate: (input: unknown) => { calls.push({ kind: "reschedule", input }); },
          isPending: false,
        }),
      },
    }),
  };
});

const emptyPreview = (dealId: number): SequencePreviewResult => ({
  dealId,
  segment: "A",
  segmentLabel: "Shops with no website",
  spacingBusinessDays: 5,
  sendsEmail: false,
  slots: [
    { step: 1, label: "Email 1", status: "unscheduled", scheduledOn: null },
    { step: 2, label: "Email 2", status: "unscheduled", scheduledOn: null },
    { step: 3, label: "Email 3", status: "unscheduled", scheduledOn: null },
  ],
});

afterEach(() => {
  cleanup();
  calls.length = 0;
  state.configData = config;
  state.configError = null;
  state.configLoading = false;
  state.statusData = status;
  state.preview = undefined;
  state.previewError = null;
});

describe("Sequence settings card", () => {
  it("loads with the cadence off, cap 30, and a read-only status", async () => {
    render(<SequenceSettingsCard />);
    const toggle = await screen.findByRole("switch", { name: "Send cadence (Mon to Fri)" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect((screen.getByLabelText("Daily send cap (20 to 50)") as HTMLInputElement).value).toBe("30");
    expect(screen.getByTestId("cadence-status-state").textContent).toBe("Off");
    expect(screen.getByText("Contact line (email or phone)")).toBeTruthy();
    expect((screen.getByLabelText("Contact line (email or phone)") as HTMLInputElement).value).toBe("sales@oldguyscabinetry.com");
    expect(screen.getByText("Demo link")).toBeTruthy();
    expect(calls).toEqual([]);
  });

  it("stores the sales email when no contact line is saved", async () => {
    render(<SequenceSettingsCard />);
    await screen.findByRole("switch", { name: "Send cadence (Mon to Fri)" });
    fireEvent.click(screen.getByTestId("sequence-settings-save"));
    expect(calls).toEqual([{
      kind: "save",
      input: {
        cabinetdealzLine: "sales@oldguyscabinetry.com",
        demoLink: null,
        cadenceEnabled: false,
        cadenceDailyCap: 30,
      },
    }]);
  });

  it("shows a saved contact line instead of the default", async () => {
    state.configData = { ...config, cabinetdealzLine: "(941) 555-0100" };
    render(<SequenceSettingsCard />);
    const line = await screen.findByLabelText("Contact line (email or phone)") as HTMLInputElement;
    expect(line.value).toBe("(941) 555-0100");
    expect(calls).toEqual([]);
  });

  it("shows a saved on switch without saving", async () => {
    state.configData = { ...config, cadenceEnabled: true, cadenceDailyCap: 40 };
    state.statusData = { ...status, experimentEnabled: true, dailyCap: 40 };
    render(<SequenceSettingsCard />);
    const toggle = await screen.findByRole("switch", { name: "Send cadence (Mon to Fri)" });
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect((screen.getByLabelText("Daily send cap (20 to 50)") as HTMLInputElement).value).toBe("40");
    expect(calls).toEqual([]);
  });

  it("asks before turning the cadence on and does not save from the dialog", async () => {
    render(<SequenceSettingsCard />);
    const toggle = await screen.findByRole("switch", { name: "Send cadence (Mon to Fri)" });
    fireEvent.click(toggle);
    expect(await screen.findByTestId("cadence-confirm")).toBeTruthy();
    expect(screen.getByText("Turn on the send cadence?")).toBeTruthy();
    fireEvent.click(screen.getByTestId("cadence-confirm-cancel"));
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(calls).toEqual([]);

    fireEvent.click(toggle);
    fireEvent.click(await screen.findByTestId("cadence-confirm-on"));
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(calls).toEqual([]);
  });

  it("saves a typed phone and demo link with the cadence still off", async () => {
    render(<SequenceSettingsCard />);
    await screen.findByRole("switch", { name: "Send cadence (Mon to Fri)" });
    fireEvent.change(screen.getByLabelText("Contact line (email or phone)"), { target: { value: "(941) 555-0199" } });
    fireEvent.change(screen.getByLabelText("Demo link"), { target: { value: "https://cabinetdealz.com/demo" } });
    fireEvent.click(screen.getByTestId("sequence-settings-save"));
    expect(calls).toEqual([{
      kind: "save",
      input: {
        cabinetdealzLine: "(941) 555-0199",
        demoLink: "https://cabinetdealz.com/demo",
        cadenceEnabled: false,
        cadenceDailyCap: 30,
      },
    }]);
  });

  it("blocks a daily cap outside 20 to 50", async () => {
    render(<SequenceSettingsCard />);
    await screen.findByRole("switch", { name: "Send cadence (Mon to Fri)" });
    fireEvent.change(screen.getByLabelText("Daily send cap (20 to 50)"), { target: { value: "15" } });
    fireEvent.click(screen.getByTestId("sequence-settings-save"));
    expect(screen.getByTestId("sequence-settings-error").textContent).toMatch(/20 to 50/);
    expect(calls).toEqual([]);
  });

  it("shows the friendly unavailable state when the procedure errors", () => {
    state.configError = { message: "No procedure found on path \"crmOutreach.sequenceConfig\"", data: { code: "NOT_FOUND" } };
    state.configData = undefined;
    render(<SequenceSettingsCard />);
    expect(screen.getByTestId("sequence-settings-unavailable").textContent).toContain("Sequence settings aren't available yet");
    expect(screen.queryByRole("switch")).toBeNull();
    expect(calls).toEqual([]);
  });
});

describe("Contact sequence schedule", () => {
  it("shows Email 2 and Email 3 five business days after Email 1 and schedules without sending", async () => {
    state.preview = emptyPreview(42);
    render(<ContactSequenceSchedule dealId={42} contactLabel="Harbor Cabinets" />);
    fireEvent.click(screen.getByTestId("email-dates-42"));
    const input = await screen.findByTestId("email-1-42");
    fireEvent.change(input, { target: { value: "2026-12-18" } });
    expect(screen.getByTestId("email-2-shown-42").getAttribute("data-date")).toBe("2026-12-25");
    expect(screen.getByTestId("email-3-shown-42").getAttribute("data-date")).toBe("2027-01-01");
    fireEvent.click(screen.getByTestId("schedule-email-1-42"));
    expect(calls).toEqual([{
      kind: "schedule",
      input: { dealId: 42, email1On: "2026-12-18", spacingBusinessDays: 5 },
    }]);
  });

  it("reschedules Email 1 when a date is already saved", async () => {
    state.preview = {
      ...emptyPreview(42),
      slots: [
        { step: 1, label: "Email 1", status: "queued", scheduledOn: "2026-12-18" },
        { step: 2, label: "Email 2", status: "queued", scheduledOn: "2026-12-25" },
        { step: 3, label: "Email 3", status: "queued", scheduledOn: "2027-01-01" },
      ],
    };
    render(<ContactSequenceSchedule dealId={42} contactLabel="Harbor Cabinets" defaultOpen />);
    await waitFor(() => expect((screen.getByTestId("email-1-42") as HTMLInputElement).value).toBe("2026-12-18"));
    const input = screen.getByTestId("email-1-42");
    fireEvent.change(input, { target: { value: "2026-12-21" } });
    expect(screen.getByTestId("email-2-shown-42").getAttribute("data-date")).toBe("2026-12-28");
    expect(screen.getByTestId("email-3-shown-42").getAttribute("data-date")).toBe("2027-01-04");
    fireEvent.click(screen.getByTestId("schedule-email-1-42"));
    expect(calls).toEqual([{
      kind: "reschedule",
      input: { dealId: 42, step: 1, scheduledOn: "2026-12-21" },
    }]);
  });

  it("tells the admin scheduling is not available yet when the procedure is missing", () => {
    state.previewError = { message: "No procedure found on path \"crmOutreach.sequencePreview\"", data: { code: "NOT_FOUND" } };
    render(<ContactSequenceSchedule dealId={7} contactLabel="Stone shop" defaultOpen />);
    expect(screen.getByText("Sequence scheduling isn't available yet.")).toBeTruthy();
    expect(calls).toEqual([]);
  });
});
