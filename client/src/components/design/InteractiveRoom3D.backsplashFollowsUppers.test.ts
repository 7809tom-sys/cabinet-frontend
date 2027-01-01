import { describe, expect, it } from "vitest";
import {
  threeDBacksplashCoverageIntervals,
  threeDBacksplashSegments,
  threeDBacksplashTakeoffSqFt,
  type ThreeDBacksplashSegment,
} from "./InteractiveRoom3D";
import { wallPlacementAt, type PlacedCabinet, type RoomData, type WallOpening } from "@/lib/design";

/**
 * Tom's approved backsplash spec (Dec 29, 2026): tile sits only over the counter run, stops at the
 * outer end of the uppers and at a window edge, goes up to the bottom of an over-the-range microwave,
 * follows the bases on a wall with no uppers, and never bridges onto bare wall.
 */
const ROOM: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };

function item(
  uid: string,
  masterCode: string,
  placement: PlacedCabinet["placement"],
  along: number,
  width: number,
  depth: number,
  wall: "top" | "right",
  extra: Partial<PlacedCabinet> = {},
): PlacedCabinet {
  const height = placement === "wall" ? 30 : placement === "appliance" ? 34.5 : 34.5;
  return {
    uid,
    cabinetId: 0,
    masterCode,
    description: masterCode,
    placement,
    width,
    depth,
    height,
    numberOfDoors: 1,
    numberOfDrawers: 0,
    ...(placement === "wall" ? { mountBottom: 54 } : {}),
    ...wallPlacementAt(along, width, depth, wall, ROOM),
    ...extra,
  } as PlacedCabinet;
}

const on = (segments: ThreeDBacksplashSegment[], side: string) => segments.filter((segment) => segment.side === side);
function covers(segments: ThreeDBacksplashSegment[], side: string, start: number, end: number, bottom: number, top: number) {
  const tiles = on(segments, side);
  for (let x = start + 0.25; x < end; x += 0.5) {
    for (let y = bottom + 0.25; y < top; y += 0.5) {
      if (!tiles.some((s) => s.start <= x && s.end >= x && s.bottom <= y && s.top >= y)) return false;
    }
  }
  return true;
}
function touches(segments: ThreeDBacksplashSegment[], side: string, start: number, end: number, bottom: number, top: number) {
  return on(segments, side).some((s) => s.start < end - 0.01 && s.end > start + 0.01 && s.bottom < top - 0.01 && s.top > bottom + 0.01);
}

/** Tom's L-shaped kitchen from his live bug screenshot. */
function tomsKitchen() {
  const placed: PlacedCabinet[] = [
    // Back wall: fridge, 3-drawer base, 30" range with an OTR microwave, base, corner base, uppers.
    item("fridge", "FRIDGE-36", "appliance", 0, 36, 30, "top", { height: 70 }),
    item("over-fridge", "W3612", "wall", 0, 36, 12, "top", { height: 12, mountBottom: 72 }),
    item("drawers", "DB18", "base", 36, 18, 24, "top"),
    item("upper-1", "W1830", "wall", 36, 18, 12, "top"),
    item("range", "RANGE-30", "appliance", 54, 30, 25, "top", { description: '30" Freestanding Range' }),
    item("microwave", "MW-30", "appliance", 54, 30, 15, "top", { height: 16, mountBottom: 66, description: "Over-Range Microwave 30" }),
    item("bridge", "W3015", "wall", 54, 30, 12, "top", { height: 15, mountBottom: 82 }),
    item("base", "B24", "base", 84, 24, 24, "top"),
    item("upper-2", "W2430", "wall", 84, 24, 12, "top"),
    item("corner-base", "LS36", "base", 108, 36, 36, "top", { cornerType: "l-shape" } as Partial<PlacedCabinet>),
    item("corner-upper", "W3630", "wall", 108, 36, 12, "top"),
    // Right wall: corner base wraps in, base, sink base under the window, DW and an end panel past the last upper.
    item("right-base", "B18", "base", 36, 18, 24, "right"),
    item("right-upper", "W1830", "wall", 36, 18, 12, "right"),
    item("sink", "SB36", "base", 54, 36, 24, "right"),
    item("dw", "DW-24", "appliance", 90, 24, 24, "right", { description: "24 inch Dishwasher" }),
    item("end-panel", "BEP1.5", "base", 114, 1.5, 24, "right"),
    item("upper-right-of-window", "W1230", "wall", 90, 12, 12, "right"),
  ];
  const openings = [
    { uid: "window", kind: "window", label: "Window", side: "right", offset: 54, width: 36, sill: 42, height: 36 },
  ] as WallOpening[];
  return { placed, openings };
}

