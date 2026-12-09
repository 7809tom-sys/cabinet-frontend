import { describe, expect, it } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import { widenUppersBesideBridge } from "./autoDesignUpperBesideBridge";
import {
  cabinetWall, elevationBox, isFillerItem, wallPlacementAt, wallRunOffset, wallRunSpan, WALL_OPENING_CLEARANCE_IN,
  type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening,
} from "./design";

// Tom, Dec 7 2026, 10:24 PM ET (t1167u): "need to fix the wall cabinet to the right of the microwave, the cabinet
// needs to be larger and no space but can add a filler with the wider cabinet." A narrow wall cabinet hung beside
// the over-the-range microwave bridge with open wall between it and the next upper.
type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const PACK = (matrixCatalog as unknown as Record<string, Pack>)["510004"]!;
const WALL_ROWS = PACK.wall;
const WF = { id: 9001, masterCode: "WF330", description: "3 x 30 Wall Filler", category: "Filler", subCategory: "Filler", width: "3", height: "30", depth: "0.75" } as DesignCabinet;

const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;
const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70), appliance("MW-30", 30, 15, 16)];
const WINDOW = { uid: "win", kind: "window", label: "Window", side: "right", offset: 48, width: 36, height: 36, sill: 42 } as WallOpening;

function build(room: RoomData, rangeCenterIn: number, fillers: DesignCabinet[]) {
  let uid = 0;
  const input = {
    layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 2", centerOffsetIn: 66 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    dishwasher: { wallLabel: "Wall 2", centerOffsetIn: 96 }, dishwasherSide: "right", skipDishwasher: false,
    stove: { wallLabel: "Wall 1", centerOffsetIn: rangeCenterIn }, overRangeAnswer: "microwave-bridge",
    refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
    refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above", sinkWindowCenter: null,
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    intake: { ...emptyAutoDesignIntake(), construction: "new" },
  } as unknown as AutoDesignInputs;
  const run = runAutoDesignLayout({
    input, room, openings: [WINDOW], baseCatalog: PACK.base, wallCatalog: PACK.wall, fillers: [...PACK.accessory, ...fillers],
    appliancePalette: PALETTE, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(PACK.wall, PACK.surround?.deepAbove ?? []),
    refrigeratorEndPanels: PACK.surround?.endPanels ?? [], panelCatalog: [...PACK.accessory, ...(PACK.surround?.endPanels ?? [])],
    styleId: 510004, makeUid: () => `ub-${++uid}`,
  });
  if (!run.ok) throw new Error(run.message);
  return run;
}

const isUpper = (item: PlacedCabinet, room: RoomData) => item.placement === "wall" || (item.placement === "appliance" && elevationBox(item, room).bottom > 40);
const upperRow = (placed: readonly PlacedCabinet[], room: RoomData) => placed.filter((item) => cabinetWall(item, room) === "top" && isUpper(item, room))
  .map((item) => { const start = wallRunOffset(item, "top", room); return { code: item.masterCode, start, end: start + wallRunSpan(item, "top", room), item }; })
  .sort((a, b) => a.start - b.start);

