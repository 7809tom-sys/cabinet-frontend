// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const checkoutStatus = vi.hoisted(() => vi.fn());

vi.mock("wouter", () => ({
  useSearch: () => "?session_id=cs_test_affiliate",
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    orders: {
      stripeCheckoutStatus: {
        useQuery: () => checkoutStatus(),
      },
    },
  },
}));

import CheckoutSuccess from "./CheckoutSuccess";

afterEach(() => {
  cleanup();
  checkoutStatus.mockReset();
});

function paidCheckout(breakdown: Record<string, number>) {
  return {
    data: {
      requestNumber: "CD-AFF1",
      paid: true,
      paymentPending: false,
      amountCents: 561250,
      breakdown: {
        merchandiseCents: 525000,
        discountCents: 0,
        freightCents: 0,
        salesTaxCents: 0,
        ...breakdown,
      },
    },
    isLoading: false,
    error: null,
  };
}

describe("CheckoutSuccess affiliate invoice breakdown", () => {
  it("hides internal affiliate fees on a homeowner retail receipt", () => {
    checkoutStatus.mockReturnValue(paidCheckout({
      merchandiseCents: 44900,
      freightCents: 4700,
      salesTaxCents: 2400,
      damageFeeCents: 0,
      techFeeCents: 0,
      cardFeeCents: 0,
      baseCostCents: 500000,
      affiliateMarkupCents: 25000,
    }));
    render(<CheckoutSuccess />);
    expect(screen.getByText("Merchandise")).toBeTruthy();
    expect(screen.queryByText("Base cabinetry cost")).toBeNull();
    expect(screen.queryByText(/Affiliate markup/)).toBeNull();
    expect(screen.queryByText("Damage fee")).toBeNull();
    expect(screen.queryByText("Approved affiliate fees")).toBeNull();
  });

  it("shows base cost and the 5% affiliate markup on an affiliate cost invoice", () => {
    checkoutStatus.mockReturnValue(paidCheckout({
      damageFeeCents: 5250,
      techFeeCents: 10000,
      cardFeeCents: 21000,
      baseCostCents: 500000,
      affiliateMarkupCents: 25000,
      affiliateCostCents: 525000,
      affiliateMarkupBps: 500,
    }));
    render(<CheckoutSuccess />);
    expect(screen.getByText("Base cabinetry cost").nextElementSibling?.textContent).toBe("$5,000.00");
    expect(screen.getByText("Affiliate markup (5%)").nextElementSibling?.textContent).toBe("+$250.00");
    expect(screen.getByText("Affiliate cabinet cost").nextElementSibling?.textContent).toBe("$5,250.00");
    expect(screen.getByText("Damage fee").nextElementSibling?.textContent).toBe("$52.50");
    expect(screen.getByText("Tech fee").nextElementSibling?.textContent).toBe("$100.00");
    expect(screen.getByText("Card fee").nextElementSibling?.textContent).toBe("$210.00");
  });
});
