/**
 * No filler on an exposed end of a run (Tom, Dec 16 2026, 6:31 PM CT, voice):
 * "you can never have fillers on an exposed side of a cabinet where it's outside of the cabinet,
 * facing nothing, or between a range and a microwave."
 *
 * A filler's end is legal when it faces a room wall or a corner (tight, no strip of air), or it is
 * butted to another cabinet, tall unit, appliance, panel or filler (a seam between two pieces, the
 * 1/2 in filler between the bridge cabinet and the refrigerator panel included). An end that faces
 * open floor, a peninsula tip, a doorway or window, or a run that simply stops short of the wall
 * is exposed: the finish there is a 3/4 in panel (exposed-panel rule), never a board.
 *
 * Required corner fillers the corner rules seat (blind-corner filler, miter pair, wedge,
 * provisional corner board) are not run-end fillers and are never flagged here.
 */
import {
  cabinetWall,
  isFillerItem,
  isPanelItem,
  placedFootprint,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
} from "./design";
import { isProtectedCornerFiller } from "./autoDesignFillerConsolidation";
import { sideAgainstJoinedWall, sideButtedToFinish, type ExposedSide } from "./exposedPanelRule";

/** Opening words of the reason written on a filler seated in the gap beside a perpendicular corner cabinet. */
export const CORNER_GAP_FILLER_REASON_PREFIX = "Filler in the gap beside the corner cabinet (Tom, Dec 20 2026";

/** A filler end counts as touching a room wall within this many inches. */
export const EXPOSED_END_WALL_TOUCH_IN = 0.6;

export type ExposedFillerEnd = { filler: PlacedCabinet; side: ExposedSide | "island-end"; wallId: string | null };

/** True when this side of a run piece faces a wall or corner tightly, or is butted to a neighbor. */
export function runSideIsLegalEnd(
  item: PlacedCabinet,
  side: ExposedSide,
  placed: readonly PlacedCabinet[],
  room: RoomData,
  openings: readonly WallOpening[] = [],
): boolean {
  const wallId = cabinetWall(item, room);
  const frame = wallRunFrame(wallId, room);
  if (!wallId || !frame) return true; // not on a run we can read: not ours to judge
  if (sideAgainstJoinedWall(item, side, room, openings)) {
    const start = wallRunOffset(item, wallId, room);
    const end = start + wallRunSpan(item, wallId, room);
    const gap = side === "start" ? start : frame.length - end;
    if (gap <= EXPOSED_END_WALL_TOUCH_IN) return true;
  }
  if (atInsideCorner(item, side, placed, room, wallId)) return true;
  if (buttedAlongRun(item, side, placed, room, wallId)) return true;
  // A peninsula run can butt a perimeter cabinet side-on; the exposed-panel rule's own test covers that.
  // On a perimeter run its 6 in reach would count a cabinet across a doorway as a neighbor, so it is not used.
  return frame.kind === "peninsula" && sideButtedToFinish(item, side, placed, room);
}

/**
 * "Into a corner": this side faces the corner square where this run meets a perpendicular run that has
 * cabinets in the same row. The square (24 in for base, 12 in for uppers, plus the 3 in range wiggle) is
 * the corner cabinet's seat, which the corner rules fill; a board against it is a corner board, not an open end.
 */
function atInsideCorner(item: PlacedCabinet, side: ExposedSide, placed: readonly PlacedCabinet[], room: RoomData, wallId: string): boolean {
  const frame = wallRunFrame(wallId, room);
  if (!frame) return false;
  const join = wallRunJoinAt(frame, side, room);
  if (!join || join.turnDeg !== 90) return false;
  const start = wallRunOffset(item, wallId, room);
  const end = start + wallRunSpan(item, wallId, room);
  const gap = side === "start" ? start : frame.length - end;
  const upperRow = item.placement === "wall";
  const depth = upperRow ? 12 : 24;
  if (gap < -0.25 || gap > depth + 3.5) return false;
  const other = join.frame;
  return placed.some((piece) => {
    if (piece.uid === item.uid || piece.islandFace || cabinetWall(piece, room) !== other.id) return false;
    if (upperRow ? piece.placement !== "wall" : piece.placement === "wall") return false;
    const o = wallRunOffset(piece, other.id, room);
    const oe = o + wallRunSpan(piece, other.id, room);
    return Math.min(o, other.length - oe) <= depth + 3.5;
  });
}

