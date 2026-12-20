import { describe, expect, it } from "vitest";
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import ovenRows from "./__fixtures__/ovenCabinetRows.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  cabinetPlacementCollisionDetail,
  isFillerItem,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";

/**
 * Tom, Dec 19 2026: a 45° angled wall with 6"–9" usable base width between its
 * two 45° corner setbacks seats the line's 6" spice pull-out, and the matching
 * upper above it is kept, so the run connects through the corner into the
 * oven cabinet.
 */
const LIVE = live as unknown as {
  base: DesignCabinet[];
  wall: DesignCabinet[];
  accessory: DesignCabinet[];
  tall: DesignCabinet[];
  surround: { deepAbove: DesignCabinet[]; endPanels: DesignCabinet[] };
};
const TALL = [...LIVE.tall, ...(ovenRows as unknown as DesignCabinet[]).map((row, i) => ({ ...row, id: (row as { id?: number }).id ?? 900000 + i }))];
const OVEN = TALL.find((row) => row.masterCode === "O339624")!;

/** 144 x 144 three-wall kitchen, 45° cut of LC on the back-left and RC on the back-right. */
function angledRoom(leftCut: number, rightCut: number): RoomData {
  const L = 144;
  return {
    width: L, depth: L, ceilingHeight: 96, openWallPath: true,
    vertices: [
      { id: "v1", x: 0, y: L }, { id: "v2", x: 0, y: leftCut }, { id: "v3", x: leftCut, y: 0 },
      { id: "v4", x: L - rightCut, y: 0 }, { id: "v5", x: L, y: rightCut }, { id: "v6", x: L, y: L },
    ],
    customWalls: [
      { id: "left", label: "Wall 1", startVertexId: "v1", endVertexId: "v2" },
      { id: "angL", label: "Wall 2", startVertexId: "v2", endVertexId: "v3", lockedAngle: 45 },
      { id: "back", label: "Wall 3", startVertexId: "v3", endVertexId: "v4" },
      { id: "angR", label: "Wall 4", startVertexId: "v4", endVertexId: "v5", lockedAngle: 45 },
      { id: "right", label: "Wall 5", startVertexId: "v5", endVertexId: "v6" },
    ],
  } as unknown as RoomData;
}

function build(room: RoomData, rightCut: number, baseCatalog: DesignCabinet[] = LIVE.base): PlacedCabinet[] {
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "custom", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: 78 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: null, skipStove: true,
      refrigerator: { wallLabel: "Wall 5", centerOffsetIn: 144 - rightCut - 24 }, refrigeratorWidthIn: 36,
      dishwasherSide: "right", skipDishwasher: true,
      tallCabinets: [{ cabinetId: OVEN.id, masterCode: OVEN.masterCode }], overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none" },
    },
    room, openings: [],
    baseCatalog, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
    refrigeratorEndPanels: LIVE.surround.endPanels, tallCatalog: TALL, panelCatalog: LIVE.accessory,
    styleId: 390019, makeUid: () => "ad56-" + (++uid),
  } as never) as { ok: boolean; placed: PlacedCabinet[]; message?: string };
  expect(result.ok, result.message).toBe(true);
  return result.placed;
}

function span(item: PlacedCabinet, wallId: string, room: RoomData) {
  const start = wallRunOffset(item, wallId, room);
  return { start, end: start + wallRunSpan(item, wallId, room) };
}

function onWall(placed: PlacedCabinet[], wallId: string) {
  return placed.filter((item) => item.wallId === wallId);
}

function collisions(placed: PlacedCabinet[], room: RoomData): string[] {
  const out: string[] = [];
  for (let i = 0; i < placed.length; i += 1) {
    for (let j = i + 1; j < placed.length; j += 1) {
      const a = placed[i]!, b = placed[j]!;
      if (a.islandFace || b.islandFace) continue;
      if (cabinetPlacementCollisionDetail(a, [b], room)) out.push(a.masterCode + "/" + b.masterCode);
    }
  }
  return out;
}

describe("45° angled wall with 6-9 in usable base width (Tom, Dec 19 2026)", () => {
  it("144 angled room, 24 in back-right 45° cut, fridge + O339624: SPB6 and its upper fill the corner and connect into the oven cabinet", () => {
    const room = angledRoom(36, 24);
    const placed = build(room, 24);
    const angR = onWall(placed, "angR");
    const spice = angR.find((item) => item.masterCode === "SPB6" && item.placement === "base");
    expect(spice, "SPB6 on the back-right angled wall").toBeTruthy();
    const spiceSpan = span(spice!, "angR", room);
    // Centered between the two 12.63 in base setbacks (usable 12.63 .. 21.31).
    expect((spiceSpan.start + spiceSpan.end) / 2).toBeCloseTo(33.941 / 2, 0);
    // Angled fillers on both sides of the spice pull-out.
    const baseFillers = angR.filter((item) => item.placement === "base" && isFillerItem(item)).map((item) => span(item, "angR", room));
    expect(baseFillers.some((f) => Math.abs(f.end - spiceSpan.start) <= 0.1)).toBe(true);
    expect(baseFillers.some((f) => Math.abs(f.start - spiceSpan.end) <= 0.1)).toBe(true);
    // Matching upper kept above it.
    const upper = angR.find((item) => item.placement === "wall" && !isFillerItem(item));
    expect(upper, "upper on the back-right angled wall").toBeTruthy();
    // Right wall: base run back at the 45° setback and closed up to the oven cabinet's filler.
    const right = onWall(placed, "right");
    const oven = right.find((item) => item.masterCode === "O339624")!;
    expect(oven).toBeTruthy();
    const bases = right.filter((item) => item.placement === "base" && !isFillerItem(item))
      .map((item) => ({ item, ...span(item, "right", room) })).sort((a, b) => a.start - b.start);
    const first = bases[0]!;
    expect(first.start).toBeGreaterThanOrEqual(12.63 - 0.05);
    const ovenStart = span(oven, "right", room).start;
    const reach = Math.max(...right.filter((item) => item.placement !== "wall" && span(item, "right", room).end <= ovenStart + 0.05)
      .map((item) => span(item, "right", room).end));
    expect(ovenStart - reach).toBeLessThanOrEqual(0.1);
    expect(collisions(placed, room)).toEqual([]);
  });

  it("usable span under 6 in (smaller back-right cut): no spice pull-out is forced onto the angled wall", () => {
    const room = angledRoom(36, 20);
    const placed = build(room, 20);
    expect(onWall(placed, "angR").some((item) => item.masterCode === "SPB6")).toBe(false);
  });

  it("usable span of 9 in or more (36 in back-right cut): the angled wall keeps its ordinary base, no 6 in spice rule", () => {
    const room = angledRoom(36, 36);
    const placed = build(room, 36);
    expect(onWall(placed, "angR").some((item) => item.masterCode === "SPB6")).toBe(false);
    expect(onWall(placed, "angR").some((item) => item.placement === "base" && !isFillerItem(item))).toBe(true);
  });

  it("line sells no 6 in spice pull-out: nothing is invented", () => {
    const room = angledRoom(36, 24);
    const placed = build(room, 24, LIVE.base.filter((row) => row.masterCode !== "SPB6"));
    expect(placed.some((item) => item.masterCode === "SPB6")).toBe(false);
    expect(collisions(placed, room)).toEqual([]);
  });
});
