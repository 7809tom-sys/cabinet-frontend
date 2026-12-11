/**
 * One-wall Auto-Design, the kitchen the owner built:
 * range, over-the-range microwave, sink, dishwasher, a narrow base, then the
 * refrigerator. A tall utility pantry (U249624) was picked in the popup.
 *
 * The upper run has to cover the dishwasher and the narrow base. The few inches
 * between that base (or the pantry) and the refrigerator end panel have to be a
 * catalog filler, not an open hole the panel shows through. The pantry sits in
 * a free span or the review list says it was not placed. It never hides inside
 * the refrigerator.
 */
import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps, type AutoDesignLayoutSuccess } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { autoDesignDefaultCenters } from "./autoDesignDefaultCenters";
import { upperCoverageGaps } from "./autoDesignUpperAlignment";
import { exposedPanelRequirements } from "./exposedPanelRule";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  cabinetPlacementCollisionDetail,
  cabinetWall,
  isFillerItem,
  isOverRangeMicrowave,
  isPanelItem,
  isRefrigerator,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";

type Pack = {
  base: DesignCabinet[];
  wall: DesignCabinet[];
  accessory: DesignCabinet[];
  tall?: DesignCabinet[];
  surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] };
};
const pack = aero as unknown as Pack;
const PANTRY = pack.tall!.find((row) => row.masterCode === "U249624")!;

function build(width: number): { result: AutoDesignLayoutSuccess; room: RoomData } {
  const room = { width, depth: 120, ceilingHeight: 96 } as RoomData;
  const centers = autoDesignDefaultCenters({
    room, layoutType: "single-wall", originCorner: "left", runDirection: "right", wallCount: 4,
    sinkBaseWidthIn: 36, dishwasherSide: "right", includeStove: true, includeRefrigerator: true, refrigeratorWidthIn: 36,
  });
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "single-wall", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: centers.sink, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: centers.stove!, dishwasherSide: "right", skipDishwasher: false,
      refrigerator: centers.refrigerator, refrigeratorWidthIn: 36,
      overRangeAnswer: "microwave-bridge",
      tallCabinets: [{ cabinetId: PANTRY.id, masterCode: "U249624", widthIn: 24, heightIn: 96 }],
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: {
        ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none",
        canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true },
      },
    } as never,
    room, openings: [],
    baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen").map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [],
    tallCatalog: pack.tall ?? [],
    panelCatalog: [...pack.accessory, ...(pack.surround?.endPanels ?? [])],
    styleId: 390019,
    makeUid: () => `wall-${++uid}`,
  });
  if (!result.ok) throw new Error(result.message);
  return { result, room };
}

function floorRow(placed: readonly PlacedCabinet[], room: RoomData) {
  return placed
    .filter((item) => cabinetWall(item, room) === "top" && (item.placement === "base" || item.placement === "tall" || (item.placement === "appliance" && (Number(item.mountBottom) || 0) < 20)))
    .map((item) => {
      const start = wallRunOffset(item, "top", room);
      return { item, start, end: start + wallRunSpan(item, "top", room) };
    })
    .sort((a, b) => a.start - b.start);
}

