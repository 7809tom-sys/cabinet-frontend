/**
 * Countertop slab pieces: the ONE source of truth for the slab layout drawing,
 * the seam confirmation step, the cart slab quantity and the admin quote card
 * (Tom, Nov 30 2026).
 *
 * Tom's rule (Kitchen chat, 4:08 PM ET): each countertop run is its own slab
 * piece, measured break to break. A piece's length runs from where it starts
 * (e.g. the fridge) to its farthest point (e.g. the left back corner of the
 * stove); its depth runs from the wall to its front-most point.
 *
 * Seams (Tom, 5:28 PM ET): a seam is a straight cut ACROSS a run's length.
 * Every part keeps its true depth; nothing is ever cut along the depth.
 * Corners (Tom, 5:51 PM ET): L and U pieces are cut at their corners like a
 * fabricator would, parts are fitted by their real outlines, and no cut falls
 * over a sink cutout or within 3 in of it.
 * Sinks (6:37 PM ET): cuts stay 4 in off a sink cutout; one on the sink's
 * center line only when it saves a slab. Never over a dishwasher (1 in clear)
 * and 4 in off a cooktop. Islands (6:44 PM ET): whole when one slab holds them,
 * else one seam centered on the length (flagged in orange when that breaks a rule).
 *
 * This file turns the fabrication sheet into pieces (geometry, client side).
 * The fitting itself lives in shared/countertopSlabBilling.ts so the cart, the
 * drawing, the admin card and the backend invoice all count slabs the same way.
 */
import type { CountertopFabricationSheet, FabricationPoint, FabricationRun } from "@/lib/countertopFabricationSheet";
import { isSinkBaseCabinet, placedFootprint, type PlacedCabinet } from "@/lib/design";
import { isDishwasherItem } from "@/lib/dishwasherPanelRule";
import {
  fitPiecesOnSlabs,
  isCountertopSeamMode as sharedIsSeamMode,
  parseSlabDimensions,
  pieceSlabFitNote,
  type CountertopSeamMode as SharedSeamMode,
  type CountertopSlabLayout,
  type PieceSlabFit,
  type SlabDimensions,
  type SlabPieceInput,
  type SlabSinkZone,
} from "@shared/countertopSlabBilling";

export type CountertopSeamMode = SharedSeamMode;
export const DEFAULT_COUNTERTOP_SEAM_MODE: CountertopSeamMode = "no-seams";
export const isCountertopSeamMode = sharedIsSeamMode;
export type SlabSize = SlabDimensions;
export type SlabScope = "perimeter" | "island";
type Segment = { from: FabricationPoint; to: FabricationPoint };

/** The piece's own axes: u runs along its length, v across its depth. */
export type PieceFrame = { angle: number; minU: number; maxU: number; minV: number; maxV: number };

/** One break-to-break countertop piece. */
export type SlabPiece = {
  id: string;
  label: string;
  scope: SlabScope;
  lengthIn: number;
  depthIn: number;
  runIds: string[];
  /** The fabrication-sheet run outlines that make up the piece (room plan inches). */
  runOutlines: FabricationPoint[][];
  /** Where its runs meet. Drawn over so the piece reads as one piece. */
  joints: Segment[];
  frame: PieceFrame;
  /** Sink cutouts on this piece (plan inches); cuts stay 4 in clear (center line only when it saves a slab). */
  sinks: SlabSinkZone[];
  /** Dishwashers under this piece: never a cut over one. */
  dishwashers: SlabSinkZone[];
  /** Cooktop cutouts on this piece: cuts stay 4 in clear. */
  cooktops: SlabSinkZone[];
};

/** A fabrication sheet plus the sink cabinets found in the design (for cuts). */
export type SlabSheet = CountertopFabricationSheet & { slabSinkZones?: SlabSinkZone[] | null; slabDishwasherZones?: SlabSinkZone[] | null };

