import {
  COLLISION_EPSILON_IN,
  STD,
  TOE_KICK_HEIGHT_IN,
  bearsCountertop,
  cabinetWall,
  elevationBox,
  isFillerItem,
  wallCeiling,
  wallLength,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "@/lib/design";
import { toeKickHeightForElevation } from "@/lib/elevationToeKick";

/**
 * Architectural elevation dimensions for one wall.
 *
 * Lengths come from the same run and elevation model the wall drawing uses
 * (`wallRunSpan`, `wallRunOffset`, `elevationBox`, the toe-kick rule, and the
 * countertop thickness). Nothing here is a fixed cabinet size.
 */
export interface ElevationDimensionSegment {
  /** Inches from the left end of this wall's elevation. */
  start: number;
  length: number;
  kind: "piece" | "gap";
  uid?: string;
  masterCode?: string;
  placement?: string;
  /** Top of this piece above the finished floor. Upper pieces only. */
  elevTop?: number;
}

export type ElevationVerticalRole =
  | "toe-kick"
  | "base-cabinet"
  | "countertop"
  | "counter-to-upper"
  | "upper-cabinet"
  | "top-of-uppers"
  | "ceiling";

export interface ElevationVerticalDimension {
  id: string;
  role: ElevationVerticalRole;
  /** Inches above the finished floor. */
  from: number;
  to: number;
  length: number;
  /** 0 is nearest the wall. Overlapping heights step outward. */
  lane: number;
}

export interface ElevationDimensionPlan {
  wallLength: number;
  /** High end of this wall's ceiling, in inches above the floor. */
  ceilingHeight: number;
  /** Piece and gap chain along the floor. Lengths sum to the wall. */
  baseChain: ElevationDimensionSegment[];
  /**
   * Upper widths, including gaps, only when those pieces do not repeat the
   * base pieces. Null when the uppers stack on the same widths.
   */
  upperChain: ElevationDimensionSegment[] | null;
  /** Highest upper-piece top above the floor, when an upper string exists. */
  maxUpperTop: number | null;
  vertical: ElevationVerticalDimension[];
}

/** Room left open for a dimension line and its label, in pixels. */
export function elevationDimensionChrome(
  plan: ElevationDimensionPlan,
  pixelsPerInch: number,
  enabled: boolean,
): { side: number; top: number; upperInside: boolean } {
  if (!enabled) return { side: 0, top: 0, upperInside: false };
  const maxLane = plan.vertical.reduce((max, dim) => Math.max(max, dim.lane), -1);
  const side = maxLane >= 0 ? 16 + (maxLane + 1) * 16 : 0;
  const gapIn = plan.maxUpperTop == null ? 0 : plan.ceilingHeight - plan.maxUpperTop;
  const upperInside = plan.upperChain != null && gapIn * pixelsPerInch >= 24;
  const top = plan.upperChain != null && !upperInside ? 40 : 0;
  return { side, top, upperInside };
}

/** "front"/"back" are the elevation's legacy names for the bottom and top walls. */
export function elevationWallSide(wall: string): string {
  if (wall === "front") return "bottom";
  if (wall === "back") return "top";
  return wall;
}

const GAP_MIN_IN = 1 / 16;

function eighth(inches: number): number {
  return Math.round(inches * 8) / 8;
}

interface RunMember {
  cabinet: PlacedCabinet;
  start: number;
  span: number;
  box: { bottom: number; height: number };
}

function buildChain(members: RunMember[], wallLength: number): ElevationDimensionSegment[] {
  const ordered = [...members]
    .filter((member) => member.span > GAP_MIN_IN && member.start < wallLength - COLLISION_EPSILON_IN && member.start + member.span > COLLISION_EPSILON_IN)
    .sort((left, right) => left.start - right.start || left.cabinet.uid.localeCompare(right.cabinet.uid));
  const segments: ElevationDimensionSegment[] = [];
  let cursor = 0;
  for (const member of ordered) {
    const start = Math.max(cursor, Math.max(0, member.start));
    const end = Math.min(wallLength, member.start + member.span);
    if (start > cursor + GAP_MIN_IN) {
      segments.push({ start: cursor, length: start - cursor, kind: "gap" });
    }
    if (end > start + COLLISION_EPSILON_IN) {
      segments.push({
        start,
        length: end - start,
        kind: "piece",
        uid: member.cabinet.uid,
        masterCode: member.cabinet.masterCode,
        placement: member.cabinet.placement,
        elevTop: member.box.bottom + member.box.height,
      });
      cursor = Math.max(cursor, end);
    }
  }
  if (wallLength - cursor > GAP_MIN_IN) {
    segments.push({ start: cursor, length: wallLength - cursor, kind: "gap" });
  }
  return segments;
}

function pieceKey(segments: ElevationDimensionSegment[]): string {
  return segments
    .filter((segment) => segment.kind === "piece")
    .map((segment) => `${eighth(segment.start)}:${eighth(segment.length)}`)
    .join("|");
}

function layerOf(cabinet: PlacedCabinet, box: { bottom: number; height: number }): "base" | "upper" | null {
  if (cabinet.placement === "wall" || cabinet.placement === "underCabinet") return "upper";
  if (cabinet.placement === "base" || cabinet.placement === "tall" || cabinet.placement === "baseTop") return "base";
  if (cabinet.placement === "appliance") {
    return box.bottom >= STD.COUNTERTOP_HEIGHT - 0.5 ? "upper" : "base";
  }
  return null;
}

function modeInches(values: number[]): number | null {
  if (values.length === 0) return null;
  const counts = new Map<number, number>();
  for (const value of values) {
    const key = eighth(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = eighth(values[0]!);
  let bestCount = -1;
  for (const [key, count] of Array.from(counts)) {
    const closerToStandardBase = Math.abs(key - STD.BASE_HEIGHT) < Math.abs(best - STD.BASE_HEIGHT);
    if (count > bestCount || (count === bestCount && closerToStandardBase)) {
      best = key;
      bestCount = count;
    }
  }
  return best;
}

function overlaps(left: { from: number; to: number }, right: { from: number; to: number }): boolean {
  return left.from < right.to - 0.05 && left.to > right.from + 0.05;
}

function assignLanes(items: Array<Omit<ElevationVerticalDimension, "lane">>): ElevationVerticalDimension[] {
  const rank = (role: ElevationVerticalRole) =>
    role === "toe-kick" || role === "base-cabinet" || role === "counter-to-upper" || role === "upper-cabinet" ? 0 : 1;
  const ordered = [...items].sort((left, right) => rank(left.role) - rank(right.role) || left.from - right.from || left.length - right.length);
  const lanes: Array<Array<{ from: number; to: number }>> = [];
  const placed: ElevationVerticalDimension[] = [];
  for (const item of ordered) {
    let lane = 0;
    while (lanes[lane]?.some((span) => overlaps(span, item))) lane += 1;
    (lanes[lane] ??= []).push({ from: item.from, to: item.to });
    placed.push({ ...item, lane });
  }
  return placed.sort((left, right) => left.lane - right.lane || left.from - right.from);
}

export function elevationDimensionPlan(
  room: RoomData,
  cabinets: readonly PlacedCabinet[],
  wall: string,
): ElevationDimensionPlan {
  const side = elevationWallSide(wall);
  const wallSpan = Math.max(0, wallLength(side as WallSide, room));
  const ceilingHeight = wallCeiling(room, side as WallSide).high;
  const measured = cabinets.filter((cabinet) => {
    if (cabinet.floorOccupancyObstacle) return false;
    if (cabinet.applianceRole === "countertop-opening") return false;
    if (/^SINK-/i.test(cabinet.masterCode ?? "")) return false;
    return cabinetWall(cabinet, room) === side;
  });
  const members: RunMember[] = [];
  for (const cabinet of measured) {
    const span = wallRunSpan(cabinet, side, room);
    const start = wallRunOffset(cabinet, side, room);
    if (!(span > GAP_MIN_IN)) continue;
    members.push({ cabinet, start, span, box: elevationBox(cabinet, room, cabinets) });
  }
  const baseMembers = members.filter((member) => layerOf(member.cabinet, member.box) === "base");
  const upperMembers = members.filter((member) => layerOf(member.cabinet, member.box) === "upper");
  const baseChain = wallSpan > 0 ? buildChain(baseMembers, wallSpan) : [];
  const upperRaw = wallSpan > 0 ? buildChain(upperMembers, wallSpan) : [];
  const upperPieces = upperRaw.filter((segment) => segment.kind === "piece");
  const uppersDiffer = upperPieces.length > 0 && pieceKey(upperRaw) !== pieceKey(baseChain);
  const upperChain = uppersDiffer ? upperRaw : null;
  const maxUpperTop = upperChain
    ? Math.max(...upperPieces.map((segment) => segment.elevTop ?? 0))
    : null;

  const verticalItems: Array<Omit<ElevationVerticalDimension, "lane">> = [];
  const pushSpan = (role: ElevationVerticalRole, from: number, to: number) => {
    const length = to - from;
    if (!(length > 0.05)) return;
    verticalItems.push({
      id: `${role}-${eighth(from)}-${eighth(to)}`,
      role,
      from,
      to,
      length,
    });
  };

  const toeGroups = new Map<string, { from: number; to: number }>();
  for (const member of baseMembers) {
    const toe = toeKickHeightForElevation(member.cabinet.placement, member.box.bottom, TOE_KICK_HEIGHT_IN);
    if (!(toe > 0.05)) continue;
    const from = member.box.bottom;
    const key = `${eighth(from)}:${eighth(toe)}`;
    if (!toeGroups.has(key)) toeGroups.set(key, { from, to: from + toe });
  }
  for (const span of Array.from(toeGroups.values())) pushSpan("toe-kick", span.from, span.to);

  const baseGroups = new Map<string, { from: number; to: number }>();
  for (const member of baseMembers) {
    if (member.cabinet.placement !== "base" || isFillerItem(member.cabinet)) continue;
    const from = member.box.bottom;
    const to = from + member.box.height;
    const key = `${eighth(from)}:${eighth(member.box.height)}`;
    if (!baseGroups.has(key)) baseGroups.set(key, { from, to });
  }
  for (const span of Array.from(baseGroups.values())) pushSpan("base-cabinet", span.from, span.to);

  const counterDeck = modeInches(
    baseMembers.filter((member) => bearsCountertop(member.cabinet)).map((member) => member.box.bottom + member.box.height),
  );
  const counterHeight = counterDeck == null ? null : counterDeck + STD.COUNTERTOP_THICKNESS;
  if (counterHeight != null && counterHeight > 0.05) pushSpan("countertop", 0, counterHeight);

  const wallUppers = upperMembers.filter((member) => member.cabinet.placement === "wall");
  const upperBands = new Map<string, { from: number; to: number }>();
  const upperBottoms = new Set<number>();
  const upperTops = new Set<number>();
  for (const member of wallUppers) {
    const from = member.box.bottom;
    const to = from + member.box.height;
    const key = `${eighth(from)}:${eighth(member.box.height)}`;
    if (!upperBands.has(key)) upperBands.set(key, { from, to });
    if (counterHeight != null && from > counterHeight + 0.25) upperBottoms.add(eighth(from));
    const top = eighth(to);
    if (ceilingHeight - top > 0.5) upperTops.add(top);
  }
  if (counterHeight != null) {
    for (const bottom of Array.from(upperBottoms)) pushSpan("counter-to-upper", counterHeight, bottom);
  }
  for (const span of Array.from(upperBands.values())) pushSpan("upper-cabinet", span.from, span.to);
  for (const top of Array.from(upperTops)) pushSpan("top-of-uppers", 0, Math.min(top, ceilingHeight));
  if (ceilingHeight > 0.05) pushSpan("ceiling", 0, ceilingHeight);

  return {
    wallLength: wallSpan,
    ceilingHeight,
    baseChain,
    upperChain,
    maxUpperTop,
    vertical: assignLanes(verticalItems),
  };
}
