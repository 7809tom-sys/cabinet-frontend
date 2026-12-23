import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./PlanCanvas.tsx", import.meta.url), "utf8");

/**
 * Wall and base Floor Plan measurements used to share one visual band, so the
 * wall "Fits up to" label covered the base rail, the overall room length, the
 * selected-cabinet chip, and tags such as "LEFT SELECTED".
 */
describe("PlanCanvas floor-plan dimension label rails", () => {
  it("places wall, base, opening, and overall labels from the shared pixel-rail layout", () => {
    expect(source).toContain("floorPlanDimensionRails({");
    expect(source).toContain("layoutFloorPlanDimensionLabels(labelBoxes)");
    expect(source).toContain('data-dimension-rail="overall"');
    expect(source).toContain("data-dimension-rail={rail}");
    expect(source).toContain('data-dimension-rail="opening"');
  });

  it("keeps the selected-cabinet chip outside the outermost dimension rail", () => {
    expect(source).toContain("dimensionRails.selectedChipPx");
    expect(source).toContain("floorPlanDimensionPaddingPx({");
  });
});
