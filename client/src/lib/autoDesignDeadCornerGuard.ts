/**
 * AD-86 — dead 90° corner guard (Tom, Dec 24 2026).
 *
 * Tier 1 hard invariant: "no matter if a person puts the wrong information on the auto design,
 * it will never put a cabinet in a corner that doesn't belong in a corner."
 *
 * When an inside 90° corner has no corner base cabinet (the corner decision was blocked, e.g. a
 * dishwasher too close), the 24″ corner square stays empty and each leg must stop 27″ from the
 * corner: the 24″ square plus the line's own 3″ door-clearance filler. Later passes (minimum
 * filler, leftover fill) could still slide or widen a straight base into that square, so the two
 * legs' doors and drawers met in the corner with no filler.
 *
 * This final pass runs after every fill and slide pass. For every inside 90° corner without a
 * corner base, every floor piece on each leg that reaches into the 27″ footprint is pulled back
 * to 27″ (a straight base is swapped for the same family's stock width that ends at 27″, keeping
 * its far edge), and the 3″ base filler is seated at 24″–27″. A leg that cannot give up the space
 * (an appliance, sink base, tall unit or panel inside the footprint) keeps its piece out of the
 * square where possible and gets a plain-language review warning with a suggested wall and
 * measurement.
 */
import { catalogFillerForGap, type CatalogFillerCandidate } from "./catalogFiller";
import {
  STD,
  cabinetWall,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  isSinkBaseCabinet,
  placedFootprint,
  wallPlacementAt,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";
import { fortyFiveCornerSeat } from "./autoDesignFortyFiveCornerSeat";
import { isDishwasherItem } from "./dishwasherPanelRule";
import type { DesignerReviewFinding } from "./designerReviewFindings";

export const DEAD_CORNER_SQUARE_IN = STD.BASE_DEPTH;
export const DEAD_CORNER_FILLER_IN = 3;
export const DEAD_CORNER_FOOTPRINT_IN = DEAD_CORNER_SQUARE_IN + DEAD_CORNER_FILLER_IN;
const EPS = 0.06;
const MIN_BASE_IN = 9;

export const DEAD_CORNER_BASE_NOTE =
  `Dead corner: 3" filler beside the open 24" corner square (no corner cabinet fit here); keeps the doors and drawers on the two legs from hitting each other.`;

type CatalogRow = {
  id: number;
  masterCode: string;
  description?: string | null;
  width?: string | number | null;
  height?: string | number | null;
  depth?: string | number | null;
  category?: string | null;
  subCategory?: string | null;
};

export type DeadCornerGuardInput = {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  runWalls: readonly string[];
  baseCatalog: readonly CatalogRow[];
  catalogFillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId?: number | null;
  wallLabelOf?: (wallId: string) => string | null | undefined;
};

export type DeadCornerGuardResult = {
  placed: PlacedCabinet[];
  notes: string[];
  warnings: string[];
  findings: DesignerReviewFinding[];
  changed: boolean;
};

type Leg = { wallId: string; atStart: boolean; frame: NonNullable<ReturnType<typeof wallRunFrame>> };

function isCornerItem(p: PlacedCabinet): boolean {
  return isCornerCabinet(p.masterCode, p.description ?? undefined, p.cornerType);
}

function isFloorPiece(p: PlacedCabinet): boolean {
  if (p.placement === "wall") return false;
  if (p.placement === "appliance" && (Number(p.mountBottom) || 0) > 30) return false;
  return true;
}

/** Span of a piece on a wall, including a corner cabinet seated on the perpendicular leg. */
function spanOnWall(p: PlacedCabinet, wallId: string, room: RoomData): { start: number; end: number } | null {
  const own = cabinetWall(p, room);
  if (own === wallId) {
    const start = wallRunOffset(p, wallId, room);
    const width = wallRunSpan(p, wallId, room);
    if (width <= 0.01) return null;
    return { start, end: start + width };
  }
  if (!isCornerItem(p) || p.placement === "wall") return null;
  const frame = wallRunFrame(wallId, room);
  if (!frame) return null;
  const fp = placedFootprint(p);
  const pts = [
    { x: p.x, y: p.y }, { x: p.x + fp.w, y: p.y }, { x: p.x, y: p.y + fp.d }, { x: p.x + fp.w, y: p.y + fp.d },
  ];
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of pts) {
    const along = (c.x - frame.start.x) * frame.tangent.x + (c.y - frame.start.y) * frame.tangent.y;
    lo = Math.min(lo, along);
    hi = Math.max(hi, along);
  }
  const start = Math.max(frame.runStart, lo);
  const end = Math.min(frame.runEnd, hi);
  if (end - start < 1) return null;
  return { start, end };
}

