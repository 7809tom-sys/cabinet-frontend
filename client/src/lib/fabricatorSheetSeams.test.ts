import { describe, expect, it } from "vitest";
import { fabricatorSlabPlan, wallRunSeams, FABRICATOR_FALLBACK_SLAB } from "./fabricatorSheetSeams";
import type { PlacedCabinet, RoomData } from "./design";

const room = { width: 240, depth: 160, ceilingHeight: 96 } as RoomData;
const cab = (uid: string, x: number, width: number, extra: Record<string, unknown> = {}) => ({
  uid, cabinetId: 1, masterCode: `B${width}`, description: `Base ${width}`, width, depth: 24, height: 34.5, x, y: 0, rotation: 0, placement: "base", ...extra,
}) as unknown as PlacedCabinet;
// Back wall, 168 in: B36, sink base 36 (36-72), dishwasher 24 (72-96), B36, B36.
const placed = [
  cab("b1", 0, 36),
  cab("sb", 36, 36, { masterCode: "SB36", description: "Sink Base 36" }),
  cab("dw", 72, 24, { masterCode: "DW24", description: "Dishwasher 24", category: "Appliances", placement: "appliance" }),
  cab("b2", 96, 36),
  cab("b3", 132, 36),
];
const slab = { category: "Countertops", size: '126" x 63"', sellPrice: 1368, name: "Grey Mist Quartz" };

describe("Fabricator Sheet seams come from the shared fitter", () => {
  it("cuts the 168 in run off the sink and never over the dishwasher (the old midpoint, 84, was over it)", () => {
    const result = fabricatorSlabPlan({ room, placed, selectedSurfaces: [slab], countertopSeamMode: "no-seams" })!;
    expect(result.slabFromProduct).toBe(true);
    expect(result.mode).toBe("no-seams");
    expect(result.fit.slabCount).toBeGreaterThan(0);
    expect(result.fit.dishwashersChecked).toBe(1);
    const seams = wallRunSeams(result.fit, room, "top", { startAlong: 0, length: 168, depth: 25.5 });
    expect(seams).toHaveLength(1);
    const at = seams[0]!.offsetIn;
    // Sink cutout 37.5-70.5 (4 in clear: <= 33.5 or >= 74.5); dishwasher 72-96 (1 in clear: <= 71 or >= 97); parts <= 126.
    expect(at).toBeGreaterThanOrEqual(97);
    expect(at).toBeLessThanOrEqual(126);
    expect(seams[0]!.flagged).toBe(false);
  });

  it("uses the product's slab size and the saved seam choice; falls back and says so", () => {
    const jumbo = fabricatorSlabPlan({ room, placed, selectedSurfaces: [{ ...slab, size: '138" x 79"' }], countertopSeamMode: "seams" })!;
    expect(jumbo.plan.slab).toEqual({ lengthIn: 138, widthIn: 79 });
    expect(jumbo.mode).toBe("seams");
    expect(jumbo.fit).toBe(jumbo.plan.seams);
    const none = fabricatorSlabPlan({ room, placed })!;
    expect(none.slabFromProduct).toBe(false);
    expect(none.slabSizeText).toBe(FABRICATOR_FALLBACK_SLAB);
    expect(none.modeChosen).toBe(false);
    expect(none.mode).toBe("no-seams");
  });
});
