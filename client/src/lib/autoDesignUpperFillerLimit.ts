/**
 * Owner rule (Tom, Dec 10 2026): no upper filler over 1 1/2 in because the line has no wall cabinet
 * at a base's width. When the vendor sells no wall cabinet matching a plain base (no W42 over a B42,
 * which left a W3636 and a 5 1/4 in upper filler), Auto Design picks a different base/wall
 * configuration from widths the line stocks in both: the base becomes two stocked bases of the same
 * total width, each with its matching stocked wall cabinet above it (B42 -> B24 + B18 under
 * W2436 + W1836). Only real catalog SKUs are used. With no valid configuration the plan is kept and
 * the design review says so.
 */
import type { DesignerReviewFinding } from "./designerReviewFindings";
import { autoDesignStandardUpperRows } from "./autoDesignWallCabinets";
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import {
  COLLISION_EPSILON_IN,
  WALL_OPENING_CLEARANCE_IN,
  appendCollisionFreePlacements,
  cabinetWall,
  dim,
  footprintDepth,
  isFillerItem,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
  type WallSide,
} from "./design";

/** Tom, Dec 10 2026: the widest upper filler a base/wall width mismatch may leave. */
export const UPPER_FILLER_LIMIT_IN = 1.5;

const EDGE_IN = 0.25;
const HEIGHT_MATCH_IN = 0.5;

const PLAIN_BASE = /^B-?\d+$/i;

type Span = { item: PlacedCabinet; start: number; end: number };

function widthOf(row: { width?: string | number | null }): number {
  return dim(row.width as string | null | undefined, 0);
}

/** The wall widths a base of this width needs on this program (Rule 1: a B42 on a 30/36 program takes two 21s). */
function wallWidthsFor(baseWidth: number, programIn: number): number[] {
  if (Math.abs(baseWidth - 42) <= COLLISION_EPSILON_IN && Math.round(programIn) !== 42) return [21, 21];
  return [baseWidth];
}

export type UpperFillerLimitResult = { placed: PlacedCabinet[]; notes: string[]; findings: DesignerReviewFinding[] };

