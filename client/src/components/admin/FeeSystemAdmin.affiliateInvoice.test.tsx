// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("wouter", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

const feeSettings = vi.hoisted(() => ({
  wholesaleMarkupBps: 1500,
  affiliateMarkupBps: 500,
  retailMarkupBps: 2500,
  damageFeeBps: 100,
  techFeeBps: 1000,
  techFeeCapCents: 10000,
  cardFeeBps: 400,
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({ pricing: { adminGetFeeSettings: { invalidate: vi.fn() } } }),
    pricing: {
      adminGetFeeSettings: {
        useQuery: () => ({
          data: feeSettings,
          isLoading: false,
          error: null,
        }),
      },
      adminUpdateFeeSettings: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
    },
  },
}));

import FeeSystemAdmin from "./FeeSystemAdmin";

afterEach(() => {
  cleanup();
});

describe("FeeSystemAdmin live affiliate invoice preview", () => {
  it("renders the $5,000 base chain through card and ACH totals", async () => {
    render(<FeeSystemAdmin />);
    expect(await screen.findByText("Base cabinetry cost")).toBeTruthy();
    expect(screen.getByText("Base cabinetry cost").nextElementSibling?.textContent).toBe("$5,000.00");
    expect(screen.getByText("Affiliate markup (5%)").nextElementSibling?.textContent).toBe("+$250.00");
    expect(screen.getByText("Affiliate cabinet cost").nextElementSibling?.textContent).toBe("$5,250.00");
    expect(screen.getByText("Damage fee (1%)").nextElementSibling?.textContent).toBe("$52.50");
    expect(screen.getByText("Tech fee (10%) (capped)").nextElementSibling?.textContent).toBe("$100.00");
    expect(screen.getByText("Card fee (4%)").nextElementSibling?.textContent).toBe("$210.00");
    expect(screen.getByText("Affiliate cost total (card)").nextElementSibling?.textContent).toBe("$5,612.50");
    expect(screen.getByText("Affiliate cost total (ACH)").nextElementSibling?.textContent).toBe("$5,402.50");
  });
});
