/**
 * Optional backend save for Flip Phase 3 admin margin / supplier settings.
 *
 * cabinet-backend may add `flipMyKitchen.admin.setPricingConfig` later. Until
 * that procedure exists, callers keep the localStorage fallback.
 */

import { trpc } from "@/lib/trpc";
import type { FlipPhase3PricingConfig } from "@/lib/flipPhase3Quote";

type ProcedureError = { message?: string; data?: { code?: string } | null };

export type FlipPhase3PricingApi = {
  admin?: {
    setPricingConfig?: {
      useMutation: (options?: {
        onError?: (error: ProcedureError) => void;
      }) => {
        mutateAsync: (input: FlipPhase3PricingConfig) => Promise<unknown>;
        isPending: boolean;
      };
    };
    pricingConfig?: {
      useQuery: (
        input?: undefined,
        options?: { retry?: boolean; enabled?: boolean },
      ) => { data?: Partial<FlipPhase3PricingConfig>; error: ProcedureError | null };
    };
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

export function useFlipPhase3PricingApi(): FlipPhase3PricingApi {
  return (trpc as unknown as { flipMyKitchen: FlipPhase3PricingApi }).flipMyKitchen;
}
