// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FLIP_PHASE3_PRICING_KEY,
  buildFlipPhase3Comparison,
  formatUsd,
  readFlipPhase3PricingConfig,
  type FlipLayoutItem,
} from "@/lib/flipPhase3Quote";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    flipMyKitchen: {},
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import FlipRefacingProgramMarginsAdmin from "./FlipRefacingProgramMarginsAdmin";

function kitchen60005(): FlipLayoutItem[] {
  const items: FlipLayoutItem[] = [];
  for (let i = 0; i < 8; i += 1) {
    items.push({
      kind: "base_cabinet",
      label: `Base ${i + 1}`,
      widthIn: 30,
      fronts: [
        { kind: "door" },
        { kind: "door" },
        { kind: "drawer_front" },
        ...(i < 2 ? [{ kind: "drawer_front" }] : []),
      ],
    });
  }
  for (let i = 0; i < 9; i += 1) {
    items.push({
      kind: "wall_cabinet",
      label: `Wall ${i + 1}`,
      widthIn: 30,
      fronts: i < 3 ? [{ kind: "door" }, { kind: "door" }] : [{ kind: "door" }],
    });
  }
  return items;
}

beforeEach(() => {
  localStorage.removeItem(FLIP_PHASE3_PRICING_KEY);
});

afterEach(() => {
  cleanup();
  localStorage.removeItem(FLIP_PHASE3_PRICING_KEY);
});

describe("Admin Pricing Margins Refacing Program", () => {
  it("shows the default 20% Reface margin, Innovation (Eagle) supplier, and 55% New Kitchen RTA markup", () => {
    render(<FlipRefacingProgramMarginsAdmin />);
    expect(screen.getByText("Refacing Program (Flip My Kitchen)")).toBeTruthy();
    expect(screen.getByTestId("admin-reface-margin-input")).toHaveProperty("value", "20");
    expect(screen.getByTestId("admin-reface-supplier-input")).toHaveProperty("value", "Innovation (Eagle)");
    expect(screen.getByTestId("admin-new-kitchen-rta-markup").textContent).toContain("55%");
    expect(screen.getByTestId("admin-new-kitchen-rta-markup").textContent).toMatch(/New Kitchen RTA only/i);
  });

  it("updates the Reface margin and supplier and flows them through to Reface quotes", async () => {
    render(<FlipRefacingProgramMarginsAdmin />);
    fireEvent.change(screen.getByTestId("admin-reface-margin-input"), { target: { value: "30" } });
    fireEvent.change(screen.getByTestId("admin-reface-supplier-input"), { target: { value: "Eagle Shop" } });
    fireEvent.click(screen.getByTestId("admin-reface-program-save"));

    const config = readFlipPhase3PricingConfig();
    expect(config.refaceMarginPercent).toBe(30);
    expect(config.refaceSupplierName).toBe("Eagle Shop");

    const comparison = buildFlipPhase3Comparison(kitchen60005(), {
      pricingTier: "homeowner",
      pricingConfig: config,
      recomputeFromCost: true,
    });
    expect(formatUsd(comparison.reface.totalUsd)).toBe("$6,777");
    expect(comparison.reface.supplierName).toBe("Eagle Shop");
    expect(comparison.reface.yourCostLabel).toBe("Your Cost: $4,744");
  });
});
