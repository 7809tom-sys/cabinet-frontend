import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import {
  threeDBacksplashRaisedSpans,
  threeDBacksplashSegments,
  threeDBacksplashTakeoffSqFt,
  threeDRenderedBacksplashSegments,
  type BacksplashExtentMode,
  type ThreeDBacksplashSegment,
} from "./InteractiveRoom3D";
import { ElevationView } from "./ElevationView";
import { wallPlacementAt, type PlacedCabinet, type RoomData, type WallOpening } from "@/lib/design";

/**
 * Tom (Jan 1, 2027): "backsplash should cover 100% of the area above the SB36." When a short upper hangs
 * high over the sink base, the tile runs from the countertop all the way up to that upper's bottom, the
 * same way it already runs up to the bottom of an over-the-range microwave.
 */
const ROOM: RoomData = { width: 156, depth: 120, ceilingHeight: 96 };

function item(uid: string, masterCode: string, placement: PlacedCabinet["placement"], along: number, width: number, depth: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  return {
    uid, cabinetId: 0, masterCode, description: masterCode, placement, width, depth,
    height: placement === "wall" ? 30 : 34.5, numberOfDoors: 1, numberOfDrawers: 0,
    ...(placement === "wall" ? { mountBottom: 54 } : {}),
    ...wallPlacementAt(along, width, depth, "top", ROOM),
    ...extra,
  } as PlacedCabinet;
}

const on = (segments: ThreeDBacksplashSegment[]) => segments.filter((segment) => segment.side === "top");
function covers(segments: ThreeDBacksplashSegment[], start: number, end: number, bottom: number, top: number) {
  const tiles = on(segments);
  for (let x = start + 0.25; x < end; x += 0.5) {
    for (let y = bottom + 0.25; y < top; y += 0.5) {
      if (!tiles.some((s) => s.start <= x && s.end >= x && s.bottom <= y && s.top >= y)) return false;
    }
  }
  return true;
}
function touches(segments: ThreeDBacksplashSegment[], start: number, end: number, bottom: number, top: number) {
  return on(segments).some((s) => s.start < end - 0.01 && s.end > start + 0.01 && s.bottom < top - 0.01 && s.top > bottom + 0.01);
}
function overlapArea(segments: ThreeDBacksplashSegment[]) {
  const tiles = on(segments);
  let area = 0;
  for (let i = 0; i < tiles.length; i += 1) for (let j = i + 1; j < tiles.length; j += 1) {
    const w = Math.min(tiles[i].end, tiles[j].end) - Math.max(tiles[i].start, tiles[j].start);
    const h = Math.min(tiles[i].top, tiles[j].top) - Math.max(tiles[i].bottom, tiles[j].bottom);
    if (w > 0.001 && h > 0.001) area += w * h;
  }
  return area;
}

/** Tom's sink wall: bases both sides, SB36 centered with a DW beside it, 30-inch uppers both sides, no window. */
function sinkWall(overSink: { height: number; code: string } | null = { height: 15, code: "W3615" }, lastBase = true) {
  const placed: PlacedCabinet[] = [
    item("b-left", "B24", "base", 0, 24, 24),
    item("b-left-2", "B30", "base", 24, 30, 24),
    item("sink", "SB36", "base", 54, 36, 24),
    item("dw", "DW-24", "appliance", 90, 24, 24, { description: "24 inch Dishwasher" }),
    item("b-right", "B30", "base", 114, 30, 24),
    item("u-left", "W2430", "wall", 0, 24, 12),
    item("u-left-2", "W3030", "wall", 24, 30, 12),
    item("u-right", "W2430", "wall", 90, 24, 12),
  ];
  if (!lastBase) placed.splice(4, 1);
  if (lastBase) placed.push(item("u-right-2", "W3030", "wall", 114, 30, 12));
  if (overSink) placed.push(item("over-sink", overSink.code, "wall", 54, 36, 12, { height: overSink.height, mountBottom: 84 - overSink.height }));
  return placed;
}

