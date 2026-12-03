import {
  COLLISION_EPSILON_IN,
  STD,
  cabinetFrontIn,
  bridgeHeightForWallHeight,
  cabinetWall,
  elevationBox,
  isFillerItem,
  isFullHeightCabinet,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  isSinkBaseCabinet,
  placedFootprint,
  seatCabinetFrontIn,
  wallLength,
  wallPlacementAtUnbounded,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
  type WallSide,
} from "./design";
import { kitchenAdjacencyRuleById } from "./kitchenAdjacencyRules";
import { overRangeBridgeHeightFor, bridgeFamilyGeometry } from "./overRangeCompanion";
import { kitchenRuleNumber } from "./kitchenRuleParameters";
import { fridgeLandingAdvice } from "./fridgeLandingFitAdvice";import {
  bakesALot,
  cooksALot,
  describeBakingZone,
  firstCatalogMatch,
  isTrashBaseCatalog,
  kitchenUsageSuggestions,
  normalizeKitchenUsage,
  type KitchenUsageProfile,
} from "./kitchenUsage";

/** Finished top of a 42 inch wall run whose bottom sits at 54 inches. */
export const WALL_RUN_TOP_IN = 96;
export const STANDARD_WALL_BOTTOM_IN = STD.WALL_MOUNT_BOTTOM;
export const COUNTER_HEIGHT_IN = STD.COUNTERTOP_HEIGHT;

/**
 * Open question from the owner: "24-inch cabinets at 66".
 * A 24 inch box at 66 inches tops out at 90, which misses the 96 inch run.
 * This constant is named and unused. Bridges follow the 96 inch top instead.
 */
export const OPEN_QUESTION_TWENTY_FOUR_INCH_CABINET_BOTTOM_IN = 66;

export const RANGE_FRIDGE_MIN_CABINET_IN = 15;
export const HEAVY_COOK_LANDING_IN = 15;
/**
 * "Small cabinet" beside a heavy-cooking range: a base under 15 inches
 * (9 and 12 inch spice, tray, and filler bases) or any filler/panel/tall
 * unit touching the range. Drawer and door bases 15 inches and wider count.
 */
export const SMALL_RANGE_NEIGHBOR_BELOW_IN = 15;
export const SINK_DISHWASHER_MAX_GAP_IN = 36;
export const DISHWASHER_CORNER_CLEAR_IN = 21;
export const APPLIANCE_SHIFT_CAP_IN = 3;

export type RangeBridgeSpec = {
  code: string;
  widthIn: number;
  heightIn: number;
  bottomIn: number;
  topIn: number;
  depthIn: 12;
};

/**
 * Width snapped to the stock bridge the catalog lists for that range.
 *
 * The bridge spans the range, so it follows the RANGE's own width, not a 30/33/36
 * bucket: a 36" range takes a W36 bridge and a 42" range takes a 42" one. A line
 * that does not sell that width is handled by `overRangeBridgeFor`, which steps to
 * the nearest stock width it does sell.
 */
export function rangeBridgeWidth(rangeWidthIn: number): number {
  const rounded = Math.round(rangeWidthIn * 8) / 8;
  return rounded > 0 ? rounded : 30;
}

/**
 * The bridge the owner rule describes, sized for the upper run beside it.
 *
 * Something hanging under the bridge (microwave or hood) starts at the fixed 72"
 * datum; nothing under it starts at 66". The HEIGHT is whatever puts the bridge
 * top on the same line as the uppers beside it, so 30" uppers take a 12" bridge
 * topping at 84" and 42" uppers take a 24" bridge topping at 96".
 *
 * The old version always used the stored 24" bridge height and the 96" run top,
 * whatever the uppers did. On a 30" kitchen that hung a 24" box 12" above its
 * neighbours — the reported "the wall cabinet over the range should be 12 inches"
 * bug. Given the line's own wall rows, the height is snapped to a bridge box the
 * line really sells, so `code` is always a purchasable SKU.
 */
export function rangeBridgeSpec(input: {
  rangeWidthIn: number;
  hangsBelow: boolean;
  /** Height of the wall cabinets beside the range, so the bridge tops out level. */
  wallCabinetHeightIn?: number;
  /** The line's own wall rows, so a 30¼" line is not measured as a 30" line. */
  wallCatalog?: readonly BridgeCandidateRow[];
}): RangeBridgeSpec {
  const widthIn = rangeBridgeWidth(input.rangeWidthIn);
  const upperHeightIn = input.wallCabinetHeightIn ?? kitchenRuleNumber("bridge_upper_height_in");
  const bottomIn = input.hangsBelow
    ? kitchenRuleNumber("bridge_hung_bottom_in")
    : kitchenRuleNumber("bridge_open_bottom_in");
  const catalog = input.wallCatalog ?? [];
  // The height that lands this bridge's top on the upper run's top line.
  const targetHeight = overRangeBridgeHeightFor(upperHeightIn, catalog, bottomIn);
  const nearestWidth = nearestStockBridgeWidth(widthIn, catalog);
  const sold = catalog
    .map((row) => ({ row, usable: bridgeFamilyGeometry(row) }))
    .filter((entry): entry is { row: BridgeCandidateRow; usable: { width: number; height: number } } => entry.usable != null)
    .filter((entry) => Math.abs(entry.usable.width - nearestWidth) <= 0.01);
  const pick = sold.length > 0
    ? sold.sort((left, right) => (
      Math.abs(left.usable.height - targetHeight) - Math.abs(right.usable.height - targetHeight)
      || `${left.row.masterCode ?? ""}`.localeCompare(`${right.row.masterCode ?? ""}`)
    ))[0]!
    : null;
  const heightIn = pick ? pick.usable.height : targetHeight;
  return {
    code: pick?.row.masterCode ?? `W${nearestWidth}${heightIn}`,
    widthIn: pick ? pick.usable.width : nearestWidth,
    heightIn,
    bottomIn,
    topIn: bottomIn + heightIn,
    depthIn: 12,
  };
}

/** A catalog row the bridge spec can read: a wall box with a width and a height. */
type BridgeCandidateRow = {
  masterCode?: string | null;
  description?: string | null;
  subCategory?: string | null;
  category?: string | null;
  placement?: string | null;
  width?: string | number | null;
  height?: string | number | null;
};

/** The nearest bridge width the line sells, for a range no bridge spans exactly. */
function nearestStockBridgeWidth(rangeWidthIn: number, catalog: readonly BridgeCandidateRow[]): number {
  const widths = catalog
    .map((row) => bridgeFamilyGeometry(row))
    .filter((geometry): geometry is { width: number; height: number } => geometry != null)
    .map((geometry) => geometry.width);
  if (widths.length === 0) return rangeWidthIn;
  return widths.sort((a, b) => Math.abs(a - rangeWidthIn) - Math.abs(b - rangeWidthIn) || a - b)[0]!;
}

export type AdjacencyFinding = {
  id: string;
  ruleId: string;
  severity: "suggestion" | "attention";
  title: string;
  description: string;
};

export type AdjacencySkip = { ruleId: string; note: string };

export type AdjacencyReport = {
  findings: AdjacencyFinding[];
  skipped: AdjacencySkip[];
};

type CatalogLike = {
  id?: number;
  masterCode?: string | null;
  description?: string | null;
  subCategory?: string | null;
  category?: string | null;
  width?: string | number | null;
  placement?: string | null;
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
};

type Span = { item: PlacedCabinet; wall: string; start: number; end: number };

function ruleNote(id: string, fallback: string): string {
  return kitchenAdjacencyRuleById(id)?.note ?? fallback;
}

