/**
 * "Add filler automatically" (Tom, Dec 24 2026): scan every wall of the current plan and seat the
 * fillers the standing Auto Design filler rules call for, without moving any existing piece.
 *
 *  - A filler-sized gap (1/2" to 6") between two pieces of the same row, including the gap between a
 *    run and the face of a corner cabinet seated on the perpendicular wall (Tom, Dec 20 2026:
 *    "FILLER MUST PUT IN THE GAP").
 *  - A dead 90-degree inside corner with no corner cabinet: a 3" filler on each leg, beside the open
 *    24" corner square, when that leg already stands back to 27".
 *  - A refrigerator, or a hinged-door base / tall pantry, standing off a square joined wall by a
 *    filler-sized gap: that gap is closed (3/4" minimum for a door cabinet), and the upper above a
 *    base wall filler gets a matching filler.
 *
 * Never: a filler beside a range, cooktop, oven, or over-range microwave / hood; a filler on an
 * exposed open end of a run; a 1/4" sliver; a duplicate of a filler already there; anything that
 * collides (every board goes through appendCollisionFreePlacements); a filler the person deleted.
 */
import {
  appendCollisionFreePlacements,
  cabinetWall,
  isCornerCabinet,
  isBaseBlindCorner,
  blindPullRange,
  placedCornerGeometryKind,
  isFillerItem,
  isOverRangeMicrowave,
  isPanelItem,
  isRangeHoodPlacement,
  isRangeOrCooktop,
  isRangeOrOven,
  isRefrigerator,
  placedFootprint,
  roomWallRunFrames,
  wallPlacementAt,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  STD,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
  type WallSide,
} from "./design";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { makeFiller } from "./autofill";
import { CORNER_GAP_FILLER_REASON_PREFIX, fillersOnExposedEnds } from "./autoDesignExposedFillerEnds";
import {
  WALL_CLEARANCE_FILLER_GROUP,
} from "./autoDesignWallClearanceFillers";
import { DEAD_CORNER_BASE_NOTE, DEAD_CORNER_FILLER_IN, DEAD_CORNER_SQUARE_IN } from "./autoDesignDeadCornerGuard";
import { isSuppressedFiller, type DeletedFillerRecord } from "./deletedFillerMemory";

export const AUTO_MISSING_FILLER_MIN_IN = 0.75;
export const AUTO_MISSING_FILLER_MAX_IN = 6;
export const AUTO_MISSING_FILLER_REASON_PREFIX = "Added by Add filler automatically";

const EPS = 0.06;

type Layer = "base" | "wall";
type End = "start" | "end";

export type MissingFillerKind = "seam" | "corner-gap" | "dead-corner" | "wall-clearance" | "upper-match";

export type AutoMissingFillersInput = {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings?: readonly WallOpening[];
  catalogFillers?: readonly CatalogFillerCandidate[];
  styleId?: number | null;
  makeUid: () => string;
  deletedFillers?: readonly DeletedFillerRecord[] | null;
};

export type AutoMissingFillersResult = {
  placed: PlacedCabinet[];
  added: PlacedCabinet[];
  kinds: MissingFillerKind[];
};

type Piece = { item: PlacedCabinet; start: number; end: number; cornerLeg: boolean };

const r3 = (n: number) => Math.round(n * 1000) / 1000;

function isUpperLevel(item: PlacedCabinet): boolean {
  if (item.placement === "wall") return true;
  if (isRangeHoodPlacement(item)) return true;
  return item.placement === "appliance" && (Number(item.mountBottom) || 0) > 30;
}

function inLayer(item: PlacedCabinet, layer: Layer): boolean {
  if (item.placement === "tall") return true;
  if (layer === "wall") return isUpperLevel(item);
  if (isUpperLevel(item)) return false;
  return item.placement === "base" || item.placement === "appliance";
}

