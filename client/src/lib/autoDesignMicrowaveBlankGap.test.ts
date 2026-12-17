/**
 * Tom, Dec 16 2026, 10:32 PM CT: "yes fix the microwave gap". His screenshot showed the microwave under a short
 * over-range upper with an open space between it and the upper beside it. Rules: no filler beside the range or the
 * microwave / over-range upper, and no blank spot in a run; the leftover goes to the corner or wall end instead.
 */
import { describe, expect, it } from "vitest";
import uscd from "./__fixtures__/uscdFramelessLiveCatalog.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { fillersOnExposedEnds } from "./autoDesignExposedFillerEnds";
import { blankRunGaps, fillersTouchingRangeAssembly } from "./autoDesignRangeRunGuard";
import { appliancesForRoom, applianceAsDesignCabinet, normalizeInstalledFillersToAdjacentCabinets, type DesignCabinet, type RoomData, type WallOpening } from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };

function build(styleKey: "540004" | "540001", stove: number, preferences: string[]) {
  const pack = structuredClone((uscd as unknown as Record<string, Pack>)[styleKey]);
  const room = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
  const openings = [
    { uid: "door", kind: "door", label: "Door", side: "left", offset: 40, width: 32, height: 80, sill: 0 },
    { uid: "win", kind: "window", label: "Window", side: "bottom", offset: 70, width: 36, height: 42, sill: 42 },
  ] as WallOpening[];
  let uid = 0;
  const run = runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: 72 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 2", centerOffsetIn: stove },
      refrigerator: { wallLabel: "Wall 3", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      dishwasherSide: "none", skipDishwasher: true, tallCabinets: null, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences, islandOrPeninsula: "none", peninsulaSide: null },
    } as never,
    room, openings: openings as never,
    baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: pack.tall ?? [], panelCatalog: pack.accessory,
    styleId: Number(styleKey), makeUid: () => "u-" + ++uid,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return { run, room, committed: normalizeInstalledFillersToAdjacentCabinets(run.placed, room) };
}

describe("Auto Design: no blank spot beside the microwave (Tom, Dec 16 2026, 10:32 PM CT)", () => {
  for (const [label, styleKey, stove, preferences] of [
    ["Palermo, lazy Susan corners, range center 57", "540004", 57, []],
    ["Torino, lazy Susan corners, range center 57", "540001", 57, []],
    ["Palermo, blind corners asked for, range center 60", "540004", 60, ["blind-corner"]],
  ] as const) {
    it(label + ": the upper beside the over-range cabinet closes against it, with no board beside the microwave", () => {
      const { run, room, committed } = build(styleKey, stove, [...preferences]);
      const gaps = blankRunGaps(committed, room, run.openings, ["top", "right", "bottom", "left"]);
      expect(gaps.map((gap) => gap.wall + " " + gap.layer + " " + (gap.end - gap.start).toFixed(2) + " " + gap.left.masterCode + "|" + gap.right.masterCode)).toEqual([]);
      expect(run.reviewFindings.filter((finding) => finding.ruleId === "no-blank-run-gap")).toEqual([]);
      expect(fillersTouchingRangeAssembly(committed, room).filter((item) => item.placement === "wall").map((item) => item.masterCode)).toEqual([]);
      expect(fillersOnExposedEnds(committed, room, run.openings)).toEqual([]);
    });
  }
});
