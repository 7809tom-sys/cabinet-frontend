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
 * The half inch between the refrigerator and its end panel is filled too. The
 * wall bridge board covers only the top of that slot, so the base (and the
 * band under the bridge board) would otherwise show the wall. A gap beside the
 * range or the over-range microwave is left to those passes. Nothing is added
 * at a bare wall end that does not touch the refrigerator.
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
  wallLength,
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
    const tucked = closeFridgeToWall(working, input, wall, Math.max(maxGap, 6));
    if (tucked) {
      working = tucked.placed;
      notes.push(tucked.note);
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

/**
 * The half inch between the refrigerator and its end panel is a real opening
 * in the 3D view. The wall bridge board covers only the top of that slot.
 * The base, and any upper band the bridge board does not reach, still need a
 * filler. Both run ends are the same case.
 */
function isFridgePanelSeam(left: PlacedCabinet, right: PlacedCabinet): boolean {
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

/**
 * A refrigerator that did not land flush with the wall still leaves an open
 * slot on that side. Fill it when it is small enough for one filler. A wall
 * end with no refrigerator is left alone.
 */
function closeFridgeToWall(
  placed: PlacedCabinet[],
  input: {
    fillers: readonly CatalogFillerCandidate[];
    room: RoomData;
    styleId: number | null;
    makeUid: () => string;
  },
  wall: string,
  fridgeGapMax: number,
): { placed: PlacedCabinet[]; note: string } | null {
  const floor = placed
    .filter((item) => cabinetWall(item, input.room) === wall && onLayer(item, "base") && !isFillerItem(item))
    .map((item) => ({ item, ...spanOf(item, wall, input.room) }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const fridge = floor.find((entry) => isRefrigerator(entry.item));
  if (!fridge) return null;
  const length = wallLength(wall, input.room);
  const openings: Array<{ start: number; width: number }> = [];
  const before = floor.filter((entry) => entry.end <= fridge.start + COLLISION_EPSILON_IN);
  if (before.length === 0 && fridge.start >= SEAM_MIN_IN && fridge.start <= fridgeGapMax + COLLISION_EPSILON_IN) {
    openings.push({ start: 0, width: fridge.start });
  }
  const after = floor.filter((entry) => entry.start >= fridge.end - COLLISION_EPSILON_IN);
  const tail = length - fridge.end;
  if (after.length === 0 && tail >= SEAM_MIN_IN && tail <= fridgeGapMax + COLLISION_EPSILON_IN) {
    openings.push({ start: fridge.end, width: tail });
  }
  let working = placed;
  let note = "";
  for (const opening of openings) {
    const piece = newFiller({
      wall, start: opening.start, width: opening.width, layer: "base", owner: fridge.item,
      placed: working, fillers: input.fillers, room: input.room, styleId: input.styleId, makeUid: input.makeUid,
    });
    if (!piece) continue;
    const accepted = appendCollisionFreePlacements(working, [piece], input.room);
    if (accepted.rejected.length > 0) continue;
    working = accepted.placed;
    note = `${piece.masterCode} closes the ${formatGap(opening.width)} gap between ${fridge.item.masterCode} and the wall on ${wall}.`;
  }
  return working === placed ? null : { placed: working, note };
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
    placed: working, fillers: input.fillers, room: input.room, styleId: input.styleId, makeUid: input.makeUid,
    fridgePanelSeam: isFridgePanelSeam(gap.left, gap.right),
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
  placed: readonly PlacedCabinet[];
  fillers: readonly CatalogFillerCandidate[];
  room: RoomData;
  styleId: number | null;
  makeUid: () => string;
  fridgePanelSeam?: boolean;
}): PlacedCabinet | null {
  const stock = catalogFillerForGap(input.fillers, input.width, input.layer);
  if (!stock) return null;
  const depth = input.layer === "wall" ? 12 : 24;
  const spot = wallPlacementAt(input.start, input.width, depth, input.wall as WallSide, input.room);
  if (!spot) return null;
  const ownerHeight = Number(input.owner.height);
  let height = input.layer === "wall"
    ? (Number.isFinite(ownerHeight) && ownerHeight > 0 && input.owner.placement === "wall" ? ownerHeight : 30)
    : (Number.isFinite(ownerHeight) && ownerHeight > 0 && input.owner.placement === "base" ? ownerHeight : 34.5);
  const mountBottom = input.layer === "wall"
    ? (input.owner.placement === "wall" && input.owner.mountBottom != null ? input.owner.mountBottom : 54)
    : 0;
  if (input.layer === "base" && input.fridgePanelSeam) {
    const panel = isRefrigeratorEndPanel(input.owner) ? input.owner : null;
    const panelHeight = Number(panel?.height) > 20 ? Number(panel?.height) : 84;
    const ceiling = input.placed.reduce((limit, item) => {
      if (cabinetWall(item, input.room) !== input.wall) return limit;
      if ((Number(item.mountBottom) || 0) <= 20) return limit;
      const span = spanOf(item, input.wall, input.room);
      if (span.end <= input.start + COLLISION_EPSILON_IN || span.start >= input.start + input.width - COLLISION_EPSILON_IN) return limit;
      return Math.min(limit, Number(item.mountBottom) || limit);
    }, panelHeight);
    if (ceiling >= 30) height = ceiling;
  }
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
    styleId: input.styleId,
    fillerBillingRole: "primary",
    fillerTotalWidth: input.width,
    fillerForCabinetUid: input.owner.uid,
    numberOfDoors: 0,
    numberOfDrawers: 0,
  } as PlacedCabinet;
}