describe("backsplash covers 100% of the wall above the SB36 up to a short upper (Tom, Jan 1 2027)", () => {
  it("runs the tile from the counter up to the bottom of a 36x15 upper across its full width", () => {
    const segments = threeDBacksplashSegments(sinkWall(), [], ROOM);
    expect(covers(segments, 54, 90, 36, 69)).toBe(true);
    // Never behind the short upper itself, and the neighbours still stop at the standard upper line.
    expect(touches(segments, 54, 90, 69, 96)).toBe(false);
    expect(touches(segments, 0, 54, 54, 96)).toBe(false);
    expect(touches(segments, 90, 144, 54, 96)).toBe(false);
    expect(covers(segments, 0, 144, 36, 54)).toBe(true);
    expect(overlapArea(segments)).toBe(0);
  });

  it("reaches a 36x18 upper's bottom too", () => {
    const segments = threeDBacksplashSegments(sinkWall({ height: 18, code: "W3618" }), [], ROOM);
    expect(covers(segments, 54, 90, 36, 66)).toBe(true);
    expect(touches(segments, 54, 90, 66, 96)).toBe(false);
  });

  it("leaves a wall of normal 30-inch uppers at the standard 18-inch tile height", () => {
    const segments = threeDBacksplashSegments(sinkWall({ height: 30, code: "W3630" }), [], ROOM);
    expect(Math.max(...on(segments).map((segment) => segment.top))).toBe(54);
    expect(covers(segments, 0, 144, 36, 54)).toBe(true);
    expect(threeDBacksplashRaisedSpans(sinkWall({ height: 30, code: "W3630" }), ROOM, "top", [{ start: 0, end: 144 }], [], 54)).toEqual([]);
  });

  it("keeps the standard height over an open span with nothing hung above it", () => {
    const segments = threeDBacksplashSegments(sinkWall(null), [], ROOM);
    expect(covers(segments, 54, 90, 36, 54)).toBe(true);
    expect(touches(segments, 54, 90, 54, 96)).toBe(false);
  });

  it("still runs the tile up behind the range to the bottom of an over-the-range microwave, with no doubled tile", () => {
    const placed = [
      item("b1", "B30", "base", 0, 30, 24),
      item("range", "RANGE-30", "appliance", 30, 30, 25, { description: '30" Freestanding Range', height: 36 }),
      item("mw", "MW-30", "appliance", 30, 30, 15, { height: 16, mountBottom: 66, description: "Over-Range Microwave 30" }),
      item("bridge", "W3015", "wall", 30, 30, 12, { height: 15, mountBottom: 82 }),
      item("b2", "B30", "base", 60, 30, 24),
      item("u1", "W3030", "wall", 0, 30, 12),
      item("u2", "W3030", "wall", 60, 30, 12),
    ];
    const segments = threeDBacksplashSegments(placed, [], ROOM);
    expect(covers(segments, 30, 60, 36, 66)).toBe(true);
    expect(touches(segments, 30, 60, 66, 96)).toBe(false);
    expect(touches(segments, 0, 30, 54, 96)).toBe(false);
    expect(overlapArea(segments)).toBe(0);
  });

  it("never tiles over a window: a short upper above a window keeps the sill strip only", () => {
    const openings = [{ uid: "w", kind: "window", label: "Window", side: "top", offset: 54, width: 36, sill: 42, height: 24 }] as WallOpening[];
    const segments = threeDBacksplashSegments(sinkWall(), openings, ROOM);
    expect(covers(segments, 54, 90, 36, 42)).toBe(true);
    expect(touches(segments, 54, 90, 42, 96)).toBe(false);
  });

  it.each<BacksplashExtentMode>(["uppers", "bases"])("fills the area above the SB36 in the %s extent mode", (extent) => {
    const placed = sinkWall({ height: 15, code: "W3615" }, true).filter((cabinet) => cabinet.uid !== "u-right-2");
    const segments = threeDBacksplashSegments(placed, [], ROOM, "standard", 0, extent);
    expect(covers(segments, 54, 90, 36, 69)).toBe(true);
    expect(touches(segments, 54, 90, 69, 96)).toBe(false);
    // The extent choice still decides how far the run goes past the last upper (no raise out there).
    const end = Math.max(...on(segments).map((segment) => segment.end));
    expect(end).toBe(extent === "bases" ? 144 : 114);
    expect(touches(segments, 114, 144, 54, 96)).toBe(false);
  });

  it("bills the extra tile: 36 x 15 in. above the SB36 adds 3.75 sq ft to the takeoff", () => {
    const normal = threeDBacksplashTakeoffSqFt(threeDRenderedBacksplashSegments(sinkWall({ height: 30, code: "W3630" }), [], ROOM));
    const short = threeDBacksplashTakeoffSqFt(threeDRenderedBacksplashSegments(sinkWall(), [], ROOM));
    expect(normal).toBe(18);
    expect(short).toBe(21.8);
  });

  it("leaves the full-height mode on its own rule (tile to the ceiling around the cabinets)", () => {
    const segments = threeDBacksplashSegments(sinkWall(), [], ROOM, "full-height");
    expect(covers(segments, 54, 90, 36, 69)).toBe(true);
    expect(touches(segments, 54, 90, 69, 84)).toBe(false);
    expect(covers(segments, 54, 90, 84, 96)).toBe(true);
  });

  it("draws the same raised tile in the elevation view", () => {
    const markup = renderToStaticMarkup(
      createElement(LanguageProvider, null, createElement(ElevationView, {
        room: ROOM, cabinets: sinkWall(), selectedUid: null, onSelect: () => undefined, wall: "back", backsplashMaterialId: "white-subway",
      })),
    );
    // 4 px per inch: SB36 from 54 to 90 in., tile from 36 in. up to the 69 in. upper bottom.
    expect(markup).toMatch(/data-testid="elevation-backsplash-segment"[^>]*left:216px;width:144px;bottom:144px;height:132px/);
    // The neighbours keep the 18-inch field.
    expect(markup).toMatch(/data-testid="elevation-backsplash-segment"[^>]*left:0;width:216px;bottom:144px;height:72px/);
  });
});
