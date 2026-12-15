/**
 * Filler is the last resort.
 *
 * Tom: try cabinets first before using any filler, and do not leave a 4–5 inch
 * filler strip when a stock-width combination can close the run. The order is:
 *
 *   1. resize or swap the run using the catalog's real widths so the stretch
 *      sums exactly, extending a few inches into open wall or sliding the range
 *      within its wiggle room when that is what makes a sum land;
 *   2. only when no combination fits, one filler board.
 *
 * These fillers are required and are never traded for a cabinet: the 3 inch
 * blind-corner filler, a gap of 1 inch or less, the 45°/135° angled filler, and
 * the inside-L corner filler. A 24 inch cabinet this pass places is never a
 * single door.
 */
import {
  COLLISION_EPSILON_IN,
  WALL_OPENING_CLEARANCE_IN,
  appendCollisionFreePlacements,
  cabinetWall,
  dim,
  isCornerCabinet,
  isFillerItem,
  isOverRangeMicrowave,
  isPanelItem,
  isRangeOrOven,
  isSinkBaseCabinet,
  matchInstalledFillerToCabinet,
  standardHeight,
  wallPlacementAt,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
} from "./design";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { fortyFiveCornerSeat } from "./autoDesignFortyFiveCornerSeat";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import { kitchenRuleNumber } from "./kitchenRuleParameters";
import { isSingleDoorTwentyFourRow } from "./singleDoorTwentyFour";

export type FillerLayer = "base" | "wall";

/** Narrowest board Auto-Design will cut; below this the opening is tape-measure noise. */
export const CONSOLIDATED_FILLER_MIN_IN = 0.125;
/**
 * A gap this wide or narrower still gets a filler. Wider leftovers are closed
 * with stock cabinets first. Tom: filler is the last resort, and a 4–5 inch
 * strip is not left when cabinets can take it.
 */
export const FILLER_LAST_RESORT_MAX_IN = 1;
/** How far a leftover search may extend a run into open wall to hit a stock sum. */
const RUN_EXTEND_MAX_IN = 12;
/**
 * Hard cap. A filler strip wider than this is never placed. Tom: the kitchen
 * should look good all the time, and a wide filler strip does not.
 */
export const FILLER_STRIP_MAX_IN = 3;

/** One contiguous set of movable pieces along one layer of one wall. */
type Stretch = {
  items: Array<{ item: PlacedCabinet; start: number; end: number }>;
  start: number;
  end: number;
};

export function isRunCabinet(item: PlacedCabinet, layer: FillerLayer): boolean {
  if (isFillerItem(item) || isPanelItem(item)) return false;
  if (item.placement !== layer) return false;
  if (isSinkBaseCabinet(item)) return false;
  if (isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)) return false;
  if (isRangeOrOven(item.masterCode, item.description)) return false;
  // The bridge above a range and the cabinet above a refrigerator are placed by
  // their own mandatory rules at a fixed datum, width and height. They are never
  // re-laid or re-sized to chase a filler, so they are not part of a cluster.
  if (item.overRangeMicrowaveBridge === true) return false;
  if (item.refrigeratorAssemblyId || item.refrigeratorAssemblyRole) return false;
  return (Number(item.width) || 0) > 0;
}

/** Pieces that bound a run and never move. */
function isFixedPiece(item: PlacedCabinet, layer: FillerLayer): boolean {
  if (isFillerItem(item)) return false;
  if (item.placement === "tall") return true;
  if (item.placement === "appliance") return true;
  if (isPanelItem(item)) return true;
  if (isSinkBaseCabinet(item)) return true;
  if (isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)) return true;
  if (layer === "wall" && item.placement !== "wall") return true;
  return false;
}

/**
 * Boards the corner rules require. Consolidation must not absorb them into a
 * wider cabinet or merge them with a run's ordinary seam filler: the angled
 * miter pair, a provisional corner board, and the filler a corner cabinet owns.
 */
export function isProtectedCornerFiller(item: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  const fillerLike = isFillerItem(item) || item.fillerTransitionKind != null || item.integratedWallBlindFiller === true;
  if (!fillerLike) return false;
  if (
    item.fillerTransitionKind === "front-miter-pair"
    || item.fillerTransitionKind === "angled-wedge"
    || item.fillerTransitionKind === "corner-provisional"
    || item.integratedWallBlindFiller === true
    || (fillerTouchesCornerJoin(item, room) && (Number(item.width) || 0) <= FILLER_STRIP_MAX_IN + 0.05)
  ) return true;
  if (item.fillerForCabinetUid) {
    const owner = placed.find((candidate) => candidate.uid === item.fillerForCabinetUid);
    if (owner != null && isCornerCabinet(owner.masterCode, owner.description, owner.cornerType ?? null)) return true;
  }
  return false;
}

/** The board's edge sits on a 90° inside corner or a 45°/135° angled join. */
function fillerTouchesCornerJoin(item: PlacedCabinet, room: RoomData): boolean {
  const wallId = cabinetWall(item, room);
  const frame = wallRunFrame(wallId, room);
  if (!frame) return false;
  const start = wallRunOffset(item, wallId, room);
  const end = start + wallRunSpan(item, wallId, room);
  for (const at of ["start", "end"] as const) {
    const join = wallRunJoinAt(frame, at, room);
    if (!join) continue;
    const corner = Math.abs(join.turnDeg - 90) <= 0.5 || Math.abs(join.turnDeg - 45) <= 0.5;
    if (!corner) continue;
    const vertex = at === "start" ? Math.max(0, frame.runStart) : frame.runEnd;
    const edge = at === "start" ? start : end;
    if (Math.abs(edge - vertex) <= 0.5) return true;
  }
  return false;
}

function blocksLayer(item: PlacedCabinet, layer: FillerLayer): boolean {
  if (item.placement === "tall") return true;
  if (layer === "base") return item.placement === "base" || item.placement === "appliance";
  // The microwave is a fixed member of the upper run. A filler beside it closes
  // that seam; it is not a second board on the run past the appliance.
  return item.placement === "wall" || /hood/i.test(item.masterCode ?? "") || isOverRangeMicrowave(item);
}

/**
 * The bounds a run must respect for a window or door on its wall. On the upper
 * layer a window keeps WALL_OPENING_CLEARANCE_IN clear on both sides; a
 * high-sill window does not occupy the base band.
 *
 * Treating the window itself as the only bound made the 3 in clearance read as
 * an ordinary seam. `closeSmallOpeningsWithStock` then widened the upper over
 * the sink base by 3 in (W-15-30 -> W1830) to "close" the window clearance, and
 * the wall cabinet ran into the window.
 */
