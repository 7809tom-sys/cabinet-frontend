import { describe, expect, it } from "vitest";
import {
  floorPlanDimensionLabelMetrics,
  floorPlanDimensionPaddingPx,
  floorPlanDimensionRails,
  floorPlanCompactCabinetCodeLayout,
  floorPlanDimensionDisplayLabel,
  floorPlanDimensionShortLabel,
  floorPlanStackedRailPx,
  layoutFloorPlanDimensionLabels,
} from "./floorPlanDimensionLabelLayout";

describe("floorPlanDimensionRails", () => {
  it("keeps wall and base labels on separate pixel rails at phone fit zoom", () => {
    const rails = floorPlanDimensionRails({
      ppi: 1.5,
      fontSizePx: 9,
      showWallLayer: true,
      hasOpenings: true,
    });
    expect(rails.wallPx - rails.basePx).toBeGreaterThanOrEqual(rails.labelHeightPx + 2);
    expect(rails.openingPx - rails.wallPx).toBeGreaterThanOrEqual(rails.labelHeightPx + 2);
    expect(rails.overallPx - rails.openingPx).toBeGreaterThanOrEqual(rails.labelHeightPx + 2);
    expect(rails.selectedChipPx).toBeGreaterThan(rails.overallPx + rails.labelHeightPx);
    expect(rails.paddingPx).toBeGreaterThan(rails.selectedChipPx);
    expect(floorPlanDimensionPaddingPx({ fontSizePx: 9, showWallLayer: true, hasOpenings: true }))
      .toBeGreaterThan(rails.selectedChipPx);
    expect(floorPlanDimensionPaddingPx({ fontSizePx: 9, showWallLayer: true, hasOpenings: true, canvasWidthPx: 390 }))
      .toBeLessThanOrEqual(92);
  });

  it("lets a phone cabinet-width chip stay narrower than its 21 inch span", () => {
    const phone = floorPlanDimensionLabelMetrics(9, 3, true);
    const desktop = floorPlanDimensionLabelMetrics(9, 3, false);
    expect(phone.width).toBeLessThan(28);
    expect(desktop.width).toBeGreaterThanOrEqual(38);
    const rails = floorPlanDimensionRails({
      ppi: 1.4,
      fontSizePx: 9,
      showWallLayer: true,
      hasOpenings: true,
      compact: true,
    });
    expect(rails.wallPx - rails.basePx).toBeGreaterThanOrEqual(rails.labelHeightPx + 2);
  });

  it("still separates the rails on a tablet and a desktop fit", () => {
    for (const ppi of [2.4, 4, 6]) {
      const rails = floorPlanDimensionRails({
        ppi,
        fontSizePx: 9,
        showWallLayer: true,
        hasOpenings: true,
      });
      expect(rails.wallPx).toBeGreaterThan(rails.basePx);
      expect(rails.openingPx).toBeGreaterThan(rails.wallPx);
      expect(rails.overallPx).toBeGreaterThan(rails.openingPx);
    }
  });

  it("does not reserve a wall rail when the wall layer is hidden", () => {
    const rails = floorPlanDimensionRails({
      ppi: 2,
      fontSizePx: 9,
      showWallLayer: false,
      hasOpenings: false,
    });
    expect(rails.wallPx).toBe(rails.basePx);
    expect(rails.openingPx).toBe(rails.basePx);
    expect(rails.overallPx).toBeGreaterThan(rails.basePx);
  });
});

