/**
 * NEC 210.52(C) countertop electrical planning.
 *
 * This is a planning layer, not an electrical design or a permit drawing. It
 * applies the 2023 NEC geometry to the finished cabinets, counter runs, wall
 * openings, and islands/peninsulas already in a kitchen plan so the designer
 * can draw code-aware receptacle plates without asking the customer to place
 * them manually.
 *
 * 2023 NEC rules implemented here:
 *  - 210.52(C)(1): each wall countertop space 12 in or wider gets receptacle
 *    outlet(s) so no point along the wall line is more than 24 in horizontally
 *    from one.
 *  - 210.52(C)(3): each receptacle is on or above the countertop, not more than
 *    20 in above it. The standard position here is 10 in above the finished
 *    countertop, with a lower fallback where a window or upper cabinet occupies
 *    the wall.
 *  - 210.52(C)(2): island and peninsular receptacles are optional in the 2023
 *    NEC. Where the plan does not provide one, this layer reserves a future
 *    in-counter receptacle location (an electrical provision) instead.
 *
 * GFCI/AFCI protection, the two required small-appliance branch circuits, box
 * fill, and any local amendments remain the licensed electrician's scope.
 */
import {
  STD,
  bearsCountertop,
  cabinetRestsOnRealWall,
  cabinetWall,
  countertopSurfaces,
  countertopSurfacePlanPolygon,
  elevationBox,
  isOnIsland,
  isRangeOrCooktop,
  isSinkBaseCabinet,
  peninsulaRootRunId,
  roomWallRunFrames,
  wallRunAlongAtPoint,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  type IslandZone,
  type PlacedCabinet,
  type PonyWall,
  type RoomData,
  type SinkFixture,
  type WallOpening,
} from "./design";

/** Geometry values from NEC 210.52(C) and the standard drawn plate. */
export const NEC_210_52_C = {
  minCountertopWidthIn: 12,
  maxReceptacleReachIn: 24,
  maxReceptacleSpacingIn: 48,
  maxHeightAboveCountertopIn: 20,
  standardHeightAboveCountertopIn: 10,
  plateWidthIn: 2.75,
  plateHeightIn: 4.5,
} as const;

const PLATE_CLEARANCE_IN = 0.25;
const COUNTERTOP_PLATE_CLEARANCE_IN = 0.5;
const MERGE_GAP_IN = 0.5;
const HEIGHT_SEARCH_STEP_IN = 0.25;

type Interval = { start: number; end: number };

/** A required wall-counter receptacle, in the owning wall run's coordinates. */
export type ElectricalOutlet = {
  id: string;
  kind: "countertop-receptacle";
  wallId: string;
  /** Centerline distance from the wall run's physical start, in inches. */
  alongIn: number;
  /** Centerline above finished floor, in inches. */
  centerHeightIn: number;
  countertopHeightIn: number;
  spaceId: string;
};

/**
 * A reserved future receptacle location for an island or peninsula. It is
 * deliberately not an installed outlet: the 2023 NEC requires electrical
 * provisions, not a receptacle, for these countertops.
 */
export type ElectricalProvision = {
  id: string;
  kind: "future-receptacle-provision";
  ownerKind: "island" | "peninsula";
  ownerId: string;
  /** Plan center in room inches. */
  x: number;
  y: number;
  countertopHeightIn: number;
};

export type ElectricalCountertopSpace = {
  id: string;
  wallId: string;
  startIn: number;
  endIn: number;
  widthIn: number;
  outletCount: number;
};

export type ElectricalPlan = {
  /** The code edition whose countertop geometry was applied. */
  code: "NEC 210.52(C) (2023)";
  outlets: ElectricalOutlet[];
  provisions: ElectricalProvision[];
  spaces: ElectricalCountertopSpace[];
  warnings: string[];
};

type ObstacleRect = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

function clipInterval(start: number, end: number, frameStart: number, frameEnd: number): Interval | null {
  const clippedStart = Math.max(frameStart, start);
  const clippedEnd = Math.min(frameEnd, end);
  return clippedEnd - clippedStart > 0.001 ? { start: clippedStart, end: clippedEnd } : null;
}

function mergeIntervals(intervals: readonly Interval[], gap = MERGE_GAP_IN): Interval[] {
  const sorted = [...intervals].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const previous = merged[merged.length - 1];
    if (previous && interval.start <= previous.end + gap) {
      previous.end = Math.max(previous.end, interval.end);
    } else {
      merged.push({ ...interval });
    }
  }
  return merged;
}

