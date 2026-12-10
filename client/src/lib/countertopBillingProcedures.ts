import { trpc } from "@/lib/trpc";
import type { CountertopAmounts, CountertopBillingStatus } from "@shared/countertopBilling";

/**
 * `countertopBilling.*` and `orders.adminCountertop*` ship with the
 * cabinet-backend countertop-billing PR. Cast until AppRouter lists them, the
 * same way crm.customerDesigns is wired (crmCustomerDesignProcedures.ts).
 *
 * Every failure reads as "not ticked": checkout then shows the countertop as an
 * estimate, which matches what the server charges by default.
 */
type QueryResult<T> = {
  data?: T;
  isLoading: boolean;
  error: { message: string } | null;
  refetch: () => Promise<unknown> | void;
};
type MutationResult<I, O> = {
  mutateAsync: (input: I) => Promise<O>;
  isPending: boolean;
};

export type CountertopStateRow = { code: string; name: string; autoBill: boolean };

type Procedures = {
  countertopBilling: {
    forState: { useQuery: (input: { state: string | null }, options?: { enabled?: boolean; retry?: boolean }) => QueryResult<{ state: string | null; autoBill: boolean }> };
    states: { useQuery: (input?: undefined, options?: { retry?: boolean }) => QueryResult<{ schemaReady: boolean; states: CountertopStateRow[] }> };
    setState: { useMutation: () => MutationResult<{ state: string; autoBill: boolean }, { state: string; autoBill: boolean }> };
  };
  orders: {
    adminCountertopBilling: {
      useQuery: (input: { id: number }, options?: { enabled?: boolean; retry?: boolean }) => QueryResult<{
        status: CountertopBillingStatus | null;
        amounts: CountertopAmounts | null;
        totalCents: number;
      }>;
    };
    adminCountertopPaymentLink: {
      useMutation: () => MutationResult<
        { id: number; confirmedMerchandiseCents?: number; confirmedShippingCents?: number },
        { url: string; totalCents: number; merchandiseCents: number; shippingCents: number; taxCents: number; discountCents: number }
      >;
    };
  };
};

function procedures(): Procedures {
  return trpc as unknown as Procedures;
}

/** Does this delivery state bill the countertop with the order? */
export function useCountertopAutoBill(state: string | null | undefined): boolean {
  const code = (state ?? "").trim().toUpperCase();
  const query = procedures().countertopBilling.forState.useQuery(
    { state: code || null },
    { enabled: code.length === 2, retry: false },
  );
  return Boolean(query.data?.autoBill) && !query.error;
}

export function useCountertopBillingStates() {
  return procedures().countertopBilling.states.useQuery(undefined, { retry: false });
}

export function useSetCountertopBillingState() {
  return procedures().countertopBilling.setState.useMutation();
}

export function useAdminCountertopBilling(orderId: number | null | undefined) {
  return procedures().orders.adminCountertopBilling.useQuery(
    { id: orderId ?? 0 },
    { enabled: orderId != null && orderId > 0, retry: false },
  );
}

export function useAdminCountertopPaymentLink() {
  return procedures().orders.adminCountertopPaymentLink.useMutation();
}
