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

const EDGE_IN = 0.1;
const NOISE_IN = 0.125;
const STEP_IN = 0.125;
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
          const deliberate = openings.some((opening) => opening.side === wall
              && opening.offset < gap.end - 0.05 && opening.offset + opening.width > gap.start + 0.05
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
      if (!touching.length && !baseGapBeside && !upperGapBeside) return;

      // ---- Base row: real cabinets on both sides of the range, leftover only at the far end.
      let delta = 0;
      let baseRetiled = false;
      if (baseTouch || baseGapBeside) {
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
              const left = bestRangeFlankFill(leftLen, stockWidths, input.fillerMaxIn, 3, originalWidths);
              const right = bestRangeFlankFill(rightLen, stockWidths, input.fillerMaxIn, 3, originalWidths);
              if (!left || !right) continue;
              // Never a board on the outside of an exposed panel (Tom, Nov 18 2026, PERMANENT).
              if (left.leftover >= NOISE_IN && panelAt(zone.start)) continue;
              if (right.leftover >= NOISE_IN && panelAt(zone.end)) continue;
              const score = left.score + right.score + Math.abs(d) * 0.5 + (d !== 0 ? 1 : 0);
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
        || delta !== 0 || baseRetiled;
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
        if (Math.abs(limit - zoneFar) <= BLANK_GAP_MAX_IN) zoneFar = limit;
        const zone = dir < 0 ? { start: zoneFar, end: aSpan.start } : { start: aSpan.end, end: zoneFar };
        const len = round3(zone.end - zone.start);
        if (len < NOISE_IN) continue;
        if (!touchingFiller && delta === 0 && !baseRetiled && !blankRunGaps(working, room, input.openings, [wall]).some((gap) => gap.layer === "wall" && gap.start >= zone.start - EDGE_IN && gap.end <= zone.end + EDGE_IN)) continue;
        // Openings (windows) inside the zone stop the re-tile; that side keeps what it has.
        if (input.openings.some((opening) => opening.side === wall && opening.offset < zone.end - 0.05 && opening.offset + opening.width > zone.start + 0.05)) continue;
        const edges = baseEdges.filter((e) => e > zone.start + 0.25 && e < zone.end - 0.25);
        const farEdgeAt = dir < 0 ? zone.start : zone.end;
        const farIsPanel = working.some((item) => onWall(item, wall, room) && isPanelItem(item) && inLayer(item, "wall") && !upperIds.has(item.uid)
          && (() => { const o = spanOf(item, wall, room); return Math.abs(o.end - farEdgeAt) <= EDGE_IN || Math.abs(o.start - farEdgeAt) <= EDGE_IN; })());
        let best: { widths: number[]; leftover: number; score: number } | null = null;
        const pick: number[] = [];
        const sorted = [...upperWidths].sort((a, b) => b - a);
        const visit = (total: number) => {
          if (pick.length) {
            const leftover = round3(len - total);
            if (leftover >= -0.01 && leftover <= input.fillerMaxIn + 0.01 && !(leftover >= NOISE_IN && farIsPanel)) {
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
              const score = (leftover >= NOISE_IN ? 100 + leftover * 10 : 0) + pick.length * 2 + misaligned * 3 + unmatched * 3 + pick.filter((w) => w < 12).length;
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
        if (chosen.leftover >= NOISE_IN) {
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
  for (const filler of fillersTouchingRangeAssembly(working, room)) {
    findings.push({ ruleId: "range-filler-ban", code: "filler-beside-range", severity: "warning", title: filler.masterCode + " beside the range assembly", detail: "A " + fmt(Number(filler.width) || 0) + " filler still touches the range or the microwave/bridge and no stock re-tile removed it (Tom, Dec 16 2026: never a filler there).", cabinetUid: filler.uid, cabinetCode: filler.masterCode });
  }
  return { placed: working, notes, findings, changed };
}
