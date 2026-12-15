/**
 * Tom, Dec 14 2026: the 3 in clearance beside a sink window on the 45 degree
 * wall was read as an ordinary 3 in seam. closeSmallOpeningsWithStock widened
 * the wall cabinet beside the window (W-15-30 -> W1830) to "close" it, so the
 * upper ran into the window; the 45 degree upper pass then widened it again.
 * Auto Design must keep the window clearance clear on every wall, angled or not.
 */
import { describe, expect, it } from "vitest";
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import {
  cabinetWall, elevationBox, isFillerItem, wallRunOffset, wallRunSpan, WALL_OPENING_CLEARANCE_IN,
  type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening,
} from "./design";

function appliance(code: string, width: number, depth: number, height: number): DesignCabinet {
  return {
    id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance",
    width: String(width), depth: String(depth), height: String(height), placement: "appliance",
  } as DesignCabinet;
}

/** Tom's five-wall kitchen: fridge wall, 45 degree sink wall, range wall, 45 degree wall, last wall. */
function fiveWallRoom(): RoomData {
  const L = 138;
  return {
    width: 204, depth: 210, ceilingHeight: 96, openWallPath: true,
    vertices: [
      { id: "v1", x: 0, y: 0 }, { id: "v2", x: L, y: 0 }, { id: "v3", x: L + 66, y: 66 },
      { id: "v4", x: L + 66, y: 144 }, { id: "v5", x: L, y: 210 }, { id: "v6", x: 40, y: 210 },
    ],
    customWalls: [
      { id: "top", label: "Wall 1", startVertexId: "v1", endVertexId: "v2" },
      { id: "angTR", label: "Wall 2", startVertexId: "v2", endVertexId: "v3", lockedAngle: 45 },
      { id: "right", label: "Wall 3", startVertexId: "v3", endVertexId: "v4" },
      { id: "angBR", label: "Wall 4", startVertexId: "v4", endVertexId: "v5", lockedAngle: 45 },
      { id: "bottom", label: "Wall 5", startVertexId: "v5", endVertexId: "v6" },
    ],
  } as RoomData;
}

type Pack = { base: unknown[]; wall: unknown[]; accessory: unknown[]; surround?: { deepAbove?: unknown[]; endPanels?: unknown[] } };
const PACK = live as unknown as Pack;

const windowAt = (offset: number): WallOpening => ({
  uid: "sink-window", kind: "window", label: "Window 36\"", side: "angTR", offset, width: 36, height: 42, sill: 42,
} as WallOpening);

function build(windowOffset: number, sinkCenter: number) {
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 2", centerOffsetIn: sinkCenter }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 3", centerOffsetIn: 39 },
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 },
      dishwasher: { wallLabel: "Wall 2", centerOffsetIn: 70.34 }, dishwasherSide: "right", skipDishwasher: false,
      tallCabinets: null, overRangeAnswer: "microwave-bridge",
      designQuestionDoorStyleId: 390019, designQuestionDoorStyleName: "Aero Solstice",
      intake: { ...emptyAutoDesignIntake(), construction: "new" },
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    } as never,
    room: fiveWallRoom(), openings: [windowAt(windowOffset)],
    baseCatalog: PACK.base as DesignCabinet[], wallCatalog: PACK.wall as DesignCabinet[], fillers: PACK.accessory as DesignCabinet[],
    appliancePalette: [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70)],
    refrigeratorCaps: (PACK.surround?.deepAbove ?? []) as DesignCabinet[],
    refrigeratorEndPanels: (PACK.surround?.endPanels ?? []) as DesignCabinet[],
    panelCatalog: PACK.accessory as DesignCabinet[],
    styleId: 390019, makeUid: () => `angled-window-${++uid}`,
  });
  if (!result.ok) throw new Error(result.message);
  return result;
}

function uppersInWindowClearance(placed: readonly PlacedCabinet[], room: RoomData, offset: number): string[] {
  const hits: string[] = [];
  const windowStart = offset - WALL_OPENING_CLEARANCE_IN;
  const windowEnd = offset + 36 + WALL_OPENING_CLEARANCE_IN;
  for (const item of placed) {
    if (item.placement !== "wall" && item.placement !== "tall") continue;
    if (cabinetWall(item, room) !== "angTR") continue;
    const start = wallRunOffset(item, "angTR", room);
    const end = start + wallRunSpan(item, "angTR", room);
    if (start < windowEnd - 0.02 && end > windowStart + 0.02) hits.push(`${item.masterCode}@${start.toFixed(2)}-${end.toFixed(2)}`);
  }
  return hits;
}

describe("Auto Design keeps the sink-window clearance on a 45 degree wall", () => {
  it.each([
    [30, 30],
    [30, 36],
    [36, 30],
    [20, 30],
  ])("window at %i in with the sink at %i in leaves every upper clear of the window", (windowOffset, sinkCenter) => {
    const result = build(windowOffset, sinkCenter);
    const room = fiveWallRoom();
    expect(uppersInWindowClearance(result.placed, room, windowOffset)).toEqual([]);
    expect(result.reviewFindings.some((finding) => finding.code === "upper-crosses-window")).toBe(false);
  });

  it("keeps the wall run on both sides of the window instead of dropping the cabinets", () => {
    const result = build(30, 30);
    const room = fiveWallRoom();
    const wallUppers = result.placed
      .filter((item) => item.placement === "wall" && cabinetWall(item, room) === "angTR" && !isFillerItem(item))
      .map((item) => {
        const start = wallRunOffset(item, "angTR", room);
        return { code: item.masterCode, start, end: start + wallRunSpan(item, "angTR", room), bottom: elevationBox(item, room).bottom };
      })
      .sort((left, right) => left.start - right.start);
    expect(wallUppers.length).toBeGreaterThanOrEqual(2);
    expect(wallUppers.some((item) => item.end <= 27 + 0.02)).toBe(true);
    expect(wallUppers.some((item) => item.start >= 69 - 0.02)).toBe(true);
  });
});
