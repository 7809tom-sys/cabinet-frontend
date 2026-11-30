/**
 * Countertop slab pieces and slab fitting: the ONE source of truth for the
 * slab layout drawing, the seam confirmation step, the cart slab quantity and
 * the admin quote card (Tom, Nov 30 2026).
 *
 * Tom's rule (Kitchen chat, 4:08 PM ET): each countertop run is its own slab
 * piece, measured break to break. A piece's length runs from where it starts
 * (e.g. the fridge) to its farthest point (e.g. the left back corner of the
 * stove); its depth runs from the wall to its front-most point. Pieces are
 * fitted onto real slabs; dividing total square feet by the slab area is
 * wrong because scraps from two pieces can't be joined.
 *
 * Seams (Tom, 4:15 / 4:28 PM ET): the customer chooses before the countertop
 * goes in the cart.
 *  - "no-seams": every break-to-break piece goes onto a slab whole.
 *  - "seams":    a piece may be cut at the seams shown on the drawing (where
 *                its runs meet, or along a run longer than the slab) and the
 *                parts nested to use fewer slabs.
 *
 * Everything is read from the fabrication sheet (countertopFabricationSheet),
 * so the drawing shows exactly the pieces and fitting that set the count.
 */
import type { CountertopFabricationSheet, FabricationPoint, FabricationRun } from "@/lib/countertopFabricationSheet";

export type CountertopSeamMode = "no-seams" | "seams";
export const DEFAULT_COUNTERTOP_SEAM_MODE: CountertopSeamMode = "no-seams";

export function isCountertopSeamMode(value: unknown): value is CountertopSeamMode {
  return value === "no-seams" || value === "seams";
}

export type SlabScope = "perimeter" | "island";

/** A rectangle to cut from a slab, in the piece's own frame. */
export type SlabCut = {
  id: string;
  label: string;
  scope: SlabScope;
  lengthIn: number;
  depthIn: number;
  /** Outline in room plan inches, for the drawing. */
  planOutline: FabricationPoint[];
};

/** One break-to-break countertop piece and the parts it splits into at its seams. */
export type SlabPiece = SlabCut & {
  /** Fabrication-sheet run ids that make up this piece. */
  runIds: string[];
  /** Parts when the customer allows seams (one part = no seam possible). */
  parts: SlabCut[];
  /** Seam lines in room plan inches, where the parts meet. */
  seams: { from: FabricationPoint; to: FabricationPoint }[];
};

export type SlabSize = { lengthIn: number; widthIn: number };

export type SlabPlacement = { cutId: string; label: string; x: number; y: number; lengthIn: number; depthIn: number; rotated: boolean };
export type SlabFit = {
  mode: CountertopSeamMode;
  slabCount: number;
  slabs: SlabPlacement[][];
  cuts: SlabCut[];
  /** Pieces that are bigger than one slab and can't go on whole. */
  oversize: string[];
  /** True when the fit really cuts pieces at their seams. */
  seamsCut: boolean;
};

const TOL = 0.5;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Parse a slab size text such as `126" x 63"` into its length and width (long side first). */
export function parseSlabSize(size: string | null | undefined): SlabSize | null {
  if (!size) return null;
  const match = size.match(/(\d+(?:\.\d+)?)\s*["”]?\s*[x×]\s*(\d+(?:\.\d+)?)\s*["”]?/i);
  if (!match) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (!(a > 0) || !(b > 0)) return null;
  return { lengthIn: Math.max(a, b), widthIn: Math.min(a, b) };
}

function near(a: FabricationPoint, b: FabricationPoint): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= TOL;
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

/** Points of `a` lying on `b`'s outline and vice versa: the boundary they share. */
function sharedPoints(a: readonly FabricationPoint[], b: readonly FabricationPoint[]): FabricationPoint[] {
  const out: FabricationPoint[] = [];
  for (const p of [...a.filter((p) => onOutline(p, b)), ...b.filter((p) => onOutline(p, a))]) {
    if (!out.some((q) => near(p, q))) out.push(p);
  }
  return out;
}

