/**
 * End-of-build guard: no filler beside the range or the microwave, and no blank spot in a run.
 *
 * Tom, Dec 16 2026 (voice, 5:27-5:44 PM CT), HARD RULES:
 *  1. A filler never sits next to the range (base row) or next to the microwave / over-range
 *     bridge (upper row). It is a ban, not a preference.
 *  2. A run never keeps a blank open spot; the plan reads as one continuous piece of furniture.
 *
 * Earlier passes (15-rule repack, minimum filler, slide to corner, microwave side pass) can still
 * end a build with a strip against the range or a hole beside the microwave, because the range
 * flank planner runs once, early (autoDesignRangeFlanks). This guard runs after every late pass:
 *  - It re-plans the base run on each side of a range that touches a filler or a gap: real stock
 *    cabinets stand against the range (B09 | RANGE | B09, a 3DB that fits ...), the range may use
 *    what is left of its 3 in wiggle, and any leftover goes to the far end of the flank (the wall
 *    end, the corner side or the next cabinet), never beside the range.
 *  - It re-plans the uppers on each side of the over-range assembly (bridge, microwave, hood and
 *    the bridge's 3/4 in board) the same way, lining the uppers up with the bases where it can.
 *  - It closes any remaining blank gap (up to the line's filler cap) between two pieces of the same
 *    row with one catalog filler, unless that gap touches the range assembly; what it cannot fix is
 *    named on the review list instead of being left silently.
 * Tom, Dec 16 2026 (6:31 PM CT): "you can never have fillers on an exposed side of a cabinet where it's
 * outside of the cabinet, facing nothing, or between a range and a microwave." So leftover goes only
 * where a filler's outer face is legal: against a room wall, in a corner, or butted to another piece.
 * An open run end (island or peninsula tip, a doorway or window, a run that stops short of a wall) is
 * never a seat. When no legal seat exists the run is re-tiled with stock sizes; if that fails too, the
 * review list says so. The same check runs over every filler in the plan at the end of this guard.
 * Nothing here touches corner cabinets, sink bases, appliances other than the range assembly,
 * talls, the refrigerator assembly or required corner fillers.
 */
import {
  STD,
  cabinetWall,
  dim,
  freeSegmentsOnWall,
  isBlindCorner,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  isSinkBaseCabinet,
  isStacker,
  wallPlacementAt,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
  type WallSide,
} from "./design";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { isProtectedCornerFiller } from "./autoDesignFillerConsolidation";
import { autoDesignStandardUpperRows } from "./autoDesignWallCabinets";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import { CORNER_GAP_FILLER_REASON_PREFIX, fillersOnExposedEnds, runSideIsLegalEnd } from "./autoDesignExposedFillerEnds";
import { lazySusanCornerClass } from "./autoDesignLazySusanCornerUppers";

const EDGE_IN = 0.1;
const NOISE_IN = 0.125;
/** Tom, Dec 18 2026: the lazy Susan corner filler beside the range may narrow to 3/4 in if needed. */
export const LAZY_SUSAN_RANGE_FILLER_MIN_IN = 0.75;
const STEP_IN = 0.125;
/** Casing clearance (3 in) plus slack: a run edge this close to a window or door ends at the opening. */
const OPENING_GAP_REACH_IN = 3.5;
/** A run end whose leftover is at most this far from an opening's casing is "ending at the opening". */
const OPENING_FACE_REACH_IN = 12;
/** A blank gap wider than this is a deliberate opening (window, dishwasher space ...), not a seam. */
const BLANK_GAP_MAX_IN = 12;
const STANDARD_WALLS: WallSide[] = ["top", "right", "bottom", "left"];

type Span = { start: number; end: number };
type Layer = "base" | "wall";

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const roundEighth = (value: number) => Math.round(value * 8) / 8;
const fmt = (value: number) => (Math.round(value * 8) / 8) + "″";

function spanOf(item: PlacedCabinet, wall: string, room: RoomData): Span {
  const start = wallRunOffset(item, wall, room);
  return { start, end: start + wallRunSpan(item, wall, room) };
}

function onWall(item: PlacedCabinet, wall: string, room: RoomData): boolean {
  if (item.islandFace) return false;
  try {
    return cabinetWall(item, room) === wall;
  } catch {
    return false;
  }
}

function isUpperLevel(item: PlacedCabinet): boolean {
  if (item.placement === "wall") return true;
  if (/^HOOD/i.test(item.masterCode ?? "")) return true;
  return item.placement === "appliance" && (Number(item.mountBottom) || 0) > 30;
}

function inLayer(item: PlacedCabinet, layer: Layer): boolean {
  if (item.placement === "tall") return true;
  if (layer === "wall") return isUpperLevel(item);
  return !isUpperLevel(item) && (item.placement === "base" || item.placement === "appliance");
}

function isRefrigeratorPiece(item: PlacedCabinet): boolean {
  return isRefrigerator(item) || Boolean(item.refrigeratorAssemblyId) || Boolean(item.refrigeratorAssemblyRole);
}

export function isRangeAppliance(item: PlacedCabinet): boolean {
  return item.placement === "appliance" && isRangeOrOven(item.masterCode, item.description) && !isUpperLevel(item);
}

/** The range plus everything hung over it, and the bridge's own 3/4 in board. */
export function rangeAssembly(range: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): PlacedCabinet[] {
  const wall = cabinetWall(range, room) as string;
  const span = spanOf(range, wall, room);
  const out: PlacedCabinet[] = [range];
  for (const item of placed) {
    if (item.uid === range.uid || !onWall(item, wall, room) || !isUpperLevel(item)) continue;
    if (isPanelItem(item) || isFillerItem(item)) continue;
    const s = spanOf(item, wall, room);
    const over = s.start >= span.start - 0.5 && s.end <= span.end + 0.5;
    const hangs = item.overRangeMicrowaveBridge === true || /^HOOD/i.test(item.masterCode ?? "") || item.placement === "appliance";
    if (over && hangs) out.push(item);
  }
  const upper = out.filter((item) => item !== range).map((item) => spanOf(item, wall, room));
  for (const item of placed) {
    if (!onWall(item, wall, room) || item.placement !== "wall" || !isPanelItem(item) || isFillerItem(item)) continue;
    const s = spanOf(item, wall, room);
    if (s.end - s.start > 1.01) continue;
    if (upper.some((u) => Math.abs(u.end - s.start) <= EDGE_IN || Math.abs(u.start - s.end) <= EDGE_IN)) out.push(item);
  }
  return out;
}

function isLooseFiller(item: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  return isFillerItem(item) && !isPanelItem(item) && !isRefrigeratorPiece(item) && !item.fillerTransitionKind
    && item.integratedWallBlindFiller !== true && !isProtectedCornerFiller(item, placed, room)
    && !/required|blind/i.test(String(item.fillerPieceGroupId ?? ""));
}

/**
 * A cabinet another piece is tied to (a miter pair, a stacker on top, a filler fitted to it that is
 * not a loose run filler) stays where it is: re-planning it would orphan that piece.
 */
function isTiedTo(item: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  return placed.some((other) => other.uid !== item.uid && (
    other.stackedOnCabinetUid === item.uid
    || other.fillerTransitionNeighborUid === item.uid
    || (other.fillerForCabinetUid === item.uid && !isLooseFiller(other, placed, room))
  ));
}

/** A cabinet closed up against a corner cabinet (the DCW's W09/W12 flank, the B42 beside a blind) stays put. */
function touchesCornerCabinet(item: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  let wall: string;
  try {
    wall = cabinetWall(item, room) as string;
  } catch {
    return false;
  }
  const s = spanOf(item, wall, room);
  const layer: Layer = isUpperLevel(item) ? "wall" : "base";
  return placed.some((other) => {
    if (other.uid === item.uid || !inLayer(other, layer)) return false;
    if (!isCornerCabinet(other.masterCode, other.description ?? undefined, other.cornerType ?? null) && !/^DCW/i.test(other.masterCode ?? "")) return false;
    let o: Span;
    try {
      o = spanOf(other, wall, room);
    } catch {
      return false;
    }
    return Math.abs(o.start - s.end) <= EDGE_IN || Math.abs(o.end - s.start) <= EDGE_IN;
  });
}

function isDiagonalFlank(item: PlacedCabinet): boolean {
  return /^Corner rule: .*beside the diagonal/.test(String(item.autoPlacedReason ?? ""));
}

function isPlainBase(item: PlacedCabinet): boolean {
  return item.placement === "base" && !isFillerItem(item) && !isPanelItem(item) && !isSinkBaseCabinet(item)
    && !isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null) && !isRefrigeratorPiece(item)
    && /^(?:\d?DB|B|BD|BTB|BT)\d/i.test(String(item.masterCode ?? "").replace(/[^A-Z0-9]/gi, ""));
}

function isPlainUpper(item: PlacedCabinet): boolean {
  return item.placement === "wall" && !isFillerItem(item) && !isPanelItem(item) && !isRefrigeratorPiece(item)
    && item.overRangeMicrowaveBridge !== true && !isStacker(item) && !isDiagonalFlank(item)
    && !isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)
    && /^W\d/i.test(String(item.masterCode ?? "").replace(/[^A-Z0-9]/gi, ""));
}

/** Stock widths for the range flanks: drawer bases first (Tom's drawers-beside-range habit), else plain bases. */
export function rangeFlankStock(baseCatalog: readonly DesignCabinet[], prefer: "drawer" | "plain" = "drawer"): Map<number, DesignCabinet> {
  const byWidth = new Map<number, DesignCabinet>();
  const drawer = (row: DesignCabinet) => /^3DB\d+$/i.test(row.masterCode);
  const plain = (row: DesignCabinet) => /^B\d+$/i.test(row.masterCode);
  const rank = (row: DesignCabinet) => (prefer === "drawer" ? (drawer(row) ? 0 : plain(row) ? 1 : 9) : (plain(row) ? 0 : drawer(row) ? 1 : 9));
  for (const row of baseCatalog) {
    if (row.placement !== "base" || !(row.id > 0)) continue;
    if (rank(row) > 1) continue;
    if (isSinkBaseCabinet(row) || isFillerItem(row) || isPanelItem(row) || isCornerCabinet(row.masterCode, row.description ?? undefined, row.cornerType ?? null)) continue;
    const width = dim(row.width, 0);
    const height = dim(row.height, 0);
    if (!(width >= 9 - 0.01) || width > 36 + 0.01) continue;
    if (height > 0 && Math.abs(height - STD.BASE_HEIGHT) > 1) continue;
    const key = Math.round(width * 8) / 8;
    const existing = byWidth.get(key);
    if (!existing || rank(row) < rank(existing)) byWidth.set(key, row);
  }
  return byWidth;
}

type SideFill = { widths: number[]; leftover: number; score: number };

/**
 * Real cabinets against the range for a flank of length len, leftover only at the far end.
 * The piece against the range is listed first.
 */
export function bestRangeFlankFill(len: number, widths: readonly number[], fillerMaxIn: number, maxPieces = 3, keepWidths: readonly number[] = []): SideFill | null {
  if (len < NOISE_IN) return { widths: [], leftover: Math.max(0, len), score: 0 };
  const sorted = [...widths].sort((a, b) => b - a);
  let best: SideFill | null = null;
  const pick: number[] = [];
  const visit = (total: number) => {
    if (pick.length > 0) {
      const leftover = round3(len - total);
      if (leftover >= -0.01 && leftover <= fillerMaxIn + 0.01) {
        const adjacent = pick[0]!;
        const score = (leftover >= NOISE_IN ? 100 + leftover * 10 : 0) + pick.length * 2
          + (adjacent < 15 ? 3 : 0) + pick.filter((w) => w < 12).length
          // The cabinets that were there stay when they still fit (the uppers already follow them).
          + pick.filter((w) => !keepWidths.some((k) => Math.abs(k - w) <= 0.01)).length * 1.5;
        if (!best || score < best.score - 1e-9) best = { widths: [...pick], leftover: Math.max(0, leftover), score };
      }
    }
    if (pick.length >= maxPieces) return;
    for (const width of sorted) {
      if (pick.length && width > pick[pick.length - 1]! + 0.01) continue; // non-increasing: one ordering per combo
      if (total + width > len + 0.01) continue;
      pick.push(width);
      visit(total + width);
      pick.pop();
    }
  };
  visit(0);
  return best;
}

