import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ElevationView } from "@/components/design/ElevationView";
import {
  STD,
  TOE_KICK_HEIGHT_IN,
  elevationBox,
  wallPlacementAt,
  type PlacedCabinet,
  type RoomData,
} from "@/lib/design";
import { toeKickHeightForElevation } from "@/lib/elevationToeKick";
import { elevationDimensionChrome, elevationDimensionPlan } from "@/lib/elevationDimensions";

const room: RoomData = { width: 156, depth: 120, ceilingHeight: 96 };

function place(
  uid: string,
  masterCode: string,
  placement: PlacedCabinet["placement"],
  along: number,
  width: number,
  height: number,
  extra: Partial<PlacedCabinet> = {},
): PlacedCabinet {
  const depth = placement === "wall" ? 12 : placement === "appliance" ? 25 : 24;
  const spot = wallPlacementAt(along, width, depth, "top", room);
  return {
    uid,
    cabinetId: placement === "appliance" ? 0 : 1,
    masterCode,
    description: masterCode,
    category: placement === "appliance" ? "Appliance" : placement === "wall" ? "Wall" : "Base",
    placement,
    width,
    depth,
    height,
    rotation: spot.rotation,
    x: spot.x,
    y: spot.y,
    wallId: spot.wallId,
    wallOffset: spot.wallOffset,
    numberOfDoors: 1,
    numberOfDrawers: 0,
    ...extra,
  };
}

function kitchen(): PlacedCabinet[] {
  return [
    place("b30", "B30", "base", 0, 30, 34.5),
    place("dw", "DW-24", "appliance", 30, 24, 34.5, { mountBottom: 0 }),
    place("b12", "B12", "base", 54, 12, 34.5),
    place("range", "RANGE-30", "appliance", 66, 30.125, 36, { mountBottom: 0 }),
    place("filler", "BF3", "base", 96.125, 1.5, 34.5, { description: "Base filler" }),
    place("fridge", "FRIDGE-36", "appliance", 97.625, 36, 70, { mountBottom: 0 }),
    place("w3630", "W3630", "wall", 0, 36, 30),
    place("w1842", "W1842", "wall", 120, 18, 42),
    place("mw", "MW-30", "appliance", 66, 30, 16, { mountBottom: 56 }),
  ];
}

function lengths(plan: ReturnType<typeof elevationDimensionPlan>, role: string): number[] {
  return plan.vertical.filter((dim) => dim.role === role).map((dim) => dim.length).sort((a, b) => a - b);
}

