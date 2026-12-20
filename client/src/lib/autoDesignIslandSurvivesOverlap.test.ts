import { afterEach, describe, expect, it } from "vitest";
import live from "@/lib/__fixtures__/live390009.json";
import {
  planAutoDesignIsland,
  seatAutoDesignIslandRun,
  setAutoDesignIslandOptions,
  type AutoDesignIslandPoolRow,
} from "./autoDesignIsland";
import {
  cabinetCollisionDetail,
  removeOverlappingPlacements,
  type PlacedCabinet,
  type RoomData,
} from "./design";

/**
 * Missing Auto Design island (Dec 19 2026): the island outline showed on the
 * floor with no island cabinets. Every seated island cabinet carried
 * wallId "top" + wallOffset 0, so the same-wall-run collision compared it by
 * wall offset with the back-wall run, and the overlap cleanup deleted every
 * island cabinet right after the build.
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
const makeUid = () => "surv-" + (++uid);

function seatFor(roomWidthIn: number, roomDepthIn: number, extra: { cooktop?: boolean; bothSides?: boolean } = {}) {
  const plan = planAutoDesignIsland({
    roomWidthIn, roomDepthIn, perimeterDepthIn: 24,
    selectedRunWidthsIn: pool.flatMap((row) => (row.placement === "base" && Number(row.width) > 0 ? [Number(row.width)] : [])),
    cooktop: extra.cooktop, bothSides: extra.bothSides,
  });
  if (!plan.ok) throw new Error(plan.reason);
  return { plan, seat: seatAutoDesignIslandRun({ plan, pool, makeUid }) };
}

/** A back-wall (top) base run, the way the measured build seats it: wallId "top" with real wall offsets. */
function backWallRun(roomWidthIn: number): PlacedCabinet[] {
  const row = pool.find((candidate) => candidate.masterCode === "B36") ?? pool.find((candidate) => Number(candidate.width) === 36)!;
  const pieces: PlacedCabinet[] = [];
  let offset = 0;
  let index = 0;
  while (offset + 36 <= roomWidthIn) {
    pieces.push({
      ...(row as object),
      uid: "wall-" + (++index),
      placement: "base",
      x: offset, y: 0, width: 36, depth: 24, height: 34.5, rotation: 0,
      wallId: "top", wallOffset: offset,
    } as unknown as PlacedCabinet);
    offset += 36;
  }
  return pieces;
}

afterEach(() => setAutoDesignIslandOptions(null));

