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

  it("keeps the phone Measurements control from spilling into the opacity value", () => {
    expect(source).toContain('<span className="hidden sm:inline">Measurements</span>');
    expect(source).toContain("floorPlanCompactCanvas(planCanvasWidth)");
    expect(source).toContain('data-testid="floor-plan-wall-selected-tag"');
    expect(source).toContain('data-testid="floor-plan-cabinet-code"');
    expect(source).toContain("compact: compactPlan");
    expect(source).toContain("priceMissing && !compactPlan");
    expect(source).toContain("floorPlanCompactCabinetCodeLayout({");
    expect(source).toContain("paintedBoxW");
  });
});
