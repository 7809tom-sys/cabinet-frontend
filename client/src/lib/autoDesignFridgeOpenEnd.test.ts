// Tom, Dec 24 2026: "Why would you put a refrigerator in the dead center? That'd
// either go on the right or left end at the beginning of the run." On a U-shape in
// New Construction the starting centers put the refrigerator mid-run on the right
// wall, between two inside corners, to keep every wall busy. It belongs at an open
// end of the top or bottom run.
import { describe, expect, it } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake, type PreferenceId } from "./autoDesignFifteenRules";
import type { AutoDesignInputs, AutoDesignOriginCorner, AutoDesignRunDirection } from "./autoDesignAutoBuild";
import { autoDesignDefaultCenters } from "./autoDesignDefaultCenters";
import { DEFAULT_ROOM, cabinetWall, isRefrigerator, wallRunOffset, wallRunSpan, type DesignCabinet, type PlacedCabinet, type RoomData } from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const CATALOG = matrixCatalog as unknown as Record<string, Pack>;
const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;
const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70)];

type Datum = { originCorner: AutoDesignOriginCorner; runDirection: AutoDesignRunDirection };

function centersFor(room: RoomData, datum: Datum, fixedRefrigerator?: { wallLabel: "Wall 1" | "Wall 2" | "Wall 3"; centerOffsetIn: number }) {
  return autoDesignDefaultCenters({
    room, layoutType: "u-shape", ...datum, wallCount: 4,
    sinkBaseWidthIn: 36, dishwasherSide: "right", includeStove: true, includeRefrigerator: true, refrigeratorWidthIn: 36,
    ...(fixedRefrigerator ? { fixed: { refrigerator: fixedRefrigerator } } : {}),
  });
}

function dialogInputs(room: RoomData, datum: Datum, preferences: PreferenceId[], typedRefrigerator?: { wallLabel: "Wall 1" | "Wall 2" | "Wall 3"; centerOffsetIn: number }): AutoDesignInputs {
  // As the dialog does: a typed refrigerator is a fixed obstacle the other starting centers work around.
  const centers = centersFor(room, datum, typedRefrigerator);
  return {
    intake: {
      ...emptyAutoDesignIntake(),
      construction: "new",
      canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true },
      preferences,
    },
    layoutType: "u-shape", ...datum, wallCabinetHeightIn: 30,
    sink: centers.sink, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    stove: centers.stove, dishwasher: null, skipDishwasher: false, dishwasherSide: "right",
    refrigerator: typedRefrigerator ?? centers.refrigerator, refrigeratorWidthIn: 36, refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above",
    sinkWindowCenter: null, overRangeAnswer: "microwave-bridge",
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
  } as AutoDesignInputs;
}

function build(input: AutoDesignInputs, style: string, room: RoomData) {
  const pack = CATALOG[style]!;
  let uid = 0;
  return runAutoDesignLayout({
    input, room, openings: [], baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: PALETTE, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], panelCatalog: [...pack.accessory, ...(pack.surround?.endPanels ?? [])],
    styleId: Number(style), makeUid: () => `f-${++uid}`,
  } as never) as any;
}

function fridgeSpan(placed: PlacedCabinet[], room: RoomData) {
  const fridge = placed.filter((item) => item.placement === "appliance" && isRefrigerator(item));
  expect(fridge).toHaveLength(1);
  const wall = cabinetWall(fridge[0]!, room)!;
  const start = wallRunOffset(fridge[0]!, wall, room);
  return { wall, start, end: start + wallRunSpan(fridge[0]!, wall, room) };
}

const ROOMS = [[144, 144], [120, 144], [168, 144]] as const;
const DATUMS: Datum[] = [
  { originCorner: "left", runDirection: "right" },
  { originCorner: "left", runDirection: "left" },
  { originCorner: "right", runDirection: "right" },
  { originCorner: "right", runDirection: "left" },
];
const roomOf = (width: number, depth: number) => ({ ...DEFAULT_ROOM, width, depth }) as RoomData;

describe("U-shape New Construction: the refrigerator starts at an open end of a run (Tom, Dec 24 2026)", () => {
  for (const [width, depth] of ROOMS) {
    for (const datum of DATUMS) {
      it(`${width}x${depth} (${datum.originCorner}/${datum.runDirection}): starting centers put the refrigerator at an open end, not mid-run on the right wall`, () => {
        const room = roomOf(width, depth);
        const centers = centersFor(room, datum);
        expect(centers.fits).toBe(true);
        const fridge = centers.refrigerator!;
        // Wall 2 is the right wall of this U: inside corners at both ends, no open end.
        expect(fridge.wallLabel).not.toBe("Wall 2");
        expect(["Wall 1", "Wall 3"]).toContain(fridge.wallLabel);
        // The open end of the top and bottom runs is their left end (x = 0).
        const wallLength = width;
        const fromOpenEnd = Math.min(fridge.centerOffsetIn, wallLength - fridge.centerOffsetIn);
        expect(fromOpenEnd).toBeLessThanOrEqual(36 / 2 + 1.5 + 0.01);
      });
    }
  }

  for (const [width, depth] of ROOMS) {
    for (const style of ["510004", "330014", "540005"]) {
      for (const preferences of [[], ["budget-friendly"]] as PreferenceId[][]) {
        it(`${width}x${depth} ${style} ${preferences.length ? "budget" : "standard"}: the built refrigerator stands at the open end of a run`, () => {
          const room = roomOf(width, depth);
          const run = build(dialogInputs(room, DATUMS[0]!, preferences), style, room);
          if (!run.ok) throw new Error(run.message);
          const fridge = fridgeSpan(run.placed, room);
          expect(fridge.wall).not.toBe("right");
          expect(["top", "bottom"]).toContain(fridge.wall);
          // Flush (or within its panel room) to the open left end of that run.
          expect(fridge.start).toBeLessThanOrEqual(1.5);
          expect(fridge.end).toBeLessThanOrEqual(36 + 1.5);
        });
      }
    }
  }

  it("keeps a refrigerator the customer typed mid-run on the right wall exactly where it was typed", () => {
    const room = roomOf(144, 144);
    const typed = { wallLabel: "Wall 2" as const, centerOffsetIn: 64.5 };
    const centers = centersFor(room, DATUMS[0]!, typed);
    expect(centers.refrigerator).toEqual(typed);
    const run = build(dialogInputs(room, DATUMS[0]!, [], typed), "510004", room);
    if (!run.ok) throw new Error(run.message);
    const fridge = fridgeSpan(run.placed, room);
    expect(fridge.wall).toBe("right");
    expect(fridge.start).toBeGreaterThan(40);
    expect(fridge.end).toBeLessThan(90);
  });
});
