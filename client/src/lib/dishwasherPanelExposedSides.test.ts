/**
 * Tom, voice, Dec 16 2026: "a dishwasher panel goes on the exposed side of a
 * dishwasher, even if it's on a 45 degree angle" and "treat it as a cabinet, so
 * countertop goes on top of a dishwasher panel."
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROOM,
  bearsCountertop,
  countertopSurfacePlanPolygon,
  countertopSurfaces,
  insideCornerHoldIn,
  wallPlacementAt,
  type IslandZone,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import {
  DISHWASHER_FORTY_FIVE_PANEL_REASON,
  DISHWASHER_RUN_END_PANEL_REASON,
  syncDishwasherPanels,
  type DishwasherPanelStock,
} from "./dishwasherPanelRule";
import { reviewCountertopPanelClashes } from "./countertopPanelRule";
import { islandCountertopRects, islandFacePlacement } from "./islandScene";

const DWR: DishwasherPanelStock = {
  id: 9390016, masterCode: "BEP(DWR)3", description: 'Dishwasher Return Panel - 3"W x 34-1/2"H x 24"D',
  category: "Panels", subCategory: "Dishwasher Return Panel", width: 3, height: 34.5, depth: 24, price: 41,
};

const straightRoom = { ...DEFAULT_ROOM, width: 156, depth: 156 } as RoomData;
const angledRoom = {
  ...DEFAULT_ROOM, width: 180, depth: 180,
  vertices: [{ id: "v1", x: 0, y: 0 }, { id: "v2", x: 60, y: 60 }, { id: "v3", x: 60, y: 180 }, { id: "v4", x: 0, y: 180 }],
  customWalls: [
    { id: "diagonal", startVertexId: "v1", endVertexId: "v2", lockedAngle: 45 as const },
    { id: "straight", startVertexId: "v2", endVertexId: "v3" },
    { id: "return", startVertexId: "v3", endVertexId: "v4" },
    { id: "close", startVertexId: "v4", endVertexId: "v1" },
  ],
} as RoomData;

function piece(room: RoomData, uid: string, wallId: string, offset: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  const width = Number(extra.width ?? 24);
  const depth = Number(extra.depth ?? 24);
  const spot = wallPlacementAt(offset, width, depth, wallId as never, room, null, false);
  return {
    uid, cabinetId: 10, masterCode: "B24", description: '24" Base Cabinet', category: "Base", subCategory: "Standard Base",
    placement: "base", x: spot.x, y: spot.y, width, depth, height: 34.5, rotation: spot.rotation,
    wallId: spot.wallId ?? wallId, wallOffset: spot.wallOffset ?? offset, ...extra,
  } as PlacedCabinet;
}
const dishwasher = (room: RoomData, uid: string, wallId: string, offset: number) => piece(room, uid, wallId, offset, {
  masterCode: "DW-24", description: 'Dishwasher 24"', category: "Appliance", subCategory: null, placement: "appliance", mountBottom: 0,
});
const filler = (room: RoomData, uid: string, wallId: string, offset: number, width: number) => piece(room, uid, wallId, offset, {
  masterCode: "BF3", description: "Base Filler", category: "Fillers", subCategory: "Filler", width, fillerPieceGroupId: "g1",
} as Partial<PlacedCabinet>);

const isPanel = (item: PlacedCabinet) => item.autoPlacedReason === DISHWASHER_RUN_END_PANEL_REASON
  || item.autoPlacedReason === DISHWASHER_FORTY_FIVE_PANEL_REASON;
const sync = (placed: PlacedCabinet[], room: RoomData) => syncDishwasherPanels({ placed, room, catalog: [DWR] });

function covered(placed: readonly PlacedCabinet[], room: RoomData, target: { x: number; y: number }): boolean {
  return countertopSurfaces([...placed], room).some((surface) => {
    const polygon = countertopSurfacePlanPolygon(surface);
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i]!;
      const b = polygon[j]!;
      if ((a.y > target.y) !== (b.y > target.y) && target.x < (b.x - a.x) * (target.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  });
}
const centerOf = (item: PlacedCabinet) => {
  const width = item.rotation % 180 === 0 ? item.width : item.depth;
  const depth = item.rotation % 180 === 0 ? item.depth : item.width;
  return { x: item.x + width / 2, y: item.y + depth / 2 };
};

describe("exposed dishwasher side, straight run", () => {
  it("panels the open end and the top runs over it", () => {
    const placed = [piece(straightRoom, "b1", "top", 0), dishwasher(straightRoom, "dw", "top", 24)];
    const out = sync(placed, straightRoom);
    const panels = out.placed.filter(isPanel);
    expect(panels).toHaveLength(1);
    expect(panels[0]).toMatchObject({ masterCode: "BEP(DWR)3", autoPlacedSide: "end", wallOffset: 48 });
    expect(bearsCountertop(panels[0]!)).toBe(true);
    const surfaces = countertopSurfaces(out.placed, straightRoom);
    expect(surfaces).toHaveLength(1);
    expect(surfaces[0]!.width).toBeCloseTo(24 + 24 + 3, 6);
    expect(covered(out.placed, straightRoom, { x: 49.5, y: 12 })).toBe(true);
    expect(reviewCountertopPanelClashes({ placed: out.placed, room: straightRoom })).toEqual([]);
  });

  it("a corner on another wall does not hide a side that is 60 inches from it", () => {
    const placed = [
      piece(straightRoom, "corner", "left", 0),
      piece(straightRoom, "b", "top", 24),
      dishwasher(straightRoom, "dw", "top", 60),
    ];
    const sides = sync(placed, straightRoom).placed.filter(isPanel).map((item) => item.autoPlacedSide).sort();
    expect(sides).toEqual(["end", "start"]);
  });

  it("still leaves a dishwasher seated in that corner alone", () => {
    const placed = [piece(straightRoom, "corner", "left", 0), dishwasher(straightRoom, "dw", "top", 24)];
    const sides = sync(placed, straightRoom).placed.filter(isPanel).map((item) => item.autoPlacedSide);
    expect(sides).toEqual(["end"]);
  });

  it("looks through a filler that leads to open floor, so the panel goes beyond it", () => {
    const placed = [piece(straightRoom, "b1", "top", 0), dishwasher(straightRoom, "dw", "top", 24), filler(straightRoom, "f", "top", 48, 3)];
    const panels = sync(placed, straightRoom).placed.filter(isPanel);
    expect(panels).toHaveLength(1);
    expect(panels[0]!.wallOffset).toBeCloseTo(51, 6);
  });

  // Tom, Dec 20 2026: "an open end needs a panel". The end of a straight wall is open unless the
  // dishwasher itself is seated in a closed corner, so a filler between the dishwasher and the wall
  // end no longer hides the side: the panel goes beyond the filler.
  it("panels beyond a filler that leads to the open end of the wall", () => {
    const placed = [piece(straightRoom, "b1", "top", 0), dishwasher(straightRoom, "dw", "top", 123), filler(straightRoom, "f", "top", 147, 3)];
    const panels = sync(placed, straightRoom).placed.filter(isPanel);
    expect(panels.map((item) => item.autoPlacedSide).sort()).toEqual(["end", "start"]);
    expect(panels.find((item) => item.autoPlacedSide === "end")!.wallOffset).toBeCloseTo(150, 6);
  });

  it("keeps a filler that leads to a closed corner closed by the adjoining run: no panel there", () => {
    const placed = [
      piece(straightRoom, "b1", "top", 0),
      dishwasher(straightRoom, "dw", "top", 123),
      filler(straightRoom, "f", "top", 147, 3),
      piece(straightRoom, "corner", "right", 0),
    ];
    expect(sync(placed, straightRoom).placed.filter(isPanel).map((item) => item.autoPlacedSide)).toEqual(["start"]);
  });

  it("leaves a dishwasher seated against a closed corner alone", () => {
    const placed = [piece(straightRoom, "b1", "top", 100), dishwasher(straightRoom, "dw", "top", 132)];
    expect(sync(placed, straightRoom).placed.filter(isPanel).map((item) => item.autoPlacedSide)).toEqual(["start"]);
  });
});

describe("exposed dishwasher side, 45-degree wall", () => {
  const diagonalLength = Math.hypot(60, 60);
  const hold = insideCornerHoldIn(45, 24);

  it("panels the open end of a dishwasher on the diagonal and the top runs over it", () => {
    const placed = [piece(angledRoom, "b", "diagonal", 10), dishwasher(angledRoom, "dw", "diagonal", 34)];
    const out = sync(placed, angledRoom);
    const panel = out.placed.find(isPanel)!;
    expect(panel).toMatchObject({ wallId: "diagonal", autoPlacedSide: "end" });
    expect(bearsCountertop(panel)).toBe(true);
    const c = centerOf(panel);
    expect(covered(out.placed, angledRoom, c)).toBe(true);
    expect(countertopSurfaces(out.placed, angledRoom)[0]!.width).toBeCloseTo(24 + 24 + 3, 6);
  });

  it("the fitted 45-degree corner panel counts as a cabinet for the top", () => {
    const placed = [
      piece(angledRoom, "d1", "diagonal", diagonalLength - 24 - hold - 24),
      dishwasher(angledRoom, "dw", "diagonal", diagonalLength - 24 - hold),
      piece(angledRoom, "straight", "straight", hold),
    ];
    const out = sync(placed, angledRoom);
    const panel = out.placed.find((item) => item.autoPlacedReason === DISHWASHER_FORTY_FIVE_PANEL_REASON)!;
    expect(panel).toBeTruthy();
    expect(bearsCountertop(panel)).toBe(true);
    // The diagonal slab now runs 24 + 24 + 3 over cabinet, dishwasher and panel.
    const diagonal = countertopSurfaces(out.placed, angledRoom).find((surface) => surface.customWallId === "diagonal" && !surface.customWallCornerInfill)!;
    expect(diagonal.width).toBeCloseTo(24 + 24 + 3, 6);
    expect(covered(out.placed, angledRoom, centerOf(panel))).toBe(true);
    // No gap and no double cover between the panel, the mitered join and the corner pocket.
    expect(covered(out.placed, angledRoom, { x: 57, y: 63 })).toBe(true);
  });
});

describe("countertop over a dishwasher panel placed by hand", () => {
  const stock = (extra: Partial<PlacedCabinet>) => piece(straightRoom, "p", "top", 48, {
    cabinetId: 5, masterCode: "BEP(DWR)3", description: 'Dishwasher Return Panel - 3"W', category: "Panels",
    subCategory: "Dishwasher Return Panel", width: 3, height: 34.5, ...extra,
  });

  it("carries the top like a cabinet", () => {
    const placed = [piece(straightRoom, "b1", "top", 0), dishwasher(straightRoom, "dw", "top", 24), stock({})];
    expect(bearsCountertop(placed[2]!)).toBe(true);
    expect(countertopSurfaces(placed, straightRoom)[0]!.width).toBeCloseTo(51, 6);
  });

  it("never lets a refrigerator panel, a wide end panel or a tall panel carry it", () => {
    expect(bearsCountertop(stock({ masterCode: "REPV2496", description: "Refrigerator End Panel", subCategory: "Refrigerator Panel", width: 0.75 }))).toBe(false);
    expect(bearsCountertop(stock({ masterCode: "BEP2535", description: '25-5/8" Base End Panel', subCategory: "Base End Panel", width: 0.75 }))).toBe(false);
    expect(bearsCountertop(stock({ masterCode: "TEP3096", description: "Tall end panel", subCategory: "Tall Panel", height: 96 }))).toBe(false);
  });
});

describe("dishwasher on an island", () => {
  const island = { x: 80, y: 80, width: 96, depth: 48 } as IslandZone;
  const base = (uid: string, extra: Partial<PlacedCabinet> = {}) => ({
    uid, cabinetId: 10, masterCode: "B24", description: '24" Base Cabinet', category: "Base", subCategory: "Standard Base",
    placement: "base", x: 0, y: 0, width: 24, depth: 24, height: 34.5, rotation: 0, ...extra,
  }) as PlacedCabinet;
  const islandDw = () => base("dw", { masterCode: "DW-24", description: 'Dishwasher 24"', category: "Appliance", subCategory: null, placement: "appliance", mountBottom: 0 });
  const room = { ...DEFAULT_ROOM, width: 240, depth: 240 } as RoomData;

  for (const face of ["front", "back", "left", "right"] as const) {
    it(`panels the open end on the ${face} face and the island top covers it`, () => {
      const placed = [islandFacePlacement(base("b1"), island, face, 0), islandFacePlacement(islandDw(), island, face, 24)];
      const out = sync(placed, room);
      const panels = out.placed.filter(isPanel);
      expect(panels).toHaveLength(1);
      expect(panels[0]).toMatchObject({ autoPlacedSide: "end", islandFace: face });
      expect(out.warnings).toEqual([]);
      // 24 + 24 + 3 of cabinet run, plus the 1.5 inch reveal at each end.
      const rects = islandCountertopRects(island, out.placed);
      expect(rects).toHaveLength(1);
      expect(Math.max(rects[0]!.width, rects[0]!.depth)).toBeCloseTo(51 + 3, 6);
    });
  }

  it("does not panel a dishwasher with a cabinet on each side", () => {
    const placed = [
      islandFacePlacement(base("b1"), island, "front", 0),
      islandFacePlacement(islandDw(), island, "front", 24),
      islandFacePlacement(base("b2"), island, "front", 48),
    ];
    expect(sync(placed, room).placed.filter(isPanel)).toHaveLength(0);
  });

  it("is idempotent", () => {
    const placed = [islandFacePlacement(base("b1"), island, "front", 0), islandFacePlacement(islandDw(), island, "front", 24)];
    const first = sync(placed, room);
    expect(sync(first.placed, room).placed).toBe(first.placed);
  });
});
