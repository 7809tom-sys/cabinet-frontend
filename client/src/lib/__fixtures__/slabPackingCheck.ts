/**
 * Test helper: checks a slab fit independently of the fitter. Every placed
 * outline stays inside its slab, no two parts overlap (exact convex polygon
 * intersection), and each placement has the same area as its part.
 */
import type { PieceSlabFit, SlabDimensions, SlabPoint } from "@shared/countertopSlabBilling";

const area = (poly: readonly SlabPoint[]) => {
  let a = 0;
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]!; a += p.x * q.y - q.x * p.y; });
  return a / 2;
};
const ccw = (poly: readonly SlabPoint[]) => (area(poly) < 0 ? [...poly].reverse() : [...poly]);

/** Area where two convex polygons overlap. */
export function convexOverlap(a: readonly SlabPoint[], b: readonly SlabPoint[]): number {
  let out = ccw(a);
  const clip = ccw(b);
  for (let i = 0; i < clip.length && out.length; i += 1) {
    const p = clip[i]!;
    const q = clip[(i + 1) % clip.length]!;
    const side = (s: SlabPoint) => (q.x - p.x) * (s.y - p.y) - (q.y - p.y) * (s.x - p.x);
    const next: SlabPoint[] = [];
    out.forEach((s, k) => {
      const e = out[(k + 1) % out.length]!;
      const ds = side(s);
      const de = side(e);
      if (ds >= 0) next.push(s);
      if ((ds >= 0) !== (de >= 0)) { const t = ds / (ds - de); next.push({ x: s.x + (e.x - s.x) * t, y: s.y + (e.y - s.y) * t }); }
    });
    out = next;
  }
  return out.length >= 3 ? Math.abs(area(out)) : 0;
}

export function slabFitProblems(fit: PieceSlabFit, slab: SlabDimensions): string[] {
  const problems: string[] = [];
  const parts = new Map(fit.parts.map((p) => [p.id, p]));
  fit.slabs.forEach((placements, s) => {
    for (const pl of placements) {
      for (const poly of pl.outline) for (const pt of poly) {
        if (pt.x < -1e-3 || pt.y < -1e-3 || pt.x > slab.lengthIn + 1e-3 || pt.y > slab.widthIn + 1e-3) problems.push(`slab ${s + 1}: ${pl.label} leaves the slab at ${pt.x},${pt.y}`);
      }
      if (pl.w > slab.lengthIn + 1e-3 || pl.h > slab.widthIn + 1e-3) problems.push(`slab ${s + 1}: ${pl.label} is ${pl.w}x${pl.h}`);
      const part = parts.get(pl.partId);
      const placedArea = pl.outline.reduce((t, poly) => t + Math.abs(area(poly)), 0);
      const partArea = part ? part.outline.reduce((t, poly) => t + Math.abs(area(poly)), 0) : 0;
      if (Math.abs(placedArea - partArea) > 0.5) problems.push(`${pl.label}: placed area ${placedArea} vs part ${partArea}`);
    }
    for (let i = 0; i < placements.length; i += 1) {
      for (let j = i + 1; j < placements.length; j += 1) {
        let overlap = 0;
        for (const a of placements[i]!.outline) for (const b of placements[j]!.outline) overlap += convexOverlap(a, b);
        if (overlap > 0.01) problems.push(`slab ${s + 1}: ${placements[i]!.label} overlaps ${placements[j]!.label} by ${overlap.toFixed(2)} sq in`);
      }
    }
  });
  const placedIds = fit.slabs.flat().map((p) => p.partId);
  if (new Set(placedIds).size !== placedIds.length) problems.push("a part is placed twice");
  for (const part of fit.parts) if (!placedIds.includes(part.id)) problems.push(`${part.label} is not placed`);
  return problems;
}