const rectAround = (c: FabricationPoint, along: number, across: number, angle: number): FabricationPoint[] => {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({
    x: c.x + (a! * along / 2) * ux - (b! * across / 2) * uy,
    y: c.y + (a! * along / 2) * uy + (b! * across / 2) * ux,
  }));
};

/**
 * Sink cabinets in the design (a sink base by its description or code). The
 * cutout is taken as the cabinet's inside: 1.5 in in from each side wall
 * (a 36 in base holds a 33 in sink), centered on the cabinet, so the sink's
 * center line is the cabinet's and a cut 4 in off the cutout sits by the wall.
 */
export function countertopSinkBaseZones(placed: readonly PlacedCabinet[] | null | undefined): SlabSinkZone[] {
  return (placed ?? []).filter((c) => isSinkBaseCabinet(c)).map((c) => {
    const fp = placedFootprint(c);
    const center = { x: (Number(c.x) || 0) + fp.w / 2, y: (Number(c.y) || 0) + fp.d / 2 };
    const width = Number(c.width) || fp.w;
    const depth = Number(c.depth) || fp.d;
    const along = width > 12 ? width - 3 : width;
    const across = Math.min(depth, 22);
    return { label: `Sink base ${c.masterCode || ""}`.trim(), outline: rectAround(center, along, across, ((Number(c.rotation) || 0) * Math.PI) / 180) };
  });
}

/** Dishwashers in the design, by their full footprint (no cut over one). */
export function countertopDishwasherZones(placed: readonly PlacedCabinet[] | null | undefined): SlabSinkZone[] {
  return (placed ?? []).filter((c) => isDishwasherItem(c)).map((c) => {
    const fp = placedFootprint(c);
    const center = { x: (Number(c.x) || 0) + fp.w / 2, y: (Number(c.y) || 0) + fp.d / 2 };
    const width = Number(c.width) || fp.w;
    const depth = Number(c.depth) || fp.d;
    return { label: `Dishwasher ${c.masterCode || ""}`.trim(), outline: rectAround(center, width, depth, ((Number(c.rotation) || 0) * Math.PI) / 180) };
  });
}

/** The sheet with the design's sink cabinets and dishwashers attached, for the slab cuts. */
export function withSlabSinkZones<T extends CountertopFabricationSheet | null>(sheet: T, placed: readonly PlacedCabinet[] | null | undefined): T {
  if (!sheet) return sheet;
  return { ...sheet, slabSinkZones: countertopSinkBaseZones(placed), slabDishwasherZones: countertopDishwasherZones(placed) };
}

/** Cooktop cutouts the fabrication sheet holds, as plan outlines. */
function sheetCooktopZones(sheet: SlabSheet): SlabSinkZone[] {
  const zones: SlabSinkZone[] = [];
  for (const run of sheet.runs ?? []) {
    for (const cut of run.cutouts ?? []) {
      if (cut.kind !== "cooktop" || !cut.planCenter) continue;
      zones.push({ label: cut.label, outline: rectAround(cut.planCenter, cut.alongIn ?? 30, cut.acrossIn ?? 21, pieceFrame(run.planOutline).angle) });
    }
  }
  return zones;
}

/** Sink cutouts the fabrication sheet holds (sink fixtures), as plan outlines. */
function sheetSinkZones(sheet: SlabSheet): SlabSinkZone[] {
  const zones: SlabSinkZone[] = [];
  for (const run of sheet.runs ?? []) {
    for (const cut of run.cutouts ?? []) {
      if (cut.kind !== "sink" || !cut.planCenter) continue;
      const along = cut.alongIn ?? 33;
      const across = cut.acrossIn ?? 22;
      const frame = pieceFrame(run.planOutline);
      const straight = run.planOutline.length === 4 && run.kind !== "corner-piece";
      zones.push({ label: cut.label, outline: rectAround(cut.planCenter, along, across, frame.angle) });
      // In a corner top the sink's turn is unknown: keep both square and 45 degree clear.
      if (!straight) zones.push({ label: cut.label, outline: rectAround(cut.planCenter, along, across, frame.angle + Math.PI / 4) });
    }
  }
  return [...zones, ...(sheet.slabSinkZones ?? [])];
}

