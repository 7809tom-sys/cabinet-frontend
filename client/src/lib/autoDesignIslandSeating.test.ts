import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import live from "@/lib/__fixtures__/live390009.json";
import {
  AUTO_DESIGN_ISLAND_STOOL_UID_PREFIX,
  planAutoDesignIsland,
  seatAutoDesignIslandRun,
  setAutoDesignIslandOptions,
  type AutoDesignIslandPoolRow,
} from "./autoDesignIsland";
import { islandCountertopRects } from "./islandScene";
import { removeOverlappingPlacements, type PlacedCabinet, type RoomData } from "./design";

/**
 * Island seating (Tom, Dec 19 2026: "needs seating too"). A single-sided Auto
 * Design island puts its base cabinets on the back face, doors toward the sink
 * wall, runs the counter 12 in past the cabinets on the open front side, and
 * lines bar stools up under that overhang. Back-to-back islands are unchanged.
 */

type FixtureRow = Record<string, unknown> & { id: number; masterCode: string; placementType?: string | null };
const fixture = live as unknown as Record<string, FixtureRow[]>;
const pool: AutoDesignIslandPoolRow[] = (fixture.base ?? []).map((row) => ({
  ...(row as object),
  id: row.id,
  masterCode: row.masterCode,
  placement: row.placementType === "vanity" ? "base" : (row.placementType as string) ?? "base",
}));

let uid = 0;
const makeUid = () => "seat-" + (++uid);

function seatFor(roomWidthIn: number, roomDepthIn: number, extra: { cooktop?: boolean; bothSides?: boolean } = {}) {
  const plan = planAutoDesignIsland({
    roomWidthIn, roomDepthIn, perimeterDepthIn: 24,
    selectedRunWidthsIn: pool.flatMap((row) => (row.placement === "base" && Number(row.width) > 0 ? [Number(row.width)] : [])),
    cooktop: extra.cooktop, bothSides: extra.bothSides,
  });
  if (!plan.ok) throw new Error(plan.reason);
  return { plan, seat: seatAutoDesignIslandRun({ plan, pool, makeUid }) };
}

function backWallRun(roomWidthIn: number): PlacedCabinet[] {
  const row = pool.find((candidate) => candidate.masterCode === "B36") ?? pool.find((candidate) => Number(candidate.width) === 36)!;
  const pieces: PlacedCabinet[] = [];
  let offset = 0;
  while (offset + 36 <= roomWidthIn) {
    pieces.push({
      ...(row as object),
      uid: "wall-" + offset,
      placement: "base",
      x: offset, y: 0, width: 36, depth: 24, height: 34.5, rotation: 0,
      wallId: "top", wallOffset: offset,
    } as unknown as PlacedCabinet);
    offset += 36;
  }
  return pieces;
}

afterEach(() => setAutoDesignIslandOptions(null));