function openingBoundsForRun(
  openings: readonly WallOpening[],
  wallId: string,
  layer: FillerLayer,
): Array<{ start: number; end: number }> {
  const clearance = layer === "wall" ? WALL_OPENING_CLEARANCE_IN : 0;
  return openings
    .filter((opening) => opening.side === wallId && (opening.kind === "window" || opening.kind === "door"))
    .filter((opening) => !(layer === "base" && opening.kind === "window" && (opening.sill ?? 42) >= 36))
    .map((opening) => ({ start: opening.offset - clearance, end: opening.offset + opening.width + clearance }));
}

function crossesRunOpening(
  start: number,
  end: number,
  openings: readonly WallOpening[],
  wallId: string,
  layer: FillerLayer,
): boolean {
  return openingBoundsForRun(openings, wallId, layer)
    .some((zone) => start < zone.end - COLLISION_EPSILON_IN && end > zone.start + COLLISION_EPSILON_IN);
}

/**
 * The movable stretches of one layer of one wall: runs of cabinets and boards
 * between fixed pieces and wall openings. Nothing outside a stretch is touched.
 */
export function runStretches(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  wallId: string;
  layer: FillerLayer;
}): Stretch[] {
  const { room, wallId, layer } = input;
  if (!wallRunFrame(wallId, room)) return [];
  const items = input.placed
    .filter((item) => !isProtectedCornerFiller(item, input.placed, room))
    // The bridge's own 1/2" boards (and the boards beside it) are seated by the bridge rule
    // at fixed spots. They are never merged, moved or counted as a run's seam filler.
    .filter((item) => !isBridgeAreaFiller(item))
    .filter((item) => blocksLayer(item, layer) && cabinetWall(item, room) === wallId)
    .map((item) => {
      const start = wallRunOffset(item, wallId, room);
      return { item, start, end: start + wallRunSpan(item, wallId, room) };
    })
    .sort((left, right) => left.start - right.start);
  const openingZones = openingBoundsForRun(input.openings, wallId, layer)
    .sort((left, right) => left.start - right.start);
  const stretches: Stretch[] = [];
  let current: Stretch | null = null;
  const flush = () => {
    if (current && current.items.length) stretches.push(current);
    current = null;
  };
  for (const entry of items) {
    const cutByOpening = openingZones.some((zone) => zone.end > (current?.end ?? entry.start) + COLLISION_EPSILON_IN
      && zone.start < entry.start - COLLISION_EPSILON_IN);
    if (isFixedPiece(entry.item, layer) || cutByOpening) flush();
    if (!current) current = { items: [], start: entry.start, end: entry.end };
    current.items.push(entry);
    current.end = Math.max(current.end, entry.end);
    if (isFixedPiece(entry.item, layer)) flush();
  }
  flush();
  return stretches;
}

