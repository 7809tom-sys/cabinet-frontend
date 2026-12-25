import { describe, expect, it } from "vitest";
import {
  describeFlipWallJoint,
  disconnectedFlipPerimeterWalls,
  inferFlipKitchenShape,
  inferFlipWallJoints,
  nextFlipWallForShape,
  suggestedFlipWallsForShape,
  updateFlipWallJoint,
} from "./flipKitchenShape";

const wall = (id: number, kind: string, label: string) => ({ id, kind, label });

describe("Flip kitchen shape suggestions", () => {
  it("suggests wall types for L, U, Galley, One-Wall, and Continuous", () => {
    expect(suggestedFlipWallsForShape("l").map((item) => item.label)).toEqual(["Back Wall", "Right Wall"]);
    expect(suggestedFlipWallsForShape("u").map((item) => item.label)).toEqual(["Left Wall", "Back Wall", "Right Wall"]);
    expect(suggestedFlipWallsForShape("galley").map((item) => item.label)).toEqual(["Back Wall", "Front Sink Wall"]);
    expect(suggestedFlipWallsForShape("one_wall").map((item) => item.label)).toEqual(["Back Wall"]);
    expect(suggestedFlipWallsForShape("continuous", 5).map((item) => item.label)).toEqual([
      "Wall 1",
      "Wall 2",
      "Wall 3",
      "Wall 4",
      "Wall 5",
    ]);
  });

  it("infers a shape from uploaded wall types when none is picked", () => {
    expect(inferFlipKitchenShape([wall(1, "back", "Back Wall")])).toBe("one_wall");
    expect(inferFlipKitchenShape([wall(1, "back", "Back Wall"), wall(2, "front", "Front Sink Wall")])).toBe("galley");
    expect(inferFlipKitchenShape([wall(1, "back", "Back Wall"), wall(2, "right", "Right Wall")])).toBe("l");
    expect(
      inferFlipKitchenShape([
        wall(1, "left", "Left Wall"),
        wall(2, "back", "Back Wall"),
        wall(3, "right", "Right Wall"),
      ]),
    ).toBe("u");
    expect(
      inferFlipKitchenShape([
        wall(1, "other", "Wall 1"),
        wall(2, "other", "Wall 2"),
        wall(3, "other", "Wall 3"),
        wall(4, "other", "Wall 4"),
        wall(5, "other", "Wall 5"),
      ]),
    ).toBe("continuous");
  });

  it("adds the next continuous wall as Wall N", () => {
    expect(nextFlipWallForShape("continuous", [wall(1, "other", "Wall 1"), wall(2, "other", "Wall 2")])).toEqual({
      kind: "other",
      label: "Wall 3",
    });
  });
});

describe("Flip wall-to-wall corner joints", () => {
  it("infers L and U corner joints and keeps Island standalone", () => {
    const lWalls = [wall(1, "back", "Back Wall"), wall(2, "right", "Right Wall"), wall(3, "island", "Island")];
    const lJoints = inferFlipWallJoints("l", lWalls);
    expect(lJoints.find((joint) => joint.fromWallId === 1)).toMatchObject({
      toWallId: 2,
      fromEnd: "right",
      toEnd: "left",
      angle: 90,
    });
    expect(lJoints.find((joint) => joint.fromWallId === 3)).toMatchObject({
      toWallId: null,
      angle: "standalone",
    });

    const uJoints = inferFlipWallJoints("u", [
      wall(1, "left", "Left Wall"),
      wall(2, "back", "Back Wall"),
      wall(3, "right", "Right Wall"),
    ]);
    expect(uJoints.find((joint) => joint.fromWallId === 1)?.toWallId).toBe(2);
    expect(uJoints.find((joint) => joint.fromWallId === 2)?.toWallId).toBe(3);
  });

  it("chains a 5-angle continuous kitchen and describes each joint", () => {
    const walls = [1, 2, 3, 4, 5].map((id) => wall(id, "other", `Wall ${id}`));
    const joints = inferFlipWallJoints("continuous", walls);
    expect(joints.filter((joint) => joint.toWallId != null)).toHaveLength(4);
    expect(joints.find((joint) => joint.fromWallId === 1)?.toWallId).toBe(2);
    expect(joints.find((joint) => joint.fromWallId === 4)?.toWallId).toBe(5);
    expect(describeFlipWallJoint(joints[0]!, walls)).toBe(
      "Wall 1 (Right end) → connects to → Wall 2 (Left end)",
    );
    expect(disconnectedFlipPerimeterWalls("continuous", walls, joints)).toEqual([]);
  });

  it("flags a disconnected perimeter wall unless the shape is One-Wall or Galley", () => {
    const walls = [wall(1, "back", "Back Wall"), wall(2, "right", "Right Wall")];
    const broken = updateFlipWallJoint(inferFlipWallJoints("l", walls), 1, {
      toWallId: null,
      angle: "standalone",
    });
    expect(disconnectedFlipPerimeterWalls("l", walls, broken).map((item) => item.id)).toEqual([1, 2]);
    expect(disconnectedFlipPerimeterWalls("galley", walls, broken)).toEqual([]);
    expect(disconnectedFlipPerimeterWalls("one_wall", [walls[0]!], inferFlipWallJoints("one_wall", [walls[0]!]))).toEqual(
      [],
    );
  });
});
