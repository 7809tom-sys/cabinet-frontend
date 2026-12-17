/**
 * Tom, Dec 16 2026, 6:31 PM CT (voice): "you can never have fillers on an exposed side of a cabinet where
 * it's outside of the cabinet, facing nothing, or between a range and a microwave."
 *
 * Leftover goes only against a wall, into a corner, or butted to another piece (the 1/2 in filler between
 * the bridge cabinet and the refrigerator panel stays). An open run end (a doorway, a window, a peninsula
 * or island tip, a run that stops short of the wall) is never a seat; the run is re-tiled with stock sizes
 * or simply ends sooner there, and anything left is named on the review list.
 */
import { describe, expect, it } from "vitest";
import l9 from "./__fixtures__/live390009.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps, type AutoDesignLayoutSuccess } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { fillersOnExposedEnds } from "./autoDesignExposedFillerEnds";
import { fillersTouchingRangeAssembly } from "./autoDesignRangeRunGuard";
import { wallRunOffset, wallRunSpan, cabinetWall } from "./design";
import { appliancesForRoom, applianceAsDesignCabinet, normalizeInstalledFillersToAdjacentCabinets, wallPlacementAt, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening } from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const ROOM = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;

function piece(uid: string, code: string, along: number, width: number, filler = false): PlacedCabinet {
  return {
    uid, masterCode: code, description: filler ? "Filler" : "Base cabinet", category: filler ? "Filler" : "Base", subCategory: filler ? "Filler" : "Base",
    placement: "base", ...wallPlacementAt(along, width, 24, "top", ROOM), width, depth: 24, height: 34.5, styleId: 1,
  } as PlacedCabinet;
}

function build(opening: WallOpening | WallOpening[], stove: number, fridgeWall = "Wall 1"): { run: AutoDesignLayoutSuccess; room: RoomData } {
  const pack = l9 as unknown as Pack;
  const room = { ...ROOM } as RoomData;
  let uid = 0;
  const run = runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: fridgeWall === "Wall 1" ? 100 : 72 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 2", centerOffsetIn: stove },
      refrigerator: { wallLabel: fridgeWall, centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      dishwasherSide: "none", skipDishwasher: true, tallCabinets: null, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none", peninsulaSide: null },
    } as never,
    room, openings: (Array.isArray(opening) ? opening : [opening]) as never,
    baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: pack.tall ?? [], panelCatalog: pack.accessory,
    styleId: 390010, makeUid: () => "u-" + ++uid,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return { run, room };
}

const door = (offset: number) => ({ uid: "door", kind: "door", label: "Door", side: "right", offset, width: 30, height: 80, sill: 0 }) as WallOpening;
const window = (offset: number) => ({ uid: "win", kind: "window", label: "Window", side: "right", offset, width: 30, height: 48, sill: 36 }) as WallOpening;
const describeFillers = (list: { filler: PlacedCabinet; side: string }[]) => list.map((hit) => hit.filler.placement + " " + hit.filler.masterCode + " " + hit.side);

describe("fillersOnExposedEnds: what counts as facing nothing (Tom, Dec 16 2026)", () => {
  const b1 = piece("b1", "B36", 0, 36);
  const b2 = piece("b2", "B36", 36, 36);
  it("a filler at the end of a run that stops short of the wall is exposed", () => {
    const placed = [b1, b2, piece("f", "F342", 72, 2, true)];
    expect(describeFillers(fillersOnExposedEnds(placed, ROOM, []))).toEqual(["base F342 end"]);
  });
  it("a filler tight against the room wall, or between two cabinets, is not", () => {
    expect(fillersOnExposedEnds([b1, b2, piece("f", "F342", 72, 2, true), piece("b3", "B36", 74, 36)], ROOM, [])).toEqual([]);
    const atWall = [piece("b3", "B36", 106, 36), piece("f", "F342", 142, 2, true)];
    expect(fillersOnExposedEnds(atWall, ROOM, [])).toEqual([]);
  });
  it("a filler facing a doorway is exposed, even with a cabinet across the doorway", () => {
    const opening = { uid: "d", kind: "door", label: "Door", side: "top", offset: 74, width: 3, height: 80, sill: 0 } as WallOpening;
    const placed = [b1, b2, piece("f", "F342", 72, 2, true), piece("b3", "B36", 77, 36)];
    expect(describeFillers(fillersOnExposedEnds(placed, ROOM, [opening]))).toEqual(["base F342 end"]);
  });
});

