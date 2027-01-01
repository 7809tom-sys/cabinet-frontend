import { describe, expect, it } from "vitest";
import catalogFixture from "./__fixtures__/autoDesignRealCatalog.json";
import l9 from "./__fixtures__/live390009.json";
import { autoBuildDrawerBaseCatalog, autoBuildStraightBaseCatalog } from "./autoDesignAutoBuild";
import { capDefaultDrawerBases, chooseRangePrepSide, countedDrawerBases, isPlacedThreeDrawerBase } from "./autoDesignDrawerCap";
import { ensureDrawerBase } from "./autoDesignDrawerRule";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { planAutoDesignBaseSegment } from "./autoDesignSeamFillers";
import {
  appliancesForRoom, applianceAsDesignCabinet, cabinetWall, isFillerItem, wallPlacementAt, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData,
} from "./design";

// Tom, Jan 1 2027: Auto-Design put a three-drawer base on BOTH sides of the range. The rule is ONE drawer base by
// default, beside the range on the prep side (toward the sink, else the longer counter run); the other side keeps a
// door base of the same width. Only "lots-of-drawers" lifts the cap; ensureDrawerBase stays the zero-drawer fallback.
const fixture = catalogFixture as unknown as Record<string, { base: DesignCabinet[] }>;
const line = (style: string) => [...autoBuildStraightBaseCatalog(fixture[style]!.base), ...autoBuildDrawerBaseCatalog(fixture[style]!.base)];
const bySku = (catalog: DesignCabinet[], code: string) => catalog.find((row) => row.masterCode === code)!;
const room: RoomData = { width: 180, depth: 150, ceilingHeight: 96 };

function place(source: DesignCabinet, along: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  const width = Number(source.width);
  const depth = Number(source.depth) || 24;
  const spot = wallPlacementAt(along, width, depth, "top", room);
  return {
    uid: `${source.masterCode}-${along}`, cabinetId: source.id, masterCode: source.masterCode, description: source.description,
    category: source.category, subCategory: source.subCategory, placement: "base", ...spot, width, depth,
    height: Number(source.height) || 34.5, numberOfDoors: source.numberOfDoors, numberOfDrawers: source.numberOfDrawers, ...extra,
  } as PlacedCabinet;
}
const range30 = { id: 0, masterCode: "RANGE-30", description: "30 in. Range", category: "Appliance", subCategory: "Appliance", width: "30", depth: "25", height: "36" } as DesignCabinet;
const rangeAt = (along: number) => place(range30, along, { placement: "appliance" });
const sinkAt = (catalog: DesignCabinet[], along: number) => ({ ...place(bySku(catalog, "B36"), along), uid: `SB36-${along}`, masterCode: "SB36", description: "36 in. Sink Base", subCategory: "Sink Base" }) as PlacedCabinet;

describe("capDefaultDrawerBases (last word on the one-drawer-base default)", () => {
  const catalog = line("330011");
  const layout = () => [
    place(bySku(catalog, "3DB15"), 15), rangeAt(30), place(bySku(catalog, "3DB15"), 60), place(bySku(catalog, "B36"), 75), sinkAt(catalog, 111),
  ];

  it("keeps the drawer base on the sink side and turns the other into the same-width door base in place", () => {
    const before = layout();
    const result = capDefaultDrawerBases({ placed: before, room, catalog, lifted: false });
    expect(countedDrawerBases(result.placed).map((item) => item.uid)).toEqual(["3DB15-60"]);
    const swapped = result.placed.find((item) => item.uid === "3DB15-15")!;
    const original = before.find((item) => item.uid === "3DB15-15")!;
    expect(swapped.masterCode).toBe("B15");
    expect(isPlacedThreeDrawerBase(swapped)).toBe(false);
    expect({ x: swapped.x, y: swapped.y, width: swapped.width, rotation: swapped.rotation }).toEqual({ x: original.x, y: original.y, width: original.width, rotation: original.rotation });
    expect(result.placed).toHaveLength(before.length); // nothing added, nothing removed (no filler appears)
    expect(result.notes.join(" ")).toMatch(/One drawer base by default/);
  });

  it("the customer asking for more drawers lifts the cap", () => {
    const result = capDefaultDrawerBases({ placed: layout(), room, catalog, lifted: true });
    expect(countedDrawerBases(result.placed)).toHaveLength(2);
    expect(result.swapped).toEqual([]);
  });

  it("a single drawer base is left alone", () => {
    const placed = layout().filter((item) => item.uid !== "3DB15-15");
    expect(capDefaultDrawerBases({ placed, room, catalog, lifted: false }).placed).toEqual(placed);
  });
});

describe("chooseRangePrepSide", () => {
  const catalog = line("330011");
  it("picks the side toward the sink, else the longer counter run", () => {
    const base = { room, rangeWall: "top", rangeStart: 60, rangeEnd: 90, beforeRunIn: 60, afterRunIn: 30 };
    expect(chooseRangePrepSide({ ...base, sinks: [sinkAt(catalog, 120)] })).toBe("after");
    expect(chooseRangePrepSide({ ...base, sinks: [sinkAt(catalog, 0)] })).toBe("before");
    expect(chooseRangePrepSide({ ...base, sinks: [] })).toBe("before");
    expect(chooseRangePrepSide({ ...base, sinks: [], beforeRunIn: 20 })).toBe("after");
  });
  it("never picks a side with no room for a drawer base while the other side has room", () => {
    expect(chooseRangePrepSide({ room, rangeWall: "top", rangeStart: 60, rangeEnd: 90, beforeRunIn: 60, afterRunIn: 0, minRunIn: 30, sinks: [sinkAt(catalog, 120)] })).toBe("before");
  });
});

