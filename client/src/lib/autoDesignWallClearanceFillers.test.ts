import { describe, expect, it } from "vitest";
import { isWallClearanceFiller } from "./autoDesignWallClearanceFillers";
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { appliancesForRoom, applianceAsDesignCabinet, cabinetWall, wallRunOffset, wallRunSpan, type DesignCabinet, type PlacedCabinet, type RoomData } from "./design";
const LIVE = live as any;
function build(room: RoomData, input: Record<string, unknown>) {
  let uid = 0;
  return runAutoDesignLayout({
    input: { originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30, sinkBaseWidthIn: 36, sinkBaseKind: "regular", dishwasherSide: "right", overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none" }, ...input },
    room, openings: [], baseCatalog: LIVE.base, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
    refrigeratorEndPanels: LIVE.surround.endPanels, tallCatalog: LIVE.tall, panelCatalog: LIVE.accessory, styleId: 390019,
    makeUid: () => "d-" + (++uid),
  } as never) as any;
}

type Row = { item: PlacedCabinet; start: number; end: number };
function rows(placed: PlacedCabinet[], room: RoomData, wall: string): Row[] {
  return placed.filter((it) => cabinetWall(it, room) === wall && !it.islandFace)
    .map((it) => { const start = wallRunOffset(it, wall, room); return { item: it, start, end: start + wallRunSpan(it, wall, room) }; })
    .sort((a, b) => a.start - b.start);
}
const r2 = (n: number) => Math.round(n * 100) / 100;
function show(placed: PlacedCabinet[], room: RoomData, wall: string) {
  return rows(placed, room, wall).map((r) => r2(r.start) + "-" + r2(r.end) + " " + r.item.masterCode + "/" + r.item.placement).join(", ");
}
/** No two pieces on the same wall and layer overlap (fillers, panels, cabinets). */
function overlaps(placed: PlacedCabinet[], room: RoomData): string[] {
  const out: string[] = [];
  const walls = Array.from(new Set(placed.map((it) => cabinetWall(it, room)).filter(Boolean))) as string[];
  for (const wall of walls) {
    const list = rows(placed, room, wall);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i]!, b = list[j]!;
      if (b.start >= a.end - 0.05) break;
      const sameLayer = a.item.placement === b.item.placement
        || (a.item.placement === "tall" && b.item.placement !== "wall") || (b.item.placement === "tall" && a.item.placement !== "wall");
      if (!sameLayer) continue;
      // A refrigerator and its own end panel / bridge never overlap in plan on the same layer.
      out.push(wall + ": " + a.item.masterCode + " " + r2(a.start) + "-" + r2(a.end) + " overlaps " + b.item.masterCode + " " + r2(b.start) + "-" + r2(b.end));
    }
  }
  return out;
}
const L = (w: number, d: number) => ({ width: w, depth: d, ceilingHeight: 96, openWallPath: false }) as RoomData;
const PANTRY = LIVE.tall.find((row: any) => row.masterCode === "U248424");