describe("Tom's range wall (Dec 7 2026): no bare wall beside the microwave", () => {
  for (const [width, center] of [[144, 72], [138, 72], [132, 72], [144, 66]] as const) {
    it(`${width} in wall, range at ${center}: never a filler beside the bridge or its board; what a wider box cannot close is named`, () => {
      const room = { width, depth: 120, ceilingHeight: 96 } as RoomData;
      const run = build(room, center, [WF]);
      const row = upperRow(run.placed, room);
      const mw = row.find((entry) => /^MW/.test(entry.code))!;
      const bridge = row.find((entry) => /^W3012/.test(entry.code))!;
      const edgeRight = Math.max(mw.end, bridge.end);
      const edgeLeft = Math.min(mw.start, bridge.start);
      const boardRight = row.find((entry) => /^S\d/.test(entry.code) && Math.abs(entry.start - edgeRight) < 0.3);
      const boardLeft = row.find((entry) => /^S\d/.test(entry.code) && Math.abs(entry.end - edgeLeft) < 0.3);
      const left = boardLeft ? boardLeft.start : edgeLeft;
      const right = boardRight ? boardRight.end : edgeRight;
      const layout = JSON.stringify(row.map((entry) => [entry.code, entry.start, entry.end]));
      const nextRight = row.filter((entry) => entry.start >= right - 0.05).sort((a, b) => a.start - b.start)[0]!;
      const nextLeft = row.filter((entry) => entry.end <= left + 0.05).sort((a, b) => b.end - a.end)[0]!;
      // Tom, Dec 8 2026, 7:57 PM ET (t1173u): NEVER a filler on either side of the bridge group (bridge, MW, 3/4 in board).
      expect(isFillerItem(nextRight.item), layout).toBe(false);
      expect(isFillerItem(nextLeft.item), layout).toBe(false);
      // Any wall left beside the group is either closed by a wider box or named for Tom, never silent.
      const open = Math.max(nextRight.start - right, left - nextLeft.end);
      if (open >= 0.25) expect(run.reviewFindings.map((finding) => finding.code), layout).toContain("upper-beside-bridge-open");
    });
  }

  it("the microwave stays centered on the range and no upper crosses the window", () => {
    const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
    const run = build(room, 72, [WF]);
    const range = run.placed.find((item) => /^RANGE/.test(item.masterCode))!;
    const mw = run.placed.find((item) => /^MW/.test(item.masterCode))!;
    const mid = (item: PlacedCabinet, wall: string) => wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room) / 2;
    expect(mid(mw, "top")).toBeCloseTo(mid(range, "top"), 1);
    const win = { start: WINDOW.offset - WALL_OPENING_CLEARANCE_IN, end: WINDOW.offset + WINDOW.width + WALL_OPENING_CLEARANCE_IN };
    const inWindow = run.placed.filter((item) => cabinetWall(item, room) === "right" && isUpper(item, room)).filter((item) => {
      const start = wallRunOffset(item, "right", room);
      return start < win.end - 0.05 && start + wallRunSpan(item, "right", room) > win.start + 0.05;
    });
    expect(inWindow.map((item) => item.masterCode)).toEqual([]);
  });
});

