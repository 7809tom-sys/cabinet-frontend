/**
 * Optional backend save for Flip Phase 3 admin margin / supplier settings.
 *
 * Live pricing lives at `flipMyKitchen.projects.getPricingConfig`. Until that
 * procedure is reachable, callers keep the localStorage fallback.
 */

import { trpc } from "@/lib/trpc";
import type { FlipPhase3PricingConfig } from "@/lib/flipPhase3Quote";

type ProcedureError = { message?: string; data?: { code?: string } | null };

type PricingMutation = {
  useMutation: (options?: {
    onError?: (error: ProcedureError) => void;
  }) => {
    mutateAsync: (input: Partial<FlipPhase3PricingConfig> | FlipPhase3PricingConfig) => Promise<unknown>;
    isPending: boolean;
  };
};

type PricingQuery = {
  useQuery: (
    input?: undefined,
    options?: { retry?: boolean; enabled?: boolean },
  ) => { data?: Partial<FlipPhase3PricingConfig> | Record<string, unknown>; error: ProcedureError | null };
};

export type FlipPhase3PricingProjectsApi = {
  getPricingConfig?: PricingQuery;
  updatePricingConfig?: PricingMutation;
};

export type FlipPhase3PricingApi = {
  getPricingConfig?: PricingQuery;
  updatePricingConfig?: PricingMutation;
  projects?: FlipPhase3PricingProjectsApi;
  admin?: {
    setPricingConfig?: PricingMutation;
    pricingConfig?: PricingQuery;
  };
};

export function isMissingFlipPricingProcedure(message: string | null | undefined): boolean {
  const text = (message ?? "").toLowerCase();
  return (
    text.includes("no procedure found") ||
    text.includes("procedure not found") ||
    text.includes("unknown procedure") ||
    (text.includes("flipmykitchen") && text.includes("not found"))
  );
}

/** Prefer the live nested projects procedure, then older top-level aliases. */
export function resolveFlipPhase3PricingApi(
  flipMyKitchen: FlipPhase3PricingApi | null | undefined,
): FlipPhase3PricingApi {
  const projects = flipMyKitchen?.projects;
  return {
    getPricingConfig: projects?.getPricingConfig ?? flipMyKitchen?.getPricingConfig,
    updatePricingConfig: projects?.updatePricingConfig ?? flipMyKitchen?.updatePricingConfig,
    projects,
    admin: flipMyKitchen?.admin,
  };
}

export function useFlipPhase3PricingApi(): FlipPhase3PricingApi {
  const flipMyKitchen = (trpc as unknown as { flipMyKitchen?: FlipPhase3PricingApi }).flipMyKitchen;
  return resolveFlipPhase3PricingApi(flipMyKitchen);
}