function seamBetween(a: readonly FabricationPoint[], b: readonly FabricationPoint[]): { from: FabricationPoint; to: FabricationPoint } | null {
  const shared = sharedPoints(a, b);
  if (shared.length < 2) return null;
  let best: { from: FabricationPoint; to: FabricationPoint } | null = null;
  let bestLen = 0;
  for (let i = 0; i < shared.length; i += 1) {
    for (let j = i + 1; j < shared.length; j += 1) {
      const len = Math.hypot(shared[i]!.x - shared[j]!.x, shared[i]!.y - shared[j]!.y);
      if (len > bestLen) { bestLen = len; best = { from: shared[i]!, to: shared[j]! }; }
    }
  }
  return bestLen > 1 ? best : null;
}

function touches(a: readonly FabricationPoint[], b: readonly FabricationPoint[]): boolean {
  return sharedPoints(a, b).length >= 2;
}

type Frame = { lengthIn: number; depthIn: number; angle: number; minU: number; minV: number };

/**
 * The rectangle a piece is cut from: the smallest box lined up with one of
 * the piece's own edges (its walls). For a run along one wall this is length
 * x depth; for a run that turns a 45 degree corner it is Tom's "fridge to the
 * farthest point" by "wall to the front-most point".
 */
function boundingFrame(points: readonly FabricationPoint[]): Frame {
  const angles: number[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    if (Math.hypot(b.x - a.x, b.y - a.y) < 1) continue;
    let angle = Math.atan2(b.y - a.y, b.x - a.x) % (Math.PI / 2);
    if (angle < 0) angle += Math.PI / 2;
    if (!angles.some((x) => Math.abs(x - angle) < 1e-3 || Math.abs(Math.abs(x - angle) - Math.PI / 2) < 1e-3)) angles.push(angle);
  }
  if (angles.length === 0) angles.push(0);
  let best: Frame | null = null;
  for (const angle of angles) {
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const us = points.map((p) => p.x * ux + p.y * uy);
    const vs = points.map((p) => -p.x * uy + p.y * ux);
    const w = Math.max(...us) - Math.min(...us);
    const h = Math.max(...vs) - Math.min(...vs);
    const frame = { lengthIn: Math.max(w, h), depthIn: Math.min(w, h), angle: w >= h ? angle : angle + Math.PI / 2, minU: Math.min(...us), minV: Math.min(...vs) };
    if (!best || frame.lengthIn * frame.depthIn < best.lengthIn * best.depthIn - 1e-6) best = frame;
  }
  return best!;
}

function isWedge(run: FabricationRun): boolean {
  return run.planOutline.length === 3;
}

function scopeOf(run: FabricationRun): SlabScope {
  return run.kind === "island" ? "island" : "perimeter";
}

function cutFrom(id: string, label: string, scope: SlabScope, outline: FabricationPoint[]): SlabCut {
  const frame = boundingFrame(outline);
  return { id, label, scope, lengthIn: round1(frame.lengthIn), depthIn: round1(frame.depthIn), planOutline: outline };
}

