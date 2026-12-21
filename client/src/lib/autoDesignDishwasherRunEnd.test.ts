import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { applyDishwasherRunEndRule } from "./autoDesignDishwasherRunEnd";
import { syncDishwasherPanels } from "./dishwasherPanelRule";
import { DEFAULT_ROOM, appliancesForRoom, applianceAsDesignCabinet, isFillerItem, wallPlacementAt, type PlacedCabinet, type RoomData } from "./design";

// 10 x 10 ft (120 x 120 in) L-shaped budget kitchen; the sink + dishwasher run on the right wall.
const ROOM = { width: 120, depth: 120, ceilingHeight: 96 } as RoomData;
const DOOR = { uid: "d", kind: "door", label: "Door", side: "right", offset: 100, width: 20, height: 80 };

// The customer asks for a lazy Susan so this layout keeps its corner cabinet; the budget economy
// corner (Tom, Nov 19 2026, 9:01 AM CT) is covered in autoDesignEconomyCorner.test.ts.
function build(pack: any, sinkCenter: number, openings: any[], budget = true, room: RoomData = ROOM) {
  let uid = 0;
  return runAutoDesignLayout({
    input: {
      layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30, tallCabinets: null,
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      stove: { wallLabel: "Wall 1", centerOffsetIn: 60 },
      sink: { wallLabel: "Wall 2", centerOffsetIn: sinkCenter }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      dishwasherSide: "right", skipDishwasher: false, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: budget ? ["budget-friendly", "lazy-susan"] : [], islandOrPeninsula: "none",
        canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true } },
    } as never,
    room, openings, baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: pack.tall ?? [],
    panelCatalog: [...pack.accessory, ...(pack.surround?.endPanels ?? [])], styleId: 390019, makeUid: () => `s-${++uid}`,
  } as never) as any;
}

const right = (r: any) => r.placed.filter((p: any) => p.wallId === "right" && p.placement !== "wall")
  .sort((a: any, b: any) => a.wallOffset - b.wallOffset);
const dwOf = (r: any) => right(r).find((p: any) => /^DW-/.test(p.masterCode));

