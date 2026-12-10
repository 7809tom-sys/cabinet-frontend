import { describe, expect, it } from "vitest";
import type { RoomData } from "@/lib/design";
import { applyRoomSizeDraft, isShapedRoom, roomWallLengths, scaleRoomBox, setShapedWallLength } from "./roomSizePrompt";

function lShape(): RoomData {
  const vertices = [
    { id: "a", x: 0, y: 0 },
    { id: "b", x: 156, y: 0 },
    { id: "c", x: 156, y: 72 },
    { id: "d", x: 78, y: 72 },
    { id: "e", x: 78, y: 144 },
    { id: "f", x: 0, y: 144 },
  ];
  const pairs = [["a", "b", "Back"], ["b", "c", "Right"], ["c", "d", "Notch"], ["d", "e", "Return"], ["e", "f", "Front"], ["f", "a", "Left"]] as const;
  return {
    width: 156,
    depth: 144,
    ceilingHeight: 96,
    vertices,
    customWalls: pairs.map(([start, end, label], index) => ({
      id: `w${index}`,
      startVertexId: start,
      endVertexId: end,
      label,
    })),
  };
}

describe("room size prompt geometry", () => {
  it("treats a rectangle as width and depth and an L as wall lengths", () => {
    expect(isShapedRoom({ width: 144, depth: 120, ceilingHeight: 96 })).toBe(false);
    const shaped = lShape();
    expect(isShapedRoom(shaped)).toBe(true);
    expect(roomWallLengths(shaped).map((wall) => [wall.label, wall.length])).toEqual([
      ["Back", 156],
      ["Right", 72],
      ["Notch", 78],
      ["Return", 72],
      ["Front", 78],
      ["Left", 144],
    ]);
  });

  it("scales a rectangle without inventing walls", () => {
    const next = scaleRoomBox({ width: 144, depth: 120, ceilingHeight: 96 }, 180, 96);
    expect(next).toMatchObject({ width: 180, depth: 96, ceilingHeight: 96 });
    expect(next.vertices).toBeUndefined();
  });

  it("scales an L and then sets one wall length without opening the outline", () => {
    const scaled = scaleRoomBox(lShape(), 180, 144);
    expect(scaled.width).toBe(180);
    expect(scaled.depth).toBe(144);
    expect(roomWallLengths(scaled).find((wall) => wall.label === "Back")?.length).toBe(180);
    expect(roomWallLengths(scaled).find((wall) => wall.label === "Left")?.length).toBe(144);

    const notch = roomWallLengths(scaled).find((wall) => wall.label === "Notch");
    const shortened = setShapedWallLength(scaled, notch!.id, 60);
    const lengths = roomWallLengths(shortened);
    expect(lengths.find((wall) => wall.label === "Notch")?.length).toBe(60);
    expect(lengths.every((wall) => wall.length >= 6)).toBe(true);
    const start = shortened.vertices![0];
    const end = shortened.vertices![shortened.vertices!.length - 1];
    expect(start.x).toBe(0);
    expect(start.y).toBe(0);
    expect(end.x).toBe(0);
    expect(Math.round(end.y)).toBe(Math.round(shortened.depth));
  });

  it("applies width and depth for a rectangle and wall edits after the scale for an L", () => {
    const rectangle = applyRoomSizeDraft({ width: 120, depth: 96, ceilingHeight: 96 }, { width: 144, depth: 108 });
    expect(rectangle).toMatchObject({ width: 144, depth: 108, ceilingHeight: 96 });

    const base = lShape();
    const walls = roomWallLengths(scaleRoomBox(base, 180, 144)).map((wall) => wall.label === "Notch" ? { ...wall, length: 60 } : wall);
    const next = applyRoomSizeDraft(base, { width: 180, depth: 144, walls });
    expect(roomWallLengths(next).find((wall) => wall.label === "Notch")?.length).toBe(60);
    expect(next.ceilingHeight).toBe(96);
    expect(next.customWalls).toHaveLength(6);
  });
});