/** A part longer than the slab is cut along its length into equal parts; the seam lines are returned. */
function splitLong(cut: SlabCut, maxLength: number): { parts: SlabCut[]; seams: { from: FabricationPoint; to: FabricationPoint }[] } {
  if (cut.lengthIn <= maxLength + 1e-6) return { parts: [cut], seams: [] };
  const count = Math.ceil(cut.lengthIn / maxLength - 1e-9);
  const each = cut.lengthIn / count;
  const frame = boundingFrame(cut.planOutline);
  const ux = Math.cos(frame.angle);
  const uy = Math.sin(frame.angle);
  const us = cut.planOutline.map((p) => p.x * ux + p.y * uy);
  const vs = cut.planOutline.map((p) => -p.x * uy + p.y * ux);
  const minU = Math.min(...us);
  const minV = Math.min(...vs);
  const maxV = Math.max(...vs);
  const toWorld = (u: number, v: number): FabricationPoint => ({ x: u * ux - v * uy, y: u * uy + v * ux });
  const parts: SlabCut[] = [];
  const seams: { from: FabricationPoint; to: FabricationPoint }[] = [];
  for (let i = 0; i < count; i += 1) {
    const u0 = minU + each * i;
    const u1 = u0 + each;
    parts.push({
      id: `${cut.id}.${i + 1}`,
      label: `${cut.label} part ${i + 1}`,
      scope: cut.scope,
      lengthIn: round1(each),
      depthIn: cut.depthIn,
      planOutline: [toWorld(u0, minV), toWorld(u1, minV), toWorld(u1, maxV), toWorld(u0, maxV)],
    });
    if (i > 0) seams.push({ from: toWorld(u0, minV), to: toWorld(u0, maxV) });
  }
  return { parts, seams };
}

/**
 * Break-to-break pieces from the fabrication sheet. Runs that touch (a 45
 * degree miter, an inside corner) are one piece; a range, fridge or any gap
 * leaves the runs apart, so they are separate pieces.
 */
export function countertopSlabPieces(sheet: CountertopFabricationSheet | null | undefined, slab?: SlabSize | null): SlabPiece[] {
  if (!sheet || sheet.empty) return [];
  const runs = sheet.runs.filter((run) => run.planOutline.length >= 3);
  const parent = runs.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  for (let i = 0; i < runs.length; i += 1) {
    for (let j = i + 1; j < runs.length; j += 1) {
      if (scopeOf(runs[i]!) !== scopeOf(runs[j]!)) continue;
      if (touches(runs[i]!.planOutline, runs[j]!.planOutline)) parent[find(i)] = find(j);
    }
  }
  const groups = new Map<number, FabricationRun[]>();
  runs.forEach((run, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), run]);
  });

  const pieces: SlabPiece[] = [];
  let pieceNo = 0;
  for (const members of Array.from(groups.values())) {
    pieceNo += 1;
    const scope = scopeOf(members[0]!);
    const id = `piece-${pieceNo}`;
    const label = `Piece ${pieceNo}`;
    const allPoints = members.flatMap((run) => run.planOutline);
    const whole = cutFrom(id, label, scope, allPoints);

    // Seam parts: each run is a part. A small mitered wedge joins the bigger
    // run it touches, so the miter is one seam, not two.
    const solid = members.filter((run) => !isWedge(run));
    const outlines = new Map<string, FabricationPoint[]>(solid.map((run) => [run.id, [...run.planOutline]]));
    for (const wedge of members.filter(isWedge)) {
      const host = solid
        .filter((run) => touches(run.planOutline, wedge.planOutline))
        .sort((a, b) => b.areaSqFt - a.areaSqFt)[0];
      if (host) outlines.set(host.id, [...outlines.get(host.id)!, ...wedge.planOutline]);
      else outlines.set(wedge.id, [...wedge.planOutline]);
    }
    const runParts = Array.from(outlines.entries()).map(([runId, outline], index) => ({
      ...cutFrom(`${id}.${String.fromCharCode(97 + index)}`, `${label}${outlines.size > 1 ? String.fromCharCode(97 + index) : ""}`, scope, outline),
      runId,
    }));
    const seams: { from: FabricationPoint; to: FabricationPoint }[] = [];
    for (let i = 0; i < runParts.length; i += 1) {
      for (let j = i + 1; j < runParts.length; j += 1) {
        const runA = members.find((run) => run.id === runParts[i]!.runId)!;
        const runB = members.find((run) => run.id === runParts[j]!.runId)!;
        const seam = seamBetween(runA.planOutline, runB.planOutline);
        if (seam) seams.push(seam);
      }
    }
    let parts: SlabCut[] = runParts.map(({ runId: _runId, ...cut }) => cut);
    if (slab) {
      const split = parts.map((part) => splitLong(part, slab.lengthIn));
      parts = split.flatMap((s) => s.parts);
      seams.push(...split.flatMap((s) => s.seams));
    }
    pieces.push({ ...whole, planOutline: hull(allPoints), runIds: members.map((run) => run.id), parts, seams });
  }
  return pieces;
}

