/**
 * Rule 4: a vertical filler is ONE continuous piece, floor to the top of the highest
 * cabinet it stands beside — including a glass stacker or topper above that cabinet.
 * There is no seam at the 34½ inch base line, at the 54 inch upper line, or under a stacker.
 *
 * The Designer used to cut a base filler to the base box and hang a second board for the
 * uppers, which left two visible seams on the same elevation. This module owns the one
 * elevation contract every filler writer uses.
 */
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import {
  STD,
  isFillerItem,
  isRefrigerator,
  isRefrigeratorEndPanel,
  isStacker,
  placedHeight,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
} from "./design";

export type VerticalFillerSpec = {
  /** Bottom of the board, inches off the finished floor. */
  bottomIn: number;
  /** Top of the board. Never below the highest cabinet it finishes. */
  topIn: number;
  /** Stored board height (top - bottom), which is what the order and the elevation read. */
  heightIn: number;
  /** Why this top line was chosen, for the review list. */
  reason: "floor-to-upper-top" | "floor-to-stacker-top" | "floor-to-tall-top" | "floor-to-base-top";
};

/** Top of a cabinet including any glass stacker resting on it. */
export function cabinetTopWithTopper(item: PlacedCabinet, placed: readonly PlacedCabinet[]): number {
  const base = (Number(item.mountBottom) || 0) + placedHeight(item);
  const stackers = placed.filter((other) => other.stackedOnCabinetUid === item.uid);
  if (!stackers.length) return base;
  return Math.max(base, ...stackers.map((stacker) => (Number(stacker.mountBottom) || base) + placedHeight(stacker)));
}

/**
 * The single board that finishes a run beside `owner` (or the whole adjacent group when no
 * owner is given): from the floor to the highest cabinet top, stackers included.
 *
 * A filler that only touches base cabinets still reaches the top of the tallest cabinet in the
 * same vertical stack — this is why an 18 inch filler beside a B18 under a W1830 with a 12 inch
 * glass stacker runs to 96 inches as one piece.
 */
export function continuousVerticalFiller(input: {
  wallId: string;
  startIn: number;
  widthIn: number;
  placed: readonly PlacedCabinet[];
  room: RoomData;
  /** The cabinet the filler is fitted against. Its vertical stack sets the top line. */
  owner?: PlacedCabinet | null;
}): VerticalFillerSpec {
  const onWall = input.placed.filter((item) => (
    !item.islandFace
    && !isFillerItem(item)
    && !isRefrigeratorEndPanel(item)
    && !isRefrigerator(item)
    && (item.placement === "base" || item.placement === "wall" || item.placement === "tall"
      || (item.placement === "appliance" && !isRefrigerator(item)))
    && item.wallId != null
    && item.wallId === input.wallId
  ));
  // The vertical stack the board finishes: every cabinet on this wall whose plan span overlaps
  // the board, or the owner's span (an upper sits directly above the base it belongs to).
  const spans: Array<{ start: number; end: number }> = [{ start: input.startIn, end: input.startIn + input.widthIn }];
  if (input.owner && input.owner.wallId === input.wallId) {
    const ownerStart = wallRunOffset(input.owner, input.wallId, input.room);
    spans.push({ start: ownerStart, end: ownerStart + wallRunSpan(input.owner, input.wallId, input.room) });
  }
  const tolerance = 0.75;
  const touching = onWall.filter((item) => {
    const start = wallRunOffset(item, input.wallId, input.room);
    const end = start + wallRunSpan(item, input.wallId, input.room);
    return spans.some((span) => start < span.end + tolerance && end > span.start - tolerance);
  });
  if (!touching.length) {
    // Nothing beside it: a bare board from the floor to the base box top.
    return { bottomIn: 0, topIn: STD.BASE_HEIGHT, heightIn: STD.BASE_HEIGHT, reason: "floor-to-base-top" };
  }
  const tops = touching.map((item) => cabinetTopWithTopper(item, input.placed));
  const topIn = Math.round(Math.max(...tops) * 1000) / 1000;
  const hasTopper = touching.some((item) => input.placed.some((other) => other.stackedOnCabinetUid === item.uid))
    || touching.some((item) => isStacker(item));
  const hasTall = touching.some((item) => item.placement === "tall");
  const hasUpper = touching.some((item) => item.placement === "wall");
  const reason: VerticalFillerSpec["reason"] = hasTopper
    ? "floor-to-stacker-top"
    : hasTall
      ? "floor-to-tall-top"
      : hasUpper
        ? "floor-to-upper-top"
        : "floor-to-base-top";
  return { bottomIn: 0, topIn, heightIn: Math.round(topIn * 1000) / 1000, reason };
}

/**
 * Rewrites an installed filler so it is the one continuous board. Keeps the purchased SKU, the
 * finish and the group identity; only the elevation changes.
 */
