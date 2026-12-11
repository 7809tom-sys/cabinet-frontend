/**
 * Tom, Dec 10 2026: a single-door cabinet (base or wall) that butts a wall is hinged on the wall
 * side, and its handle goes on the side away from the wall. The pull is drawn opposite `swing`,
 * so the run start (viewer's left) is swing "left" and the far end is swing "right".
 */
import { describe, expect, it } from "vitest";
import { applySinkFlankingWallHinges, applyWallEndHinges } from "./designerFaceRules";
import { wallPlacementAt, type PlacedCabinet, type RoomData } from "./design";

const room: RoomData = { width: 120, depth: 120, ceilingHeight: 96 };

function box(uid: string, code: string, along: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  const wall = extra.placement === "wall";
  const depth = wall ? 12 : 24;
  const spot = wallPlacementAt(along, width, depth, "top", room);
  return {
    uid, cabinetId: 1, masterCode: code, description: code,
    category: wall ? "Wall" : "Base", subCategory: wall ? "Wall" : "Base",
    placement: "base", width, depth, height: wall ? 30 : 34.5, mountBottom: wall ? 54 : 0,
    numberOfDoors: 1, numberOfDrawers: 0,
    ...extra, ...spot, rotation: spot.rotation, wallId: spot.wallId, wallOffset: spot.wallOffset,
  } as PlacedCabinet;
}
const swingOf = (placed: PlacedCabinet[], uid: string) => placed.find((item) => item.uid === uid)!.swing;

describe("single-door cabinets at a wall end hinge on the wall side", () => {
  it("the last single-door wall cabinet at the right wall hinges right, handle away from the wall", () => {
    const placed = [
      box("w1", "W3030", 0, 30, { placement: "wall", numberOfDoors: 2 }),
      box("w2", "W3030", 30, 30, { placement: "wall", numberOfDoors: 2 }),
      box("w3", "W1530", 105, 15, { placement: "wall", swing: "left" }),
    ];
    const out = applyWallEndHinges({ placed, room });
    expect(swingOf(out.placed, "w3")).toBe("right");
    expect(out.updatedUids).toEqual(["w3"]);
  });

  it("the first single-door base at the left wall hinges left; a filler between still counts as butting", () => {
    const placed = [
      box("f", "F342", 0, 1.5, { category: "Filler", subCategory: "Filler", numberOfDoors: 0 }),
      box("b1", "B15", 1.5, 15, { swing: "right" }),
      box("b2", "B30", 16.5, 30, { numberOfDoors: 2 }),
    ];
    expect(swingOf(applyWallEndHinges({ placed, room }).placed, "b1")).toBe("left");
  });

  it("leaves a hand-set hinge, an explicit handle and a cabinet away from the wall alone", () => {
    const placed = [
      box("b1", "B15", 0, 15, { swing: "right", swingManual: true }),
      box("b2", "B15", 105, 15, { swing: "left", hardwarePosition: "left" } as Partial<PlacedCabinet>),
      box("w1", "W1530", 60, 15, { placement: "wall", swing: "left" }),
    ];
    const out = applyWallEndHinges({ placed, room });
    expect(out.updatedUids).toEqual([]);
    expect(out.placed).toBe(placed);
  });

  it("a cabinet more than 3 in from the wall, or with a box between, is not at a wall end", () => {
    const placed = [
      box("b0", "B15", 4, 15, { swing: "right" }),
      box("w0", "W3030", 90, 30, { placement: "wall", numberOfDoors: 2 }),
      box("w1", "W1530", 75, 15, { placement: "wall", swing: "left" }),
    ];
    const out = applyWallEndHinges({ placed, room });
    expect(swingOf(out.placed, "b0")).toBe("right");
    expect(swingOf(out.placed, "w1")).toBe("left");
  });

  it("runs inside the hinge pass Auto Design and the Designer already call", () => {
    const placed = [box("w3", "W1530", 105, 15, { placement: "wall", swing: "left" })];
    expect(swingOf(applySinkFlankingWallHinges({ placed, room }).placed, "w3")).toBe("right");
  });
});
