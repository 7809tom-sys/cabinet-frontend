import { describe, expect, it } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import aeroLive from "./__fixtures__/aeroSolsticeLive390019.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { matchUppersToBases } from "./autoDesignUpperMatch";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import { appliancesForRoom, applianceAsDesignCabinet, cabinetWall, isFillerItem, wallRunFrame, isSinkBaseCabinet, wallPlacementAt, wallRunOffset, wallRunSpan, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening } from "./design";

// Tom, Nov 14 2026: a B27 got a W24 (plus filler) above it instead of the W27
// the line sells. The 15-rule repack re-tiled the wall level apart from the bases.
type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const CATALOG = matrixCatalog as unknown as Record<string, Pack>;
const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;
const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70), appliance("HOOD-30", 30, 18, 18)];

function build(styleId: string, roomWidth: number, rangeCenter: number) {
  const pack = CATALOG[styleId]!;
  const room = { width: roomWidth, depth: 120, ceilingHeight: 96 } as RoomData;
  let uid = 0;
  const input = {
    layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    stove: { wallLabel: "Wall 1", centerOffsetIn: rangeCenter }, dishwasher: null, dishwasherSide: "none", skipDishwasher: true,
    refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
    refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above", sinkWindowCenter: null,
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    intake: { ...emptyAutoDesignIntake(), construction: "new" },
  } as AutoDesignInputs;
  const run = runAutoDesignLayout({
    input, room, openings: [], baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: PALETTE, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], panelCatalog: [...pack.accessory, ...(pack.surround?.endPanels ?? [])],
    styleId: Number(styleId), makeUid: () => `u-${++uid}`,
  });
  if (!run.ok) throw new Error(run.message);
  return { run, room };
}

function mismatches(placed: readonly PlacedCabinet[], room: RoomData, wallCatalog: readonly DesignCabinet[]): string[] {
  const out: string[] = [];
  // Only a base whose width the line sells as a 30" wall cabinet must match.
  const sold = new Set(wallCatalog.filter((row) => /^W\d{4}$/.test(row.masterCode) && Math.abs(Number(row.height) - 30) <= 0.5).map((row) => Number(row.width)));
  for (const base of placed.filter((item) => item.placement === "base" && /^B\d+$/.test(item.masterCode) && !isSinkBaseCabinet(item) && sold.has(Number(item.width)))) {
    const wall = cabinetWall(base, room) as string;
    const start = wallRunOffset(base, wall, room);
    const end = start + wallRunSpan(base, wall, room);
    const above = placed.filter((item) => item.placement === "wall" && cabinetWall(item, room) === wall && !isFillerItem(item))
      .filter((item) => { const s = wallRunOffset(item, wall, room); return s < end - 0.1 && s + wallRunSpan(item, wall, room) > start + 0.1; });
    if (!above.length) continue;
    const exact = above.some((item) => Math.abs(wallRunOffset(item, wall, room) - start) <= 0.25 && Math.abs(wallRunSpan(item, wall, room) - (end - start)) <= 0.25);
    // Rule 1 (Tom, Nov 18 2026): on a 30 in wall program a B42 takes two 21 in uppers
    // side by side, even in a line that sells a W4230.
    const pairOver42 = Math.abs((end - start) - 42) <= 0.25 && above.length === 2
      && above.every((item) => Math.abs(wallRunSpan(item, wall, room) - 21) <= 0.25)
      && above.some((item) => Math.abs(wallRunOffset(item, wall, room) - start) <= 0.25);
    if (!exact && !pairOver42) out.push(`${base.masterCode}@${start.toFixed(2)} under ${above.map((item) => item.masterCode).join("+")}`);
  }
  return out;
}