/** True when the design holds a sink (fixture or sink cabinet) the cuts were checked against. */
export function countertopSinkFound(sheet: SlabSheet | null | undefined): boolean {
  return Boolean(sheet && !sheet.empty && sheetSinkZones(sheet).length > 0);
}

export type SlabFit = PieceSlabFit & {
  /** Seam lines in room plan inches, straight across each cut piece. */
  seamLines: (Segment & { pieceId: string })[];
};

const TOL = 0.5;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Parse a slab size text such as `126" x 63"` into its length and width (long side first). */
export function parseSlabSize(size: string | null | undefined): SlabSize | null {
  return parseSlabDimensions(size);
}

function distToSegment(p: FabricationPoint, a: FabricationPoint, b: FabricationPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function onOutline(p: FabricationPoint, outline: readonly FabricationPoint[]): boolean {
  return outline.some((a, i) => distToSegment(p, a, outline[(i + 1) % outline.length]!) <= TOL);
}

function sharedPoints(a: readonly FabricationPoint[], b: readonly FabricationPoint[]): FabricationPoint[] {
  const out: FabricationPoint[] = [];
  for (const p of [...a.filter((p) => onOutline(p, b)), ...b.filter((p) => onOutline(p, a))]) {
    if (!out.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= TOL)) out.push(p);
  }
  return out;
}

function jointBetween(a: readonly FabricationPoint[], b: readonly FabricationPoint[]): Segment | null {
  const shared = sharedPoints(a, b);
  let best: Segment | null = null;
  let bestLen = 1;
  for (let i = 0; i < shared.length; i += 1) {
    for (let j = i + 1; j < shared.length; j += 1) {
      const len = Math.hypot(shared[i]!.x - shared[j]!.x, shared[i]!.y - shared[j]!.y);
      if (len > bestLen) { bestLen = len; best = { from: shared[i]!, to: shared[j]! }; }
    }
  }
  return best;
}

/**
 * The rectangle a piece is cut from: the smallest box lined up with one of the
 * piece's own edges (its walls), long side as the length.
 */
function pieceFrame(points: readonly FabricationPoint[]): PieceFrame & { lengthIn: number; depthIn: number } {
  const angles: number[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1) continue;
    let angle = Math.atan2(b.y - a.y, b.x - a.x) % (Math.PI / 2);
    if (angle < 0) angle += Math.PI / 2;
    if (!angles.some((x) => Math.abs(x - angle) < 1e-3)) angles.push(angle);
  }
  if (angles.length === 0) angles.push(0);
  const measure = (angle: number) => {
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const us = points.map((p) => p.x * ux + p.y * uy);
    const vs = points.map((p) => -p.x * uy + p.y * ux);
    return { angle, minU: Math.min(...us), maxU: Math.max(...us), minV: Math.min(...vs), maxV: Math.max(...vs) };
  };
  let best: (PieceFrame & { lengthIn: number; depthIn: number }) | null = null;
  for (const base of angles) {
    let f = measure(base);
    if (f.maxV - f.minV > f.maxU - f.minU) f = measure(base + Math.PI / 2);
    const lengthIn = f.maxU - f.minU;
    const depthIn = f.maxV - f.minV;
    if (!best || lengthIn * depthIn < best.lengthIn * best.depthIn - 1e-6) best = { ...f, lengthIn, depthIn };
  }
  return best!;
}

function scopeOf(run: FabricationRun): SlabScope {
  return run.kind === "island" ? "island" : "perimeter";
}