describe("elevation dimension plan", () => {
  const cabinets = kitchen();
  const plan = elevationDimensionPlan(room, cabinets, "back");

  it("chains each base, appliance, and filler width, plus the gaps, to the wall length", () => {
    const pieces = plan.baseChain.filter((segment) => segment.kind === "piece");
    expect(pieces.map((segment) => segment.masterCode)).toEqual(["B30", "DW-24", "B12", "RANGE-30", "BF3", "FRIDGE-36"]);
    expect(pieces.map((segment) => segment.length)).toEqual([30, 24, 12, 30.125, 1.5, 36]);
    expect(plan.baseChain.reduce((total, segment) => total + segment.length, 0)).toBeCloseTo(plan.wallLength, 5);
    expect(plan.wallLength).toBe(room.width);
    expect(plan.baseChain.some((segment) => segment.kind === "gap" && segment.length > 0)).toBe(true);
  });

  it("adds an upper string only when upper widths differ from the bases", () => {
    expect(plan.upperChain).not.toBeNull();
    const upperPieces = plan.upperChain!.filter((segment) => segment.kind === "piece");
    expect(upperPieces.map((segment) => [segment.masterCode, segment.length])).toEqual([
      ["W3630", 36],
      ["MW-30", 30],
      ["W1842", 18],
    ]);
    expect(plan.upperChain!.reduce((total, segment) => total + segment.length, 0)).toBeCloseTo(plan.wallLength, 5);

    const alignedRoom: RoomData = { width: 96, depth: 96, ceilingHeight: 96 };
    const base = place("only-base", "B36", "base", 0, 36, 34.5);
    const upper = place("only-upper", "W3630", "wall", 0, 36, 30);
    // Re-seat on the aligned room so the run length is that room's wall.
    const spotBase = wallPlacementAt(0, 36, 24, "top", alignedRoom);
    const spotUpper = wallPlacementAt(0, 36, 12, "top", alignedRoom);
    const aligned = elevationDimensionPlan(alignedRoom, [
      { ...base, ...spotBase, wallId: spotBase.wallId, wallOffset: spotBase.wallOffset },
      { ...upper, ...spotUpper, wallId: spotUpper.wallId, wallOffset: spotUpper.wallOffset },
    ], "top");
    expect(aligned.upperChain).toBeNull();
  });

  it("reads toe, base, counter, gap, differing upper heights, upper top, and ceiling from the model", () => {
    const base = cabinets.find((cabinet) => cabinet.uid === "b30")!;
    const baseBox = elevationBox(base, room, cabinets);
    const toe = toeKickHeightForElevation(base.placement, baseBox.bottom, TOE_KICK_HEIGHT_IN);
    expect(lengths(plan, "toe-kick")).toEqual([toe]);
    expect(lengths(plan, "base-cabinet")).toEqual([baseBox.height]);
    expect(lengths(plan, "countertop")).toEqual([baseBox.bottom + baseBox.height + STD.COUNTERTOP_THICKNESS]);

    const shortUpper = elevationBox(cabinets.find((cabinet) => cabinet.uid === "w3630")!, room, cabinets);
    const tallUpper = elevationBox(cabinets.find((cabinet) => cabinet.uid === "w1842")!, room, cabinets);
    expect(lengths(plan, "upper-cabinet")).toEqual([shortUpper.height, tallUpper.height].sort((a, b) => a - b));
    expect(shortUpper.height).not.toBe(tallUpper.height);

    const counter = lengths(plan, "countertop")[0]!;
    expect(lengths(plan, "counter-to-upper")).toEqual([shortUpper.bottom - counter]);
    expect(lengths(plan, "top-of-uppers")).toContain(shortUpper.bottom + shortUpper.height);
    expect(lengths(plan, "ceiling")).toEqual([plan.ceilingHeight]);
    expect(plan.ceilingHeight).toBe(room.ceilingHeight);

    const upperDims = plan.vertical.filter((dim) => dim.role === "upper-cabinet");
    expect(new Set(upperDims.map((dim) => dim.lane)).size).toBe(upperDims.length);
  });

  it("puts the upper string in the ceiling gap, or above the wall when an upper reaches the ceiling", () => {
    // The 42" upper finishes at the 96" ceiling, so the width string cannot sit under it.
    expect(plan.maxUpperTop).toBe(plan.ceilingHeight);
    expect(elevationDimensionChrome(plan, 4, true).upperInside).toBe(false);
    expect(elevationDimensionChrome(plan, 4, true).top).toBeGreaterThan(0);

    const belowCeiling = elevationDimensionPlan(room, [
      place("base-only", "B30", "base", 0, 30, 34.5),
      place("upper-only", "W3630", "wall", 12, 24, 30),
    ], "back");
    const gapIn = belowCeiling.ceilingHeight - belowCeiling.maxUpperTop!;
    expect(gapIn).toBeGreaterThan(8);
    expect(elevationDimensionChrome(belowCeiling, 4, true).upperInside).toBe(gapIn * 4 >= 24);
    expect(elevationDimensionChrome(belowCeiling, 4, true).top).toBe(0);
    expect(elevationDimensionChrome(belowCeiling, 1.5, true).upperInside).toBe(false);
    expect(elevationDimensionChrome(plan, 4, false)).toEqual({ side: 0, top: 0, upperInside: false });
  });
});

describe("elevation dimension overlay", () => {
  it("draws the strings by default and offers a compact toggle on the wall toolbar", () => {
    const markup = renderToStaticMarkup(createElement(LanguageProvider, null, createElement(ElevationView, {
      room,
      cabinets: kitchen(),
      selectedUid: null,
      onSelect: () => undefined,
      wall: "back",
      onSelectWall: () => undefined,
    })));

    expect(markup).toContain('data-testid="elevation-dimensions"');
    expect(markup).toContain('data-testid="elevation-dim-overall"');
    expect(markup).toContain('data-length="156"');
    expect(markup).toContain('data-testid="elevation-dim-base"');
    expect(markup).toContain('data-testid="elevation-dim-upper"');
    expect(markup).toContain('data-length="30.125"');
    expect(markup).toContain('data-length="1.5"');
    expect(markup).toContain("1½");
    expect(markup).toContain("34½");
    expect(markup).toContain('data-testid="elevation-dimensions-toggle"');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain(">Dims<");
  });
});
