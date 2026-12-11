/**
 * Rule 10: a 3/4 inch exposed finished panel on EVERY visible side.
 *
 * A side is visible only when it is an open end of the run: nothing finishes it, and no room
 * wall is there. A side that touches a wall — including the room wall perpendicular to the run
 * at a corner or at the room edge — or that butts another cabinet, a tall unit, an appliance,
 * a filler, or a panel, is not visible. A short seam (no wider than a filler) is still a butt,
 * not an open walkway. An end beside an open walkway, a doorway, or a peninsula stays visible.
 */
import {
  STD,
  blocksFloorRun,
  cabinetWall,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isPlainBaseCode,
  isRefrigerator,
  isRefrigeratorEndPanel,
  isSinkBaseCabinet,
  placedFootprint,
  placedHeight,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
} from "./design";
import { kitchenRuleNumber } from "./kitchenRuleParameters";
import type { DesignerReviewFinding } from "./designerReviewFindings";

/** Rule 10: finished end stock is 3/4 inch. */
export const EXPOSED_PANEL_THICKNESS_IN = STD.PANEL_THICKNESS;

/**
 * A gap no wider than this is still a butt or a wall seam, not an open run end.
 * The same width is the point past which a leftover is an open run rather than a filler.
 */
export const CONCEALED_SIDE_GAP_IN = 6;

export type ExposedPanelThicknessCheck = {
  ok: boolean;
  /** Panels thinner than 3/4 inch on a visible side. */
  tooThin: PlacedCabinet[];
  /** Panels thicker than 3/4 inch on a visible side. */
  tooThick: PlacedCabinet[];
};

/**
 * Rule 10: every exposed finished panel is exactly 3/4 inch stock. A panel that was cut to 1/2"
 * or 1-1/2" is a real miss, not a rounding error.
 */
export function verifyExposedPanelThickness(placed: readonly PlacedCabinet[]): ExposedPanelThicknessCheck {
  const visiblePanels = placed.flatMap((item) => (
    isPanelItem(item) && !item.islandFace && item.autoPlacedReason != null ? [item] : []
  ));
  // A finished end panel is stock: its thinnest plan dimension is the 3/4" thickness.
  const thicknessOf = (item: PlacedCabinet) => Math.min(Number(item.width) || Infinity, Number(item.depth) || Infinity);
  const tooThin = visiblePanels.filter((item) => thicknessOf(item) < EXPOSED_PANEL_THICKNESS_IN - 0.01);
  const tooThick = visiblePanels.filter((item) => thicknessOf(item) > EXPOSED_PANEL_THICKNESS_IN + 0.01);
  return { ok: tooThin.length === 0 && tooThick.length === 0, tooThin, tooThick };
}

export type ExposedSide = "start" | "end";

export type ExposedPanelRequirement = {
  cabinetUid: string;
  cabinetCode: string;
  wallId: string;
  side: ExposedSide;
  /** Along-run offset where the panel's inner face sits. */
  atIn: number;
  /** Plain reason for the review list, e.g. "open end of the run". */
  reason: string;
};

function spanOn(item: PlacedCabinet, wallId: string, room: RoomData): { start: number; end: number } {
  const start = wallRunOffset(item, wallId, room);
  return { start, end: start + wallRunSpan(item, wallId, room) };
}

function verticalSpan(item: PlacedCabinet): { bottom: number; top: number } {
  const bottom = Number(item.mountBottom) || 0;
  return { bottom, top: bottom + placedHeight(item) };
}

/** True when `other` covers this cabinet's full height, allowing a small seam. */
function coversHeight(cabinet: PlacedCabinet, other: PlacedCabinet): boolean {
  const own = verticalSpan(cabinet);
  const neighbor = verticalSpan(other);
  return neighbor.bottom <= own.bottom + 0.5 && neighbor.top >= own.top - 0.5;
}