/**
 * Break-to-break pieces from the fabrication sheet. Runs that touch (a 45
 * degree miter, an inside corner) are one piece; a range, fridge or any gap
 * leaves the runs apart, so they are separate pieces.
 */
export function countertopSlabPieces(sheet: SlabSheet | null | undefined): SlabPiece[] {
  if (!sheet || sheet.empty) return [];
  const sinkZones = sheetSinkZones(sheet);
  const cooktopZones = sheetCooktopZones(sheet);
  const dishwasherZones = sheet.slabDishwasherZones ?? [];
  const runs = sheet.runs.filter((run) => run.planOutline.length >= 3);
  const parent = runs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  for (let i = 0; i < runs.length; i += 1) {
    for (let j = i + 1; j < runs.length; j += 1) {
      if (scopeOf(runs[i]!) !== scopeOf(runs[j]!)) continue;
      if (sharedPoints(runs[i]!.planOutline, runs[j]!.planOutline).length >= 2) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, FabricationRun[]>();
  runs.forEach((run, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), run]));
  return Array.from(groups.values()).map((members, index) => {
    const onPiece = (zone: SlabSinkZone) => zone.outline.some((p) => members.some((run) => pointNearPolygon(p, run.planOutline, 3)))
      || members.some((run) => run.planOutline.some((p) => pointNearPolygon(p, zone.outline, 0)));
    const frame = pieceFrame(members.flatMap((run) => run.planOutline));
    const joints: Segment[] = [];
    for (let i = 0; i < members.length; i += 1) {
      for (let j = i + 1; j < members.length; j += 1) {
        const joint = jointBetween(members[i]!.planOutline, members[j]!.planOutline);
        if (joint) joints.push(joint);
      }
    }
    return {
      id: `piece-${index + 1}`,
      label: `Piece ${index + 1}`,
      scope: scopeOf(members[0]!),
      lengthIn: round1(frame.lengthIn),
      depthIn: round1(frame.depthIn),
      runIds: members.map((run) => run.id),
      runOutlines: members.map((run) => [...run.planOutline]),
      joints,
      frame: { angle: frame.angle, minU: frame.minU, maxU: frame.maxU, minV: frame.minV, maxV: frame.maxV },
      sinks: sinkZones.filter(onPiece),
      dishwashers: dishwasherZones.filter(onPiece),
      cooktops: cooktopZones.filter(onPiece),
    };
  });
}

function pointNearPolygon(p: FabricationPoint, poly: readonly FabricationPoint[], margin: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const a = poly[i]!;
    const b = poly[j]!;
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside || (margin > 0 && onOutlineWithin(p, poly, margin));
}

function onOutlineWithin(p: FabricationPoint, poly: readonly FabricationPoint[], margin: number): boolean {
  return poly.some((a, i) => distToSegment(p, a, poly[(i + 1) % poly.length]!) <= margin);
}

/** What the shared fitter needs for a piece: its box, run outlines and sinks. */
export function slabPieceInput(piece: SlabPiece): SlabPieceInput {
  return {
    id: piece.id,
    label: piece.label,
    lengthIn: piece.lengthIn,
    depthIn: piece.depthIn,
    runs: piece.runOutlines.map((outline, i) => ({ id: piece.runIds[i] ?? `run-${i + 1}`, outline: outline.map((p) => ({ x: p.x, y: p.y })) })),
    ...(piece.sinks.length ? { sinks: piece.sinks } : {}),
    ...(piece.dishwashers?.length ? { dishwashers: piece.dishwashers } : {}),
    ...(piece.cooktops?.length ? { cooktops: piece.cooktops } : {}),
    ...(piece.scope === "island" ? { island: true } : {}),
  };
}