function subtractIntervals(intervals: readonly Interval[], removals: readonly Interval[]): Interval[] {
  if (removals.length === 0) return intervals.map((interval) => ({ ...interval }));
  const mergedRemovals = mergeIntervals(removals, 0);
  const result: Interval[] = [];
  for (const interval of intervals) {
    let cursor = interval.start;
    for (const removal of mergedRemovals) {
      if (removal.end <= cursor) continue;
      if (removal.start >= interval.end) break;
      if (removal.start > cursor) result.push({ start: cursor, end: Math.min(removal.start, interval.end) });
      cursor = Math.max(cursor, removal.end);
      if (cursor >= interval.end) break;
    }
    if (cursor < interval.end) result.push({ start: cursor, end: interval.end });
  }
  return result.filter((interval) => interval.end - interval.start > 0.001);
}

/**
 * The required count for one continuous qualifying wall countertop space.
 * A single outlet covers 48 in of wall (24 in each way); additional outlets
 * add at most another 48 in of reach. Two outlets can therefore cover up to
 * 96 in, not merely 48 in plus their own spacing.
 */
export function requiredReceptacleCount(spaceWidthIn: number): number {
  if (!Number.isFinite(spaceWidthIn) || spaceWidthIn < NEC_210_52_C.minCountertopWidthIn) return 0;
  return Math.max(1, Math.ceil((spaceWidthIn - 0.001) / NEC_210_52_C.maxReceptacleSpacingIn));
}

function placementPositions(startIn: number, endIn: number, count: number): number[] {
  const width = endIn - startIn;
  return Array.from({ length: count }, (_, index) => startIn + (width * (index + 0.5)) / count);
}

/** Stable eighth-inch key for readable ids (the renderer position stays exact). */
function stableWallCoordinate(value: number): string {
  return Math.round(value * 8).toString(36);
}

function wallCountertopRuns(
  room: RoomData,
  placed: readonly PlacedCabinet[],
  island: IslandZone | null,
): Map<string, { frame: NonNullable<ReturnType<typeof wallRunFrame>>; intervals: Interval[] }> {
  const runs = new Map<string, { frame: NonNullable<ReturnType<typeof wallRunFrame>>; intervals: Interval[] }>();
  for (const frame of roomWallRunFrames(room)) {
    if (frame.kind === "peninsula") continue;
    runs.set(frame.id, { frame, intervals: [] });
  }
  for (const cabinet of placed) {
    if (!bearsCountertop(cabinet)) continue;
    if (island && isOnIsland(cabinet, island)) continue;
    if (!cabinetRestsOnRealWall(cabinet, room)) continue;
    const wallId = cabinetWall(cabinet, room);
    const run = runs.get(wallId);
    if (!run) continue;
    const start = wallRunOffset(cabinet, wallId, room);
    const span = wallRunSpan(cabinet, wallId, room);
    if (!Number.isFinite(start) || !Number.isFinite(span) || span <= 0) continue;
    const clipped = clipInterval(start, start + span, run.frame.runStart, run.frame.runEnd);
    if (clipped) run.intervals.push(clipped);
  }
  for (const run of Array.from(runs.values())) {
    run.intervals = mergeIntervals(run.intervals);
  }
  return runs;
}