function sameLayerFinish(cabinet: PlacedCabinet, other: PlacedCabinet): boolean {
  if (other.placement === "tall" || isPanelItem(other) || isRefrigerator(other) || isRefrigeratorEndPanel(other)) return true;
  if (isFillerItem(other)) {
    if (cabinet.placement === "wall") return other.placement === "wall";
    return other.placement !== "wall";
  }
  if (cabinet.placement === "wall") return other.placement === "wall";
  // A floor side is closed by a base, a tall cabinet, or a base-height appliance.
  return other.placement === "base" || other.placement === "tall" || other.placement === "appliance";
}

/**
 * Outward gap from this side to the wall end that meets the next room wall.
 * Null when that end does not meet a wall (a peninsula, or a wall that simply stops).
 */
function gapToJoinedWall(
  cabinet: PlacedCabinet,
  side: ExposedSide,
  room: RoomData,
): number | null {
  const wallId = cabinetWall(cabinet, room);
  const frame = wallRunFrame(wallId, room);
  if (!frame || frame.kind === "peninsula" || !wallId) return null;
  if (wallRunJoinAt(frame, side, room) == null) return null;
  const span = spanOn(cabinet, wallId, room);
  return side === "start" ? span.start : frame.length - span.end;
}

/**
 * A door, cased opening, or window sitting in the seam means the side faces that
 * opening, not the wall beyond it.
 */
function openingOccupiesSeam(
  cabinet: PlacedCabinet,
  side: ExposedSide,
  room: RoomData,
  openings: readonly WallOpening[],
): boolean {
  const wallId = cabinetWall(cabinet, room);
  const gap = gapToJoinedWall(cabinet, side, room);
  if (!wallId || gap == null || gap <= 0.05) return false;
  const span = spanOn(cabinet, wallId, room);
  const edge = side === "start" ? span.start : span.end;
  const wallEnd = side === "start" ? edge - gap : edge + gap;
  const lo = Math.min(edge, wallEnd);
  const hi = Math.max(edge, wallEnd);
  const own = verticalSpan(cabinet);
  return openings.some((opening) => {
    if (opening.side !== wallId) return false;
    const start = Number(opening.offset);
    const end = start + Number(opening.width);
    if (end <= lo + 0.05 || start >= hi - 0.05) return false;
    if (blocksFloorRun(opening.kind)) {
      if (cabinet.placement === "wall" && own.bottom >= opening.sill + opening.height - 0.5) return false;
      return true;
    }
    if (opening.kind === "window") {
      return opening.sill < own.top - 0.5 && opening.sill + opening.height > own.bottom + 0.5;
    }
    return false;
  });
}

/**
 * True when this side faces a room wall, including the wall perpendicular to the
 * run where the run meets a corner or the room edge. A seam up to a filler wide
 * still counts as against that wall. A doorway or window in the seam does not.
 */
export function sideAgainstJoinedWall(
  cabinet: PlacedCabinet,
  side: ExposedSide,
  room: RoomData,
  openings: readonly WallOpening[] = [],
): boolean {
  if (cabinet.islandFace || cabinet.peninsulaSide) return false;
  const gap = gapToJoinedWall(cabinet, side, room);
  if (gap == null || gap < -0.25 || gap > CONCEALED_SIDE_GAP_IN) return false;
  return !openingOccupiesSeam(cabinet, side, room, openings);
}

function outwardGap(start: number, end: number, otherStart: number, otherEnd: number, side: ExposedSide): number {
  return side === "start" ? start - otherEnd : otherStart - end;
}

/**
 * True when another cabinet, tall unit, appliance, filler, or panel butts this
 * side and finishes it. A neighbor on the perpendicular run counts when its
 * body occupies the corner beside this side.
 */