describe("widenUppersBesideBridge", () => {
  const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
  const row = (width: number) => WALL_ROWS.find((r) => r.placement === "wall" && Math.abs(Number(r.width) - width) < 0.01 && /^W\d/.test(r.masterCode) && Math.abs(Number(r.height) - 30) < 0.6 && Number(r.depth) === 12)!;
  const base = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}) => ({
    uid, masterCode: code, description: code, category: "Base", placement: "base", width, depth: 24, height: 34.5, ...wallPlacementAt(start, width, 24, "top", room), ...extra,
  }) as PlacedCabinet;
  const upper = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}) => ({
    uid, masterCode: code, description: code, category: "Wall", placement: "wall", width, depth: 12, height: 30, mountBottom: 54, ...wallPlacementAt(start, width, 12, "top", room), ...extra,
  }) as PlacedCabinet;
  // Range 54-84 with its W3012 bridge, MW and 3/4 in board; a tall item stops the row at 96.75 (or where the test says).
  const fixture = (narrowStart: number, narrowWidth: number, stopAt = 96.75) => [
    base("range", "RANGE-30", 54, 30, { placement: "appliance", depth: 25 }),
    base("db", "3DB21", 84, 21),
    upper("mw", "MW-30", 54, 30, { placement: "appliance", depth: 15, height: 16, mountBottom: 54 }),
    upper("bridge", "W3012", 54, 30, { height: 12, mountBottom: 72 }),
    upper("board", "S2496", 84, 0.75, { category: "Panel", subCategory: "Panel", description: "3/4 in end panel", height: 96, depth: 12, mountBottom: 0 }),
    upper("narrow", `W${String(narrowWidth).padStart(2, "0")}30`, narrowStart, narrowWidth),
    { uid: "tallstop", masterCode: "TALL", description: "tall", category: "Tall", placement: "tall", width: 24, depth: 24, height: 84, ...wallPlacementAt(stopAt, 24, 24, "top", room) } as PlacedCabinet,
  ];
  const run = (placed: PlacedCabinet[], fillers: DesignCabinet[]) => {
    let uid = 0;
    return widenUppersBesideBridge({ placed, room, wallIds: ["top", "right"], heightIn: 30, wallCatalog: WALL_ROWS, fillerCatalog: fillers as never, styleId: 1, makeUid: () => `n-${++uid}` });
  };
  const topUppers = (placed: readonly PlacedCabinet[]) => upperRow(placed, room).filter((entry) => entry.item.uid !== "tallstop" && entry.start > 84).map(({ code, start, end }) => `${code}@${start}-${end}`);

  it("a W09 beside the board with 3 in of bare wall becomes a W12 and nothing is left open (no filler needed)", () => {
    const result = run(fixture(87.75, 9), []);
    const widened = upperRow(result.placed, room).find((entry) => entry.code === row(12).masterCode)!;
    expect(widened.start).toBeCloseTo(84.75, 2);
    expect(widened.end).toBeCloseTo(96.75, 2);
    expect(result.notes.join(" ")).toMatch(/widened to/);
  });

  // Tom, Dec 8 2026, 7:57 PM ET (t1173u): never a filler beside the bridge or its board. The box butts the board and the
  // leftover goes to the far end of the run, where a tall piece (or a wall end / corner) closes it.
  it("with 2 1/4 in left that no stock box covers, the box butts the board and ONE filler goes to the far end, never beside the board", () => {
    const result = run(fixture(87, 9, 96), [WF]);
    const row2 = upperRow(result.placed, room).filter((entry) => entry.item.uid !== "tallstop" && entry.start > 84.5);
    expect(row2.map(({ code, start, end }) => `${code}@${start}-${end}`)).toEqual(["W0930@84.75-93.75", "WF330@93.75-96"]);
    expect(row2[1]!.item.cabinetId).toBe(9001);
  });

  it("no wall filler SKU: the far-end leftover is the unpriced FILL-x placeholder (Tom: the cabinet line is irrelevant)", () => {
    const result = run(fixture(87, 9, 96), []);
    const row2 = upperRow(result.placed, room).filter((entry) => entry.item.uid !== "tallstop" && entry.start > 84.5);
    expect(row2.map(({ code, start, end }) => `${code}@${start}-${end}`)).toEqual(["W0930@84.75-93.75", "FILL-2.25@93.75-96"]);
    expect(row2[1]!.item.cabinetId).toBe(0);
    expect(result.findings.map((finding) => finding.code)).toEqual(["filler-sku-missing"]);
  });

  it("when the far end is a window or a door (no wall to take a filler), nothing moves and the open wall is named", () => {
    for (const kind of ["window", "door"] as const) {
      const placed = fixture(87, 9, 120);
      const opening = { uid: kind, kind, label: kind, side: "top", offset: kind === "window" ? 99 : 96, width: 20, height: 36, sill: kind === "window" ? 42 : 0 } as WallOpening;
      let uid = 0;
      const result = widenUppersBesideBridge({ placed, room, wallIds: ["top", "right"], openings: [opening], heightIn: 30, wallCatalog: WALL_ROWS, fillerCatalog: [WF] as never, styleId: 1, makeUid: () => `n-${++uid}` });
      expect(topUppers(result.placed), kind).toEqual(topUppers(placed));
      expect(result.findings.map((finding) => finding.code), kind).toContain("upper-beside-bridge-open");
    }
  });
});
