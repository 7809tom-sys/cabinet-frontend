// Typed view of cabinet-backend's `designerAccess` router. Every call is
// disabled or unused while the gate flag is off.
import { trpc } from "@/lib/trpc";
import type { AutoDesignAccessStatus } from "@shared/autoDesignAccess";

type ProcedureError = { message: string };
type Query<T> = { data?: T; isLoading: boolean; refetch: () => Promise<unknown> };
type Mutation<I, O> = { mutateAsync: (input: I) => Promise<O>; isPending: boolean; error: ProcedureError | null };

export type AutoDesignPlanId = "design_pack_5" | "designer_unlimited_monthly" | "designer_unlimited_yearly";

export interface DesignerAccessApi {
  status: { useQuery: (input: undefined, opts: { enabled: boolean; retry: false }) => Query<AutoDesignAccessStatus> };
  plans: { useQuery: (input: undefined, opts: { enabled: boolean }) => Query<Array<{ id: AutoDesignPlanId; name: string; priceLabel: string }>> };
  sendCode: { useMutation: () => Mutation<{ phone: string }, { sent: true }> };
  verifyCode: { useMutation: () => Mutation<{ phone: string; code: string }, unknown> };
  startCheckout: { useMutation: () => Mutation<{ plan: AutoDesignPlanId }, { url: string }> };
}

export function useAutoDesignAccessProcedures(): DesignerAccessApi {
  return (trpc as unknown as { designerAccess: DesignerAccessApi }).designerAccess;
}
