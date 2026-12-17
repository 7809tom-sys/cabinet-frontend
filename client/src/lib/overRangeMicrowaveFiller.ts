/**
 * The upper run beside an over-the-range microwave closes WITHOUT a filler against it.
 *
 * Tom, Dec 16 2026 (voice): a filler never sits next to the microwave / over-range
 * upper. It is a hard ban, not a preference. This pass used to seat a catalog wall
 * filler in the open strip between the bridge's 3/4" board (or the microwave) and the
 * next wall cabinet (PR #685). It now reclaims that strip with cabinets only:
 *  1. the plain wall cabinet beside the strip becomes the same-family stock row that
 *     is exactly that much wider (when the line sells it and wallCatalog is given), or
 *  2. the chain of plain wall cabinets beside the strip slides up against the board,
 *     so the strip moves to the far end of the chain: nothing beyond it (the upper run
 *     simply ends), or one catalog filler up to the line's cap against the next fixed piece.
 * When neither works the strip is left open and named in the notes; the end-of-build
 * range run guard (autoDesignRangeRunGuard) re-tiles it or puts it on the review list.
 */
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { autoDesignFillerMaxIn } from "./autoDesignSeamFillers";
import {
  cabinetWall,
  clampFillerExtensionIn,
  dim,
  elevationBox,
  freeSegmentsOnWall,
  isCornerCabinet,
  isFillerItem,
  isOverRangeMicrowave,
  isPanelItem,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";

const TOUCH_IN = 0.08;
const MIN_GAP_IN = 0.125;
const TOM_RULE = " (Tom, Dec 16 2026)";

function isPlainWallCabinet(item: PlacedCabinet): boolean {
  if (item.placement !== "wall" || isFillerItem(item) || isPanelItem(item)) return false;
  if (item.overRangeMicrowaveBridge || item.refrigeratorAssemblyId || item.refrigeratorAssemblyRole) return false;
  return /^W\d/i.test(String(item.masterCode ?? "").replace(/[^A-Z0-9]/gi, ""));
}

/** Same family as the neighbour (W, plain wall), same height and depth, exactly widthIn wide. */
function widerStockRow(neighbor: PlacedCabinet, widthIn: number, wallCatalog: readonly DesignCabinet[]): DesignCabinet | null {
  const height = Number(neighbor.height) || 0;
  const depth = Number(neighbor.depth) || 12;
  const matches = wallCatalog.filter((row) => row.placement === "wall" && row.id > 0
    && /^W\d+$/i.test(row.masterCode)
    && Math.abs(dim(row.width, 0) - widthIn) <= 0.01
    && Math.abs(dim(row.height, 0) - height) <= 0.25
    && Math.abs(dim(row.depth, 12) - depth) <= 1.01);
  return matches[0] ?? null;
}

export function closeOverRangeMicrowaveSideGaps(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  wallHeightIn?: number | null;
  /** Stock wall cabinets, so the neighbour can grow to close the strip. Optional. */
  wallCatalog?: readonly DesignCabinet[];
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
      const neighbor = gap.toward;
      // 1. A wider stock cabinet in the same spot.
      const nSpanNow = spanOf(neighbor, wall, input.room);
      const grownSpan = side === "right" ? { start: gap.start, end: nSpanNow.end } : { start: nSpanNow.start, end: gap.start + gap.width };
      const blocked = working.some((item) => item.uid !== neighbor.uid && item.uid !== microwave.uid && cabinetWall(item, input.room) === wall
        && (item.placement === "wall" || item.placement === "tall") && (() => {
          const o = spanOf(item, wall, input.room);
          if (!(o.start < grownSpan.end - 0.05 && o.end > grownSpan.start + 0.05)) return false;
          const a = elevationBox(neighbor, input.room);
          const b = elevationBox(item, input.room);
          return a.bottom < b.bottom + b.height - 0.05 && b.bottom < a.bottom + a.height - 0.05;
        })());
      const grown = !blocked && isPlainWallCabinet(neighbor) && input.wallCatalog
        ? widerStockRow(neighbor, (Number(neighbor.width) || 0) + gap.width, input.wallCatalog)
        : null;
      if (grown) {
        const newWidth = dim(grown.width, 0);
        const nSpan = spanOf(neighbor, wall, input.room);
        const along = side === "right" ? gap.start : nSpan.start;
        const spot = wallPlacementAt(along, newWidth, Number(neighbor.depth) || 12, wall as WallSide, input.room);
        const replacement: PlacedCabinet = {
          ...neighbor,
          ...spot,
          cabinetId: grown.id,
          masterCode: grown.masterCode,
          description: grown.description,
          width: newWidth,
          numberOfDoors: grown.numberOfDoors,
          numberOfDrawers: grown.numberOfDrawers,
          catalogImageUrl: grown.catalogImageUrl ?? neighbor.catalogImageUrl ?? null,
        };
        working = working.map((item) => (item.uid === neighbor.uid ? replacement : item));
        notes.push(neighbor.masterCode + " became " + grown.masterCode + " to close the " + formatGap(gap.width) + " on the " + side + " of " + microwave.masterCode + "; no filler beside the microwave" + TOM_RULE + ".");
        continue;
      }
      // 2. Slide the chain of plain wall cabinets up against the microwave side.
      const slid = slideChainTowardMicrowave({ microwave, side, gap, wall, working, room: input.room, maxGap, fillers: input.fillers, styleId: input.styleId, makeUid: input.makeUid, wallHeightIn: input.wallHeightIn ?? null });
      if (slid) {
        working = slid.placed;
        notes.push(slid.note);
        continue;
      }
      notes.push("The " + formatGap(gap.width) + " opening beside " + microwave.masterCode + " on " + wall + " was left for the range run guard: no filler may sit beside the microwave" + TOM_RULE + " and no stock cabinet closed it here.");
    }
  }
  return { placed: working, notes };
}