/** Clip a straight line to a convex polygon (Cyrus-Beck). */
function clipToConvex(a: FabricationPoint, b: FabricationPoint, poly: readonly FabricationPoint[]): Segment | null {
  let t0 = 0;
  let t1 = 1;
  const d = { x: b.x - a.x, y: b.y - a.y };
  // Orientation of the polygon, so "inside" is on the same side of every edge.
  let area = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    area += p.x * q.y - q.x * p.y;
  }
  const sign = area >= 0 ? 1 : -1;
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    const n = { x: -(q.y - p.y) * sign, y: (q.x - p.x) * sign };
    const num = n.x * (a.x - p.x) + n.y * (a.y - p.y);
    const den = n.x * d.x + n.y * d.y;
    if (Math.abs(den) < 1e-9) { if (num < -1e-9) return null; continue; }
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  if (t1 - t0 < 1e-6) return null;
  return { from: { x: a.x + d.x * t0, y: a.y + d.y * t0 }, to: { x: a.x + d.x * t1, y: a.y + d.y * t1 } };
}

/** A seam straight across the piece at `offset` inches from its start, clipped to the countertop. */
export function seamLinesForPiece(piece: SlabPiece, offset: number): Segment[] {
  const { angle, minU, minV, maxV } = piece.frame;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const u = minU + offset;
  const toWorld = (uu: number, v: number): FabricationPoint => ({ x: uu * ux - v * uy, y: uu * uy + v * ux });
  const a = toWorld(u, minV - 1);
  const b = toWorld(u, maxV + 1);
  return piece.runOutlines.map((poly) => clipToConvex(a, b, poly)).filter((s): s is Segment => s != null);
}

/** Fit pieces on slabs with the shared fitter, plus the seam lines for the drawing. */
export function fitCountertopSlabs(pieces: readonly SlabPiece[], slab: SlabSize, mode: CountertopSeamMode): SlabFit {
  const fit = fitPiecesOnSlabs(pieces.map(slabPieceInput), slab, mode);
  // Corner cuts and straight seams, in plan inches, straight from the fitter.
  const seamLines = fit.cutLines.map((line) => ({ from: line.from, to: line.to, pieceId: line.pieceId }));
  return { ...fit, seamLines };
}

export type CountertopSlabPlan = {
  slab: SlabSize;
  pieces: SlabPiece[];
  noSeams: SlabFit;
  seams: SlabFit;
  /** False when no sink was found in the design, so cuts could not be checked against one. */
  sinkFound: boolean;
};

/** Both options for one slab size, so the drawing and the cart share one answer. */
export function countertopSlabPlan(
  sheet: SlabSheet | null | undefined,
  slabSizeText: string | null | undefined,
  scope: SlabScope | "all" = "all",
): CountertopSlabPlan | null {
  const slab = parseSlabSize(slabSizeText);
  if (!slab) return null;
  const pieces = countertopSlabPieces(sheet).filter((piece) => scope === "all" || piece.scope === scope);
  if (pieces.length === 0) return null;
  return { slab, pieces, noSeams: fitCountertopSlabs(pieces, slab, "no-seams"), seams: fitCountertopSlabs(pieces, slab, "seams"), sinkFound: countertopSinkFound(sheet) };
}

/** Cart note, e.g. "No seams: 2 pieces (115×50, 118×35.5) on 126×63 slabs = 2 slabs". */
export function slabFitNote(fit: PieceSlabFit, slab: SlabSize): string {
  return pieceSlabFitNote(fit, slab);
}

/** The layout a quote or invoice needs: pieces, slab size and seam choice (no geometry). */
export function countertopSlabLayout(
  sheet: SlabSheet | null | undefined,
  slabSizeText: string | null | undefined,
  seamMode: CountertopSeamMode | null | undefined,
): CountertopSlabLayout | null {
  const slab = parseSlabSize(slabSizeText);
  if (!slab) return null;
  const pieces = countertopSlabPieces(sheet);
  if (pieces.length === 0) return null;
  return { pieces: pieces.map(slabPieceInput), slabSize: slab, seamMode: seamMode ?? null };
}
