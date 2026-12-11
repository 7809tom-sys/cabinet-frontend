/**
 * Owner rule (Tom, Dec 10 2026): when Auto Design closes a base seam with a filler
 * (beside the refrigerator bay or anywhere on a run), the wall cabinets above get the
 * matching upper filler, so the upper run lines up with the base run below it.
 *
 * Only an open wall strip that sits exactly over the base filler is closed, and only
 * when a plain wall cabinet bounds it. A strip the bridge, the refrigerator cap or
 * their own 1/2" boards already cover is never touched, and nothing is moved.
 */
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { autoDesignFillerMaxIn } from "./autoDesignSeamFillers";
import {
  COLLISION_EPSILON_IN,
  STD,
  appendCollisionFreePlacements,
  cabinetWall,
  clampFillerExtensionIn,
  isFillerItem,
  isPanelItem,
  isRefrigerator,
  isRefrigeratorEndPanel,
  wallPlacementAt,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";

const EDGE_TOLERANCE_IN = 0.05;

type Span = { item: PlacedCabinet; start: number; end: number };

function num(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function band(item: PlacedCabinet): { bottom: number; top: number } {
  const bottom = Number(item.mountBottom) || 0;
  return { bottom, top: bottom + num(item.height, 0) };
}

/** The base filler a matching upper filler is cut for (never a full-height board). */
export function isMatchableBaseFiller(item: PlacedCabinet): boolean {
  if (!isFillerItem(item) || item.placement !== "base") return false;
  if (item.fillerContinuousVertical === true) return false;
  if (isBridgeAreaFiller(item)) return false;
  if (item.fillerTransitionKind != null) return false;
  return band(item).top <= STD.BASE_HEIGHT + 1.5;
}

/** A plain wall cabinet: not a filler, panel, bridge, refrigerator cap or over-range bridge. */
function isPlainUpper(item: PlacedCabinet): boolean {
  if (item.placement !== "wall" || isFillerItem(item) || isPanelItem(item)) return false;
  if (item.refrigeratorAssemblyId || item.refrigeratorAssemblyRole) return false;
  if (item.overRangeMicrowaveBridge === true) return false;
  return num(item.width, 0) > 0;
}

export type UpperFillerMatchResult = { placed: PlacedCabinet[]; notes: string[]; added: PlacedCabinet[] };

export function matchUpperFillersToBaseFillers(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId: number | null;
  wallIds?: readonly string[];
}): UpperFillerMatchResult {
  const { room } = input;
  let placed = [...input.placed];
  const notes: string[] = [];
  const added: PlacedCabinet[] = [];
  const maxIn = autoDesignFillerMaxIn();
  const walls = new Set<string>();
  for (const item of placed) {
    const wall = item.wallId ?? cabinetWall(item, room);
    if (wallRunFrame(wall, room) && (!input.wallIds || input.wallIds.includes(wall))) walls.add(wall);
  }
  for (const wall of Array.from(walls)) {
    const frame = wallRunFrame(wall, room);
    if (!frame) continue;
    const spans = (): Span[] => placed
      .filter((item) => (item.wallId ?? cabinetWall(item, room)) === wall)
      .map((item) => {
        const start = wallRunOffset(item, wall, room);
        return { item, start, end: start + wallRunSpan(item, wall, room) };
      })
      .filter((entry) => entry.end - entry.start > COLLISION_EPSILON_IN);
    const baseFillers = spans().filter((entry) => isMatchableBaseFiller(entry.item));
    for (const filler of baseFillers) {
      const onWall = spans();
      const uppers = onWall.filter((entry) => isPlainUpper(entry.item));
      if (!uppers.length) continue;
      // The upper the board is cut beside: a plain wall cabinet ending or starting on the filler's edge.
      const leftUpper = uppers.find((entry) => Math.abs(entry.end - filler.start) <= EDGE_TOLERANCE_IN);
      const rightUpper = uppers.find((entry) => Math.abs(entry.start - filler.end) <= EDGE_TOLERANCE_IN);
      const source = [leftUpper, rightUpper]
        .filter((entry): entry is Span => entry != null)
        .sort((a, b) => num(b.item.height, 0) - num(a.item.height, 0))[0];
      if (!source) continue;
      const height = num(source.item.height, STD.WALL_HEIGHT);
      const mountBottom = Number(source.item.mountBottom ?? STD.WALL_MOUNT_BOTTOM) || STD.WALL_MOUNT_BOTTOM;
      const top = mountBottom + height;
      // Anything already in that wall band over the filler (an upper, a tall, the bridge, the cap,
      // a bridge board, a full-height board) means the strip is covered: leave it.
      const covered = onWall.some((entry) => {
        if (entry.item.uid === filler.item.uid) return false;
        if (entry.start >= filler.end - EDGE_TOLERANCE_IN || entry.end <= filler.start + EDGE_TOLERANCE_IN) return false;
        if (isBridgeAreaFiller(entry.item) || isRefrigeratorEndPanel(entry.item) || entry.item.placement === "tall") return true;
        if (entry.item.refrigeratorAssemblyId || entry.item.refrigeratorAssemblyRole) return true;
        const vertical = band(entry.item);
        return vertical.bottom < top - EDGE_TOLERANCE_IN && vertical.top > mountBottom + EDGE_TOLERANCE_IN;
      });
      if (covered) continue;
      // The open strip must be exactly the filler's span: bounded on each side by a wall-band piece
      // or the run end. A wider opening is not a matching filler.
      const blocksBand = (entry: Span) => {
        if (entry.item.uid === filler.item.uid) return false;
        if (isRefrigerator(entry.item)) return band(entry.item).top > mountBottom + EDGE_TOLERANCE_IN;
        if (entry.item.placement === "base" || (entry.item.placement === "appliance" && band(entry.item).top <= mountBottom + EDGE_TOLERANCE_IN)) return false;
        const vertical = band(entry.item);
        return vertical.bottom < top - EDGE_TOLERANCE_IN && vertical.top > mountBottom + EDGE_TOLERANCE_IN;
      };
      const leftBound = Math.max(0, ...onWall.filter((entry) => blocksBand(entry) && entry.end <= filler.start + EDGE_TOLERANCE_IN).map((entry) => entry.end));
      const rightBound = Math.min(frame.length, ...onWall.filter((entry) => blocksBand(entry) && entry.start >= filler.end - EDGE_TOLERANCE_IN).map((entry) => entry.start));
      if (Math.abs(leftBound - filler.start) > EDGE_TOLERANCE_IN || Math.abs(rightBound - filler.end) > EDGE_TOLERANCE_IN) continue;
      const width = filler.end - filler.start;
      if (width > maxIn + 1e-6) continue;
      const stock = catalogFillerForGap(input.fillers, width, "wall");
      if (!stock) {
        notes.push(`The ${width.toFixed(3)}" upper strip over the ${filler.item.masterCode} base filler on ${wall} was left open: this line has no wall filler to cut.`);
        continue;
      }
      const depth = clampFillerExtensionIn(num(source.item.depth, STD.WALL_DEPTH), "wall");
      const spot = wallPlacementAt(filler.start, width, depth, wall as WallSide, room);
      const piece: PlacedCabinet = {
        uid: input.makeUid(),
        cabinetId: stock.id,
        masterCode: stock.masterCode,
        description: fittedCatalogFillerDescription(stock, width),
        category: stock.category ?? "Filler",
        subCategory: stock.subCategory ?? "Filler",
        placement: "wall",
        ...spot,
        width,
        depth,
        height,
        rotation: spot.rotation,
        wallId: spot.wallId ?? wall,
        wallOffset: spot.wallOffset ?? filler.start,
        numberOfDoors: 0,
        numberOfDrawers: 0,
        catalogImageUrl: stock.catalogImageUrl ?? null,
        styleId: input.styleId,
        fillerPieceGroupId: `upper-match-${filler.item.uid}`,
        fillerBillingRole: "primary",
        fillerTotalWidth: width,
        mountBottom,
      };
      const accepted = appendCollisionFreePlacements(placed, [piece], room);
      if (accepted.rejected.length > 0) continue;
      placed = accepted.placed;
      added.push(piece);
      notes.push(`${stock.masterCode} cut to ${width.toFixed(3)}" closes the upper run over the ${filler.item.masterCode} base filler, so the uppers line up with the bases below.`);
    }
  }
  return { placed, notes, added };
}