describe("10x10 budget: dishwasher at a run end (Tom, voice, Nov 19 2026, 8:42 + 8:44 AM CT)", () => {
  // Tom, Dec 20 2026: "an open end needs a panel". The front end of the L-kitchen's right wall is an
  // open end (the room's front wall does not close the dishwasher's side once a filler sits between
  // them), so the 2" base filler there becomes the line's dishwasher panel, cut to the 2" left.
  it("the open front end of the right wall follows -> the line's dishwasher panel, not a base filler", () => {
    const r = build(aero, 76, []);
    expect(r.ok, r.message).toBe(true);
    const dw = dwOf(r);
    expect(dw.wallOffset + dw.width).toBeCloseTo(118, 2);
    const after = right(r).filter((p: any) => p.wallOffset >= 118 - 0.05);
    expect(after.map((p: any) => p.masterCode)).toEqual(["BEP(DWR)3"]);
    expect(after[0].autoPlacedReason).toBe("dw-run-end-panel");
    expect(after[0].width).toBeCloseTo(2, 2);
    expect(right(r).some((p: any) => isFillerItem(p) && p.wallOffset >= 118 - 0.05)).toBe(false);
  });

  it("10x10 and 12x10: DW-24 near the open front end with a 6 inch filler -> the 3 inch dishwasher panel", () => {
    for (const room of [ROOM, { width: 144, depth: 120, ceilingHeight: 96 } as RoomData]) {
      const r = build(aero, 70, [], true, room);
      expect(r.ok, r.message).toBe(true);
      const dw = dwOf(r);
      const end = dw.wallOffset + dw.width;
      expect(end).toBeCloseTo(114, 2);
      const after = right(r).filter((p: any) => p.wallOffset >= end - 0.05);
      expect(after.map((p: any) => p.masterCode)).toEqual(["BEP(DWR)3"]);
      expect(after[0].width).toBeCloseTo(3, 2);
      // The Designer's post-build panel sync keeps the panel.
      const catalog = [...aero.accessory, ...(aero.surround?.endPanels ?? [])].map((row: any) => ({ ...row, price: row.price ?? 41 }));
      const synced = syncDishwasherPanels({ placed: r.placed, room, catalog: catalog as never });
      const syncedAfter = right({ placed: synced.placed }).filter((p: any) => p.wallOffset >= end - 0.05);
      expect(syncedAfter.map((p: any) => p.masterCode)).toEqual(["BEP(DWR)3"]);
    }
  });

  it("10x10: the Designer sync adds the panel when the build left only the filler at the open front end", () => {
    const r = build(aero, 70, []);
    const dw = dwOf(r);
    const end = dw.wallOffset + dw.width;
    const panel = right(r).find((p: any) => p.autoPlacedReason === "dw-run-end-panel");
    const filler = { ...aero.accessory.find((row: any) => row.masterCode === "F642"), ...panel, uid: "test-filler", masterCode: "F642", description: "Filler", category: "Filler", subCategory: "Filler", autoPlacedReason: undefined, width: 6 };
    const placed = [...r.placed.filter((p: any) => p.uid !== panel.uid), filler];
    const catalog = [...aero.accessory, ...(aero.surround?.endPanels ?? [])].map((row: any) => ({ ...row, price: row.price ?? 41 }));
    const synced = syncDishwasherPanels({ placed, room: ROOM, catalog: catalog as never });
    const after = right({ placed: synced.placed }).filter((p: any) => p.wallOffset >= end - 0.05 && p.uid !== "test-filler");
    expect(after.map((p: any) => p.masterCode)).toEqual(["BEP(DWR)3"]);
  });

  it("a closed corner follows (the adjoining run's cabinets close it) -> the base filler stays", () => {
    const room = { width: 156, depth: 156, ceilingHeight: 96 } as RoomData;
    const at = (uid: string, wallId: string, offset: number, width: number, extra: Record<string, unknown> = {}) => {
      const spot = wallPlacementAt(offset, width, 24, wallId as never, room, null, false);
      return { uid, cabinetId: 1, masterCode: "B24", description: "Base", category: "Base", subCategory: "Standard Base", placement: "base", x: spot.x, y: spot.y, width, depth: 24, height: 34.5, rotation: spot.rotation, wallId, wallOffset: spot.wallOffset ?? offset, ...extra } as PlacedCabinet;
    };
    const dw = at("dw", "top", 126, 24, { masterCode: "DW-24", description: 'Dishwasher 24"', category: "Appliance", subCategory: null, placement: "appliance" });
    const filler = at("f", "top", 150, 3, { masterCode: "F342", description: "Filler", category: "Filler", subCategory: "Filler" });
    const corner = at("c", "right", 0, 24);
    const out = applyDishwasherRunEndRule({ placed: [dw, filler, corner], room, openings: [], panelCatalog: aero.accessory as never, budgetFriendly: true });
    expect(out.placed.some((p) => p.uid === "f")).toBe(true);
    expect(out.placed.some((p) => p.autoPlacedReason === "dw-run-end-panel")).toBe(false);
  });

  it("an opening (door) follows -> the line's dishwasher panel BEP(DWR)3, not a base filler", () => {
    const r = build(aero, 54, [DOOR]);
    expect(r.ok, r.message).toBe(true);
    const dw = dwOf(r);
    const end = dw.wallOffset + dw.width;
    const after = right(r).filter((p: any) => p.wallOffset >= end - 0.05);
    expect(after.map((p: any) => p.masterCode)).toEqual(["BEP(DWR)3"]);
    expect(after[0].autoPlacedReason).toBe("dw-run-end-panel");
    expect(after[0].uid).toBe(`auto-dw-panel:${dw.uid}:end`);
    expect(r.notes.some((n: string) => /an opening follows, so its exposed side gets the line's dishwasher panel BEP\(DWR\)3/.test(n))).toBe(true);
  });

  it("unknown whether a wall follows (run stops in open floor) -> dishwasher panel", () => {
    const r = build(aero, 54, [DOOR]);
    const panel = right(r).find((p: any) => p.autoPlacedReason === "dw-run-end-panel");
    const filler = { ...aero.accessory.find((row: any) => row.masterCode === "F642"), ...panel, uid: "test-filler", masterCode: "F642", description: "Filler", category: "Filler", subCategory: "Filler", autoPlacedReason: undefined, width: 4 };
    const placed = [...r.placed.filter((p: any) => p.uid !== panel.uid), filler];
    const out = applyDishwasherRunEndRule({ placed, room: ROOM, openings: [], panelCatalog: aero.accessory as never, budgetFriendly: true });
    expect(out.changes[0]?.follows).toBe("unknown");
    expect(out.placed.some((p) => p.uid === "test-filler")).toBe(false);
    expect(out.placed.some((p) => p.masterCode === "BEP(DWR)3")).toBe(true);
  });

  it("the line sells no dishwasher panel -> clear report line and no filler", () => {
    const pack = { ...aero, accessory: aero.accessory.filter((row: any) => !/DWR/i.test(row.masterCode)) };
    const r = build(pack, 54, [DOOR]);
    expect(r.ok, r.message).toBe(true);
    const dw = dwOf(r);
    const end = dw.wallOffset + dw.width;
    expect(right(r).filter((p: any) => p.wallOffset >= end - 0.05)).toEqual([]);
    expect(r.notes.some((n: string) => /sells no dishwasher panel \(DWR\), so the .* base filler was removed/.test(n))).toBe(true);
  });

  it("non-budget builds follow the same rule: an exposed dishwasher side takes the panel, not a filler (Tom, voice, Dec 16 2026)", () => {
    const r = build(aero, 54, [DOOR], false);
    expect(r.ok, r.message).toBe(true);
    const dw = dwOf(r);
    const end = dw.wallOffset + dw.width;
    const after = right(r).filter((p: any) => p.wallOffset >= end - 0.05);
    expect(after.map((p: any) => p.masterCode)).toEqual(["BEP(DWR)3"]);
    expect(after[0].autoPlacedReason).toBe("dw-run-end-panel");
  });

  it("a diagonal (measured) wall run is covered too, not only the four room sides", () => {
    const room = {
      ...DEFAULT_ROOM, width: 180, depth: 180,
      vertices: [{ id: "v1", x: 0, y: 0 }, { id: "v2", x: 120, y: 120 }, { id: "v3", x: 120, y: 180 }, { id: "v4", x: 0, y: 180 }],
      customWalls: [
        { id: "diagonal", startVertexId: "v1", endVertexId: "v2", lockedAngle: 45 as const },
        { id: "straight", startVertexId: "v2", endVertexId: "v3" },
        { id: "return", startVertexId: "v3", endVertexId: "v4" },
        { id: "close", startVertexId: "v4", endVertexId: "v1" },
      ],
    } as RoomData;
    const at = (uid: string, offset: number, width: number, extra: Record<string, unknown>) => {
      const spot = wallPlacementAt(offset, width, 24, "diagonal" as never, room, null, false);
      return { uid, cabinetId: 1, masterCode: "B24", description: "Base", category: "Base", subCategory: "Standard Base", placement: "base", x: spot.x, y: spot.y, width, depth: 24, height: 34.5, rotation: spot.rotation, wallId: "diagonal", wallOffset: spot.wallOffset ?? offset, ...extra } as PlacedCabinet;
    };
    const dishwasher = at("dw", 60, 24, { masterCode: "DW-24", description: 'Dishwasher 24"', category: "Appliance", subCategory: null, placement: "appliance", mountBottom: 0 });
    const filler = at("f", 84, 3, { masterCode: "F3", description: "Filler", category: "Filler", subCategory: "Filler", fillerPieceGroupId: "g" });
    const out = applyDishwasherRunEndRule({
      placed: [at("b", 36, 24, {}), dishwasher, filler], room, openings: [],
      panelCatalog: aero.accessory as never, budgetFriendly: false,
    });
    expect(out.placed.some((p) => p.uid === "f")).toBe(false);
    const panel = out.placed.find((p) => p.masterCode === "BEP(DWR)3");
    expect(panel?.wallId).toBe("diagonal");
    expect(panel?.wallOffset).toBeCloseTo(84, 4);
  });
});
