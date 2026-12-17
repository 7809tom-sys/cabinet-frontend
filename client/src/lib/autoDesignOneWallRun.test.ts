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

  it("leaves the half inch between the refrigerator and its end panel OPEN, and does not hide the pantry inside the fridge", () => {
    const fridgeStart = wallRunOffset(fridge, "top", room);
    // Tom, Dec 16 2026 (9:23 PM CT): that 1/2" is the refrigerator's clearance - no filler on the floor row; the board is on the OUTSIDE of the panel.
    const between = floor.filter((entry) => entry.start >= panel.end - 0.05 && entry.end <= fridgeStart + 0.05);
    expect(between.map((entry) => entry.item.masterCode)).toEqual([]);
    expect(fridgeStart - panel.end).toBeCloseTo(0.5, 2);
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

function rowOn(placed: readonly PlacedCabinet[], room: RoomData, wall: string, upper: boolean) {
  return placed
    .filter((item) => cabinetWall(item, room) === wall && (upper
      ? item.placement === "wall" || item.placement === "tall" || (item.placement === "appliance" && (Number(item.mountBottom) || 0) > 20)
      : item.placement === "base" || item.placement === "tall" || (item.placement === "appliance" && (Number(item.mountBottom) || 0) <= 20)))
    .map((item) => {
      const start = wallRunOffset(item, wall, room);
      return { item, start, end: start + wallRunSpan(item, wall, room) };
    })
    .sort((a, b) => a.start - b.start || a.end - b.end);
}

function openSeams(entries: Array<{ item: PlacedCabinet; start: number; end: number }>) {
  const seams: string[] = [];
  for (let index = 1; index < entries.length; index += 1) {
    const gap = entries[index]!.start - entries[index - 1]!.end;
    if (gap > 0.125) seams.push(`${entries[index - 1]!.item.masterCode} to ${entries[index]!.item.masterCode} (${gap.toFixed(2)} in)`);
  }
  return seams;
}

describe("an L-shape with the refrigerator at the left wall end", () => {
  const room = { width: 168, depth: 120, ceilingHeight: 96 } as RoomData;
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 1", centerOffsetIn: 110 }, dishwasherSide: "right", skipDishwasher: false,
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      overRangeAnswer: "microwave-bridge", tallCabinets: null,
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
    makeUid: () => `l-left-${++uid}`,
  });
  if (!result.ok) throw new Error(result.message);

  it("fills every opening from the left wall, past the refrigerator, to the panel and the next cabinet", () => {
    const fridge = result.placed.find((item) => isRefrigerator(item))!;
    const wall = cabinetWall(fridge, room);
    const base = rowOn(result.placed, room, wall, false);
    const uppers = rowOn(result.placed, room, wall, true);
    const fridgeStart = wallRunOffset(fridge, wall, room);
    // Tom, Dec 16 2026 (9:29 PM CT): the refrigerator stands 1/2" off the wall (the bridge gets its wall-side board, a 37 in opening).
    expect(fridgeStart, "the refrigerator sits on the left wall (1/2 in clearance off it)").toBeLessThanOrEqual(0.625);
    const panel = base.find((entry) => isPanelItem(entry.item) && entry.start >= fridgeStart)!;
    const nextBase = base.find((entry) => entry.start >= panel.end - 0.05 && !isFillerItem(entry.item) && !isPanelItem(entry.item))!;
    const baseAroundFridge = base.filter((entry) => entry.end <= nextBase.end + 0.05);
    const nextUpper = uppers.find((entry) => entry.start >= panel.end - 0.05 && entry.item.placement === "wall" && !isFillerItem(entry.item) && !isPanelItem(entry.item));
    const upperLimit = nextUpper ? nextUpper.end : panel.end + 36;
    const uppersAroundFridge = uppers.filter((entry) => entry.start <= upperLimit + 0.05);
    // The only open seams on the floor row are the 1/2" refrigerator clearances (wall side and panel side).
    const floorSeams = openSeams(baseAroundFridge);
    expect(floorSeams.every((seam) => /\(0\.50 in\)/.test(seam) && /FRIDGE-36/.test(seam)), `base ${baseAroundFridge.map((entry) => entry.item.masterCode).join(" ")}: ${floorSeams.join("; ")}`).toBe(true);
    expect(openSeams(uppersAroundFridge), `uppers ${uppersAroundFridge.map((entry) => entry.item.masterCode).join(" ")}`).toEqual([]);
    // The 1/2" board now stands on the OUTSIDE of the panel, between the panel and the next base.
    const besidePanel = baseAroundFridge.filter((entry) => isFillerItem(entry.item) && entry.start >= panel.end - 0.05 && entry.end <= nextBase.start + 0.05);
    expect(besidePanel.length).toBeGreaterThan(0);
    expect(besidePanel.every((entry) => entry.item.styleId === 390019)).toBe(true);
    expect(besidePanel[0]!.item.height).toBe(34.5);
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
