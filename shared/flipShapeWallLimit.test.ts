import { describe, expect, it } from "vitest";
import { flipShapeForDetection, flipWallsForShape, inferFlipWallJoints } from "./flipKitchenShape";

const w = (id: number, kind: string, label: string) => ({ id, kind, label });
const back = w(1, "back", "Back Wall"), right = w(2, "right", "Right Wall"), left = w(5, "left", "Left Wall"), third = w(3, "other", "Wall 3"), island = w(4, "island", "Island");

describe("an L-shaped kitchen has two walls", () => {
  it("never shows a third wall, and keeps the island", () => {
    expect(flipWallsForShape("l", [back, right, third, island], () => false)).toEqual([back, right, island]);
    expect(flipWallsForShape("u", [back, right, third], () => false)).toHaveLength(3);
    expect(flipWallsForShape(null, [back, right, third], () => false)).toHaveLength(3);
  });
  it("keeps the wall that has a photo", () => {
    expect(flipWallsForShape("l", [back, right, third], (wall) => wall !== right)).toEqual([back, third]);
  });
  it("sends the photo reader a name it knows", () => {
    expect(flipShapeForDetection("l", [back])).toEqual({ kitchenShape: "l_shape" });
    expect(flipShapeForDetection("u", [back])).toEqual({ kitchenShape: "u_shape" });
    expect(flipShapeForDetection(null, [back, right])).toEqual({ kitchenShape: "l_shape" });
    expect(flipShapeForDetection(null, [back])).toEqual({});
    expect(flipShapeForDetection(null, [left, back, right, w(6, "front", "Front Wall")])).toEqual({ kitchenShape: "continuous" });
  });
  it("joins a left-hand L at the back wall's left end", () => {
    expect(inferFlipWallJoints("l", [back, left])[0]).toMatchObject({ fromWallId: 5, fromEnd: "right", toWallId: 1, toEnd: "left" });
  });
});