export function enforceUpperFillerLimit(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings?: readonly Pick<WallOpening, "kind" | "side" | "offset" | "width">[];
  baseCatalog: readonly DesignCabinet[];
  wallCatalog: readonly DesignCabinet[];
  /** The real catalog height the upper run used. Null = no uppers. */
  heightIn: number | null;
  styleId: number | null;
  makeUid: () => string;
  wallLabelOf?: (wallId: string) => DesignerReviewFinding["wallLabel"];
}): UpperFillerLimitResult {
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  let working = [...input.placed];
  const height = input.heightIn;
  if (height == null) return { placed: working, notes, findings };
  const { room } = input;
  const standard = autoDesignStandardUpperRows(input.wallCatalog, height).filter((row) => /^W-?\d/i.test(row.masterCode));
  if (!standard.length) return { placed: working, notes, findings };
  const wallRow = (width: number, depth: number) => standard
    .filter((row) => Math.abs(widthOf(row) - width) <= COLLISION_EPSILON_IN)
    .sort((a, b) => Math.abs(dim(a.depth, 0) - depth) - Math.abs(dim(b.depth, 0) - depth) || a.masterCode.localeCompare(b.masterCode))[0];
  const plainBases = input.baseCatalog.filter((row) => (row.id ?? 0) > 0 && PLAIN_BASE.test(row.masterCode ?? "") && widthOf(row) > 0);
  const baseRow = (width: number, depth: number) => plainBases
    .filter((row) => Math.abs(widthOf(row) - width) <= COLLISION_EPSILON_IN)
    // A 24 in base is never an automatic single door (B24S); keep the stock door count.
    .filter((row) => !/S$/i.test(row.masterCode))
    .sort((a, b) => Math.abs(dim(a.depth, 0) - depth) - Math.abs(dim(b.depth, 0) - depth) || a.masterCode.localeCompare(b.masterCode))[0];
  const stockedBoth = (width: number, upperDepth: number, baseDepth: number) => {
    const walls = wallWidthsFor(width, height);
    return walls.every((w) => wallRow(w, upperDepth)) && baseRow(width, baseDepth) != null;
  };

  const bases = working.filter((item) => item.placement === "base" && !isFillerItem(item) && PLAIN_BASE.test(item.masterCode ?? ""));
  for (const base of bases) {
    const wall = cabinetWall(base, room);
    if (!wall) continue;
    const spanOf = (item: PlacedCabinet): Span => {
      const start = wallRunOffset(item, wall, room);
      return { item, start, end: start + wallRunSpan(item, wall, room) };
    };
    const own = spanOf(base);
    const baseWidth = own.end - own.start;
    const above = working
      .filter((item) => item.placement === "wall" && cabinetWall(item, room) === wall)
      .map(spanOf)
      .filter((entry) => entry.start < own.end - COLLISION_EPSILON_IN && entry.end > own.start + COLLISION_EPSILON_IN);
    const uppers = above.filter((entry) => !isFillerItem(entry.item));
    if (!uppers.length) continue;
    // A window's clearance over this base is the window rule's narrowing, not a missing catalog width.
    const nearWindow = (input.openings ?? []).some((opening) => opening.kind === "window" && opening.side === wall
      && opening.offset - WALL_OPENING_CLEARANCE_IN < own.end - COLLISION_EPSILON_IN
      && opening.offset + opening.width + WALL_OPENING_CLEARANCE_IN > own.start + COLLISION_EPSILON_IN);
    if (nearWindow) continue;
    const upperDepth = Number(uppers[0]!.item.depth) || 12;
    // The line sells the matching wall width(s) for this base: nothing to fix here.
    if (wallWidthsFor(baseWidth, height).every((w) => wallRow(w, upperDepth))) continue;
    // What the wall cabinets leave over this base: a filler, or an open strip a later gap closer would fill.
    const cabinetCover = uppers.reduce((sum, entry) => sum + Math.max(0, Math.min(entry.end, own.end) - Math.max(entry.start, own.start)), 0);
    if (baseWidth - cabinetCover <= UPPER_FILLER_LIMIT_IN + COLLISION_EPSILON_IN) continue;
    const label = `${base.masterCode}`;
    const keep = (why: string) => findings.push({
      ruleId: "uppers-match-bases",
      code: "upper-filler-over-limit",
      severity: "warning",
      title: `The uppers over ${label} need an upper filler over 1 1/2″`,
      detail: `This line sells no ${wallWidthsFor(baseWidth, height).map((w) => `${w}″`).join(" + ")} wide wall cabinet at ${height}″ tall to match ${label}, ${why}, so the plan was kept. No SKU was invented.`,
      wallLabel: input.wallLabelOf?.(wall) ?? null,
      cabinetUid: base.uid,
      cabinetCode: base.masterCode,
    });
    // Everything over the base must be an ordinary upper at the program height or a plain wall filler,
    // and must stay inside the base's span, so swapping them cannot open a neighbour.
    const foreign = above.find((entry) => isBridgeAreaFiller(entry.item) || (!isFillerItem(entry.item)
      && (!/^W-?\d/i.test(entry.item.masterCode) || entry.item.stackedOnCabinetUid || entry.item.refrigeratorAssemblyRole
        || entry.item.overRangeMicrowaveBridge || Math.abs((Number(entry.item.height) || 0) - height) > HEIGHT_MATCH_IN)));
    if (foreign) { keep(`and ${foreign.item.masterCode} above it is not an ordinary wall cabinet`); continue; }
    if (above.some((entry) => entry.start < own.start - EDGE_IN || entry.end > own.end + EDGE_IN)) {
      keep("and a wall cabinet above it reaches past the base");
      continue;
    }
    // Two stocked widths that sum to the base: the most balanced pair first.
    const baseDepth = Number(base.depth) || 24;
    const widths = Array.from(new Set(plainBases.map(widthOf))).sort((a, b) => b - a);
    let pair: [number, number] | null = null;
    for (const first of widths) {
      const second = Math.round((baseWidth - first) * 1000) / 1000;
      if (second <= 0 || second > first + COLLISION_EPSILON_IN) continue;
      if (!widths.some((w) => Math.abs(w - second) <= COLLISION_EPSILON_IN)) continue;
      if (!stockedBoth(first, upperDepth, baseDepth) || !stockedBoth(second, upperDepth, baseDepth)) continue;
      if (!pair || first - second < pair[0] - pair[1]) pair = [first, second];
    }
    if (!pair) { keep("and no two stocked base widths with matching stocked wall cabinets add up to it"); continue; }
    const mountBottom = uppers[0]!.item.mountBottom ?? 54;
    const newBases: PlacedCabinet[] = [];
    const newUppers: PlacedCabinet[] = [];
    let cursor = own.start;
    for (const width of pair) {
      const row = baseRow(width, baseDepth)!;
      const depth = Number(base.depth) || footprintDepth(row);
      const { swing: _swing, swingManual: _manual, hardwarePosition: _hardware, ...rest } = base;
      newBases.push({
        ...rest,
        uid: input.makeUid(),
        cabinetId: row.id,
        masterCode: row.masterCode,
        description: row.description,
        category: row.category,
        subCategory: row.subCategory,
        ...wallPlacementAt(cursor, width, depth, wall as WallSide, room),
        width,
        depth,
        numberOfDoors: row.numberOfDoors,
        numberOfDrawers: row.numberOfDrawers,
        catalogImageUrl: row.catalogImageUrl ?? null,
        styleId: input.styleId,
      } as PlacedCabinet);
      let upperCursor = cursor;
      for (const wallWidth of wallWidthsFor(width, height)) {
        const upper = wallRow(wallWidth, upperDepth)!;
        const upperRowDepth = footprintDepth(upper);
        newUppers.push({
          uid: input.makeUid(),
          cabinetId: upper.id,
          masterCode: upper.masterCode,
          description: upper.description,
          category: upper.category,
          subCategory: upper.subCategory,
          placement: "wall",
          ...wallPlacementAt(upperCursor, wallWidth, upperRowDepth, wall as WallSide, room),
          width: wallWidth,
          depth: upperRowDepth,
          height: dim(upper.height, height),
          mountBottom,
          numberOfDoors: upper.numberOfDoors,
          numberOfDrawers: upper.numberOfDrawers,
          catalogImageUrl: upper.catalogImageUrl ?? null,
          constructionMethod: upper.constructionMethod ?? null,
          styleId: input.styleId,
        } as PlacedCabinet);
        upperCursor += wallWidth;
      }
      cursor += width;
    }
    const removeUids = new Set([base.uid, ...above.map((entry) => entry.item.uid)]);
    const without = working.filter((item) => !removeUids.has(item.uid));
    const accepted = appendCollisionFreePlacements(without, [...newBases, ...newUppers], room);
    if (accepted.rejected.length > 0) { keep("and the stocked replacement would collide with another piece"); continue; }
    working = accepted.placed;
    notes.push(`This line sells no wall cabinet to match ${label} at ${height}″ tall, so ${label} became ${newBases.map((item) => item.masterCode).join(" + ")} under ${newUppers.map((item) => item.masterCode).join(" + ")}: no upper filler over 1 1/2″.`);
  }
  return { placed: working, notes, findings };
}