function wallObstructions(
  room: RoomData,
  placed: readonly PlacedCabinet[],
  sinks: readonly SinkFixture[],
  island: IslandZone | null,
): Map<string, Interval[]> {
  const blockers = new Map<string, Interval[]>();
  const add = (cabinet: PlacedCabinet) => {
    if (!cabinetRestsOnRealWall(cabinet, room)) return;
    const wallId = cabinetWall(cabinet, room);
    const start = wallRunOffset(cabinet, wallId, room);
    const span = wallRunSpan(cabinet, wallId, room);
    if (!Number.isFinite(start) || !Number.isFinite(span) || span <= 0) return;
    const intervals = blockers.get(wallId) ?? [];
    intervals.push({ start, end: start + span });
    blockers.set(wallId, intervals);
  };
  for (const cabinet of placed) {
    if (isRangeOrCooktop(cabinet) || cabinet.applianceRole === "countertop-opening") {
      add(cabinet);
    }
  }
  // The exception is measured to the sink basin itself, not to the full sink
  // base. Removing the whole base would erase the narrow counter shoulders and
  // could undercount a space that is just over 48 in wide.
  for (const sink of sinks) {
    const base = sink.cabinetUid
      ? placed.find((cabinet) => cabinet.uid === sink.cabinetUid) ?? null
      : null;
    if (base && !cabinetRestsOnRealWall(base, room)) continue;
    const center = { x: sink.x + sink.width / 2, y: sink.y + sink.depth / 2 };
    if (!base && island
      && center.x >= island.x && center.x <= island.x + island.width
      && center.y >= island.y && center.y <= island.y + island.depth) continue;
    const wallId = base ? cabinetWall(base, room) : sink.wallSide;
    if (!wallId) continue;
    const frame = wallRunFrame(wallId, room);
    if (!frame || frame.kind === "peninsula") continue;
    const rotation = ((Number(sink.planRotation) || 0) * Math.PI) / 180;
    const halfWidth = Math.max(0, sink.width) / 2;
    const halfDepth = Math.max(0, sink.depth) / 2;
    const corners = [
      { x: -halfWidth, y: -halfDepth },
      { x: halfWidth, y: -halfDepth },
      { x: halfWidth, y: halfDepth },
      { x: -halfWidth, y: halfDepth },
    ].map((corner) => ({
      x: center.x + corner.x * Math.cos(rotation) - corner.y * Math.sin(rotation),
      y: center.y + corner.x * Math.sin(rotation) + corner.y * Math.cos(rotation),
    }));
    const along = corners.map((corner) => wallRunAlongAtPoint(frame, corner));
    const start = Math.min(...along);
    const end = Math.max(...along);
    if (end - start <= 0.001) continue;
    const intervals = blockers.get(wallId) ?? [];
    intervals.push({ start, end });
    blockers.set(wallId, intervals);
  }
  return blockers;
}

function openingBlocksOutlet(
  opening: WallOpening,
  wallId: string,
  centerAlongIn: number,
  centerHeightIn: number,
): boolean {
  if (opening.side !== wallId) return false;
  const left = centerAlongIn - NEC_210_52_C.plateWidthIn / 2 - PLATE_CLEARANCE_IN;
  const right = centerAlongIn + NEC_210_52_C.plateWidthIn / 2 + PLATE_CLEARANCE_IN;
  const bottom = centerHeightIn - NEC_210_52_C.plateHeightIn / 2 - PLATE_CLEARANCE_IN;
  const top = centerHeightIn + NEC_210_52_C.plateHeightIn / 2 + PLATE_CLEARANCE_IN;
  return (
    opening.offset < right
    && opening.offset + opening.width > left
    && opening.sill < top
    && opening.sill + opening.height > bottom
  );
}

type UpperObstruction = {
  start: number;
  end: number;
  bottom: number;
  top: number;
};

function upperObstructions(
  room: RoomData,
  placed: readonly PlacedCabinet[],
  island: IslandZone | null,
  wallId: string,
  countertopHeightIn: number,
): UpperObstruction[] {
  const result: UpperObstruction[] = [];
  for (const cabinet of placed) {
    if (island && isOnIsland(cabinet, island)) continue;
    if (!cabinetRestsOnRealWall(cabinet, room)) continue;
    if (cabinetWall(cabinet, room) !== wallId) continue;
    const box = elevationBox(cabinet, room);
    // A base-run box ends at or below the countertop. Everything that starts
    // near or above the finished top can occupy the receptacle wall band (an
    // upper, hood, microwave, or a low wall cabinet sitting on the counter).
    if (box.bottom + box.height <= countertopHeightIn + 0.25) continue;
    if (box.bottom >= countertopHeightIn + NEC_210_52_C.maxHeightAboveCountertopIn) continue;
    const start = wallRunOffset(cabinet, wallId, room);
    const span = wallRunSpan(cabinet, wallId, room);
    if (!Number.isFinite(start) || !Number.isFinite(span) || span <= 0) continue;
    result.push({ start, end: start + span, bottom: box.bottom, top: box.bottom + box.height });
  }
  return result;
}

function heightIsClear(
  centerAlongIn: number,
  centerHeightIn: number,
  openings: readonly WallOpening[],
  uppers: readonly UpperObstruction[],
  wallId: string,
): boolean {
  if (openings.some((opening) => openingBlocksOutlet(opening, wallId, centerAlongIn, centerHeightIn))) return false;
  const left = centerAlongIn - NEC_210_52_C.plateWidthIn / 2 - PLATE_CLEARANCE_IN;
  const right = centerAlongIn + NEC_210_52_C.plateWidthIn / 2 + PLATE_CLEARANCE_IN;
  const bottom = centerHeightIn - NEC_210_52_C.plateHeightIn / 2 - PLATE_CLEARANCE_IN;
  const top = centerHeightIn + NEC_210_52_C.plateHeightIn / 2 + PLATE_CLEARANCE_IN;
  return !uppers.some((upper) => upper.start < right && upper.end > left && upper.bottom < top && upper.top > bottom);
}