function isCornerPiece(item: PlacedCabinet): boolean {
  if (isFillerItem(item) || isPanelItem(item)) return false;
  return isCornerCabinet(item.masterCode ?? "", item.description ?? undefined, item.cornerType ?? undefined) || Boolean(item.cornerType);
}

function isRangeLike(item: PlacedCabinet): boolean {
  if (isFillerItem(item) || isPanelItem(item)) return false;
  if (isRangeHoodPlacement(item) || isOverRangeMicrowave(item)) return true;
  if (item.overRangeMicrowaveBridge === true) return true;
  return isRangeOrCooktop(item) || isRangeOrOven(item.masterCode ?? "", item.description ?? "");
}

function spanOn(item: PlacedCabinet, wall: string, room: RoomData): { start: number; end: number } {
  const start = wallRunOffset(item, wall, room);
  return { start, end: start + wallRunSpan(item, wall, room) };
}

function wallOf(item: PlacedCabinet, room: RoomData): string | null {
  if (item.islandFace) return null;
  try {
    return cabinetWall(item, room) ?? null;
  } catch {
    return null;
  }
}

/** Pieces of one row on a wall, plus the leg a corner cabinet on the perpendicular wall reserves here. */
function rowPieces(placed: readonly PlacedCabinet[], room: RoomData, wall: string, layer: Layer): Piece[] {
  const frame = wallRunFrame(wall, room);
  if (!frame) return [];
  const out: Piece[] = [];
  for (const item of placed) {
    if (item.islandFace) continue;
    const own = wallOf(item, room);
    if (own === wall) {
      if (!inLayer(item, layer)) continue;
      const span = spanOn(item, wall, room);
      if (span.end - span.start <= 0.01) continue;
      out.push({ item, ...span, cornerLeg: false });
      continue;
    }
    // A corner cabinet seated on the perpendicular wall reserves its leg on this wall, measured
    // from the shared corner (same rule as freeSegmentsOnWall). A blind corner pulled off the
    // corner still reserves its full adjoining leg.
    if (!isCornerPiece(item) || !own) continue;
    if (layer === "wall" ? item.placement !== "wall" : item.placement === "wall") continue;
    const sourceFrame = wallRunFrame(own, room);
    if (!sourceFrame) continue;
    const source = spanOn(item, own, room);
    const tolerance = isBaseBlindCorner(item) ? Math.max(2, blindPullRange(item)?.max ?? 0) : 2;
    const atSourceStart = source.start <= tolerance;
    const atSourceEnd = source.end >= sourceFrame.length - tolerance;
    let reserved: { start: number; end: number } | null = null;
    for (const at of ["start", "end"] as End[]) {
      const join = wallRunJoinAt(frame, at, room);
      if (!join || join.frame.id !== sourceFrame.id) continue;
      const vertex = at === "start" ? frame.start : frame.end;
      const sharedIsSourceStart = Math.hypot(join.frame.start.x - vertex.x, join.frame.start.y - vertex.y) <= 0.01;
      if (!((sharedIsSourceStart && atSourceStart) || (!sharedIsSourceStart && atSourceEnd))) continue;
      const fp = placedFootprint(item);
      const kind = placedCornerGeometryKind(item);
      const leg = kind === "l-shape" ? Math.max(0, fp.w) : Math.min(fp.w, fp.d);
      reserved = at === "start" ? { start: 0, end: Math.min(frame.length, leg) } : { start: Math.max(0, frame.length - leg), end: frame.length };
    }
    if (reserved && reserved.end - reserved.start >= 1) out.push({ item, ...reserved, cornerLeg: true });
  }
  return out.sort((a, b) => a.start - b.start || a.end - b.end);
}

function openingBlocks(opening: WallOpening, layer: Layer): boolean {
  if (opening.kind === "window") return layer === "wall";
  return true;
}

