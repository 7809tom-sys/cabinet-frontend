import { describe, expect, it } from "vitest";
import {
  FLIP_NEW_KITCHEN_HOMEOWNER_MARKUP,
  FLIP_NEW_KITCHEN_LTL_FREIGHT_USD,
  applyFlipMarginFloor,
  buildFlipPhase3Comparison,
  computeFlipNewKitchenCabinetCostUsd,
  computeFlipRefaceCostUsd,
  type FlipLayoutItem,
} from "./flipPhase3Quote";

function kitchen60005(): FlipLayoutItem[] {
  const items: FlipLayoutItem[] = [];
  for (let i = 0; i < 8; i += 1) {
    const fronts = [
      { kind: "door" },
      { kind: "door" },
      { kind: "drawer_front" },
      ...(i < 2 ? [{ kind: "drawer_front" }] : []),
    ];
    items.push({ kind: "base_cabinet", label: `Base ${i + 1}`, widthIn: 30, fronts });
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

describe("Flip Phase 3 Your Cost and tier markups", () => {
  it("prices a project=60005-like kitchen from area allowances so New Kitchen follows its cabinet sizes", () => {
    const items = kitchen60005();
    const comparison = buildFlipPhase3Comparison(items, { pricingTier: "homeowner", recomputeFromCost: true });
    expect(comparison.counts).toMatchObject({
      doorCount: 28,
      drawerFrontCount: 10,
      hardwareCount: 38,
      baseCabinetCount: 8,
      wallCabinetCount: 9,
    });
    expect(computeFlipRefaceCostUsd(comparison.counts)).toBe(4744);
    expect(computeFlipNewKitchenCabinetCostUsd(items)).toBe(8425.53);
    expect(comparison.reface.costUsd).toBeGreaterThan(0);
    expect(comparison.reface.refaceMaterialId).toBe("paint_grade_maple");
    expect(comparison.newKitchen.cabinetCostUsd).toBe(8425.53);
    expect(comparison.newKitchen.freightUsd).toBe(FLIP_NEW_KITCHEN_LTL_FREIGHT_USD);
    expect(comparison.newKitchen.costUsd).toBe(9225.53);
    expect(comparison.reface.yourCostLabel).toMatch(/^Your Cost: \$/);
    expect(comparison.newKitchen.yourCostLabel).toBe(
      "Your Cost: $9,226 ($8,426 cabinets + $800 freight)",
    );
  });

  it("keeps Your Cost visible for homeowner, contractor, and wholesale without applying 55% to Reface", () => {
    const items = kitchen60005();
    for (const tier of ["homeowner", "contractor", "wholesale"] as const) {
      const comparison = buildFlipPhase3Comparison(items, { pricingTier: tier, recomputeFromCost: true });
      expect(comparison.reface.costUsd).toBeGreaterThan(0);
      expect(comparison.newKitchen.costUsd).toBe(9225.53);
      expect(comparison.reface.yourCostLabel).toMatch(/Your Cost: \$/);
      expect(comparison.newKitchen.yourCostLabel).toContain("$8,426 cabinets + $800 freight");
    }

    const homeowner = buildFlipPhase3Comparison(items, { pricingTier: "homeowner", recomputeFromCost: true });
    expect(FLIP_NEW_KITCHEN_HOMEOWNER_MARKUP).toBe(0.55);
    expect(homeowner.reface.totalUsd).toBe(applyFlipMarginFloor(homeowner.reface.costUsd));
    expect(homeowner.reface.totalUsd).not.toBe(Math.round(homeowner.reface.costUsd * 1.55 * 100) / 100);
    expect(homeowner.newKitchen.productUsd).toBe(13059.57);
    expect(homeowner.newKitchen.totalUsd).toBe(13859.57);
    expect(homeowner.reface.markupLabel).toMatch(/20% gross margin/);
    expect(homeowner.newKitchen.markupLabel).toMatch(/\+55% RTA markup/);

    const wholesale = buildFlipPhase3Comparison(items, { pricingTier: "wholesale", recomputeFromCost: true });
    expect(wholesale.reface.totalUsd).toBe(wholesale.reface.costUsd);
    expect(wholesale.newKitchen.productUsd).toBe(8425.53);
    expect(wholesale.newKitchen.totalUsd).toBe(9225.53);
  });

  it("uses server materialCostUsd / totalCostUsd when those cost fields are present", () => {
    const comparison = buildFlipPhase3Comparison(kitchen60005(), {
      pricingTier: "homeowner",
      recomputeFromCost: true,
      backendQuote: {
        reface: { materialCostUsd: 4744 },
        newKitchen: { materialCostUsd: 3950, totalCostUsd: 4750, freightUsd: 800 },
      },
    });
    expect(comparison.reface.costUsd).toBeGreaterThan(0);
    expect(comparison.newKitchen.cabinetCostUsd).toBe(3950);
    expect(comparison.newKitchen.costUsd).toBe(4750);
  });
});