describe("Auto Design wall cabinets match the base below", () => {
  it("B27 + B12 between the refrigerator and the range get W2730 + W1230, not W3030 + W0930", () => {
    const { run, room } = build("510004", 132, 93);
    const codes = run.placed.filter((item) => item.placement === "base").map((item) => item.masterCode);
    expect(codes).toEqual(expect.arrayContaining(["B27", "B12"]));
    expect(mismatches(run.placed, room, CATALOG["510004"]!.wall)).toEqual([]);
    // 30 in wall program, so each B42 gets two W2130s (Tom's rule 1, Nov 18 2026)
    // and nothing over a B42 is "kept".
    expect(run.reviewFindings.some((finding) => finding.code === "upper-width-not-matched" && /42/.test(finding.detail))).toBe(false);
    for (const base of run.placed.filter((item) => item.placement === "base" && item.masterCode === "B42")) {
      const wall = cabinetWall(base, room) as string;
      const start = wallRunOffset(base, wall, room);
      const over = run.placed.filter((item) => item.placement === "wall" && cabinetWall(item, room) === wall && !isFillerItem(item)
        && wallRunOffset(item, wall, room) < start + 41.9 && wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room) > start + 0.1);
      expect(over.map((item) => item.masterCode)).toEqual(["W2130", "W2130"]);
    }
    expect(run.placed.some((item) => item.masterCode === "W2730")).toBe(true);
    expect(run.placed.some((item) => item.masterCode === "W1230")).toBe(true);
  });

  it("holds across other recorded lines and run lengths", () => {
    for (const [styleId, width, range] of [["540005", 132, 96], ["330014", 138, 102], ["510004", 144, 90]] as const) {
      const { run, room } = build(styleId, width, range);
      expect({ styleId, width, range, mismatches: mismatches(run.placed, room, CATALOG[styleId]!.wall) }).toEqual({ styleId, width, range, mismatches: [] });
    }
  });

  it("keeps every wall run inside its wall with no overlapping or open upper seams", () => {
    for (const [styleId, width, range] of [["510004", 132, 93], ["540005", 132, 96], ["330014", 138, 102], ["510004", 144, 90]] as const) {
      const { run, room } = build(styleId, width, range);
      for (const wall of ["top", "left", "right", "bottom"]) {
        const frame = wallRunFrame(wall, room);
        if (!frame) continue;
        const uppers = run.placed.filter((item) => item.placement === "wall" && cabinetWall(item, room) === wall)
          .map((item) => ({ code: item.masterCode, start: wallRunOffset(item, wall, room), end: wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room) }))
          .sort((a, b) => a.start - b.start);
        for (const upper of uppers) {
          expect(upper.start, `${styleId} ${wall} ${upper.code}`).toBeGreaterThanOrEqual(-0.05);
          expect(upper.end, `${styleId} ${wall} ${upper.code}`).toBeLessThanOrEqual(frame.length + 0.05);
        }
        for (let i = 1; i < uppers.length; i += 1) {
          expect(uppers[i]!.start - uppers[i - 1]!.end, `${styleId} ${wall} ${uppers[i - 1]!.code}/${uppers[i]!.code} overlap`).toBeGreaterThanOrEqual(-0.05);
        }
      }
    }
  });
});