function overlapsOpening(_room: RoomData, openings: readonly WallOpening[], wall: string, layer: Layer, start: number, end: number): boolean {
  return openings.some((o) => o.side === wall && openingBlocks(o, layer)
    && o.offset < end - EPS && o.offset + o.width > start + EPS);
}

function joinIsSquareWall(wall: string, end: End, room: RoomData): boolean {
  const frame = wallRunFrame(wall, room);
  if (!frame || frame.kind === "peninsula") return false;
  const join = wallRunJoinAt(frame, end, room);
  return Boolean(join && Math.abs(join.turnDeg - 90) <= 1 && join.frame.kind !== "peninsula");
}

function joinedWallId(wall: string, end: End, room: RoomData): string | null {
  const frame = wallRunFrame(wall, room);
  if (!frame) return null;
  const join = wallRunJoinAt(frame, end, room);
  return join ? join.frame.id : null;
}

/** Corner cabinet seated at this corner, on either leg. */
function cornerCabinetAtJoin(placed: readonly PlacedCabinet[], room: RoomData, wall: string, end: End): boolean {
  const frame = wallRunFrame(wall, room);
  if (!frame) return false;
  const other = joinedWallId(wall, end, room);
  return placed.some((item) => {
    if (!isCornerPiece(item) || item.islandFace || item.placement === "wall") return false;
    const own = wallOf(item, room);
    if (own !== wall && own !== other) return false;
    const f = wallRunFrame(own!, room);
    if (!f) return false;
    const span = spanOn(item, own!, room);
    const vertex = end === "start" ? frame.start : frame.end;
    const nearStart = Math.hypot(vertex.x - f.start.x, vertex.y - f.start.y) <= 1;
    return nearStart ? span.start <= 2 : span.end >= f.length - 2;
  });
}

function buildFiller(input: {
  width: number;
  layer: Layer | "tall";
  wall: string;
  start: number;
  room: RoomData;
  owner: PlacedCabinet | null;
  catalogFillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  uid: string;
  reason: string;
  groupId: string;
  continuousVertical?: boolean;
}): PlacedCabinet {
  const width = r3(input.width);
  const placementLayer = input.layer === "tall" ? "tall" : input.layer;
  const stock = catalogFillerForGap(input.catalogFillers, width, placementLayer)
    ?? (placementLayer === "tall" ? catalogFillerForGap(input.catalogFillers, width, "base") : null);
  const generic = makeFiller(width, input.layer === "wall" ? "wall" : "base") as unknown as Record<string, unknown>;
  const owner = input.owner;
  const depth = input.layer === "wall" ? STD.WALL_DEPTH : STD.BASE_DEPTH;
  const height = input.layer === "tall"
    ? Math.max(84, Number(owner?.height) || 0)
    : input.layer === "wall"
      ? Number(owner?.height) || STD.WALL_HEIGHT
      : STD.BASE_HEIGHT;
  const spot = wallPlacementAt(input.start, width, depth, input.wall as WallSide, input.room);
  return {
    ...generic,
    uid: input.uid,
    cabinetId: stock ? stock.id : 0,
    masterCode: stock ? stock.masterCode : generic.masterCode,
    description: stock ? fittedCatalogFillerDescription(stock, width) : generic.description,
    category: stock ? stock.category ?? "Filler" : generic.category,
    subCategory: stock ? stock.subCategory ?? "Filler" : "Filler",
    placement: input.layer,
    ...spot,
    wallId: spot.wallId ?? input.wall,
    wallOffset: spot.wallOffset ?? input.start,
    width,
    nominalWidth: stock ? Number(stock.width) || width : width,
    depth,
    height,
    ...(input.layer === "wall" ? { mountBottom: owner?.mountBottom ?? STD.WALL_MOUNT_BOTTOM } : { mountBottom: 0 }),
    styleId: owner?.styleId ?? input.styleId,
    numberOfDoors: 0,
    numberOfDrawers: 0,
    catalogImageUrl: stock?.catalogImageUrl ?? null,
    fillerPieceGroupId: input.groupId,
    fillerBillingRole: "primary",
    fillerTotalWidth: width,
    ...(owner ? { fillerForCabinetUid: owner.uid } : {}),
    ...(input.continuousVertical ? { fillerContinuousVertical: true, fillerMatchesFullOwnerEnvelope: true } : {}),
    autoPlacedReason: input.reason,
  } as unknown as PlacedCabinet;
}