function placeCatalogRow(row: DesignCabinet, along: number, wall: WallSide, room: RoomData, styleId: number | null, uid: string, extra: Partial<PlacedCabinet>, reason: string): PlacedCabinet {
  const width = dim(row.width, 0);
  const depth = dim(row.depth, extra.placement === "wall" ? STD.WALL_DEPTH : STD.BASE_DEPTH);
  return {
    uid,
    cabinetId: row.id,
    masterCode: row.masterCode,
    description: row.description,
    category: row.category,
    subCategory: row.subCategory,
    placement: row.placement,
    ...wallPlacementAt(along, width, depth, wall, room),
    width,
    depth,
    height: dim(row.height, extra.placement === "wall" ? STD.WALL_HEIGHT : STD.BASE_HEIGHT),
    numberOfDoors: row.numberOfDoors,
    numberOfDrawers: row.numberOfDrawers,
    catalogImageUrl: row.catalogImageUrl ?? null,
    constructionMethod: row.constructionMethod ?? null,
    styleId,
    autoPlacedReason: reason,
    ...extra,
  } as PlacedCabinet;
}

function placeFiller(stock: CatalogFillerCandidate, along: number, width: number, layer: Layer, wall: WallSide, room: RoomData, styleId: number | null, uid: string, mount: { height: number; mountBottom?: number }, reason: string): PlacedCabinet {
  const depth = layer === "wall" ? STD.WALL_DEPTH : STD.BASE_DEPTH;
  return {
    uid,
    cabinetId: stock.id,
    masterCode: stock.masterCode,
    description: fittedCatalogFillerDescription(stock, width),
    category: stock.category ?? "Filler",
    subCategory: stock.subCategory ?? "Filler",
    placement: layer,
    ...wallPlacementAt(along, width, depth, wall, room),
    width,
    depth,
    height: mount.height,
    ...(layer === "wall" ? { mountBottom: mount.mountBottom ?? STD.WALL_MOUNT_BOTTOM } : {}),
    styleId,
    fillerBillingRole: "primary",
    fillerTotalWidth: width,
    autoPlacedReason: reason,
    numberOfDoors: 0,
    numberOfDrawers: 0,
  } as PlacedCabinet;
}

/**
 * Tom, Dec 20 2026: "FILLER MUST PUT IN THE GAP" (beside the corner cabinet).
 *
 * A 36 in lazy Susan / easy-reach corner (LS36 / ERB36) seated on the perpendicular wall reaches 36 in along
 * this wall, so the base run that stops at its face can leave a small gap (3DB24 ends 106.25, ERB36 face at
 * 108). blankRunGaps only sees gaps between two pieces of the same wall, and the exposed-end check reads that
 * corner end as open (its corner square is 24 + 3.5 in), so the range flank leaves the gap empty and the
 * countertop splits there. This last pass seats one catalog filler in that gap, only when the gap runs right
 * up to the face of a corner cabinet seated at that corner on the perpendicular wall, is within the filler
 * cap, and does not touch the range. Runs after the range guard so the flank re-plan (which removes fillers
 * beside the range) is left exactly as it was.
 */
export function fillGapsBesidePerpendicularCornerCabinet(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  wallIds: readonly string[];
  fillers: readonly CatalogFillerCandidate[];
  fillerMaxIn: number;
  styleId: number | null;
  makeUid: () => string;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): { placed: PlacedCabinet[]; notes: string[]; changed: boolean } {
  const { room } = input;
  let working = [...input.placed];
  const notes: string[] = [];
  let changed = false;
  const label = (wall: string) => input.wallLabelOf?.(wall) ?? wall;
  for (const wall of input.wallIds) {
    if (!STANDARD_WALLS.includes(wall as WallSide)) continue;
    const frame = wallRunFrame(wall, room);
    if (!frame) continue;
    for (const side of ["start", "end"] as const) {
      const join = wallRunJoinAt(frame, side, room);
      if (!join || join.turnDeg !== 90) continue;
      const other = join.frame;
      const vertex = side === "start" ? frame.start : frame.end;
      const joinAtOtherStart = Math.hypot(vertex.x - other.start.x, vertex.y - other.start.y) <= 1;
      const bases = () => working.filter((item) => onWall(item, wall, room) && inLayer(item, "base") && !item.islandFace)
        .map((item) => ({ item, ...spanOf(item, wall, room) }))
        .filter((piece) => piece.end - piece.start > 0.01);
      for (const corner of working) {
        if (corner.islandFace || corner.placement !== "base" || cabinetWall(corner, room) !== other.id) continue;
        if (isFillerItem(corner) || isPanelItem(corner)) continue;
        if (!isCornerCabinet(corner.masterCode, corner.description, corner.cornerType ?? null)) continue;
        const co = spanOf(corner, other.id, room);
        const seated = joinAtOtherStart ? co.start <= 1 : other.length - co.end <= 1;
        if (!seated) continue;
        const faceSpan = spanOf(corner, wall, room);
        // Face of the corner cabinet along this wall, and how far it reaches in from the corner.
        const face = side === "end" ? faceSpan.start : faceSpan.end;
        const reach = side === "end" ? frame.length - face : face;
        if (reach <= 0.5 || reach > 48) continue;
        const row = bases();
        // Something already stands in the corner square on this wall (a corner cabinet on this wall): not ours.
        if (row.some((piece) => side === "end" ? piece.end > face + 0.6 : piece.start < face - 0.6)) continue;
        const candidates = row.filter((piece) => side === "end" ? piece.end <= face + 0.1 : piece.start >= face - 0.1);
        if (!candidates.length) continue;
        const last = candidates.sort((a, b) => side === "end" ? b.end - a.end : a.start - b.start)[0]!;
        const gapStart = side === "end" ? last.end : face;
        const gapEnd = side === "end" ? face : last.start;
        const gapIn = round3(gapEnd - gapStart);
        if (gapIn < NOISE_IN || gapIn > input.fillerMaxIn + 0.01) continue;
        if (isRangeAppliance(last.item)) continue;
        // Only a run that ends in a real cabinet (or its filler) is closed; an appliance end keeps its own rules.
        if (last.item.placement !== "base") continue;
        const filler = catalogFillerForGap(input.fillers, gapIn, "base");
        if (!filler) continue;
        const neighbor = last.item;
        working = [...working, placeFiller(filler, gapStart, gapIn, "base", wall as WallSide, room, neighbor.styleId ?? input.styleId, input.makeUid(), { height: STD.BASE_HEIGHT },
          CORNER_GAP_FILLER_REASON_PREFIX + ": FILLER MUST PUT IN THE GAP): the " + fmt(gapIn) + " between " + neighbor.masterCode + " and " + corner.masterCode + ".")];
        changed = true;
        notes.push("Filler in the gap beside the corner cabinet on " + label(wall) + ": " + filler.masterCode + " closes the " + fmt(gapIn) + " between " + neighbor.masterCode + " and the face of " + corner.masterCode + " (Tom, Dec 20 2026: FILLER MUST PUT IN THE GAP).");
        // The uppers above: an upper gap over the new base filler only counts as a blank spot once a base stands
        // below it, so close that same gap on the wall row too (the uppers follow the bases).
        const uppers = working.filter((item) => onWall(item, wall, room) && inLayer(item, "wall") && !item.islandFace)
          .map((item) => ({ item, ...spanOf(item, wall, room) }))
          .filter((piece) => piece.end - piece.start > 0.01);
        const before = uppers.filter((piece) => side === "end" ? piece.end <= gapStart + 0.1 : piece.start >= gapEnd - 0.1)
          .sort((a, b) => side === "end" ? b.end - a.end : a.start - b.start)[0];
        const after = uppers.filter((piece) => side === "end" ? piece.start >= gapEnd - 0.1 : piece.end <= gapStart + 0.1)
          .sort((a, b) => side === "end" ? a.start - b.start : b.end - a.end)[0];
        const covered = uppers.some((piece) => piece.start < gapEnd - 0.05 && piece.end > gapStart + 0.05);
        if (before && after && !covered && Math.abs((side === "end" ? before.end : before.start) - (side === "end" ? gapStart : gapEnd)) <= 0.1) {
          const upperGapStart = side === "end" ? before.end : after.end;
          const upperGapEnd = side === "end" ? after.start : before.start;
          const upperGapIn = round3(upperGapEnd - upperGapStart);
          if (upperGapIn >= NOISE_IN && upperGapIn <= input.fillerMaxIn + 0.01) {
            const upperFiller = catalogFillerForGap(input.fillers, upperGapIn, "wall");
            if (upperFiller) {
              const upperNeighbor = before.item.placement === "wall" && !isFillerItem(before.item) ? before.item : after.item;
              working = [...working, placeFiller(upperFiller, upperGapStart, upperGapIn, "wall", wall as WallSide, room, upperNeighbor.styleId ?? input.styleId, input.makeUid(),
                { height: Number(upperNeighbor.height) || 30, mountBottom: Number(upperNeighbor.mountBottom) || STD.WALL_MOUNT_BOTTOM },
                CORNER_GAP_FILLER_REASON_PREFIX + ", upper): the " + fmt(upperGapIn) + " over the base filler beside " + corner.masterCode + ".")];
              notes.push("Upper filler beside the corner cabinet on " + label(wall) + ": " + upperFiller.masterCode + " closes the " + fmt(upperGapIn) + " upper gap over the new base filler beside " + corner.masterCode + ".");
            }
          }
        }
        break;
      }
    }
  }
  return { placed: working, notes, changed };
}

export type RangeRunGuardInput = {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  wallIds: readonly string[];
  baseCatalog: readonly DesignCabinet[];
  wallCatalog: readonly DesignCabinet[];
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  wallHeightIn: number;
  fillerMaxIn: number;
  /** Inches the range may still slide toward the run start (left) / run end (right). */
  rangeRoom: (range: PlacedCabinet) => { left: number; right: number };
  wallLabelOf?: (wallId: string) => string | null | undefined;
};

export type RangeRunGuardResult = {
  placed: PlacedCabinet[];
  notes: string[];
  findings: DesignerReviewFinding[];
  changed: boolean;
};

/** Fillers that touch the range (base row) or the over-range assembly (upper row). */
export function fillersTouchingRangeAssembly(placed: readonly PlacedCabinet[], room: RoomData): PlacedCabinet[] {
  const out = new Map<string, PlacedCabinet>();
  for (const range of placed.filter(isRangeAppliance)) {
    const wall = cabinetWall(range, room) as string;
    if (!wall) continue;
    const assembly = rangeAssembly(range, placed, room);
    const ids = new Set(assembly.map((item) => item.uid));
    for (const piece of assembly) {
      const layer: Layer = piece === range ? "base" : "wall";
      const s = spanOf(piece, wall, room);
      for (const item of placed) {
        if (ids.has(item.uid) || !isFillerItem(item) || isPanelItem(item) || !onWall(item, wall, room) || !inLayer(item, layer)) continue;
        if (layer === "wall" && item.placement !== "wall") continue;
        const f = spanOf(item, wall, room);
        if (Math.abs(f.end - s.start) <= EDGE_IN || Math.abs(f.start - s.end) <= EDGE_IN) out.set(item.uid, item);
      }
    }
  }
  return Array.from(out.values());
}

/** Open gaps (NOISE..12 in) between two pieces of the same row on a run wall. */
/** Opening words of the note the guard writes when it moves a microwave-side leftover (read by the plan chooser). */
export const MICROWAVE_GAP_NOTE_PREFIX = "Blank spot beside the microwave on ";

export function blankRunGaps(placed: readonly PlacedCabinet[], room: RoomData, openings: readonly WallOpening[], wallIds: readonly string[]): Array<{ wall: WallSide; layer: Layer; start: number; end: number; left: PlacedCabinet; right: PlacedCabinet }> {
  const out: Array<{ wall: WallSide; layer: Layer; start: number; end: number; left: PlacedCabinet; right: PlacedCabinet }> = [];
  for (const wall of wallIds) {
    if (!STANDARD_WALLS.includes(wall as WallSide) || !wallRunFrame(wall, room)) continue;
    for (const layer of ["base", "wall"] as Layer[]) {
      const pieces = placed.filter((item) => onWall(item, wall, room) && inLayer(item, layer))
        .map((item) => ({ item, ...spanOf(item, wall, room) }))
        .filter((piece) => piece.end - piece.start > 0.01)
        .sort((a, b) => a.start - b.start);
      let reach: { item: PlacedCabinet; end: number } | null = null;
      for (const piece of pieces) {
        if (reach && piece.start - reach.end >= NOISE_IN && piece.start - reach.end <= BLANK_GAP_MAX_IN) {
          const gap = { start: reach.end, end: piece.start };
          // A gap that runs into a window or a doorway (or its casing clearance) is the run ending at the opening
          // (Tom, Dec 16 2026, 9:02 PM CT: "Leave the 2.75 in open at the window"), not a blank spot.
          const deliberate = openings.some((opening) => opening.side === wall
              && opening.offset - OPENING_GAP_REACH_IN < gap.end - 0.05 && opening.offset + opening.width + OPENING_GAP_REACH_IN > gap.start + 0.05
              && (layer === "wall" || (Number(opening.sill) || 0) < STD.BASE_HEIGHT))
            || [reach.item, piece.item].some((item) => isRefrigeratorPiece(item) || isBlindCorner(item.masterCode, item.description, item.cornerType ?? null));
          // An upper gap only counts where a base stands below it (an upper run over open floor is not a run).
          const baseBelow = layer === "base" || placed.some((item) => onWall(item, wall, room) && inLayer(item, "base") && item.placement !== "tall"
            && (() => { const s = spanOf(item, wall, room); return s.start < gap.end - 0.05 && s.end > gap.start + 0.05; })());
          if (!deliberate && baseBelow) out.push({ wall: wall as WallSide, layer, ...gap, left: reach.item, right: piece.item });
        }
        if (!reach || piece.end > reach.end) reach = { item: piece.item, end: piece.end };
      }
    }
  }
  return out;
}