// Tom, Dec 1 2026 (2:20 PM CT): "not falling base to wall rule visual". 144x120 U, Glace Blanc (a line with no DCW
// corner upper, so the corner is WER2436 over an ERB36), window at the sink, DW beside a B21, bridge over the range.
// The 15-rule repack re-tiled the uppers without base seams (W3336 + W0936 over DW + B21, W3036 + filler beside the
// bridge) and matchUppersToBases gave up silently: a dishwasher was not a base, a 3/4 in bridge board counted as a
// non-plain upper, and the corner base on the other wall was not a leg.
describe("Auto Design uppers follow the base seams (DW, bridge board, corner on the other wall)", () => {
  type Live = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall: DesignCabinet[]; surround: { deepAbove: DesignCabinet[]; endPanels: DesignCabinet[] } };
  const LIVE = aeroLive as unknown as Live;
  // Glace Blanc sells no diagonal corner upper at this height: the corner upper is the WER2436.
  const NO_DCW = LIVE.wall.filter((row) => !/^DCW/.test(row.masterCode));
  const WINDOW = { uid: "win", kind: "window", label: "Window 36", side: "right", offset: 38, width: 36, height: 48, sill: 36 } as WallOpening;
  const ROOM = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;

  function buildTom(layoutType: "l-shape" | "u-shape" = "l-shape") {
    let uid = 0;
    const run = runAutoDesignLayout({
      input: {
        layoutType, originCorner: "left", runDirection: "right", wallCabinetHeightIn: 36,
        sink: { wallLabel: "Wall 2", centerOffsetIn: 56 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        stove: { wallLabel: "Wall 1", centerOffsetIn: 72 }, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
        dishwasherSide: "right", skipDishwasher: false, tallCabinets: null, overRangeAnswer: "microwave-bridge",
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none" },
      } as never,
      room: ROOM, openings: [WINDOW], baseCatalog: LIVE.base, wallCatalog: NO_DCW, fillers: LIVE.accessory,
      appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
      refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(NO_DCW, LIVE.surround.deepAbove ?? []),
      refrigeratorEndPanels: LIVE.surround.endPanels ?? [], tallCatalog: LIVE.tall, panelCatalog: LIVE.accessory,
      styleId: 390019, makeUid: () => `tom-${++uid}`,
    } as never);
    if (!run.ok) throw new Error(run.message);
    return run;
  }

  const along = (item: PlacedCabinet, wall: string) => {
    const start = Math.round(wallRunOffset(item, wall, ROOM) * 100) / 100;
    return { code: item.masterCode, start, end: Math.round((start + wallRunSpan(item, wall, ROOM)) * 100) / 100 };
  };
  const uppersOn = (placed: readonly PlacedCabinet[], wall: string) => placed
    .filter((item) => item.placement === "wall" && cabinetWall(item, ROOM) === wall && !isFillerItem(item))
    .map((item) => along(item, wall)).sort((a, b) => a.start - b.start);

  it("a DW counts as a base: 24 DW + B21 get W2136 + W2136, not W3336 + W0936", () => {
    const run = buildTom();
    const baseCodes = run.placed.filter((item) => cabinetWall(item, ROOM) === "right" && (item.placement === "appliance" || item.placement === "base")).map((item) => item.masterCode);
    expect(baseCodes).toEqual(expect.arrayContaining(["DW-24", "B21"]));
    const right = uppersOn(run.placed, "right");
    expect(right.filter((upper) => upper.start >= 70).map((upper) => `${upper.code}@${upper.start}-${upper.end}`)).toEqual(["W2136@77-98", "W2136@98-119"]);
    // No upper straddles the DW / B21 seam at 98.
    expect(right.some((upper) => upper.start < 97.75 && upper.end > 98.25)).toBe(false);
    expect(run.notes.some((note) => /over DW-24 \+ B21 now match the bases: W2136 \+ W2136 \(was W3336 \+ W0936\)/.test(note))).toBe(true);
  });

  it("the corner base on the other wall is a leg: the back wall ends W2136/W1836 + W1236 on the 3DB21 seam", () => {
    const run = buildTom();
    const base = run.placed.find((item) => item.placement === "base" && item.masterCode === "3DB21" && cabinetWall(item, ROOM) === "top")!;
    const baseEnd = along(base, "top").end;
    const top = uppersOn(run.placed, "top");
    // Seam at the end of the 3DB21 (108) and a W1236 over the corner's other leg (108-120), as the DCW path does.
    expect(top.some((upper) => Math.abs(upper.end - baseEnd) <= 0.25), JSON.stringify(top)).toBe(true);
    expect(top.find((upper) => upper.start >= baseEnd - 0.25)).toMatchObject({ code: "W1236", start: baseEnd, end: 120 });
    // Nothing wide hangs over the seam: the W3336 / W3036 that spanned 3DB21 + corner leg is gone.
    expect(top.some((upper) => upper.start < baseEnd - 0.25 && upper.end > baseEnd + 0.25)).toBe(false);
    expect(top.some((upper) => upper.code === "W3336" || upper.code === "W3036")).toBe(false);
  });

  it("the 3/4 in bridge board stays, nothing overlaps it, and the report says it narrowed the first upper", () => {
    const run = buildTom();
    const board = run.placed.find((item) => item.placement === "wall" && cabinetWall(item, ROOM) === "top" && /^(WSV|S\d)/.test(item.masterCode));
    expect(board, "bridge board kept").toBeTruthy();
    const boardSpan = along(board!, "top");
    const others = run.placed.filter((item) => item.placement === "wall" && item.uid !== board!.uid && cabinetWall(item, ROOM) === "top").map((item) => along(item, "top"));
    expect(others.filter((other) => other.start < boardSpan.end - 0.05 && other.end > boardSpan.start + 0.05)).toEqual([]);
    // The upper beside the board starts where the board ends (or on the base seam); every later seam is a base seam.
    expect(run.reviewFindings.some((finding) => finding.code === "upper-narrowed-for-bridge-board")).toBe(true);
    // Heights: every non-appliance upper is the 36 in program; only the fridge cap and the bridge are shorter.
    const heights = run.placed.filter((item) => item.placement === "wall" && !isFillerItem(item) && !/^(WSV|S\d)/.test(item.masterCode)).map((item) => `${item.masterCode}:${Number(item.height)}`);
    expect(heights.filter((entry) => !/^(W361824|W3018):18$/.test(entry) && !/:36$/.test(entry))).toEqual([]);
  });

  it("a U build keeps the same seams and no upper overlaps another", () => {
    const run = buildTom("u-shape");
    for (const wall of ["top", "right", "bottom", "left"]) {
      const uppers = run.placed.filter((item) => item.placement === "wall" && cabinetWall(item, ROOM) === wall).map((item) => along(item, wall)).sort((a, b) => a.start - b.start);
      for (let i = 1; i < uppers.length; i += 1) expect(uppers[i]!.start - uppers[i - 1]!.end, `${wall} ${uppers[i - 1]!.code}/${uppers[i]!.code}`).toBeGreaterThanOrEqual(-0.05);
    }
    expect(uppersOn(run.placed, "right").filter((upper) => upper.start >= 70).map((upper) => upper.code)).toEqual(["W2136"]);
  });

  describe("a skipped run is reported, never silent", () => {
    const callMatch = (placed: PlacedCabinet[]) => matchUppersToBases({
      placed, room: ROOM, openings: [WINDOW], wallCatalog: NO_DCW, heightIn: 36, styleId: 390019, makeUid: (() => { let n = 0; return () => `m-${++n}`; })(),
    });
    const widen = (run: ReturnType<typeof buildTom>, wall: string, from: number, width: number, patch: Partial<PlacedCabinet>) => {
      const template = run.placed.find((item) => item.placement === "wall" && cabinetWall(item, ROOM) === wall && /^W\d/.test(item.masterCode) && Number(item.width) === 21)!;
      const kept = run.placed.filter((item) => !(item.placement === "wall" && cabinetWall(item, ROOM) === wall && wallRunOffset(item, wall, ROOM) >= from - 0.1 && !isFillerItem(item)));
      return [...kept, { ...template, uid: "forced", width, ...wallPlacementAt(from, width, Number(template.depth) || 12, wall as never, ROOM), ...patch } as PlacedCabinet];
    };

    it("a hood / panel-like cabinet over the run says why the wall cabinets were kept", () => {
      const run = buildTom();
      const result = callMatch(widen(run, "right", 77, 42, { masterCode: "WHOOD3036", description: "Hood cabinet" }));
      const finding = result.findings.find((entry) => entry.code === "upper-width-not-matched");
      expect(finding?.detail).toMatch(/WHOOD3036.*not an ordinary wall cabinet/);
      expect(result.placed.some((item) => item.uid === "forced")).toBe(true);
    });

    it("an upper reaching over a sink base says how far past the bases it reaches", () => {
      const run = buildTom();
      const result = callMatch(widen(run, "right", 50, 48, {}));
      const finding = result.findings.find((entry) => entry.code === "upper-width-not-matched");
      expect(finding?.detail).toMatch(/reaches .* past the bases.*not a base/);
      expect(result.placed.some((item) => item.uid === "forced")).toBe(true);
    });
  });
});