function spanOf(item: PlacedCabinet, room: RoomData): Span | null {
  if (item.islandFace) return null;
  const wall = cabinetWall(item, room);
  if (!wall) return null;
  const start = wallRunOffset(item, wall, room);
  if (!Number.isFinite(start)) return null;
  return { item, wall, start, end: start + wallRunSpan(item, wall, room) };
}

function onWall(placed: readonly PlacedCabinet[], room: RoomData, wall: string): Span[] {
  return placed
    .map((item) => spanOf(item, room))
    .filter((span): span is Span => span != null && span.wall === wall)
    .sort((left, right) => left.start - right.start);
}

function isLandingBase(item: PlacedCabinet): boolean {
  if (item.placement !== "base") return false;
  if (isFillerItem(item) || isPanelItem(item)) return false;
  if (isFullHeightCabinet(item)) return false;
  return true;
}

function isQualifyingBetween(item: PlacedCabinet): boolean {
  return isLandingBase(item) && item.width >= kitchenRuleNumber("range_fridge_min_cabinet_in") - 0.05;
}

function isSmallAgainstRange(item: PlacedCabinet): boolean {
  if (isFillerItem(item) || isPanelItem(item)) return true;
  if (item.placement === "tall" || isFullHeightCabinet(item) || isRefrigerator(item)) return true;
  if (item.placement === "appliance") return true;
  return item.placement === "base" && item.width < kitchenRuleNumber("small_cabinet_below_in") - 0.05;
}

function touches(leftEnd: number, rightStart: number): boolean {
  return Math.abs(leftEnd - rightStart) <= 0.75;
}

function neighbor(spans: readonly Span[], edge: number, side: "before" | "after"): Span | null {
  if (side === "before") {
    const candidates = spans.filter((span) => touches(span.end, edge));
    return candidates.sort((left, right) => right.end - left.end)[0] ?? null;
  }
  const candidates = spans.filter((span) => touches(edge, span.start));
  return candidates.sort((left, right) => left.start - right.start)[0] ?? null;
}

function finding(ruleId: string, severity: AdjacencyFinding["severity"], title: string, description: string, suffix = ""): AdjacencyFinding {
  return { id: `adjacency:${ruleId}${suffix}`, ruleId, severity, title, description };
}

function skip(ruleId: string, note: string): AdjacencySkip {
  return { ruleId, note };
}

export function reviewRangeFridgeSeparation(placed: readonly PlacedCabinet[], room: RoomData): AdjacencyFinding[] {
  const spans = placed.map((item) => spanOf(item, room)).filter((span): span is Span => span != null);
  const walls = Array.from(new Set(spans.map((span) => span.wall)));
  const findings: AdjacencyFinding[] = [];
  for (const wall of walls) {
    const here = spans.filter((span) => span.wall === wall);
    const ranges = here.filter((span) => span.item.placement === "appliance" && isRangeOrOven(span.item.masterCode, span.item.description));
    const fridges = here.filter((span) => isRefrigerator(span.item));
    for (const range of ranges) {
      for (const fridge of fridges) {
        const left = range.start <= fridge.start ? range : fridge;
        const right = left === range ? fridge : range;
        const between = here.filter((span) => span.item.uid !== left.item.uid && span.item.uid !== right.item.uid
          && span.end > left.end - 0.5 && span.start < right.start + 0.5);
        if (between.some((span) => isQualifyingBetween(span.item))) continue;
        const gap = right.start - left.end;
        findings.push(finding(
          "range-fridge-gap",
          "attention",
          `Range and refrigerator need a ${kitchenRuleNumber("range_fridge_min_cabinet_in")} inch cabinet between them`,
          `On the ${wall} wall the range and refrigerator have ${Math.round(gap * 8) / 8}" between them and no base cabinet ${kitchenRuleNumber("range_fridge_min_cabinet_in")}" or wider. Fillers and panels do not count.`,
          `:${range.item.uid}:${fridge.item.uid}`,
        ));
      }
    }
  }
  return findings;
}

export type RangeFridgeMove = { uid: string; deltaAlongIn: number };

/**
 * Opens at least 15 inches between a same-run range and refrigerator.
 * Each appliance may move at most 3 inches from its original along-wall start.
 * The smallest combined shift is used. A gap that still cannot reach 15 inches is flagged.
 */
