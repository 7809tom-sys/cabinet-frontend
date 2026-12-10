// @vitest-environment jsdom
/**
 * Checkout loop: Submit sends a cabinet freight token and a hardware freight
 * token. When the server rejected the HARDWARE token (stale or expired), the
 * page only refetched the cabinet quote, so the same stale hardware token went
 * back on the next Submit and the customer looped. Submit was also enabled
 * while the hardware quote was still loading.
 */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isStaleShippingQuoteError, refreshShippingQuotes } from "@/lib/shippingQuoteRefresh";

const h = vi.hoisted(() => ({
  createRequestOptions: null as null | { onError?: (error: { message: string }) => unknown },
  mutate: { mutate: vi.fn(), isPending: false },
  freightRefetch: vi.fn(),
  hardwareRefetch: vi.fn(),
  freightFetching: false,
  hardwareFetching: false,
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: (() => {
    const useQuery = (data: unknown) => () => ({ data, isLoading: false });
    return {
      cabinets: { list: { useQuery: useQuery({ items: [] }) } },
      affiliates: { byCode: { useQuery: useQuery(null) } },
      location: {
        pickupOptions: { useQuery: useQuery({ options: [] }) },
        getTaxRate: { useQuery: useQuery(null) },
      },
      freight: {
        estimate: {
          useQuery: () => ({
            data: { available: true, totalCents: 10000, quoteToken: "cabinet-token" },
            isLoading: false,
            isFetching: h.freightFetching,
            isError: false,
            refetch: h.freightRefetch,
          }),
        },
        lookupZip: { useQuery: useQuery(null) },
      },
      hardware: {
        quote: {
          useQuery: () => ({
            data: { available: true, totalCents: 0, quoteToken: "hardware-token" },
            isLoading: false,
            isFetching: h.hardwareFetching,
            isError: false,
            refetch: h.hardwareRefetch,
          }),
        },
      },
      orders: {
        touchUpKit: { useQuery: useQuery(null) },
        stylesForCabinets: { useQuery: useQuery([]) },
        recommendAddOns: { useQuery: useQuery(null) },
        priceLines: { useQuery: useQuery({ prices: [{ cabinetId: 9390025, unitPrice: 197.63, myCost: null }] }) },
        saveAlias: { useMutation: () => h.mutate },
        createRequest: {
          useMutation: (options: typeof h.createRequestOptions) => {
            h.createRequestOptions = options;
            return h.mutate;
          },
        },
        confirm: { useMutation: () => h.mutate },
      },
      pantry: { listBottoms: { useQuery: useQuery([]) } },
      countertopBilling: { forState: { useQuery: useQuery({ state: null, autoBill: false }) } },
      storefront: { brandingForSlug: { useQuery: useQuery(null) } },
      shippingQuotes: {
        requestEstimate: { useMutation: () => h.mutate },
        requestManualQuote: { useMutation: () => h.mutate },
      },
      installationEstimates: { forOrderConfirmation: { useQuery: useQuery(null) } },
      useUtils: () => ({ client: { coupons: { validate: { query: vi.fn() } } }, pantry: { pairForBottom: { fetch: vi.fn() } }, orders: { myRequests: { invalidate: vi.fn() } } }),
    };
  })(),
}));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null, isAuthenticated: false }) }));
vi.mock("@/hooks/useReferral", () => ({ readAffiliateSlug: () => null, readReferralCode: () => null, setReferralCode: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ t: (key: string) => key }) }));
vi.mock("sonner", () => ({ toast: h.toast }));

import { OrderReview } from "./OrderReview";

// A cabinet (cabinet freight quote) and a hardware pull (hardware quote).
const LINES = [
  { rawCode: "CBLPN2", normalized: "CBLPN2", qty: 1, cabinetId: 9390025, masterCode: "CBLPN2", description: "Corbel", matched: true, confidence: "exact" as const },
  {
    rawCode: "PULL-1", normalized: "PULL-1", qty: 2, cabinetId: null, masterCode: "PULL-1", description: "Bar pull", matched: true, confidence: "exact" as const,
    cartProductKind: "hardware" as const, cartVendorProductId: 77,
  },
];

function renderCheckout() {
  return render(
    <OrderReview
      lines={LINES as never}
      source="manual"
      initialStyleId={null}
      initialTier="homeowner"
      onLinesChange={vi.fn()}
      onReset={vi.fn()}
    />,
  );
}

function submitButton(): HTMLButtonElement {
  return screen.getByRole("button", { name: /or_submit_request/ }) as HTMLButtonElement;
}

async function serverRejects(message: string) {
  await act(async () => {
    await h.createRequestOptions?.onError?.({ message });
  });
}

const STALE_HARDWARE = "The Hardware Resources shipping quote no longer matches this order. Request a new quote.";
const STALE_CABINET = "The shipping quote no longer matches this order. Request a new quote.";
const EXPIRED = "Freight quote has expired. Request a new live shipping quote.";
const MISSING_HARDWARE = "Request the current consolidated Hardware Resources shipping quote before submitting this order.";

const fresh = (token: string) => ({ data: { quoteToken: token }, isError: false });