/** Distance from the corner vertex to the piece edge nearest the corner, and to its far edge. */
function fromCorner(leg: Leg, span: { start: number; end: number }): { near: number; far: number } {
  return leg.atStart
    ? { near: span.start - leg.frame.runStart, far: span.end - leg.frame.runStart }
    : { near: leg.frame.runEnd - span.end, far: leg.frame.runEnd - span.start };
}

function insideCornerCorners(room: RoomData, runWalls: readonly string[]): Array<{ label: string; legs: [Leg, Leg] }> {
  const corners: Array<{ label: string; legs: [Leg, Leg] }> = [];
  const seen = new Set<string>();
  for (const wallId of runWalls) {
    const frame = wallRunFrame(wallId, room);
    if (!frame || frame.kind === "peninsula") continue;
    for (const at of ["start", "end"] as const) {
      if (fortyFiveCornerSeat(room, wallId, at, "base", { neighborWallIds: runWalls }) != null) continue;
      const join = wallRunJoinAt(frame, at, room);
      if (!join || Math.abs(Math.abs(join.turnDeg) - 90) > 0.5) continue;
      if (!runWalls.includes(join.frame.id)) continue;
      const other = join.frame;
      const vertex = at === "start" ? frame.start : frame.end;
      const otherAtStart = Math.hypot(other.start.x - vertex.x, other.start.y - vertex.y) <= 0.01;
      const key = [wallId, other.id].sort().join("|") + `@${Math.round(vertex.x)},${Math.round(vertex.y)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      corners.push({
        label: `${wallId}/${other.id}`,
        legs: [
          { wallId, atStart: at === "start", frame },
          { wallId: other.id, atStart: otherAtStart, frame: other },
        ],
      });
    }
  }
  return corners;
}

function familyOf(code: string): string | null {
  return (code.toUpperCase().replace(/[^A-Z0-9]/g, "").match(/^(\d*[A-Z]+)\d/)?.[1] ?? null);
}

function isStraightBase(p: PlacedCabinet): boolean {
  if (p.placement !== "base") return false;
  if (isCornerItem(p) || isFillerItem(p) || isPanelItem(p)) return false;
  if (isSinkBaseCabinet(p)) return false;
  if (p.refrigeratorAssemblyRole || p.refrigeratorAssemblyId) return false;
  return true;
}

function isApplianceLike(p: PlacedCabinet): boolean {
  return p.placement === "appliance" || isRefrigerator(p) || isRangeOrOven(p.masterCode, p.description) || isDishwasherItem(p);
}

function plainName(p: PlacedCabinet): string {
  if (isRefrigerator(p)) return "refrigerator";
  if (isRangeOrOven(p.masterCode, p.description)) return "range";
  if (isDishwasherItem(p)) return "dishwasher";
  if (isSinkBaseCabinet(p)) return "sink base";
  return p.masterCode;
}

export function enforceDeadCornerGuard(input: DeadCornerGuardInput): DeadCornerGuardResult {
  const { room } = input;
  let placed = [...input.placed];
  const notes: string[] = [];
  const warnings: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  let changed = false;
  const label = (wallId: string) => input.wallLabelOf?.(wallId) ?? wallId;
  const fillerRow = catalogFillerForGap(input.catalogFillers, DEAD_CORNER_FILLER_IN, "base");

  // AD-90: an Auto Design peninsula cabinet never belongs to a perimeter leg, even when the
  // caller's room does not carry the peninsula runs (then cabinetWall falls back to geometry).
  const onPeninsulaRun = (p: PlacedCabinet) => typeof p.wallId === "string"
    && (p.wallId.startsWith("auto-peninsula") || wallRunFrame(p.wallId, room)?.kind === "peninsula");
  const legPieces = (leg: Leg) => placed
    .filter((p) => isFloorPiece(p) && !onPeninsulaRun(p) && cabinetWall(p, room) === leg.wallId)
    .map((p) => {
      const start = wallRunOffset(p, leg.wallId, room);
      return { item: p, start, end: start + wallRunSpan(p, leg.wallId, room) };
    })
    .filter((s) => s.end - s.start > 0.01);

  const hasCornerBase = (legs: [Leg, Leg]) => legs.some((leg) => placed.some((p) => {
    if (p.placement === "wall" || !isCornerItem(p)) return false;
    // The corner cabinet must stand at THIS corner's vertex (the other end of a leg is a different corner).
    const vertex = leg.atStart ? leg.frame.start : leg.frame.end;
    const fp0 = placedFootprint(p);
    const nearVertex = vertex.x >= p.x - 1.5 && vertex.x <= p.x + fp0.w + 1.5 && vertex.y >= p.y - 1.5 && vertex.y <= p.y + fp0.d + 1.5;
    if (!nearVertex) return false;
    const span = spanOnWall(p, leg.wallId, room);
    if (!span) return false;
    const d = fromCorner(leg, span);
    return d.near < DEAD_CORNER_SQUARE_IN - 1;
  }));

  /** Suggest another run wall with room for the item, and the measurement (center) on it. */
  const suggest = (item: PlacedCabinet, avoid: readonly string[], ownLeg?: Leg): { wall: string; centerIn: number } | null => {
    const width = Math.max(Number(item.width) || 0, 9);
    let best: { wall: string; centerIn: number; open: number } | null = null;
    for (const wallId of input.runWalls) {
      if (avoid.includes(wallId)) continue;
      const frame = wallRunFrame(wallId, room);
      if (!frame || frame.kind === "peninsula") continue;
      const spans = placed
        .filter((p) => p.uid !== item.uid && isFloorPiece(p) && cabinetWall(p, room) === wallId)
        .map((p) => { const s = wallRunOffset(p, wallId, room); return { start: s, end: s + wallRunSpan(p, wallId, room) }; })
        .sort((a, b) => a.start - b.start);
      // Free gaps, preferring one that reaches a free (non-corner) wall end.
      const gaps: Array<{ start: number; end: number }> = [];
      let cursor = frame.runStart;
      for (const s of spans) {
        if (s.start > cursor + EPS) gaps.push({ start: cursor, end: s.start });
        cursor = Math.max(cursor, s.end);
      }
      if (frame.runEnd > cursor + EPS) gaps.push({ start: cursor, end: frame.runEnd });
      for (const gap of gaps) {
        const open = gap.end - gap.start;
        if (open < width - EPS) continue;
        const atStartEnd = Math.abs(gap.start - frame.runStart) <= EPS;
        const atEndEnd = Math.abs(gap.end - frame.runEnd) <= EPS;
        const startIsCorner = fortyFiveCornerSeat(room, wallId, "start", "base") != null || Boolean(wallRunJoinAt(frame, "start", room) && input.runWalls.includes(wallRunJoinAt(frame, "start", room)!.frame.id));
        const endIsCorner = Boolean(wallRunJoinAt(frame, "end", room) && input.runWalls.includes(wallRunJoinAt(frame, "end", room)!.frame.id));
        let center: number;
        if (atStartEnd && !startIsCorner) center = gap.start + width / 2;
        else if (atEndEnd && !endIsCorner) center = gap.end - width / 2;
        else center = (gap.start + gap.end) / 2;
        const score = open + ((atStartEnd && !startIsCorner) || (atEndEnd && !endIsCorner) ? 1000 : 0);
        if (!best || score > best.open) best = { wall: wallId, centerIn: Math.round(center * 8) / 8, open: score };
      }
    }
    if (best) return { wall: best.wall, centerIn: best.centerIn };
    // No other wall has a free spot: suggest sliding it along its own wall, away from the corner, to the
    // nearest spot that keeps it 27″ clear of the corner (when that spot is free).
    if (ownLeg) {
      const width = Math.max(Number(item.width) || 0, 9);
      const others = legPieces(ownLeg).filter((s) => s.item.uid !== item.uid);
      const candidates: number[] = [];
      if (ownLeg.atStart) {
        candidates.push(ownLeg.frame.runStart + DEAD_CORNER_FOOTPRINT_IN);
      } else {
        candidates.push(ownLeg.frame.runEnd - DEAD_CORNER_FOOTPRINT_IN - width);
      }
      for (const c of candidates) {
        if (c < ownLeg.frame.runStart - EPS || c + width > ownLeg.frame.runEnd + EPS) continue;
        const blocked = others.some((s) => s.start < c + width - EPS && s.end > c + EPS);
        if (!blocked) return { wall: ownLeg.wallId, centerIn: Math.round((c + width / 2) * 8) / 8 };
      }
      // Otherwise the nearest free gap on its own wall that is outside the 27″ footprint.
      const sorted = [...others].sort((a, b) => a.start - b.start);
      const gaps: Array<{ start: number; end: number }> = [];
      let cursor = ownLeg.frame.runStart;
      for (const s of sorted) {
        if (s.start > cursor + EPS) gaps.push({ start: cursor, end: s.start });
        cursor = Math.max(cursor, s.end);
      }
      if (ownLeg.frame.runEnd > cursor + EPS) gaps.push({ start: cursor, end: ownLeg.frame.runEnd });
      for (const gap of gaps) {
        if (gap.end - gap.start < width - EPS) continue;
        // Keep the suggested spot outside the 27″ corner footprint at either end of the leg.
        const lo = ownLeg.atStart ? ownLeg.frame.runStart + DEAD_CORNER_FOOTPRINT_IN : ownLeg.frame.runStart;
        const hi = ownLeg.atStart ? ownLeg.frame.runEnd : ownLeg.frame.runEnd - DEAD_CORNER_FOOTPRINT_IN;
        const gs = Math.max(gap.start, lo);
        const ge = Math.min(gap.end, hi);
        if (ge - gs < width - EPS) continue;
        return { wall: ownLeg.wallId, centerIn: Math.round(((gs + ge) / 2) * 8) / 8 };
      }
    }
    return null;
  };

  const warnLeg = (cornerLabel: string, leg: Leg, legs: [Leg, Leg], item: PlacedCabinet, why: string) => {
    const name = plainName(item);
    const alt = suggest(item, legs.map((l) => l.wallId), leg);
    const suggestion = alt
      ? `my suggestion is to put it on ${label(alt.wall)} at ${alt.centerIn} inches.`
      : `my suggestion is to keep it at least ${DEAD_CORNER_FOOTPRINT_IN} inches from the corner on ${label(leg.wallId)}.`;
    const text = `Cannot put ${name} in a corner — ${suggestion}`;
    if (warnings.some((w) => w.startsWith(`${cornerLabel}: Cannot put ${name} in a corner`) && w.includes(`on ${label(leg.wallId)}`))) return;
    warnings.push(`${cornerLabel}: ${text} ${why}`);
    findings.push({
      ruleId: "dead-corner-no-corner-cabinet",
      code: "non-corner-item-in-corner",
      severity: "warning",
      title: text,
      detail: `${cornerLabel}: ${item.masterCode} on ${label(leg.wallId)} ${why} Only a true corner cabinet belongs in an inside corner; otherwise both legs stop 27″ from the corner with a 3″ filler on each leg.`,
      wallLabel: (input.wallLabelOf?.(leg.wallId) ?? null) as DesignerReviewFinding["wallLabel"],
      cabinetUid: item.uid,
      cabinetCode: item.masterCode,
    });
  };

  const buildFiller = (cornerLabel: string, leg: Leg): PlacedCabinet => {
    const seatStart = leg.atStart
      ? leg.frame.runStart + DEAD_CORNER_SQUARE_IN
      : leg.frame.runEnd - DEAD_CORNER_FOOTPRINT_IN;
    const depth = fillerRow && Number(fillerRow.depth) > 6 ? Number(fillerRow.depth) : STD.BASE_DEPTH;
    const spot = wallPlacementAt(seatStart, DEAD_CORNER_FILLER_IN, depth, leg.wallId as WallSide, room, null, false);
    return {
      uid: input.makeUid(),
      cabinetId: fillerRow ? Number(fillerRow.id) : 0,
      masterCode: fillerRow?.masterCode ?? "F342",
      description: fillerRow?.description ?? `3" filler`,
      category: fillerRow?.category ?? "Filler",
      subCategory: fillerRow?.subCategory ?? "Filler",
      placement: "base",
      x: spot.x,
      y: spot.y,
      width: DEAD_CORNER_FILLER_IN,
      depth,
      height: STD.BASE_HEIGHT,
      nominalWidth: DEAD_CORNER_FILLER_IN,
      nominalHeight: STD.BASE_HEIGHT,
      nominalDepth: depth,
      rotation: spot.rotation,
      wallId: spot.wallId ?? leg.wallId,
      wallOffset: spot.wallOffset ?? seatStart,
      mountBottom: 0,
      numberOfDoors: 0,
      numberOfDrawers: 0,
      fillerPieceGroupId: `dead-corner:${cornerLabel}:${leg.wallId}`,
      fillerTotalWidth: DEAD_CORNER_FILLER_IN,
      fieldModificationNote: DEAD_CORNER_BASE_NOTE,
      ...(input.styleId != null ? { styleId: input.styleId } : {}),
    } as PlacedCabinet;
  };

  /**
   * Make room for `base` (its full width) starting at 27″ from the corner by pushing the straight base
   * beyond it away from the corner: that base is shrunk to a stock width (same family first) and/or slid
   * away, never into the next piece. Returns true when `base` was reseated at 27″.
   */
  const makeRoomAt27 = (base: PlacedCabinet, leg: Leg, cornerLabel: string): boolean => {
    const width = wallRunSpan(base, leg.wallId, room);
    const cornerAtStart = leg.atStart;
    const seat = cornerAtStart ? leg.frame.runStart + DEAD_CORNER_FOOTPRINT_IN : leg.frame.runEnd - DEAD_CORNER_FOOTPRINT_IN;
    const others = legPieces(leg).filter((s) => s.item.uid !== base.uid);
    const beyond = cornerAtStart
      ? others.filter((s) => s.start >= seat - EPS).sort((a, b) => a.start - b.start)
      : others.filter((s) => s.end <= seat + EPS).sort((a, b) => b.end - a.end);
    const reseat = () => {
      const newStart = cornerAtStart ? seat : seat - width;
      const spot = wallPlacementAt(newStart, width, Number(base.depth) || 24, leg.wallId as WallSide, room, null, false);
      placed = placed.map((p) => (p.uid === base.uid ? { ...base, ...spot, wallOffset: spot.wallOffset ?? newStart } as PlacedCabinet : p));
      changed = true;
    };
    const first = beyond[0];
    if (!first) {
      // Nothing beyond the seat: only if the base fits before the far end (and its corner footprint).
      return false;
    }
    const need = cornerAtStart ? seat + width - first.start : first.end - (seat - width);
    if (need <= EPS) {
      reseat();
      notes.push(`${cornerLabel}: ${base.masterCode} on ${label(leg.wallId)} was moved out of the corner to 27″.`);
      return true;
    }
    if (!isStraightBase(first.item)) return false;
    const next = beyond[1];
    const firstWidth = first.end - first.start;
    const slack = cornerAtStart
      ? (next ? next.start : leg.frame.runEnd) - first.end
      : first.start - (next ? next.end : leg.frame.runStart);
    const family = familyOf(first.item.masterCode);
    const okRow = (row: CatalogRow) => Math.abs((Number(row.height) || 34.5) - (Number(first.item.height) || 34.5)) <= 0.6
      && Math.abs((Number(row.depth) || 24) - (Number(first.item.depth) || 24)) <= 0.6
      && !/sink|corner|blind|susan|filler|panel/i.test(`${row.masterCode} ${row.description ?? ""}`);
    const candidates = input.baseCatalog
      .filter((row) => okRow(row) && Number(row.width) >= MIN_BASE_IN && Number(row.width) <= firstWidth + 0.01
        && (family ? familyOf(row.masterCode) === family || familyOf(row.masterCode) === "B" : true))
      .sort((a, b) => Number(b.width) - Number(a.width));
    for (const row of candidates) {
      const nw = Number(row.width);
      const shrink = firstWidth - nw;
      const slide = Math.max(0, need - shrink);
      if (slide > slack + EPS) continue;
      // Keep the far edge of `first` plus the slide; its near edge ends up `need` farther from the corner.
      const fStart = cornerAtStart ? first.start + need : first.end - slide - nw;
      const fSpot = wallPlacementAt(fStart, nw, Number(first.item.depth) || 24, leg.wallId as WallSide, room, null, false);
      placed = placed.map((p) => (p.uid === first.item.uid ? {
        ...first.item, cabinetId: row.id, masterCode: row.masterCode, description: row.description ?? first.item.description,
        width: nw, nominalWidth: nw, ...fSpot, wallOffset: fSpot.wallOffset ?? fStart,
      } as PlacedCabinet : p));
      reseat();
      notes.push(`${cornerLabel}: ${base.masterCode} on ${label(leg.wallId)} was moved out of the corner to 27″; ${first.item.masterCode} beside it became ${row.masterCode} to make room.`);
      return true;
    }
    return false;
  };

  /**
   * A straight base that cannot stay beside the corner (it would be under 9″ once pulled back to 27″)
   * is moved to a free spot elsewhere instead of being deleted: first on its own wall, past the 27″
   * footprint and clear of the other corner, then on another run wall. Returns true when moved.
   */
  const relocateBase = (base: PlacedCabinet, leg: Leg, cornerLabel: string): boolean => {
    const width = wallRunSpan(base, leg.wallId, room);
    const order = [leg.wallId, ...input.runWalls.filter((w) => w !== leg.wallId)];
    for (const wallId of order) {
      const frame = wallRunFrame(wallId, room);
      if (!frame || frame.kind === "peninsula") continue;
      const spans = placed
        .filter((p) => p.uid !== base.uid && isFloorPiece(p) && cabinetWall(p, room) === wallId)
        .map((p) => { const st = wallRunOffset(p, wallId, room); return { start: st, end: st + wallRunSpan(p, wallId, room) }; })
        .sort((a, b) => a.start - b.start);
      const gaps: Array<{ start: number; end: number }> = [];
      let cursor = frame.runStart;
      for (const sp of spans) {
        if (sp.start > cursor + EPS) gaps.push({ start: cursor, end: sp.start });
        cursor = Math.max(cursor, sp.end);
      }
      if (frame.runEnd > cursor + EPS) gaps.push({ start: cursor, end: frame.runEnd });
      // Keep clear of both inside-corner footprints on this wall (27″ at an inside corner end).
      const startCorner = Boolean(wallRunJoinAt(frame, "start", room) && input.runWalls.includes(wallRunJoinAt(frame, "start", room)!.frame.id));
      const endCorner = Boolean(wallRunJoinAt(frame, "end", room) && input.runWalls.includes(wallRunJoinAt(frame, "end", room)!.frame.id));
      for (const gap of gaps) {
        const lo = Math.max(gap.start, startCorner ? frame.runStart + DEAD_CORNER_FOOTPRINT_IN : frame.runStart);
        const hi = Math.min(gap.end, endCorner ? frame.runEnd - DEAD_CORNER_FOOTPRINT_IN : frame.runEnd);
        if (hi - lo < width - EPS) continue;
        // Sit against the neighbor nearer the free end when possible.
        const spotStart = Math.abs(hi - gap.end) <= EPS || !endCorner ? hi - width : lo;
        const depth = Number(base.depth) || 24;
        const spot = wallPlacementAt(spotStart, width, depth, wallId as WallSide, room, null, false);
        placed = placed.map((p) => (p.uid === base.uid ? { ...base, ...spot, wallId: spot.wallId ?? wallId, wallOffset: spot.wallOffset ?? spotStart } as PlacedCabinet : p));
        changed = true;
        notes.push(`${cornerLabel}: ${base.masterCode} on ${label(leg.wallId)} reached into the corner and would be under ${MIN_BASE_IN}″ once pulled back to 27″, so it was moved to ${label(wallId)} at ${Math.round(spotStart * 8) / 8}″ instead of standing in the corner.`);
        return true;
      }
    }
    return false;
  };

  for (const corner of insideCornerCorners(room, input.runWalls)) {
    const { legs } = corner;
    if (hasCornerBase(legs)) {
      // A true corner cabinet owns this corner. A straight base that still runs into the 24″ square
      // beside it (seen on the peninsula option) is pulled back to the square's edge; no filler is added.
      for (const leg of legs) {
        for (let guard = 0; guard < 4; guard += 1) {
          const offender = legPieces(leg)
            .filter((s) => isStraightBase(s.item))
            .filter((s) => { const d = fromCorner(leg, s); return d.near < DEAD_CORNER_SQUARE_IN - EPS && d.far > DEAD_CORNER_SQUARE_IN + EPS; })[0];
          if (!offender) break;
          const d = fromCorner(leg, offender);
          const targetWidth = d.far - DEAD_CORNER_SQUARE_IN;
          const base = offender.item;
          if (targetWidth < MIN_BASE_IN - EPS) { placed = placed.filter((p) => p.uid !== base.uid); changed = true; continue; }
          const family = familyOf(base.masterCode);
          const ok = (row: CatalogRow) => Math.abs((Number(row.height) || 34.5) - (Number(base.height) || 34.5)) <= 0.6
            && Math.abs((Number(row.depth) || 24) - (Number(base.depth) || 24)) <= 0.6
            && !/sink|corner|blind|susan|filler|panel/i.test(`${row.masterCode} ${row.description ?? ""}`);
          const row = input.baseCatalog.filter((r) => ok(r) && Number(r.width) <= targetWidth + 0.01 && Number(r.width) >= MIN_BASE_IN
            && (family ? familyOf(r.masterCode) === family || familyOf(r.masterCode) === "B" : true))
            .sort((a, b) => Number(b.width) - Number(a.width))[0];
          if (!row) break;
          const newWidth = Number(row.width);
          const newStart = leg.atStart ? offender.end - newWidth : offender.start;
          const spot = wallPlacementAt(newStart, newWidth, Number(base.depth) || 24, leg.wallId as WallSide, room, null, false);
          placed = placed.map((p) => (p.uid === base.uid ? {
            ...base, cabinetId: row.id, masterCode: row.masterCode, description: row.description ?? base.description,
            width: newWidth, nominalWidth: newWidth, x: spot.x, y: spot.y, wallOffset: spot.wallOffset ?? newStart,
          } : p));
          changed = true;
          notes.push(`Corner ${label(legs[0].wallId)} / ${label(legs[1].wallId)}: ${base.masterCode} on ${label(leg.wallId)} ran into the corner square beside the corner cabinet and became ${row.masterCode}, stopping at the 24″ square.`);
        }
      }
      continue;
    }
    const cornerLabel = `Corner ${label(legs[0].wallId)} / ${label(legs[1].wallId)}`;

    type LegState = { leg: Leg; reaches: boolean; intrudes: boolean; buffered: boolean };
    const states: LegState[] = legs.map((leg) => {
      const pieces = legPieces(leg);
      let reaches = false;
      let intrudes = false;
      let buffered = false;
      for (const s of pieces) {
        const d = fromCorner(leg, s);
        const filler = isFillerItem(s.item) && !isPanelItem(s.item);
        if (filler) {
          if (d.near >= DEAD_CORNER_SQUARE_IN - EPS && d.near <= DEAD_CORNER_SQUARE_IN + EPS && d.far <= DEAD_CORNER_FOOTPRINT_IN + 0.5) buffered = true;
          continue;
        }
        if (isCornerItem(s.item)) continue;
        if (d.near < DEAD_CORNER_SQUARE_IN - EPS) intrudes = true;
        if (d.near <= DEAD_CORNER_FOOTPRINT_IN - EPS) reaches = true;
      }
      return { leg, reaches, intrudes, buffered };
    });
    const anyIntrudes = states.some((s) => s.intrudes);
    const bothMeet = states.every((s) => s.reaches && !s.buffered);
    const alreadyDone = states.every((s) => s.buffered);
    if (alreadyDone) continue;
    if (!anyIntrudes && !bothMeet && !states.some((s) => s.buffered && states.some((o) => o !== s && o.reaches && !o.buffered))) continue;

    for (const state of states) {
      const leg = state.leg;
      // Pull every floor piece that reaches inside the 27″ footprint back to 27″.
      for (let guard = 0; guard < 6; guard += 1) {
        const pieces = legPieces(leg);
        const offender = pieces
          .filter((s) => !(isFillerItem(s.item) && !isPanelItem(s.item)) && !isCornerItem(s.item))
          .filter((s) => fromCorner(leg, s).near < DEAD_CORNER_FOOTPRINT_IN - EPS)
          .sort((a, b) => fromCorner(leg, a).near - fromCorner(leg, b).near)[0];
        if (!offender) break;
        const d = fromCorner(leg, offender);
        const base = offender.item;
        if (!isStraightBase(base)) {
          // Appliance, sink, tall, panel: never moved by this guard. If it is inside the square it
          // is taken off the corner only when it lies wholly in the footprint; otherwise it is named.
          if (d.near < DEAD_CORNER_SQUARE_IN - EPS && d.far <= DEAD_CORNER_FOOTPRINT_IN + EPS && !isApplianceLike(base) && !isSinkBaseCabinet(base) && base.placement !== "tall") {
            placed = placed.filter((p) => p.uid !== base.uid);
            changed = true;
            notes.push(`${cornerLabel}: ${base.masterCode} sat inside the 24″ corner square on ${label(leg.wallId)} and was removed; only a true corner cabinet belongs in a corner.`);
            continue;
          }
          warnLeg(cornerLabel, leg, legs, base, d.near < DEAD_CORNER_SQUARE_IN - EPS
            ? `sits inside the 24″ corner square and could not be moved automatically.`
            : `is closer than 27″ to the corner, so the 3″ corner filler does not fit on that leg.`);
          break;
        }
        const far = d.far;
        const targetWidth = far - DEAD_CORNER_FOOTPRINT_IN;
        if (targetWidth < MIN_BASE_IN - EPS) {
          // Too small to keep as a stock base once pulled back: move it to a free spot, else drop it.
          if (makeRoomAt27(base, leg, cornerLabel)) continue;
          if (relocateBase(base, leg, cornerLabel)) continue;
          placed = placed.filter((p) => p.uid !== base.uid);
          changed = true;
          notes.push(`${cornerLabel}: ${base.masterCode} on ${label(leg.wallId)} reached into the corner and would be under ${MIN_BASE_IN}″ once pulled back to 27″, so it was removed.`);
          continue;
        }
        const family = familyOf(base.masterCode);
        const fits = (row: CatalogRow) => Math.abs(Number(row.width) - targetWidth) <= 0.01
          && Math.abs((Number(row.height) || 34.5) - (Number(base.height) || 34.5)) <= 0.6
          && Math.abs((Number(row.depth) || 24) - (Number(base.depth) || 24)) <= 0.6
          && !/sink|corner|blind|susan|filler|panel/i.test(`${row.masterCode} ${row.description ?? ""}`);
        const replacement = (family ? input.baseCatalog.find((row) => familyOf(row.masterCode) === family && fits(row)) : undefined)
          ?? input.baseCatalog.find((row) => familyOf(row.masterCode) === "B" && fits(row));
        if (!replacement) {
          // No stock width ends exactly at 27″: keep the far edge and use the widest stock that ends at or past 27″.
          const smaller = input.baseCatalog
            .filter((row) => Number(row.width) <= targetWidth + 0.01 && Number(row.width) >= MIN_BASE_IN
              && Math.abs((Number(row.height) || 34.5) - (Number(base.height) || 34.5)) <= 0.6
              && Math.abs((Number(row.depth) || 24) - (Number(base.depth) || 24)) <= 0.6
              && !/sink|corner|blind|susan|filler|panel/i.test(`${row.masterCode} ${row.description ?? ""}`)
              && (family ? familyOf(row.masterCode) === family || familyOf(row.masterCode) === "B" : true))
            .sort((a, b) => Number(b.width) - Number(a.width))[0];
          if (!smaller) {
            warnLeg(cornerLabel, leg, legs, base, `reaches into the corner and the line sells no narrower base to pull it back to 27″.`);
            break;
          }
          const newWidth = Number(smaller.width);
          const newStart = leg.atStart ? offender.end - newWidth : offender.start;
          const spot = wallPlacementAt(newStart, newWidth, Number(base.depth) || 24, leg.wallId as WallSide, room, null, false);
          placed = placed.map((p) => (p.uid === base.uid ? {
            ...base, cabinetId: smaller.id, masterCode: smaller.masterCode, description: smaller.description ?? base.description,
            width: newWidth, nominalWidth: newWidth, x: spot.x, y: spot.y, wallOffset: spot.wallOffset ?? newStart,
          } : p));
          changed = true;
          notes.push(`${cornerLabel}: ${base.masterCode} on ${label(leg.wallId)} became ${smaller.masterCode} so the leg stays out of the corner (27″ footprint).`);
          continue;
        }
        const newWidth = Number(replacement.width);
        const newStart = leg.atStart ? leg.frame.runStart + DEAD_CORNER_FOOTPRINT_IN : offender.start;
        const spot = wallPlacementAt(newStart, newWidth, Number(base.depth) || 24, leg.wallId as WallSide, room, null, false);
        placed = placed.map((p) => (p.uid === base.uid ? {
          ...base, cabinetId: replacement.id, masterCode: replacement.masterCode, description: replacement.description ?? base.description,
          width: newWidth, nominalWidth: newWidth, x: spot.x, y: spot.y, wallOffset: spot.wallOffset ?? newStart,
        } : p));
        changed = true;
        notes.push(`${cornerLabel}: ${base.masterCode} on ${label(leg.wallId)} became ${replacement.masterCode}, pulled back to 27″ from the corner so the 3″ filler fits and the doors do not collide.`);
      }

      // Seat the 3″ filler at 24″–27″ when the seat is clear and the leg has a base beyond it.
      const pieces = legPieces(leg);
      const seatStartD = DEAD_CORNER_SQUARE_IN;
      const seatEndD = DEAD_CORNER_FOOTPRINT_IN;
      const inSeat = pieces.filter((s) => {
        const d = fromCorner(leg, s);
        return d.near < seatEndD - EPS && d.far > seatStartD + EPS;
      });
      const hasBuffered = inSeat.some((s) => isFillerItem(s.item) && !isPanelItem(s.item));
      const beyond = pieces.some((s) => fromCorner(leg, s).near >= seatEndD - EPS && !(isFillerItem(s.item) && !isPanelItem(s.item)));
      const legNeedsFiller = state.reaches || state.intrudes || states.some((o) => o !== state && (o.reaches || o.intrudes));
      if (!hasBuffered && inSeat.length === 0 && beyond && legNeedsFiller && fillerRow) {
        // Drop stray fillers inside the 24″ square on this leg.
        placed = placed.filter((p) => {
          if (cabinetWall(p, room) !== leg.wallId || !isFloorPiece(p) || !isFillerItem(p) || isPanelItem(p)) return true;
          const s = { start: wallRunOffset(p, leg.wallId, room), end: wallRunOffset(p, leg.wallId, room) + wallRunSpan(p, leg.wallId, room) };
          return fromCorner(leg, s).near >= DEAD_CORNER_SQUARE_IN - EPS;
        });
        placed.push(buildFiller(cornerLabel, leg));
        changed = true;
        notes.push(`${cornerLabel}: ${fillerRow.masterCode} 3″ filler seated on ${label(leg.wallId)} beside the open 24″ corner square (no corner cabinet), so the doors and drawers cannot hit the other leg.`);
      } else if (!hasBuffered && inSeat.length > 0 && legNeedsFiller) {
        const blocker = inSeat[0]!.item;
        if (!warnings.some((w) => w.includes(blocker.masterCode) && w.includes(cornerLabel))) {
          warnLeg(cornerLabel, leg, legs, blocker, `leaves no room for the 3″ corner filler on ${label(leg.wallId)}.`);
        }
      }
    }
  }

  return { placed, notes, warnings, findings, changed };
}