describe("Auto Design: no filler on an exposed end of a run (Tom, Dec 16 2026, 6:31 PM CT)", () => {
  // Before this change the range guard sent leftover to "the far end", which here is a doorway or a window.
  for (const [label, opening, stove] of [
    ["a run ending open at a door next to the range (door at 80, range center 48)", door(80), 48],
    ["a run ending open at a door next to the range (door at 76, range center 54)", door(76), 54],
    ["a run ending open at a door next to the range (door at 80, range center 57)", door(80), 57],
  ] as const) {
    it(label + ": no filler beside the range and none facing the door", () => {
      const { run, room } = build(opening, stove);
      const committed = normalizeInstalledFillersToAdjacentCabinets(run.placed, room);
      expect(fillersTouchingRangeAssembly(committed, room).map((item) => item.masterCode + " " + item.width)).toEqual([]);
      expect(describeFillers(fillersOnExposedEnds(committed, room, run.openings))).toEqual([]);
    });
  }

  for (const [label, opening, stove] of [
    ["a run ending open at a window with leftover (window at 88, range center 54)", window(88), 54],
    ["a run ending open at a window with leftover (window at 78, range center 57)", window(78), 57],
    ["a run ending open at a door with leftover (door at 98, range center 66)", door(98), 66],
  ] as const) {
    it(label + ": the leftover never sits on the open end", () => {
      const { run, room } = build(opening, stove);
      const committed = normalizeInstalledFillersToAdjacentCabinets(run.placed, room);
      expect(describeFillers(fillersOnExposedEnds(committed, room, run.openings))).toEqual([]);
      expect(fillersTouchingRangeAssembly(committed, room)).toEqual([]);
      expect(run.reviewFindings.filter((finding) => finding.ruleId === "no-filler-exposed-end")).toEqual([]);
    });
  }

  it("a case no stock size can close is named on the review list, not hidden", () => {
    // The range already reaches the door casing (door at 74, range center 57): nothing can move it.
    const { run } = build(door(74), 57);
    const named = run.reviewFindings.filter((finding) => finding.ruleId === "range-filler-ban" || finding.ruleId === "no-filler-exposed-end");
    expect(named.length).toBeGreaterThan(0);
  });
});

describe("Auto Design: the run ends open at a window when the leftover has no legal seat (Tom, Dec 16 2026, 9:02 PM CT)", () => {
  // Tom: "Leave the 2.75 in open at the window." Refrigerator on Wall 3, window on Wall 3 at 70 in. Updated for Tom's fridge rule of
  // Dec 16 2026 (9:23-9:29 PM CT): a 1/2 in board on BOTH sides of the bridge (a 37 in opening, the refrigerator 1/2 in off the wall),
  // and a 1/2 in filler on the OUTSIDE of the refrigerator panel: F342 | W361224 | F342 | REPV | F342 | W2730. The 1/2 in clearance
  // between the panel and the refrigerator stays open on the base row. What no stock size fills is still left open at the window.
  const openings = [
    { uid: "door", kind: "door", label: "Door", side: "left", offset: 40, width: 32, height: 80, sill: 0 },
    { uid: "win", kind: "window", label: "Window", side: "bottom", offset: 70, width: 36, height: 42, sill: 42 },
  ] as WallOpening[];
  it("fridge-wall window U-shape: F342 | W361224 | F342 | REPV | F342 | W2730 | open gap at the window, no warning", () => {
    const { run, room } = build(openings, 48, "Wall 3");
    const committed = normalizeInstalledFillersToAdjacentCabinets(run.placed, room);
    const uppers = committed.filter((item) => cabinetWall(item, room) === "bottom" && (item.placement === "wall" || item.placement === "tall"))
      .map((item) => ({ code: item.masterCode, start: wallRunOffset(item, "bottom", room), end: wallRunOffset(item, "bottom", room) + wallRunSpan(item, "bottom", room) }))
      .sort((a, b) => a.start - b.start);
    const fridgeSide = uppers.filter((item) => item.end <= 70);
    expect(fridgeSide.map((item) => item.code)).toEqual(["F342", "W361224", "F342", "REPV2496", "F342", "W2730"]);
    for (const index of [0, 2, 4]) expect(fridgeSide[index].end - fridgeSide[index].start).toBeCloseTo(0.5, 2); // the fridge-rule 1/2 in boards stay (wall side, panel side, outside of the panel)
    expect(fridgeSide[1].start).toBeCloseTo(0.5, 2); // the bridge (and the refrigerator) stand 1/2 in off the wall
    expect(fridgeSide[5].end).toBeCloseTo(65.25, 2); // the run ends 1 in short of where it did (the 1/2 in wall board and the 1/2 in panel board), still open at the window
    expect(uppers.some((item) => item.start < 70 - 0.05 && item.end > 65.25 + 0.05)).toBe(false); // nothing in the gap
    expect(describeFillers(fillersOnExposedEnds(committed, room, run.openings))).toEqual([]);
    expect(run.reviewFindings.filter((finding) => finding.ruleId === "no-filler-exposed-end" || finding.ruleId === "no-blank-run-gap")).toEqual([]);
  });
});
