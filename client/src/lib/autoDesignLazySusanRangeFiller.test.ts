/**
 * Tom, Dec 18 2026, answering the lazy Susan corner question: "the filler could go down to 3/4 inch if needed".
 * When a lazy Susan corner sits right next to the range, its filler between the lazy Susan and the range may narrow
 * to as little as 3/4 in (never below). The range slides toward the corner, the freed width goes to the far end of
 * the other flank, and the uppers follow the bases.
 */
import { describe, expect, it } from "vitest";
import l9 from "./__fixtures__/live390009.json";
import uscd from "./__fixtures__/uscdFramelessLiveCatalog.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { fillersOnExposedEnds } from "./autoDesignExposedFillerEnds";
import { blankRunGaps, fillersTouchingRangeAssembly, LAZY_SUSAN_RANGE_FILLER_MIN_IN } from "./autoDesignRangeRunGuard";
import { lazySusanCornerClass } from "./autoDesignLazySusanCornerUppers";
import { appliancesForRoom, applianceAsDesignCabinet, cabinetWall, isFillerItem, normalizeInstalledFillersToAdjacentCabinets, wallRunOffset, wallRunSpan, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening } from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };

function build(packIn: Pack, styleId: number, stove: number, openings: WallOpening[]) {
  const pack = structuredClone(packIn);
  const room = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
  let uid = 0;
  const run = runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: 72 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 2", centerOffsetIn: stove },
      refrigerator: { wallLabel: "Wall 3", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      dishwasherSide: "none", skipDishwasher: true, tallCabinets: null, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none", peninsulaSide: null },
    } as never,
    room, openings: openings as never,
    baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: pack.tall ?? [], panelCatalog: pack.accessory,
    styleId, makeUid: () => "u-" + ++uid,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return { run, room, committed: normalizeInstalledFillersToAdjacentCabinets(run.placed, room) };
}

const span = (item: PlacedCabinet, room: RoomData) => {
  const start = wallRunOffset(item, "right", room);
  return { start, end: start + wallRunSpan(item, "right", room) };
};

/** Base fillers on the range wall that sit between a lazy Susan corner and the range. */
function lazySusanRangeFillers(placed: readonly PlacedCabinet[], room: RoomData) {
  const bases = placed.filter((item) => cabinetWall(item, room) === "right" && (item.placement === "base" || item.placement === "appliance"));
  const range = bases.find((item) => /^RANGE/i.test(item.masterCode ?? ""));
  if (!range) return [];
  const rs = span(range, room);
  return bases.filter((item) => isFillerItem(item)).map((item) => ({ item, ...span(item, room) })).filter((f) => {
    const touchesRange = Math.abs(f.end - rs.start) <= 0.1 || Math.abs(f.start - rs.end) <= 0.1;
    const touchesSusan = bases.some((s) => lazySusanCornerClass(s) != null && (Math.abs(span(s, room).end - f.start) <= 0.1 || Math.abs(span(s, room).start - f.end) <= 0.1));
    return touchesRange && touchesSusan;
  });
}

describe("Auto Design: lazy Susan corner filler beside the range may narrow to 3/4 in (Tom, Dec 18 2026)", () => {
  it("the minimum is 3/4 in", () => {
    expect(LAZY_SUSAN_RANGE_FILLER_MIN_IN).toBe(0.75);
  });

  for (const [label, pack, styleId] of [
    ["l9", l9 as unknown as Pack, 390010],
    ["Palermo", (uscd as unknown as Record<string, Pack>)["540004"], 540004],
  ] as const) {
    it(label + ", range center 57: the 3 in lazy Susan filler narrows to 3/4 in, no blank upper gap beside the microwave", () => {
      const { run, room, committed } = build(pack, styleId, 57, []);
      const fillers = lazySusanRangeFillers(committed, room);
      expect(fillers.length).toBe(1);
      expect(fillers[0].end - fillers[0].start).toBeCloseTo(0.75, 2);
      expect(blankRunGaps(committed, room, run.openings, ["top", "right", "bottom", "left"])).toEqual([]);
      expect(fillersOnExposedEnds(committed, room, run.openings)).toEqual([]);
      expect(fillersTouchingRangeAssembly(committed, room).filter((item) => item.placement === "wall")).toEqual([]);
      // The lazy Susan clearance is not reported as a stray filler beside the range.
      expect(run.reviewFindings.filter((finding) => finding.ruleId === "range-filler-ban")).toEqual([]);
    });
  }

  it("Palermo, range center 60: the 6 in board between the lazy Susan and the range narrows to 3 in, nothing exposed", () => {
    const { run, room, committed } = build((uscd as unknown as Record<string, Pack>)["540004"], 540004, 60, []);
    const fillers = lazySusanRangeFillers(committed, room);
    expect(fillers.length).toBe(1);
    const width = fillers[0].end - fillers[0].start;
    expect(width).toBeLessThan(6 - 0.01);
    expect(width).toBeGreaterThanOrEqual(0.75 - 0.01);
    expect(fillersOnExposedEnds(committed, room, run.openings)).toEqual([]);
    expect(blankRunGaps(committed, room, run.openings, ["top", "right", "bottom", "left"])).toEqual([]);
  });

  it("no lazy Susan filler beside a range is ever narrower than 3/4 in", () => {
    for (const stove of [48, 54, 57, 60, 66]) {
      const { room, committed } = build((uscd as unknown as Record<string, Pack>)["540001"], 540001, stove, []);
      for (const filler of lazySusanRangeFillers(committed, room)) expect(filler.end - filler.start).toBeGreaterThanOrEqual(0.75 - 0.01);
    }
  });
});