/** Leading family token of a cabinet code: B27 → B, W2730 → W, 3DB18 → 3DB, BBC36 → BBC. */
export function cabinetFamilyToken(masterCode: string | null | undefined): string {
  const code = String(masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const digits = code.match(/^([A-Z0-9]*?)(\d+)$/);
  return digits ? digits[1]! : code;
}

function soldWidth(candidate: DesignCabinet): number {
  return dim(candidate.width, 0);
}

function heightOf(row: { height?: string | number | null }): number {
  return dim(row.height, 0);
}

/** Among rows of one width, a 42" design must take the 42" SKU, not the 30" row listed first. */
function rowAtWidth(
  catalog: readonly DesignCabinet[],
  layer: FillerLayer,
  width: number,
  preferHeightIn: number | null,
): DesignCabinet | null {
  const matches = catalog.filter((row) => sellableRunCabinet(row, layer) && Math.abs(soldWidth(row) - width) <= 0.05);
  if (preferHeightIn != null) {
    const atHeight = matches.find((row) => Math.abs(heightOf(row) - preferHeightIn) <= 0.05);
    if (atHeight) return atHeight;
  }
  return matches[0] ?? null;
}

export function sellableRunCabinet(candidate: DesignCabinet, layer: FillerLayer): boolean {
  if (candidate.placement !== layer) return false;
  if (isFillerItem(candidate) || isPanelItem(candidate)) return false;
  if (isCornerCabinet(candidate.masterCode, candidate.description)) return false;
  if (isSinkBaseCabinet(candidate)) return false;
  if (isRangeOrOven(candidate.masterCode, candidate.description)) return false;
  if (soldWidth(candidate) <= 0) return false;
  // No 24 inch cabinet is a single door. The book still sells B24S / W2430S;
  // an automatic resize never picks them.
  if (isSingleDoorTwentyFourRow(candidate)) return false;
  if (Math.abs(soldWidth(candidate) - 24) <= 0.05 && (candidate.numberOfDoors ?? 0) === 1) return false;
  const text = `${candidate.masterCode ?? ""} ${candidate.description ?? ""} ${candidate.subCategory ?? ""}`.toLowerCase();
  return !/\bfiller\b|\bscribe\b|panel|skin|moulding|molding|crown|valance/.test(text);
}

/** The wider SKU of the same family that takes a cabinet plus `extraIn` exactly. */
export function widerSkuClosing(input: {
  cabinet: PlacedCabinet;
  extraIn: number;
  layer: FillerLayer;
  catalog: readonly DesignCabinet[];
  /** When set, the wider box must be this tall. A 42" run must not grow into W2430. */
  preferHeightIn?: number | null;
}): { replacement: DesignCabinet; widthIn: number } | null {
  if (input.extraIn <= COLLISION_EPSILON_IN) return null;
  const current = Number(input.cabinet.width) || 0;
  const wanted = Math.round((current + input.extraIn) * 1000) / 1000;
  const family = cabinetFamilyToken(input.cabinet.masterCode);
  if (!family) return null;
  const prefer = input.preferHeightIn ?? (input.layer === "wall" ? Number(input.cabinet.height) || null : null);
  const replacement = rowAtWidth(
    input.catalog.filter((row) => cabinetFamilyToken(row.masterCode) === family),
    input.layer,
    wanted,
    prefer,
  );
  return replacement ? { replacement, widthIn: wanted } : null;
}

/** Eighths-of-an-inch label for review text, matching the plan's own format. */
export function formatFillerInches(value: number): string {
  const eighths = Math.round(Math.max(0, value) * 8);
  const whole = Math.floor(eighths / 8);
  const fraction = eighths % 8;
  const glyph = ["", "⅛", "¼", "⅜", "½", "⅝", "¾", "⅞"][fraction];
  return `${whole || !glyph ? whole : ""}${glyph}″`;
}

export type StockClose = {
  wallId: string;
  layer: FillerLayer;
  cabinetUid: string;
  masterCode: string;
  fromWidthIn: number;
  widthIn: number;
  startIn: number;
  note: string;
};

/**
 * Close small openings with real stock widths before any board is cut.
 *
 * Every opening on the given walls that is narrower than a filler maximum is
 * offered the wider SKU of the cabinet beside it. An opening a real box closes
 * leaves no filler at all: that is the first thing the owner asked for.
 */
export function closeSmallOpeningsWithStock(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  wallIds: readonly string[];
  catalog: readonly DesignCabinet[];
  maxOpeningIn: number;
  styleId: number | null;
  makeUid: () => string;
  /** Wall rows picked for a 42" design must be this tall, not the 30" SKU listed first. */
  wallHeightIn?: number | null;
  /** Inside-corner squares a stock-width close must not grow into. */
  reservedSpans?: ReadonlyArray<{ wallId: string; start: number; end: number }>;
}): { placed: PlacedCabinet[]; closes: StockClose[]; notes: string[] } {
  let working = [...input.placed];
  const closes: StockClose[] = [];
  const notes: string[] = [];
  const declined = new Set<string>();
  for (const layer of ["base", "wall"] as const) {
    for (const wallId of input.wallIds) {
      const frame = wallRunFrame(wallId, input.room);
      if (!frame) continue;
      for (let guard = 0; guard < 16; guard += 1) {
        const gap = smallestOpenGap({
          placed: working, room: input.room, openings: input.openings, wallId, layer,
          maxIn: input.maxOpeningIn, declined,
          reserved: (input.reservedSpans ?? []).filter((span) => span.wallId === wallId),
        });
        if (!gap) break;
        const touching = working.filter((item) => cabinetWall(item, input.room) === wallId
          && isRunCabinet(item, layer)
          && (Math.abs(wallRunOffset(item, wallId, input.room) + wallRunSpan(item, wallId, input.room) - gap.startIn) <= 0.02
            || Math.abs(wallRunOffset(item, wallId, input.room) - gap.endIn) <= 0.02));
        let applied = false;
        for (const neighbor of touching) {
          const onLeft = Math.abs(wallRunOffset(neighbor, wallId, input.room) + wallRunSpan(neighbor, wallId, input.room) - gap.startIn) <= 0.02;
          const wider = widerSkuClosing({
            cabinet: neighbor, extraIn: gap.widthIn, layer, catalog: input.catalog,
            preferHeightIn: layer === "wall" ? input.wallHeightIn : null,
          });
          if (!wider) continue;
          const start = onLeft
            ? wallRunOffset(neighbor, wallId, input.room)
            : Math.round((wallRunOffset(neighbor, wallId, input.room) - gap.widthIn) * 1000) / 1000;
          const depth = Math.max(0, Number(neighbor.depth) || 0);
          const spot = wallPlacementAt(start, wider.widthIn, depth, wallId as never, input.room);
          if (!spot) continue;
          const grown: PlacedCabinet = {
            ...neighbor,
            uid: input.makeUid(),
            cabinetId: wider.replacement.id,
            masterCode: wider.replacement.masterCode,
            description: wider.replacement.description,
            category: wider.replacement.category,
            subCategory: wider.replacement.subCategory,
            width: wider.widthIn,
            depth,
            height: dim(wider.replacement.height, Number(neighbor.height) || standardHeight(layer === "wall" ? "wall" : "base")),
            ...spot,
            styleId: neighbor.styleId ?? input.styleId,
          };
          const accepted = appendCollisionFreePlacements(
            working.filter((item) => item.uid !== neighbor.uid),
            [grown],
            input.room,
          );
          if (crossesRunOpening(start, start + wider.widthIn, input.openings, wallId, layer)) continue;
          if (accepted.rejected.length > 0) continue;
          working = accepted.placed;
          const note = `${neighbor.masterCode} became ${wider.replacement.masterCode} to close a ${formatFillerInches(gap.widthIn)} opening on ${wallId} with no filler.`;
          closes.push({
            wallId, layer, cabinetUid: neighbor.uid, masterCode: wider.replacement.masterCode,
            fromWidthIn: Number(neighbor.width) || 0, widthIn: wider.widthIn, startIn: start, note,
          });
          notes.push(note);
          applied = true;
          break;
        }
        if (!applied) declined.add(`${wallId}|${layer}|${Math.round(gap.startIn * 1000)}|${Math.round(gap.widthIn * 1000)}`);
      }
    }
  }
  return { placed: working, closes, notes };
}

function smallestOpenGap(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  wallId: string;
  layer: FillerLayer;
  maxIn: number;
  declined: ReadonlySet<string>;
  reserved?: ReadonlyArray<{ start: number; end: number }>;
}): { startIn: number; endIn: number; widthIn: number } | null {
  const frame = wallRunFrame(input.wallId, input.room);
  if (!frame) return null;
  const items = input.placed
    .filter((item) => blocksLayer(item, input.layer) && cabinetWall(item, input.room) === input.wallId)
    .map((item) => {
      const start = wallRunOffset(item, input.wallId, input.room);
      return { start, end: start + wallRunSpan(item, input.wallId, input.room) };
    })
    .sort((left, right) => left.start - right.start);
  const openingZones = openingBoundsForRun(input.openings, input.wallId, input.layer);
  const reservedZones = (input.reserved ?? []).map((span) => ({ start: span.start, end: span.end }));
  const bounds = [...items, ...openingZones, ...reservedZones].sort((left, right) => left.start - right.start);
  const edges: Array<{ startIn: number; endIn: number; widthIn: number }> = [];
  let cursor = Math.max(0, frame.runStart);
  for (const bound of bounds) {
    if (bound.start > cursor + COLLISION_EPSILON_IN) {
      edges.push({ startIn: cursor, endIn: bound.start, widthIn: Math.round((bound.start - cursor) * 1000) / 1000 });
    }
    cursor = Math.max(cursor, bound.end);
  }
  if (frame.runEnd > cursor + COLLISION_EPSILON_IN) {
    edges.push({ startIn: cursor, endIn: frame.runEnd, widthIn: Math.round((frame.runEnd - cursor) * 1000) / 1000 });
  }
  // An opening that starts at a wall end is the end of the run, not a seam:
  // widening into it would push the run past the wall.
  return edges
    .filter((edge) => edge.widthIn >= CONSOLIDATED_FILLER_MIN_IN - COLLISION_EPSILON_IN)
    .filter((edge) => edge.widthIn <= input.maxIn + COLLISION_EPSILON_IN)
    .filter((edge) => edge.startIn > COLLISION_EPSILON_IN && edge.endIn < frame.runEnd - COLLISION_EPSILON_IN)
    .filter((edge) => !input.declined.has(`${input.wallId}|${input.layer}|${Math.round(edge.startIn * 1000)}|${Math.round(edge.widthIn * 1000)}`))
    .sort((left, right) => right.widthIn - left.widthIn)[0] ?? null;
}