describe("backsplash follows the counter run and stops at the uppers (approved spec)", () => {
  it("stops the right-wall tile at the end of the last upper, not out past the dishwasher and end panel", () => {
    const { placed, openings } = tomsKitchen();
    const segments = threeDBacksplashSegments(placed, openings, ROOM);
    // From the inside corner to the right edge of the last upper.
    expect(covers(segments, "right", 0, 54, 36, 54)).toBe(true);
    expect(covers(segments, "right", 90, 102, 36, 54)).toBe(true);
    // The dishwasher, end panel and the bare wall past the last upper stay untiled.
    expect(touches(segments, "right", 102, 120, 0, 96)).toBe(false);
    expect(Math.max(...on(segments, "right").map((segment) => segment.end))).toBe(102);
  });

  it("keeps the strip from counter to sill under the window between the uppers, and leaves the glass open", () => {
    const { placed, openings } = tomsKitchen();
    const segments = threeDBacksplashSegments(placed, openings, ROOM);
    expect(covers(segments, "right", 54, 90, 36, 42)).toBe(true);
    expect(touches(segments, "right", 54, 90, 42, 78)).toBe(false);
  });

  it("runs the tile up behind the range to the bottom of the over-the-range microwave", () => {
    const { placed, openings } = tomsKitchen();
    const segments = threeDBacksplashSegments(placed, openings, ROOM);
    expect(covers(segments, "top", 54, 84, 36, 66)).toBe(true);
    expect(touches(segments, "top", 54, 84, 66, 96)).toBe(false);
    // Beside the range the tile still stops at the upper bottoms.
    expect(touches(segments, "top", 36, 54, 54, 96)).toBe(false);
    expect(touches(segments, "top", 84, 108, 54, 96)).toBe(false);
  });

  it("keeps the back wall tile off the fridge and continuous into the inside corner", () => {
    const { placed, openings } = tomsKitchen();
    const segments = threeDBacksplashSegments(placed, openings, ROOM);
    expect(touches(segments, "top", 0, 36, 0, 96)).toBe(false);
    expect(covers(segments, "top", 36, 144, 36, 54)).toBe(true);
    expect(covers(segments, "right", 0, 36, 36, 54)).toBe(true);
    // Pricing bills exactly what is drawn.
    const area = segments.reduce((sum, s) => sum + ((s.end - s.start) * (s.top - s.bottom)) / 144, 0);
    expect(threeDBacksplashTakeoffSqFt(segments)).toBe(Math.round(area * 10) / 10);
  });

  it("stops at the outer end of the uppers even when the bases run further", () => {
    const placed = [
      item("b1", "B30", "base", 0, 30, 24, "top"),
      item("b2", "B30", "base", 30, 30, 24, "top"),
      item("b3", "B30", "base", 60, 30, 24, "top"),
      item("u1", "W3030", "wall", 0, 30, 12, "top"),
      item("u2", "W3030", "wall", 30, 30, 12, "top"),
    ];
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "top")).toEqual([{ start: 0, end: 60 }]);
  });

  it("treats a window as an end point and never tiles past its edge where nothing continues", () => {
    const placed = [
      item("b1", "B30", "base", 0, 30, 24, "top"),
      item("sb", "SB36", "base", 30, 36, 24, "top"),
      item("b2", "B30", "base", 66, 30, 24, "top"),
      item("u1", "W3030", "wall", 0, 30, 12, "top"),
    ];
    const openings = [{ uid: "w", kind: "window", label: "Window", side: "top", offset: 30, width: 36, sill: 42, height: 36 }] as WallOpening[];
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "top", openings)).toEqual([{ start: 0, end: 66 }]);
  });

  it("follows the base run on a wall with bases but no uppers", () => {
    const placed = [
      item("b1", "B30", "base", 12, 30, 24, "top"),
      item("dw", "DW-24", "appliance", 42, 24, 24, "top", { description: "24 inch Dishwasher" }),
    ];
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "top")).toEqual([{ start: 12, end: 66 }]);
  });

  it("never bridges out to a bare wall end or across to a refrigerator or tall unit", () => {
    const placed = [
      item("b1", "B30", "base", 6, 30, 24, "top"),
      item("fridge", "FRIDGE-36", "appliance", 42, 36, 30, "top", { height: 70 }),
      item("b2", "B30", "base", 84, 30, 24, "top"),
      item("tall", "U2484", "tall", 120, 24, 24, "top", { height: 84 }),
    ];
    // 6" bare strip at the wall end, 6" beside the fridge on each side, 6" before the tall unit: none tiled.
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "top")).toEqual([{ start: 6, end: 36 }, { start: 84, end: 114 }]);
  });

  it("still carries one field across a short gap between two tiled base runs", () => {
    const placed = [
      item("b1", "B30", "base", 0, 30, 24, "top"),
      item("b2", "B30", "base", 36, 30, 24, "top"),
      item("u1", "W3030", "wall", 0, 30, 12, "top"),
      item("u2", "W3030", "wall", 36, 30, 12, "top"),
    ];
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "top")).toEqual([{ start: 0, end: 66 }]);
  });

  it("does not tile under an upper with no counter below it", () => {
    const placed = [item("u1", "W3030", "wall", 24, 30, 12, "top")];
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "top")).toEqual([]);
  });
});