/**
 * Another piece of the same row stands against this side (within a seam). Depth is not compared
 * here: a board that is a different depth from its neighbor is still butted to it.
 */
function buttedAlongRun(item: PlacedCabinet, side: ExposedSide, placed: readonly PlacedCabinet[], room: RoomData, wallId: string): boolean {
  const start = wallRunOffset(item, wallId, room);
  const end = start + wallRunSpan(item, wallId, room);
  const upperRow = item.placement === "wall";
  for (const other of placed) {
    if (other.uid === item.uid || other.islandFace || cabinetWall(other, room) !== wallId) continue;
    if (other.placement === "tall") { /* reaches both rows */ }
    else if (upperRow ? other.placement !== "wall" : other.placement === "wall") continue;
    const o = wallRunOffset(other, wallId, room);
    const oe = o + wallRunSpan(other, wallId, room);
    const gap = side === "start" ? start - oe : o - end;
    if (gap >= -0.5 && gap <= EXPOSED_END_WALL_TOUCH_IN) return true;
  }
  return false;
}

function islandEndExposed(filler: PlacedCabinet, placed: readonly PlacedCabinet[]): boolean {
  const mine = placedFootprint(filler);
  const cx = (Number(filler.x) || 0) + mine.w / 2;
  const cy = (Number(filler.y) || 0) + mine.d / 2;
  const sides = new Set<string>();
  for (const other of placed) {
    if (other.uid === filler.uid || other.islandFace !== filler.islandFace || isPanelItem(other)) continue;
    const fp = placedFootprint(other);
    const x0 = Number(other.x) || 0;
    const y0 = Number(other.y) || 0;
    const touchX = x0 <= (Number(filler.x) || 0) + mine.w + 0.6 && x0 + fp.w >= (Number(filler.x) || 0) - 0.6;
    const touchY = y0 <= (Number(filler.y) || 0) + mine.d + 0.6 && y0 + fp.d >= (Number(filler.y) || 0) - 0.6;
    if (!touchX || !touchY) continue;
    const ox = x0 + fp.w / 2 - cx;
    const oy = y0 + fp.d / 2 - cy;
    if (Math.abs(ox) >= Math.abs(oy)) sides.add(ox < 0 ? "x-" : "x+");
    else sides.add(oy < 0 ? "y-" : "y+");
  }
  return !((sides.has("x-") && sides.has("x+")) || (sides.has("y-") && sides.has("y+")));
}

/** Every filler with an end that faces nothing (see the file header). Pure; reads finished placements. */
export function fillersOnExposedEnds(
  placed: readonly PlacedCabinet[],
  room: RoomData,
  openings: readonly WallOpening[] = [],
): ExposedFillerEnd[] {
  const found: ExposedFillerEnd[] = [];
  for (const item of placed) {
    if (!isFillerItem(item) || isPanelItem(item)) continue;
    if (isProtectedCornerFiller(item, placed, room)) continue;
    // Seated by fillGapsBesidePerpendicularCornerCabinet against the face of a corner cabinet on the
    // perpendicular wall (Tom, Dec 20 2026: "FILLER MUST PUT IN THE GAP"). That face is its seat, so it is
    // a corner board, not a run-end filler facing nothing.
    if (String(item.autoPlacedReason ?? "").startsWith(CORNER_GAP_FILLER_REASON_PREFIX)) continue;
    if (item.placement !== "base" && item.placement !== "wall" && item.placement !== "tall") continue;
    if (item.islandFace) {
      if (islandEndExposed(item, placed)) found.push({ filler: item, side: "island-end", wallId: null });
      continue;
    }
    const wallId = cabinetWall(item, room);
    if (!wallId) continue;
    for (const side of ["start", "end"] as const) {
      if (runSideIsLegalEnd(item, side, placed, room, openings)) continue;
      found.push({ filler: item, side, wallId });
      break;
    }
  }
  return found;
}
