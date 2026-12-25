import { describe, expect, it } from "vitest";
import {
  buildFlipPhase3Comparison,
  computeFlipRefaceSqFtCostUsd,
  type FlipLayoutItem,
} from "./flipPhase3Quote";
import { FLIP_DEFAULT_REFACE_MATERIALS } from "@shared/flipPricingConfig";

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

describe("Flip Reface sq-ft pricing by Innovation (Eagle) material", () => {
  it("defaults to Paint-Grade Hard Maple and raises the quote for Walnut", () => {
    const items = kitchen60005();
    const maple = buildFlipPhase3Comparison(items, {
      pricingTier: "homeowner",
      refaceMaterialId: "paint_grade_maple",
      recomputeFromCost: true,
    });
    const walnut = buildFlipPhase3Comparison(items, {
      pricingTier: "homeowner",
      refaceMaterialId: "walnut",
      recomputeFromCost: true,
    });
    expect(maple.reface.refaceMaterialName).toBe("Paint-Grade Hard Maple (MDF Center)");
    expect(maple.reface.refaceMaterialRateLabel).toBe("Paint-Grade Hard Maple (MDF Center) — $23.50/sq ft");
    expect(walnut.reface.refaceMaterialName).toBe("Walnut (Solid Wood)");
    expect(walnut.reface.costUsd).toBeGreaterThan(maple.reface.costUsd);
    expect(walnut.reface.totalUsd).toBeGreaterThan(maple.reface.totalUsd);
    expect(computeFlipRefaceSqFtCostUsd(items, { refaceMaterialId: "walnut" })).toBe(walnut.reface.costUsd);
  });

  it("uses edited admin species rates when recalculating the Reface sq-ft quote", () => {
    const items = kitchen60005();
    const baseline = buildFlipPhase3Comparison(items, {
      pricingTier: "wholesale",
      refaceMaterialId: "red_oak",
      recomputeFromCost: true,
    });
    const editedMaterials = FLIP_DEFAULT_REFACE_MATERIALS.map((material) =>
      material.id === "red_oak" ? { ...material, doorPerSqFtUsd: 40 } : { ...material },
    );
    const edited = buildFlipPhase3Comparison(items, {
      pricingTier: "wholesale",
      refaceMaterialId: "red_oak",
      pricingConfig: { refaceMaterials: editedMaterials },
      recomputeFromCost: true,
    });
    expect(edited.reface.costUsd).toBeGreaterThan(baseline.reface.costUsd);
    expect(edited.reface.refaceDoorRateUsd).toBe(40);
  });
});
