/**
 * Hard rule (Tom, Dec 21 2026): a decorative range hood never has a bridge
 * cabinet or any other wall cabinet above it. The chimney needs the wall open
 * all the way up. Bridge cabinets still belong over an over-the-range microwave
 * and over a refrigerator.
 */
import {
  cabinetWall,
  isRangeHoodPlacement,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import type { DesignerReviewFinding } from "./designerReviewFindings";

const SPAN_OVERLAP_IN = 0.5;

export const RANGE_HOOD_CLEAR_SPAN_MESSAGE =
  "A cabinet cannot go above a range hood. Leave the wall above the hood open so the chimney can run up to the ceiling.";

export const RANGE_HOOD_CLEAR_SPAN_RULE_ID = "no-cabinet-above-range-hood";

/** A stainless / decorative appliance hood, not a wood RHF cabinet front. */
export function isDecorativeRangeHood(
  item: Pick<PlacedCabinet, "placement" | "masterCode" | "description">,
): boolean {
  return isRangeHoodPlacement(item);
}

/** Any wall-band box: a wall cabinet, a bridge, a stacker, or a wall filler. */
export function isWallBandCabinet(item: Pick<PlacedCabinet, "placement">): boolean {
  return item.placement === "wall";
}

function runSpan(item: PlacedCabinet, room: RoomData): { wall: string; start: number; end: number } | null {
  const wall = cabinetWall(item, room);
  if (!wallRunFrame(wall, room)) return null;
  const start = wallRunOffset(item, wall, room);
  return { wall, start, end: start + wallRunSpan(item, wall, room) };
}

function spansOverlap(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return Math.min(a.end, b.end) - Math.max(a.start, b.start) > SPAN_OVERLAP_IN;
}

/** True when this wall cabinet sits in the hood's vertical column on the same wall. */
export function wallCabinetOverlapsRangeHood(
  cabinet: PlacedCabinet,
  hood: PlacedCabinet,
  room: RoomData,
): boolean {
  if (!isWallBandCabinet(cabinet) || !isDecorativeRangeHood(hood)) return false;
  if (cabinet.uid === hood.uid) return false;
  const cabinetSpan = runSpan(cabinet, room);
  const hoodSpan = runSpan(hood, room);
  if (!cabinetSpan || !hoodSpan) return false;
  if (cabinetSpan.wall !== hoodSpan.wall) return false;
  return spansOverlap(cabinetSpan, hoodSpan);
}

export function rangeHoodsInPlan(placed: readonly PlacedCabinet[]): PlacedCabinet[] {
  return placed.filter((item) => isDecorativeRangeHood(item));
}

/** Wall cabinets whose span overlaps a range hood on the same wall. */
export function cabinetsAboveRangeHoods(
  placed: readonly PlacedCabinet[],
  room: RoomData,
): Array<{ hood: PlacedCabinet; cabinet: PlacedCabinet }> {
  const hoods = rangeHoodsInPlan(placed);
  if (hoods.length === 0) return [];
  const hits: Array<{ hood: PlacedCabinet; cabinet: PlacedCabinet }> = [];
  for (const hood of hoods) {
    for (const cabinet of placed) {
      if (wallCabinetOverlapsRangeHood(cabinet, hood, room)) hits.push({ hood, cabinet });
    }
  }
  return hits;
}

export function cabinetsAboveRangeHood(
  placed: readonly PlacedCabinet[],
  hood: PlacedCabinet,
  room: RoomData,
): PlacedCabinet[] {
  return placed.filter((item) => wallCabinetOverlapsRangeHood(item, hood, room));
}

/**
 * Why this placement is refused, or null when the hood rule does not apply.
 * Moving a hood itself is allowed; the cabinets above it are what get cleared.
 */
export function rangeHoodClearSpanBlockReason(
  moving: PlacedCabinet,
  others: readonly PlacedCabinet[],
  room: RoomData,
): string | null {
  if (!isWallBandCabinet(moving)) return null;
  const hood = others.find((item) => wallCabinetOverlapsRangeHood(moving, item, room));
  return hood ? RANGE_HOOD_CLEAR_SPAN_MESSAGE : null;
}

/**
 * Drop every wall cabinet sitting in a range hood's span. The hood stays.
 * Used when a hood is placed or an over-range microwave is swapped for a hood.
 */
export function clearCabinetsAboveRangeHoods(
  placed: readonly PlacedCabinet[],
  room: RoomData,
): { placed: PlacedCabinet[]; removed: PlacedCabinet[] } {
  const hits = cabinetsAboveRangeHoods(placed, room);
  if (hits.length === 0) return { placed: [...placed], removed: [] };
  const remove = new Set(hits.map((hit) => hit.cabinet.uid));
  return {
    placed: placed.filter((item) => !remove.has(item.uid)),
    removed: placed.filter((item) => remove.has(item.uid)),
  };
}

export function reviewRangeHoodClearSpan(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
}): DesignerReviewFinding[] {
  return cabinetsAboveRangeHoods(input.placed, input.room).map(({ hood, cabinet }) => ({
    ruleId: RANGE_HOOD_CLEAR_SPAN_RULE_ID,
    code: "cabinet-above-range-hood",
    severity: "warning" as const,
    title: `Cabinet above ${hood.masterCode}`,
    detail: `${cabinet.masterCode} sits above the range hood. ${RANGE_HOOD_CLEAR_SPAN_MESSAGE}`,
    cabinetUid: cabinet.uid,
    cabinetCode: cabinet.masterCode,
  }));
}