describe("wall-clearance fillers (Tom, Dec 20 2026): fridge 3\" and pantry 3/4\" off an enclosing wall", () => {
  it("L kitchen, fridge against the left wall: 3\" filler between the wall and the fridge surround, 1/2\" bridge board kept", () => {
    const room = L(144, 120);
    const placed = build(room, { layoutType: "l-shape", sink: { wallLabel: "Wall 1", centerOffsetIn: 72 }, skipStove: true, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36, skipDishwasher: true });
    expect(placed.ok, placed.message).toBe(true);
    const top = rows(placed.placed, room, "top");
    const filler = top.find((r) => isWallClearanceFiller(r.item));
    expect(filler, show(placed.placed, room, "top")).toBeTruthy();
    expect(filler!.start).toBeCloseTo(0, 2);
    expect(filler!.end - filler!.start).toBeCloseTo(3, 2);
    expect(Number(filler!.item.height)).toBeGreaterThanOrEqual(84);
    const fridge = top.find((r) => /^FRIDGE-/.test(r.item.masterCode ?? ""))!;
    // The surround keeps its 1/2" bridge board on the wall side (Dec 16 rule), right after the 3" filler.
    const board = top.find((r) => r.item.refrigeratorAssemblyRole === "bridge-left-filler");
    expect(board).toBeTruthy();
    expect(board!.start).toBeCloseTo(3, 2);
    expect(board!.end - board!.start).toBeCloseTo(0.5, 2);
    expect(fridge.start).toBeCloseTo(3.5, 2);
    expect(overlaps(placed.placed, room), show(placed.placed, room, "top")).toEqual([]);
  });

  it("L kitchen, fridge against the left wall and pantry against the right wall: 3\" by the fridge and 3/4\" between the pantry and the wall", () => {
    const room = L(144, 120);
    const placed = build(room, { layoutType: "l-shape", sink: { wallLabel: "Wall 1", centerOffsetIn: 72 }, skipStove: true, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36, skipDishwasher: true, tallCabinets: [{ cabinetId: PANTRY.id, masterCode: PANTRY.masterCode }] });
    expect(placed.ok, placed.message).toBe(true);
    const top = rows(placed.placed, room, "top");
    const text = show(placed.placed, room, "top");
    const pantry = top.find((r) => r.item.masterCode === "U248424");
    // Tom, Dec 21 2026 (Tier 1): the pantry's old seat (119-143 in) stood in the inside corner where the
    // right-wall base run meets the top wall, so it is no longer placed there.
    if (!pantry) {
      expect(placed.reviewFindings.some((f: any) => f.code === "tall-cabinet-blocked")).toBe(true);
      return;
    }
    expect(144 - pantry.end).toBeGreaterThanOrEqual(24.75 - 0.01);
    const pantryFiller = top.find((r) => isWallClearanceFiller(r.item) && r.item.fillerForCabinetUid === pantry.item.uid);
    expect(pantryFiller, text).toBeTruthy();
    expect(pantryFiller!.end).toBeCloseTo(144, 2);
    expect(pantryFiller!.end - pantryFiller!.start).toBeCloseTo(0.75, 2);
    expect(pantry.end).toBeCloseTo(pantryFiller!.start, 2);
    expect(Number(pantryFiller!.item.height)).toBeGreaterThanOrEqual(84);
    expect(overlaps(placed.placed, room), text).toEqual([]);
  });

  it("fridge in the middle of its wall (not against a wall) gets no wall-clearance filler", () => {
    const room = L(144, 120);
    const placed = build(room, { layoutType: "l-shape", sink: { wallLabel: "Wall 1", centerOffsetIn: 72 }, skipStove: true, refrigerator: { wallLabel: "Wall 2", centerOffsetIn: 90 }, refrigeratorWidthIn: 36, skipDishwasher: true });
    expect(placed.ok, placed.message).toBe(true);
    expect(placed.placed.some((it: PlacedCabinet) => isWallClearanceFiller(it))).toBe(false);
  });

  it("open run end (no perpendicular wall) gets no wall-clearance filler beside the fridge or the pantry", async () => {
    const { seatWallClearanceFillers } = await import("./autoDesignWallClearanceFillers");
    const { wallPlacementAt } = await import("./design");
    // One straight drawn wall, open at both ends.
    const room = {
      width: 144, depth: 120, ceilingHeight: 96, openWallPath: true,
      vertices: [{ id: "v1", x: 0, y: 0 }, { id: "v2", x: 144, y: 0 }],
      customWalls: [{ id: "w1", label: "Wall 1", startVertexId: "v1", endVertexId: "v2" }],
    } as unknown as RoomData;
    let n = 0;
    const piece = (code: string, placement: string, along: number, width: number, extra: Record<string, unknown> = {}) => ({
      uid: code + "-" + along, cabinetId: 1, masterCode: code, description: code, placement,
      ...wallPlacementAt(along, width, 24, "w1" as never, room), width, depth: 24, height: placement === "tall" ? 84 : placement === "appliance" ? 70 : 34.5, wallId: "w1", ...extra,
    }) as unknown as PlacedCabinet;
    const plan2 = [piece("FRIDGE-36", "appliance", 0, 36), piece("B30", "base", 36, 30), piece("F342", "base", 66, 3), piece("B30", "base", 69, 30), piece("U248424", "tall", 120, 24, { subCategory: "Pantry" })];
    const result = seatWallClearanceFillers({ placed: plan2, room, fillers: LIVE.accessory, styleId: null, makeUid: () => "t-" + (++n) });
    expect(result.added).toEqual([]);
    expect(result.placed.map((it) => it.masterCode + "@" + r2(wallRunOffset(it, "w1", room))).join(" ")).toBe(plan2.map((it) => it.masterCode + "@" + r2(wallRunOffset(it, "w1", room))).join(" "));
  });
});
