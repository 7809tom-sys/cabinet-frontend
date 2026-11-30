// The countertop slab layout drawing (Tom, Nov 30 2026). It draws exactly the
// pieces, seams and slab fitting that set the cart's slab count, all read from
// lib/countertopSlabPieces (which fits with shared/countertopSlabBilling), so
// the drawing, the cart and the invoice can never disagree.
import type { FabricationPoint } from "@/lib/countertopFabricationSheet";
import type { CountertopSlabPlan, SlabFit } from "@/lib/countertopSlabPieces";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));
const path = (points: readonly FabricationPoint[]) => points.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ") + " Z";

function bounds(points: readonly FabricationPoint[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** Top-down plan of the countertop pieces, with the fit's seams in red when `showSeams`. */
export function CountertopPiecePlan({ plan, fit, showSeams, testId }: { plan: CountertopSlabPlan; fit: SlabFit; showSeams: boolean; testId?: string }) {
  const all = plan.pieces.flatMap((piece) => piece.runOutlines.flat());
  if (all.length === 0) return null;
  const b = bounds(all);
  const pad = 14;
  const w = b.maxX - b.minX + pad * 2;
  const unit = w / 40;
  const h = b.maxY - b.minY + pad * 2 + unit * 2.2;
  const fill = "#e8e2d6";
  return (
    <svg data-testid={testId} viewBox={`${b.minX - pad} ${b.minY - pad} ${w} ${h}`} className="h-auto w-full max-h-64 rounded border bg-white" role="img" aria-label="Countertop pieces">
      {plan.pieces.flatMap((piece) => piece.runOutlines.map((outline, i) => (
        <path key={`${piece.id}-${i}`} d={path(outline)} fill={fill} stroke="#3b2f1c" strokeWidth={unit * 0.14} strokeLinejoin="round" />
      )))}
      {/* Runs that touch are one piece: paint over where they meet. */}
      {plan.pieces.flatMap((piece) => piece.joints.map((joint, i) => (
        <line key={`${piece.id}-joint-${i}`} x1={joint.from.x} y1={joint.from.y} x2={joint.to.x} y2={joint.to.y} stroke={fill} strokeWidth={unit * 0.34} />
      )))}
      {(showSeams || fit.oversize.length > 0) && fit.seamLines.map((seam, i) => (
        <line key={`seam-${i}`} data-seam="shown" x1={seam.from.x} y1={seam.from.y} x2={seam.to.x} y2={seam.to.y}
          stroke="#dc2626" strokeWidth={unit * 0.3} strokeDasharray={`${unit * 0.6} ${unit * 0.4}`} />
      ))}
      {plan.pieces.map((piece) => {
        const pb = bounds(piece.runOutlines.flat());
        return (
          <text key={`${piece.id}-label`} x={(pb.minX + pb.maxX) / 2} y={pb.maxY + unit * 1.6} fontSize={unit * 1.1} textAnchor="middle" dominantBaseline="middle" fill="#1a2744" fontWeight={600}>
            {piece.label}: {fmt(piece.lengthIn)}″ × {fmt(piece.depthIn)}″
          </text>
        );
      })}
    </svg>
  );
}

/** Each slab with the parts cut from it. */
export function CountertopSlabSheets({ fit, plan, testId }: { fit: SlabFit; plan: CountertopSlabPlan; testId?: string }) {
  const { lengthIn: L, widthIn: W } = plan.slab;
  const unit = L / 40;
  const partById = new Map(fit.parts.map((part) => [part.id, part]));
  return (
    <div data-testid={testId} className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {fit.slabs.map((placements, index) => (
        <figure key={index} className="space-y-0.5">
          <svg viewBox={`-2 -2 ${L + 4} ${W + 4}`} className="h-auto w-full rounded border bg-white" role="img" aria-label={`Slab ${index + 1}`}>
            <rect x={0} y={0} width={L} height={W} fill="#f5f3ef" stroke="#8a7a5c" strokeWidth={unit * 0.15} />
            {placements.map((p) => {
              const part = partById.get(p.partId);
              const text = `${p.label} ${fmt(part?.lengthIn ?? Math.max(p.w, p.h))}×${fmt(part?.depthIn ?? Math.min(p.w, p.h))}`;
              const vertical = p.h > p.w;
              const along = vertical ? p.h : p.w;
              const across = vertical ? p.w : p.h;
              const size = Math.min(unit * 2.4, across * 0.42, (along * 0.92) / (text.length * 0.56));
              const cx = p.x + p.w / 2;
              const cy = p.y + p.h / 2;
              return (
                <g key={p.partId}>
                  <rect x={p.x} y={p.y} width={p.w} height={p.h} fill="#c9b994" stroke="#3b2f1c" strokeWidth={unit * 0.12} />
                  <text x={cx} y={cy} fontSize={size} textAnchor="middle" dominantBaseline="middle" fill="#1a2744" transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined}>{text}</text>
                </g>
              );
            })}
          </svg>
          <figcaption className="text-[10px] text-muted-foreground">Slab {index + 1} of {fit.slabCount} · {fmt(L)}″ × {fmt(W)}″</figcaption>
        </figure>
      ))}
    </div>
  );
}