export function sideButtedToFinish(
  cabinet: PlacedCabinet,
  side: ExposedSide,
  placed: readonly PlacedCabinet[],
  room: RoomData,
): boolean {
  const wallId = cabinetWall(cabinet, room);
  const frame = wallRunFrame(wallId, room);
  if (!wallId || !frame) return false;
  const span = spanOn(cabinet, wallId, room);
  const depth = Number(cabinet.depth) || 0;
  const cornerBox = !isPlainBaseCode(cabinet.masterCode ?? "")
    && isCornerCabinet(cabinet.masterCode ?? "", cabinet.description ?? undefined, cabinet.cornerType ?? undefined);
  const sideDepth = cornerBox ? Math.min(depth, cabinet.placement === "wall" ? 12 : 24) : depth;
  for (const other of placed) {
    if (other.uid === cabinet.uid || other.islandFace) continue;
    // The board already seated on this side is the finish being decided, not a neighbor.
    if (other.autoPlacedForUid === cabinet.uid && other.autoPlacedSide === side) continue;
    if (cabinetWall(other, room) !== wallId) continue;
    const otherSpan = spanOn(other, wallId, room);
    const gap = outwardGap(span.start, span.end, otherSpan.start, otherSpan.end, side);
    if (gap < -0.5 || gap > CONCEALED_SIDE_GAP_IN) continue;
    if (!sameLayerFinish(cabinet, other)) continue;
    if (isPanelItem(other) || isFillerItem(other)) {
      if (coversHeight(cabinet, other) || other.placement === "tall") return true;
      continue;
    }
    const otherDepth = Number(other.depth) || 0;
    if (otherDepth + 0.01 < sideDepth && other.placement !== "tall") continue;
    if (coversHeight(cabinet, other) || other.placement === "tall") return true;
  }
  const edge = side === "start" ? span.start : span.end;
  const own = verticalSpan(cabinet);
  for (const other of placed) {
    if (other.uid === cabinet.uid || other.islandFace) continue;
    if (other.autoPlacedForUid === cabinet.uid && other.autoPlacedSide === side) continue;
    if (cabinetWall(other, room) === wallId) continue;
    if (!sameLayerFinish(cabinet, other)) continue;
    if (!(coversHeight(cabinet, other) || other.placement === "tall")) continue;
    const otherDepth = Number(other.depth) || 0;
    if (!isPanelItem(other) && !isFillerItem(other) && other.placement !== "tall" && otherDepth + 0.01 < sideDepth) continue;
    const footprint = placedFootprint(other);
    for (const reach of [0.25, 1, 2, 3, 4, 5, 6]) {
      if (reach > CONCEALED_SIDE_GAP_IN) break;
      const along = side === "start" ? edge - reach : edge + reach;
      const inward = Math.max(0.5, Math.min(depth, 12) - 0.5);
      const x = frame.start.x + frame.tangent.x * along + frame.inward.x * inward;
      const y = frame.start.y + frame.tangent.y * along + frame.inward.y * inward;
      const inside = x >= other.x - 0.05 && x <= other.x + footprint.w + 0.05
        && y >= other.y - 0.05 && y <= other.y + footprint.d + 0.05;
      if (!inside) continue;
      const neighbor = verticalSpan(other);
      if (neighbor.bottom <= own.bottom + 0.5 && neighbor.top >= own.top - 0.5) return true;
      if (other.placement === "tall") return true;
    }
  }
  return false;
}

/** True when Rule 10 must not finish this side: a wall, or a butt to something that hides it. */
export function sideIsConcealed(
  cabinet: PlacedCabinet,
  side: ExposedSide,
  placed: readonly PlacedCabinet[],
  room: RoomData,
  openings: readonly WallOpening[] = [],
): boolean {
  return sideAgainstJoinedWall(cabinet, side, room, openings) || sideButtedToFinish(cabinet, side, placed, room);
}

/**
 * Rule 10: sides that need a 3/4 inch finished panel.
 *
 * Only an open run end is visible: the end beside a walkway, a doorway, or a
 * peninsula. A side against a joined room wall, or butted to a cabinet, tall
 * unit, appliance, filler, or panel, is not.
 */
