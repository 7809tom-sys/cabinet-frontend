// The countertop slab layout drawing (Tom, Nov 30 2026). It draws exactly the
// pieces, seams and slab fitting that set the cart's slab count, all read from
// lib/countertopSlabPieces, so the drawing and the cart can never disagree.
import type { CountertopFabricationSheet, FabricationPoint } from "@/lib/countertopFabricationSheet";
import type { CountertopSlabPlan, SlabFit } from "@/lib/countertopSlabPieces";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10));
const path = (points: readonly FabricationPoint[]) => points.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ") + " Z";

function bounds(points: readonly FabricationPoint[]) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
}

/** Top-down plan of the countertop pieces, with the proposed seams in red when `showSeams`. */
export function CountertopPiecePlan({ sheet, plan, showSeams, testId }: { sheet: CountertopFabricationSheet; plan: CountertopSlabPlan; showSeams: boolean; testId?: string }) {
  const runs = sheet.runs.filter((run) => plan.pieces.some((piece) => piece.runIds.includes(run.id)));
  const all = runs.flatMap((run) => run.planOutline);
  if (all.length === 0) return null;
  const b = bounds(all);
  const pad = 14;
  const w = b.maxX - b.minX + pad * 2;
  const unit = w / 40;
  // Room under the pieces for their size labels.
  const h = b.maxY - b.minY + pad * 2 + unit * 2.2;
  return (
    <svg data-testid={testId} viewBox={`${b.minX - pad} ${b.minY - pad} ${w} ${h}`} className="h-auto w-full max-h-56 rounded border bg-white" role="img" aria-label="Countertop pieces">
      {runs.map((run) => (
        <path key={run.id} d={path(run.planOutline)} fill="#e8e2d6" stroke="#3b2f1c" strokeWidth={unit * 0.14} strokeLinejoin="round" />
      ))}
      {/* Where runs meet: a red dashed seam when seams are approved, otherwise one whole piece (the joint is painted over). */}
      {plan.pieces.flatMap((piece) => piece.seams.map((seam, i) => (
        <line
          key={`${piece.id}-seam-${i}`}
          data-seam={showSeams ? "shown" : "hidden"}
          x1={seam.from.x} y1={seam.from.y} x2={seam.to.x} y2={seam.to.y}
          stroke={showSeams ? "#dc2626" : "#e8e2d6"}
          strokeWidth={showSeams ? unit * 0.3 : unit * 0.2}
          strokeDasharray={showSeams ? `${unit * 0.6} ${unit * 0.4}` : undefined}
        />
      )))}
      {plan.pieces.map((piece) => {
        const pb = bounds(piece.planOutline);
        return (
          <text key={`${piece.id}-label`} x={(pb.minX + pb.maxX) / 2} y={pb.maxY + unit * 1.6} fontSize={unit * 1.1} textAnchor="middle" dominantBaseline="middle" fill="#1a2744" fontWeight={600}>
            {piece.label}: {fmt(piece.lengthIn)}″ × {fmt(piece.depthIn)}″
          </text>
        );
      })}
    </svg>
  );
}

/** Each slab with the pieces cut from it. */
export function CountertopSlabSheets({ fit, plan, testId }: { fit: SlabFit; plan: CountertopSlabPlan; testId?: string }) {
  const { lengthIn: L, widthIn: W } = plan.slab;
  const unit = L / 40;
  return (
    <div data-testid={testId} className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      {fit.slabs.map((placements, index) => (
        <figure key={index} className="space-y-0.5">
          <svg viewBox={`-2 -2 ${L + 4} ${W + 4}`} className="h-auto w-full rounded border bg-white" role="img" aria-label={`Slab ${index + 1}`}>
            <rect x={0} y={0} width={L} height={W} fill="#f5f3ef" stroke="#8a7a5c" strokeWidth={unit * 0.15} />
            {placements.map((p) => (
              <g key={p.cutId}>
                <rect x={p.x} y={p.y} width={p.lengthIn} height={p.depthIn} fill="#c9b994" stroke="#3b2f1c" strokeWidth={unit * 0.12} />
                {(() => {
                  const text = `${p.label} ${fmt(p.rotated ? p.depthIn : p.lengthIn)}×${fmt(p.rotated ? p.lengthIn : p.depthIn)}`;
                  const vertical = p.rotated && p.depthIn > p.lengthIn;
                  const along = vertical ? p.depthIn : p.lengthIn;
                  const across = vertical ? p.lengthIn : p.depthIn;
                  const size = Math.min(unit * 2.4, across * 0.42, (along * 0.92) / (text.length * 0.56));
                  const cx = p.x + p.lengthIn / 2;
                  const cy = p.y + p.depthIn / 2;
                  return (
                    <text x={cx} y={cy} fontSize={size} textAnchor="middle" dominantBaseline="middle" fill="#1a2744" transform={vertical ? `rotate(-90 ${cx} ${cy})` : undefined}>
                      {text}
                    </text>
                  );
                })()}
              </g>
            ))}
          </svg>
          <figcaption className="text-[10px] text-muted-foreground">Slab {index + 1} of {fit.slabCount} · {fmt(L)}″ × {fmt(W)}″</figcaption>
        </figure>
      ))}
    </div>
  );
}
