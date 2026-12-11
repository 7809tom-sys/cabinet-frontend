/**
 * A leftover opening beside an appliance or a tall cabinet is closed with one
 * catalog filler, cut to the gap.
 *
 * The refrigerator slides flush to a free wall end after the base run is packed.
 * That slide leaves a few inches between the last base (or a tall pantry) and the
 * refrigerator's end panel. The panel is what shows in the hole. The same opening
 * on the upper run, when the wall cabinets stop short of that panel, gets a wall
 * filler the way the run beside an over-the-range microwave does.
 *
 * The half-inch clearance between the end panel and the refrigerator itself stays
 * open: that is the appliance opening, not a forgotten seam. A gap beside the
 * range or the over-range microwave is left to those passes. Nothing is added at
 * a bare wall end.
 */
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { autoDesignFillerMaxIn, SEAM_MIN_IN } from "./autoDesignSeamFillers";
import { isBridgeHalfInchFiller } from "./bridgeHalfInchFillers";
import { isRequiredBlindCornerFillerGroupId } from "./blindCornerRequiredFiller";
import {
  COLLISION_EPSILON_IN,
  appendCollisionFreePlacements,
  cabinetWall,
  dim,
  isFillerItem,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  isRefrigeratorEndPanel,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";

const MAX_PASSES = 8;

export function closeGapsBesideAppliancesAndTalls(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  wallIds?: readonly string[];
}): { placed: PlacedCabinet[]; notes: string[] } {
  let working = [...input.placed];
  const notes: string[] = [];
  const maxGap = autoDesignFillerMaxIn();
  const walls = input.wallIds ?? Array.from(new Set(working.map((item) => cabinetWall(item, input.room)).filter(Boolean)));
  for (const wall of walls) {
    for (const layer of ["base", "wall"] as const) {
      const skipped = new Set<string>();
      for (let pass = 0; pass < MAX_PASSES; pass += 1) {
        const gap = nextGap(working, input.room, wall, layer, maxGap, skipped);
        if (!gap) break;
        const closed = closeOne(working, gap, layer, input);
        if (!closed) {
          skipped.add(`${gap.start.toFixed(3)}:${gap.width.toFixed(3)}`);
          notes.push(`The ${formatGap(gap.width)} opening on ${wall} beside ${gap.toward.masterCode} has no ${layer} filler in this line, so it was left open.`);
          continue;
        }
        working = closed.placed;
        notes.push(closed.note);
      }
    }
  }
  return { placed: working, notes };
}

type Gap = {
  wall: string;
  start: number;
  width: number;
  left: PlacedCabinet;
  right: PlacedCabinet;
  /** The appliance, tall box, or refrigerator panel the filler is closing against. */
  toward: PlacedCabinet;
};

function formatGap(width: number): string {
  const eighths = Math.round(width * 8) / 8;
  return `${eighths}″`;
}

function spanOf(item: PlacedCabinet, wall: string, room: RoomData) {
  const start = wallRunOffset(item, wall, room);
  return { start, end: start + wallRunSpan(item, wall, room) };
}

function onLayer(item: PlacedCabinet, layer: "base" | "wall"): boolean {
  if (item.islandFace) return false;
  if (item.placement === "tall") return true;
  if (layer === "wall") return item.placement === "wall";
  if (item.placement === "base") return true;
  if (item.placement !== "appliance") return false;
  if (/^MW-|^HOOD-/i.test(item.masterCode ?? "")) return false;
  return (Number(item.mountBottom) || 0) < 20;
}

/** The refrigerator's own side clearance, between its end panel and the appliance. */
function isInsideFridgeClearance(left: PlacedCabinet, right: PlacedCabinet): boolean {
  return (isRefrigeratorEndPanel(left) && isRefrigerator(right))
    || (isRefrigeratorEndPanel(right) && isRefrigerator(left));
}

function closesAgainst(item: PlacedCabinet): boolean {
  if (isFillerItem(item)) return false;
  if (isRefrigeratorEndPanel(item)) return true;
  if (item.placement === "tall" && !isPanelItem(item)) return true;
  if (isRefrigerator(item)) return true;
  return item.placement === "appliance" && /^DW/i.test(item.masterCode ?? "");
}

function protectedFiller(item: PlacedCabinet): boolean {
  if (!isFillerItem(item)) return false;
  if (isBridgeHalfInchFiller(item)) return true;
  if (isRequiredBlindCornerFillerGroupId(item.fillerPieceGroupId)) return true;
  if (item.fillerTransitionKind === "front-miter-pair" || item.fillerTransitionKind === "angled-wedge" || item.fillerTransitionKind === "corner-provisional") return true;
  if (item.integratedWallBlindFiller === true) return true;
  return false;
}