// Tom, Dec 1 2026, 4:29 PM CT: "why would you put filler on each side of the bridge cabinet and have a w2130 when you
// just should of followed the rule put a w2430 above the b24". 144x120, 30 in uppers, fridge left, range beside a
// B15, B24 before the ERB36 corner. The 3/4 in board beside the bridge pushed the next upper 3/4 in off the base seam,
// so a W2430 became a W2130 with a 2 1/4 in filler.
/** No open wall between two points on the upper row: the pieces in between butt (within a hair). */
function expectNoBareWallBetween(walls: PlacedCabinet[], from: number, to: number, span: (item: PlacedCabinet) => { code: string; start: number; end: number }) {
  const pieces = walls.map(span).filter((entry) => entry.end > from + 0.05 && entry.start < to + 0.05).sort((a, b) => a.start - b.start);
  let reach = from;
  for (const piece of pieces) {
    expect(piece.start - reach, JSON.stringify(pieces)).toBeLessThanOrEqual(0.1);
    reach = Math.max(reach, piece.end);
  }
  expect(to - reach).toBeLessThanOrEqual(0.1);
}

describe("Auto Design: the bridge and its board follow the base seams around the range", () => {
  type Live = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall: DesignCabinet[]; surround: { deepAbove: DesignCabinet[]; endPanels: DesignCabinet[] } };
  const LIVE = aeroLive as unknown as Live;
  const ROOM = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
  const WINDOW = { uid: "win", kind: "window", label: "Window 36", side: "right", offset: 38, width: 36, height: 48, sill: 36 } as WallOpening;

  function buildRangeWall(rangeCenterIn: number, lockRange = false) {
    let uid = 0;
    const run = runAutoDesignLayout({
      input: {
        layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 2", centerOffsetIn: 56 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        stove: { wallLabel: "Wall 1", centerOffsetIn: rangeCenterIn }, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
        dishwasherSide: "right", skipDishwasher: false, tallCabinets: null, overRangeAnswer: "microwave-bridge",
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none",
          ...(lockRange ? { canMove: { ...emptyAutoDesignIntake().canMove, rangeHookup: false } } : {}) },
      } as never,
      room: ROOM, openings: [WINDOW], baseCatalog: LIVE.base, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
      appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
      refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove ?? []),
      refrigeratorEndPanels: LIVE.surround.endPanels ?? [], tallCatalog: LIVE.tall, panelCatalog: LIVE.accessory,
      styleId: 390019, makeUid: () => `rw-${++uid}`,
    } as never);
    if (!run.ok) throw new Error(run.message);
    return run;
  }

  const span = (item: PlacedCabinet) => {
    const start = Math.round(wallRunOffset(item, "top", ROOM) * 100) / 100;
    return { code: item.masterCode, start, end: Math.round((start + wallRunSpan(item, "top", ROOM)) * 100) / 100 };
  };
  const topOf = (run: ReturnType<typeof buildRangeWall>, placement: string) => run.placed.filter((item) => item.placement === placement && cabinetWall(item, ROOM) === "top");
  const isBoard = (item: PlacedCabinet) => /^(WSV|S\d)/.test(item.masterCode);

  const rangeOf = (run: ReturnType<typeof buildRangeWall>) => span(topOf(run, "appliance").find((item) => /^RANGE/i.test(item.masterCode))!);

  // Tom, Dec 1 2026, 4:42 PM CT, "use wiggle room": the range slides into the base filler beside it (inside its 3 in
  // wiggle) so range + bridge + 3/4 in board sit between the base seams and the next upper starts on the seam.
  it("range at 69 (B15, 1 3/4 in base filler, range, B24): the range slides 1 3/4 in, W2430 sits on the B24 seam", () => {
    const run = buildRangeWall(69);
    const b24 = topOf(run, "base").find((item) => /^3?DB24$|^B24$/.test(item.masterCode))!;
    expect(b24, "a 24 in base after the range").toBeTruthy();
    const base = span(b24);
    const walls = topOf(run, "wall");
    const over = walls.filter((item) => !isFillerItem(item) && !isBoard(item)).map(span).filter((entry) => entry.end > base.start + 0.25 && entry.start < base.end - 0.25);
    expect(over, JSON.stringify(walls.map(span))).toEqual([{ code: "W2430", start: base.start, end: base.end }]);
    const bridge = span(walls.find((item) => item.masterCode === "W3012")!);
    const board = span(walls.find(isBoard)!);
    const range = rangeOf(run);
    // the bridge sits exactly on the range, the board right after it, and the range is flush against the B15
    expect(bridge.start).toBeCloseTo(range.start, 1);
    expect(bridge.end - bridge.start).toBeCloseTo(30, 1);
    expect(board.start).toBeCloseTo(bridge.end, 1);
    const b15 = span(topOf(run, "base").find((item) => item.masterCode === "B15")!);
    expect(range.start).toBeCloseTo(b15.end, 1);
    // the range moved 1 3/4 in toward the B15, inside its 3 in wiggle, and the report says so
    expect(range.start).toBeCloseTo(52.25, 1);
    expect(54 - range.start).toBeLessThanOrEqual(3 + 0.01);
    expect(run.notes.some((note) => /slid 1 3\/4.* toward the cabinet before it/.test(note)), run.notes.join(" | ")).toBe(true);
    expect(run.fifteenRepackMoves?.some((move) => move.kind === "stove" && Math.abs(move.deltaAlongIn + 1.75) < 0.01)).toBe(true);
    // the one base filler now sits between the range and the B24. Tom, Dec 7 2026, 10:24 PM ET (t1167u): "no space but can
    // add a filler with the wider cabinet", so the 1 in left between the board and the W2430 is closed by ONE wall filler
    // (it replaces the Dec 1 "no wall filler beside the board" expectation) and the W2430 still sits on the B24 seam.
    const baseFillers = topOf(run, "base").filter(isFillerItem).map(span).filter((entry) => entry.start > 50 && entry.end < 90);
    expect(baseFillers).toEqual([{ code: expect.any(String), start: range.end, end: base.start }]);
    expect(walls.filter((item) => isFillerItem(item)).map(span).filter((entry) => entry.start >= bridge.start - 0.1 && entry.end <= base.start + 0.1)).toHaveLength(1);
    expectNoBareWallBetween(walls, board.end, base.start, span);
  });

  it("range at 66 (filler already after the range): the base moved after the last match, W2430 still lands on the B24 seam", () => {
    const run = buildRangeWall(66);
    const base = span(topOf(run, "base").find((item) => /^3?DB24$|^B24$/.test(item.masterCode))!);
    const walls = topOf(run, "wall");
    const over = walls.filter((item) => !isFillerItem(item) && !isBoard(item)).map(span).filter((entry) => entry.end > base.start + 0.25 && entry.start < base.end - 0.25);
    expect(over, JSON.stringify(walls.map(span))).toEqual([{ code: "W2430", start: base.start, end: base.end }]);
    const bridge = span(walls.find((item) => item.masterCode === "W3012")!);
    expect(bridge.start).toBeCloseTo(rangeOf(run).start, 1);
    // Dec 7 2026 (t1167u): the leftover beside the board is closed with one wall filler, never left as bare wall.
    expect(walls.filter(isFillerItem).map(span).filter((entry) => entry.start > 60 && entry.end < base.end)).toHaveLength(1);
    expectNoBareWallBetween(walls, span(walls.find(isBoard)!).end, base.start, span);
  });

  it("the base layer stays whole and nothing overlaps (no base filler shoved under a neighbour), at 66 to 75", () => {
    for (const center of [66, 69, 72, 75]) {
      const run = buildRangeWall(center);
      for (const placement of ["base", "wall"]) {
        const items = topOf(run, placement).filter((item) => !isFillerItem(item) || placement === "base").map(span).sort((a, b) => a.start - b.start);
        for (let i = 1; i < items.length; i += 1) expect(items[i]!.start - items[i - 1]!.end, `${center} ${placement} ${items[i - 1]!.code}/${items[i]!.code}`).toBeGreaterThanOrEqual(-0.05);
      }
      // the range always sits flush against the base before it, bridge on the range, slide inside the 3 in wiggle
      const range = rangeOf(run);
      const before = topOf(run, "base").filter((item) => !isFillerItem(item)).map(span).filter((entry) => entry.end <= range.start + 0.05).sort((a, b) => b.end - a.end)[0]!;
      expect({ center, gap: Math.round((range.start - before.end) * 100) / 100 }).toEqual({ center, gap: 0 });
      expect(Math.abs(range.start - (center - 15))).toBeLessThanOrEqual(3 + 0.01);
    }
  });

  it("a locked range (cannot move the hookup) does not slide: the bridge and board shift 3/4 in instead and W2430 still sits on the seam", () => {
    const run = buildRangeWall(69, true);
    expect(rangeOf(run).start).toBeCloseTo(54, 1);
    const base = span(topOf(run, "base").find((item) => /^3?DB24$|^B24$/.test(item.masterCode))!);
    const walls = topOf(run, "wall");
    const over = walls.filter((item) => !isFillerItem(item) && !isBoard(item)).map(span).filter((entry) => entry.end > base.start + 0.25 && entry.start < base.end - 0.25);
    expect(over, JSON.stringify(walls.map(span))).toEqual([{ code: "W2430", start: base.start, end: base.end }]);
    expect(run.fifteenRepackMoves?.some((move) => move.kind === "stove" && Math.abs(move.deltaAlongIn) > 0.01 && move.reason === "wiggle")).toBeFalsy();
  });

  it("every upper beside the range chain matches its base: W2130 over a B21, W1830 over a B18", () => {
    for (const center of [72, 75]) {
      const run = buildRangeWall(center);
      const lastBase = topOf(run, "base").filter((item) => !isFillerItem(item) && !isSinkBaseCabinet(item) && /^3?D?B\d+$/.test(item.masterCode)).map((item) => span(item)).sort((a, b) => b.start - a.start)[0]!;
      const over = topOf(run, "wall").filter((item) => !isFillerItem(item) && !isBoard(item)).map(span).filter((entry) => entry.end > lastBase.start + 0.25 && entry.start < lastBase.end - 0.25);
      expect({ center, over }).toEqual({ center, over: [{ code: expect.stringMatching(/^W\d+30$/), start: lastBase.start, end: lastBase.end }] });
    }
  });

  it("keeps Tom's heights: 30 in program everywhere except the fridge cap and the bridge; nothing is a 39", () => {
    const run = buildRangeWall(69);
    const heights = run.placed.filter((item) => item.placement === "wall" && !isFillerItem(item) && !isBoard(item)).map((item) => `${item.masterCode}:${Number(item.height)}`);
    expect(heights.filter((entry) => !/:30(\.25)?$/.test(entry) && !/^(W361224|W3012):12$/.test(entry)), heights.join(" ")).toEqual([]);
    expect(run.placed.some((item) => /39/.test(item.masterCode))).toBe(false);
  });
});