function isCornerFlank(item: PlacedCabinet, placed: readonly PlacedCabinet[], wall: string, room: RoomData): boolean {
  if (/^Corner rule: .*beside the diagonal/.test(String(item.autoPlacedReason ?? ""))) return true;
  const s = spanOf(item, wall, room);
  return placed.some((other) => {
    if (other.uid === item.uid || other.placement !== "wall") return false;
    if (!isCornerCabinet(other.masterCode, other.description ?? undefined, other.cornerType ?? null) && !/^DCW/i.test(other.masterCode ?? "")) return false;
    let o: { start: number; end: number };
    try {
      o = spanOf(other, wall, room);
    } catch {
      return false;
    }
    return Math.abs(o.start - s.end) <= TOUCH_IN || Math.abs(o.end - s.start) <= TOUCH_IN;
  });
}

function slideChainTowardMicrowave(input: {
  microwave: PlacedCabinet;
  side: "left" | "right";
  gap: { start: number; width: number; toward: PlacedCabinet };
  wall: string;
  working: PlacedCabinet[];
  room: RoomData;
  maxGap: number;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  wallHeightIn: number | null;
}): { placed: PlacedCabinet[]; note: string } | null {
  const { microwave, side, gap, wall, room } = input;
  const pieces = bandNeighbors(microwave, input.working, room);
  const chain: PlacedCabinet[] = [];
  let current: PlacedCabinet | undefined = gap.toward;
  for (let guard = 0; current && guard < 8; guard += 1) {
    // The corner flank (W09/W12 flush with the DCW, Tom's corner rule) never moves: it is the
    // fixed piece the chain closes against.
    if (chain.length > 0 && isCornerFlank(current, input.working, wall, room)) break;
    if (!isPlainWallCabinet(current) || isCornerFlank(current, input.working, wall, room)) return null;
    chain.push(current);
    const s = spanOf(current, wall, room);
    const edge = side === "right" ? s.end : s.start;
    current = pieces.find((item) => {
      if (chain.includes(item)) return false;
      const p = spanOf(item, wall, room);
      return side === "right" ? Math.abs(p.start - edge) <= TOUCH_IN : Math.abs(p.end - edge) <= TOUCH_IN;
    });
  }
  if (current && !isCornerFlank(current, input.working, wall, room)) return null;
  const last = spanOf(chain[chain.length - 1]!, wall, room);
  const farEdge = side === "right" ? last.end : last.start;
  const beyond = pieces
    .filter((item) => !chain.includes(item))
    .map((item) => ({ item, ...spanOf(item, wall, room) }))
    .filter((p) => side === "right" ? p.start >= farEdge - TOUCH_IN : p.end <= farEdge + TOUCH_IN)
    .sort((a, b) => side === "right" ? a.start - b.start : b.end - a.end)[0];
  // The chain moves up to the gap, but never into anything already hanging there (the bridge's
  // 3/4" board above the microwave, the microwave itself when the chain reaches its height band).
  const nearSpan = spanOf(chain[0]!, wall, room);
  const nearEdge = side === "right" ? nearSpan.start : nearSpan.end;
  const overlapsVertically = (item: PlacedCabinet) => chain.some((piece) => {
    const a = elevationBox(piece, room);
    const b = elevationBox(item, room);
    return a.bottom < b.bottom + b.height - 0.05 && b.bottom < a.bottom + a.height - 0.05;
  });
  const obstacles = input.working
    .filter((item) => !chain.includes(item) && cabinetWall(item, room) === wall && (item.placement === "wall" || item.placement === "tall" || item.placement === "appliance") && overlapsVertically(item))
    .map((item) => spanOf(item, wall, room))
    .filter((o) => side === "right" ? o.end <= nearEdge + TOUCH_IN && o.end > nearEdge - gap.width - TOUCH_IN : o.start >= nearEdge - TOUCH_IN && o.start < nearEdge + gap.width + TOUCH_IN);
  const room_ = side === "right"
    ? nearEdge - Math.max(nearEdge - gap.width, ...obstacles.map((o) => o.end))
    : Math.min(nearEdge + gap.width, ...obstacles.map((o) => o.start)) - nearEdge;
  const move = Math.max(0, Math.min(gap.width, room_));
  if (move < MIN_GAP_IN) return null;
  const shift = side === "right" ? -move : move;
  let filler: PlacedCabinet | null = null;
  let farGap = 0;
  // Nothing on this wall beyond the chain: the run may still end against a corner cabinet on the
  // next wall or the wall end. Then the strip moves there (one filler at the far end), it is not
  // left as a blank spot.
  let farLimit: number | null = beyond ? (side === "right" ? beyond.start : beyond.end) : null;
  if (farLimit == null) {
    const others = input.working.filter((item) => !chain.includes(item));
    const free = freeSegmentsOnWall(wall as WallSide, room, others, [], 0.01, 0, "wall", false, undefined, 12)
      .find((segment) => farEdge >= segment.start - TOUCH_IN && farEdge <= segment.start + segment.length + TOUCH_IN);
    if (free) {
      const end = side === "right" ? free.start + free.length : free.start;
      if (Math.abs(end - farEdge) <= TOUCH_IN) farLimit = end;
    }
  }
  if (farLimit != null) {
    farGap = (side === "right" ? farLimit - farEdge : farEdge - farLimit) + move;
    if (farGap > input.maxGap + 0.05) return null;
    const stock = catalogFillerForGap(input.fillers, farGap, "wall");
    if (!stock) return null;
    const neighbor = chain[chain.length - 1]!;
    const depth = clampFillerExtensionIn(Number(neighbor.depth) > 0 ? Number(neighbor.depth) : 12, "wall");
    const start = side === "right" ? farEdge + shift : farLimit;
    filler = {
      uid: input.makeUid(),
      cabinetId: stock.id,
      masterCode: stock.masterCode,
      description: fittedCatalogFillerDescription(stock, farGap),
      category: stock.category ?? "Filler",
      subCategory: stock.subCategory ?? "Filler",
      placement: "wall",
      ...wallPlacementAt(start, farGap, depth, wall as WallSide, room),
      width: farGap,
      nominalWidth: Number(stock.width) || farGap,
      depth,
      height: Number(neighbor.height) || input.wallHeightIn || 30,
      mountBottom: neighbor.mountBottom,
      styleId: neighbor.styleId ?? input.styleId,
      numberOfDoors: 0,
      numberOfDrawers: 0,
      fillerBillingRole: "primary",
      fillerTotalWidth: farGap,
      fillerForCabinetUid: neighbor.uid,
      fillerPlacementMode: side === "right" ? "right" : "left",
    } as PlacedCabinet;
  }
  const ids = new Set(chain.map((item) => item.uid));
  const moved = input.working.map((item) => {
    if (!ids.has(item.uid)) return item;
    const s = spanOf(item, wall, room);
    return { ...item, ...wallPlacementAt(s.start + shift, Number(item.width) || s.end - s.start, Number(item.depth) || 12, wall as WallSide, room) };
  });
  const codes = chain.map((item) => item.masterCode).join(", ");
  return {
    placed: filler ? [...moved, filler] : moved,
    note: codes + " slid " + formatGap(move) + " toward " + microwave.masterCode + " so no filler sits beside it" + TOM_RULE
      + (filler ? "; " + filler.masterCode + " closes the " + formatGap(farGap) + " at the far end." : "; the upper run simply ends that much sooner."),
  };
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
