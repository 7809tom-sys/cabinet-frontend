import { describe, expect, it } from "vitest";
import { verifiedPelicanSinkProfile } from "./pelicanFixtureProfiles";
import {
  SINK_BOTTOM_GRID_INSET_IN,
  bottomGridBowlIndex,
  bottomGridLayoutsForProfile,
  bottomGridsForPlacedSink,
  fitBottomGridToOpening,
  selectedBottomGridLabels,
  sinkBottomGridSelected,
} from "./sinkBottomGridGeometry";

describe("sink bottom grid geometry", () => {
  it("insets a verified single bowl by 3/4 in on every wall", () => {
    expect(SINK_BOTTOM_GRID_INSET_IN).toBeGreaterThanOrEqual(0.5);
    expect(SINK_BOTTOM_GRID_INSET_IN).toBeLessThanOrEqual(1);
    const profile = verifiedPelicanSinkProfile("PL-HA118 R15 16g");
    expect(profile).toMatchObject({ bowlWidthIn: 27, bowlDepthIn: 16, bowlHeightIn: 10 });
    const [grid] = bottomGridLayoutsForProfile(profile, true);
    expect(grid).toMatchObject({
      bowlIndex: 0,
      widthIn: 27 - SINK_BOTTOM_GRID_INSET_IN * 2,
      depthIn: 16 - SINK_BOTTOM_GRID_INSET_IN * 2,
      insetIn: SINK_BOTTOM_GRID_INSET_IN,
    });
    expect(grid!.rodCount).toBeGreaterThanOrEqual(3);
  });

  it("draws nothing without a verified profile or a selected matching grid", () => {
    expect(bottomGridLayoutsForProfile(null, true)).toEqual([]);
    expect(bottomGridLayoutsForProfile(verifiedPelicanSinkProfile("PL-HA118 R15 16g"), false)).toEqual([]);
    expect(bottomGridsForPlacedSink({ pelicanCode: "NOT-A-SINK" }, ["NOT-A-SINK Bottom Grid"])).toEqual([]);
    expect(bottomGridsForPlacedSink({ pelicanCode: "PL-HA118 R15 16g" }, [])).toEqual([]);
    expect(sinkBottomGridSelected("PL-HA118 R15 16g", ["PL-HA122 Bottom Grid"])).toBe(false);
    expect(sinkBottomGridSelected(null, ["PL-HA118 Bottom Grid"])).toBe(false);
  });

  it("shows the grid when the selected surface names this sink's model", () => {
    expect(sinkBottomGridSelected("PL-HA118 R15 16g", ["PL-HA118 Bottom Grid"])).toBe(true);
    expect(sinkBottomGridSelected("PL-HA118 R15 16g", ["PL-HA118/PL-HA118 ADA Bottom Grid"])).toBe(true);
    const grids = bottomGridsForPlacedSink(
      { pelicanCode: "PL-HA118 R15 16g" },
      ["Basket Strainer Drain", "PL-HA118 Bottom Grid"],
    );
    expect(grids).toHaveLength(1);
    expect(grids[0]!.widthIn).toBeCloseTo(25.5);
    expect(grids[0]!.depthIn).toBeCloseTo(14.5);
  });

  it("keeps only labels that are actually bottom grids", () => {
    expect(selectedBottomGridLabels([
      { name: "PL-HA118 R15 16g", pelicanCode: "PL-HA118 R15 16g" },
      { name: "PL-HA118 Bottom Grid", pelicanCode: "PL-HA118 Bottom Grid" },
      { name: "Deck Plate Kitchen BN", pelicanCode: "Deck Plate Kitchen BN" },
    ])).toEqual(["PL-HA118 Bottom Grid", "PL-HA118 Bottom Grid"]);
  });

  it("puts one grid in the larger bowl of a double, and the first bowl when they match", () => {
    // Pelican publishes one grid SKU per sink model, not one per bowl.
    const asymmetric = verifiedPelicanSinkProfile("PL-HA139 R15 16g")!;
    expect(asymmetric.bowlCount).toBe(2);
    expect(bottomGridLayoutsForProfile(asymmetric, true).map((grid) => grid.bowlIndex)).toEqual([1]);
    const stepped = verifiedPelicanSinkProfile("PL-VS3070 16g")!;
    expect(bottomGridLayoutsForProfile(stepped, true)[0]!.bowlIndex).toBe(1);
    const equal = verifiedPelicanSinkProfile("PL-HA130 R0")!;
    expect(equal.bowlWidthsIn).toBeUndefined();
    expect(bottomGridBowlIndex([
      { widthIn: 16, depthIn: 16 },
      { widthIn: 16, depthIn: 16 },
    ])).toBe(0);
    expect(bottomGridLayoutsForProfile(equal, true).map((grid) => grid.bowlIndex)).toEqual([0]);
  });

  it("shrinks the grid to the rendered bowl floor and never grows it", () => {
    const [grid] = bottomGridLayoutsForProfile(verifiedPelicanSinkProfile("PL-HA118 R15 16g"), true);
    const opened = fitBottomGridToOpening(grid!, 40, 30);
    expect(opened).toMatchObject({ widthIn: grid!.widthIn, depthIn: grid!.depthIn });
    const tightened = fitBottomGridToOpening(grid!, 20, 12);
    expect(tightened!.widthIn).toBeCloseTo(20 - 0.24);
    expect(tightened!.depthIn).toBeCloseTo(12 - 0.24);
    expect(tightened!.rodCount).toBeGreaterThanOrEqual(3);
    expect(fitBottomGridToOpening(grid!, 1, 1)).toBeNull();
  });
});