export type FillerCluster = {
  wallId: string;
  layer: FillerLayer;
  /** Boards in this stretch, in run order. */
  fillers: PlacedCabinet[];
  /** Run cabinets of the stretch. They may be re-laid. */
  cabinets: PlacedCabinet[];
  /** Whole movable stretch, from its first piece to its last. */
  startIn: number;
  endIn: number;
  /** Combined installed width of the boards: what one board has to cover. */
  boardTotalIn: number;
};

/**
 * The stretches that carry two or more boards, with every cabinet of the same
 * stretch. A board on each side of a range belongs to two stretches, never one.
 */
export function findFillerClusters(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  wallId: string;
  layer: FillerLayer;
}): FillerCluster[] {
  return runStretches(input).flatMap((stretch) => {
    const fillers = stretch.items.filter((entry) => isFillerItem(entry.item)).sort((left, right) => left.start - right.start);
    if (!fillers.length) return [];
    const cabinets = stretch.items.filter((entry) => !isFillerItem(entry.item) && isRunCabinet(entry.item, input.layer));
    return [{
      wallId: input.wallId,
      layer: input.layer,
      fillers: fillers.map((entry) => entry.item),
      cabinets: cabinets.map((entry) => entry.item),
      startIn: Math.round(stretch.start * 1000) / 1000,
      endIn: Math.round(stretch.end * 1000) / 1000,
      boardTotalIn: Math.round(fillers.reduce((sum, entry) => sum + (entry.end - entry.start), 0) * 1000) / 1000,
    }];
  });
}

export type ClusterPlan =
  | { kind: "widen"; cabinet: PlacedCabinet; replacement: DesignCabinet; widthIn: number; starts: Array<{ uid: string; startIn: number }> }
  | {
    kind: "repack";
    rows: DesignCabinet[];
    widths: number[];
    startIn: number;
    rangeUid: string | null;
    rangeAlongIn: number | null;
    /** Last-resort filler, never more than 3 inches. Null when the run closes with cabinets only. */
    fillerIn: number | null;
    /** Set when the closest stock sum still leaves more than 3 inches, so no filler is cut. */
    warning: DesignerReviewFinding | null;
    /** The stretch ends at a 45° corner seat, so the one board goes first and the cabinets end at the seat. */
    fillerAtStart?: boolean;
  }
  | { kind: "clear"; warning: DesignerReviewFinding }
  | { kind: "consolidate"; boardWidthIn: number; starts: Array<{ uid: string; startIn: number }>; boardStartIn: number }
  | { kind: "leave"; reason: string };

function isDrawerRunCabinet(item: PlacedCabinet): boolean {
  return (item.numberOfDrawers ?? 0) >= 3 || /^(?:3DB|DB)\d/i.test(item.masterCode ?? "");
}

function stockWidths(catalog: readonly DesignCabinet[], layer: FillerLayer, preferHeightIn: number | null): number[] {
  const seen = new Set<number>();
  const widths: number[] = [];
  for (const row of catalog) {
    if (!sellableRunCabinet(row, layer)) continue;
    if (preferHeightIn != null && Math.abs(heightOf(row) - preferHeightIn) > 0.05) continue;
    const width = Math.round(soldWidth(row) * 8) / 8;
    if (width <= 0 || seen.has(width)) continue;
    seen.add(width);
    widths.push(width);
  }
  return widths.sort((left, right) => right - left);
}

function rowForWidth(
  catalog: readonly DesignCabinet[],
  layer: FillerLayer,
  width: number,
  preferHeightIn: number | null,
): DesignCabinet | null {
  return rowAtWidth(catalog, layer, width, preferHeightIn);
}

type LengthPack = { lengthIn: number; widths: number[]; remainderIn: number };

/**
 * Stock widths for one opening. An exact sum wins. Otherwise the leftover must
 * be 3 inches or less — one board, never a stack. If every length in the window
 * still leaves more than 3 inches, the closest sum is returned and the caller
 * leaves that remainder open instead of cutting an oversized filler.
 */
function bestRunPack(input: {
  minIn: number;
  maxIn: number;
  preferIn: number;
  widths: readonly number[];
}): LengthPack | null {
  const minE = Math.max(1, Math.round(input.minIn * 8));
  const maxE = Math.round(input.maxIn * 8);
  const widthE = input.widths.map((width) => Math.round(width * 8)).filter((width) => width > 0).sort((left, right) => right - left);
  if (!widthE.length || maxE < minE) return null;
  const prev = new Int32Array(maxE + 1).fill(-1);
  prev[0] = 0;
  for (let sum = 0; sum <= maxE; sum += 1) {
    if (sum !== 0 && prev[sum] < 0) continue;
    for (const width of widthE) {
      const next = sum + width;
      if (next <= maxE && prev[next] < 0) prev[next] = width;
    }
  }
  const unpack = (sum: number): number[] => {
    const chosen: number[] = [];
    let cursor = sum;
    while (cursor > 0) {
      const width = prev[cursor] ?? 0;
      if (width <= 0) return [];
      chosen.push(width / 8);
      cursor -= width;
    }
    return chosen.reverse();
  };
  let exact: { pack: LengthPack; delta: number; pieces: number } | null = null;
  let near: { pack: LengthPack; delta: number } | null = null;
  let closest: LengthPack | null = null;
  for (let opening = minE; opening <= maxE; opening += 1) {
    let bestSum = -1;
    for (let sum = opening; sum > 0; sum -= 1) {
      if (prev[sum] < 0) continue;
      bestSum = sum;
      break;
    }
    if (bestSum <= 0) continue;
    const widths = unpack(bestSum);
    if (!widths.length) continue;
    const remainderIn = (opening - bestSum) / 8;
    const pack: LengthPack = { lengthIn: opening / 8, widths, remainderIn };
    if (closest == null || remainderIn < closest.remainderIn - 1e-6) closest = pack;
    const delta = Math.abs(opening / 8 - input.preferIn);
    if (remainderIn <= 0.001) {
      const better = exact == null || delta < exact.delta - 1e-6 || (Math.abs(delta - exact.delta) <= 1e-6 && widths.length < exact.pieces);
      if (better) exact = { pack, delta, pieces: widths.length };
    } else if (remainderIn <= FILLER_STRIP_MAX_IN + 0.001) {
      const better = near == null
        || remainderIn < near.pack.remainderIn - 1e-6
        || (Math.abs(remainderIn - near.pack.remainderIn) <= 1e-6 && delta < near.delta - 1e-6);
      if (better) near = { pack, delta };
    }
  }
  if (exact) return exact.pack;
  if (near) return near.pack;
  return closest;
}