describe("checkout shipping quote refresh (Submit loop)", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_VERCEL_ENV", "production");
    h.createRequestOptions = null;
    h.freightRefetch.mockReset().mockResolvedValue(fresh("cabinet-token-2"));
    h.hardwareRefetch.mockReset().mockResolvedValue(fresh("hardware-token-2"));
    h.freightFetching = false;
    h.hardwareFetching = false;
    for (const fn of Object.values(h.toast)) fn.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  it("refetches the hardware quote, not only the cabinet quote, when the hardware token is stale", async () => {
    renderCheckout();
    await serverRejects(STALE_HARDWARE);
    expect(h.hardwareRefetch).toHaveBeenCalledTimes(1);
    expect(h.freightRefetch).toHaveBeenCalledTimes(1);
    expect(h.toast.info).toHaveBeenCalledWith("Refreshing your verified shipping quote", expect.anything());
    expect(submitButton().disabled).toBe(false);
  });

  it("refetches both quotes when the cabinet quote no longer matches or a quote has expired", async () => {
    renderCheckout();
    await serverRejects(STALE_CABINET);
    await serverRejects(EXPIRED);
    expect(h.hardwareRefetch).toHaveBeenCalledTimes(2);
    expect(h.freightRefetch).toHaveBeenCalledTimes(2);
  });

  it("fetches the hardware quote again when the server says none was sent", async () => {
    renderCheckout();
    await serverRejects(MISSING_HARDWARE);
    expect(h.hardwareRefetch).toHaveBeenCalledTimes(1);
    expect(h.toast.info).toHaveBeenCalledWith("Refreshing your verified shipping quote", expect.anything());
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(submitButton().disabled).toBe(false);
  });

  it("shows the retry message when the missing hardware quote still cannot be fetched", async () => {
    h.hardwareRefetch.mockResolvedValueOnce({ data: { quoteToken: null }, isError: false });
    renderCheckout();
    await serverRejects(MISSING_HARDWARE);
    expect(screen.getByTestId("shipping-quote-refresh-failed")).toBeTruthy();
    expect(submitButton().disabled).toBe(true);
  });

  it("shows the refreshing message and keeps Submit disabled until both quotes are back", async () => {
    let finishHardware: (value: unknown) => void = () => {};
    h.hardwareRefetch.mockReturnValue(new Promise((resolve) => { finishHardware = resolve; }));
    renderCheckout();
    let pending: unknown;
    act(() => { pending = h.createRequestOptions?.onError?.({ message: STALE_HARDWARE }); });
    expect(await screen.findByTestId("shipping-quote-refreshing")).toBeTruthy();
    expect(submitButton().disabled).toBe(true);
    await act(async () => {
      finishHardware(fresh("hardware-token-2"));
      await pending;
    });
    expect(screen.queryByTestId("shipping-quote-refreshing")).toBeNull();
    expect(submitButton().disabled).toBe(false);
  });

  it("shows a clear message with a retry button when a quote cannot be refreshed, and recovers", async () => {
    h.hardwareRefetch.mockResolvedValueOnce({ data: { quoteToken: null }, isError: false });
    renderCheckout();
    await serverRejects(STALE_HARDWARE);
    expect(screen.getByTestId("shipping-quote-refresh-failed").textContent).toContain("could not refresh your verified shipping quote");
    expect(submitButton().disabled).toBe(true);

    await act(async () => {
      fireEvent.click(screen.getByTestId("shipping-quote-retry"));
    });
    expect(h.hardwareRefetch).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("shipping-quote-refresh-failed")).toBeNull();
    expect(submitButton().disabled).toBe(false);
  });

  it("keeps Submit enabled when neither quote is loading", () => {
    renderCheckout();
    expect(submitButton().disabled).toBe(false);
  });

  it("disables Submit while the hardware quote is loading", () => {
    h.hardwareFetching = true;
    renderCheckout();
    expect(submitButton().disabled).toBe(true);
  });

  it("disables Submit while the cabinet quote is loading", () => {
    h.freightFetching = true;
    renderCheckout();
    expect(submitButton().disabled).toBe(true);
  });
});

describe("shipping quote refresh helper", () => {
  it("recognises every stale or expired quote message the server sends", () => {
    expect(isStaleShippingQuoteError(STALE_HARDWARE)).toBe(true);
    expect(isStaleShippingQuoteError(STALE_CABINET)).toBe(true);
    expect(isStaleShippingQuoteError(EXPIRED)).toBe(true);
    expect(isStaleShippingQuoteError(MISSING_HARDWARE)).toBe(true);
    expect(isStaleShippingQuoteError("A current approved Hardware Resources price is unavailable for PULL-1.")).toBe(false);
  });

  it("succeeds only when every needed quote returns a fresh token", async () => {
    const ok = vi.fn().mockResolvedValue(fresh("t"));
    const noToken = vi.fn().mockResolvedValue({ data: { quoteToken: null } });
    const errored = vi.fn().mockResolvedValue({ data: null, isError: true });
    const thrown = vi.fn().mockRejectedValue(new Error("network"));
    const unused = vi.fn();
    expect(await refreshShippingQuotes([{ needed: true, refetch: ok }, { needed: false, refetch: unused }])).toEqual({ ok: true });
    expect(unused).not.toHaveBeenCalled();
    expect(await refreshShippingQuotes([{ needed: true, refetch: ok }, { needed: true, refetch: noToken }])).toEqual({ ok: false });
    expect(await refreshShippingQuotes([{ needed: true, refetch: errored }])).toEqual({ ok: false });
    expect(await refreshShippingQuotes([{ needed: true, refetch: thrown }])).toEqual({ ok: false });
  });
});