export function separateRangeAndRefrigerator(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  origins?: readonly { uid: string; originalStart: number }[];
  /**
   * Refrigerators that are fixed anchors already on the plan. They are never
   * shifted; the range takes the whole jog instead, and a gap that still cannot
   * reach 15 inches is flagged rather than moving the refrigerator.
   */
  fixedRefrigeratorUids?: readonly string[];
  /**
   * Anchors the designer said cannot move (the Setup Step 2 answers). A locked
   * range or refrigerator takes no part of the jog; the other one moves instead,
   * and a gap that still cannot open is flagged rather than moving a locked
   * appliance. Tom, Nov 14 2026: "let the designer know follow the rules that was
   * selected - that's why the check mark".
   */
  fixedUids?: readonly string[];
  /**
   * Auto Design range-first landing (Tom, Dec 1 2026, t1156u; Rich via Tom, Nov 26 2026):
   * the range never sits tight against the refrigerator. When set, the free space is
   * measured from the refrigerator's outer panel/board (not its bare body), and the
   * RANGE slides away from the refrigerator, up to `maxShiftIn` from where it was
   * measured, until a real landing base (`range_fridge_min_cabinet_in`, 15 in) fits.
   * The slide stops short of any other floor piece, the wall end, and `keepClearSpans`.
   * The refrigerator never moves on this path. Without it, the old 3 in jog applies.
   */
  rangeFirst?: {
    maxShiftIn: number;
    keepClearSpans?: ReadonlyArray<{ wallId: string; start: number; end: number }>;
  };
}): { placed: PlacedCabinet[]; moves: RangeFridgeMove[]; flags: string[] } {
  let placed = [...input.placed];
  const moves: RangeFridgeMove[] = [];
  const flags: string[] = [];
  const originOf = (uid: string, current: number) => input.origins?.find((origin) => origin.uid === uid)?.originalStart ?? current;
  const remaining = (uid: string, current: number) => Math.max(0, kitchenRuleNumber("jog_max_in") - Math.abs(current - originOf(uid, current)));
  const spans = () => placed.map((item) => spanOf(item, input.room)).filter((span): span is Span => span != null);
  const shiftItem = (uid: string, delta: number) => {
    if (Math.abs(delta) <= 0.05) return;
    // A refrigerator is a bay, not a lone box: its end panels and the cabinet
    // above must slid with it. Moving only the appliance left the panels and the
    // bridge behind, so the refrigerator poked through its own end panel and out
    // of the row (Tom, Nov 6 2026). Every member keeps its own front offset, so a
    // pulled-forward bridge stays flush with the panel.
    const groupUids = new Set<string>([uid]);
    for (const item of placed) {
      if (item.refrigeratorAssemblyId === uid) groupUids.add(item.uid);
    }
    const facing = new Map<string, number>();
    for (const item of placed) {
      if (!groupUids.has(item.uid)) continue;
      const wall = cabinetWall(item, input.room);
      if (wall) facing.set(item.uid, cabinetFrontIn(item, wall, input.room));
    }
    placed = placed.map((item) => {
      if (!groupUids.has(item.uid)) return item;
      const wall = cabinetWall(item, input.room) as WallSide;
      const start = wallRunOffset(item, wall, input.room) + delta;
      const spot = wallPlacementAtUnbounded(start, wallRunSpan(item, wall, input.room), Math.max(0, item.depth), wall, input.room, item.peninsulaSide);
      const seated = { ...item, ...spot, wallId: spot.wallId ?? item.wallId, wallOffset: spot.wallOffset ?? start };
      const faceIn = facing.get(item.uid);
      return faceIn != null && Math.abs(faceIn - Math.max(0, Number(item.depth) || 0)) > COLLISION_EPSILON_IN
        ? seatCabinetFrontIn(seated, wall, faceIn, input.room)
        : seated;
    });
    const existing = moves.find((move) => move.uid === uid);
    if (existing) existing.deltaAlongIn += delta;
    else moves.push({ uid, deltaAlongIn: delta });
  };
  const isFloorPiece = (item: PlacedCabinet) => {
    if (item.placement === "wall") return false;
    if (item.placement === "appliance" && elevationBox(item, input.room).bottom > 40) return false;
    return true;
  };
  const openRangeLandingRangeFirst = (
    range: Span,
    fridge: Span,
    fresh: readonly Span[],
    options: NonNullable<typeof input.rangeFirst>,
  ): string | null => {
    const need = kitchenRuleNumber("range_fridge_min_cabinet_in");
    const dir = range.start >= fridge.start ? 1 : -1;
    // The refrigerator side faces the range at its outermost floor-level assembly
    // piece (end panel, which may still stand 1/2 in off the body for the bridge boards).
    const assembly = fresh.filter((span) => span.item.uid === fridge.item.uid || span.item.refrigeratorAssemblyId === fridge.item.uid);
    const floorAssembly = assembly.filter((span) => isFloorPiece(span.item));
    const fridgeEdge = dir > 0 ? Math.max(...floorAssembly.map((span) => span.end)) : Math.min(...floorAssembly.map((span) => span.start));
    const freeOf = (start: number, end: number) => (dir > 0 ? start - fridgeEdge : fridgeEdge - end);
    const free = freeOf(range.start, range.end);
    if (free >= need - 0.05) return null;
    const label = String(range.wall);
    if ((input.fixedUids ?? []).includes(range.item.uid)) {
      return `The range on the ${label} wall is locked and sits ${Math.round(Math.max(0, free) * 8) / 8}" from the refrigerator; a ${need}" landing cabinet does not fit between them.`;
    }
    const origin = originOf(range.item.uid, range.start);
    const alreadyAway = (range.start - origin) * dir;
    const budget = Math.max(0, options.maxShiftIn - alreadyAway);
    const length = wallLength(range.wall as WallSide, input.room);
    const width = range.end - range.start;
    const others = fresh.filter((span) => span.item.uid !== range.item.uid && !assembly.includes(span) && isFloorPiece(span.item));
    const clear = (options.keepClearSpans ?? []).filter((span) => span.wallId === range.wall);
    const fits = (delta: number) => {
      const start = range.start + delta;
      const end = start + width;
      if (start < -COLLISION_EPSILON_IN || end > length + COLLISION_EPSILON_IN) return false;
      if (others.some((span) => start < span.end - COLLISION_EPSILON_IN && end > span.start + COLLISION_EPSILON_IN)) return false;
      return !clear.some((span) => start < span.end - COLLISION_EPSILON_IN && end > span.start + COLLISION_EPSILON_IN);
    };
    let move = Math.min(budget, need - free);
    while (move > 0.06 && !fits(move * dir)) move = Math.round((move - 0.125) * 1000) / 1000;
    if (move > 0.06) shiftItem(range.item.uid, move * dir);
    const after = spans().find((span) => span.item.uid === range.item.uid)!;
    const opened = freeOf(after.start, after.end);
    if (opened < need - 0.05) {
      return `The range on the ${label} wall has only ${Math.round(Math.max(0, opened) * 8) / 8}" of landing beside the refrigerator after sliding it ${Math.round(Math.max(0, move) * 8) / 8}" away; a ${need}" base cabinet does not fit. Nothing smaller was invented to fill it.`;
    }
    return null;
  };
  const current = spans();
  const walls = Array.from(new Set(current.map((span) => span.wall)));
  for (const wall of walls) {
    const here = spans().filter((span) => span.wall === wall);
    const ranges = here.filter((span) => span.item.placement === "appliance" && isRangeOrOven(span.item.masterCode, span.item.description));
    const fridges = here.filter((span) => isRefrigerator(span.item));
    for (const range of ranges) {
      for (const fridge of fridges) {
        const fresh = spans().filter((span) => span.wall === wall);
        const left = (fresh.find((span) => span.item.uid === range.item.uid)?.start ?? 0)
          <= (fresh.find((span) => span.item.uid === fridge.item.uid)?.start ?? 0)
          ? fresh.find((span) => span.item.uid === range.item.uid)!
          : fresh.find((span) => span.item.uid === fridge.item.uid)!;
        const right = left.item.uid === range.item.uid
          ? fresh.find((span) => span.item.uid === fridge.item.uid)!
          : fresh.find((span) => span.item.uid === range.item.uid)!;
        const between = fresh.filter((span) => span.end > left.end - 0.5 && span.start < right.start + 0.5
          && span.item.uid !== left.item.uid && span.item.uid !== right.item.uid);
        if (between.some((span) => isQualifyingBetween(span.item))) continue;
        if (input.rangeFirst) {
          const flag = openRangeLandingRangeFirst(fresh.find((span) => span.item.uid === range.item.uid)!, fresh.find((span) => span.item.uid === fridge.item.uid)!, fresh, input.rangeFirst);
          if (flag) flags.push(flag);
          continue;
        }
        const gap = right.start - left.end;
        if (gap >= kitchenRuleNumber("range_fridge_min_cabinet_in") - 0.05) continue;
        let shortfall = kitchenRuleNumber("range_fridge_min_cabinet_in") - gap;
        const fixedFridge = new Set(input.fixedRefrigeratorUids ?? []);
        const lockedAnchors = new Set(input.fixedUids ?? []);
        const movable = (span: Span) => !fixedFridge.has(span.item.uid) && !lockedAnchors.has(span.item.uid);
        // A fixed refrigerator is never shifted, so its whole budget is zero and
        // the range takes the rest of the jog on its own.
        const leftBudget = movable(left) ? remaining(left.item.uid, left.start) : 0;
        const rightBudget = movable(right) ? remaining(right.item.uid, right.start) : 0;
        const leftMove = Math.min(leftBudget, shortfall);
        shortfall -= leftMove;
        const rightMove = Math.min(rightBudget, shortfall);
        shortfall -= rightMove;
        const length = wallLength(left.wall as WallSide, input.room);
        if (left.start - leftMove >= -COLLISION_EPSILON_IN) shiftItem(left.item.uid, -leftMove);
        if (right.end + rightMove <= length + COLLISION_EPSILON_IN) shiftItem(right.item.uid, rightMove);
        const after = spans().filter((span) => span.wall === wall);
        const leftAfter = after.find((span) => span.item.uid === left.item.uid)!;
        const rightAfter = after.find((span) => span.item.uid === right.item.uid)!;
        const opened = Math.min(leftAfter.end, rightAfter.end) === leftAfter.end
          ? rightAfter.start - leftAfter.end
          : leftAfter.start - rightAfter.end;
        if (opened < kitchenRuleNumber("range_fridge_min_cabinet_in") - 0.05) {
          flags.push(`The range and refrigerator on the ${wall} wall still have ${Math.round(Math.abs(opened) * 8) / 8}" between them after the 3" shift. A 15" cabinet does not fit. Nothing smaller was invented to fill it.`);
        }
      }
    }
  }
  return { placed, moves, flags };
}

