/**
 * Regression for Tom's Dec 16 2026 screenshots (voice, 5:27-5:44 PM CT):
 *  - Right wall: fillers beside the RANGE-30 (base row) and beside the over-range microwave bridge
 *    (upper row). Rule: never a filler next to the range or the microwave.
 *  - Front wall (144"): a 2 3/4" (1.75" in the harness) base filler under an EMPTY upper spot.
 *    Rule: never a blank open spot in a run.
 */
import { describe, expect, it } from "vitest";
import l9 from "./__fixtures__/live390009.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps, type AutoDesignLayoutSuccess } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { blankRunGaps, fillersTouchingRangeAssembly } from "./autoDesignRangeRunGuard";
import { appliancesForRoom, applianceAsDesignCabinet, normalizeInstalledFillersToAdjacentCabinets, type DesignCabinet, type RoomData } from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };

function build(opts: { stove: number; fridgeWall: string; h?: number; prefs?: string[] }): { run: AutoDesignLayoutSuccess; room: RoomData } {
  const pack = l9 as unknown as Pack;
  const room = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
  let uid = 0;
  const run = runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: opts.h ?? 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: 100 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 2", centerOffsetIn: opts.stove },
      refrigerator: { wallLabel: opts.fridgeWall, centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      dishwasherSide: "none", skipDishwasher: true, tallCabinets: null, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: opts.prefs ?? [], islandOrPeninsula: "none", peninsulaSide: null },
    } as never,
    room, openings: [] as never,
    baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: pack.tall ?? [], panelCatalog: pack.accessory,
    styleId: 390010, makeUid: () => "u-" + ++uid,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return { run, room };
}

describe("Auto Design: no filler beside the range or microwave, no blank spot (Tom, Dec 16 2026)", () => {
  for (const stove of [54, 55, 56, 57, 58, 59, 60]) {
    it("right wall, range center " + stove + ": nothing cut beside the range or the bridge", () => {
      const { run, room } = build({ stove, fridgeWall: "Wall 1" });
      const beside = fillersTouchingRangeAssembly(run.placed, room);
      expect(beside.map((item) => item.masterCode + " " + item.width)).toEqual([]);
      const committed = normalizeInstalledFillersToAdjacentCabinets(run.placed, room);
      expect(fillersTouchingRangeAssembly(committed, room)).toEqual([]);
      const gaps = blankRunGaps(committed, room, run.openings, ["right"]);
      expect(gaps.map((gap) => gap.layer + " " + (gap.end - gap.start).toFixed(3))).toEqual([]);
    });
  }

  it("front wall with the refrigerator on Wall 3: the upper band over the base filler is not left blank", () => {
    const { run, room } = build({ stove: 54, fridgeWall: "Wall 3" });
    const committed = normalizeInstalledFillersToAdjacentCabinets(run.placed, room);
    const gaps = blankRunGaps(committed, room, run.openings, ["top", "right", "bottom", "left"]);
    expect(gaps.map((gap) => gap.wall + " " + gap.layer + " " + gap.left.masterCode + "|" + gap.right.masterCode + " " + (gap.end - gap.start).toFixed(3))).toEqual([]);
  });

  it("36 in uppers: same rules hold", () => {
    for (const stove of [54, 57, 60]) {
      const { run, room } = build({ stove, fridgeWall: "Wall 1", h: 36 });
      const committed = normalizeInstalledFillersToAdjacentCabinets(run.placed, room);
      expect(fillersTouchingRangeAssembly(committed, room)).toEqual([]);
    }
  });
});
