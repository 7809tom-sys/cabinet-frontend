/**
 * Tom, Dec 9 2026, 9:21 AM ET: "Budget mode should also get the matching upper filler." The pass was wired inside the
 * standard-only branch of runAutoDesignLayout. This pins the wiring: it runs in standard AND budget builds, with the
 * same order (catalog filler, FILL-x placeholder, widen only at a window or door, finding), which the unit tests in
 * autoDesignUpperFillerMatch.test.ts cover mode-agnostically.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import type { DesignCabinet, RoomData } from "./design";

const calls: Array<{ wallIds: readonly string[]; heightIn: number | null }> = [];
vi.mock("./autoDesignUpperFillerMatch", async (importOriginal) => {
  const real = await importOriginal<typeof import("./autoDesignUpperFillerMatch")>();
  return {
    ...real,
    matchUpperFillersToBaseFillers: (input: Parameters<typeof real.matchUpperFillersToBaseFillers>[0]) => {
      calls.push({ wallIds: input.wallIds, heightIn: input.heightIn });
      return real.matchUpperFillersToBaseFillers(input);
    },
  };
});

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const PACK = (matrixCatalog as unknown as Record<string, Pack>)["510004"]!;
const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;

async function build(budget: boolean) {
  const { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } = await import("./autoDesignLayout");
  const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
  let uid = 0;
  const input = {
    layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 2", centerOffsetIn: 66 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    dishwasher: { wallLabel: "Wall 2", centerOffsetIn: 96 }, dishwasherSide: "right", skipDishwasher: false,
    stove: { wallLabel: "Wall 1", centerOffsetIn: 60 }, overRangeAnswer: "microwave-bridge",
    refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
    refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above", sinkWindowCenter: null,
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: budget ? ["budget-friendly"] : [] },
  } as unknown as AutoDesignInputs;
  const result = runAutoDesignLayout({
    input, room, openings: [], baseCatalog: PACK.base, wallCatalog: PACK.wall, fillers: PACK.accessory,
    appliancePalette: [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70), appliance("MW-30", 30, 15, 16)],
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(PACK.wall, PACK.surround?.deepAbove ?? []),
    refrigeratorEndPanels: PACK.surround?.endPanels ?? [], panelCatalog: [...PACK.accessory, ...(PACK.surround?.endPanels ?? [])],
    styleId: 510004, makeUid: () => `bw-${++uid}`,
  });
  if (!result.ok) throw new Error(result.message);
  return result;
}

describe("matchUpperFillersToBaseFillers is wired into budget mode too (Tom, Dec 9 2026)", () => {
  beforeEach(() => { calls.length = 0; });
  it("standard build: the pass runs once", async () => {
    await build(false);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.heightIn).not.toBeNull();
  });
  it("budget build: the pass runs once too (it used to be skipped)", async () => {
    await build(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.heightIn).not.toBeNull();
  });
});
