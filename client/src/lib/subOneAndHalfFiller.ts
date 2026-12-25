/**
 * Owner rule (Tom, Nov 11 2026): a gap under 1.5 inches between two cabinets,
 * or between a cabinet and a refrigerator or its end panel, is closed with a
 * filler. The refrigerator is not slid to close that gap. A filler is never
 * wider than 3 inches; this pass only sees gaps that are already under 1.5.
 */
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { isFridgePanelClearanceSeam } from "./autoDesignFridgePanelOutsideFiller";
import {
  COLLISION_EPSILON_IN,
  STD,
  clampFillerExtensionIn,
  appendCollisionFreePlacements,
  cabinetWall,
  isFillerItem,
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

/** Gaps this wide or wider are not this rule. They stay on the existing filler cap. */
export const SUB_ONE_AND_HALF_MAX_IN = 1.5;
/** Narrower than this is tape-measure noise, not a board. */
const SUB_ONE_AND_HALF_MIN_IN = 0.05;
/** Seams narrower than this never get a filler (Tom, Dec 24 2026). */
export const SLIVER_MIN_FILLER_IN = 0.5;

export type SubOneAndHalfSkippedSeam = {
  wall: string;
  layer: "base" | "wall";
  gapIn: number;
  leftUid: string;
  leftCode: string;
  rightUid: string;
  rightCode: string;
  /** Plain sentence for the Auto Design report or the design review. */
  note: string;
};

export type SubOneAndHalfFillerResult = {
  placed: PlacedCabinet[];
  notes: string[];
  /**
   * Seams this rule owns that it could not close because the cut filler would
   * collide with something already placed (Tom, Dec 10 2026: never drop a seam
   * silently). A seam the person refused or deleted is not listed.
   */
  skipped: SubOneAndHalfSkippedSeam[];
};

type Edge = {
  item: PlacedCabinet;
  start: number;
  end: number;
};

function isPanelOrFridge(item: PlacedCabinet): boolean {
  return isRefrigerator(item) || isRefrigeratorEndPanel(item);
}

/**
 * Height and hang of the filler board for one layer (Tom, Dec 10 2026, 9:59 PM ET:
 * "the base filler should only be 34.5 inch tall"). The board takes the height of the
 * neighbour that sits on the same layer (a base cabinet for a base filler, a wall
 * cabinet for a wall filler). A refrigerator end panel, the refrigerator or a range
 * is never the height source; when no neighbour is on the layer the board uses the
 * layer's standard: 34.5" from the floor for base, the standard wall box for wall.
 * Only a seam between two tall pieces (a tall cabinet and a panel) stays full height.
 */
export function subOneAndHalfFillerElevation(
  left: PlacedCabinet,
  right: PlacedCabinet,
  layer: "base" | "wall",
): { height: number; mountBottom: number } {
  const heightOf = (item: PlacedCabinet | undefined, fallback: number) => {
    const value = Number(item?.height);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  };
  const sameLayer = [left, right].find((item) => !isPanelOrFridge(item) && item.placement === layer);
  if (layer === "base") {
    if (sameLayer) return { height: heightOf(sameLayer, STD.BASE_HEIGHT), mountBottom: 0 };
    const onFloor = [left, right].some((item) => item.placement === "base" || item.placement === "appliance" || isRefrigerator(item));
    const tall = [left, right].find((item) => !isPanelOrFridge(item) && item.placement === "tall");
    if (tall && !onFloor) return { height: heightOf(tall, STD.BASE_HEIGHT), mountBottom: 0 };
    return { height: STD.BASE_HEIGHT, mountBottom: 0 };
  }
  if (sameLayer) {
    return { height: heightOf(sameLayer, STD.WALL_HEIGHT), mountBottom: sameLayer.mountBottom ?? STD.WALL_MOUNT_BOTTOM };
  }
  return { height: STD.WALL_HEIGHT, mountBottom: STD.WALL_MOUNT_BOTTOM };
}

function occupies(item: PlacedCabinet, layer: "base" | "wall"): boolean {
  if (isFillerItem(item)) return item.placement === layer;
  if (layer === "wall") return item.placement === "wall" || item.placement === "tall" || isRefrigeratorEndPanel(item);
  return item.placement === "base" || item.placement === "appliance" || item.placement === "tall" || isRefrigeratorEndPanel(item);
}

function qualifies(left: PlacedCabinet, right: PlacedCabinet): boolean {
  if (isFillerItem(left) || isFillerItem(right)) return false;
  const leftBound = isPanelOrFridge(left) || left.placement === "base" || left.placement === "wall" || left.placement === "tall" || left.placement === "appliance";
  const rightBound = isPanelOrFridge(right) || right.placement === "base" || right.placement === "wall" || right.placement === "tall" || right.placement === "appliance";
  if (!leftBound || !rightBound) return false;
  // At least one side is a cabinet (not two appliances with nothing to fill against a box).
  const leftCabinet = !isRefrigerator(left) && left.placement !== "appliance";
  const rightCabinet = !isRefrigerator(right) && right.placement !== "appliance";
  return leftCabinet || rightCabinet;
}

/**
 * Insert a filler in every along-wall gap under 1.5 inches that this rule owns.
 * Nothing already placed is moved, including the refrigerator.
 */
function installedRunDepth(left: PlacedCabinet, right: PlacedCabinet, layer: "base" | "wall"): number {
  const standard = layer === "wall" ? STD.WALL_DEPTH : STD.BASE_DEPTH;
  const depths = [left, right].map((item) => {
    const raw = Number(item.depth);
    const value = Number.isFinite(raw) && raw > 0 ? raw : standard;
    return clampFillerExtensionIn(value, layer);
  });
  return depths.length > 0 ? Math.min(...depths) : standard;
}

export function fillGapsUnderOneAndAHalf(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId: number | null;
  /** A seam the person already refused, or a filler they already deleted. */
  suppress?: (draft: PlacedCabinet) => boolean;
  /**
   * Tom, Dec 16 2026: the 1/2" between a refrigerator and its end panel is the refrigerator clearance and stays OPEN on the floor,
   * so the plan commit never fills it. The measured build (autoDesignLayout) passes true for its mid-build passes only, so those
   * keep their pre-rule behaviour; its last step (seatFridgePanelOutsideFillers) then clears the board out of the clearance.
   */
  fillFridgeClearance?: boolean;
}): SubOneAndHalfFillerResult {
  let placed = [...input.placed];
  const notes: string[] = [];
  const skipped: SubOneAndHalfSkippedSeam[] = [];
  const walls = new Set<string>();
  for (const item of placed) {
    const wall = item.wallId ?? cabinetWall(item, input.room);
    if (wallRunFrame(wall, input.room)) walls.add(wall);
  }
  for (const wall of Array.from(walls)) {
    for (const layer of ["base", "wall"] as const) {
      const edges: Edge[] = [];
      for (const item of placed) {
        if (!occupies(item, layer)) continue;
        if ((item.wallId ?? cabinetWall(item, input.room)) !== wall) continue;
        const start = wallRunOffset(item, wall, input.room);
        const end = start + wallRunSpan(item, wall, input.room);
        if (end - start <= COLLISION_EPSILON_IN) continue;
        edges.push({ item, start, end });
      }
      edges.sort((a, b) => a.start - b.start || a.end - b.end);
      for (let index = 0; index < edges.length - 1; index += 1) {
        const left = edges[index]!;
        const right = edges[index + 1]!;
        const gap = right.start - left.end;
        if (gap <= SUB_ONE_AND_HALF_MIN_IN || gap > SUB_ONE_AND_HALF_MAX_IN + 1e-6) continue;
        // AD-89 (Tom, Dec 24 2026, "why 1/4 filler"): the smallest tight filler is 3/4"; a seam under 1/2"
        // is not a board. Only the intentional 1/2" refrigerator boards (bridge sides, outside the end
        // panel) may be that narrow, and those are seated by their own rules, never as a sliver here.
        if (gap < SLIVER_MIN_FILLER_IN - 1e-6) continue;
        if (gap > 3 + 1e-6) continue;
        if (!qualifies(left.item, right.item)) continue;
        // Tom, Dec 16 2026 (9:23 PM CT): the 1/2" clearance between a refrigerator and its end panel stays open on the floor.
        if (layer === "base" && !input.fillFridgeClearance && isFridgePanelClearanceSeam(left.item, right.item)) continue;
        // A wall-layer board needs a wall cabinet beside it. Two tall pieces (a tall
        // cabinet and a refrigerator panel) share one full-height seam, closed on the base pass.
        if (layer === "wall" && ![left.item, right.item].some((item) => item.placement === "wall" && !isPanelOrFridge(item))) continue;
        const filler = catalogFillerForGap(input.fillers, gap, layer);
        if (!filler) {
          notes.push(`A ${gap.toFixed(3)}" gap between ${left.item.masterCode} and ${right.item.masterCode} needs a filler, and this line has no 3" ${layer} filler to cut.`);
          continue;
        }
        // A corner cabinet's stored depth is its square plan box (36 for an ERB36).
        // The filler board follows the run, never that square and never a 42-inch stock height.
        const depth = installedRunDepth(left.item, right.item, layer);
        // Never the end panel's 84-96" or the refrigerator's height: the board is cut to its layer.
        const elevation = subOneAndHalfFillerElevation(left.item, right.item, layer);
        const height = elevation.height;
        const spot = wallPlacementAt(left.end, gap, depth, wall as WallSide, input.room);
        const piece: PlacedCabinet = {
          uid: input.makeUid(),
          cabinetId: filler.id,
          masterCode: filler.masterCode,
          description: fittedCatalogFillerDescription(filler, gap),
          category: filler.category ?? "Filler",
          subCategory: filler.subCategory ?? "Filler",
          placement: layer,
          ...spot,
          width: gap,
          depth,
          height,
          rotation: spot.rotation,
          wallId: spot.wallId ?? wall,
          wallOffset: spot.wallOffset ?? left.end,
          numberOfDoors: 0,
          numberOfDrawers: 0,
          catalogImageUrl: filler.catalogImageUrl ?? null,
          styleId: input.styleId,
          fillerPieceGroupId: `sub-1-5-${left.item.uid}-${right.item.uid}`,
          fillerBillingRole: "primary",
          fillerTotalWidth: gap,
          mountBottom: elevation.mountBottom,
        };
        if (input.suppress?.(piece)) continue;
        const accepted = appendCollisionFreePlacements(placed, [piece], input.room);
        if (accepted.rejected.length > 0) {
          const note = `The ${gap.toFixed(3)}" ${layer} gap between ${left.item.masterCode} and ${right.item.masterCode} on ${wall} was left open: a ${filler.masterCode} filler cut to fit would collide with another piece. Close it by hand or move a cabinet.`;
          notes.push(note);
          skipped.push({
            wall, layer, gapIn: gap,
            leftUid: left.item.uid, leftCode: left.item.masterCode,
            rightUid: right.item.uid, rightCode: right.item.masterCode,
            note,
          });
          continue;
        }
        placed = accepted.placed;
        notes.push(`${filler.masterCode} cut to ${gap.toFixed(3)}" closes the gap between ${left.item.masterCode} and ${right.item.masterCode}. The refrigerator was not moved.`);
        edges.splice(index + 1, 0, { item: piece, start: left.end, end: right.start });
      }
    }
  }
  return { placed, notes, skipped };
}
