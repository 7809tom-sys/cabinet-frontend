import { trpc } from "@/lib/trpc";

/**
 * Explicit contract for the backend procedures this client calls.
 *
 * Why this file exists: `client/src/lib/trpc.ts` does
 * `import type { AppRouter } from "../../../server/routers"`, but this
 * repository has no `server/` directory (the backend was split out to
 * cabinet-backend and deployed on Railway). The import is type-only, so it is
 * erased at build time: production works, while TypeScript has no router to
 * check against and every procedure name fails with TS2339.
 *
 * Rather than copy the backend router in (a second copy drifts the moment
 * either side changes) or scatter `as any` through components, every untyped
 * call is declared here once, with the shapes the UI actually uses.
 *
 * Rules for this file:
 *  - Add a procedure only when the backend really exposes it.
 *  - Describe only the fields the UI reads, so a backend change that matters
 *    shows up as a type error here rather than as `undefined` on screen.
 *  - These types are a contract, not a mirror of the server. If a procedure
 *    changes shape, update it here in the same commit as the caller.
 */
export type MarginSettings = {
  homeownerMarkupBps: number;
  contractorMarkupBps: number;
  wholesaleMarkupBps: number;
};

export type ServerContract = {
  pricing: {
    /** Live Pricing & Margins settings, admin-only. */
    adminGetMargins: {
      useQuery: () => { data?: { settings: MarginSettings } };
    };
  };
  orders: {
    /**
     * Creates a hosted Stripe Checkout link for an unpaid order and emails the
     * customer a friendly payment link. Admins may use it on any order; an
     * affiliate owner only on an order from their own store. Refuses orders
     * that are already paid or have no payable total.
     */
    paymentLink: {
      useMutation: (options?: {
        onSuccess?: (data: {
          url: string;
          emailedTo?: string | null;
          viaAffiliate?: boolean;
          amountCents: number;
          designPdfAttached?: boolean;
        }) => void;
        onError?: (error: { message?: string }) => void;
      }) => {
        /** Omit amountCents for the full amount due; lower values are partial. */
        mutate: (input: { id: number; amountCents?: number; offerText?: string; couponId?: string }) => void;
        isPending: boolean;
      };
    };
    /** Admin-only alias of paymentLink, used by the admin order page. */
    adminPaymentLink: {
      useMutation: (options?: {
        onSuccess?: (data: {
          url: string;
          emailedTo?: string | null;
          amountCents?: number;
          sentAt?: string | null;
          designPdfAttached?: boolean;
          offerText?: string | null;
          couponLabel?: string | null;
          recorded?: boolean;
          crmLogged?: boolean;
        }) => void;
        onError?: (error: { message?: string }) => void;
      }) => {
        mutate: (input: { id: number; amountCents?: number; email?: string; offerText?: string; couponId?: string }) => void;
        isPending: boolean;
      };
    };
    /** UTC send history. Empty until the payment-link SQL has been run. */
    paymentLinkSends: {
      useQuery: (input: { id: number }) => {
        data?: Array<{
          id: number;
          sentAt: string;
          emailedTo: string | null;
          amountCents: number;
          offerText: string | null;
          stripeCouponName: string | null;
          designPdfAttached: boolean;
        }>;
        isLoading: boolean;
      };
    };
    /** Stripe coupons already on the account. An empty list is a normal answer. */
    paymentLinkCoupons: {
      useQuery: (input?: undefined, options?: { enabled?: boolean }) => {
        data?: Array<{
          id: string;
          name: string;
          percentOff: number | null;
          amountOffCents: number | null;
          currency: string | null;
        }>;
        isLoading: boolean;
      };
    };
  };
};

/**
 * The tRPC client, typed by the contract above instead of the missing router.
 * Use this for procedures absent from the generated client type.
 */
export const serverApi = trpc as unknown as ServerContract;