/**
 * Stock widths that cover the stretch with no filler. The run may extend into
 * open wall, or the range may slide within its wiggle cap, so a 4–5 inch
 * leftover lands on a real sum. Shrinking is allowed only by sliding the range
 * into the opening, which does not leave the strip empty.
 */
/**
 * 45° corners (Tom, Nov 16 2026, voice 11:53 AM CT): a base stretch that ends at
 * a 45° corner seat starts its cabinets at the end of the 3″ angled filler, so
 * any run board belongs at the OTHER end of the stretch. True when only the
 * stretch end (not its start) sits on a 45° base seat.
 */
function stretchEndsAtFortyFiveSeat(cluster: Pick<FillerCluster, "wallId" | "layer" | "startIn" | "endIn">, room: RoomData): boolean {
  if (cluster.layer !== "base") return false;
  const frame = wallRunFrame(cluster.wallId, room);
  if (!frame) return false;
  const endSeat = fortyFiveCornerSeat(room, cluster.wallId, "end", "base");
  if (!endSeat || Math.abs(cluster.endIn - (frame.runEnd - endSeat.cabinetSetbackIn)) > 0.1) return false;
  const startSeat = fortyFiveCornerSeat(room, cluster.wallId, "start", "base");
  return !(startSeat && Math.abs(cluster.startIn - (frame.runStart + startSeat.cabinetSetbackIn)) <= 0.1);
}

function fortyFiveSeatStartLimit(wallId: string, layer: FillerLayer, room: RoomData): number | null {
  if (layer !== "base") return null;
  const frame = wallRunFrame(wallId, room);
  const seat = fortyFiveCornerSeat(room, wallId, "end", "base");
  return frame && seat ? frame.runEnd - seat.cabinetSetbackIn : null;
}

function repackCluster(input: {
  cluster: FillerCluster;
  catalog: readonly DesignCabinet[];
  room: RoomData;
  placed: readonly PlacedCabinet[];
  openings: readonly WallOpening[];
  preferHeightIn?: number | null;
}): Extract<ClusterPlan, { kind: "repack" }> | null {
  const { cluster, room, placed } = input;
  if (cluster.cabinets.length === 0) return null;
  if (cluster.cabinets.some(isDrawerRunCabinet)) return null;
  const preferHeight = cluster.layer === "wall" ? input.preferHeightIn ?? null : null;
  const widths = stockWidths(input.catalog, cluster.layer, preferHeight);
  if (!widths.length) return null;
  const frame = wallRunFrame(cluster.wallId, room);
  if (!frame) return null;
  const length0 = Math.round((cluster.endIn - cluster.startIn) * 1000) / 1000;
  if (length0 <= 0) return null;
  const clusterUids = new Set([...cluster.cabinets, ...cluster.fillers].map((item) => item.uid));
  const nearestAfter = (): { at: number; range: PlacedCabinet | null } => {
    let at = frame.runEnd;
    let range: PlacedCabinet | null = null;
    const take = (edge: number, candidate: PlacedCabinet | null) => {
      if (edge < cluster.endIn - 0.05 || edge > at + 0.001) return;
      if (edge < at - 0.001) { at = edge; range = null; }
      if (candidate && Math.abs(edge - at) <= 0.05) range = candidate;
    };
    for (const item of placed) {
      if (clusterUids.has(item.uid)) continue;
      if (!blocksLayer(item, cluster.layer) || cabinetWall(item, room) !== cluster.wallId) continue;
      const start = wallRunOffset(item, cluster.wallId, room);
      const rangeItem = item.placement === "appliance" && isRangeOrOven(item.masterCode, item.description) ? item : null;
      take(start, rangeItem);
    }
    for (const zone of openingBoundsForRun(input.openings, cluster.wallId, cluster.layer)) take(zone.start, null);
    // A 45° corner seat is a hard stop: the run never extends into its 3″ filler.
    const seatLimit = fortyFiveSeatStartLimit(cluster.wallId, cluster.layer, room);
    if (seatLimit != null) take(seatLimit, null);
    return { at, range };
  };
  const after = nearestAfter();
  const flushRange = after.range && Math.abs(after.at - cluster.endIn) <= 0.5 ? after.range : null;
  const cap = Math.max(0, kitchenRuleNumber("anchor_wiggle_cap_in"));
  const slack = Math.max(0, after.at - cluster.endIn);
  const minIn = flushRange ? Math.max(widths[widths.length - 1] ?? 9, length0 - cap) : length0;
  const maxIn = flushRange
    ? length0 + cap
    : length0 + Math.min(slack, RUN_EXTEND_MAX_IN);
  const pack = bestRunPack({ minIn, maxIn, preferIn: length0, widths });
  if (!pack || pack.widths.length === 0) return null;
  const rows: DesignCabinet[] = [];
  for (const width of pack.widths) {
    const row = rowForWidth(input.catalog, cluster.layer, width, preferHeight);
    if (!row) return null;
    rows.push(row);
  }
  const occupied = Math.round(pack.widths.reduce((sum, width) => sum + width, 0) * 1000) / 1000;
  const opening = Math.round((occupied + Math.max(0, pack.remainderIn)) * 1000) / 1000;
  const shift = Math.round((opening - length0) * 1000) / 1000;
  if (Math.abs(shift) > 0.001 && !flushRange && shift < -0.001) return null;
  if (flushRange && Math.abs(shift) > cap + 0.05) return null;
  const oversized = pack.remainderIn > FILLER_STRIP_MAX_IN + 0.001;
  const rangeStart = flushRange ? wallRunOffset(flushRange, cluster.wallId, room) : 0;
  return {
    kind: "repack",
    rows,
    widths: pack.widths,
    startIn: cluster.startIn,
    rangeUid: flushRange ? flushRange.uid : null,
    rangeAlongIn: flushRange ? Math.round((rangeStart + shift) * 1000) / 1000 : null,
    fillerIn: oversized || pack.remainderIn <= 0.05 ? null : pack.remainderIn,
    warning: oversized ? fillerCapWarning(cluster.wallId, pack.remainderIn) : null,
    fillerAtStart: !flushRange && stretchEndsAtFortyFiveSeat(cluster, room),
  };
}