/** Convex hull, for drawing a piece's overall outline. */
function hull(points: readonly FabricationPoint[]): FabricationPoint[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: FabricationPoint, a: FabricationPoint, b: FabricationPoint) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: FabricationPoint[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: FabricationPoint[] = [];
  for (const p of pts.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

type Free = { x: number; y: number; w: number; h: number };

/**
 * Fit rectangles onto slabs (guillotine, biggest first, best short-side fit,
 * 90 degree turns allowed). Returns the slabs with what is cut from each.
 */
export function fitCutsOnSlabs(cuts: readonly SlabCut[], slab: SlabSize): { slabs: SlabPlacement[][]; oversize: string[] } {
  const sorted = [...cuts].sort((a, b) => b.lengthIn * b.depthIn - a.lengthIn * a.depthIn || b.lengthIn - a.lengthIn);
  const slabs: { placements: SlabPlacement[]; free: Free[] }[] = [];
  const oversize: string[] = [];
  const tryPlace = (s: { placements: SlabPlacement[]; free: Free[] }, cut: SlabCut): boolean => {
    let best: { fi: number; rotated: boolean; score: number } | null = null;
    s.free.forEach((f, fi) => {
      for (const rotated of [false, true]) {
        const w = rotated ? cut.depthIn : cut.lengthIn;
        const h = rotated ? cut.lengthIn : cut.depthIn;
        if (w <= f.w + 1e-6 && h <= f.h + 1e-6) {
          const score = Math.min(f.w - w, f.h - h);
          if (!best || score < best.score) best = { fi, rotated, score };
        }
      }
    });
    if (!best) return false;
    const { fi, rotated } = best as { fi: number; rotated: boolean };
    const f = s.free[fi]!;
    const w = rotated ? cut.depthIn : cut.lengthIn;
    const h = rotated ? cut.lengthIn : cut.depthIn;
    s.placements.push({ cutId: cut.id, label: cut.label, x: f.x, y: f.y, lengthIn: w, depthIn: h, rotated });
    s.free.splice(fi, 1);
    // Split the leftover along the shorter leftover axis.
    const right = { x: f.x + w, y: f.y, w: f.w - w, h };
    const below = { x: f.x, y: f.y + h, w: f.w, h: f.h - h };
    const rightTall = { x: f.x + w, y: f.y, w: f.w - w, h: f.h };
    const belowShort = { x: f.x, y: f.y + h, w, h: f.h - h };
    const [a, b] = f.w - w < f.h - h ? [right, below] : [rightTall, belowShort];
    for (const r of [a, b]) if (r.w > 1 && r.h > 1) s.free.push(r);
    return true;
  };
  for (const cut of sorted) {
    const fitsAtAll = (cut.lengthIn <= slab.lengthIn + 1e-6 && cut.depthIn <= slab.widthIn + 1e-6)
      || (cut.depthIn <= slab.lengthIn + 1e-6 && cut.lengthIn <= slab.widthIn + 1e-6);
    if (!fitsAtAll) { oversize.push(cut.label); continue; }
    if (slabs.some((s) => tryPlace(s, cut))) continue;
    const s = { placements: [] as SlabPlacement[], free: [{ x: 0, y: 0, w: slab.lengthIn, h: slab.widthIn }] };
    tryPlace(s, cut);
    slabs.push(s);
  }
  return { slabs: slabs.map((s) => s.placements), oversize };
}

/**
 * Slab count for the chosen seam option.
 *  - no-seams: each piece whole. A piece bigger than a slab can't go on whole;
 *    it is listed in `oversize` and counted by its seam parts so the count is
 *    never short.
 *  - seams: the seam parts, nested. Never more slabs than no-seams.
 */
export function fitCountertopSlabs(pieces: readonly SlabPiece[], slab: SlabSize, mode: CountertopSeamMode): SlabFit {
  const fitsWhole = (piece: SlabPiece): boolean =>
    (piece.lengthIn <= slab.lengthIn + 1e-6 && piece.depthIn <= slab.widthIn + 1e-6)
    || (piece.depthIn <= slab.lengthIn + 1e-6 && piece.lengthIn <= slab.widthIn + 1e-6);
  const wholeOrParts = (piece: SlabPiece): SlabCut[] => (fitsWhole(piece) ? [piece] : piece.parts);
  const oversizeWhole = pieces.filter((piece) => !fitsWhole(piece)).map((piece) => piece.label);
  const noSeamCuts = pieces.flatMap(wholeOrParts);
  const noSeam = fitCutsOnSlabs(noSeamCuts, slab);
  const noSeamFit: SlabFit = { mode: "no-seams", slabCount: noSeam.slabs.length, slabs: noSeam.slabs, cuts: noSeamCuts, oversize: [...oversizeWhole, ...noSeam.oversize], seamsCut: oversizeWhole.length > 0 };
  if (mode === "no-seams") return noSeamFit;
  const seamCuts = pieces.flatMap((piece) => piece.parts);
  const seam = fitCutsOnSlabs(seamCuts, slab);
  if (seam.slabs.length >= noSeam.slabs.length) {
    // Cutting seams saves nothing here, so the pieces stay whole.
    return { ...noSeamFit, mode: "seams" };
  }
  return { mode: "seams", slabCount: seam.slabs.length, slabs: seam.slabs, cuts: seamCuts, oversize: seam.oversize, seamsCut: true };
}

export type CountertopSlabPlan = {
  slab: SlabSize;
  pieces: SlabPiece[];
  noSeams: SlabFit;
  seams: SlabFit;
};

/** Both options for one slab size, so the drawing and the cart share one answer. */
export function countertopSlabPlan(
  sheet: CountertopFabricationSheet | null | undefined,
  slabSizeText: string | null | undefined,
  scope: SlabScope | "all" = "all",
): CountertopSlabPlan | null {
  const slab = parseSlabSize(slabSizeText);
  if (!slab) return null;
  const pieces = countertopSlabPieces(sheet, slab).filter((piece) => scope === "all" || piece.scope === scope);
  if (pieces.length === 0) return null;
  return { slab, pieces, noSeams: fitCountertopSlabs(pieces, slab, "no-seams"), seams: fitCountertopSlabs(pieces, slab, "seams") };
}

function size(n: number): string {
  return Number.isInteger(n) ? String(n) : String(round1(n));
}

/** Cart note, e.g. "No seams: 2 pieces (115×50, 118×35.5) on 126×63 slabs = 2 slabs". */
export function slabFitNote(fit: SlabFit, slab: SlabSize): string {
  const label = fit.mode === "no-seams" ? "No seams" : fit.seamsCut ? "Seams approved" : "Seams approved, none needed";
  const list = fit.cuts.map((cut) => `${size(cut.lengthIn)}×${size(cut.depthIn)}`).join(", ");
  const n = fit.cuts.length;
  const base = `${label}: ${n} ${n === 1 ? "piece" : "pieces"} (${list}) on ${size(slab.lengthIn)}×${size(slab.widthIn)} slabs = ${fit.slabCount} ${fit.slabCount === 1 ? "slab" : "slabs"}`;
  return fit.oversize.length ? `${base}. Too big for one slab, needs a seam: ${fit.oversize.join(", ")}` : base;
}
