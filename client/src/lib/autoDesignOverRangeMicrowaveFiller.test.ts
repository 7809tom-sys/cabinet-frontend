/**
 * The upper run beside an over-the-range microwave has to close.
 *
 * A galley with the refrigerator on the left and a 30" range puts a short
 * bridge on the microwave and a 3/4" board on the bridge's right edge. The last
 * upper match then seats the widest stock cabinet that fits beside that board
 * (W2730 over a 30" base), leaving the rest of the base seam open. That open
 * strip is the hole between the microwave and the wall cabinet to its right.
 * One catalog wall filler closes it, on the side that has the gap, and it is a
 * placed piece so the 3D view, the plan, and the materials list all see it.
 *
 * A second case is the shared run measurement the manual path uses: a microwave
 * narrower than the opening is a wall-run member, so the leftover on one side
 * is a filler seam instead of open wall the run tiles through.
 */
import { describe, expect, it } from "vitest";
import matrixCatalog from "./__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { findFillerClusters } from "./autoDesignFillerConsolidation";
import { fillerRuleViolation, seamBoundariesFor } from "./fillerPlacementRule";
import { closeOverRangeMicrowaveSideGaps } from "./overRangeMicrowaveFiller";
import {
  cabinetWall,
  freeSegmentsOnWall,
  isFillerItem,
  isOverRangeMicrowave,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import type { CatalogFillerCandidate } from "./catalogFiller";

type Pack = { name?: string; base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const CATALOG = matrixCatalog as unknown as Record<string, Pack>;

function appliance(code: string, w: number, d: number, h: number): DesignCabinet {
  return { id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" } as DesignCabinet;
}

const PALETTE = [
  appliance("RANGE-30", 30, 25, 36),
  appliance("DW-24", 24, 24, 34.5),
  appliance("FRIDGE-36", 36, 30, 70),
  appliance("MW-30", 30, 15, 16),
  appliance("HOOD-30", 30, 18, 18),
];

function spanOf(item: PlacedCabinet, room: RoomData) {
  const wall = cabinetWall(item, room);
  const start = wallRunOffset(item, wall, room);
  return { wall, start, end: start + wallRunSpan(item, wall, room) };
}

describe("upper run beside an over-the-range microwave", () => {
  it("closes the open strip on the gapped side with one wall filler, and keeps one board per run", () => {
    const style = "330014";
    const pack = CATALOG[style]!;
    const room = { width: 132, depth: 108, ceilingHeight: 96 } as RoomData;
    let uid = 0;
    const result = runAutoDesignLayout({
      input: {
        layoutType: "galley",
        originCorner: "left",
        runDirection: "right",
        wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 3", centerOffsetIn: 66 },
        sinkBaseWidthIn: 36,
        sinkBaseKind: "regular",
        stove: { wallLabel: "Wall 1", centerOffsetIn: 66 },
        dishwasher: null,
        skipDishwasher: true,
        refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 24 },
        refrigeratorWidthIn: 36,
        refrigeratorPanels: "both",
        refrigeratorEnclosure: "cabinet-above",
        overRangeAnswer: "microwave-bridge",
        intake: { ...emptyAutoDesignIntake(), construction: "new", islandOrPeninsula: "none", preferences: [] },
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      } as never,
      room,
      openings: [],
      baseCatalog: pack.base,
      wallCatalog: pack.wall,
      fillers: pack.accessory,
      appliancePalette: PALETTE,
      refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
      refrigeratorEndPanels: pack.surround?.endPanels ?? [],
      panelCatalog: [...pack.accessory, ...(pack.surround?.endPanels ?? [])],
      styleId: Number(style),
      makeUid: () => `otr-${++uid}`,
    });
    expect(result.ok, result.ok ? "" : result.message).toBe(true);
    if (!result.ok) return;

    const microwave = result.placed.find((item) => isOverRangeMicrowave(item));
    expect(microwave, "the over-range microwave is on the plan").toBeTruthy();
    const microwaveSpan = spanOf(microwave!, room);
    const upper = result.placed
      .filter((item) => cabinetWall(item, room) === microwaveSpan.wall && (item.placement === "wall" || item.placement === "tall" || isOverRangeMicrowave(item)))
      .map((item) => ({ item, ...spanOf(item, room) }))
      .sort((a, b) => a.start - b.start);

    const right = upper.find((entry) => entry.start >= microwaveSpan.end - 0.05 && entry.item.uid !== microwave!.uid);
    expect(right, "a wall piece stands to the right of the microwave").toBeTruthy();
    // Walk from the microwave's right edge. Every inch until the next full-height
    // wall cabinet is a placed upper piece (the bridge board, then a filler).
    let cursor = microwaveSpan.end;
    const covered: string[] = [];
    while (cursor < (right!.end) - 0.05) {
      const covering = upper.filter((entry) => entry.start <= cursor + 0.05 && entry.end > cursor + 0.05 && entry.item.uid !== microwave!.uid);
      expect(covering.length, `open gap at ${cursor.toFixed(2)}″ on the right of ${microwave!.masterCode}`).toBeGreaterThan(0);
      const next = covering.sort((a, b) => b.end - a.end)[0]!;
      covered.push(next.item.masterCode);
      cursor = next.end;
      if (next.item.placement === "wall" && !isFillerItem(next.item) && (Number(next.item.height) || 0) >= 24) break;
    }
    const filler = result.placed.find((item) => isFillerItem(item) && item.placement === "wall" && spanOf(item, room).wall === microwaveSpan.wall
      && spanOf(item, room).start >= microwaveSpan.end - 0.05
      && spanOf(item, room).start < microwaveSpan.end + 6);
    expect(filler, `wall filler between the microwave and the next cabinet (pieces: ${covered.join(", ")})`).toBeTruthy();
    expect(filler!.cabinetId, "the filler is a catalog row, so the estimate and materials list can bill it").toBeGreaterThan(0);
    expect(fillerRuleViolation({ filler: filler!, placed: result.placed, room, openings: result.openings })).toBeNull();
    expect(filler!.width).toBeGreaterThan(0.125);
    expect(filler!.width).toBeLessThanOrEqual(3.05);

    for (const cluster of findFillerClusters({ placed: result.placed, room, openings: [], wallId: microwaveSpan.wall, layer: "wall" })) {
      expect(cluster.fillers.length, `one board closes the run (${cluster.fillers.map((item) => item.masterCode).join(" + ")})`).toBeLessThanOrEqual(1);
    }
  });
});

describe("manual upper run treats the microwave as a member", () => {
  const ROOM = { width: 120, depth: 120, ceilingHeight: 96 } as RoomData;
  const FILLERS = [{
    id: 91, masterCode: "WF3", description: '3" Wall Filler', category: "Filler", subCategory: "Filler",
    width: "3", height: "30", depth: "12", placement: "wall",
  }] as unknown as CatalogFillerCandidate[];

  function wallBox(uid: string, code: string, along: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
    return {
      uid, cabinetId: 1, masterCode: code, description: code, category: "Wall", subCategory: "Wall", placement: "wall",
      ...wallPlacementAt(along, width, 12, "top", ROOM), width, depth: 12, height: 30, mountBottom: 54, styleId: 1,
      numberOfDoors: 2, numberOfDrawers: 0, ...extra,
    } as PlacedCabinet;
  }

  function microwave(along: number, width: number): PlacedCabinet {
    return {
      uid: "mw", cabinetId: 5, masterCode: "MW-30", description: "Over-Range Microwave 30", category: "Appliance", subCategory: "Appliance",
      placement: "appliance", ...wallPlacementAt(along, width, 15, "top", ROOM), width, depth: 15, height: 16, mountBottom: 56, styleId: 1,
      numberOfDoors: 0, numberOfDrawers: 0,
    } as PlacedCabinet;
  }

  it("sees the gap on the open side of a microwave that is narrower than the opening", () => {
    const left = wallBox("left", "W2430", 0, 24);
    const mw = microwave(24, 28);
    const right = wallBox("right", "W2430", 54, 24);
    const placed = [left, mw, right];
    const seams = seamBoundariesFor({ cabinet: right, placed, room: ROOM });
    expect(seams.start.kind).toBe("appliance");
    expect(seams.start.item?.masterCode).toBe("MW-30");
    expect(seams.start.gapIn).toBeCloseTo(2, 2);

    const gaps = freeSegmentsOnWall("top", ROOM, placed, [], 0.125, 0, "wall", false, right);
    expect(gaps.some((gap) => Math.abs(gap.start - 52) < 0.05 && Math.abs(gap.length - 2) < 0.05)).toBe(true);

    let n = 0;
    const closed = closeOverRangeMicrowaveSideGaps({
      placed, room: ROOM, fillers: FILLERS, styleId: 1, makeUid: () => `f-${++n}`,
    });
    const filler = closed.placed.find((item) => isFillerItem(item) && item.placement === "wall");
    expect(filler?.masterCode).toBe("WF3");
    expect(filler?.width).toBeCloseTo(2, 2);
    expect(wallRunOffset(filler!, "top", ROOM)).toBeCloseTo(52, 2);
    expect(filler?.cabinetId).toBe(91);
  });

  it("puts fillers on both sides when the microwave is centered in a wider opening", () => {
    const left = wallBox("left", "W2430", 0, 24);
    const mw = microwave(26, 26);
    const right = wallBox("right", "W2430", 54, 24);
    let n = 0;
    const closed = closeOverRangeMicrowaveSideGaps({
      placed: [left, mw, right], room: ROOM, fillers: FILLERS, styleId: 1, makeUid: () => `c-${++n}`,
    });
    const fillers = closed.placed.filter((item) => isFillerItem(item) && item.placement === "wall")
      .map((item) => ({ start: wallRunOffset(item, "top", ROOM), width: item.width }))
      .sort((a, b) => a.start - b.start);
    expect(fillers).toEqual([
      { start: expect.closeTo(24, 2), width: expect.closeTo(2, 2) },
      { start: expect.closeTo(52, 2), width: expect.closeTo(2, 2) },
    ]);
    for (const cluster of findFillerClusters({ placed: closed.placed, room: ROOM, openings: [], wallId: "top", layer: "wall" })) {
      expect(cluster.fillers.length).toBeLessThanOrEqual(1);
    }
  });

  it("closes a gap beside a tall cabinet in that cabinet's finish, and leaves an open run end alone", () => {
    const left = wallBox("left", "W2430", 0, 24);
    const mw = microwave(24, 30);
    const tall = wallBox("tall", "U2496", 55.5, 24, {
      placement: "tall", height: 96, depth: 24, mountBottom: 0, styleId: 77, category: "Tall",
    });
    let n = 0;
    const besideTall = closeOverRangeMicrowaveSideGaps({
      placed: [left, mw, tall], room: ROOM, fillers: FILLERS, styleId: 1, makeUid: () => `t-${++n}`,
    });
    const filler = besideTall.placed.find((item) => isFillerItem(item));
    expect(filler?.width).toBeCloseTo(1.5, 2);
    expect(filler?.styleId).toBe(77);
    expect(filler?.overRangeMicrowaveSideFiller).toBe(true);
    expect(wallRunOffset(filler!, "top", ROOM)).toBeCloseTo(54, 2);
    expect(fillerRuleViolation({ filler: filler!, placed: besideTall.placed, room: ROOM, openings: [] })).toBeNull();

    const openEnd = closeOverRangeMicrowaveSideGaps({
      placed: [left, mw], room: ROOM, fillers: FILLERS, styleId: 1, makeUid: () => `o-${++n}`,
    });
    expect(openEnd.placed.filter((item) => isFillerItem(item))).toHaveLength(0);
  });

  it("seats the filler under a bridge board instead of leaving the microwave side open", () => {
    const left = wallBox("left", "W2430", 0, 24);
    const mw = microwave(24, 30);
    const board = wallBox("board", "WSV34", 54, 0.75, {
      height: 12, mountBottom: 72, description: "3/4 bridge panel", category: "Panel", subCategory: "Panel",
      numberOfDoors: 0,
    });
    const right = wallBox("right", "W2430", 56.75, 24, { styleId: 44 });
    let n = 0;
    const closed = closeOverRangeMicrowaveSideGaps({
      placed: [left, mw, board, right], room: ROOM, fillers: FILLERS, styleId: 1, makeUid: () => `b-${++n}`,
    });
    const filler = closed.placed.find((item) => isFillerItem(item) && item.overRangeMicrowaveSideFiller);
    expect(filler, closed.notes.join(" ")).toBeTruthy();
    expect(filler!.width).toBeCloseTo(2.75, 2);
    expect(filler!.styleId).toBe(44);
    expect((filler!.mountBottom ?? 0) + (filler!.height ?? 0)).toBeLessThanOrEqual(72);
    expect(filler!.mountBottom ?? 0).toBeLessThanOrEqual(56);
    expect(fillerRuleViolation({ filler: filler!, placed: closed.placed, room: ROOM, openings: [] })).toBeNull();
  });
});
