/**
 * The upper run beside an over-the-range microwave closes with a wall filler.
 *
 * The last upper match hangs the widest stock cabinet that fits beside the
 * bridge's 3/4" board, on the base's far seam. What is left is an open strip
 * between that board (or the microwave itself, when it is narrower than the
 * opening) and the next wall cabinet. One catalog wall filler closes each side
 * that actually has a gap. A run end with no cabinet beyond it is left alone,
 * so this never adds a second board at the end of the run.
 */
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { autoDesignFillerMaxIn } from "./autoDesignSeamFillers";
import {
  appendCollisionFreePlacements,
  cabinetWall,
  elevationBox,
  isFillerItem,
  isOverRangeMicrowave,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";

const TOUCH_IN = 0.08;
const MIN_GAP_IN = 0.125;

export function closeOverRangeMicrowaveSideGaps(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  wallHeightIn?: number | null;
}): { placed: PlacedCabinet[]; notes: string[] } {
  let working = [...input.placed];
  const notes: string[] = [];
  const maxGap = autoDesignFillerMaxIn();
  for (const microwave of input.placed.filter((item) => isOverRangeMicrowave(item))) {
    const wall = cabinetWall(microwave, input.room);
    if (!wall) continue;
    for (const side of ["left", "right"] as const) {
      const gap = openGapBesideMicrowave(microwave, side, working, input.room);
      if (!gap || gap.width < MIN_GAP_IN || gap.width > maxGap + 0.05) continue;
      if (gapAlreadyFilled(working, wall, gap.start, gap.start + gap.width, input.room)) continue;
      const filler = makeWallFiller({
        wall, start: gap.start, width: gap.width, neighbor: gap.toward, side,
        fillers: input.fillers, room: input.room, styleId: input.styleId,
        makeUid: input.makeUid, wallHeightIn: input.wallHeightIn ?? null,
      });
      if (!filler) {
        notes.push(`The ${formatGap(gap.width)} opening beside ${microwave.masterCode} on ${wall} has no wall filler in this line, so it was left open.`);
        continue;
      }
      const accepted = appendCollisionFreePlacements(working, [filler], input.room);
      if (accepted.rejected.length > 0) {
        notes.push(`${filler.masterCode} could not be seated in the ${formatGap(gap.width)} gap on the ${side} of ${microwave.masterCode}.`);
        continue;
      }
      working = accepted.placed;
      notes.push(`${filler.masterCode} closes the ${formatGap(gap.width)} gap on the ${side} of ${microwave.masterCode}.`);
    }
  }
  return { placed: working, notes };
}

function formatGap(width: number): string {
  const rounded = Math.round(width * 8) / 8;
  return `${rounded}″`;
}

function spanOf(item: PlacedCabinet, wall: string, room: RoomData) {
  const start = wallRunOffset(item, wall, room);
  return { start, end: start + wallRunSpan(item, wall, room) };
}

function sharesMicrowaveBand(item: PlacedCabinet, microwave: PlacedCabinet, room: RoomData): boolean {
  const band = elevationBox(microwave, room);
  const box = elevationBox(item, room);
  return band.bottom < box.bottom + box.height - 0.05 && box.bottom < band.bottom + band.height - 0.05;
}

/** Upper-run pieces that stand in the microwave's own height band. The bridge above it does not. */
function bandNeighbors(microwave: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): PlacedCabinet[] {
  const wall = cabinetWall(microwave, room);
  return placed.filter((item) => {
    if (item.uid === microwave.uid || cabinetWall(item, room) !== wall) return false;
    if (item.placement !== "wall" && item.placement !== "tall") return false;
    return sharesMicrowaveBand(item, microwave, room);
  });
}

/**
 * The open inches between the microwave (walking out through anything already
 * touching it, such as the bridge's 3/4" board) and the next upper piece.
 * Null when that side already touches, or when nothing stands beyond the gap.
 */
export function openGapBesideMicrowave(
  microwave: PlacedCabinet,
  side: "left" | "right",
  placed: readonly PlacedCabinet[],
  room: RoomData,
): { start: number; width: number; toward: PlacedCabinet } | null {
  const wall = cabinetWall(microwave, room);
  if (!wall) return null;
  const pieces = bandNeighbors(microwave, placed, room);
  const span = spanOf(microwave, wall, room);
  let edge = side === "right" ? span.end : span.start;
  for (let guard = 0; guard < 8; guard += 1) {
    const touching = pieces.find((item) => {
      const piece = spanOf(item, wall, room);
      if (side === "right") return Math.abs(piece.start - edge) <= TOUCH_IN && piece.end > edge + TOUCH_IN;
      return Math.abs(piece.end - edge) <= TOUCH_IN && piece.start < edge - TOUCH_IN;
    });
    if (!touching) break;
    const touched = spanOf(touching, wall, room);
    edge = side === "right" ? touched.end : touched.start;
  }
  const next = pieces
    .map((item) => ({ item, ...spanOf(item, wall, room) }))
    .filter((piece) => side === "right" ? piece.start > edge + TOUCH_IN : piece.end < edge - TOUCH_IN)
    .sort((a, b) => side === "right" ? a.start - b.start : b.end - a.end)[0];
  if (!next) return null;
  const width = side === "right" ? next.start - edge : edge - next.end;
  if (width < MIN_GAP_IN) return null;
  return { start: side === "right" ? edge : next.end, width, toward: next.item };
}

function gapAlreadyFilled(placed: readonly PlacedCabinet[], wall: string, start: number, end: number, room: RoomData): boolean {
  return placed.some((item) => {
    if (!isFillerItem(item) || item.placement !== "wall" || cabinetWall(item, room) !== wall) return false;
    const span = spanOf(item, wall, room);
    return span.start < end - 0.05 && span.end > start + 0.05;
  });
}

function makeWallFiller(input: {
  wall: string;
  start: number;
  width: number;
  neighbor: PlacedCabinet;
  side: "left" | "right";
  fillers: readonly CatalogFillerCandidate[];
  room: RoomData;
  styleId: number | null;
  makeUid: () => string;
  wallHeightIn: number | null;
}): PlacedCabinet | null {
  const stock = catalogFillerForGap(input.fillers, input.width, "wall");
  if (!stock) return null;
  const depth = Number(input.neighbor.depth) > 0 ? Number(input.neighbor.depth) : 12;
  const spot = wallPlacementAt(input.start, input.width, depth, input.wall as WallSide, input.room);
  if (!spot) return null;
  const height = Number(input.neighbor.height) || input.wallHeightIn || 30;
  const mountBottom = input.neighbor.mountBottom ?? 54;
  return {
    uid: input.makeUid(),
    cabinetId: stock.id,
    masterCode: stock.masterCode,
    description: fittedCatalogFillerDescription(stock, input.width),
    category: stock.category ?? "Filler",
    subCategory: stock.subCategory ?? "Filler",
    placement: "wall",
    ...spot,
    width: input.width,
    nominalWidth: Number(stock.width) || input.width,
    depth,
    height,
    mountBottom,
    styleId: input.neighbor.styleId ?? input.styleId,
    numberOfDoors: 0,
    numberOfDrawers: 0,
    fillerBillingRole: "primary",
    fillerTotalWidth: input.width,
    fillerForCabinetUid: input.neighbor.uid,
    fillerPlacementMode: input.side === "right" ? "left" : "right",
  } as PlacedCabinet;
}