describe("layoutFloorPlanDimensionLabels", () => {
  it("slides a wide fit label along the rail instead of covering a neighbor", () => {
    const placements = layoutFloorPlanDimensionLabels([
      { id: "b18", wallId: "bottom", rail: "base", alongPx: 80, widthPx: 28, wallLengthPx: 280 },
      { id: "fit-half", wallId: "bottom", rail: "base", alongPx: 96, widthPx: 120, wallLengthPx: 280 },
    ]);
    const cabinet = placements.find((placement) => placement.id === "b18")!;
    const fit = placements.find((placement) => placement.id === "fit-half")!;
    const cabinetRight = cabinet.alongPx + 14;
    const fitLeft = fit.alongPx - 60;
    expect(fit.extraLane === 0 ? fitLeft : 0).toBeGreaterThanOrEqual(cabinetRight);
  });

  it("keeps wall and base labels independent even when they share a center", () => {
    const placements = layoutFloorPlanDimensionLabels([
      { id: "wall-fit", wallId: "left", rail: "wall", alongPx: 90, widthPx: 140, wallLengthPx: 180 },
      { id: "base-fit", wallId: "left", rail: "base", alongPx: 90, widthPx: 140, wallLengthPx: 180 },
    ]);
    expect(placements.every((placement) => placement.extraLane === 0)).toBe(true);
    expect(placements.every((placement) => placement.alongPx === 90)).toBe(true);
  });

  it("uses a spare lane only when the wall cannot hold both labels", () => {
    const metrics = floorPlanDimensionLabelMetrics(9, 24);
    const placements = layoutFloorPlanDimensionLabels([
      { id: "a", wallId: "top", rail: "wall", alongPx: 40, widthPx: metrics.width, wallLengthPx: 90 },
      { id: "b", wallId: "top", rail: "wall", alongPx: 50, widthPx: metrics.width, wallLengthPx: 90 },
    ]);
    expect(Math.max(...placements.map((placement) => placement.extraLane))).toBeGreaterThan(0);
  });

  it("gives each crowded fit label its own lane when the wall cannot hold both", () => {
    const width = floorPlanDimensionLabelMetrics(9, 28).width;
    const placements = layoutFloorPlanDimensionLabels([
      { id: "fit365", wallId: "bottom", rail: "base", alongPx: 200, widthPx: width, wallLengthPx: 280 },
      { id: "fit325", wallId: "bottom", rail: "base", alongPx: 246, widthPx: width, wallLengthPx: 280 },
    ]);
    const lanes = placements.map((placement) => placement.extraLane);
    expect(new Set(lanes).size).toBe(2);
  });
});

describe("floorPlanCompactCabinetCodeLayout", () => {
  it("shrinks a phone wall-cabinet code until the whole code fits the box", () => {
    const w2142 = floorPlanCompactCabinetCodeLayout({
      code: "W2142",
      boxWidthPx: 30,
      boxHeightPx: 17,
      borderPx: 3,
    });
    const u249624 = floorPlanCompactCabinetCodeLayout({
      code: "U249624",
      boxWidthPx: 34,
      boxHeightPx: 17,
      borderPx: 3,
    });
    expect(w2142.rotateDeg).toBe(0);
    expect(w2142.fontSizePx * 5 * 0.72).toBeLessThanOrEqual(30 - 6 - 3);
    expect(u249624.fontSizePx * 7 * 0.72).toBeLessThanOrEqual(34 - 6 - 3);
  });

  it("rotates a code on a narrow filler when the upright text cannot fit", () => {
    const filler = floorPlanCompactCabinetCodeLayout({
      code: "FILLER",
      boxWidthPx: 6,
      boxHeightPx: 34,
      borderPx: 1.5,
    });
    expect(filler.rotateDeg).toBe(-90);
    expect(filler.fontSizePx * 6 * 0.72).toBeLessThanOrEqual(34);
    expect(filler.fontSizePx * 1.35).toBeLessThanOrEqual(6);
  });
});

describe("floorPlanDimensionDisplayLabel", () => {
  it("keeps the full fit text on a long wall and shortens it on a phone-sized wall", () => {
    expect(floorPlanDimensionDisplayLabel('Fits up to 96" — Wall', 420, 9)).toBe('Fits up to 96" — Wall');
    expect(floorPlanDimensionDisplayLabel('Fits up to 96" — Wall', 160, 9)).toBe('96" Wall');
    expect(floorPlanDimensionDisplayLabel('Fits up to 9" — Wall', 160, 9, true)).toBe('9"');
    expect(floorPlanDimensionShortLabel('Wall opening 36" · 31 3/4" / 52 1/4" to ends')).toBe('Opening 36"');
  });
});

describe("floorPlanStackedRailPx", () => {
  it("pushes the wall rail out when a base label needs a spare lane", () => {
    const rails = floorPlanDimensionRails({
      ppi: 1.5,
      fontSizePx: 9,
      showWallLayer: true,
      hasOpenings: true,
    });
    const stackedWall = floorPlanStackedRailPx(rails, "wall", 0, { base: 1 });
    expect(stackedWall).toBe(rails.wallPx + rails.lanePx);
    expect(stackedWall).toBeGreaterThan(rails.basePx + rails.lanePx);
  });
});
