/**
 * Hard rule (Tom, Dec 21 2026): never place a bridge or any wall cabinet above
 * a decorative range hood. OTR microwaves still keep their bridge.
 */
import { describe, expect, it } from "vitest";
import catalogFixture from "./__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import {
  DEFAULT_ROOM,
  appendCollisionFreePlacements,
  cabinetPlacementCollisionDetail,
  wallPlacementAt,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import {
  existingOverRangeBridge,
  existingOverRangeHood,
  fillOverRangeAnswer,
  placeMandatoryOverRangeBridges,
  rangesInPlan,
} from "./overRangeFill";
import { buildPreSavePlanReview } from "./preSavePlanReview";
import {
  RANGE_HOOD_CLEAR_SPAN_MESSAGE,
  cabinetsAboveRangeHoods,
  rangeHoodClearSpanBlockReason,
  reviewRangeHoodClearSpan,
} from "./rangeHoodClearSpan";

type StylePack = { name: string; base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[] };
const catalog = catalogFixture as unknown as Record<string, StylePack>;

const palette = [
  { id: 0, masterCode: "RANGE-30", description: "RANGE-30", category: "Appliance", subCategory: "Appliance", width: "30", depth: "25", height: "36", placement: "appliance" },
  { id: 4, masterCode: "HOOD-30", description: "HOOD-30", category: "Appliance", subCategory: "Appliance", width: "30", depth: "18", height: "18", placement: "appliance" },
  { id: 5, masterCode: "MW-30", description: 'Over-Range Microwave 30"', category: "Appliance", subCategory: "Appliance", width: "30", depth: "15", height: "16", placement: "appliance" },
] as DesignCabinet[];

function roomOf(): RoomData {
  return { ...DEFAULT_ROOM, width: 168, depth: 132, ceilingHeight: 96 };
}

function inputs(answer: AutoDesignInputs["overRangeAnswer"]): AutoDesignInputs {
  return {
    layoutType: "single-wall",
    originCorner: "left",
    runDirection: "right",
    wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 1", centerOffsetIn: 30 },
    sinkBaseWidthIn: 36,
    sinkBaseKind: "regular",
    stove: { wallLabel: "Wall 1", centerOffsetIn: 108 },
    skipDishwasher: true,
    dishwasher: null,
    refrigerator: null,
    overRangeAnswer: answer,
  } as AutoDesignInputs;
}

function build(answer: AutoDesignInputs["overRangeAnswer"]) {
  const pack = catalog["330014"]!;
  let uid = 0;
  return runAutoDesignLayout({
    input: inputs(answer),
    room: roomOf(),
    openings: [],
    baseCatalog: pack.base,
    wallCatalog: pack.wall,
    fillers: pack.accessory,
    appliancePalette: palette,
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, []),
    refrigeratorEndPanels: [],
    styleId: 330014,
    makeUid: () => `hood-rule-${++uid}`,
  } as never);
}

function wallCabinetsAboveHood(placed: readonly PlacedCabinet[], room: RoomData) {
  return cabinetsAboveRangeHoods(placed, room).map((hit) => hit.cabinet);
}

describe("Auto Design never puts a cabinet above a range hood", () => {
  it("places a hood with zero bridge or wall cabinets in its span", () => {
    const room = roomOf();
    const result = build("hood");
    expect(result.ok, result.ok ? "" : result.message).toBe(true);
    if (!result.ok) return;
    const range = rangesInPlan(result.placed)[0]!;
    const hood = existingOverRangeHood(result.placed, range);
    expect(hood, "hood answer must place a range hood").not.toBeNull();
    expect(existingOverRangeBridge(result.placed, range, room)).toBeNull();
    expect(wallCabinetsAboveHood(result.placed, room)).toEqual([]);
    expect(result.placed.some((item) => item.overRangeMicrowaveBridge === true)).toBe(false);
  });

  it("still places a bridge above an over-the-range microwave", () => {
    const room = roomOf();
    const result = build("microwave-bridge");
    expect(result.ok, result.ok ? "" : result.message).toBe(true);
    if (!result.ok) return;
    const range = rangesInPlan(result.placed)[0]!;
    expect(result.placed.some((item) => /^MW-/.test(item.masterCode))).toBe(true);
    expect(existingOverRangeHood(result.placed, range)).toBeNull();
    const bridge = existingOverRangeBridge(result.placed, range, room);
    expect(bridge, "OTR microwave still gets its bridge").not.toBeNull();
    expect(bridge!.overRangeMicrowaveBridge).toBe(true);
  });
});

