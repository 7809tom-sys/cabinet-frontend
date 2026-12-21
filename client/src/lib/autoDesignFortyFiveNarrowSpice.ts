/**
 * 45° angled wall with 6″–9″ usable base width (Tom, Dec 19 2026).
 *
 * A short 45° angled wall between two 45° corners (a 24″ corner cut is 33 15/16″
 * long) keeps the two 12⅝″ base corner setbacks, which leaves 6″–9″ of usable
 * base width. That is under the 9″ minimum base, so the wall stayed blank and
 * the matching upper over it was dropped as a stray: a visible blank corner
 * before the next cabinet (e.g. the oven cabinet on the right wall).
 *
 * Rule: seat the line's 6″ spice pull-out (SPB6) centered on that angled wall,
 * keep the matching upper above it, and close both 45° corners with the line's
 * own angled filler pairs. When the run on the neighbouring wall was packed into
 * the corner (past its 45° setback) and blocks the spice pull-out, that plain
 * base / upper is brought back to its 45° setback: slid when the slack is on
 * its far side, otherwise swapped for the widest stocked plain cabinet of its
 * family that fits between the setback and the next fixed piece. Anchored
 * pieces (sink, range, tall, fridge, panels) are never moved.
 */
import {
  cabinetPlacementCollisionDetail,
  cabinetWall,
  dim,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isSinkBaseCabinet,
  wallLength,
  wallPlacementAt,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";
import { fortyFiveCornerSeat } from "./autoDesignFortyFiveCornerSeat";
import { repairMissingAngledWallFillers } from "./angledWallFiller";
import { closeAutoDesignAngledUpperCorners } from "./autoDesignAngledUpperCorners";
import type { CatalogFillerCandidate } from "./catalogFiller";

const EPS = 0.05;
/** Narrowest usable base span that takes the 6″ spice pull-out. */
export const FORTY_FIVE_SPICE_MIN_USABLE_IN = 6;
/** At 9″ and wider the ordinary 9″ minimum base applies. */
export const FORTY_FIVE_SPICE_MAX_USABLE_IN = 9;

export type FortyFiveNarrowSpiceResult = { placed: PlacedCabinet[]; notes: string[] };

function widthOf(row: { width?: string | number | null }): number {
  return dim(row.width == null ? null : String(row.width), 0);
}

function spanOf(item: PlacedCabinet, wallId: string, room: RoomData) {
  const start = wallRunOffset(item, wallId, room);
  return { start, end: start + wallRunSpan(item, wallId, room) };
}

function onWall(placed: readonly PlacedCabinet[], wallId: string, room: RoomData) {
  return placed.filter((item) => !item.islandFace && (item.wallId === wallId || cabinetWall(item, room) === wallId));
}

function text(row: { masterCode?: string | null; description?: string | null; subCategory?: string | null }) {
  return [row.masterCode ?? "", row.description ?? "", row.subCategory ?? ""].join(" ");
}

/** The line's 6″ spice / pull-out base. */
function spicePullOut(catalog: readonly DesignCabinet[]): DesignCabinet | null {
  const rows = catalog.filter((row) => row.id > 0 && (row.placement === "base" || !row.placement)
    && Math.abs(widthOf(row) - 6) <= EPS && /spice|pull[- ]?out/i.test(text(row))
    && !/filler|panel/i.test(text(row)));
  return rows.sort((a, b) => (a.masterCode ?? "").localeCompare(b.masterCode ?? "", undefined, { numeric: true }))[0] ?? null;
}

function plainBaseRow(row: DesignCabinet): boolean {
  return (row.placement === "base" || !row.placement) && /^B\d{1,2}$/.test(row.masterCode ?? "")
    && !isCornerCabinet(row.masterCode, row.description) && !isSinkBaseCabinet(row);
}

function plainUpperRow(row: DesignCabinet): boolean {
  return row.placement === "wall" && /^W-?\d/.test(row.masterCode ?? "")
    && !/filler|scribe|panel|hood|bridge|glass|GD|stacker/i.test(text(row))
    && !isCornerCabinet(row.masterCode, row.description);
}

function relocate(item: PlacedCabinet, wallId: string, start: number, width: number, room: RoomData): PlacedCabinet {
  const depth = Number(item.depth) || (item.placement === "wall" ? 12 : 24);
  const spot = wallPlacementAt(start, width, depth, wallId as WallSide, room, item.peninsulaSide);
  return { ...item, ...spot, width, rotation: spot.rotation };
}

function collides(candidate: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  return placed.some((other) => other.uid !== candidate.uid && !other.islandFace
    && cabinetPlacementCollisionDetail(candidate, [other], room) != null);
}

/**
 * Bring the plain run cabinet on the neighbouring wall back out of the 45°
 * corner at that wall end. Returns the placed list (unchanged when nothing
 * invades) or null when the invading piece is anchored / cannot be re-seated.
 */
function clearNeighborCorner(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  neighborWallId: string;
  at: "start" | "end";
  layer: "base" | "wall";
  baseCatalog: readonly DesignCabinet[];
  wallCatalog: readonly DesignCabinet[];
  notes: string[];
}): PlacedCabinet[] | null {
  const { room, neighborWallId, at, layer } = input;
  const seat = fortyFiveCornerSeat(room, neighborWallId, at, layer);
  if (!seat) return input.placed;
  const wallLen = wallLength(neighborWallId as WallSide, room);
  const setback = seat.cabinetSetbackIn;
  const items = onWall(input.placed, neighborWallId, room)
    .filter((item) => (item.placement as string) === layer || (item.placement as string) === "tall"
      || (layer === "base" && item.placement === "appliance")
      || isFillerItem(item) || isPanelItem(item))
    .map((item) => ({ item, ...spanOf(item, neighborWallId, room) }));
  const gapToCorner = (s: { start: number; end: number }) => (at === "start" ? s.start : wallLen - s.end);
  const byCorner = items
    .filter((s) => gapToCorner(s) >= -0.5)
    .sort((a, b) => gapToCorner(a) - gapToCorner(b));
  const invadingFillerUids = new Set(
    byCorner
      .filter((s) => isFillerItem(s.item) && !isPanelItem(s.item) && s.item.fillerTransitionKind !== "front-miter-pair" && gapToCorner(s) < setback - EPS)
      .map((s) => s.item.uid)
  );
  const nonInvading = byCorner.filter((s) => !invadingFillerUids.has(s.item.uid));
  const target = nonInvading[0];
  if (!target) return invadingFillerUids.size > 0 ? input.placed.filter((p) => !invadingFillerUids.has(p.uid)) : input.placed;
  if (gapToCorner(target) >= setback - EPS) {
    return invadingFillerUids.size > 0 ? input.placed.filter((p) => !invadingFillerUids.has(p.uid)) : input.placed;
  }
  const cab = target.item;
  // If the neighbour already clears the 45° front miter plus minimum 0.5" filler cut, no move is needed.
  if (gapToCorner(target) >= seat.frontMiterIn + 0.5 - EPS) {
    return invadingFillerUids.size > 0 ? input.placed.filter((p) => !invadingFillerUids.has(p.uid)) : input.placed;
  }
  const plain = layer === "base"
    ? cab.placement === "base" && /^(?:B|BT|3DB|2DB)\d/.test(cab.masterCode ?? "") && !isSinkBaseCabinet(cab)
      && !isCornerCabinet(cab.masterCode, cab.description) && !isFillerItem(cab) && !isPanelItem(cab)
    : cab.placement === "wall" && !isFillerItem(cab) && !isPanelItem(cab) && !cab.overRangeMicrowaveBridge
      && !cab.refrigeratorAssemblyRole && !/bridge/i.test(text(cab));
  if (!plain) return null;
  const width = target.end - target.start;
  const inward = byCorner
    .filter((s) => s.item.uid !== cab.uid)
    .filter((s) => (at === "start" ? s.start >= target!.end - EPS : s.end <= target!.start + EPS))
    .sort((a, b) => (at === "start" ? a.start - b.start : b.end - a.end))[0];
  const limit = inward ? (at === "start" ? inward.start : inward.end) : (at === "start" ? wallLen : 0);
  const available = at === "start" ? limit - setback : (wallLen - setback) - limit;
  let nextWidth = width;
  let row: DesignCabinet | null = null;
  if (available + EPS < width) {
    const catalog = layer === "base" ? input.baseCatalog : input.wallCatalog;
    const height = Number(cab.height) || 0;
    const rows = catalog.filter((r) => r.id > 0 && (layer === "base" ? plainBaseRow(r) : plainUpperRow(r))
      && widthOf(r) < width - EPS && widthOf(r) <= available + EPS && widthOf(r) >= 9 - EPS
      && (layer === "base" || !height || Math.abs(dim(r.height, height) - height) <= 0.5))
      .sort((a, b) => widthOf(b) - widthOf(a) || a.masterCode.localeCompare(b.masterCode));
    row = rows[0] ?? null;
    if (!row) return null;
    nextWidth = widthOf(row);
  }
  // Seat flush against the inward neighbour so the run stays continuous there.
  const nextStart = at === "start" ? limit - nextWidth : limit;
  if (at === "start" ? nextStart < setback - EPS : nextStart + nextWidth > wallLen - setback + EPS) return null;
  let moved = relocate(cab, neighborWallId, nextStart, nextWidth, room);
  if (row) {
    moved = {
      ...moved, cabinetId: row.id, masterCode: row.masterCode, description: row.description,
      category: row.category, subCategory: row.subCategory,
      numberOfDoors: row.numberOfDoors ?? cab.numberOfDoors, numberOfDrawers: row.numberOfDrawers ?? cab.numberOfDrawers,
      catalogImageUrl: row.catalogImageUrl ?? cab.catalogImageUrl ?? null,
    } as PlacedCabinet;
  }
  const others = input.placed.filter((item) => item.uid !== cab.uid && !invadingFillerUids.has(item.uid));
  if (collides(moved, others, room)) return null;
  input.notes.push(row
    ? cab.masterCode + " on " + neighborWallId + " became " + row.masterCode + " and sits back at the 45° corner setback, so the 6″ spice pull-out fits on the angled wall and the run stays closed toward " + (inward?.item.masterCode ?? "the next cabinet") + "."
    : cab.masterCode + " on " + neighborWallId + " slid back to the 45° corner setback, so the 6″ spice pull-out fits on the angled wall.");
  const order = new Map(input.placed.map((p, i) => [p.uid, i]));
  return others.concat([moved]).sort((a, b) => (order.get(a.uid) ?? 1e9) - (order.get(b.uid) ?? 1e9));
}