export function addMissingFillersAutomatically(input: AutoMissingFillersInput): AutoMissingFillersResult {
  const { room } = input;
  const openings = input.openings ?? [];
  const catalogFillers = input.catalogFillers ?? [];
  const styleId = input.styleId ?? null;
  const originalUids = new Set(input.placed.map((item) => item.uid));
  let working: PlacedCabinet[] = [...input.placed];
  const added: PlacedCabinet[] = [];
  const kinds: MissingFillerKind[] = [];

  const walls = roomWallRunFrames(room).filter((frame) => frame.kind !== "peninsula").map((frame) => frame.id as string);

  const tryAdd = (filler: PlacedCabinet, kind: MissingFillerKind): boolean => {
    if (input.deletedFillers?.length && isSuppressedFiller(filler, input.deletedFillers, room)) return false;
    const accepted = appendCollisionFreePlacements(working, [filler], room);
    if (!accepted.placed.some((item) => item.uid === filler.uid)) return false;
    // Bans judged on the finished row: exposed open end, or beside the range assembly.
    const exposed = fillersOnExposedEnds(accepted.placed, room, openings).some((hit) => hit.filler.uid === filler.uid);
    if (exposed) return false;
    if (touchesRange(accepted.placed, room, filler)) return false;
    working = accepted.placed;
    added.push(filler);
    kinds.push(kind);
    return true;
  };

  const seat = (args: Parameters<typeof buildFiller>[0], kind: MissingFillerKind) => tryAdd(buildFiller(args), kind);

  // 1. Seams between two pieces of the same row, and gaps up to a perpendicular corner cabinet's face.
  for (const wall of walls) {
    for (const layer of ["base", "wall"] as Layer[]) {
      for (let guard = 0; guard < 24; guard += 1) {
        const row = rowPieces(working, room, wall, layer);
        let seatedOne = false;
        for (let i = 0; i < row.length - 1; i += 1) {
          const left = row[i]!;
          // Next piece that starts at or after this piece's end.
          let right: Piece | null = null;
          for (let j = i + 1; j < row.length; j += 1) {
            if (row[j]!.start >= left.end - EPS) { right = row[j]!; break; }
          }
          if (!right) continue;
          // Something else overlaps the space between them: not an open seam.
          const gapStart = left.end;
          const gapEnd = right.start;
          const gap = r3(gapEnd - gapStart);
          if (gap < AUTO_MISSING_FILLER_MIN_IN - 0.001 || gap > AUTO_MISSING_FILLER_MAX_IN + 0.001) continue;
          if (row.some((p) => p !== left && p !== right && p.start < gapEnd - EPS && p.end > gapStart + EPS)) continue;
          if (overlapsOpening(room, openings, wall, layer, gapStart, gapEnd)) continue;
          if (isRangeLike(left.item) || isRangeLike(right.item)) continue;
          const cornerGap = left.cornerLeg || right.cornerLeg;
          const owner = !isFillerItem(left.item) && !left.cornerLeg ? left.item : right.item;
          const ok = seat({
            width: gap, layer, wall, start: gapStart, room, owner, catalogFillers, styleId,
            uid: input.makeUid(),
            reason: cornerGap
              ? CORNER_GAP_FILLER_REASON_PREFIX + "): " + gap + "\" between " + left.item.masterCode + " and " + right.item.masterCode + "."
              : AUTO_MISSING_FILLER_REASON_PREFIX + ": " + gap + "\" seam between " + left.item.masterCode + " and " + right.item.masterCode + ".",
            groupId: "auto-missing-filler-" + wall + "-" + layer + "-" + r3(gapStart),
          }, cornerGap ? "corner-gap" : "seam");
          if (ok) { seatedOne = true; break; }
        }
        if (!seatedOne) break;
      }
    }
  }

  // 2. Dead 90-degree inside corners with no corner cabinet: 3" filler on each leg beside the open 24" square.
  for (const wall of walls) {
    const frame = wallRunFrame(wall, room)!;
    for (const end of ["start", "end"] as End[]) {
      if (!joinIsSquareWall(wall, end, room)) continue;
      if (cornerCabinetAtJoin(working, room, wall, end)) continue;
      const row = rowPieces(working, room, wall, "base").filter((p) => !p.cornerLeg);
      if (!row.length) continue;
      const first = end === "start" ? row[0]! : row[row.length - 1]!;
      const dist = end === "start" ? first.start - frame.runStart : frame.runEnd - first.end;
      const fillerStart = DEAD_CORNER_SQUARE_IN;
      const fillerEnd = DEAD_CORNER_SQUARE_IN + DEAD_CORNER_FILLER_IN;
      if (dist < fillerEnd - 0.1 || dist > fillerEnd + 0.5) continue;
      if (isRangeLike(first.item) || first.item.placement === "appliance") continue;
      // The other leg must also have a floor piece reaching into the corner zone, else this is an open end.
      const other = joinedWallId(wall, end, room);
      if (!other) continue;
      const vertex = end === "start" ? frame.start : frame.end;
      const otherFrame = wallRunFrame(other, room);
      if (!otherFrame) continue;
      const otherNearStart = Math.hypot(vertex.x - otherFrame.start.x, vertex.y - otherFrame.start.y) <= 1;
      const otherRow = rowPieces(working, room, other, "base").filter((p) => !p.cornerLeg);
      const otherReaches = otherRow.some((p) => {
        const d = otherNearStart ? p.start - otherFrame.runStart : otherFrame.runEnd - p.end;
        return d <= DEAD_CORNER_SQUARE_IN + DEAD_CORNER_FILLER_IN + 0.5;
      });
      if (!otherReaches) continue;
      const start = end === "start" ? frame.runStart + fillerStart : frame.runEnd - fillerEnd;
      const w = Math.min(DEAD_CORNER_FILLER_IN, r3(dist - DEAD_CORNER_SQUARE_IN));
      if (w < AUTO_MISSING_FILLER_MIN_IN) continue;
      const seatStart = end === "start" ? start : first.start - w;
      seat({
        width: w, layer: "base", wall, start: seatStart, room, owner: first.item, catalogFillers, styleId,
        uid: input.makeUid(),
        reason: DEAD_CORNER_BASE_NOTE,
        groupId: "auto-missing-dead-corner-" + wall + "-" + end,
      }, "dead-corner");
    }
  }

  // 3. A piece standing off a square joined wall by a filler-sized gap (3/4" to 6"): a refrigerator
  //    (3" rule), a hinged-door base or tall pantry (wall-side filler), a corner cabinet, or the end
  //    filler of a run that stops short of the wall. The gap is closed at its measured width.
  const baseWallFillers: Array<{ filler: PlacedCabinet; wall: string }> = [];
  for (const wall of walls) {
    const frame = wallRunFrame(wall, room)!;
    for (const layer of ["base", "wall"] as Layer[]) {
      for (const end of ["start", "end"] as End[]) {
        if (!joinIsSquareWall(wall, end, room)) continue;
        const row = rowPieces(working, room, wall, layer);
        if (!row.length) continue;
        const outer = end === "start"
          ? row.reduce((best, p) => (p.start < best.start ? p : best), row[0]!)
          : row.reduce((best, p) => (p.end > best.end ? p : best), row[0]!);
        const gap = r3(end === "start" ? outer.start - frame.runStart : frame.runEnd - outer.end);
        if (gap < AUTO_MISSING_FILLER_MIN_IN - 0.001 || gap > AUTO_MISSING_FILLER_MAX_IN + 0.001) continue;
        const piece = outer.item;
        if (outer.cornerLeg || isFillerItem(piece) || isRangeLike(piece)) continue;
        if (layer === "base" && piece.placement === "appliance" && !isRefrigerator(piece)) continue;
        const gapStart = end === "start" ? frame.runStart : outer.end;
        const gapEnd = end === "start" ? outer.start : frame.runEnd;
        if (overlapsOpening(room, openings, wall, layer, gapStart, gapEnd)) continue;
        const fridge = isRefrigerator(piece) || Boolean(piece.refrigeratorAssemblyRole);
        const tall = layer === "base" && (fridge || piece.placement === "tall");
        const uid = input.makeUid();
        const ok = seat({
          width: gap, layer: tall ? "tall" : layer, wall, start: gapStart, room, owner: piece, catalogFillers, styleId, uid,
          reason: AUTO_MISSING_FILLER_REASON_PREFIX + ": " + gap + "\" between the wall and " + piece.masterCode + ".",
          groupId: WALL_CLEARANCE_FILLER_GROUP + "-" + (fridge ? "fridge" : "door") + "-" + piece.uid + "-" + layer,
          continuousVertical: tall,
        }, "wall-clearance");
        if (ok && layer === "base" && !tall) {
          const filler = working.find((item) => item.uid === uid);
          if (filler) baseWallFillers.push({ filler, wall });
        }
      }
    }
  }

  // 3b. Matching upper above a base wall filler, when an upper stands beside that spot.
  for (const { filler, wall } of baseWallFillers) {
    const fs = spanOn(filler, wall, room);
    const width = r3(fs.end - fs.start);
    const uppers = rowPieces(working, room, wall, "wall").filter((p) => p.item.placement === "wall" && !isFillerItem(p.item) && !isPanelItem(p.item));
    const beside = uppers.find((p) => Math.abs(p.start - fs.end) <= 0.1 || Math.abs(p.end - fs.start) <= 0.1);
    if (!beside || isRangeLike(beside.item)) continue;
    const covered = rowPieces(working, room, wall, "wall").some((p) => p.start < fs.end - EPS && p.end > fs.start + EPS);
    if (covered) continue;
    seat({
      width, layer: "wall", wall, start: fs.start, room, owner: beside.item, catalogFillers, styleId, uid: input.makeUid(),
      reason: AUTO_MISSING_FILLER_REASON_PREFIX + ": matching upper filler above the base wall filler.",
      groupId: WALL_CLEARANCE_FILLER_GROUP + "-wall-match-" + filler.uid,
    }, "upper-match");
  }

  const finalAdded = working.filter((item) => !originalUids.has(item.uid));
  return { placed: working, added: finalAdded, kinds };
}

/** True when a filler stands directly beside a range / cooktop / oven or an over-range microwave / hood. */
function touchesRange(placed: readonly PlacedCabinet[], room: RoomData, filler: PlacedCabinet): boolean {
  const wall = wallOf(filler, room);
  if (!wall) return false;
  const fs = spanOn(filler, wall, room);
  const layer: Layer = filler.placement === "wall" ? "wall" : "base";
  return placed.some((item) => {
    if (item.uid === filler.uid || wallOf(item, room) !== wall || !isRangeLike(item)) return false;
    if (!inLayer(item, layer) && !(layer === "base" && item.placement === "appliance")) return false;
    const s = spanOn(item, wall, room);
    return Math.abs(s.end - fs.start) <= 0.6 || Math.abs(s.start - fs.end) <= 0.6;
  });
}

export function autoMissingFillersToast(count: number): string {
  if (count <= 0) return "No missing fillers found.";
  return count === 1 ? "Added 1 missing filler." : "Added " + count + " missing fillers.";
}