export function asContinuousVerticalFiller(
  filler: PlacedCabinet,
  placed: readonly PlacedCabinet[],
  room: RoomData,
  owner?: PlacedCabinet | null,
): PlacedCabinet {
  if (!isFillerItem(filler) || filler.islandFace) return filler;
  const wallId = filler.wallId;
  if (!wallId) return filler;
  const spec = continuousVerticalFiller({
    wallId,
    startIn: wallRunOffset(filler, wallId, room),
    widthIn: wallRunSpan(filler, wallId, room),
    placed,
    room,
    owner,
  });
  if (
    filler.mountBottom === spec.bottomIn
    && Math.abs((Number(filler.height) || 0) - spec.heightIn) <= 1e-6
    && filler.fillerContinuousVertical === true
  ) return filler;
  return {
    ...filler,
    mountBottom: spec.bottomIn,
    height: spec.heightIn,
    nominalHeight: Math.max(Number(filler.nominalHeight) || 0, spec.heightIn),
    // The elevation must read the stored height exactly, not re-cut it to a base box.
    fillerMatchesFullOwnerEnvelope: true,
    fillerContinuousVertical: true,
  };
}

function underBridgeBoard(filler: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  const wallId = filler.wallId;
  if (!wallId) return false;
  const start = wallRunOffset(filler, wallId, room);
  const end = start + wallRunSpan(filler, wallId, room);
  return placed.some((item) => {
    if (item.uid === filler.uid || item.wallId !== wallId || !isBridgeAreaFiller(item)) return false;
    const itemStart = wallRunOffset(item, wallId, room);
    const itemEnd = itemStart + wallRunSpan(item, wallId, room);
    return itemStart < end - 0.05 && itemEnd > start + 0.05;
  });
}

/** Applies the one continuous-board contract to every filler on the plan. */
export function normalizeContinuousVerticalFillers(
  placed: readonly PlacedCabinet[],
  room: RoomData,
): { placed: PlacedCabinet[]; changed: boolean } {
  let changed = false;
  const next = placed.map((item) => {
    if (!isFillerItem(item) || item.islandFace) return item;
    // Rich's bridge rule: the bridge's 1/2" boards stay the bridge's own height; they are not full-height boards.
    if (isBridgeAreaFiller(item)) return item;
    // Tom, Dec 10 2026, 9:59 PM ET: "the base filler should only be 34.5 inch tall". A base
    // filler under one of the bridge's own 1/2" boards (the slot between the refrigerator and
    // its end panel) stays a 34.5" board; it is never stretched up into that board.
    if (item.placement === "base" && underBridgeBoard(item, placed, room)) return item;
    const owner = item.fillerForCabinetUid
      ? placed.find((candidate) => candidate.uid === item.fillerForCabinetUid) ?? null
      : null;
    const updated = asContinuousVerticalFiller(item, placed, room, owner);
    if (updated !== item) changed = true;
    return updated;
  });
  return { placed: changed ? next : [...placed], changed };
}


/**
 * Tom, Dec 16 2026 (front wall, 144"): a base filler stretched into a floor-to-upper-top board
 * when nothing full height stands beside it is re-cut to 34.5" by the Designer
 * (normalizeInstalledFillersToAdjacentCabinets, owner = the base it is fitted to), and every
 * upper pass skips it because it is "full height". The upper band over it was left blank.
 * A run never keeps a blank spot, so before the upper filler match a continuous base filler
 * with no tall cabinet, refrigerator or panel beside it goes back to a 34.5" base board; the
 * matching upper filler (matchUpperFillersToBaseFillers) then closes the band above it.
 */
export function dropFullHeightWhenNothingTallBeside(
  placed: readonly PlacedCabinet[],
  room: RoomData,
): { placed: PlacedCabinet[]; dropped: PlacedCabinet[] } {
  const dropped: PlacedCabinet[] = [];
  const next = placed.map((item) => {
    if (!isFillerItem(item) || item.islandFace || item.placement !== "base") return item;
    if (item.fillerContinuousVertical !== true || isBridgeAreaFiller(item)) return item;
    if ((Number(item.height) || 0) <= STD.BASE_HEIGHT + 1.5) return item;
    const wallId = item.wallId;
    if (!wallId) return item;
    const start = wallRunOffset(item, wallId, room);
    const end = start + wallRunSpan(item, wallId, room);
    const tallBeside = placed.some((other) => {
      if (other.uid === item.uid || other.islandFace || other.wallId !== wallId) return false;
      const tall = other.placement === "tall" || isRefrigerator(other) || isRefrigeratorEndPanel(other)
        || Boolean(other.refrigeratorAssemblyId) || isStacker(other)
        || ((Number(other.mountBottom) || 0) < 1 && (Number(other.height) || 0) > STD.BASE_HEIGHT + 1.5 && !isFillerItem(other));
      if (!tall) return false;
      const otherStart = wallRunOffset(other, wallId, room);
      const otherEnd = otherStart + wallRunSpan(other, wallId, room);
      return otherStart < end + 0.1 && otherEnd > start - 0.1;
    });
    const owner = item.fillerForCabinetUid ? placed.find((other) => other.uid === item.fillerForCabinetUid) : undefined;
    if (tallBeside || (owner && (owner.placement === "tall" || isRefrigerator(owner)))) return item;
    const cut: PlacedCabinet = {
      ...item,
      mountBottom: 0,
      height: STD.BASE_HEIGHT,
      fillerContinuousVertical: false,
      fillerMatchesFullOwnerEnvelope: false,
    };
    dropped.push(cut);
    return cut;
  });
  return { placed: next, dropped };
}