export function seatFortyFiveNarrowSpicePullOut(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  baseCatalog: readonly DesignCabinet[];
  wallCatalog: readonly DesignCabinet[];
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  wallHeightIn?: number | null;
}): FortyFiveNarrowSpiceResult {
  const { room } = input;
  const notes: string[] = [];
  let working = [...input.placed];
  if (!room.customWalls?.length) return { placed: working, notes };
  for (const wall of room.customWalls) {
    const wallId = wall.id;
    const frame = wallRunFrame(wallId, room);
    if (!frame || frame.kind === "peninsula") continue;
    const startSeat = fortyFiveCornerSeat(room, wallId, "start", "base");
    const endSeat = fortyFiveCornerSeat(room, wallId, "end", "base");
    if (!startSeat || !endSeat) continue;
    const wallLen = frame.length;
    const usableStart = startSeat.cabinetSetbackIn;
    const usableEnd = wallLen - endSeat.cabinetSetbackIn;
    const usable = usableEnd - usableStart;
    const betweenFrontMiters = wallLen - startSeat.frontMiterIn - endSeat.frontMiterIn;
    const fitsWithTrimmedFillers = betweenFrontMiters >= FORTY_FIVE_SPICE_MIN_USABLE_IN + 4.0 - EPS;
    if ((!fitsWithTrimmedFillers && usable < FORTY_FIVE_SPICE_MIN_USABLE_IN - EPS) || usable >= FORTY_FIVE_SPICE_MAX_USABLE_IN - EPS) continue;
    const occupied = onWall(working, wallId, room).some((item) => (item.placement === "base" || item.placement === "tall")
      && !isFillerItem(item) && !isPanelItem(item));
    if (occupied) continue;
    const spice = spicePullOut(input.baseCatalog);
    if (!spice) continue;
    const before = working;
    const beforeNotes = notes.length;
    let ok = true;
    for (const layer of ["base", "wall"] as const) {
      for (const seat of [startSeat, endSeat]) {
        const nStart = fortyFiveCornerSeat(room, seat.neighborWallId, "start", "base");
        const neighborAt: "start" | "end" = nStart && nStart.neighborWallId === wallId ? "start" : "end";
        const cleared = clearNeighborCorner({
          placed: working, room, neighborWallId: seat.neighborWallId, at: neighborAt, layer,
          baseCatalog: input.baseCatalog, wallCatalog: input.wallCatalog, notes,
        });
        if (!cleared) { ok = false; break; }
        working = cleared;
      }
      if (!ok) break;
    }
    if (!ok) { working = before; notes.length = beforeNotes; continue; }
    const spiceWidth = widthOf(spice);
    const spiceStart = (usableStart + usableEnd) / 2 - spiceWidth / 2;
    const depth = dim(spice.depth, 24);
    const spot = wallPlacementAt(spiceStart, spiceWidth, depth, wallId as WallSide, room);
    if (!spot) { working = before; notes.length = beforeNotes; continue; }
    const spiceItem = {
      uid: input.makeUid(), cabinetId: spice.id, masterCode: spice.masterCode, description: spice.description,
      category: spice.category, subCategory: spice.subCategory, placement: "base",
      ...spot, width: spiceWidth, depth, height: dim(spice.height, 34.5), styleId: input.styleId,
      numberOfDoors: spice.numberOfDoors ?? 0, numberOfDrawers: spice.numberOfDrawers ?? 0,
      catalogImageUrl: spice.catalogImageUrl ?? null,
    } as PlacedCabinet;
    if (collides(spiceItem, working, room)) { working = before; notes.length = beforeNotes; continue; }
    working = [...working, spiceItem];
    notes.push(spice.masterCode + " seated on the 45° angled wall " + wallId + ": " + usable.toFixed(2)
      + "″ usable between the two 45° corner setbacks is under the 9″ minimum base, so the 6″ spice pull-out fills it (Tom, Dec 19 2026).");
    const hasUpper = onWall(working, wallId, room).some((item) => item.placement === "wall" && !isFillerItem(item));
    const runHasUppers = working.some((item) => item.placement === "wall" && !isFillerItem(item));
    if (!hasUpper && runHasUppers) {
      const uStartSeat = fortyFiveCornerSeat(room, wallId, "start", "wall");
      const uEndSeat = fortyFiveCornerSeat(room, wallId, "end", "wall");
      const uStart = uStartSeat?.cabinetSetbackIn ?? usableStart;
      const uEnd = wallLen - (uEndSeat?.cabinetSetbackIn ?? endSeat.cabinetSetbackIn);
      const height = input.wallHeightIn ?? 30;
      const rows = input.wallCatalog.filter((row) => row.id > 0 && plainUpperRow(row) && widthOf(row) >= 9 - EPS
        && widthOf(row) <= uEnd - uStart + EPS && Math.abs(dim(row.height, height) - height) <= 0.5)
        .sort((a, b) => widthOf(b) - widthOf(a) || a.masterCode.localeCompare(b.masterCode));
      for (const row of rows) {
        const w = widthOf(row);
        const start = (uStart + uEnd) / 2 - w / 2;
        const d = dim(row.depth, 12);
        const s = wallPlacementAt(start, w, d, wallId as WallSide, room);
        if (!s) continue;
        const upper = {
          uid: input.makeUid(), cabinetId: row.id, masterCode: row.masterCode, description: row.description,
          category: row.category, subCategory: row.subCategory, placement: "wall",
          ...s, width: w, depth: d, height: dim(row.height, height), mountBottom: 54, styleId: input.styleId,
          numberOfDoors: row.numberOfDoors ?? 1, numberOfDrawers: row.numberOfDrawers ?? 0,
          catalogImageUrl: row.catalogImageUrl ?? null,
        } as PlacedCabinet;
        if (collides(upper, working, room)) continue;
        working = [...working, upper];
        notes.push(row.masterCode + " kept above " + spice.masterCode + " on the 45° angled wall " + wallId + ", so the upper run connects through the corner.");
        break;
      }
    }
    const closedUppers = closeAutoDesignAngledUpperCorners({ placed: working, room, wallCatalog: input.wallCatalog, fillers: input.fillers });
    working = closedUppers.placed;
    notes.push(...closedUppers.notes);
    working = repairMissingAngledWallFillers(working, room, input.fillers, input.makeUid, input.styleId).placed;
  }
  return { placed: working, notes };
}
