import {
  cabinetWall,
  dim,
  isRangeOrOven,
  isSinkBaseCabinet,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import { isSplittableDoorBaseCatalog, isThreeDrawerBaseCatalog } from "./kitchenUsage";

/**
 * One drawer base by default (Tom, Jan 1 2027): Auto-Design places a single three-drawer base beside the range or
 * cooktop, on the prep side (toward the sink, else the side with the longer counter run). The other side of the
 * range keeps a normal door base of the same width. The cap is lifted only when the customer asks for more drawers
 * ("lots-of-drawers"). When no drawer base lands anywhere, `ensureDrawerBase` is still the zero-drawer fallback.
 */
export const AUTO_DESIGN_DEFAULT_DRAWER_BASE_CAP = 1;

/** Which side of the range along its wall: "before" = lower along-wall inches, "after" = higher. */
export type RangeSide = "before" | "after";

export function isPlacedThreeDrawerBase(item: PlacedCabinet): boolean {
  if (item.placement !== "base") return false;
  return isThreeDrawerBaseCatalog({
    masterCode: item.masterCode, description: item.description, subCategory: item.subCategory, category: item.category,
    width: item.width, placement: item.placement, numberOfDoors: item.numberOfDoors, numberOfDrawers: item.numberOfDrawers,
  });
}

/** Wall-run drawer bases that count against the default cap (island faces are not part of it). */
export function countedDrawerBases(placed: readonly PlacedCabinet[]): PlacedCabinet[] {
  return placed.filter((item) => !item.islandFace && isPlacedThreeDrawerBase(item));
}

export function isPlacedRange(item: PlacedCabinet): boolean {
  return item.placement === "appliance" && isRangeOrOven(item.masterCode, item.description);
}

function isPlacedSinkBase(item: PlacedCabinet): boolean {
  return item.placement === "base" && isSinkBaseCabinet(item);
}

/** Plan point at `along` inches on a wall run. */
export function wallAlongPoint(wallId: string, along: number, room: RoomData): { x: number; y: number } | null {
  const frame = wallRunFrame(wallId, room);
  if (!frame) return null;
  return { x: frame.start.x + Math.cos(frame.angle) * along, y: frame.start.y + Math.sin(frame.angle) * along };
}

/**
 * The prep side of a range: the side nearer a sink (same wall or the next leg of an L/U), else the side with the
 * longer counter run, else "before". A side whose run is shorter than `minRunIn` (no room for a drawer base, e.g.
 * the range sits right against a corner cabinet) is never picked while the other side has room.
 */
export function chooseRangePrepSide(input: {
  room: RoomData;
  rangeWall: string;
  rangeStart: number;
  rangeEnd: number;
  sinks: readonly PlacedCabinet[];
  beforeRunIn: number;
  afterRunIn: number;
  minRunIn?: number;
}): RangeSide {
  const min = input.minRunIn ?? 0;
  const beforeFits = input.beforeRunIn >= min - 0.05;
  const afterFits = input.afterRunIn >= min - 0.05;
  if (beforeFits !== afterFits) return beforeFits ? "before" : "after";
  const before = wallAlongPoint(input.rangeWall, input.rangeStart - 1, input.room);
  const after = wallAlongPoint(input.rangeWall, input.rangeEnd + 1, input.room);
  if (before && after) {
    let nearest: { dBefore: number; dAfter: number } | null = null;
    for (const sink of input.sinks) {
      const wall = cabinetWall(sink, input.room);
      const point = wallAlongPoint(wall, wallRunOffset(sink, wall, input.room) + wallRunSpan(sink, wall, input.room) / 2, input.room);
      if (!point) continue;
      const dBefore = Math.hypot(point.x - before.x, point.y - before.y);
      const dAfter = Math.hypot(point.x - after.x, point.y - after.y);
      if (!nearest || Math.min(dBefore, dAfter) < Math.min(nearest.dBefore, nearest.dAfter)) nearest = { dBefore, dAfter };
    }
    if (nearest && Math.abs(nearest.dBefore - nearest.dAfter) > 1) return nearest.dBefore < nearest.dAfter ? "before" : "after";
  }
  if (Math.abs(input.beforeRunIn - input.afterRunIn) > 0.05) return input.beforeRunIn > input.afterRunIn ? "before" : "after";
  return "before";
}

function isFloorRunItem(item: PlacedCabinet): boolean {
  return item.placement === "base" || item.placement === "appliance" || item.placement === "tall";
}

/** Inches of contiguous floor cabinets on one side of [start, end] on a wall (touching within 0.5 in). */
export function contiguousFloorRunIn(placed: readonly PlacedCabinet[], room: RoomData, wallId: string, start: number, end: number, side: RangeSide): number {
  const spans = placed
    .filter((item) => isFloorRunItem(item) && !item.islandFace && cabinetWall(item, room) === wallId)
    .map((item) => { const a = wallRunOffset(item, wallId, room); return { a, b: a + wallRunSpan(item, wallId, room), tall: item.placement === "tall" }; });
  let cursor = side === "before" ? start : end;
  let total = 0;
  for (let guard = 0; guard < 60; guard++) {
    const next = spans.find((span) => !span.tall && (side === "before" ? Math.abs(span.b - cursor) <= 0.5 : Math.abs(span.a - cursor) <= 0.5));
    if (!next) break;
    total += next.b - next.a;
    cursor = side === "before" ? next.a : next.b;
  }
  return total;
}

type RangeTouch = { range: PlacedCabinet; wall: string; side: RangeSide; prep: boolean };

/** The range (if any) this base touches on its wall, and whether it sits on that range's prep side. */
export function rangeTouchOf(item: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): RangeTouch | null {
  const wall = cabinetWall(item, room);
  const a = wallRunOffset(item, wall, room);
  const b = a + wallRunSpan(item, wall, room);
  for (const range of placed) {
    if (!isPlacedRange(range) || cabinetWall(range, room) !== wall) continue;
    const rs = wallRunOffset(range, wall, room);
    const re = rs + wallRunSpan(range, wall, room);
    const side: RangeSide | null = Math.abs(b - rs) <= 0.5 ? "before" : Math.abs(a - re) <= 0.5 ? "after" : null;
    if (!side) continue;
    const prepSide = chooseRangePrepSide({
      room, rangeWall: wall, rangeStart: rs, rangeEnd: re, sinks: placed.filter(isPlacedSinkBase),
      beforeRunIn: contiguousFloorRunIn(placed, room, wall, rs, re, "before"),
      afterRunIn: contiguousFloorRunIn(placed, room, wall, rs, re, "after"),
    });
    return { range, wall, side, prep: side === prepSide };
  }
  return null;
}

/** The same-width plain door base (B##) the line sells, or null. */
export function sameWidthDoorBase(width: number, catalog: readonly DesignCabinet[]): DesignCabinet | null {
  return catalog.find((row) => isSplittableDoorBaseCatalog(row) && Math.abs(dim(row.width, 0) - width) <= 0.05) ?? null;
}

/**
 * Last word on the default drawer base cap: when more than one wall-run three-drawer base is left and the customer
 * did not ask for more drawers, keep the best one (beside the range on its prep side first) and turn every other
 * into the same-width door base. Only the cabinet changes; its spot, width and every neighbor (fillers, uppers)
 * stay exactly where they were. A drawer base with no same-width door base in the line is left as is.
 */
export function capDefaultDrawerBases(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  catalog: readonly DesignCabinet[];
  lifted: boolean;
}): { placed: PlacedCabinet[]; swapped: { uid: string; from: string; to: string }[]; notes: string[] } {
  const placed = [...input.placed];
  const unchanged = { placed, swapped: [], notes: [] };
  if (input.lifted) return unchanged;
  const drawers = countedDrawerBases(placed);
  if (drawers.length <= AUTO_DESIGN_DEFAULT_DRAWER_BASE_CAP) return unchanged;
  const ranked = drawers
    .map((item, index) => {
      const touch = rangeTouchOf(item, placed, input.room);
      return { item, index, score: (touch ? 100 : 0) + (touch?.prep ? 50 : 0) };
    })
    .sort((x, y) => y.score - x.score || x.index - y.index);
  const keep = new Set(ranked.slice(0, AUTO_DESIGN_DEFAULT_DRAWER_BASE_CAP).map((entry) => entry.item.uid));
  const swapped: { uid: string; from: string; to: string }[] = [];
  const out = placed.map((item) => {
    if (keep.has(item.uid) || !drawers.includes(item)) return item;
    const door = sameWidthDoorBase(item.width, input.catalog);
    if (!door) return item;
    swapped.push({ uid: item.uid, from: item.masterCode, to: door.masterCode });
    return {
      ...item,
      cabinetId: door.id,
      masterCode: door.masterCode,
      description: door.description,
      category: door.category,
      subCategory: door.subCategory,
      numberOfDoors: door.numberOfDoors ?? null,
      numberOfDrawers: door.numberOfDrawers ?? null,
      catalogImageUrl: door.catalogImageUrl ?? null,
    } as PlacedCabinet;
  });
  const notes = swapped.length
    ? [`One drawer base by default: ${swapped.map((entry) => `${entry.from} became ${entry.to}`).join(", ")} (same width) so only one three-drawer base sits beside the range.`]
    : [];
  return { placed: out, swapped, notes };
}