function chooseOutletCenterHeight(args: {
  wallId: string;
  centerAlongIn: number;
  countertopHeightIn: number;
  openings: readonly WallOpening[];
  uppers: readonly UpperObstruction[];
}): { centerHeightIn: number; adjusted: boolean } {
  const preferred = args.countertopHeightIn + NEC_210_52_C.standardHeightAboveCountertopIn;
  const lowest = args.countertopHeightIn + NEC_210_52_C.plateHeightIn / 2 + COUNTERTOP_PLATE_CLEARANCE_IN;
  const highest = args.countertopHeightIn
    + NEC_210_52_C.maxHeightAboveCountertopIn
    - NEC_210_52_C.plateHeightIn / 2
    - PLATE_CLEARANCE_IN;
  const candidates: number[] = [];
  for (let height = lowest; height <= highest + 0.001; height += HEIGHT_SEARCH_STEP_IN) {
    candidates.push(Math.round(height * 1000) / 1000);
  }
  // Prefer the standard 10 in position, then the nearest position above or
  // below it that does not cut through a window, door, upper cabinet, or hood.
  candidates.sort((left, right) => Math.abs(left - preferred) - Math.abs(right - preferred));
  const clear = candidates.find((height) => heightIsClear(
    args.centerAlongIn,
    height,
    args.openings,
    args.uppers,
    args.wallId,
  ));
  return {
    centerHeightIn: clear ?? Math.min(highest, Math.max(lowest, preferred)),
    adjusted: clear !== preferred,
  };
}

function pointInPolygon(point: { x: number; y: number }, polygon: readonly { x: number; y: number }[]): boolean {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index++) {
    const currentPoint = polygon[index]!;
    const previousPoint = polygon[previous]!;
    const crosses = (currentPoint.y > point.y) !== (previousPoint.y > point.y);
    if (crosses) {
      const xAtPoint = ((previousPoint.x - currentPoint.x) * (point.y - currentPoint.y))
        / (previousPoint.y - currentPoint.y)
        + currentPoint.x;
      if (point.x < xAtPoint) inside = !inside;
    }
  }
  return inside;
}

function pointInsideWithMargin(
  point: { x: number; y: number },
  polygon: readonly { x: number; y: number }[],
  marginIn: number,
): boolean {
  if (!pointInPolygon(point, polygon)) return false;
  if (marginIn <= 0) return true;
  for (let index = 0; index < 8; index += 1) {
    const angle = (Math.PI * 2 * index) / 8;
    if (!pointInPolygon({
      x: point.x + Math.cos(angle) * marginIn,
      y: point.y + Math.sin(angle) * marginIn,
    }, polygon)) return false;
  }
  return true;
}

function polygonCentroid(polygon: readonly { x: number; y: number }[]): { x: number; y: number } {
  const average = polygon.reduce((sum, point) => ({ x: sum.x + point.x, y: sum.y + point.y }), { x: 0, y: 0 });
  return { x: average.x / Math.max(1, polygon.length), y: average.y / Math.max(1, polygon.length) };
}

function polygonArea(polygon: readonly { x: number; y: number }[]): number {
  return Math.abs(polygon.reduce((sum, point, index) => {
    const next = polygon[(index + 1) % polygon.length]!;
    return sum + point.x * next.y - next.x * point.y;
  }, 0)) / 2;
}

function provisionObstacleRects(
  placed: readonly PlacedCabinet[],
  sinks: readonly SinkFixture[],
): ObstacleRect[] {
  const rectangles: ObstacleRect[] = [];
  const addRect = (x: number, y: number, width: number, depth: number) => {
    if (![x, y, width, depth].every(Number.isFinite) || width <= 0 || depth <= 0) return;
    const pad = 2;
    rectangles.push({ minX: x - pad, maxX: x + width + pad, minY: y - pad, maxY: y + depth + pad });
  };
  for (const cabinet of placed) {
    if (!isSinkBaseCabinet(cabinet) && !isRangeOrCooktop(cabinet)) continue;
    const footprint = placedFootprintForElectrical(cabinet);
    addRect(cabinet.x, cabinet.y, footprint.w, footprint.d);
  }
  for (const sink of sinks) addRect(sink.x, sink.y, sink.width, sink.depth);
  return rectangles;
}