function fillerCapWarning(wallId: string, leftoverIn: number): DesignerReviewFinding {
  const label = formatFillerInches(leftoverIn);
  return {
    ruleId: "filler-last-resort",
    code: "filler-over-3-in",
    severity: "warning",
    title: `${label} left open on ${wallId}`,
    detail: `No stock-width combination, run shift, or range move gets this leftover to ${FILLER_STRIP_MAX_IN} inches or less. The closest arrangement leaves ${label} open, so no filler strip was placed.`,
    cabinetUid: null,
    cabinetCode: null,
  };
}

/** Lay the stretch's cabinets contiguously from `fromIn`, one of them at a new width. */
function layCluster(input: {
  cluster: FillerCluster;
  room: RoomData;
  growUid?: string;
  growWidthIn?: number;
}): { starts: Array<{ uid: string; startIn: number }>; endIn: number } {
  const ordered = [...input.cluster.cabinets]
    .sort((left, right) => wallRunOffset(left, input.cluster.wallId, input.room) - wallRunOffset(right, input.cluster.wallId, input.room));
  const starts: Array<{ uid: string; startIn: number }> = [];
  let along = input.cluster.startIn;
  for (const cabinet of ordered) {
    starts.push({ uid: cabinet.uid, startIn: Math.round(along * 1000) / 1000 });
    along += cabinet.uid === input.growUid
      ? (input.growWidthIn ?? Number(cabinet.width) ?? 0)
      : Number(cabinet.width) || 0;
  }
  return { starts, endIn: Math.round(along * 1000) / 1000 };
}

/**
 * What to do with one board-bearing stretch:
 *
 *   1. A gap of 1 inch or less keeps its filler.
 *   2. Otherwise search real stock widths across the run, including a short
 *      extension or a range slide, so the stretch sums exactly and the filler
 *      goes away.
 *   3. A single cabinet that becomes the wider SKU of its own family does the
 *      same when that match is exact.
 *   4. Only then, one filler board, and only when no combination fits.
 */
export function planFillerCluster(input: {
  cluster: FillerCluster;
  catalog: readonly DesignCabinet[];
  maxFillerIn: number;
  room: RoomData;
  placed?: readonly PlacedCabinet[];
  openings?: readonly WallOpening[];
  wallHeightIn?: number | null;
}): ClusterPlan {
  const { cluster, room } = input;
  if (cluster.fillers.length > 0 && cluster.fillers.every((item) => (Number(item.width) || 0) <= FILLER_LAST_RESORT_MAX_IN + 0.001)) {
    return { kind: "leave", reason: "a gap of 1 inch or less keeps its filler" };
  }
  const seatAtEnd = stretchEndsAtFortyFiveSeat(cluster, room);
  if (seatAtEnd && cluster.fillers.length === 1 && cluster.boardTotalIn <= FILLER_STRIP_MAX_IN + COLLISION_EPSILON_IN
    && Math.abs(wallRunOffset(cluster.fillers[0]!, cluster.wallId, room) - cluster.startIn) <= 0.02) {
    return { kind: "leave", reason: "one board of 3 inches or less already sits at the run start, away from the 45° corner" };
  }
  const repacked = repackCluster({
    cluster,
    catalog: input.catalog,
    room,
    placed: input.placed ?? [],
    openings: input.openings ?? [],
    preferHeightIn: input.wallHeightIn,
  });
  if (repacked) return repacked;
  if (cluster.boardTotalIn > FILLER_STRIP_MAX_IN + COLLISION_EPSILON_IN) {
    return {
      kind: "clear",
      warning: fillerCapWarning(cluster.wallId, cluster.boardTotalIn),
    };
  }
  if (cluster.boardTotalIn > input.maxFillerIn + COLLISION_EPSILON_IN) {
    return { kind: "leave", reason: `a ${formatFillerInches(cluster.boardTotalIn)} opening is wider than a ${input.maxFillerIn}″ filler and no stock-width combination closes it` };
  }
  const ordered = [...cluster.cabinets]
    .sort((left, right) => wallRunOffset(left, cluster.wallId, room) - wallRunOffset(right, cluster.wallId, room));
  // The last cabinet of the run absorbs the boards beside it first: that keeps
  // the run's start where it is, which is where the corner and the countertop
  // expect it.
  for (const cabinet of [...ordered].reverse()) {
    const wider = widerSkuClosing({
      cabinet, extraIn: cluster.boardTotalIn, layer: cluster.layer, catalog: input.catalog,
      preferHeightIn: cluster.layer === "wall" ? input.wallHeightIn : null,
    });
    if (!wider) continue;
    const laid = layCluster({ cluster, room, growUid: cabinet.uid, growWidthIn: wider.widthIn });
    if (Math.abs(laid.endIn - cluster.endIn) > 0.02) continue;
    return { kind: "widen", cabinet, replacement: wider.replacement, widthIn: wider.widthIn, starts: laid.starts };
  }
  const lastBoardEnd = Math.max(...cluster.fillers.map((item) => wallRunOffset(item, cluster.wallId, room) + Number(item.width || 0)));
  if (cluster.fillers.length < 2 && cluster.boardTotalIn <= FILLER_STRIP_MAX_IN + COLLISION_EPSILON_IN && Math.abs(lastBoardEnd - cluster.endIn) <= 0.02) {
    return { kind: "leave", reason: "one board of 3 inches or less already closes the run end" };
  }
  const laid = layCluster({ cluster, room });
  // The cabinets that may be re-laid, plus the one board, must still fill the
  // stretch exactly. A mandatory piece in the same run (an over-range bridge, a
  // refrigerator assembly member) is not re-laid, so the run would no longer be
  // covered — leave it alone.
  const expectedEnd = Math.round((cluster.endIn - cluster.boardTotalIn) * 1000) / 1000;
  if (Math.abs(laid.endIn - expectedEnd) > 0.02) {
    return { kind: "leave", reason: "the run holds a mandatory cabinet that must keep its exact seat" };
  }
  if (cluster.boardTotalIn > FILLER_STRIP_MAX_IN + COLLISION_EPSILON_IN) {
    return { kind: "clear", warning: fillerCapWarning(cluster.wallId, cluster.boardTotalIn) };
  }
  if (seatAtEnd) {
    // Board first, then the cabinets, so the last cabinet ends on the 45° seat.
    return {
      kind: "consolidate",
      boardWidthIn: cluster.boardTotalIn,
      starts: laid.starts.map((entry) => ({ uid: entry.uid, startIn: Math.round((entry.startIn + cluster.boardTotalIn) * 1000) / 1000 })),
      boardStartIn: cluster.startIn,
    };
  }
  return {
    kind: "consolidate",
    boardWidthIn: cluster.boardTotalIn,
    starts: laid.starts,
    boardStartIn: expectedEnd,
  };
}