describe("planAutoDesignBaseSegment drawerEdges", () => {
  it("skips the door + drawer split on an edge the layout has closed (one drawer base already placed)", () => {
    const catalog = line("330011");
    const closed = planAutoDesignBaseSegment({ length: 39, catalog, rangeAtStart: true, rangeAtEnd: false, drawerEdges: { start: false, end: false } });
    expect(closed.items.some((item) => item.drawerSplit || /^3DB/.test(item.cabinet.masterCode))).toBe(false);
    const open = planAutoDesignBaseSegment({ length: 39, catalog, rangeAtStart: true, rangeAtEnd: false, drawerEdges: { start: true, end: false } });
    expect(open.items.filter((item) => !item.isFiller).map((item) => item.cabinet.masterCode)).toEqual(["3DB18", "B21"]);
  });
});

describe("zero-drawer fallback still works", () => {
  it("ensureDrawerBase adds exactly one drawer base when none landed beside the range", () => {
    const catalog = line("330011");
    const makeUid = (() => { let i = 0; return () => `zf-${++i}`; })();
    const placed = [place(bySku(catalog, "B36"), 0), rangeAt(36), place(bySku(catalog, "B36"), 66)];
    const result = ensureDrawerBase({ placed, room, catalog, makeUid, styleId: 1 });
    expect(result.converted).toBe(true);
    expect(countedDrawerBases(result.placed)).toHaveLength(1);
  });
});

// Full Auto-Design runs on a live line (390009).
type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
function build(over: Record<string, unknown>, buildRoom: RoomData, preferences: string[] = []) {
  const pack = structuredClone(l9 as unknown as Pack);
  let uid = 0;
  const run = runAutoDesignLayout({
    input: {
      originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sinkBaseWidthIn: 36, sinkBaseKind: "regular", refrigeratorWidthIn: 36,
      dishwasherSide: "none", skipDishwasher: true, tallCabinets: null, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences, islandOrPeninsula: "none", peninsulaSide: null },
      ...over,
    } as never,
    room: buildRoom, openings: [] as never,
    baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: pack.tall ?? [], panelCatalog: pack.accessory,
    styleId: 390009, makeUid: () => `dc-${++uid}`,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return run.placed;
}

/** The floor items touching the range on each side of its wall. */
function rangeNeighbors(placed: readonly PlacedCabinet[], buildRoom: RoomData) {
  const range = placed.find((item) => item.placement === "appliance" && /^RANGE/i.test(item.masterCode))!;
  const wall = cabinetWall(range, buildRoom);
  const rs = wallRunOffset(range, wall, buildRoom);
  const re = rs + wallRunSpan(range, wall, buildRoom);
  const floor = placed.filter((item) => item.placement === "base" && cabinetWall(item, buildRoom) === wall);
  const before = floor.find((item) => Math.abs(wallRunOffset(item, wall, buildRoom) + wallRunSpan(item, wall, buildRoom) - rs) <= 0.5);
  const after = floor.find((item) => Math.abs(wallRunOffset(item, wall, buildRoom) - re) <= 0.5);
  return { before, after };
}

describe("Auto-Design layouts get one drawer base beside the range by default", () => {
  const straight = { width: 192, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
  const straightOver = (stove: number, sink: number) => ({
    layoutType: "single-wall", stove: { wallLabel: "Wall 1", centerOffsetIn: stove }, sink: { wallLabel: "Wall 1", centerOffsetIn: sink },
    refrigerator: null, skipRefrigerator: true,
  });

  it("straight wall, bases on both sides of the range, sink to the right: one drawer base, on the sink side", () => {
    const placed = build(straightOver(72, 150), straight);
    expect(countedDrawerBases(placed)).toHaveLength(1);
    const { before, after } = rangeNeighbors(placed, straight);
    expect(after && isPlacedThreeDrawerBase(after)).toBe(true);
    expect(before?.masterCode).toMatch(/^B\d+$/); // the other side keeps a plain door base
    expect(before && isFillerItem(before)).toBe(false);
  });

  it("straight wall, sink to the left: the drawer base moves to the left of the range", () => {
    const placed = build(straightOver(120, 36), straight);
    expect(countedDrawerBases(placed)).toHaveLength(1);
    const { before, after } = rangeNeighbors(placed, straight);
    expect(before && isPlacedThreeDrawerBase(before)).toBe(true);
    expect(after?.masterCode).toMatch(/^B\d+$/);
  });

  it("L kitchen with the range on one leg and the sink on the other: one drawer base, on the side toward the sink leg", () => {
    const lroom = { width: 144, depth: 132, ceilingHeight: 96, openWallPath: false } as RoomData;
    const placed = build({
      layoutType: "l-shape", stove: { wallLabel: "Wall 2", centerOffsetIn: 66 }, sink: { wallLabel: "Wall 1", centerOffsetIn: 72 },
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 120 },
    }, lroom);
    expect(countedDrawerBases(placed)).toHaveLength(1);
    const { before, after } = rangeNeighbors(placed, lroom);
    // Wall 2 runs away from the Wall 1 corner, so "before" is the side toward the sink leg.
    expect(before && isPlacedThreeDrawerBase(before)).toBe(true);
    expect(after?.masterCode).toBe("B36"); // same width the drawer base had on that side before the cap
  });

  it("the customer asking for lots of drawers still gets more than one", () => {
    const placed = build(straightOver(72, 150), straight, ["lots-of-drawers"]);
    expect(countedDrawerBases(placed).length).toBeGreaterThan(1);
  });
});