/** Local copy to keep the engine's plan footprint use explicit and testable. */
function placedFootprintForElectrical(cabinet: PlacedCabinet): { w: number; d: number } {
  const rotation = ((Number(cabinet.rotation) % 360) + 360) % 360;
  const width = Math.max(0, Number(cabinet.width) || 0);
  const depth = Math.max(0, Number(cabinet.depth) || 0);
  return rotation === 90 || rotation === 270 ? { w: depth, d: width } : { w: width, d: depth };
}

function pointInObstacleRect(point: { x: number; y: number }, rect: ObstacleRect): boolean {
  return point.x >= rect.minX && point.x <= rect.maxX && point.y >= rect.minY && point.y <= rect.maxY;
}

function findProvisionPoint(
  polygon: readonly { x: number; y: number }[],
  obstacles: readonly ObstacleRect[],
): { x: number; y: number } | null {
  if (polygon.length < 3) return null;
  const xs = polygon.map((point) => point.x);
  const ys = polygon.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const center = polygonCentroid(polygon);
  const candidates: Array<{ x: number; y: number; distance: number }> = [];
  const step = 3;
  for (const margin of [3, 1.5, 0]) {
    if (margin === 3) candidates.length = 0;
    for (let y = minY + margin; y <= maxY - margin + 0.001; y += step) {
      for (let x = minX + margin; x <= maxX - margin + 0.001; x += step) {
        const point = { x, y };
        if (!pointInsideWithMargin(point, polygon, margin)) continue;
        if (obstacles.some((obstacle) => pointInObstacleRect(point, obstacle))) continue;
        candidates.push({
          x,
          y,
          distance: (x - center.x) ** 2 + (y - center.y) ** 2,
        });
      }
    }
    if (candidates.length > 0) break;
  }
  if (candidates.length > 0) {
    candidates.sort((left, right) => left.distance - right.distance || left.y - right.y || left.x - right.x);
    const chosen = candidates[0]!;
    return { x: chosen.x, y: chosen.y };
  }
  return pointInPolygon(center, polygon) ? center : null;
}

function largestProvisionSurfacesByOwner(
  surfaces: ReturnType<typeof countertopSurfaces>,
  room: RoomData,
): Map<string, { ownerKind: "island" | "peninsula"; ownerId: string; surface: (typeof surfaces)[number] }> {
  const selected = new Map<string, { ownerKind: "island" | "peninsula"; ownerId: string; surface: (typeof surfaces)[number] }>();
  for (const surface of surfaces) {
    if (surface.raisedBar) continue;
    let ownerKind: "island" | "peninsula";
    let ownerId: string;
    if (surface.kind === "island") {
      ownerKind = "island";
      ownerId = "island";
    } else {
      const runIds = surface.peninsulaRunIds?.length
        ? surface.peninsulaRunIds
        : surface.peninsulaRunId ? [surface.peninsulaRunId] : [];
      if (runIds.length === 0) continue;
      const run = (room.peninsulaRuns ?? []).find((candidate) => runIds.includes(candidate.id));
      if (!run) continue;
      ownerKind = "peninsula";
      ownerId = peninsulaRootRunId(run, room);
    }
    const key = `${ownerKind}:${ownerId}`;
    const polygon = countertopSurfacePlanPolygon(surface);
    const area = polygonArea(polygon) || surface.width * surface.depth;
    const current = selected.get(key);
    if (!current) {
      selected.set(key, { ownerKind, ownerId, surface });
    } else {
      const currentArea = polygonArea(countertopSurfacePlanPolygon(current.surface))
        || current.surface.width * current.surface.depth;
      if (area > currentArea) selected.set(key, { ownerKind, ownerId, surface });
    }
  }
  return selected;
}