describe("manual placement blocks a cabinet above a range hood", () => {
  const room = DEFAULT_ROOM;
  const rangeSpot = wallPlacementAt(60, 30, 26, "bottom", room);
  const range = {
    uid: "range-1", cabinetId: 0, masterCode: "RANGE-30", description: "30 inch range",
    placement: "appliance", ...rangeSpot, width: 30, depth: 26, height: 36,
  } as PlacedCabinet;
  const hoodSpot = wallPlacementAt(60, 30, 18, "bottom", room);
  const hood = {
    uid: "hood-1", cabinetId: 4, masterCode: "HOOD-30", description: "30 inch range hood",
    placement: "appliance", ...hoodSpot, width: 30, depth: 18, height: 18, mountBottom: 54,
  } as PlacedCabinet;
  const bridgeSpot = wallPlacementAt(60, 30, 12, "bottom", room);
  const bridge = {
    uid: "bridge-1", cabinetId: 9, masterCode: "W3012", description: "Bridge",
    placement: "wall", ...bridgeSpot, width: 30, depth: 12, height: 12, mountBottom: 72,
    overRangeMicrowaveBridge: true,
  } as PlacedCabinet;
  const besideSpot = wallPlacementAt(90, 30, 12, "bottom", room);
  const beside = {
    uid: "wall-beside", cabinetId: 10, masterCode: "W3030", description: "Wall",
    placement: "wall", ...besideSpot, width: 30, depth: 12, height: 30, mountBottom: 54,
  } as PlacedCabinet;

  it("refuses a bridge or wall cabinet in the hood span with a plain-language message", () => {
    expect(rangeHoodClearSpanBlockReason(bridge, [range, hood], room)).toBe(RANGE_HOOD_CLEAR_SPAN_MESSAGE);
    expect(cabinetPlacementCollisionDetail(bridge, [range, hood], room)).not.toBeNull();
    const accepted = appendCollisionFreePlacements([range, hood], [bridge], room);
    expect(accepted.rejected.map((item) => item.uid)).toContain("bridge-1");
  });

  it("still allows a wall cabinet beside the hood", () => {
    expect(rangeHoodClearSpanBlockReason(beside, [range, hood], room)).toBeNull();
    const accepted = appendCollisionFreePlacements([range, hood], [beside], room);
    expect(accepted.rejected).toHaveLength(0);
  });

  it("still allows a bridge above an over-the-range microwave", () => {
    const microwave = {
      uid: "mw-1", cabinetId: 5, masterCode: "MW-30", description: "Over-range microwave",
      placement: "appliance", ...hoodSpot, width: 30, depth: 15, height: 16, mountBottom: 56,
    } as PlacedCabinet;
    expect(rangeHoodClearSpanBlockReason(bridge, [range, microwave], room)).toBeNull();
    expect(cabinetPlacementCollisionDetail(bridge, [range, microwave], room)).toBeNull();
  });
});

describe("layout validation catches a cabinet above a range hood", () => {
  it("flags a bridge sitting on the hood and the fill pass removes it", () => {
    const room = DEFAULT_ROOM;
    const rangeSpot = wallPlacementAt(60, 30, 26, "bottom", room);
    const range = {
      uid: "range-1", cabinetId: 0, masterCode: "RANGE-30", description: "30 inch range",
      placement: "appliance", ...rangeSpot, width: 30, depth: 26, height: 36,
    } as PlacedCabinet;
    const hood = {
      uid: "hood-1", cabinetId: 4, masterCode: "HOOD-30", description: "30 inch range hood",
      placement: "appliance", ...wallPlacementAt(60, 30, 18, "bottom", room),
      width: 30, depth: 18, height: 18, mountBottom: 54,
    } as PlacedCabinet;
    const bridge = {
      uid: "bridge-1", cabinetId: 9, masterCode: "W3012", description: "Bridge",
      placement: "wall", ...wallPlacementAt(60, 30, 12, "bottom", room),
      width: 30, depth: 12, height: 12, mountBottom: 72, overRangeMicrowaveBridge: true,
    } as PlacedCabinet;

    const findings = reviewRangeHoodClearSpan({ placed: [range, hood, bridge], room });
    expect(findings).toHaveLength(1);
    expect(findings[0]!.code).toBe("cabinet-above-range-hood");
    expect(findings[0]!.detail).toContain("range hood");

    const review = buildPreSavePlanReview({
      room,
      placed: [range, hood, bridge],
      openings: [],
      island: null,
      catalogFillers: [],
      conflictUids: new Set(),
    });
    expect(review.findings.some((finding) => finding.id.startsWith("range-hood-clear:"))).toBe(true);

    let uid = 0;
    const filled = fillOverRangeAnswer({
      placed: [range, hood, bridge],
      room,
      answer: "hood",
      appliancePalette: palette,
      wallCatalog: catalog["330014"]!.wall,
      wallCabinetHeightIn: 30,
      styleId: 330014,
      makeUid: () => `clear-${++uid}`,
    });
    expect(filled.placed.some((item) => item.uid === "bridge-1")).toBe(false);
    expect(filled.placed.some((item) => item.uid === "hood-1")).toBe(true);
    expect(cabinetsAboveRangeHoods(filled.placed, room)).toEqual([]);
  });

  it("does not seat a mandatory bridge when the answer is hood", () => {
    const room = DEFAULT_ROOM;
    const range = {
      uid: "range-1", cabinetId: 0, masterCode: "RANGE-30", description: "30 inch range",
      placement: "appliance", ...wallPlacementAt(60, 30, 26, "bottom", room),
      width: 30, depth: 26, height: 36,
    } as PlacedCabinet;
    let uid = 0;
    const seated = placeMandatoryOverRangeBridges({
      placed: [range],
      room,
      wallCatalog: catalog["330014"]!.wall,
      wallCabinetHeightIn: 30,
      styleId: 330014,
      makeUid: () => `skip-${++uid}`,
      answer: "hood",
    });
    expect(seated.placed.some((item) => item.overRangeMicrowaveBridge === true)).toBe(false);
  });
});