function nextGap(
  placed: readonly PlacedCabinet[],
  room: RoomData,
  wall: string,
  layer: "base" | "wall",
  maxGap: number,
  skipped: ReadonlySet<string>,
): Gap | null {
  const items = placed
    .filter((item) => cabinetWall(item, room) === wall && onLayer(item, layer))
    .map((item) => ({ item, ...spanOf(item, wall, room) }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  for (let index = 0; index < items.length - 1; index += 1) {
    const left = items[index]!;
    const right = items[index + 1]!;
    const width = right.start - left.end;
    if (width < SEAM_MIN_IN || width > maxGap + COLLISION_EPSILON_IN) continue;
    if (isInsideFridgeClearance(left.item, right.item)) continue;
    if (layer === "wall" && (isRangeOrOven(left.item.masterCode, left.item.description) || isRangeOrOven(right.item.masterCode, right.item.description))) continue;
    const leftCloses = closesAgainst(left.item);
    const rightCloses = closesAgainst(right.item);
    if (!leftCloses && !rightCloses) continue;
    // A filler already standing in this opening is not a second seam.
    if (isFillerItem(left.item) && isFillerItem(right.item)) continue;
    if (skipped.has(`${left.end.toFixed(3)}:${width.toFixed(3)}`)) continue;
    return {
      wall,
      start: left.end,
      width,
      left: left.item,
      right: right.item,
      toward: rightCloses ? right.item : left.item,
    };
  }
  return null;
}

/** A wall filler stored from the floor up blocks the base seam underneath it. Lift it into the wall band. */
function liftFullHeightWallFillers(placed: PlacedCabinet[], gap: Gap, room: RoomData): PlacedCabinet[] {
  const neighbor = placed.find((item) => item.placement === "wall" && !isFillerItem(item) && !isPanelItem(item)
    && cabinetWall(item, room) === gap.wall && (item.mountBottom ?? 0) >= 40);
  const mountBottom = neighbor?.mountBottom ?? 54;
  const height = Number(neighbor?.height) > 0 ? Number(neighbor?.height) : 30;
  return placed.map((item) => {
    if (item.placement !== "wall" || !isFillerItem(item) || protectedFiller(item)) return item;
    if ((item.mountBottom ?? 0) > 10 || (Number(item.height) || 0) <= 40) return item;
    const span = spanOf(item, gap.wall, room);
    if (span.end <= gap.start + COLLISION_EPSILON_IN || span.start >= gap.start + gap.width - COLLISION_EPSILON_IN) return item;
    return { ...item, mountBottom, height };
  });
}

function closeOne(
  placed: PlacedCabinet[],
  gap: Gap,
  layer: "base" | "wall",
  input: {
    fillers: readonly CatalogFillerCandidate[];
    room: RoomData;
    styleId: number | null;
    makeUid: () => string;
  },
): { placed: PlacedCabinet[]; note: string } | null {
  const maxGap = autoDesignFillerMaxIn();
  const working = layer === "base" ? liftFullHeightWallFillers(placed, gap, input.room) : placed;
  // One board, not a sliver plus a second board: absorb a plain filler that already
  // touches this opening when the combined width is still one filler.
  let start = gap.start;
  let width = gap.width;
  const absorb = isFillerItem(gap.left) && !protectedFiller(gap.left) ? gap.left
    : isFillerItem(gap.right) && !protectedFiller(gap.right) ? gap.right
    : null;
  if (absorb && layer === (absorb.placement === "wall" ? "wall" : "base")) {
    const current = spanOf(absorb, gap.wall, input.room);
    const combined = (current.end - current.start) + gap.width;
    if (combined <= maxGap + COLLISION_EPSILON_IN) {
      start = Math.min(current.start, gap.start);
      width = combined;
    }
  }
  const owner = !isFillerItem(gap.left) && !closesAgainst(gap.left) ? gap.left
    : !isFillerItem(gap.right) && !closesAgainst(gap.right) ? gap.right
    : gap.toward;
  const piece = newFiller({
    wall: gap.wall, start, width, layer, owner,
    fillers: input.fillers, room: input.room, styleId: input.styleId, makeUid: input.makeUid,
  });
  if (!piece) return null;
  const rest = absorb ? working.filter((item) => item.uid !== absorb.uid) : working;
  const accepted = appendCollisionFreePlacements(rest, [piece], input.room);
  if (accepted.rejected.length > 0) return null;
  return { placed: accepted.placed, note: `${piece.masterCode} closes the ${formatGap(gap.width)} gap beside ${gap.toward.masterCode} on ${gap.wall}.` };
}

function newFiller(input: {
  wall: string;
  start: number;
  width: number;
  layer: "base" | "wall";
  owner: PlacedCabinet;
  fillers: readonly CatalogFillerCandidate[];
  room: RoomData;
  styleId: number | null;
  makeUid: () => string;
}): PlacedCabinet | null {
  const stock = catalogFillerForGap(input.fillers, input.width, input.layer);
  if (!stock) return null;
  const depth = input.layer === "wall" ? 12 : 24;
  const spot = wallPlacementAt(input.start, input.width, depth, input.wall as WallSide, input.room);
  if (!spot) return null;
  const ownerHeight = Number(input.owner.height);
  const height = input.layer === "wall"
    ? (Number.isFinite(ownerHeight) && ownerHeight > 0 && input.owner.placement === "wall" ? ownerHeight : 30)
    : (Number.isFinite(ownerHeight) && ownerHeight > 0 && input.owner.placement === "base" ? ownerHeight : 34.5);
  const mountBottom = input.layer === "wall"
    ? (input.owner.placement === "wall" && input.owner.mountBottom != null ? input.owner.mountBottom : 54)
    : 0;
  return {
    uid: input.makeUid(),
    cabinetId: stock.id,
    masterCode: stock.masterCode,
    description: fittedCatalogFillerDescription(stock, input.width),
    category: stock.category ?? "Filler",
    subCategory: stock.subCategory ?? "Filler",
    placement: input.layer,
    ...spot,
    width: input.width,
    nominalWidth: dim(stock.width, input.width),
    depth,
    height,
    mountBottom,
    styleId: input.owner.styleId ?? input.styleId,
    fillerBillingRole: "primary",
    fillerTotalWidth: input.width,
    fillerForCabinetUid: input.owner.uid,
    numberOfDoors: 0,
    numberOfDrawers: 0,
  } as PlacedCabinet;
}