function boardFor(input: {
  cluster: FillerCluster;
  width: number;
  startIn: number;
  owner: PlacedCabinet | null;
  fillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId: number | null;
  room: RoomData;
}): PlacedCabinet | null {
  const { cluster, width, startIn, owner } = input;
  const def = catalogFillerForGap(input.fillers, width, cluster.layer === "wall" ? "wall" : "base");
  if (!def) return null;
  const depth = owner && Number(owner.depth) > 0 ? Number(owner.depth) : cluster.layer === "wall" ? 12 : 24;
  const spot = wallPlacementAt(startIn, width, depth, cluster.wallId as never, input.room);
  if (!spot) return null;
  const uid = input.makeUid();
  const height = owner && Number(owner.height) > 0
    ? Number(owner.height)
    : cluster.layer === "wall" ? standardHeight("wall") : standardHeight("base");
  const draft: PlacedCabinet = {
    uid,
    cabinetId: def.id,
    masterCode: def.masterCode,
    description: `${fittedCatalogFillerDescription(def, width)} — install on right`,
    category: def.category ?? "Filler",
    subCategory: def.subCategory ?? "Filler",
    placement: cluster.layer,
    ...spot,
    width,
    nominalWidth: dim(def.width, width),
    depth,
    height,
    numberOfDoors: 0,
    numberOfDrawers: 0,
    catalogImageUrl: def.catalogImageUrl ?? null,
    styleId: owner?.styleId ?? input.styleId,
    fillerPieceGroupId: `filler-group-${uid}`,
    fillerBillingRole: "primary",
    fillerTotalWidth: width,
    fillerPlacementMode: "right",
    ...(owner ? { fillerForCabinetUid: owner.uid } : {}),
    ...(cluster.layer === "wall" ? { mountBottom: owner?.mountBottom ?? 54 } : {}),
  };
  return owner ? matchInstalledFillerToCabinet(draft, owner, input.room) : draft;
}

/**
 * One board per run end. For every stretch whose boards can be improved: absorb
 * them into a wider stock SKU, or consolidate them into one board of their
 * combined width. Idempotent — a run that already carries one board at its end
 * is untouched.
 */