describe("Auto Design island cabinets survive the overlap cleanup", () => {
  const cases: { name: string; room: [number, number]; extra: { cooktop?: boolean; bothSides?: boolean }; faces: string[]; cooktop: boolean }[] = [
    { name: "single-sided island", room: [168, 144], extra: { bothSides: false }, faces: ["front"], cooktop: false },
    { name: "back-to-back island", room: [144, 168], extra: { bothSides: true }, faces: ["front", "back"], cooktop: false },
    { name: "island with a cooktop", room: [168, 144], extra: { bothSides: false, cooktop: true }, faces: ["front"], cooktop: true },
    { name: "back-to-back island with a cooktop", room: [168, 192], extra: { bothSides: true, cooktop: true }, faces: ["front", "back"], cooktop: true },
  ];

  for (const c of cases) {
    it(c.name + ": every island cabinet (and the cooktop) and every back-wall cabinet stays", () => {
      const [width, depth] = c.room;
      const room: RoomData = { width, depth, ceilingHeight: 96 } as RoomData;
      const { plan, seat } = seatFor(width, depth, c.extra);
      expect(plan.faces).toEqual(c.faces);
      expect(seat.cabinets.length).toBeGreaterThanOrEqual(2);
      const cooktops = seat.cabinets.filter((cabinet) => cabinet.masterCode === "COOKTOP");
      expect(cooktops.length).toBe(c.cooktop ? 1 : 0);

      // Island cabinets carry no wall-run identity.
      for (const cabinet of seat.cabinets) {
        expect(cabinet.islandFace).toBeTruthy();
        expect(cabinet.wallId ?? null).toBeNull();
        expect(cabinet.wallOffset ?? null).toBeNull();
      }

      const perimeter = backWallRun(width);
      expect(perimeter.length).toBeGreaterThan(0);
      const result = removeOverlappingPlacements([...perimeter, ...seat.cabinets], room);
      const kept = new Set(result.placed.map((cabinet) => cabinet.uid));
      for (const cabinet of seat.cabinets) expect(kept.has(cabinet.uid), cabinet.masterCode + " " + cabinet.uid).toBe(true);
      for (const cabinet of perimeter) expect(kept.has(cabinet.uid), cabinet.masterCode + " " + cabinet.uid).toBe(true);
      expect(result.rejected).toHaveLength(0);
    });
  }

  it("a saved plan whose island cabinets still carry a stray wallId/wallOffset keeps its island", () => {
    const room: RoomData = { width: 168, depth: 192, ceilingHeight: 96 } as RoomData;
    const { seat } = seatFor(168, 192, { bothSides: true, cooktop: true });
    const saved = seat.cabinets.map((cabinet) => ({ ...cabinet, wallId: "top", wallOffset: 0 }) as PlacedCabinet);
    const perimeter = backWallRun(168);
    const result = removeOverlappingPlacements([...perimeter, ...saved], room);
    const kept = new Set(result.placed.map((cabinet) => cabinet.uid));
    for (const cabinet of saved) expect(kept.has(cabinet.uid), cabinet.masterCode + " " + cabinet.uid).toBe(true);
    for (const cabinet of perimeter) expect(kept.has(cabinet.uid)).toBe(true);
  });
});

describe("genuine floor overlaps involving island cabinets are still detected", () => {
  it("two island cabinets stacked on the same island spot collide", () => {
    const { seat } = seatFor(168, 144, { bothSides: false });
    const [first] = seat.cabinets;
    const duplicate = { ...first, uid: "dup-" + first.uid } as PlacedCabinet;
    expect(cabinetCollisionDetail(duplicate, [first])).not.toBeNull();
    const room: RoomData = { width: 168, depth: 144, ceilingHeight: 96 } as RoomData;
    const result = removeOverlappingPlacements([first, duplicate], room);
    expect(result.placed).toHaveLength(1);
    expect(result.rejected.map((cabinet) => cabinet.uid)).toEqual([duplicate.uid]);
  });

  it("an island cabinet pushed into a back-wall cabinet collides by its real footprint", () => {
    const { seat } = seatFor(168, 144, { bothSides: false });
    const [first] = seat.cabinets;
    const perimeter = backWallRun(168);
    const wallCabinet = perimeter.find((cabinet) => first.x >= cabinet.x && first.x < cabinet.x + cabinet.width) ?? perimeter[1];
    const intruder = { ...first, uid: "intruder", x: wallCabinet.x + 6, y: 0 } as PlacedCabinet;
    expect(cabinetCollisionDetail(intruder, perimeter)).not.toBeNull();
    const room: RoomData = { width: 168, depth: 144, ceilingHeight: 96 } as RoomData;
    const result = removeOverlappingPlacements([...perimeter, intruder], room);
    expect(result.rejected.map((cabinet) => cabinet.uid)).toEqual(["intruder"]);
    expect(result.placed).toHaveLength(perimeter.length);
  });

  it("back-to-back island cabinets that really overlap (front pushed into the back row) collide", () => {
    const { seat } = seatFor(144, 168, { bothSides: true });
    const front = seat.cabinets.find((cabinet) => cabinet.islandFace === "front")!;
    const back = seat.cabinets.find((cabinet) => cabinet.islandFace === "back" && cabinet.x < front.x + front.width && front.x < cabinet.x + cabinet.width)!;
    expect(back).toBeTruthy();
    // Touching backs are fine.
    expect(cabinetCollisionDetail(front, [back])).toBeNull();
    const pushed = { ...front, uid: "pushed", y: front.y - 6 } as PlacedCabinet;
    expect(cabinetCollisionDetail(pushed, [back])).not.toBeNull();
  });
});
