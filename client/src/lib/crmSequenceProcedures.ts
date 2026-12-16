import { trpc } from "@/lib/trpc";

/**
 * Shop and fabricator sequence procedures from cabinet-backend
 * `crmOutreach` on `cursor/crm-sequence-slots-d6af`.
 *
 * Cast until AppRouter lists them. A missing procedure or a missing table
 * comes back as a query error; the Outreach tab shows a friendly unavailable
 * state and the rest of the CRM keeps working.
 *
 * These calls never send mail. Do not add send, test-send, or owner-alert
 * procedures here.
 */

export type SequenceProcedureError = {
  message: string;
  data?: { code?: string } | null;
};

export type SequenceConfigResult = {
  cabinetdealzLine: string;
  demoLink: string;
  cadenceEnabled: boolean;
  cadenceDailyCap: number;
  fromDisplayName: string;
  capBounds: { min: number; max: number; default: number };
};

export type SaveSequenceConfigInput = {
  cabinetdealzLine: string | null;
  demoLink: string | null;
  cadenceEnabled: boolean;
  cadenceDailyCap: number;
};

export type SequenceSlotView = {
  step: 1 | 2 | 3;
  label: string;
  status: string;
  stopReason?: string | null;
  scheduledOn: string | null;
  sentAt?: string | null;
  subject?: string;
};

export type SequencePreviewResult = {
  dealId: number;
  segment: "A" | "B" | "C";
  segmentLabel: string;
  spacingBusinessDays: number;
  fromDisplayName?: string;
  sendsEmail: false;
  slots: SequenceSlotView[];
};

export type CadenceSegmentStatus = {
  segment: "A" | "B" | "C";
  label: string;
  total: number;
  started: number;
  remaining: number;
  paused: number;
  queued: number;
  sentToday: number;
};

export type CadenceStatusResult = {
  experimentEnabled: boolean;
  dailyCap: number | null;
  capBounds: { min: number; max: number; default: number };
  today: string;
  weekday: boolean;
  sendsOnWeekends: boolean;
  activeSegment: "A" | "B" | "C" | null;
  activeSegmentRemaining: number;
  email1sHeldUntil: string | null;
  overallRemaining: number;
  overall: { total: number; started: number; remaining: number };
  fromDisplayName: string;
  segments: CadenceSegmentStatus[];
  log: Array<{ day: string; segment: "A" | "B" | "C"; sentCount: number }>;
};

export type SequenceQuery<T> = {
  data?: T;
  isLoading: boolean;
  isFetching?: boolean;
  error: SequenceProcedureError | null;
};

type QueryOptions = { retry?: boolean; enabled?: boolean };

type Mutation<TInput, TOutput> = {
  mutate: (input: TInput) => void;
  isPending: boolean;
};

export type CrmSequenceApi = {
  sequenceConfig: {
    useQuery: (input: undefined, options?: QueryOptions) => SequenceQuery<SequenceConfigResult>;
  };
  saveSequenceConfig: {
    useMutation: (options?: {
      onSuccess?: (data: SequenceConfigResult) => void;
      onError?: (error: SequenceProcedureError) => void;
    }) => Mutation<SaveSequenceConfigInput, SequenceConfigResult>;
  };
  cadenceStatus: {
    useQuery: (input: undefined, options?: QueryOptions) => SequenceQuery<CadenceStatusResult>;
  };
  sequencePreview: {
    useQuery: (input: { dealId: number }, options?: QueryOptions) => SequenceQuery<SequencePreviewResult>;
  };
  sequenceSchedule: {
    useMutation: (options?: {
      onSuccess?: (data: SequencePreviewResult) => void;
      onError?: (error: SequenceProcedureError) => void;
    }) => Mutation<{ dealId: number; email1On: string; spacingBusinessDays?: number }, SequencePreviewResult>;
  };
  sequenceReschedule: {
    useMutation: (options?: {
      onSuccess?: (data: SequencePreviewResult) => void;
      onError?: (error: SequenceProcedureError) => void;
    }) => Mutation<{ dealId: number; step: 1 | 2 | 3; scheduledOn?: string | null }, SequencePreviewResult>;
  };
};

export function useCrmSequenceApi(): CrmSequenceApi {
  const client = trpc as unknown as { crmOutreach: CrmSequenceApi };
  return client.crmOutreach;
}