export function exposedPanelRequirements(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings?: readonly WallOpening[];
  /** Kept for callers. Wall contact is read from the room, not from this flag. */
  buildWallIds?: readonly string[];
  /** Kept for callers. A joined wall hides the side whether or not this is set. */
  wallEndsCovered?: boolean;
}): ExposedPanelRequirement[] {
  const requirements: ExposedPanelRequirement[] = [];
  const owned = input.placed.filter((item) => (
    (item.placement === "base" || item.placement === "wall" || item.placement === "tall")
    && !item.islandFace
    && !isPanelItem(item)
    && !isFillerItem(item)
  ));
  for (const cabinet of owned) {
    const wallId = cabinetWall(cabinet, input.room);
    if (!wallId) continue;
    const frame = wallRunFrame(wallId, input.room);
    if (!frame) continue;
    const start = wallRunOffset(cabinet, wallId, input.room);
    const end = start + wallRunSpan(cabinet, wallId, input.room);
    const openings = input.openings ?? [];
    const others = input.placed.filter((item) => item.uid !== cabinet.uid && cabinetWall(item, input.room) === wallId);
    const panelPresent = (side: ExposedSide) => others.some((other) => (
      isPanelItem(other)
      && other.autoPlacedForUid === cabinet.uid
      && other.autoPlacedSide === side
    ));
    const neighborGap = (other: PlacedCabinet, side: ExposedSide) => {
      const otherSpan = spanOn(other, wallId, input.room);
      return outwardGap(start, end, otherSpan.start, otherSpan.end, side);
    };
    for (const side of ["start", "end"] as const) {
      if (panelPresent(side)) continue;
      if (sideIsConcealed(cabinet, side, input.placed, input.room, openings)) continue;
      const beside = (match: (other: PlacedCabinet) => boolean) => others.some((other) => {
        if (!match(other)) return false;
        const gap = neighborGap(other, side);
        return gap >= -0.5 && gap <= CONCEALED_SIDE_GAP_IN;
      });
      const isFridgeSide = beside((other) => isRefrigerator(other) || isRefrigeratorEndPanel(other));
      const besideDishwasher = beside((other) => /^DW[-_]?\d/i.test(`${other.masterCode ?? ""}`));
      const reason = isFridgeSide
        ? "beside the refrigerator"
        : besideDishwasher
          ? "beside the dishwasher"
          : isSinkBaseCabinet(cabinet) && cabinet.placement === "base"
            ? "sink base side"
            : "open end of the run";
      requirements.push({
        cabinetUid: cabinet.uid,
        cabinetCode: cabinet.masterCode,
        wallId,
        side,
        atIn: side === "start" ? start : end,
        reason,
      });
    }
  }
  return requirements;
}

/** Rule 10 review text for a side that stayed unfinishable (the line sells no matching panel). */
export function exposedPanelFindings(
  requirements: readonly ExposedPanelRequirement[],
  satisfied: ReadonlySet<string>,
): DesignerReviewFinding[] {
  return requirements
    .filter((requirement) => !satisfied.has(`${requirement.cabinetUid}:${requirement.side}`))
    .map((requirement) => ({
      ruleId: "exposed-panel-three-quarter",
      code: "exposed-side-left-unfinished",
      severity: "warning" as const,
      title: `${requirement.cabinetCode} keeps an unfinished ${requirement.side} side`,
      detail: `Rule 10 needs 3/4″ stock on every visible side (${requirement.reason}), and the selected line sells no matching panel here.`,
      cabinetUid: requirement.cabinetUid,
      cabinetCode: requirement.cabinetCode,
    }));
}

/** True when the exposed-panel engine is on for this build (rule 10 forces it on). */
export function exposedPanelsForcedOn(): boolean {
  return kitchenRuleNumber("panel_thickness_in") === EXPOSED_PANEL_THICKNESS_IN;
}