export function enforceRangeFillerBanAndContinuousRuns(input: RangeRunGuardInput): RangeRunGuardResult {
  const { room } = input;
  let working = [...input.placed];
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  let changed = false;
  const label = (wall: string) => input.wallLabelOf?.(wall) ?? wall;
  const stock = rangeFlankStock(input.baseCatalog);
  const plainStock = rangeFlankStock(input.baseCatalog, "plain");
  const stockWidths = Array.from(stock.keys());
  const upperRows = autoDesignStandardUpperRows(input.wallCatalog, input.wallHeightIn)
    .filter((row) => Math.abs(dim(row.width, 0) - 39) > 0.05 && /^W-?\d/i.test(row.masterCode));
  const upperByWidth = new Map<number, DesignCabinet>();
  for (const row of upperRows) {
    const key = Math.round(dim(row.width, 0) * 8) / 8;
    const prev = upperByWidth.get(key);
    if (!prev || Math.abs(dim(row.depth, 12) - 12) < Math.abs(dim(prev.depth, 12) - 12)) upperByWidth.set(key, row);
  }
  const upperWidths = Array.from(upperByWidth.keys());
  const fillerFiller = (layer: Layer) => catalogFillerForGap(input.fillers, 1.5, layer === "wall" ? "wall" : "base");
  /**
   * True when a filler seated with its outer face at edgeAt would be legal (a wall, a corner, or butted to
   * another piece). exclude lists the pieces the re-tile is about to remove.
   */
  const legalEdge = (edgeAt: number, side: "start" | "end", layer: Layer, wall: WallSide, exclude: ReadonlySet<string>): boolean => {
    const stockFiller = fillerFiller(layer);
    if (!stockFiller) return true; // nothing can be seated there anyway
    const probe = placeFiller(stockFiller, side === "start" ? edgeAt : edgeAt - 1.5, 1.5, layer, wall, room, input.styleId, "exposed-end-probe", { height: layer === "wall" ? input.wallHeightIn : STD.BASE_HEIGHT, mountBottom: STD.WALL_MOUNT_BOTTOM }, "probe");
    const others = working.filter((item) => !exclude.has(item.uid));
    // A board against the range, the microwave, the bridge or its 3/4 in board is never a seat (hard ban).
    const probeSpan = spanOf(probe, wall, room);
    const edge = side === "start" ? probeSpan.start : probeSpan.end;
    const rangeIds = new Set(others.filter(isRangeAppliance).flatMap((range) => rangeAssembly(range, others, room).map((item) => item.uid)));
    if (others.some((item) => rangeIds.has(item.uid) && onWall(item, wall, room) && (() => { const o = spanOf(item, wall, room); return Math.abs((side === "start" ? o.end : o.start) - edge) <= EDGE_IN; })())) return false;
    return runSideIsLegalEnd(probe, side, [...others, probe], room, input.openings);
  };
  /**
   * Where leftover at edgeAt may go: "filler" (a legal seat), "open" (the run simply ends sooner there: the edge
   * faces a doorway, a window or open floor, so no board is placed and no blank spot is left between pieces), or
   * "none" (it would touch the range assembly, sit outside a panel, or leave a blank spot before the next piece).
   */
  const edgeSeat = (edgeAt: number, side: "start" | "end", layer: Layer, wall: WallSide, exclude: ReadonlySet<string>): "filler" | "open" | "none" => {
    if (legalEdge(edgeAt, side, layer, wall, exclude)) return "filler";
    const gaps = working.filter((item) => !exclude.has(item.uid) && onWall(item, wall, room) && inLayer(item, layer))
      .map((item) => spanOf(item, wall, room))
      .filter((o) => side === "start" ? o.end <= edgeAt + EDGE_IN : o.start >= edgeAt - EDGE_IN)
      .map((o) => side === "start" ? edgeAt - o.end : o.start - edgeAt);
    const nearest = Math.min(Infinity, ...gaps);
    if (nearest <= EDGE_IN) return "none";
    const openingBetween = input.openings.some((opening) => opening.side === wall && (side === "start"
      ? opening.offset + opening.width <= edgeAt + 0.05 && opening.offset + opening.width >= edgeAt - nearest - 0.05
      : opening.offset >= edgeAt - 0.05 && opening.offset <= edgeAt + nearest + 0.05));
    return nearest > BLANK_GAP_MAX_IN || openingBetween ? "open" : "none";
  };

  for (const rangeAtStart of input.placed.filter(isRangeAppliance)) {
    const snapshot = working;
    const notesAt = notes.length;
    const findingsAt = findings.length;
    const changedBefore: boolean = changed;
    const processRange = (): void => {
      const range = working.find((item) => item.uid === rangeAtStart.uid);
      if (!range) return;
      const wall = cabinetWall(range, room) as WallSide;
      if (!STANDARD_WALLS.includes(wall) || !input.wallIds.includes(wall)) return;
      const assembly = rangeAssembly(range, working, room);
      const assemblyIds = new Set(assembly.map((item) => item.uid));
      const rSpan = spanOf(range, wall, room);
      const width = rSpan.end - rSpan.start;
      const touching = fillersTouchingRangeAssembly(working, room).filter((item) => onWall(item, wall, room));
      const baseGapBeside = blankRunGaps(working, room, input.openings, [wall]).some((gap) => gap.layer === "base"
        && (Math.abs(gap.end - rSpan.start) <= EDGE_IN || Math.abs(gap.start - rSpan.end) <= EDGE_IN));
      const upperSpans = assembly.filter((item) => item !== range).map((item) => spanOf(item, wall, room));
      const upperGapBeside = upperSpans.length > 0 && blankRunGaps(working, room, input.openings, [wall]).some((gap) => gap.layer === "wall"
        && upperSpans.some((u) => Math.abs(gap.end - u.start) <= EDGE_IN || Math.abs(gap.start - u.end) <= EDGE_IN));
      const baseTouch = touching.some((item) => item.placement === "base");
      // A loose filler on an open end of this range's flank (Tom, Dec 16 2026, 6:31 PM CT) re-plans the flank too,
      // so the range's wiggle can help put the leftover on a legal seat.
      const exposedNear = fillersOnExposedEnds(working, room, input.openings).filter((hit) => hit.wallId === wall && isLooseFiller(hit.filler, working, room)
        && (() => { const sp = spanOf(hit.filler, wall, room); return sp.end > rSpan.start - 40 && sp.start < rSpan.end + 40; })());
      const baseExposed = exposedNear.some((hit) => hit.filler.placement === "base");
      const upperExposed = exposedNear.some((hit) => hit.filler.placement === "wall");
      if (!touching.length && !baseGapBeside && !upperGapBeside && !baseExposed && !upperExposed) return;

      // ---- Base row: real cabinets on both sides of the range, leftover only at the far end.
      let delta = 0;
      let baseRetiled = false;
      if (baseTouch || baseGapBeside || baseExposed) {
        const removable = (item: PlacedCabinet) => onWall(item, wall, room) && inLayer(item, "base") && item.placement !== "tall"
          && ((isPlainBase(item) && !isTiedTo(item, working, room) && !(touchesCornerCabinet(item, working, room) && (/42/.test(item.masterCode ?? "") || /corner/i.test(String(item.autoPlacedReason ?? ""))))) || isLooseFiller(item, working, room));
        const flank = (dir: -1 | 1) => {
          const picked: PlacedCabinet[] = [];
          let edge = dir < 0 ? rSpan.start : rSpan.end;
          let cabinets = 0;
          for (let guard = 0; guard < 8; guard += 1) {
            const next = working.filter((item) => !assemblyIds.has(item.uid) && !picked.includes(item) && onWall(item, wall, room) && inLayer(item, "base"))
              .map((item) => ({ item, ...spanOf(item, wall, room) }))
              .filter((piece) => dir < 0
                ? piece.start < edge - EDGE_IN && piece.end >= edge - input.fillerMaxIn - EDGE_IN && piece.end <= rSpan.end + EDGE_IN
                : piece.end > edge + EDGE_IN && piece.start <= edge + input.fillerMaxIn + EDGE_IN && piece.start >= rSpan.start - EDGE_IN)
              .sort((a, b) => dir < 0 ? b.end - a.end : a.start - b.start)[0];
            if (!next || !removable(next.item)) break;
            if (!isFillerItem(next.item)) {
              if (cabinets >= 2) break;
              cabinets += 1;
            }
            picked.push(next.item);
            edge = dir < 0 ? next.start : next.end;
          }
          return picked;
        };
        const zoneItems = [...flank(-1), ...flank(1)];
        // Only the base band blocks the base re-plan; the microwave, bridge and uppers hang above it.
        const others = working.filter((item) => item.uid !== range.uid && !zoneItems.includes(item) && !assemblyIds.has(item.uid) && !isUpperLevel(item));
        const segment = freeSegmentsOnWall(wall, room, others, [...input.openings], 0.01, 0, "base", false, undefined, Math.max(STD.BASE_DEPTH, Number(range.depth) || 0))
          .find((free) => rSpan.start >= free.start - 0.05 && rSpan.end <= free.start + free.length + 0.05);
        if (segment) {
          // The re-plan stays inside what it removed (plus a strip up to the filler cap against the
          // next fixed piece): a blocked corner square or open floor beyond the run is never claimed.
          const segEnd = segment.start + segment.length;
          const spans = [rSpan, ...zoneItems.map((item) => spanOf(item, wall, room))];
          const lo = Math.min(...spans.map((s) => s.start));
          const hi = Math.max(...spans.map((s) => s.end));
          const zone = {
            start: lo - segment.start <= input.fillerMaxIn + EDGE_IN ? segment.start : lo,
            end: segEnd - hi <= input.fillerMaxIn + EDGE_IN ? segEnd : hi,
          };
          const upperSpansNow = assembly.filter((item) => item !== range).map((item) => spanOf(item, wall, room));
          const fixedUppers = working.filter((item) => onWall(item, wall, room) && inLayer(item, "wall") && !assemblyIds.has(item.uid)
            && !((isPlainUpper(item) && !isTiedTo(item, working, room) && !touchesCornerCabinet(item, working, room)) || isLooseFiller(item, working, room)))
            .map((item) => spanOf(item, wall, room));
          const hitsFixedUpper = (d: number) => upperSpansNow.some((u) => fixedUppers.some((f) => f.start < u.end + d - EDGE_IN && f.end > u.start + d + EDGE_IN));
          const panelAt = (at: number) => working.some((item) => onWall(item, wall, room) && isPanelItem(item) && !isUpperLevel(item)
            && (() => { const o = spanOf(item, wall, room); return Math.abs(o.end - at) <= EDGE_IN || Math.abs(o.start - at) <= EDGE_IN; })());
          const crossesOpening = (d: number) => upperSpansNow.concat([rSpan]).some((s) => input.openings.some((opening) => {
            if (opening.side !== wall) return false;
            const pad = 3; // WALL_OPENING_CLEARANCE_IN: casing clearance
            const hit = (a: number, b: number) => opening.offset - pad < b - 0.05 && opening.offset + opening.width + pad > a + 0.05;
            return hit(s.start + d, s.end + d) && !hit(s.start, s.end);
          }));
          const room3 = input.rangeRoom(range);
          // Leftover goes only to a legal seat (Tom, Dec 16 2026, 6:31 PM CT): a wall, a corner, or butted to a piece.
          const zoneUidSet = new Set(zoneItems.map((item) => item.uid));
          const leftSeat = edgeSeat(zone.start, "start", "base", wall, zoneUidSet);
          const rightSeat = edgeSeat(zone.end, "end", "base", wall, zoneUidSet);
          const originalWidths = zoneItems.filter((item) => !isFillerItem(item)).map((item) => Math.round((Number(item.width) || 0) * 8) / 8);
          const drawerFamily = zoneItems.some((item) => /^\d?DB/i.test(item.masterCode ?? ""));
          let best: { delta: number; left: SideFill; right: SideFill; score: number } | null = null;
          const maxSteps = Math.round(Math.max(room3.left, room3.right) / STEP_IN);
          for (let step = 0; step <= maxSteps; step += 1) {
            for (const d of step === 0 ? [0] : [step * STEP_IN, -step * STEP_IN]) {
              if (d > room3.right + 1e-6 || -d > room3.left + 1e-6) continue;
              const start = roundEighth(rSpan.start + d);
              const leftLen = round3(start - zone.start);
              const rightLen = round3(zone.end - (start + width));
              if (leftLen < -0.01 || rightLen < -0.01) continue;
              if (d !== 0 && crossesOpening(d)) continue;
              if (d !== 0 && hitsFixedUpper(d)) continue;
              // A flank too short for any stock cabinet that ends at an open end (a doorway, a window, open floor)
              // simply stays open: the range is the last piece of the run, with no board beside it.
              const openFlank = (len: number, seat: string): SideFill | null => (seat === "open" && len >= NOISE_IN ? { widths: [], leftover: len, score: 100 + len * 10 } : null);
              const left = bestRangeFlankFill(leftLen, stockWidths, input.fillerMaxIn, 3, originalWidths) ?? openFlank(leftLen, leftSeat);
              const right = bestRangeFlankFill(rightLen, stockWidths, input.fillerMaxIn, 3, originalWidths) ?? openFlank(rightLen, rightSeat);
              if (!left || !right) continue;
              // Never a board on the outside of an exposed panel (Tom, Nov 18 2026, PERMANENT).
              if (left.leftover >= NOISE_IN && (panelAt(zone.start) || leftSeat === "none")) continue;
              if (right.leftover >= NOISE_IN && (panelAt(zone.end) || rightSeat === "none")) continue;
              const openCost = (fill: SideFill, seat: string) => (fill.leftover >= NOISE_IN && seat === "open" ? 30 + fill.leftover * 5 : 0);
              const score = left.score + right.score + Math.abs(d) * 0.5 + (d !== 0 ? 1 : 0) + openCost(left, leftSeat) + openCost(right, rightSeat);
              if (!best || score < best.score - 1e-9) best = { delta: round3(start - rSpan.start), left, right, score };
            }
          }
          if (best) {
            delta = best.delta;
            const removedCodes = zoneItems.map((item) => item.masterCode).join(", ");
            const zoneUids = new Set(zoneItems.map((item) => item.uid));
            working = working.filter((item) => !zoneUids.has(item.uid)).map((item) => {
              if (!assemblyIds.has(item.uid) || delta === 0) return item;
              const s = spanOf(item, wall, room);
              return { ...item, ...wallPlacementAt(s.start + delta, Number(item.width) || s.end - s.start, Number(item.depth) || 0, wall, room) };
            });
            const newStart = rSpan.start + delta;
            const styleOf = zoneItems.find((item) => !isFillerItem(item))?.styleId ?? range.styleId ?? input.styleId;
            const added: PlacedCabinet[] = [];
            const reason = "Range flank (Tom, Dec 16 2026): a real cabinet stands against the range; no filler beside it.";
            let cursor = newStart;
            const rowFor = (w: number) => {
              const key = Math.round(w * 8) / 8;
              if (!drawerFamily) {
                const plain = plainStock.get(key);
                if (plain) return plain;
              }
              return stock.get(key)!;
            };
            for (const w of best.left.widths) {
              const row = rowFor(w);
              cursor -= w;
              added.push(placeCatalogRow(row, cursor, wall, room, styleOf, input.makeUid(), { placement: "base" }, reason));
            }
            cursor = newStart + width;
            for (const w of best.right.widths) {
              const row = rowFor(w);
              added.push(placeCatalogRow(row, cursor, wall, room, styleOf, input.makeUid(), { placement: "base" }, reason));
              cursor += w;
            }
            for (const [side, fill] of [["left", best.left], ["right", best.right]] as const) {
              if (fill.leftover < NOISE_IN) continue;
              if ((side === "left" ? leftSeat : rightSeat) === "open") {
                notes.push("Range flank on " + label(wall) + ": the " + fmt(fill.leftover) + " left at the far end faces an open end, so the run ends there with no filler (Tom, Dec 16 2026: never a filler on an exposed end).");
                continue;
              }
              const at = side === "left" ? zone.start : zone.end - fill.leftover;
              const filler = catalogFillerForGap(input.fillers, fill.leftover, "base");
              if (!filler) {
                findings.push({ ruleId: "range-filler-ban", code: "range-flank-leftover-open", severity: "warning", title: fmt(fill.leftover) + " open at the end of the range flank on " + label(wall), detail: "The line sells no base filler for the " + fmt(fill.leftover) + " left at the far end of the range flank.", cabinetUid: range.uid, cabinetCode: range.masterCode });
                continue;
              }
              added.push(placeFiller(filler, at, fill.leftover, "base", wall, room, styleOf, input.makeUid(), { height: STD.BASE_HEIGHT }, "Range flank leftover (Tom, Dec 16 2026): at the far end of the flank, never beside the range."));
            }
            working = [...working, ...added];
            changed = true;
            baseRetiled = true;
            notes.push("Range flank on " + label(wall) + ": " + (removedCodes || "the open space") + " became " + [...best.left.widths.slice().reverse().map((w) => rowFor(w).masterCode), range.masterCode, ...best.right.widths.map((w) => rowFor(w).masterCode)].join(" | ")
              + (delta ? " (range slid " + fmt(Math.abs(delta)) + " inside its wiggle)" : "")
              + (best.left.leftover + best.right.leftover >= NOISE_IN ? ", leftover at the far end of the flank" : "") + ". No filler beside the range (Tom, Dec 16 2026).");
          } else {
            findings.push({ ruleId: "range-filler-ban", code: "range-filler-not-resolved", severity: "warning", title: "Filler beside " + range.masterCode + " on " + label(wall), detail: "No stock cabinet combination inside the range's 3 in wiggle closes the flank without a filler beside the range. Needs a manual look.", cabinetUid: range.uid, cabinetCode: range.masterCode });
          }
        }
      }

      // ---- Upper row: re-tile each side of the over-range assembly.
      const assemblyNow = rangeAssembly(working.find((item) => item.uid === range.uid)!, working, room);
      const upperAssembly = assemblyNow.filter((item) => item.uid !== range.uid);
      if (!upperAssembly.length) return;
      const upperIds = new Set(upperAssembly.map((item) => item.uid));
      const aSpans = upperAssembly.map((item) => spanOf(item, wall, room));
      const aSpan = { start: Math.min(...aSpans.map((s) => s.start)), end: Math.max(...aSpans.map((s) => s.end)) };
      // A loose wall filler standing inside the bridge / microwave span is a leftover of a late slide:
      // it overlaps the assembly and is never a real piece.
      const inside = working.filter((item) => onWall(item, wall, room) && item.placement === "wall" && !upperIds.has(item.uid)
        && isLooseFiller(item, working, room) && (() => { const s = spanOf(item, wall, room); return s.start >= aSpan.start - EDGE_IN && s.end <= aSpan.end + EDGE_IN; })());
      if (inside.length) {
        const drop = new Set(inside.map((item) => item.uid));
        working = working.filter((item) => !drop.has(item.uid));
        changed = true;
        notes.push("Removed " + inside.map((item) => item.masterCode + " " + fmt(Number(item.width) || 0)).join(", ") + " that stood inside the over-range cabinet span on " + label(wall) + ".");
      }
      const needUpper = fillersTouchingRangeAssembly(working, room).some((item) => item.placement === "wall" && onWall(item, wall, room))
        || blankRunGaps(working, room, input.openings, [wall]).some((gap) => gap.layer === "wall" && (Math.abs(gap.end - aSpan.start) <= EDGE_IN || Math.abs(gap.start - aSpan.end) <= EDGE_IN))
        || delta !== 0 || baseRetiled || upperExposed;
      if (!needUpper || !upperWidths.length) return;
      const baseEdges = working.filter((item) => onWall(item, wall, room) && inLayer(item, "base") && item.placement !== "tall")
        .flatMap((item) => { const s = spanOf(item, wall, room); return [s.start, s.end]; });
      for (const dir of [-1, 1] as const) {
        const removableUpper = (item: PlacedCabinet) => onWall(item, wall, room) && item.placement === "wall" && !upperIds.has(item.uid)
          && ((isPlainUpper(item) && !isTiedTo(item, working, room) && !touchesCornerCabinet(item, working, room)) || isLooseFiller(item, working, room));
        const picked: PlacedCabinet[] = [];
        let edge = dir < 0 ? aSpan.start : aSpan.end;
        let cabinets = 0;
        for (let guard = 0; guard < 8; guard += 1) {
          const next = working.filter((item) => !upperIds.has(item.uid) && !picked.includes(item) && onWall(item, wall, room) && inLayer(item, "wall"))
            .map((item) => ({ item, ...spanOf(item, wall, room) }))
            .filter((piece) => dir < 0
              ? piece.start < edge - EDGE_IN && piece.end >= edge - BLANK_GAP_MAX_IN && piece.end <= aSpan.end + EDGE_IN
              : piece.end > edge + EDGE_IN && piece.start <= edge + BLANK_GAP_MAX_IN && piece.start >= aSpan.start - EDGE_IN)
            .sort((a, b) => dir < 0 ? b.end - a.end : a.start - b.start)[0];
          if (!next || !removableUpper(next.item)) break;
          if (!isFillerItem(next.item)) {
            if (cabinets >= 3) break;
            cabinets += 1;
          }
          picked.push(next.item);
          edge = dir < 0 ? next.start : next.end;
        }
        const touchingFiller = picked.some((item) => isFillerItem(item));
        const fixedBeyond = working.filter((item) => !upperIds.has(item.uid) && !picked.includes(item) && onWall(item, wall, room) && inLayer(item, "wall"))
          .map((item) => spanOf(item, wall, room))
          .filter((s) => dir < 0 ? s.end <= aSpan.start + EDGE_IN : s.start >= aSpan.end - EDGE_IN);
        const fixedEdge = dir < 0 ? Math.max(-Infinity, ...fixedBeyond.map((s) => s.end)) : Math.min(Infinity, ...fixedBeyond.map((s) => s.start));
        const frame = wallRunFrame(wall, room)!;
        // The zone reaches the next fixed upper (or the run end) only when that is close; an upper run
        // that simply stops (over a window, an open end) keeps stopping where it did.
        let zoneFar = picked.length ? (dir < 0 ? Math.min(...picked.map((item) => spanOf(item, wall, room).start)) : Math.max(...picked.map((item) => spanOf(item, wall, room).end))) : (dir < 0 ? aSpan.start : aSpan.end);
        const runEdge = dir < 0 ? Math.max(0, frame.runStart) : frame.runEnd;
        const limit = Number.isFinite(fixedEdge) ? fixedEdge : runEdge;
        // ... but never across a window or door: the run stops at the opening.
        const acrossOpening = input.openings.some((opening) => opening.side === wall && opening.offset < Math.max(limit, zoneFar) - 0.05 && opening.offset + opening.width > Math.min(limit, zoneFar) + 0.05);
        if (Math.abs(limit - zoneFar) <= BLANK_GAP_MAX_IN && !acrossOpening) zoneFar = limit;
        const zone = dir < 0 ? { start: zoneFar, end: aSpan.start } : { start: aSpan.end, end: zoneFar };
        // A window or door inside the zone ends the run there (3 in casing clearance); a cabinet that crossed it is re-laid.
        const blocking = input.openings.filter((opening) => opening.side === wall && opening.offset < zone.end - 0.05 && opening.offset + opening.width > zone.start + 0.05);
        if (blocking.length) {
          if (dir > 0) zone.end = Math.min(zone.end, Math.min(...blocking.map((opening) => opening.offset)) - 3);
          else zone.start = Math.max(zone.start, Math.max(...blocking.map((opening) => opening.offset + opening.width)) + 3);
        }
        const len = round3(zone.end - zone.start);
        if (len < NOISE_IN) continue;
        const exposedHere = exposedNear.some((hit) => hit.filler.placement === "wall" && (() => { const sp = spanOf(hit.filler, wall, room); return sp.start >= Math.min(zone.start, zoneFar) - 12 && sp.end <= Math.max(zone.end, zoneFar) + 12; })());
        if (!touchingFiller && !exposedHere && delta === 0 && !baseRetiled && !blankRunGaps(working, room, input.openings, [wall]).some((gap) => gap.layer === "wall" && gap.start >= zone.start - EDGE_IN && gap.end <= zone.end + EDGE_IN)) continue;
        const edges = baseEdges.filter((e) => e > zone.start + 0.25 && e < zone.end - 0.25);
        const farEdgeAt = dir < 0 ? zone.start : zone.end;
        const farIsPanel = working.some((item) => onWall(item, wall, room) && isPanelItem(item) && inLayer(item, "wall") && !upperIds.has(item.uid)
          && (() => { const o = spanOf(item, wall, room); return Math.abs(o.end - farEdgeAt) <= EDGE_IN || Math.abs(o.start - farEdgeAt) <= EDGE_IN; })());
        const farSeat = edgeSeat(farEdgeAt, dir < 0 ? "start" : "end", "wall", wall, new Set(picked.map((item) => item.uid)));
        let best: { widths: number[]; leftover: number; score: number } | null = null;
        const pick: number[] = [];
        const sorted = [...upperWidths].sort((a, b) => b - a);
        const visit = (total: number) => {
          if (pick.length) {
            const leftover = round3(len - total);
            if (leftover >= -0.01 && leftover <= input.fillerMaxIn + 0.01 && !(leftover >= NOISE_IN && (farIsPanel || farSeat === "none"))) {
              // Pieces laid from the assembly outward.
              let cursor = dir < 0 ? zone.end : zone.start;
              let misaligned = 0;
              const seams: number[] = [];
              for (const w of pick) {
                cursor += dir < 0 ? -w : w;
                seams.push(cursor);
                if (Math.abs(cursor - (dir < 0 ? zone.start : zone.end)) > 1 && !edges.some((e) => Math.abs(e - cursor) <= 1)) misaligned += 1;
              }
              // Uppers follow the base seams below them (Tom, Nov 2026): a base seam with no upper seam near it costs too.
              const unmatched = edges.filter((e) => !seams.some((seam) => Math.abs(seam - e) <= 1)).length;
              const score = (leftover >= NOISE_IN ? 100 + leftover * 10 + (farSeat === "open" ? 30 : 0) : 0) + pick.length * 2 + misaligned * 3 + unmatched * 3 + pick.filter((w) => w < 12).length;
              if (!best || score < best.score - 1e-9) best = { widths: [...pick], leftover: Math.max(0, leftover), score };
            }
          }
          if (pick.length >= 4) return;
          for (const w of sorted) {
            if (total + w > len + 0.01) continue;
            pick.push(w);
            visit(total + w);
            pick.pop();
          }
        };
        visit(0);
        // Too short for any stock upper and facing an open end (a window, open wall): the run ends at the
        // over-range cabinet with no board beside it.
        if (!best && farSeat === "open") best = { widths: [], leftover: len, score: 0 };
        if (!best) {
          findings.push({ ruleId: "range-filler-ban", code: "range-upper-not-resolved", severity: "warning", title: "Upper beside the over-range cabinet on " + label(wall), detail: "No stock wall cabinet combination closes the " + fmt(len) + " beside the bridge/microwave without a filler against it.", cabinetUid: range.uid, cabinetCode: range.masterCode });
          continue;
        }
        const chosen: { widths: number[]; leftover: number; score: number } = best;
        const template = picked.find((item) => !isFillerItem(item)) ?? working.find((item) => onWall(item, wall, room) && isPlainUpper(item));
        const mountBottom = Number(template?.mountBottom ?? STD.WALL_MOUNT_BOTTOM) || STD.WALL_MOUNT_BOTTOM;
        const styleOf = template?.styleId ?? input.styleId;
        const pickedUids = new Set(picked.map((item) => item.uid));
        working = working.filter((item) => !pickedUids.has(item.uid));
        const added: PlacedCabinet[] = [];
        let cursor = dir < 0 ? zone.end : zone.start;
        for (const w of chosen.widths) {
          const row = upperByWidth.get(Math.round(w * 8) / 8)!;
          const at = dir < 0 ? cursor - w : cursor;
          added.push(placeCatalogRow(row, at, wall, room, styleOf, input.makeUid(), { placement: "wall", mountBottom }, "Upper beside the over-range cabinet (Tom, Dec 16 2026): a real wall cabinet against it, no filler."));
          cursor += dir < 0 ? -w : w;
        }
        if (chosen.leftover >= NOISE_IN && farSeat === "open") {
          notes.push("Uppers beside the over-range cabinet on " + label(wall) + ": the " + fmt(chosen.leftover) + " left at the far end faces an open end, so the run ends there with no filler (Tom, Dec 16 2026: never a filler on an exposed end).");
        } else if (chosen.leftover >= NOISE_IN) {
          const filler = catalogFillerForGap(input.fillers, chosen.leftover, "wall");
          const at = dir < 0 ? zone.start : zone.end - chosen.leftover;
          if (filler) added.push(placeFiller(filler, at, chosen.leftover, "wall", wall, room, styleOf, input.makeUid(), { height: input.wallHeightIn, mountBottom }, "Upper leftover (Tom, Dec 16 2026): at the far end, never beside the microwave."));
          else findings.push({ ruleId: "range-filler-ban", code: "range-upper-leftover-open", severity: "warning", title: fmt(chosen.leftover) + " open at the end of the upper run on " + label(wall), detail: "The line sells no wall filler for it." });
        }
        working = [...working, ...added];
        changed = true;
        notes.push("Uppers " + (dir < 0 ? "left" : "right") + " of the over-range cabinet on " + label(wall) + ": " + added.filter((item) => !isFillerItem(item)).map((item) => item.masterCode).join(" + ")
          + (chosen.leftover >= NOISE_IN ? " with the " + fmt(chosen.leftover) + " leftover at the far end" : "") + "; nothing is cut against the bridge or microwave (Tom, Dec 16 2026).");
      }
    };
    processRange();
    // Never leave a piece overlapping the over-range assembly (a late slide the uppers could not follow):
    // undo this range's re-plan and say so instead.
    const rangeNow = working.find((item) => item.uid === rangeAtStart.uid);
    if (rangeNow && working !== snapshot) {
      const wallNow = cabinetWall(rangeNow, room) as string;
      const assemblyNow = rangeAssembly(rangeNow, working, room);
      const ids = new Set(assemblyNow.map((item) => item.uid));
      const overlaps = assemblyNow.some((piece) => {
        const layer: Layer = piece === rangeNow ? "base" : "wall";
        const s = spanOf(piece, wallNow, room);
        return working.some((item) => !ids.has(item.uid) && onWall(item, wallNow, room) && inLayer(item, layer) && item.placement !== "tall"
          && !(layer === "base" && isUpperLevel(item))
          && (() => { const o = spanOf(item, wallNow, room); return o.start < s.end - EDGE_IN && o.end > s.start + EDGE_IN; })());
      });
      if (overlaps) {
        working = snapshot;
        notes.length = notesAt;
        findings.length = findingsAt;
        changed = changedBefore;
        findings.push({ ruleId: "range-filler-ban", code: "range-filler-not-resolved", severity: "warning", title: "Filler beside " + rangeNow.masterCode + " on " + label(wallNow), detail: "A stock re-plan of the range flanks would have pushed the bridge or microwave into a wall cabinet that cannot move, so the plan was kept as built. Needs a manual look (Tom, Dec 16 2026: never a filler beside the range or microwave).", cabinetUid: rangeNow.uid, cabinetCode: rangeNow.masterCode });
      }
    }
  }

  // ---- Exposed run ends (Tom, Dec 16 2026, 6:31 PM CT): a filler never faces nothing. A loose filler on an open
  // end (a peninsula tip, a doorway or window, a run that stops short of a wall) is re-tiled away: the run next
  // to it is laid again from stock sizes with zero leftover at that end, and any leftover goes to a legal seat at
  // the far end (a wall, a corner, or butted to a piece). When no stock combination does that, it is named below.
  const triedExposed = new Set<string>();
  // The 1/2 in filler between the bridge cabinet and the refrigerator panel (Tom confirmed it stays, Dec 16 2026)
  // and any board closed against the refrigerator assembly are never moved by this pass.
  const touchesFridgeAssembly = (item: PlacedCabinet, wall: WallSide): boolean => {
    const sp = spanOf(item, wall, room);
    return working.some((other) => other.uid !== item.uid && onWall(other, wall, room) && (isRefrigeratorPiece(other) || (isPanelItem(other) && /refrigerator|fridge/i.test(String(other.masterCode ?? "") + " " + String(other.description ?? ""))))
      && (() => { const o = spanOf(other, wall, room); return Math.abs(o.end - sp.start) <= EDGE_IN || Math.abs(o.start - sp.end) <= EDGE_IN; })());
  };
  const fixExposedEnd = (filler: PlacedCabinet, side: "start" | "end", wall: WallSide): boolean => {
    const layer: Layer = filler.placement === "wall" ? "wall" : "base";
    if (layer === "wall" && !upperWidths.length) return false;
    const dir: -1 | 1 = side === "end" ? -1 : 1; // from the exposed face toward the inside of the run
    const fs = spanOf(filler, wall, room);
    const exposedEdge = side === "end" ? fs.end : fs.start;
    const removable = (item: PlacedCabinet) => onWall(item, wall, room) && inLayer(item, layer) && item.placement !== "tall"
      && (((layer === "wall" ? isPlainUpper(item) : isPlainBase(item)) && !isTiedTo(item, working, room) && !touchesCornerCabinet(item, working, room)) || (isLooseFiller(item, working, room) && !touchesFridgeAssembly(item, wall)));
    const picked: PlacedCabinet[] = [filler];
    let edge = dir < 0 ? fs.start : fs.end;
    let cabinets = 0;
    for (let guard = 0; guard < 8; guard += 1) {
      const next = working.filter((item) => !picked.includes(item) && onWall(item, wall, room) && inLayer(item, layer))
        .map((item) => ({ item, ...spanOf(item, wall, room) }))
        .filter((piece) => dir < 0 ? Math.abs(piece.end - edge) <= EDGE_IN : Math.abs(piece.start - edge) <= EDGE_IN)[0];
      if (!next || !removable(next.item)) break;
      if (!isFillerItem(next.item)) {
        if (cabinets >= 3) break;
        cabinets += 1;
      }
      picked.push(next.item);
      edge = dir < 0 ? next.start : next.end;
    }
    if (cabinets === 0) return false;
    const pickedIds = new Set(picked.map((item) => item.uid));
    const frame = wallRunFrame(wall, room);
    if (!frame) return false;
    const fixedBeyond = working.filter((item) => !pickedIds.has(item.uid) && onWall(item, wall, room) && inLayer(item, layer))
      .map((item) => spanOf(item, wall, room))
      .filter((sp) => dir < 0 ? sp.end <= edge + EDGE_IN : sp.start >= edge - EDGE_IN);
    const fixedEdge = dir < 0 ? Math.max(-Infinity, ...fixedBeyond.map((sp) => sp.end)) : Math.min(Infinity, ...fixedBeyond.map((sp) => sp.start));
    const runEdge = dir < 0 ? Math.max(0, frame.runStart) : frame.runEnd;
    const limit = Number.isFinite(fixedEdge) ? fixedEdge : runEdge;
    const acrossOpening = input.openings.some((opening) => opening.side === wall && opening.offset < Math.max(limit, edge) - 0.05 && opening.offset + opening.width > Math.min(limit, edge) + 0.05);
    const zoneFar = Math.abs(limit - edge) <= input.fillerMaxIn + EDGE_IN && !acrossOpening ? limit : edge;
    const zone = dir < 0 ? { start: zoneFar, end: exposedEdge } : { start: exposedEdge, end: zoneFar };
    const len = round3(zone.end - zone.start);
    if (len < NOISE_IN) return false;
    if (input.openings.some((opening) => opening.side === wall && opening.offset < zone.end - 0.05 && opening.offset + opening.width > zone.start + 0.05)) return false;
    const farIsPanel = working.some((item) => !pickedIds.has(item.uid) && onWall(item, wall, room) && isPanelItem(item) && inLayer(item, layer)
      && (() => { const o = spanOf(item, wall, room); return Math.abs(o.end - zoneFar) <= EDGE_IN || Math.abs(o.start - zoneFar) <= EDGE_IN; })());
    const farLegal = !farIsPanel && legalEdge(zoneFar, dir < 0 ? "start" : "end", layer, wall, pickedIds);
    const original = picked.filter((item) => !isFillerItem(item)).map((item) => Math.round((Number(item.width) || 0) * 8) / 8);
    const baseEdgesHere = layer === "wall"
      ? working.filter((item) => onWall(item, wall, room) && inLayer(item, "base") && item.placement !== "tall").flatMap((item) => { const sp = spanOf(item, wall, room); return [sp.start, sp.end]; })
          .filter((e) => e > zone.start + 0.25 && e < zone.end - 0.25)
      : [];
    const drawerFamily = picked.some((item) => /^\d?DB/i.test(item.masterCode ?? ""));
    const widthsHere = layer === "wall" ? upperWidths : stockWidths;
    let best: { widths: number[]; leftover: number; score: number } | null = null;
    const pick: number[] = [];
    const sortedWidths = [...widthsHere].sort((a, b) => b - a);
    const visit = (total: number) => {
      if (pick.length) {
        const leftover = round3(len - total);
        if (leftover >= -0.01 && leftover <= input.fillerMaxIn + 0.01 && !(leftover >= NOISE_IN && !farLegal)) {
          let cursor = exposedEdge;
          let misaligned = 0;
          const seams: number[] = [];
          for (const w of pick) {
            cursor += dir * w;
            seams.push(cursor);
            if (layer === "wall" && Math.abs(cursor - zoneFar) > 1 && !baseEdgesHere.some((e) => Math.abs(e - cursor) <= 1)) misaligned += 1;
          }
          const unmatched = layer === "wall" ? baseEdgesHere.filter((e) => !seams.some((seam) => Math.abs(seam - e) <= 1)).length : 0;
          const remaining = [...original];
          let changedWidths = 0;
          for (const w of pick) {
            const at = remaining.findIndex((k) => Math.abs(k - w) <= 0.01);
            if (at >= 0) remaining.splice(at, 1);
            else changedWidths += 1;
          }
          const score = (leftover >= NOISE_IN ? 100 + leftover * 10 : 0) + pick.length * 2 + misaligned * 3 + unmatched * 3 + changedWidths * 1.5 + Math.abs(pick.length - original.length) * 1.5 + pick.filter((w) => w < 12).length;
          if (!best || score < best.score - 1e-9) best = { widths: [...pick], leftover: Math.max(0, leftover), score };
        }
      }
      if (pick.length >= 4) return;
      for (const w of sortedWidths) {
        if (total + w > len + 0.01) continue;
        pick.push(w);
        visit(total + w);
        pick.pop();
      }
    };
    visit(0);
    if (!best) return false;
    const chosen: { widths: number[]; leftover: number } = best;
    const template = picked.find((item) => !isFillerItem(item))!;
    const styleOf = template.styleId ?? input.styleId;
    const mountBottom = Number(template.mountBottom ?? STD.WALL_MOUNT_BOTTOM) || STD.WALL_MOUNT_BOTTOM;
    const reason = "Exposed end (Tom, Dec 16 2026): a real cabinet closes the end of the run; no filler faces nothing.";
    const added: PlacedCabinet[] = [];
    let cursor = exposedEdge;
    for (const w of chosen.widths) {
      const key = Math.round(w * 8) / 8;
      const at = dir < 0 ? cursor - w : cursor;
      if (layer === "wall") added.push(placeCatalogRow(upperByWidth.get(key)!, at, wall, room, styleOf, input.makeUid(), { placement: "wall", mountBottom }, reason));
      else added.push(placeCatalogRow((!drawerFamily ? plainStock.get(key) : undefined) ?? stock.get(key)!, at, wall, room, styleOf, input.makeUid(), { placement: "base" }, reason));
      cursor += dir * w;
    }
    if (chosen.leftover >= NOISE_IN) {
      const leftoverFiller = catalogFillerForGap(input.fillers, chosen.leftover, layer);
      if (!leftoverFiller) return false;
      const at = dir < 0 ? zone.start : zone.end - chosen.leftover;
      added.push(placeFiller(leftoverFiller, at, chosen.leftover, layer, wall, room, styleOf, input.makeUid(), layer === "wall" ? { height: input.wallHeightIn, mountBottom } : { height: STD.BASE_HEIGHT }, "Run leftover (Tom, Dec 16 2026): at a wall, a corner or against a piece, never at an open end."));
    }
    const next = [...working.filter((item) => !pickedIds.has(item.uid)), ...added];
    const addedIds = new Set(added.map((item) => item.uid));
    const newlyExposed = fillersOnExposedEnds(next, room, input.openings).some((hit) => addedIds.has(hit.filler.uid));
    const newlyBesideRange = fillersTouchingRangeAssembly(next, room).some((item) => addedIds.has(item.uid));
    if (newlyExposed || newlyBesideRange) return false;
    working = next;
    changed = true;
    notes.push("Exposed end on " + label(wall) + " (" + (layer === "wall" ? "upper" : "base") + " row): " + picked.map((item) => item.masterCode).reverse().join(" | ") + " became " + added.filter((item) => !isFillerItem(item)).map((item) => item.masterCode).join(" | ")
      + (chosen.leftover >= NOISE_IN ? " with the " + fmt(chosen.leftover) + " leftover at the far end" : "") + "; no filler faces nothing (Tom, Dec 16 2026).");
    return true;
  };
  // A loose filler left lying inside a cabinet (an earlier slide moved the cabinet and not its board) is not a
  // real board at all: it would be billed twice and reads as a filler facing nothing. It comes out.
  for (const wall of input.wallIds) {
    if (!STANDARD_WALLS.includes(wall as WallSide)) continue;
    for (const layer of ["base", "wall"] as Layer[]) {
      const stray = working.filter((item) => onWall(item, wall, room) && inLayer(item, layer) && item.placement !== "tall" && isFillerItem(item) && isLooseFiller(item, working, room)
        && (() => { const fs = spanOf(item, wall, room); return working.some((other) => other.uid !== item.uid && !isFillerItem(other) && !isPanelItem(other) && onWall(other, wall, room) && inLayer(other, layer) && other.placement === item.placement
          && (() => { const os = spanOf(other, wall, room); return os.start <= fs.start + EDGE_IN && os.end >= fs.end - EDGE_IN; })()); })());
      if (!stray.length) continue;
      const ids = new Set(stray.map((item) => item.uid));
      working = working.filter((item) => !ids.has(item.uid));
      changed = true;
      notes.push("Removed " + stray.map((item) => item.masterCode + " " + fmt(Number(item.width) || 0)).join(", ") + " lying inside a cabinet on " + label(wall) + " (" + (layer === "wall" ? "upper" : "base") + " row); the cabinet had been slid over it.");
    }
  }
  const leaveOpenAtOpening = (filler: PlacedCabinet, side: "start" | "end", wall: WallSide): boolean => {
    if (touchesFridgeAssembly(filler, wall)) return false;
    const layer: Layer = filler.placement === "wall" ? "wall" : "base";
    const fs = spanOf(filler, wall, room);
    const edge = side === "end" ? fs.end : fs.start;
    const opening = input.openings.find((item) => {
      if (item.side !== wall || (layer === "base" && (Number(item.sill) || 0) >= STD.BASE_HEIGHT)) return false;
      const reach = side === "end" ? item.offset - edge : edge - (item.offset + item.width);
      return reach >= -0.05 && reach <= OPENING_FACE_REACH_IN;
    });
    if (!opening) return false;
    const lo = side === "end" ? edge : opening.offset + opening.width;
    const hi = side === "end" ? opening.offset : edge;
    const between = working.some((item) => item.uid !== filler.uid && onWall(item, wall, room) && inLayer(item, layer)
      && (() => { const sp = spanOf(item, wall, room); return sp.start < hi - EDGE_IN && sp.end > lo + EDGE_IN; })());
    if (between) return false;
    // An upper board matched over a base board keeps the uppers on the base seams; it stays (and is named).
    if (layer === "wall" && working.some((item) => item.uid !== filler.uid && item.placement === "base" && isFillerItem(item) && onWall(item, wall, room)
      && (() => { const sp = spanOf(item, wall, room); return Math.abs(sp.start - fs.start) <= EDGE_IN && Math.abs(sp.end - fs.end) <= EDGE_IN; })())) return false;
    const next = working.filter((item) => item.uid !== filler.uid);
    const gapsBefore = blankRunGaps(working, room, input.openings, [wall]).length;
    if (blankRunGaps(next, room, input.openings, [wall]).length > gapsBefore) return false;
    working = next;
    changed = true;
    notes.push("Run end at the " + (opening.kind === "door" ? "doorway" : String(opening.kind ?? "opening")) + " on " + label(wall) + " (" + (layer === "wall" ? "upper" : "base") + " row): the " + fmt(fs.end - fs.start) + " " + filler.masterCode
      + " that faced it came out and the run ends short of the opening; no filler, no panel (Tom, Dec 16 2026, 9:02 PM CT).");
    return true;
  };
  for (let pass = 0; pass < 8; pass += 1) {
    const hit = fillersOnExposedEnds(working, room, input.openings).find((entry) => entry.wallId != null && entry.side !== "island-end" && !triedExposed.has(entry.filler.uid)
      && input.wallIds.includes(entry.wallId) && STANDARD_WALLS.includes(entry.wallId as WallSide) && (entry.filler.placement === "base" || entry.filler.placement === "wall") && isLooseFiller(entry.filler, working, room));
    if (!hit) break;
    triedExposed.add(hit.filler.uid);
    if (fixExposedEnd(hit.filler, hit.side as "start" | "end", hit.wallId as WallSide)) continue;
    // Tom, Dec 16 2026, 9:02 PM CT ("Leave the 2.75 in open at the window"): when no stock re-tile works and the
    // exposed face looks at a window or a doorway, the filler comes out and the run simply ends short of the
    // opening. No filler, no 3/4 in panel, no warning. Anything else stays and is named on the review list.
    if (leaveOpenAtOpening(hit.filler, hit.side as "start" | "end", hit.wallId as WallSide)) continue;
  }

  // ---- Blank upper gap beside the microwave / over-range cabinet (Tom, Dec 16 2026, 10:32 PM CT: "fix the
  // microwave gap"). No board may sit beside the microwave and no blank spot may stay, so the plain uppers on that
  // side slide over to close against the over-range cabinet, and the leftover moves to the far end of that short
  // run: against the corner cabinet or the wall, where a board is legal. Corner-leg uppers may slide too.
  const inRangeAssembly = (item: PlacedCabinet): boolean => isRangeAppliance(item) || item.overRangeMicrowaveBridge === true || /^MW-|^HOOD/i.test(item.masterCode ?? "")
    || working.some((r) => isRangeAppliance(r) && rangeAssembly(r, working, room).some((piece) => piece.uid === item.uid));
  for (let pass = 0; pass < 4; pass += 1) {
    const gap = blankRunGaps(working, room, input.openings, input.wallIds).find((entry) => entry.layer === "wall"
      && (inRangeAssembly(entry.left) !== inRangeAssembly(entry.right)));
    if (!gap) break;
    const wall = gap.wall;
    const towardAssemblyIsEnd = inRangeAssembly(gap.right); // the uppers sit before the gap and slide toward its end
    const widthIn = gap.end - gap.start;
    const chain: PlacedCabinet[] = [];
    let edge = towardAssemblyIsEnd ? gap.start : gap.end;
    let farPiece: PlacedCabinet | null = null;
    for (let guard = 0; guard < 4; guard += 1) {
      const next = working.filter((item) => !chain.includes(item) && onWall(item, wall, room) && inLayer(item, "wall"))
        .map((item) => ({ item, ...spanOf(item, wall, room) }))
        .find((piece) => towardAssemblyIsEnd ? Math.abs(piece.end - edge) <= EDGE_IN : Math.abs(piece.start - edge) <= EDGE_IN);
      if (!next) break;
      if (!isPlainUpper(next.item) || isTiedTo(next.item, working, room)) { farPiece = next.item; break; }
      chain.push(next.item);
      edge = towardAssemblyIsEnd ? next.start : next.end;
    }
    let fixed = false;
    if (chain.length && widthIn <= input.fillerMaxIn + 0.01) {
      const shift = towardAssemblyIsEnd ? widthIn : -widthIn;
      const moved = chain.map((item) => {
        const sp = spanOf(item, wall, room);
        return { ...item, ...wallPlacementAt(sp.start + shift, Number(item.width) || sp.end - sp.start, Number(item.depth) || 0, wall, room) };
      });
      const crosses = moved.some((item) => { const sp = spanOf(item, wall, room); return input.openings.some((opening) => opening.side === wall && opening.offset - 3 < sp.end - 0.05 && opening.offset + opening.width + 3 > sp.start + 0.05); });
      const stockFiller = catalogFillerForGap(input.fillers, widthIn, "wall");
      if (!crosses && stockFiller) {
        const seatAt = towardAssemblyIsEnd ? edge : edge - widthIn;
        const neighbor = chain[chain.length - 1];
        const board = placeFiller(stockFiller, seatAt, widthIn, "wall", wall, room, neighbor.styleId ?? input.styleId, input.makeUid(), { height: Number(neighbor.height) || input.wallHeightIn, mountBottom: Number(neighbor.mountBottom ?? STD.WALL_MOUNT_BOTTOM) || STD.WALL_MOUNT_BOTTOM }, "Microwave leftover (Tom, Dec 16 2026): moved off the microwave to the corner or wall end of the run.");
        const ids = new Set(chain.map((item) => item.uid));
        const next = [...working.filter((item) => !ids.has(item.uid)), ...moved, board];
        // The board must butt a wall, a corner or a piece, never beside the range assembly, and leave no new gap.
        const legal = !fillersOnExposedEnds(next, room, input.openings).some((hit) => hit.filler.uid === board.uid)
          && !fillersTouchingRangeAssembly(next, room).some((item) => item.uid === board.uid)
          && blankRunGaps(next, room, input.openings, [wall]).filter((entry) => entry.layer === "wall").length < blankRunGaps(working, room, input.openings, [wall]).filter((entry) => entry.layer === "wall").length;
        if (legal) {
          working = next;
          changed = true;
          fixed = true;
          notes.push(MICROWAVE_GAP_NOTE_PREFIX + label(wall) + ": " + chain.map((item) => item.masterCode).join(" | ") + " slid " + fmt(widthIn) + " to close against the over-range cabinet, and the " + fmt(widthIn) + " " + stockFiller.masterCode + " moved to the " + (farPiece ? farPiece.masterCode + " end" : "wall end") + " (Tom, Dec 16 2026: no board beside the microwave, no blank spot).");
        }
      }
    }
    if (!fixed) break;
  }

  // ---- Lazy Susan corner filler beside the range (Tom, Dec 18 2026): "the filler could go down to 3/4 inch if
  // needed". When a lazy Susan corner's own base filler stands between it and the range and is wider than 3/4 in,
  // and the far side of the range has room at a legal end, the range (with the microwave and over-range cabinet)
  // slides toward the lazy Susan, the corner filler narrows (never below 3/4 in), and the freed width goes to the
  // far end of the other flank, against the corner or the wall. Uppers follow the base seams. Skipped for rooms
  // with openings on the range wall (the slide could cross a casing) and for budget friendly.
  for (const rangeAtStart of input.placed.filter(isRangeAppliance)) {
    const range = working.find((item) => item.uid === rangeAtStart.uid);
    if (!range) continue;
    const wall = cabinetWall(range, room) as WallSide;
    if (!STANDARD_WALLS.includes(wall) || !input.wallIds.includes(wall)) continue;
    if (input.openings.some((opening) => opening.side === wall)) continue;
    const rSpan = spanOf(range, wall, room);
    const bases = () => working.filter((item) => onWall(item, wall, room) && inLayer(item, "base") && item.placement !== "tall")
      .map((item) => ({ item, ...spanOf(item, wall, room) }));
    for (const dir of [-1, 1] as const) {
      // dir -1: lazy Susan before the range; +1: after it.
      const near = dir < 0 ? rSpan.start : rSpan.end;
      const board = bases().find((p) => isFillerItem(p.item) && !isPanelItem(p.item) && (dir < 0 ? Math.abs(p.end - near) <= EDGE_IN : Math.abs(p.start - near) <= EDGE_IN));
      if (!board) continue;
      const boardW = board.end - board.start;
      if (boardW <= LAZY_SUSAN_RANGE_FILLER_MIN_IN + NOISE_IN) continue;
      const cornerEdge = dir < 0 ? board.start : board.end;
      const corner = bases().find((p) => p.item.uid !== board.item.uid && lazySusanCornerClass(p.item) != null && (dir < 0 ? Math.abs(p.end - cornerEdge) <= EDGE_IN : Math.abs(p.start - cornerEdge) <= EDGE_IN));
      if (!corner) continue;
      // Chain of plain bases / loose fillers on the far side of the range.
      const farSide = -dir as -1 | 1;
      const chain: PlacedCabinet[] = [];
      let edge = dir < 0 ? rSpan.end : rSpan.start;
      let stop: { item: PlacedCabinet; start: number; end: number } | null = null;
      for (let guard = 0; guard < 8; guard += 1) {
        const next = bases().filter((p) => !chain.includes(p.item) && p.item.uid !== range.uid)
          .find((p) => farSide > 0 ? Math.abs(p.start - edge) <= EDGE_IN : Math.abs(p.end - edge) <= EDGE_IN);
        if (!next) break;
        const movable = (isPlainBase(next.item) && !isTiedTo(next.item, working, room)) || (isLooseFiller(next.item, working, room) && !touchesFridgeAssembly(next.item, wall));
        if (!movable) { stop = next; break; }
        chain.push(next.item);
        edge = farSide > 0 ? next.end : next.start;
      }
      if (!chain.length && !stop) {
        // open end: leftover there would face nothing
      }
      const movableBase = (item: PlacedCabinet) => chain.includes(item) || (isFillerItem(item) && chain.includes(item));
      void movableBase;
      // How far can the freed width go at the far end?
      let room3 = 0;
      if (stop) {
        const stopEdge = farSide > 0 ? stop.start : stop.end;
        if (Math.abs(stopEdge - edge) > EDGE_IN) continue;
        room3 = boardW - LAZY_SUSAN_RANGE_FILLER_MIN_IN; // the stop is a corner / cabinet: a board against it is legal
      } else {
        // Nothing beyond the chain on this wall: legal only if the chain ends in the inside corner square (the
        // corner cabinet on the adjoining wall stands there), never at an open end.
        const runLen = wall === "top" || wall === "bottom" ? room.width : room.depth;
        const inCorner = farSide > 0 ? runLen - edge <= 36 + 3.5 && runLen - edge >= -0.5 : edge <= 36 + 3.5 && edge >= -0.5;
        const frame = wallRunFrame(wall, room);
        const joined = frame ? wallRunJoinAt(frame, farSide > 0 ? "end" : "start", room) : null;
        if (!inCorner || !joined || !chain.length) continue;
        room3 = boardW - LAZY_SUSAN_RANGE_FILLER_MIN_IN;
      }
      const shiftMax = Math.min(boardW - LAZY_SUSAN_RANGE_FILLER_MIN_IN, room3);
      if (shiftMax < NOISE_IN) continue;
      // Prefer the smallest slide that leaves the corner filler at 3 in or less; else as far as allowed (>= 3/4 in).
      let shift = Math.min(shiftMax, Math.max(0, boardW - 3));
      if (shift < NOISE_IN) shift = shiftMax;
      shift = Math.round(shift * 8) / 8;
      if (shift < NOISE_IN) continue;
      const d = dir * shift; // range moves toward the lazy Susan
      const assembly = rangeAssembly(range, working, room);
      const assemblyIds = new Set(assembly.map((item) => item.uid));
      // The over-range wall cabinet (W3012 bridge) sits over the range too; it moves with it.
      for (const item of working) {
        if (assemblyIds.has(item.uid) || !onWall(item, wall, room) || item.placement !== "wall" || isFillerItem(item) || isPanelItem(item)) continue;
        const sp = spanOf(item, wall, room);
        if (sp.start >= rSpan.start - 1.01 && sp.end <= rSpan.end + 1.01) assemblyIds.add(item.uid);
      }
      for (const item of working) {
        if (assemblyIds.has(item.uid) || !onWall(item, wall, room) || item.placement !== "wall" || !(isPanelItem(item) || isFillerItem(item))) continue;
        const sp = spanOf(item, wall, room);
        if (sp.end - sp.start > 1.01) continue;
        if (working.some((o) => assemblyIds.has(o.uid) && o.placement === "wall" && (() => { const os = spanOf(o, wall, room); return Math.abs(os.end - sp.start) <= EDGE_IN || Math.abs(os.start - sp.end) <= EDGE_IN; })())) assemblyIds.add(item.uid);
      }
      const chainIds = new Set(chain.map((item) => item.uid));
      const newBoardW = Math.round((boardW - shift) * 8) / 8;
      const moved = working.map((item) => {
        if (assemblyIds.has(item.uid) || chainIds.has(item.uid)) {
          const sp = spanOf(item, wall, room);
          return { ...item, ...wallPlacementAt(sp.start + d, Number(item.width) || sp.end - sp.start, Number(item.depth) || 0, wall, room) };
        }
        if (item.uid === board.item.uid) {
          const at = dir < 0 ? board.start : board.end - newBoardW;
          return { ...item, ...wallPlacementAt(at, newBoardW, Number(item.depth) || 24, wall, room), width: newBoardW, fillerTotalWidth: newBoardW };
        }
        return item;
      });
      // Freed width at the far end of the chain: an existing loose filler there grows, otherwise a new board.
      const farEnd = farSide > 0 ? edge + d : edge + d; // chain moved by d
      const existing = chain.find((item) => isFillerItem(item) && (() => { const sp = spanOf(item, wall, room); return farSide > 0 ? Math.abs(sp.end - edge) <= EDGE_IN : Math.abs(sp.start - edge) <= EDGE_IN; })());
      let next = moved;
      if (existing) {
        const sp0 = spanOf(existing, wall, room);
        const grown = sp0.end - sp0.start + shift;
        if (grown > input.fillerMaxIn + 0.01) continue;
        next = moved.map((item) => {
          if (item.uid !== existing.uid) return item;
          const sp = spanOf(item, wall, room);
          const at = farSide > 0 ? sp.start : sp.end - grown;
          return { ...item, ...wallPlacementAt(at, grown, Number(item.depth) || 24, wall, room), width: grown, fillerTotalWidth: grown };
        });
      } else if (!stop && shift <= 3.0 + 0.01) {
        // The chain ends in the corner square: the corner cabinet closes it, so the freed width stays open there
        // (a board there reads as facing nothing). Nothing is added.
      } else {
        const stockFiller = catalogFillerForGap(input.fillers, shift, "base");
        if (!stockFiller || shift > input.fillerMaxIn + 0.01) continue;
        const at = farSide > 0 ? farEnd : farEnd - shift;
        const neighbor = chain[chain.length - 1];
        next = [...moved, placeFiller(stockFiller, at, shift, "base", wall, room, neighbor.styleId ?? input.styleId, input.makeUid(), { height: STD.BASE_HEIGHT }, "Lazy Susan corner filler narrowed toward the range (Tom: down to 3/4 in if needed); the freed width sits at the far end.")];
      }
      // Uppers: the uppers over the moved chain follow it; upper fillers on the lazy Susan side of the over-range
      // cabinet that the slide closes against are removed.
      const upperChain = working.filter((item) => onWall(item, wall, room) && inLayer(item, "wall") && item.placement === "wall" && !assemblyIds.has(item.uid)
        && (() => { const sp = spanOf(item, wall, room); const c0 = Math.min(...chain.map((c) => spanOf(c, wall, room).start)); const c1 = Math.max(...chain.map((c) => spanOf(c, wall, room).end)); return sp.start >= c0 - EDGE_IN && sp.end <= c1 + EDGE_IN; })());
      const upperIds = new Set(upperChain.map((item) => item.uid));
      next = next.map((item) => {
        if (!upperIds.has(item.uid)) return item;
        const sp = spanOf(item, wall, room);
        return { ...item, ...wallPlacementAt(sp.start + d, Number(item.width) || sp.end - sp.start, Number(item.depth) || 12, wall, room) };
      });
      const before = working;
      working = next;
      // Uppers on the lazy Susan side: the corner-leg uppers kept their seats while the over-range cabinet slid
      // toward them by shift, so they now overlap it by shift. Slide them back toward the corner by shift;
      // a loose upper filler in that stretch that the slide runs over is absorbed (removed) by it.
      {
        const overNow = working.filter((item) => assemblyIds.has(item.uid) && item.placement === "wall" && !isPanelItem(item) && !isFillerItem(item)).map((item) => spanOf(item, wall, room));
        const legSide = dir < 0 ? Math.min(rSpan.start + d, ...overNow.map((x) => x.start)) : Math.max(rSpan.end + d, ...overNow.map((x) => x.end));
        const cS = corner.start, cE = corner.end;
        const inLeg = (sp: { start: number; end: number }) => dir < 0 ? sp.start >= cS - EDGE_IN && sp.end <= legSide + shift + EDGE_IN : sp.end <= cE + EDGE_IN && sp.start >= legSide - shift - EDGE_IN;
        const legPieces = working.filter((item) => onWall(item, wall, room) && item.placement === "wall" && !assemblyIds.has(item.uid) && !upperIds.has(item.uid) && inLeg(spanOf(item, wall, room)));
        const overlaps = legPieces.some((item) => { const sp = spanOf(item, wall, room); return dir < 0 ? sp.end > legSide + EDGE_IN : sp.start < legSide - EDGE_IN; });
        if (overlaps) {
          const legShift = dir < 0 ? -shift : shift;
          const legIds = new Set(legPieces.filter((item) => !isFillerItem(item)).map((item) => item.uid));
          let trial = working.map((item) => {
            if (!legIds.has(item.uid)) return item;
            const sp = spanOf(item, wall, room);
            return { ...item, ...wallPlacementAt(sp.start + legShift, Number(item.width) || sp.end - sp.start, Number(item.depth) || 12, wall, room) };
          });
          const absorb = trial.filter((item) => legPieces.includes(item) && isFillerItem(item) && !isPanelItem(item) && isLooseFiller(item, working, room));
          const absorbIds = new Set(absorb.map((item) => item.uid));
          trial = trial.filter((item) => !absorbIds.has(item.uid));
          if (blankRunGaps(trial, room, input.openings, [wall]).length <= blankRunGaps(working, room, input.openings, [wall]).length) working = trial;
        }
      }
      const gapsBefore = blankRunGaps(before, room, input.openings, [wall]).length;
      // Loose upper fillers / boards left lying inside (or overlapping) the moved over-range cabinet are absorbed.
      {
        const over = working.filter((item) => onWall(item, wall, room) && item.placement === "wall" && !isFillerItem(item)).map((item) => spanOf(item, wall, room));
        const inside = working.filter((item) => onWall(item, wall, room) && item.placement === "wall" && !assemblyIds.has(item.uid) && isFillerItem(item) && !isPanelItem(item)
          && (() => { const sp = spanOf(item, wall, room); return over.some((o) => sp.start < o.end - EDGE_IN && sp.end > o.start + EDGE_IN); })());
        if (inside.length) { const ids = new Set(inside.map((item) => item.uid)); working = working.filter((item) => !ids.has(item.uid)); }
      }
      // A loose upper filler / board on the lazy Susan side that now lies inside a corner-leg upper (the over-range
      // cabinet's own 3/4 in board slid into it): swap that leg upper for the stock width that ends where the board
      // starts, and put the difference at the corner end of the leg, where a board is legal.
      for (let guard = 0; guard < 3; guard += 1) {
        const legUppers = working.filter((item) => onWall(item, wall, room) && item.placement === "wall" && !assemblyIds.has(item.uid) && !isFillerItem(item) && !isPanelItem(item) && isPlainUpper(item)
          && (() => { const sp = spanOf(item, wall, room); return dir < 0 ? sp.start >= corner.start - EDGE_IN && sp.end <= rSpan.start + 1.5 : sp.end <= corner.end + EDGE_IN && sp.start >= rSpan.end - 1.5; })());
        const hit = working.find((item) => onWall(item, wall, room) && item.placement === "wall" && isFillerItem(item) && !isPanelItem(item)
          && legUppers.some((leg) => { const a1 = spanOf(item, wall, room); const b1 = spanOf(leg, wall, room); return a1.start < b1.end - EDGE_IN && a1.end > b1.start + EDGE_IN; }));
        if (!hit) break;
        const leg = legUppers.find((item) => { const a1 = spanOf(hit, wall, room); const b1 = spanOf(item, wall, room); return a1.start < b1.end - EDGE_IN && a1.end > b1.start + EDGE_IN; })!;
        const ls = spanOf(leg, wall, room);
        const hs = spanOf(hit, wall, room);
        const legW = ls.end - ls.start;
        const span = dir < 0 ? hs.start - ls.start : ls.end - hs.end;
        const row = upperWidths.filter((w) => w <= span + 0.05 && w >= 9 - 0.05).sort((x, y) => y - x)[0];
        if (row == null) break;
        const diff = Math.round((span - row) * 8) / 8;
        void legW;
        if (row == null || diff < NOISE_IN || diff > input.fillerMaxIn + 0.01) break;
        const src = upperByWidth.get(row);
        if (!src) break;
        // the corner end of the leg must be free for the board (butted to the corner cabinet / wall)
        const cornerSidePiece = working.filter((item) => item.uid !== leg.uid && onWall(item, wall, room) && item.placement === "wall")
          .map((item) => ({ item, ...spanOf(item, wall, room) }))
          .find((p) => dir < 0 ? Math.abs(p.end - ls.start) <= EDGE_IN : Math.abs(p.start - ls.end) <= EDGE_IN);
        const stockFiller = catalogFillerForGap(input.fillers, diff, "wall");
        if (!stockFiller) break;
        const newLegAt = dir < 0 ? ls.start + diff : ls.start;
        const replacement = placeCatalogRow(src, newLegAt, wall, room, leg.styleId ?? input.styleId, input.makeUid(), { placement: "wall", mountBottom: leg.mountBottom }, "Lazy Susan corner filler narrowed beside the range (Tom: down to 3/4 in if needed): the corner-leg upper gives up the overlap.");
        const boardAt = dir < 0 ? ls.start : ls.end - diff;
        const board = placeFiller(stockFiller, boardAt, diff, "wall", wall, room, leg.styleId ?? input.styleId, input.makeUid(), { height: Number(leg.height) || input.wallHeightIn, mountBottom: Number(leg.mountBottom ?? STD.WALL_MOUNT_BOTTOM) || STD.WALL_MOUNT_BOTTOM }, "Lazy Susan corner filler narrowed beside the range: leftover at the corner end of the leg.");
        void cornerSidePiece;
        working = [...working.filter((item) => item.uid !== leg.uid), replacement, board];
      }
      const worse = blankRunGaps(working, room, input.openings, [wall]).length > gapsBefore
        || fillersOnExposedEnds(working, room, input.openings).length > fillersOnExposedEnds(before, room, input.openings).length;
      changed = true;
      notes.push("Lazy Susan corner filler on " + label(wall) + " narrowed from " + fmt(boardW) + " to " + fmt(newBoardW) + " beside the range (Tom: down to 3/4 in if needed); the range moved " + fmt(shift) + " toward the corner and the " + fmt(shift) + " freed went to the far end of the other flank.");
    }
  }

  // ---- Blank gaps anywhere else in a run: one catalog filler up to the cap, never beside the range.
  for (const gap of blankRunGaps(working, room, input.openings, input.wallIds)) {
    const widthIn = round3(gap.end - gap.start);
    const besideRange = [gap.left, gap.right].some((item) => isRangeAppliance(item) || item.overRangeMicrowaveBridge === true || /^MW-|^HOOD/i.test(item.masterCode ?? "")
      || (isPanelItem(item) && item.placement === "wall" && (Number(item.width) || 0) <= 1.01 && working.some((r) => isRangeAppliance(r) && rangeAssembly(r, working, room).some((piece) => piece.uid === item.uid))));
    const filler = !besideRange && widthIn <= input.fillerMaxIn + 0.01 ? catalogFillerForGap(input.fillers, widthIn, gap.layer) : null;
    if (filler) {
      const neighbor = gap.layer === "wall" ? [gap.left, gap.right].find((item) => item.placement === "wall") ?? gap.left : gap.left;
      const height = gap.layer === "wall" ? Number(neighbor.height) || input.wallHeightIn : STD.BASE_HEIGHT;
      working = [...working, placeFiller(filler, gap.start, widthIn, gap.layer, gap.wall, room, neighbor.styleId ?? input.styleId, input.makeUid(), { height, mountBottom: Number(neighbor.mountBottom ?? STD.WALL_MOUNT_BOTTOM) || STD.WALL_MOUNT_BOTTOM }, "No blank spot in a run (Tom, Dec 16 2026): the " + fmt(widthIn) + " between " + gap.left.masterCode + " and " + gap.right.masterCode + " is closed.")];
      changed = true;
      notes.push("Closed the " + fmt(widthIn) + " blank spot between " + gap.left.masterCode + " and " + gap.right.masterCode + " on " + label(gap.wall) + " (" + (gap.layer === "wall" ? "upper" : "base") + " row) with " + filler.masterCode + "; a run never keeps a blank spot (Tom, Dec 16 2026).");
      continue;
    }
    findings.push({ ruleId: "no-blank-run-gap", code: "blank-run-gap", severity: "warning", title: fmt(widthIn) + " blank spot on " + label(gap.wall) + " (" + (gap.layer === "wall" ? "upper" : "base") + " row)", detail: "Between " + gap.left.masterCode + " and " + gap.right.masterCode + ". " + (besideRange ? "It touches the range or the microwave, where no filler may go, and no stock cabinet closed it." : "It is wider than the line's filler cap or no filler fits; a run should read as one piece."), cabinetUid: gap.left.uid, cabinetCode: gap.left.masterCode });
  }
  // Tom, Dec 18 2026: the lazy Susan corner's own filler between it and the range is that corner's clearance
  // (it may narrow to 3/4 in if needed), not a stray board beside the range, while it is 3/4 in to 3 in wide.
  const lazySusanClearance = (filler: PlacedCabinet): boolean => {
    if (filler.placement !== "base") return false;
    const w = Number(filler.width) || 0;
    if (w < LAZY_SUSAN_RANGE_FILLER_MIN_IN - 0.01 || w > 3.0 + 0.01) return false;
    let wall: WallSide;
    try { wall = cabinetWall(filler, room) as WallSide; } catch { return false; }
    const fs = spanOf(filler, wall, room);
    const bases = working.filter((item) => item.uid !== filler.uid && onWall(item, wall, room) && item.placement === "base");
    const susanBefore = bases.some((item) => lazySusanCornerClass(item) != null && Math.abs(spanOf(item, wall, room).end - fs.start) <= EDGE_IN);
    const susanAfter = bases.some((item) => lazySusanCornerClass(item) != null && Math.abs(spanOf(item, wall, room).start - fs.end) <= EDGE_IN);
    const rangeBefore = working.some((item) => isRangeAppliance(item) && onWall(item, wall, room) && Math.abs(spanOf(item, wall, room).end - fs.start) <= EDGE_IN);
    const rangeAfter = working.some((item) => isRangeAppliance(item) && onWall(item, wall, room) && Math.abs(spanOf(item, wall, room).start - fs.end) <= EDGE_IN);
    return (susanBefore && rangeAfter) || (susanAfter && rangeBefore);
  };
  if (fillersTouchingRangeAssembly(working, room).every((item) => lazySusanClearance(item))) {
    for (let i = findings.length - 1; i >= 0; i -= 1) if (findings[i]!.code === "range-filler-not-resolved") findings.splice(i, 1);
  }
  for (const filler of fillersTouchingRangeAssembly(working, room).filter((item) => !lazySusanClearance(item))) {
    findings.push({ ruleId: "range-filler-ban", code: "filler-beside-range", severity: "warning", title: filler.masterCode + " beside the range assembly", detail: "A " + fmt(Number(filler.width) || 0) + " filler still touches the range or the microwave/bridge and no stock re-tile removed it (Tom, Dec 16 2026: never a filler there).", cabinetUid: filler.uid, cabinetCode: filler.masterCode });
  }
  for (const hit of fillersOnExposedEnds(working, room, input.openings)) {
    const where = hit.wallId ? label(hit.wallId) : "the island";
    findings.push({ ruleId: "no-filler-exposed-end", code: "filler-on-exposed-end", severity: "warning", title: hit.filler.masterCode + " on an exposed end at " + where, detail: "A " + fmt(Number(hit.filler.width) || 0) + " filler's " + (hit.side === "island-end" ? "end" : hit.side + " side") + " faces nothing (open floor, a peninsula or island tip, a doorway or window, or a run that stops short of the wall). No stock re-tile moved it to a wall, a corner or a seam between pieces (Tom, Dec 16 2026: never a filler on an exposed end; finish that end with a 3/4 in panel).", cabinetUid: hit.filler.uid, cabinetCode: hit.filler.masterCode, ...(hit.wallId ? { wallLabel: label(hit.wallId) as never } : {}) } as DesignerReviewFinding);
  }
  return { placed: working, notes, findings, changed };
}
