import { describe, expect, it } from "vitest";
import {
  blindCornerDrawnDoorWidthIn,
  blindCornerElevationDoorPct,
  blindCornerHingeSide,
  blindCornerPlanDoorSide,
  threeDLocalDoorSide,
} from "./blindCornerFace";
import type { PlacedCabinet, RoomData } from "./design";

const ROOM: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };

function bbc(partial: Partial<PlacedCabinet>): PlacedCabinet {
  return {
    uid: "bbc",
    cabinetId: 1,
    masterCode: "BBC36",
    description: '36" Blind Corner Base Cabinet',
    placement: "base",
    x: 6,
    y: 0,
    width: 36,
    depth: 24,
    height: 34.5,
    rotation: 0,
    wallId: "top",
    wallOffset: 6,
    cornerType: "blind-corner",
    numberOfDoors: 1,
    numberOfDrawers: 1,
    openingWidth: 11,
    ...partial,
  } as PlacedCabinet;
}

describe("blind corner drawn door width", () => {
  it("uses the full-overlay door, not the catalog opening, for the common base sizes", () => {
    expect(blindCornerDrawnDoorWidthIn(bbc({ masterCode: "BBC33", width: 33, openingWidth: 6 }))).toBe(8.5);
    expect(blindCornerDrawnDoorWidthIn(bbc({ masterCode: "BBC36", width: 36, openingWidth: 11 }))).toBe(11.5);
    expect(blindCornerDrawnDoorWidthIn(bbc({ masterCode: "BBC39", width: 39, openingWidth: null }))).toBe(14.5);
    expect(blindCornerDrawnDoorWidthIn(bbc({ masterCode: "BBC42", width: 42, openingWidth: 11.5 }))).toBe(17.5);
  });

  it("draws the BBC36 elevation door at 11.5 inches of a 36 inch face", () => {
    expect(blindCornerElevationDoorPct(bbc({ masterCode: "BBC36", width: 36 }))).toBeCloseTo((11.5 / 36) * 100, 5);
    expect(blindCornerElevationDoorPct(bbc({ masterCode: "BBC42", width: 42 }))).toBeCloseTo((17.5 / 42) * 100, 5);
  });

  it("does not rewrite a wall blind door from the base-door table", () => {
    expect(blindCornerDrawnDoorWidthIn({
      masterCode: "WBC2730",
      description: "Wall Blind Corner",
      width: 27,
      placement: "wall",
      openingWidth: null,
    })).toBeNull();
  });
});

describe("blind corner plan door side", () => {
  it("puts an unhanded start-corner door on the open right side", () => {
    expect(blindCornerPlanDoorSide(bbc({ swing: undefined }), ROOM)).toBe("right");
  });

  it("ignores a stale automatic swing after the cabinet sits at the other corner", () => {
    const moved = bbc({
      x: 120,
      y: 81,
      rotation: 90,
      wallId: "right",
      wallOffset: 81,
      swing: "right",
    });
    expect(blindCornerPlanDoorSide(moved, ROOM)).toBe("left");
  });

  it("keeps a swing the person flipped by hand", () => {
    expect(blindCornerPlanDoorSide(bbc({ swing: "left", swingManual: true }), ROOM)).toBe("left");
  });
});

describe("3D local door side", () => {
  it("keeps plan left/right on the back and right walls", () => {
    expect(threeDLocalDoorSide("right", 0)).toBe("right");
    expect(threeDLocalDoorSide("left", 0)).toBe("left");
    expect(threeDLocalDoorSide("right", -Math.PI / 2)).toBe("right");
  });

  it("mirrors plan left/right on the front and left walls", () => {
    expect(threeDLocalDoorSide("right", Math.PI)).toBe("left");
    expect(threeDLocalDoorSide("left", Math.PI)).toBe("right");
    expect(threeDLocalDoorSide("right", Math.PI / 2)).toBe("left");
    expect(threeDLocalDoorSide("left", Math.PI / 2)).toBe("right");
  });
});

describe("blind corner hinge", () => {
  it("hinges the door from the blind panel", () => {
    expect(blindCornerHingeSide("right")).toBe("left");
    expect(blindCornerHingeSide("left")).toBe("right");
  });
});