export function buildElectricalPlan(input: {
  room: RoomData;
  placed: readonly PlacedCabinet[];
  openings?: readonly WallOpening[];
  sinks?: readonly SinkFixture[];
  island?: IslandZone | null;
  ponyWalls?: readonly PonyWall[];
}): ElectricalPlan {
  const room = input.room;
  const placed = input.placed;
  const openings = input.openings ?? [];
  const sinks = input.sinks ?? [];
  const island = input.island ?? null;
  const runs = wallCountertopRuns(room, placed, island);
  const blockers = wallObstructions(room, placed, sinks, island);
  const warnings: string[] = [];
  const spaces: ElectricalCountertopSpace[] = [];
  const outlets: ElectricalOutlet[] = [];

  for (const [wallId, run] of Array.from(runs.entries())) {
    const freeSpaces = subtractIntervals(run.intervals, blockers.get(wallId) ?? []);
    for (const space of freeSpaces) {
      const width = space.end - space.start;
      const count = requiredReceptacleCount(width);
      if (count === 0) continue;
      const spaceId = `electrical-space:${wallId}:${stableWallCoordinate(space.start)}-${stableWallCoordinate(space.end)}`;
      spaces.push({ id: spaceId, wallId, startIn: space.start, endIn: space.end, widthIn: width, outletCount: count });
      const uppers = upperObstructions(room, placed, island, wallId, STD.COUNTERTOP_HEIGHT);
      const positions = placementPositions(space.start, space.end, count);
      for (const [index, alongIn] of Array.from(positions.entries())) {
        const height = chooseOutletCenterHeight({
          wallId,
          centerAlongIn: alongIn,
          countertopHeightIn: STD.COUNTERTOP_HEIGHT,
          openings,
          uppers,
        });
        if (height.adjusted) {
          warnings.push(
            `${wallId} countertop outlet ${formatWallPosition(alongIn)} was moved from the standard height to clear an opening or upper.`,
          );
        }
        outlets.push({
          id: `electrical-outlet:${wallId}:${stableWallCoordinate(alongIn)}:${index}`,
          kind: "countertop-receptacle",
          wallId,
          alongIn,
          centerHeightIn: height.centerHeightIn,
          countertopHeightIn: STD.COUNTERTOP_HEIGHT,
          spaceId,
        });
      }
    }
  }

  const surfaces = countertopSurfaces(
    [...placed],
    room,
    island,
    input.ponyWalls ?? [],
  );
  const provisionSurfaces = largestProvisionSurfacesByOwner(surfaces, room);
  const obstacleRects = provisionObstacleRects(placed, sinks);
  const provisions: ElectricalProvision[] = [];
  for (const { ownerKind, ownerId, surface } of Array.from(provisionSurfaces.values())) {
    const polygon = countertopSurfacePlanPolygon(surface);
    const point = findProvisionPoint(polygon, obstacleRects);
    if (!point) {
      warnings.push(`No clear provision location was found for the ${ownerKind} countertop.`);
      continue;
    }
    provisions.push({
      id: `electrical-provision:${ownerKind}:${ownerId}`,
      kind: "future-receptacle-provision",
      ownerKind,
      ownerId,
      x: point.x,
      y: point.y,
      countertopHeightIn: STD.COUNTERTOP_HEIGHT,
    });
  }

  return {
    code: "NEC 210.52(C) (2023)",
    outlets,
    provisions,
    spaces,
    warnings,
  };
}

function formatWallPosition(valueIn: number): string {
  return `${(Math.round(valueIn * 8) / 8).toFixed(1)}″`;
}

/** Short, human-readable plan note for the Auto Design review list. */
export function electricalPlanSummary(plan: ElectricalPlan): string | null {
  if (plan.outlets.length === 0 && plan.provisions.length === 0) return null;
  const wallCount = plan.outlets.length;
  const islandProvisions = plan.provisions.filter((provision) => provision.ownerKind === "island").length;
  const peninsulaProvisions = plan.provisions.filter((provision) => provision.ownerKind === "peninsula").length;
  const parts: string[] = [];
  if (wallCount > 0) {
    parts.push(`${wallCount} wall-counter receptacle${wallCount === 1 ? "" : "s"} placed above the countertop`);
  }
  if (islandProvisions > 0) {
    parts.push(`${islandProvisions} future island-outlet provision${islandProvisions === 1 ? "" : "s"} reserved`);
  }
  if (peninsulaProvisions > 0) {
    parts.push(`${peninsulaProvisions} future peninsula-outlet provision${peninsulaProvisions === 1 ? "" : "s"} reserved`);
  }
  if (parts.length === 0) return null;
  return `Electrical plan (NEC 210.52(C), 2023): ${parts.join("; ")}. Every qualifying wall-counter point is within 24″ of an outlet; all plates are above the countertop and within the 20″ limit. GFCI protection and two 20 A small-appliance circuits are still required.`;
}