function landingWidth(spans: readonly Span[], edge: number, side: "before" | "after"): number {
  let cursor = edge;
  let width = 0;
  let guard = 0;
  while (guard < 8) {
    const next = neighbor(spans, cursor, side);
    if (!next || !isLandingBase(next.item)) break;
    width += next.end - next.start;
    cursor = side === "before" ? next.start : next.end;
    guard += 1;
  }
  return width;
}

/**
 * Landing width that keeps walking when the run turns a corner. The old
 * measurement stopped at the wall boundary, so a sink or range sitting next to
 * the corner of an L read 0" on that side even though the counter carried on
 * along the joined run. Only a real join continues the walk: an open end or a
 * doorway stays 0".
 */
function landingWidthAcrossRuns(
  placed: readonly PlacedCabinet[],
  room: RoomData,
  span: Span,
  side: "before" | "after",
): number {
  let wall = span.wall;
  let cursor = side === "before" ? span.start : span.end;
  let direction = side;
  let width = 0;
  const seenItems = new Set<string>([span.item.uid]);
  const seenWalls = new Set<string>();
  for (let guard = 0; guard < 12; guard += 1) {
    const spans = onWall(placed, room, wall);
    const next = neighbor(spans, cursor, direction);
    if (next && isLandingBase(next.item) && !seenItems.has(next.item.uid)) {
      seenItems.add(next.item.uid);
      width += next.end - next.start;
      cursor = direction === "before" ? next.start : next.end;
      continue;
    }
    const frame = wallRunFrame(wall, room);
    if (!frame || seenWalls.has(wall)) break;
    const atEnd = direction === "after" ? cursor >= frame.length - 1.5 : cursor <= 1.5;
    if (!atEnd) break;
    seenWalls.add(wall);
    const join = wallRunJoinAt(frame, direction === "after" ? "end" : "start", room);
    if (!join) break;
    const corner = direction === "after" ? frame.end : frame.start;
    const startsAtCorner = Math.hypot(join.frame.start.x - corner.x, join.frame.start.y - corner.y) <= 0.02;
    wall = join.frame.id;
    cursor = startsAtCorner ? 0 : join.frame.length;
    direction = startsAtCorner ? "after" : "before";
  }
  return width;
}

/**
 * A counter or island that is not part of the refrigerator's run but still
 * serves as its landing: within 48 inches and at least 15 inches wide.
 */
function islandLandingIn(
  fridge: Span,
  island: { x: number; y: number; width: number; depth: number } | null | undefined,
): number {
  if (!island) return 0;
  const foot = placedFootprint(fridge.item);
  const gapX = Math.max(island.x - (fridge.item.x + foot.w), fridge.item.x - (island.x + island.width), 0);
  const gapY = Math.max(island.y - (fridge.item.y + foot.d), fridge.item.y - (island.y + island.depth), 0);
  const distance = Math.hypot(gapX, gapY);
  return distance <= 48 && island.width >= kitchenRuleNumber("fridge_landing_in") - 0.05 ? island.width : 0;
}

/**
 * An over-the-range microwave owns the space above the range: its bottom is
 * set by the cooktop clearance, not by the 54 inch countertop rule. A drawer or
 * under-counter microwave is exempted separately by placement.
 */
function isOverTheRangeMicrowave(item: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  if (item.overRangeMicrowaveBridge === true) return true;
  if (!/^MW/i.test(item.masterCode ?? "")) return false;
  const wall = cabinetWall(item, room);
  if (!wall) return false;
  const start = wallRunOffset(item, wall, room);
  const end = start + wallRunSpan(item, wall, room);
  return placed.some((other) => {
    if (other.uid === item.uid || other.placement !== "appliance") return false;
    if (!isRangeOrOven(other.masterCode, other.description)) return false;
    if (cabinetWall(other, room) !== wall) return false;
    const otherStart = wallRunOffset(other, wall, room);
    const otherEnd = otherStart + wallRunSpan(other, wall, room);
    return Math.min(end, otherEnd) - Math.max(start, otherStart) > 1;
  });
}

/** One finding per rule and entity; repeated passes cannot duplicate a warning. */
function dedupeFindings(findings: readonly AdjacencyFinding[]): AdjacencyFinding[] {
  const seen = new Set<string>();
  const out: AdjacencyFinding[] = [];
  for (const entry of findings) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  return out;
}

type PlanRect = { minX: number; minY: number; width: number; depth: number };
type PlanPoint = { x: number; y: number };

