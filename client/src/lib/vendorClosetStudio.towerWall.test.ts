import { describe, expect, it } from "vitest";
import {
  addStudioConnectedCorner, createStudioDesign, restoreStudioDesign, studioBays, studioCanonicalCornerShelf,
  studioCanonicalFootprint, studioCanonicalPoint, studioCanonicalTowerFootprint, studioCanonicalTowerOffset,
  studioCompanionTowerTransform, studioCornerPlanningFootprint, studioCornerShelves, studioCornerShelvesForWall,
  studioSnapShelfHeight, studioTowerFootprint, studioWallFrame, STUDIO_CORNER_SHELF_NOMINAL_FOOTPRINT_IN,
  STUDIO_WALLS, switchStudioWall, type StudioCornerId, type StudioDesign, type StudioWall,
} from "./vendorClosetStudio";

/**
 * Units. The planning helpers speak inches; the scene multiplies by 1/12 to reach feet. These tests
 * stay in inches so every expectation reads against the plan, and convert only where the scene does.
 */
const FT_PER_IN = 1 / 12;
/** Board depth in inches: the tower backs sit on z = 0 and the boards are 14 in deep. */
export const TOWER_DEPTH_IN = 14;
/** Where every tower back edge belongs in the viewer frame, on every wall, in inches. */
export const TOWER_BACK_IN = 0;
/** "Against the wall" tolerance in inches; far under one board thickness. */
export const AGAINST_WALL_TOLERANCE_IN = 0.25;

const room = (): StudioDesign => ({ ...createStudioDesign(), wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96 });

/** A wall with one 24 in tower and a shelf in it, so the run is a real tower and not an empty wall. */
function towerOnWall(wall: StudioWall): StudioDesign {
  const scoped = switchStudioWall(room(), wall);
  return { ...scoped, bays: [{ id: `bay-${wall}`, wallId: wall, widthIn: 24, items: [{ id: `shelf-${wall}`, wallId: wall, kind: "shelf" as const, bottomIn: 42 }] }] };
}

/** Adds the real connected corner shelf, which is what brings a neighbour wall tower into view. */
function cornerDesign(cornerId: StudioCornerId): StudioDesign {
  const result = addStudioConnectedCorner(room(), cornerId, "fixed", 40, `corner-${cornerId}`);
  if (!result.ok) throw new Error(result.reason);
  return result.design;
}

/** The scene's placement of the active run, in feet: canonical geometry offset to where it starts. */
function activePlacementFt(design: StudioDesign, wall: StudioWall) {
  const offset = studioCanonicalTowerOffset(design, wall);
  return { x: offset.x * FT_PER_IN, z: offset.z * FT_PER_IN };
}

/**
 * The old bug, kept as an explicit counter-example: the wall frame's own rotation and translation
 * applied to a run that is already in the viewer frame. `activeTowerParts` got exactly this.
 */
function doubleTransformedOffset(design: StudioDesign, wall: StudioWall) {
  const frame = studioWallFrame(design, wall);
  return { x: frame.x * FT_PER_IN, z: frame.z * FT_PER_IN, rotationY: frame.rotationY };
}

/** A canonical-space box mapped through a companion transform, i.e. the rectangle the scene draws. */
function placeBox(box: { xMin: number; xMax: number; zMin: number; zMax: number }, transform: { rotationY: number; x: number; z: number }) {
  const cos = Math.cos(transform.rotationY);
  const sin = Math.sin(transform.rotationY);
  const points = [
    { x: box.xMin, z: box.zMin }, { x: box.xMax, z: box.zMin },
    { x: box.xMin, z: box.zMax }, { x: box.xMax, z: box.zMax },
  ].map((point) => ({ x: point.x * cos + point.z * sin + transform.x, z: -point.x * sin + point.z * cos + transform.z }));
  return {
    xMin: Math.min(...points.map((point) => point.x)), xMax: Math.max(...points.map((point) => point.x)),
    zMin: Math.min(...points.map((point) => point.z)), zMax: Math.max(...points.map((point) => point.z)),
  };
}

/** How far a double transform would throw a tower, which is what the bug report saw. */
const floatDistance = (design: StudioDesign, wall: StudioWall) => {
  const buggy = doubleTransformedOffset(design, wall);
  const correct = activePlacementFt(design, wall);
  return Math.hypot(buggy.x - correct.x, buggy.z - correct.z);
};

const corners: StudioCornerId[] = ["back-left", "back-right", "front-left", "front-right"];

describe("unpriced corner units stay out of the plan", () => {
  it("refuses every connected corner unit", () => {
    for (const cornerId of corners) {
      expect(addStudioConnectedCorner(room(), cornerId, "fixed", 40, `corner-${cornerId}`).ok).toBe(false);
    }
  });
});
const wallOfCorner: Record<StudioCornerId, StudioWall> = {
  "back-left": "back", "back-right": "back", "front-left": "front", "front-right": "front",
};
const companionOfCorner: Record<StudioCornerId, StudioWall> = {
  "back-left": "left", "back-right": "right", "front-left": "left", "front-right": "right",
};

describe("every tower back sits against the wall slab", () => {
  it("puts the back wall tower back on z = 0 with its full board depth", () => {
    const design = towerOnWall("back");
    expect(activePlacementFt(design, "back").z).toBeCloseTo(TOWER_BACK_IN * FT_PER_IN, 9);
    const run = studioCanonicalTowerFootprint(design, "back");
    expect(run.zMin).toBeCloseTo(TOWER_BACK_IN, 6);
    // No rotation is applied, so the run keeps its board depth from the wall into the room.
    expect(run.zMax - run.zMin).toBeCloseTo(TOWER_DEPTH_IN, 6);
  });

  it("puts the left, right and front towers on z = 0 too, not out in the room", () => {
    for (const wall of ["left", "right", "front"] as StudioWall[]) {
      const design = towerOnWall(wall);
      expect(activePlacementFt(design, wall).z, `${wall} tower back`).toBeCloseTo(0, 9);
      const run = studioCanonicalTowerFootprint(design, wall);
      expect(run.zMin, `${wall} run back`).toBeCloseTo(TOWER_BACK_IN, 6);
      // A rotated run would swap its depth into width; the board depth proves nothing is rotated.
      expect(run.zMax - run.zMin, `${wall} board depth`).toBeCloseTo(TOWER_DEPTH_IN, 6);
      // The double transform moved the tower whole feet out of place.
      expect(floatDistance(design, wall), `${wall} would have floated`).toBeGreaterThan(1);
    }
  });

  it("keeps a plain tower on the slab", () => {
    expect(activePlacementFt(towerOnWall("back"), "back").z).toBeCloseTo(0, 9);
  });
});

describe("shelf heights are unaffected by the frame", () => {
  it("snaps a shelf to the same inches on every wall", () => {
    const reference = studioSnapShelfHeight(towerOnWall("back"), 40.1);
    for (const wall of STUDIO_WALLS) {
      expect(studioSnapShelfHeight(towerOnWall(wall), 40.1), `${wall} snap`).toBe(reference);
    }
  });
});