describe("one-wall Auto-Design keeps the run continuous", () => {
  const { result, room } = build(144);
  const floor = floorRow(result.placed, room);
  const dishwasher = floor.find((entry) => /^DW/.test(entry.item.masterCode))!;
  const narrow = floor.find((entry) => entry.start >= dishwasher.end - 0.05 && entry.item.placement === "base" && !isFillerItem(entry.item))!;
  const panel = floor.find((entry) => isPanelItem(entry.item) && /REPV|refrigerator end panel/i.test(`${entry.item.masterCode} ${entry.item.description ?? ""}`))!;
  const fridge = result.placed.find((item) => isRefrigerator(item))!;

  it("covers the dishwasher and the narrow base with wall cabinets", () => {
    const gaps = upperCoverageGaps({ placed: result.placed, room, wallId: "top", openings: result.openings, minGapIn: 0.5 });
    const open = gaps.filter((gap) => gap.end > dishwasher.start + 0.5 && gap.start < panel.start - 0.5);
    expect(open, `open upper span ${JSON.stringify(open)}`).toEqual([]);
  });

  it("closes the base gap between the narrow cabinet and the refrigerator panel with one filler", () => {
    const between = floor.filter((entry) => entry.start >= narrow.end - 0.05 && entry.end <= panel.start + 0.05);
    expect(between.length, between.map((entry) => entry.item.masterCode).join(",")).toBeGreaterThan(0);
    expect(between.every((entry) => isFillerItem(entry.item))).toBe(true);
    expect(between[0]!.item.masterCode).toBe("F342");
    let cursor = narrow.end;
    for (const entry of between) {
      expect(entry.start).toBeCloseTo(cursor, 2);
      cursor = entry.end;
    }
    expect(cursor).toBeCloseTo(panel.start, 2);
  });

  it("leaves the refrigerator's own side clearance, and does not hide the pantry inside the fridge", () => {
    const fridgeStart = wallRunOffset(fridge, "top", room);
    expect(fridgeStart - panel.end).toBeGreaterThan(0.2);
    expect(fridgeStart - panel.end).toBeLessThanOrEqual(0.75);
    const pantry = result.placed.find((item) => item.masterCode === "U249624");
    expect(pantry, "a 144 in wall has no free 24 in end once the appliances are seated").toBeUndefined();
    const finding = result.reviewFindings.find((entry) => entry.code === "tall-cabinet-blocked");
    expect(finding?.detail).toMatch(/not hidden behind the refrigerator/i);
    for (const tall of result.placed.filter((item) => item.placement === "tall" && !isPanelItem(item))) {
      expect(cabinetPlacementCollisionDetail(tall, [fridge], room)).toBeNull();
    }
  });

  it("keeps the upper run closed beside the over-range microwave", () => {
    const microwave = result.placed.find((item) => isOverRangeMicrowave(item))!;
    const wall = cabinetWall(microwave, room);
    const edge = wallRunOffset(microwave, wall, room) + wallRunSpan(microwave, wall, room);
    const upper = result.placed
      .filter((item) => cabinetWall(item, room) === wall && (item.placement === "wall" || item.placement === "tall" || isOverRangeMicrowave(item)))
      .map((item) => ({ item, start: wallRunOffset(item, wall, room), end: wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room) }))
      .sort((a, b) => a.start - b.start || a.end - b.end);
    let cursor = edge;
    const seen: string[] = [];
    for (let guard = 0; guard < 8 && cursor < edge + 12; guard += 1) {
      const covering = upper.filter((entry) => entry.item.uid !== microwave.uid && entry.start <= cursor + 0.05 && entry.end > cursor + 0.05);
      expect(covering.length, `open upper at ${cursor.toFixed(2)} beside the microwave`).toBeGreaterThan(0);
      const step = covering.sort((a, b) => b.end - a.end)[0]!;
      seen.push(step.item.masterCode);
      cursor = step.end;
      if (!isFillerItem(step.item) && !isPanelItem(step.item) && (Number(step.item.width) || 0) >= 9) break;
    }
    expect(cursor).toBeGreaterThan(edge + 0.5);
    expect(seen.length).toBeGreaterThan(0);
  });

  it("does not ask for an end panel on a side that butts the run", () => {
    const requirements = exposedPanelRequirements({ placed: result.placed, room, openings: result.openings });
    const onNarrow = requirements.filter((requirement) => requirement.cabinetUid === narrow.item.uid);
    expect(onNarrow).toEqual([]);
  });
});

describe("a longer one-wall run seats the pantry in a free span", () => {
  const { result, room } = build(240);
  const pantry = result.placed.find((item) => item.masterCode === "U249624");
  const fridge = result.placed.find((item) => isRefrigerator(item))!;

  it("places U249624 beside the refrigerator, not inside it, and fills the seam up to the panel", () => {
    expect(pantry).toBeTruthy();
    expect(cabinetPlacementCollisionDetail(pantry!, [fridge], room)).toBeNull();
    const wall = "top";
    const pantryEnd = wallRunOffset(pantry!, wall, room) + wallRunSpan(pantry!, wall, room);
    const panel = result.placed.find((item) => isPanelItem(item) && cabinetWall(item, room) === wall
      && wallRunOffset(item, wall, room) >= pantryEnd - 0.05)!;
    const panelStart = wallRunOffset(panel, wall, room);
    const fillers = result.placed.filter((item) => isFillerItem(item) && cabinetWall(item, room) === wall
      && wallRunOffset(item, wall, room) >= pantryEnd - 0.05
      && wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room) <= panelStart + 0.05);
    expect(fillers.length).toBeGreaterThan(0);
    expect(fillers.every((item) => item.masterCode === "F342")).toBe(true);
    const covered = fillers.reduce((reach, item) => Math.max(reach, wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room)), pantryEnd);
    expect(covered).toBeCloseTo(panelStart, 2);
  });
});