describe("single-sided Auto Design island gets seating on the open side", () => {
  it("Tom's 144 x 144 L kitchen: B18 + B42 on the back face, 12 in overhang on the open front, two bar stools", () => {
    const { seat } = seatFor(144, 144);
    expect(seat.cabinets.map((cabinet) => cabinet.masterCode)).toEqual(["B18", "B42"]);
    expect(seat.zone.x).toBe(42);
    expect(seat.zone.y).toBe(66);
    expect(seat.zone.width).toBe(60);
    expect(seat.zone.depth).toBe(24);

    // Cabinets on the back face: rotation 180, doors toward the top (sink) wall.
    for (const cabinet of seat.cabinets) {
      expect(cabinet.islandFace).toBe("back");
      expect(cabinet.rotation).toBe(180);
      expect(cabinet.y).toBeCloseTo(seat.zone.y, 3);
    }

    // 12 in seating overhang on the open front (bottom) side, 1.5 in reveal elsewhere.
    expect(seat.zone.countertopWidth).toBe(63);
    expect(seat.zone.countertopDepth).toBe(37.5);
    expect(seat.zone.countertopOffsetY).toBe(5.25);
    const slabs = islandCountertopRects(seat.zone, seat.cabinets);
    expect(slabs).toHaveLength(1);
    const slab = slabs[0]!;
    expect(slab.x).toBeCloseTo(40.5, 3); // 1.5 in left reveal
    expect(slab.x + slab.width).toBeCloseTo(103.5, 3); // 1.5 in right reveal
    expect(slab.y).toBeCloseTo(64.5, 3); // 1.5 in reveal behind the doors
    expect(slab.y + slab.depth).toBeCloseTo(102, 3); // 12 in past the cabinet backs at y = 90

    // Two bar stools, centred along the 60 in island, tucked under the overhang.
    expect(seat.furniture).toHaveLength(2);
    for (const stool of seat.furniture) {
      expect(stool.uid.startsWith(AUTO_DESIGN_ISLAND_STOOL_UID_PREFIX)).toBe(true);
      expect(stool.defId).toBe("stool-bar");
      expect(stool.y).toBeCloseTo(88, 3); // centre at 95 = 90 + 12 - 7
      expect(stool.y + 14).toBeCloseTo(slab.y + slab.depth, 3);
      expect(stool.y + 14).toBeLessThan(144);
    }
    const centres = seat.furniture.map((stool) => stool.x + 7).sort((a, b) => a - b);
    expect(centres[0]).toBeCloseTo(60, 3);
    expect(centres[1]).toBeCloseTo(84, 3);
  });

  it("the flipped island cabinets and the back-wall run all survive the overlap cleanup", () => {
    const room: RoomData = { width: 144, depth: 144, ceilingHeight: 96 } as RoomData;
    const { seat } = seatFor(144, 144);
    const perimeter = backWallRun(144);
    const result = removeOverlappingPlacements([...perimeter, ...seat.cabinets], room);
    const kept = new Set(result.placed.map((cabinet) => cabinet.uid));
    for (const cabinet of [...perimeter, ...seat.cabinets]) expect(kept.has(cabinet.uid), cabinet.masterCode).toBe(true);
    expect(result.rejected).toHaveLength(0);
  });

  it("a single-sided island with a cooktop puts the cooktop base on the back face and keeps stools off the cooktop", () => {
    const { seat } = seatFor(168, 144, { bothSides: false, cooktop: true });
    const boxes = seat.cabinets.filter((cabinet) => cabinet.placement !== "appliance");
    expect(boxes.every((cabinet) => cabinet.islandFace === "back" && cabinet.rotation === 180)).toBe(true);
    const top = seat.cabinets.find((cabinet) => cabinet.masterCode === "COOKTOP")!;
    expect(top).toBeTruthy();
    expect(top.islandFace).toBe("back");
    expect(seat.zone.countertopDepth).toBe(37.5);
    for (const stool of seat.furniture) {
      const centre = stool.x + 7;
      expect(centre >= top.x - 1 && centre <= top.x + top.width + 1).toBe(false);
    }
    const room: RoomData = { width: 168, depth: 144, ceilingHeight: 96 } as RoomData;
    const result = removeOverlappingPlacements([...backWallRun(168), ...seat.cabinets], room);
    expect(result.rejected).toHaveLength(0);
  });

  it("asking for one side only on a deep room still seats the back face with seating", () => {
    const { seat } = seatFor(144, 168, { bothSides: false });
    expect(seat.cabinets.every((cabinet) => cabinet.islandFace === "back")).toBe(true);
    expect(seat.zone.countertopDepth).toBe(37.5);
    expect(seat.furniture.length).toBeGreaterThan(0);
  });
});

describe("back-to-back Auto Design islands stay as they were", () => {
  for (const extra of [{ bothSides: true }, { bothSides: true, cooktop: true }]) {
    it("144 x 168 back-to-back" + (extra.cooktop ? " with cooktop" : "") + ": cabinets on both faces, no seating overhang, no stools", () => {
      const { plan, seat } = seatFor(144, 168, extra);
      expect(plan.faces).toEqual(["front", "back"]);
      expect(seat.cabinets.some((cabinet) => cabinet.islandFace === "front")).toBe(true);
      expect(seat.cabinets.some((cabinet) => cabinet.islandFace === "back")).toBe(true);
      expect(seat.zone.countertopDepth ?? null).toBeNull();
      expect(seat.zone.countertopWidth ?? null).toBeNull();
      expect(seat.furniture).toHaveLength(0);
    });
  }
});

describe("DesignTool wires the island bar stools into furniture", () => {
  it("adds the seated island stools and replaces earlier island stools on a new build", () => {
    const source = readFileSync(new URL("../pages/DesignTool.tsx", import.meta.url), "utf8");
    const start = source.indexOf("const islandSeat = seatAutoDesignIslandRun(");
    expect(start).toBeGreaterThan(0);
    const block = source.slice(start, start + 1200);
    expect(block).toContain("islandSeat.furniture");
    expect(block).toContain("AUTO_DESIGN_ISLAND_STOOL_UID_PREFIX");
    expect(source).toContain("AUTO_DESIGN_ISLAND_STOOL_UID_PREFIX, planAutoDesignIsland, seatAutoDesignIslandRun");
  });
});
