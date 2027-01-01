import { describe, expect, it } from "vitest";
import {
  normalizeBacksplashExtentMode,
  threeDBacksplashCoverageIntervals,
  threeDBacksplashSegments,
  threeDBacksplashTakeoffSqFt,
  threeDCountertopUpstandSegments,
  threeDRenderedBacksplashSegments,
  type ThreeDBacksplashSegment,
} from "./InteractiveRoom3D";
import { wallPlacementAt, type PlacedCabinet, type RoomData, type WallOpening } from "@/lib/design";

/**
 * Tom's customer backsplash choice (Dec 29, 2026): "Upper cabinets" (default) stops the tile at the
 * outer end of the uppers and window edges; "End of base cabinets" runs it over the whole counter run
 * to the end of the base run, never onto bare wall past the last base. Cutouts, corner wraps, the
 * microwave step and short-gap bridging are the same in both modes.
 */
const ROOM: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };

function item(uid: string, masterCode: string, placement: PlacedCabinet["placement"], along: number, width: number, depth: number, wall: "top" | "right", extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  return {
    uid, cabinetId: 0, masterCode, description: masterCode, placement, width, depth,
    height: placement === "wall" ? 30 : 34.5, numberOfDoors: 1, numberOfDrawers: 0,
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

function tomsKitchen() {
  const placed: PlacedCabinet[] = [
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

describe("backsplash extent choice: upper cabinets or end of base cabinets", () => {
  it("defaults a missing or unknown value to upper cabinets", () => {
    expect(normalizeBacksplashExtentMode(undefined)).toBe("uppers");
    expect(normalizeBacksplashExtentMode(null)).toBe("uppers");
    expect(normalizeBacksplashExtentMode("full-height")).toBe("uppers");
    expect(normalizeBacksplashExtentMode("uppers")).toBe("uppers");
    expect(normalizeBacksplashExtentMode("bases")).toBe("bases");
    const { placed, openings } = tomsKitchen();
    expect(threeDBacksplashSegments(placed, openings, ROOM)).toEqual(threeDBacksplashSegments(placed, openings, ROOM, "standard", 0, "uppers"));
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "right", openings)).toEqual([{ start: 0, end: 102 }]);
  });

  it("upper cabinets: Tom's right wall ends at the last upper", () => {
    const { placed, openings } = tomsKitchen();
    const segments = threeDBacksplashSegments(placed, openings, ROOM, "standard", 0, "uppers");
    expect(Math.max(...on(segments, "right").map((segment) => segment.end))).toBe(102);
    expect(touches(segments, "right", 102, 144, 0, 96)).toBe(false);
  });

  it("end of base cabinets: Tom's right wall runs over the dishwasher to the end panel and stops there", () => {
    const { placed, openings } = tomsKitchen();
    const segments = threeDBacksplashSegments(placed, openings, ROOM, "standard", 0, "bases");
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "right", openings, "bases")).toEqual([{ start: 0, end: 115.5 }]);
    expect(covers(segments, "right", 90, 115.5, 36, 54)).toBe(true);
    // Never onto bare wall past the last base.
    expect(touches(segments, "right", 115.5, 144, 0, 96)).toBe(false);
    expect(Math.max(...on(segments, "right").map((segment) => segment.end))).toBe(115.5);
  });

  it("end of base cabinets keeps the window sill strip, the window cutout, the fridge cutout, the corner wrap and the microwave step", () => {
    const { placed, openings } = tomsKitchen();
    const segments = threeDBacksplashSegments(placed, openings, ROOM, "standard", 0, "bases");
    expect(covers(segments, "right", 54, 90, 36, 42)).toBe(true);
    expect(touches(segments, "right", 54, 90, 42, 78)).toBe(false);
    expect(touches(segments, "top", 0, 36, 0, 96)).toBe(false);
    expect(covers(segments, "top", 36, 144, 36, 54)).toBe(true);
    expect(covers(segments, "right", 0, 36, 36, 54)).toBe(true);
    expect(covers(segments, "top", 54, 84, 36, 66)).toBe(true);
    expect(touches(segments, "top", 54, 84, 66, 96)).toBe(false);
  });

  it("end of base cabinets never stretches the tile out to uppers, window widths or wall ends past the base run", () => {
    const placed = [
      item("b1", "B30", "base", 12, 30, 24, "top"),
      item("u0", "W1230", "wall", 0, 12, 12, "top"),
      item("u1", "W3030", "wall", 12, 30, 12, "top"),
      item("u2", "W3030", "wall", 42, 30, 12, "top"),
    ];
    const openings = [{ uid: "w", kind: "window", label: "Window", side: "top", offset: 30, width: 48, sill: 42, height: 36 }] as WallOpening[];
    expect(threeDBacksplashCoverageIntervals(placed, ROOM, "top", openings, "bases")).toEqual([{ start: 12, end: 42 }]);
  });

  it("both modes keep the short-gap bridge and never bridge across a refrigerator or tall unit", () => {
    const bridged = [
      item("b1", "B30", "base", 0, 30, 24, "top"),
      item("b2", "B30", "base", 36, 30, 24, "top"),
      item("u1", "W3030", "wall", 0, 30, 12, "top"),
      item("u2", "W3030", "wall", 36, 30, 12, "top"),
    ];
    const blocked = [
      item("b1", "B30", "base", 6, 30, 24, "top"),
      item("fridge", "FRIDGE-36", "appliance", 42, 36, 30, "top", { height: 70 }),
      item("b2", "B30", "base", 84, 30, 24, "top"),
      item("tall", "U2484", "tall", 120, 24, 24, "top", { height: 84 }),
    ];
    for (const mode of ["uppers", "bases"] as const) {
      expect(threeDBacksplashCoverageIntervals(bridged, ROOM, "top", [], mode)).toEqual([{ start: 0, end: 66 }]);
      expect(threeDBacksplashCoverageIntervals(blocked, ROOM, "top", [], mode)).toEqual([{ start: 6, end: 36 }, { start: 84, end: 114 }]);
    }
  });

  it("prices each mode from exactly the tile it draws", () => {
    const { placed, openings } = tomsKitchen();
    const uppers = threeDRenderedBacksplashSegments(placed, openings, ROOM, "standard", 0, "uppers");
    const bases = threeDRenderedBacksplashSegments(placed, openings, ROOM, "standard", 0, "bases");
    expect(threeDBacksplashTakeoffSqFt(uppers)).toBe(25.8);
    expect(threeDBacksplashTakeoffSqFt(bases)).toBe(27.4);
    expect(threeDBacksplashTakeoffSqFt(threeDRenderedBacksplashSegments(placed, openings, ROOM))).toBe(25.8);
  });

  it("runs a countertop rear upstand to the same extent as the tile", () => {
    const { placed, openings } = tomsKitchen();
    const end = (mode: "uppers" | "bases") =>
      Math.max(...threeDCountertopUpstandSegments(placed, openings, ROOM, 3, mode).filter((s) => s.side === "right").map((s) => s.end));
    expect(end("uppers")).toBe(102);
    expect(end("bases")).toBe(115.5);
  });
});