/** Slab test: does the segment cross the padded rectangle? */
function segmentHitsRect(a: PlanPoint, b: PlanPoint, rect: PlanRect, padding = 0): boolean {
  const minX = rect.minX - padding;
  const maxX = rect.minX + rect.width + padding;
  const minY = rect.minY - padding;
  const maxY = rect.minY + rect.depth + padding;
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const checks: Array<[number, number]> = [
    [-dx, a.x - minX],
    [dx, maxX - a.x],
    [-dy, a.y - minY],
    [dy, maxY - a.y],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

/**
 * Walk distance between two stations. A straight line through an island,
 * peninsula, or tall cabinet is not a walk; the leg detours around that
 * obstacle's padded corner instead of pretending the cabinet is not there.
 */
export function measureWorkLegIn(a: PlanPoint, b: PlanPoint, obstacles: readonly PlanRect[], clearanceBufferIn = 6): number {
  const direct = Math.hypot(b.x - a.x, b.y - a.y);
  const blocking = obstacles.filter((rect) => segmentHitsRect(a, b, rect, clearanceBufferIn));
  if (blocking.length === 0) return Number(direct.toFixed(1));
  let best = Number.POSITIVE_INFINITY;
  for (const obs of blocking) {
    const pad = clearanceBufferIn + 2;
    const corners: PlanPoint[] = [
      { x: obs.minX - pad, y: obs.minY - pad },
      { x: obs.minX + obs.width + pad, y: obs.minY - pad },
      { x: obs.minX + obs.width + pad, y: obs.minY + obs.depth + pad },
      { x: obs.minX - pad, y: obs.minY + obs.depth + pad },
    ];
    for (const corner of corners) {
      const legs = Math.hypot(corner.x - a.x, corner.y - a.y) + Math.hypot(b.x - corner.x, b.y - corner.y);
      if (legs < best) best = legs;
    }
  }
  return Number(best.toFixed(1));
}

/** Obstacles the work triangle may have to walk around: the island and full-height boxes. */
function workTriangleObstacles(
  placed: readonly PlacedCabinet[],
  island: { x: number; y: number; width: number; depth: number } | null | undefined,
  stations: readonly PlanPoint[],
): PlanRect[] {
  const rects: PlanRect[] = [];
  if (island) rects.push({ minX: island.x, minY: island.y, width: island.width, depth: island.depth });
  for (const item of placed) {
    if (item.placement === "appliance") continue;
    if (item.placement !== "tall" && !isFullHeightCabinet(item)) continue;
    const foot = placedFootprint(item);
    rects.push({ minX: item.x, minY: item.y, width: foot.w, depth: foot.d });
  }
  // A station inside a box (an island range, a fridge in a tall surround) is not
  // blocked by that box; only the boxes the walk would actually cross count.
  return rects.filter((rect) => !stations.some((station) => (
    station.x >= rect.minX - 0.5 && station.x <= rect.minX + rect.width + 0.5
    && station.y >= rect.minY - 0.5 && station.y <= rect.minY + rect.depth + 0.5
  )));
}

export function reviewHeavyCookLandings(placed: readonly PlacedCabinet[], room: RoomData): AdjacencyFinding[] {
  const findings: AdjacencyFinding[] = [];
  for (const range of placed) {
    if (range.placement !== "appliance" || !isRangeOrOven(range.masterCode, range.description)) continue;
    const span = spanOf(range, room);
    if (!span) continue;
    const spans = onWall(placed, room, span.wall).filter((entry) => entry.item.uid !== range.uid);
    for (const side of ["before", "after"] as const) {
      const edge = side === "before" ? span.start : span.end;
      const next = neighbor(spans, edge, side);
      const label = side === "before" ? "on the start side" : "on the end side";
      if (!next || isSmallAgainstRange(next.item) || next.item.width < kitchenRuleNumber("heavy_cook_landing_in") - 0.05) {
        const name = next ? `${next.item.masterCode} (${Math.round(next.item.width)}")` : "open space";
        findings.push(finding(
          "heavy-cook-landing",
          "attention",
          "Heavy cooking needs 15\" of counter on both sides of the range",
          `Everyday cooking keeps an uninterrupted counter on both sides of the range so a hot pan can be set down. ${name} is directly ${label} of ${range.masterCode}. Bases under 15" (including 9" and 12" spice or tray bases), fillers, panels, tall cabinets, and the refrigerator are not used there.`,
          `:${range.uid}:${side}`,
        ));
      }
    }
  }
  return findings;
}

export function guardHeavyCookRangeLanding<T extends { width: number; isFiller: boolean }>(
  items: readonly T[],
  input: { length: number; rangeAtStart: boolean; rangeAtEnd: boolean },
): { items: T[]; note: string | null } {
  if (!input.rangeAtStart && !input.rangeAtEnd) return { items: [...items], note: null };
  const bad = (item: T | undefined) => !item || item.isFiller || item.width < kitchenRuleNumber("heavy_cook_landing_in") - 0.05;
  const startBad = input.rangeAtStart && bad(items[0]);
  const endBad = input.rangeAtEnd && bad(items[items.length - 1]);
  if (!startBad && !endBad) return { items: [...items], note: null };
  const kept = items.filter((item, index) => {
    if (startBad && index === 0) return false;
    if (endBad && index === items.length - 1) return false;
    return true;
  });
  return {
    items: kept,
    note: `Heavy cooking needs an uninterrupted 15" counter on both sides of the range. This ${Math.round(input.length * 8) / 8}" space cannot hold a 15" or wider base against the range, so no cabinet under 15" and no filler was placed there.`,
  };
}

function reviewBaking(placed: readonly PlacedCabinet[], room: RoomData): AdjacencyFinding[] {
  const ranges = placed.filter((item) => item.placement === "appliance" && isRangeOrOven(item.masterCode, item.description));
  if (!ranges.length) {
    return [finding("prep-zone", "attention", "Baking counter needs a range to land beside", "Lots of baking looks for 36 inches of uninterrupted counter beside the range. This plan has no range yet.")];
  }
  const findings: AdjacencyFinding[] = [];
  for (const range of ranges) {
    const span = spanOf(range, room);
    if (!span) continue;
    const pieces = onWall(placed, room, span.wall).map((entry) => ({
      start: entry.start,
      end: entry.end,
      kind: isFillerItem(entry.item) || isPanelItem(entry.item)
        ? "filler" as const
        : entry.item.placement === "tall" || isFullHeightCabinet(entry.item)
          ? "tall" as const
          : entry.item.placement === "base"
            ? "base" as const
            : "appliance" as const,
    }));
    const fridge = onWall(placed, room, span.wall).find((entry) => isRefrigerator(entry.item));
    const zone = describeBakingZone({
      range: { start: span.start, end: span.end },
      fridge: fridge ? { start: fridge.start, end: fridge.end } : null,
      pieces,
    });
    if (!zone.ok) {
      findings.push(finding("prep-zone", "attention", "Baking zone is short of 36 inches", zone.message, `:${range.uid}`));
    }
  }
  return findings;
}

function edgeGap(left: Span, right: Span): number {
  if (left.end <= right.start + 0.2) return right.start - left.end;
  if (right.end <= left.start + 0.2) return left.start - right.end;
  return 0;
}

export function reviewAfterShift(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  usage?: KitchenUsageProfile | null;
}): AdjacencyReport {
  const findings: AdjacencyFinding[] = [];
  const skipped: AdjacencySkip[] = [];
  const sinks = input.placed.filter((item) => isSinkBaseCabinet(item));
  const dishwashers = input.placed.filter((item) => /DW/i.test(item.masterCode) || /dishwasher/i.test(item.description ?? ""));
  if (sinks.length && dishwashers.length) {
    for (const sink of sinks) {
      const sinkSpan = spanOf(sink, input.room);
      if (!sinkSpan) continue;
      const nearest = dishwashers
        .map((item) => spanOf(item, input.room))
        .filter((span): span is Span => span != null && span.wall === sinkSpan.wall)
        .map((span) => edgeGap(sinkSpan, span))
        .sort((left, right) => left - right)[0];
      if (nearest == null) continue;
        if (nearest > kitchenRuleNumber("sink_dishwasher_max_gap_in") + 0.05) {
        findings.push(finding(
          "dishwasher-beside-sink",
          "attention",
          "Dishwasher is more than 36 inches from the sink",
          `The nearest dishwasher edge is ${Math.round(nearest * 8) / 8}" from the sink. Auto-design keeps that within 36" and will not shift either one more than 3" to recover it.`,
          `:${sink.uid}`,
        ));
      }
    }
  } else if (!dishwashers.length) {
    skipped.push(skip("dishwasher-beside-sink", "No dishwasher is on the plan, so the 36 inch sink-to-dishwasher check was skipped."));
  }

  for (const sink of sinks) {
    const sinkSpan = spanOf(sink, input.room);
    if (!sinkSpan) continue;
    const window = input.openings.find((opening) => opening.kind === "window" && opening.side === sinkSpan.wall
      && opening.offset < sinkSpan.end && opening.offset + opening.width > sinkSpan.start);
    if (!window) continue;
    const sinkCenter = (sinkSpan.start + sinkSpan.end) / 2;
    const windowCenter = window.offset + window.width / 2;
    if (Math.abs(sinkCenter - windowCenter) > 0.75) {
      findings.push(finding(
        "sink-on-window",
        "suggestion",
        "Sink is no longer centered on the window",
        `The sink center is ${Math.round(Math.abs(sinkCenter - windowCenter) * 8) / 8}" from the window center. Centering on the window is a suggestion. The sink was allowed to slide up to 3" for cabinet fit.`,
        `:${sink.uid}`,
      ));
    }
  }
  if (!input.openings.some((opening) => opening.kind === "window")) {
    skipped.push(skip("sink-on-window", "No window is on the plan, so centering the sink on a window was skipped."));
    skipped.push(skip("range-not-under-window", "No window is on the plan, so the range-under-window check was skipped."));
  }

  findings.push(...reviewRangeFridgeSeparation(input.placed, input.room));
  if (cooksALot(input.usage)) findings.push(...reviewHeavyCookLandings(input.placed, input.room));
  if (bakesALot(input.usage)) findings.push(...reviewBaking(input.placed, input.room));

  const doors = input.openings.filter((opening) => opening.kind === "door");
  if (!doors.length) {
    skipped.push(skip("appliance-door-clash", "No entry door is on the plan, so the door-swing check was skipped."));
    skipped.push(skip("door-swing-after-place", "No entry door is on the plan, so the post-placement door clearance check was skipped."));
  } else {
    for (const door of doors) {
      for (const appliance of input.placed.filter((item) => item.placement === "appliance")) {
        const span = spanOf(appliance, input.room);
        if (!span || span.wall !== door.side) continue;
        const overlaps = door.offset < span.end - 0.5 && door.offset + door.width > span.start + 0.5;
        if (overlaps) {
          findings.push(finding(
            "door-swing-after-place",
            "attention",
            `${appliance.masterCode} overlaps an entry door`,
            "An entry door and an appliance door cannot share the same wall opening. Move one of them. This was checked again after placement.",
            `:${door.uid}:${appliance.uid}`,
          ));
        }
      }
    }
  }
  return { findings, skipped };
}

function sameOrFacing(sink: Span, other: Span, room: RoomData): boolean {
  if (sink.wall === other.wall) return true;
  const pairs = [["top", "bottom"], ["left", "right"]];
  return pairs.some((pair) => pair.includes(sink.wall) && pair.includes(other.wall) && wallLength(sink.wall as WallSide, room) > 0);
}

export function reviewKitchenAdjacency(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  island?: { width: number; depth: number; raisedBar?: boolean; raisedBarOverhang?: number | null; x: number; y: number } | null;
  usage?: KitchenUsageProfile | null;
  catalog?: readonly CatalogLike[];
  acceptedSuggestionIds?: readonly string[];
}): AdjacencyReport {
  const usage = normalizeKitchenUsage(input.usage ?? input.room.kitchenUsage ?? null);
  const accepted = new Set([...(usage.acceptedSuggestionIds ?? []), ...(input.acceptedSuggestionIds ?? [])]);
  const report = reviewAfterShift({ placed: input.placed, room: input.room, openings: input.openings, usage });
  const findings = [...report.findings];
  const skipped = [...report.skipped];

  if (usage.skipped) {
    skipped.push(skip("kitchen-usage", "Kitchen use was not answered. Usage-based placement was skipped, and saving is not blocked."));
  }

  const sinks = input.placed.map((item) => spanOf(item, input.room)).filter((span): span is Span => span != null && isSinkBaseCabinet(span.item));
  const ranges = input.placed.map((item) => spanOf(item, input.room)).filter((span): span is Span => span != null && span.item.placement === "appliance" && isRangeOrOven(span.item.masterCode, span.item.description));
  const fridges = input.placed.map((item) => spanOf(item, input.room)).filter((span): span is Span => span != null && isRefrigerator(span.item));

  for (const sink of sinks) {
    const left = landingWidthAcrossRuns(input.placed, input.room, sink, "before");
    const right = landingWidthAcrossRuns(input.placed, input.room, sink, "after");
    const longer = Math.max(left, right);
    const shorter = Math.min(left, right);
    if (longer < kitchenRuleNumber("sink_landing_long_in") - 0.05 || shorter < kitchenRuleNumber("sink_landing_short_in") - 0.05) {
      findings.push(finding(
        "sink-landing",
        "attention",
        "Sink landing is short",
        `The sink needs 24" on one side and 18" on the other. This run has ${Math.round(longer)}" and ${Math.round(shorter)}".`,
        `:${sink.item.uid}`,
      ));
    }
  }

  if (ranges.length && fridges.length && sinks.length === 1) {
    const sink = sinks[0]!;
    const nearRange = ranges.some((range) => sameOrFacing(sink, range, input.room));
    const nearFridge = fridges.some((fridge) => sameOrFacing(sink, fridge, input.room));
    if (!nearRange || !nearFridge) {
      findings.push(finding("single-sink-near-work", "suggestion", "The only sink is away from the range or refrigerator", "NKBA asks the only sink to sit next to or across from both the range and the refrigerator."));
    }
  }

  for (const range of ranges) {
    const spans = onWall(input.placed, input.room, range.wall);
    const left = neighbor(spans, range.start, "before");
    const right = neighbor(spans, range.end, "after");
    for (const side of [left, right]) {
      if (side && (isRefrigerator(side.item) || side.item.placement === "tall" || isFullHeightCabinet(side.item))) {
        findings.push(finding(
          "range-landing",
          "attention",
          "A tall cabinet or refrigerator is directly beside the range",
          `${side.item.masterCode} touches ${range.item.masterCode}. The range needs a base cabinet on that side, not a tall unit or the refrigerator.`,
          `:${range.item.uid}:${side.item.uid}`,
        ));
      }
    }
    const window = input.openings.find((opening) => opening.kind === "window" && opening.side === range.wall
      && opening.offset < range.end && opening.offset + opening.width > range.start);
    if (window) {
      findings.push(finding("range-not-under-window", "attention", "Range sits under a window", "A range does not go under an operable window.", `:${range.item.uid}`));
    }
    if (!cooksALot(usage)) {
      const leftLanding = landingWidthAcrossRuns(input.placed, input.room, range, "before");
      const rightLanding = landingWidthAcrossRuns(input.placed, input.room, range, "after");
      const sides = [leftLanding, rightLanding].sort((a, b) => a - b);
      const shortLanding = kitchenRuleNumber("range_landing_short_in");
      const longLanding = kitchenRuleNumber("range_landing_long_in");
      if (sides[0]! < shortLanding - 0.05 || sides[1]! < longLanding - 0.05) {
        findings.push(finding(
          "range-landing",
          "attention",
          `Range landing is short of ${shortLanding} and ${longLanding} inches`,
          `The range needs at least ${shortLanding}" on one side and ${longLanding}" on the other. This run has ${Math.round(sides[0]!)}" and ${Math.round(sides[1]!)}".`,
          `:baseline:${range.item.uid}`,
        ));
      }
    }
  }

  for (const fridge of fridges) {
    const spans = onWall(input.placed, input.room, fridge.wall);
    const leftTouch = neighbor(spans, fridge.start, "before");
    const rightTouch = neighbor(spans, fridge.end, "after");
    if (leftTouch && rightTouch && isLandingBase(leftTouch.item) && isLandingBase(rightTouch.item)) {
      findings.push(finding("fridge-run-end", "attention", "Refrigerator is in the middle of a run", `${fridge.item.masterCode} has base cabinets on both sides. Put it at the end of the run when the measurement allows.`, `:${fridge.item.uid}`));
    }
    const handleLanding = Math.max(
      landingWidthAcrossRuns(input.placed, input.room, fridge, "before"),
      landingWidthAcrossRuns(input.placed, input.room, fridge, "after"),
    );
    const fridgeLanding = kitchenRuleNumber("fridge_landing_in");
    // A refrigerator at the end of a run, or beside a pantry, can still have its
    // landing on a nearby counter or island: NKBA accepts 15 inches within 48.
    const nearbyLanding = islandLandingIn(fridge, input.island);
    if (handleLanding < fridgeLanding - 0.05 && nearbyLanding < fridgeLanding - 0.05) {
      // Tom: "sometimes you have to look at the math and suggest small
      // refrigerator or sink base." The finding names the smaller size that would
      // free the shortfall instead of only reporting the gap.
      const flushBase = [leftTouch, rightTouch]
        .map((touch) => touch?.item ?? null)
        .find((item): item is PlacedCabinet => Boolean(item && isLandingBase(item))) ?? null;
      const advice = fridgeLandingAdvice({
        landingIn: handleLanding,
        requiredIn: fridgeLanding,
        sinkBaseWidthIn: flushBase && isSinkBaseCabinet(flushBase) ? Number(flushBase.width) : null,
        refrigeratorWidthIn: Number(fridge.item.width),
      });
      const detail = handleLanding <= 0.5
        ? `${fridge.item.masterCode} has a cabinet flush against it. It needs ${fridgeLanding}" of base between the refrigerator and the next cabinet, and no counter or island within 48" offers that. ${advice}`
        : `${fridge.item.masterCode} needs ${fridgeLanding}" of counter on the handle side; this run gives ${Math.round(handleLanding)}", and no counter or island within 48" offers it either. ${advice}`;
      findings.push(finding("fridge-landing", "attention", `Refrigerator landing is under ${fridgeLanding} inches`, detail, `:${fridge.item.uid}`));
    }
  }

  if (sinks.length && ranges.length && fridges.length) {
    const stations = [sinks[0]!, ranges[0]!, fridges[0]!].map((span) => ({
      x: (span.item.x ?? 0) + (Number(span.item.width) || 0) / 2,
      y: (span.item.y ?? 0) + (Number(span.item.depth) || 0) / 2,
    }));
    const obstacles = workTriangleObstacles(input.placed, input.island, stations);
    const legsIn = [
      measureWorkLegIn(stations[0]!, stations[1]!, obstacles),
      measureWorkLegIn(stations[1]!, stations[2]!, obstacles),
      measureWorkLegIn(stations[2]!, stations[0]!, obstacles),
    ];
    const legsFt = legsIn.map((leg) => Math.round((leg / 12) * 10) / 10);
    const totalFt = Math.round(legsFt.reduce((sum, leg) => sum + leg, 0) * 10) / 10;
    const maxLegFt = Math.max(...legsFt);
    const minLegFt = Math.min(...legsFt);
    const legText = legsFt.map((leg) => `${leg}'`).join(", ");
    // Only a genuinely long triangle is a warning. A single 10' leg inside a
    // 21' total is a comfort note, not a broken plan.
    if (totalFt > 26 || maxLegFt > 12) {
      findings.push(finding(
        "work-triangle",
        "attention",
        "Work triangle is too long",
        `The sink, range, and refrigerator legs are ${legText} (${totalFt}' total). The total should be at most 26 feet and no leg over 12 feet.`,
      ));
    } else if (maxLegFt > 9 || minLegFt < 4) {
      findings.push(finding(
        "work-triangle",
        "suggestion",
        "Work triangle is outside 4 to 9 feet",
        `The sink, range, and refrigerator legs are ${legText} (${totalFt}' total). Each leg reads best at 4–9 feet; the total is within 26 feet.`,
      ));
    }
  } else {
    skipped.push(skip("work-triangle", "The work triangle needs a sink, a range, and a refrigerator. One of them is missing, so the check was skipped."));
  }

  const wallsWithBases = new Set(input.placed.filter(isLandingBase).map((item) => cabinetWall(item, input.room)));
  const parallel = (["top", "bottom"] as const).every((wall) => wallsWithBases.has(wall))
    || (["left", "right"] as const).every((wall) => wallsWithBases.has(wall));
  if (!parallel) {
    skipped.push(skip("aisles", "Aisle width needs two parallel cabinet runs. This plan does not have that pair, so the aisle check was skipped."));
  } else if (wallsWithBases.has("top") && wallsWithBases.has("bottom")) {
    const aisle = input.room.depth - STD.BASE_DEPTH * 2;
    if (aisle < 42 - 0.05) {
      findings.push(finding("aisles", "attention", "Work aisle is under 42 inches", `The facing runs leave about ${Math.round(aisle)}" . One cook needs 42" and two cooks need 48".`));
    }
  }
  if (input.island) {
    // Aisle between the island and any run it faces. Open pass-throughs are not
    // work aisles, so only a run with base cabinets on that side counts.
    const island = input.island;
    const gaps: number[] = [];
    if (wallsWithBases.has("top")) gaps.push(island.y - STD.BASE_DEPTH);
    if (wallsWithBases.has("bottom")) gaps.push((input.room.depth - STD.BASE_DEPTH) - (island.y + island.depth));
    if (wallsWithBases.has("left")) gaps.push(island.x - STD.BASE_DEPTH);
    if (wallsWithBases.has("right")) gaps.push((input.room.width - STD.BASE_DEPTH) - (island.x + island.width));
    const aisle = Math.min(...gaps);
    if (Number.isFinite(aisle) && aisle >= -0.05 && aisle < 42 - 0.05) {
      findings.push(finding(
        "aisles",
        "attention",
        "Aisle beside the island is under 42 inches",
        `The island leaves about ${Math.round(aisle)}" to the facing run. One cook needs 42" and two cooks need 48".`,
        ":island",
      ));
    }
  }

  if (!input.island) {
    skipped.push(skip("island", "No island is on the plan, so island depth and the 9 inch landing behind an island range were skipped."));
    skipped.push(skip("seating-clearance", "No island seating bar is on the plan, so seating clearance was skipped."));
  } else {
    const depth = input.island.depth;
    if (depth < 36 - 0.05) {
      findings.push(finding("island", "suggestion", "Island is under 36 inches deep", `This island is ${Math.round(depth)}" deep. A small island is 36" and a standard one is 39".`));
    }
    if (input.island.raisedBar) {
      const overhang = input.island.raisedBarOverhang ?? 0;
      if (overhang < 12) {
        findings.push(finding("seating-clearance", "attention", "Seating overhang is short", "A raised bar needs at least 12 inches of knee space, and more when people walk behind the seats."));
      }
    } else {
      skipped.push(skip("seating-clearance", "The island has no raised seating bar, so diner clearance was skipped."));
    }
  }

  if (!input.placed.some((item) => item.placement === "tall" && /oven/i.test(`${item.masterCode} ${item.description}`))) {
    skipped.push(skip("oven-tower-landing", "No oven tower is on the plan, so the 15 inch oven landing was skipped."));
  }
  skipped.push(skip("fridge-opening", ruleNote("fridge-opening", "The measured refrigerator bay is used instead of a 37 inch opening.")));
  skipped.push(skip("range-opening", ruleNote("range-opening", "The range uses its catalog width.")));
  skipped.push(skip("tall-depth", ruleNote("tall-depth", "Tall depth stays at the owner's panel rule.")));

  for (const range of ranges) {
    const covered = input.placed.some((item) => {
      if (item.uid === range.item.uid) return false;
      const span = spanOf(item, input.room);
      if (!span || span.wall !== range.wall) return false;
      const overlaps = span.start < range.end - 1 && span.end > range.start + 1;
      if (!overlaps) return false;
      return /HOOD|^MW/i.test(item.masterCode) || (item.placement === "wall" && (item.mountBottom ?? 0) >= 60);
    });
    if (covered) continue;
    const spec = rangeBridgeSpec({ rangeWidthIn: range.item.width, hangsBelow: false });
    const hungSpec = rangeBridgeSpec({ rangeWidthIn: range.item.width, hangsBelow: true });
    findings.push(finding(
      "range-bridge",
      "suggestion",
      `Nothing hangs under the range bridge — use ${spec.code}`,
      `${spec.code} is ${spec.heightIn}" tall with its bottom at ${spec.bottomIn}" so the top lands at ${spec.topIn}". If a microwave or hood is added under it, switch to the ${hungSpec.code}, which starts at ${hungSpec.bottomIn}" and still tops out on the same line.`,
      `:${range.item.uid}`,
    ));
  }

  const dishwashers = input.placed.filter((item) => /DW/i.test(item.masterCode) || /dishwasher/i.test(item.description ?? ""));
  for (const dishwasher of dishwashers) {
    const span = spanOf(dishwasher, input.room);
    if (!span) continue;
    const length = wallLength(span.wall as WallSide, input.room);
    const nearestEnd = Math.min(span.start, Math.max(0, length - span.end));
    const cornerClear = kitchenRuleNumber("dishwasher_corner_clear_in");
    const cornerMin = kitchenRuleNumber("dishwasher_corner_min_in");
    if (nearestEnd < cornerMin - 0.05) {
      findings.push(finding("dishwasher-corner-fallback", "attention", `Dishwasher is tighter than ${cornerMin} inches to a corner`, `${dishwasher.masterCode} is ${Math.round(nearestEnd * 8) / 8}" from the end of the wall. Even when a ${cornerClear}" stand is impossible, leave at least ${cornerMin}".`, `:${dishwasher.uid}`));
    } else if (nearestEnd < cornerClear - 0.05) {
      findings.push(finding("dishwasher-corner-clearance", "attention", `Dishwasher is within ${cornerClear} inches of a corner`, `${dishwasher.masterCode} is ${Math.round(nearestEnd * 8) / 8}" from the wall end. It needs ${cornerClear}" of cabinet or sink between it and an inside corner. Auto-design will not slide it more than ${kitchenRuleNumber("jog_max_in")}" to clear that.`, `:${dishwasher.uid}`));
    }
    const touchingRange = ranges.some((range) => range.wall === span.wall && (touches(range.end, span.start) || touches(span.end, range.start)));
    if (touchingRange) {
      findings.push(finding("dishwasher-away-from-range", "suggestion", "Dishwasher is directly beside the range", "The cleanup zone works better with the sink's landing between the dishwasher and the range. This is a suggestion.", `:${dishwasher.uid}`));
    }
    const atEnd = nearestEnd <= 0.75;
    const hasPanel = input.placed.some((item) => isPanelItem(item) && /dish|end panel/i.test(`${item.masterCode} ${item.description}`));
    if (atEnd && !hasPanel) {
      findings.push(finding("dishwasher-end-panel", "suggestion", "Dishwasher at the end of a run wants a panel", "A dishwasher that ends a run usually gets a 3/4 inch support panel or a 2–3 inch end panel, with the countertop running over it.", `:${dishwasher.uid}`));
    }
  }

  for (const fridge of fridges) {
    const length = wallLength(fridge.wall as WallSide, input.room);
    const nearestEnd = Math.min(fridge.start, Math.max(0, length - fridge.end));
    if (nearestEnd > kitchenRuleNumber("fridge_hinge_clear_in")) continue;
    const spans = onWall(input.placed, input.room, fridge.wall);
    const cover = spans.some((span) => (isFillerItem(span.item) || isPanelItem(span.item))
      && (touches(span.end, fridge.start) || touches(fridge.end, span.start)));
    if (!cover) {
      findings.push(finding("fridge-hinge-clearance", "attention", "Refrigerator hinge side needs clearance at the wall", `${fridge.item.masterCode} is ${Math.round(nearestEnd * 8) / 8}" from the wall end with no filler or panel. Hinge-side clearance is about ${kitchenRuleNumber("fridge_hinge_clear_in")}".`, `:${fridge.item.uid}`));
    }
  }

  for (const sink of sinks) {
    for (const range of ranges) {
      if (sink.wall !== range.wall) continue;
      const betweenStart = Math.min(sink.end, range.end);
      const betweenEnd = Math.max(sink.start, range.start);
      if (betweenEnd <= betweenStart) continue;
      const counter = onWall(input.placed, input.room, sink.wall)
        .filter((span) => isLandingBase(span.item) && span.start >= betweenStart - 0.5 && span.end <= betweenEnd + 0.5)
        .reduce((sum, span) => sum + span.end - span.start, 0);
      if (counter > 0.5 && counter < 36 - 0.05) {
        findings.push(finding("shared-landing", "attention", "Shared landing between sink and range is short", `The counter between the sink and the range is ${Math.round(counter)}". The longer landing plus 12" is 36".`, `:${sink.item.uid}:${range.item.uid}`));
      }
    }
  }

  for (const range of ranges) {
    const hood = input.placed.find((item) => /HOOD/i.test(item.masterCode) && spanOf(item, input.room)?.wall === range.wall);
    if (hood && hood.width + 0.05 < range.item.width) {
      findings.push(finding("hood-width", "attention", "Hood is narrower than the range", `${hood.masterCode} is ${hood.width}" and ${range.item.masterCode} is ${range.item.width}". The hood should be at least as wide as the range.`, `:${range.item.uid}`));
    }
  }

  const microwave = input.placed.find((item) => /^MW/i.test(item.masterCode));
  if (!microwave) {
    skipped.push(skip("microwave-location", "No microwave is on the plan, so the 54 inch bottom and 15 inch landing were skipped."));
  } else if ((microwave.mountBottom ?? 0) > 54.05 && microwave.placement !== "base"
    && !isOverTheRangeMicrowave(microwave, input.placed, input.room)) {
    findings.push(finding("microwave-location", "attention", "Microwave bottom is above 54 inches", `${microwave.masterCode} starts at ${microwave.mountBottom}". NKBA wants the bottom at or below 54" unless it is a drawer, under-counter, or over-the-range microwave.`));
  }

  if (input.catalog?.length && sinks.length) {
    const drawer = input.catalog.find((item) => /drawer/i.test(`${item.masterCode} ${item.description}`) && (item.numberOfDoors ?? 0) === 0);
    const sinkCenter = (sinks[0]!.start + sinks[0]!.end) / 2;
    const nearDrawer = input.placed.some((item) => {
      const span = spanOf(item, input.room);
      if (!span || span.wall !== sinks[0]!.wall) return false;
      return /drawer/i.test(`${item.masterCode} ${item.description}`) && Math.abs((span.start + span.end) / 2 - sinkCenter) <= 72;
    });
    if (drawer?.masterCode && !nearDrawer) {
      findings.push(finding("drawer-near-sink", "suggestion", `A drawer base such as ${drawer.masterCode} can sit by the sink`, "Utensils land better in a drawer in the sink and prep zone. Accepting this keeps the suggestion. It does not move cabinets."));
    }
  }

  const catalog = input.catalog ?? [];
  if (catalog.length && sinks.length) {
    const trash = firstCatalogMatch(catalog, isTrashBaseCatalog);
    if (trash?.masterCode && !input.placed.some((item) => isTrashBaseCatalog(item))) {
      findings.push(finding("trash-pullout", "suggestion", `Add ${trash.masterCode} by the sink`, "A trash pull-out belongs beside the sink, on the side opposite the dishwasher. Accepting this keeps the suggestion with the design. It does not move cabinets by itself."));
    }
  }
  for (const suggestion of kitchenUsageSuggestions(usage, catalog)) {
    findings.push(finding(suggestion.id, "suggestion", suggestion.title, suggestion.masterCode ? `${suggestion.description} Catalog item: ${suggestion.masterCode}.` : suggestion.description));
  }
  if (bakesALot(usage) && !ranges.length) {
    // reviewBaking already recorded the missing range when usage includes baking.
  }
  if (!input.openings.some((opening) => opening.kind === "door")) {
    // already skipped in reviewAfterShift
  }

  const visible = findings.filter((entry) => !accepted.has(entry.id));
  return { findings: dedupeFindings(visible), skipped };
}

export type { KitchenUsageProfile, PlacedCabinet, RoomData, WallOpening };