export function consolidateAutoDesignFillers(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  wallIds: readonly string[];
  catalog: readonly DesignCabinet[];
  fillers: readonly CatalogFillerCandidate[];
  maxFillerIn: number;
  makeUid: () => string;
  styleId: number | null;
  wallHeightIn?: number | null;
}): {
  placed: PlacedCabinet[];
  changes: Array<{ wallId: string; layer: FillerLayer; kind: "widen" | "repack" | "consolidate"; detail: string }>;
  notes: string[];
  warnings: DesignerReviewFinding[];
} {
  let working = [...input.placed];
  const changes: Array<{ wallId: string; layer: FillerLayer; kind: "widen" | "repack" | "consolidate"; detail: string }> = [];
  const notes: string[] = [];
  const warnings: DesignerReviewFinding[] = [];
  for (const layer of ["base", "wall"] as const) {
    for (const wallId of input.wallIds) {
      if (!wallRunFrame(wallId, input.room)) continue;
      const skipped = new Set<string>();
      for (let guard = 0; guard < 8; guard += 1) {
        const cluster = findFillerClusters({ placed: working, room: input.room, openings: input.openings, wallId, layer })
          .filter((candidate) => !candidate.fillers.every((item) => skipped.has(item.uid)))
          .at(0);
        if (!cluster) break;
        const plan = planFillerCluster({
          cluster, catalog: input.catalog, maxFillerIn: input.maxFillerIn, room: input.room,
          placed: working, openings: input.openings, wallHeightIn: input.wallHeightIn,
        });
        if (plan.kind === "leave") {
          for (const filler of cluster.fillers) skipped.add(filler.uid);
          if (cluster.fillers.length > 1) notes.push(`${wallId}: ${plan.reason}.`);
          continue;
        }
        if (plan.kind === "clear") {
          const remove = new Set(cluster.fillers.map((item) => item.uid));
          working = working.filter((item) => !remove.has(item.uid));
          warnings.push(plan.warning);
          notes.push(plan.warning.detail);
          continue;
        }
        if (plan.kind === "repack") {
          const remove = new Set([...cluster.cabinets, ...cluster.fillers].map((item) => item.uid));
          if (plan.rangeUid) remove.add(plan.rangeUid);
          let trial = working.filter((item) => !remove.has(item.uid));
          const boardFirst = plan.fillerAtStart === true && plan.fillerIn != null && plan.fillerIn > 0.05;
          let cursor = boardFirst ? plan.startIn + plan.fillerIn! : plan.startIn;
          let failed = false;
          const template = cluster.cabinets[0]!;
          for (let index = 0; index < plan.rows.length; index += 1) {
            const row = plan.rows[index]!;
            const width = plan.widths[index] ?? soldWidth(row);
            const depth = Math.max(0, Number(template.depth) || (cluster.layer === "wall" ? 12 : 24));
            const spot = wallPlacementAt(cursor, width, depth, wallId as never, input.room);
            if (!spot) { failed = true; break; }
            const piece: PlacedCabinet = {
              ...template,
              uid: input.makeUid(),
              cabinetId: row.id,
              masterCode: row.masterCode,
              description: row.description,
              category: row.category,
              subCategory: row.subCategory,
              placement: cluster.layer,
              width,
              depth,
              height: dim(row.height, Number(template.height) || standardHeight(cluster.layer === "wall" ? "wall" : "base")),
              numberOfDoors: Math.abs(width - 24) <= 0.05 && (row.numberOfDoors ?? 0) === 1 ? 2 : (row.numberOfDoors ?? template.numberOfDoors),
              numberOfDrawers: row.numberOfDrawers ?? 0,
              catalogImageUrl: row.catalogImageUrl ?? template.catalogImageUrl,
              styleId: template.styleId ?? input.styleId,
              ...spot,
            };
            const accepted = appendCollisionFreePlacements(trial, [piece], input.room);
            if (accepted.rejected.length > 0) { failed = true; break; }
            trial = accepted.placed;
            cursor += width;
          }
          if (!failed && plan.rangeUid && plan.rangeAlongIn != null) {
            const range = working.find((item) => item.uid === plan.rangeUid);
            if (!range) failed = true;
            else {
              const depth = Math.max(0, Number(range.depth) || 0);
              const spot = wallPlacementAt(plan.rangeAlongIn, Number(range.width) || 0, depth, wallId as never, input.room);
              if (!spot) failed = true;
              else {
                const moved: PlacedCabinet = { ...range, ...spot };
                const accepted = appendCollisionFreePlacements(trial, [moved], input.room);
                if (accepted.rejected.length > 0) failed = true;
                else trial = accepted.placed;
              }
            }
          }
          if (!failed && plan.fillerIn != null && plan.fillerIn > 0.05) {
            const owner = trial.filter((item) => item.placement === cluster.layer).at(-1) ?? template;
            const board = boardFor({
              cluster, width: plan.fillerIn, startIn: boardFirst ? plan.startIn : cursor, owner,
              fillers: input.fillers, makeUid: input.makeUid, styleId: input.styleId, room: input.room,
            });
            if (!board) {
              warnings.push(fillerCapWarning(wallId, plan.fillerIn));
              notes.push(`${wallId}: a ${formatFillerInches(plan.fillerIn)} last-resort filler is not sold in this line, so the gap was left open.`);
            } else {
              const accepted = appendCollisionFreePlacements(trial, [board], input.room);
              if (accepted.rejected.length > 0) failed = true;
              else trial = accepted.placed;
            }
          }
          if (failed) {
            for (const filler of cluster.fillers) skipped.add(filler.uid);
            notes.push(`${wallId}: stock widths would close the filler, but the resized run did not fit.`);
            continue;
          }
          working = trial;
          if (plan.warning) {
            warnings.push(plan.warning);
            notes.push(plan.warning.detail);
          }
          const detail = plan.fillerIn
            ? `${cluster.cabinets.map((item) => item.masterCode).join(" + ")} became ${plan.rows.map((row) => row.masterCode).join(" + ")} with a ${formatFillerInches(plan.fillerIn)} filler.`
            : `${cluster.cabinets.map((item) => item.masterCode).join(" + ")} became ${plan.rows.map((row) => row.masterCode).join(" + ")} and the run closed with no filler.`;
          changes.push({ wallId, layer, kind: "repack", detail });
          notes.push(detail);
          continue;
        }
        const fillerUids = new Set(cluster.fillers.map((item) => item.uid));
        const starts = new Map(plan.starts.map((entry) => [entry.uid, entry.startIn]));
        let trial = working.filter((item) => !fillerUids.has(item.uid) && !starts.has(item.uid));
        let failed = false;
        const ordered = [...cluster.cabinets].sort((left, right) => (starts.get(left.uid) ?? 0) - (starts.get(right.uid) ?? 0));
        for (const cabinet of ordered) {
          const start = starts.get(cabinet.uid);
          if (start == null) continue;
          const isGrown = plan.kind === "widen" && cabinet.uid === plan.cabinet.uid;
          const width = isGrown ? plan.widthIn : Number(cabinet.width) || 0;
          const depth = Math.max(0, Number(cabinet.depth) || 0);
          const spot = wallPlacementAt(start, width, depth, wallId as never, input.room);
          if (!spot) { failed = true; break; }
          const next: PlacedCabinet = isGrown && plan.kind === "widen"
            ? {
              ...cabinet,
              uid: input.makeUid(),
              cabinetId: plan.replacement.id,
              masterCode: plan.replacement.masterCode,
              description: plan.replacement.description,
              category: plan.replacement.category,
              subCategory: plan.replacement.subCategory,
              width: plan.widthIn,
              depth,
              ...spot,
            }
            : { ...cabinet, ...spot };
          const accepted = appendCollisionFreePlacements(trial, [next], input.room);
          if (accepted.rejected.length > 0) { failed = true; break; }
          trial = accepted.placed;
        }
        if (failed) {
          for (const filler of cluster.fillers) skipped.add(filler.uid);
          notes.push(`${wallId}: the run could not be re-laid to consolidate its fillers.`);
          continue;
        }
        if (plan.kind === "widen") {
          working = trial;
          const detail = `${plan.cabinet.masterCode} became ${plan.replacement.masterCode} and the run closed with no filler.`;
          changes.push({ wallId, layer, kind: "widen", detail });
          notes.push(detail);
          continue;
        }
        const owner = ordered
          .map((cabinet) => trial.find((item) => item.uid === cabinet.uid) ?? cabinet)
          .sort((left, right) => wallRunOffset(right, wallId, input.room) - wallRunOffset(left, wallId, input.room))[0] ?? null;
        const board = boardFor({
          cluster, width: plan.boardWidthIn, startIn: plan.boardStartIn, owner,
          fillers: input.fillers, makeUid: input.makeUid, styleId: input.styleId, room: input.room,
        });
        if (!board) {
          for (const filler of cluster.fillers) skipped.add(filler.uid);
          notes.push(`${wallId}: no source-priced filler is sold for the ${formatFillerInches(plan.boardWidthIn)} opening.`);
          continue;
        }
        const accepted = appendCollisionFreePlacements(trial, [board], input.room);
        if (accepted.rejected.length > 0) {
          for (const filler of cluster.fillers) skipped.add(filler.uid);
          notes.push(`${wallId}: the consolidated filler could not be seated.`);
          continue;
        }
        working = accepted.placed;
        const detail = cluster.fillers.length > 1
          ? `${cluster.fillers.length} fillers on ${wallId} became one ${formatFillerInches(plan.boardWidthIn)} board at the run end.`
          : `A ${formatFillerInches(plan.boardWidthIn)} filler on ${wallId} moved to the run end.`;
        changes.push({ wallId, layer, kind: "consolidate", detail });
        notes.push(detail);
      }
    }
  }
  // Hard cap, after every cabinet attempt. An ordinary strip wider than 3 inches
  // is removed and named. Blind-corner, angled, and inside-corner fillers stay.
  const oversized = working.filter((item) => isFillerItem(item)
    && !isProtectedCornerFiller(item, working, input.room)
    && (Number(item.width) || 0) > FILLER_STRIP_MAX_IN + 0.05);
  if (oversized.length) {
    const drop = new Set(oversized.map((item) => item.uid));
    working = working.filter((item) => !drop.has(item.uid));
    for (const item of oversized) {
      const wallId = cabinetWall(item, input.room) || "the run";
      const warning = fillerCapWarning(wallId, Number(item.width) || 0);
      warnings.push(warning);
      notes.push(warning.detail);
    }
  }
  return { placed: working, changes, notes, warnings };
}
