// Countertop seam confirmation (Tom, Kitchen chat, Nov 30 2026, 4:15 and 4:28 PM ET):
// before the countertop goes in the cart, the customer sees the slab layout
// with the proposed seams marked and the slab count for each option, then
// approves the seams in those places or picks "No seams". Nothing is added to
// the cart until they choose; the choice sets the cart's slab quantity.
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CountertopFabricationSheet } from "@/lib/countertopFabricationSheet";
import { countertopSlabPlan, type CountertopSeamMode, type SlabFit } from "@/lib/countertopSlabPieces";
import { CountertopPiecePlan, CountertopSlabSheets } from "@/components/design/CountertopSlabLayoutDrawing";

const slabs = (n: number) => `${n} ${n === 1 ? "slab" : "slabs"}`;

export function CountertopSeamConfirmDialog({
  open,
  onOpenChange,
  sheet,
  slabSizeText,
  productName,
  value,
  onChoose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sheet: CountertopFabricationSheet | null;
  /** The chosen countertop product's own size text, e.g. 126" x 63". */
  slabSizeText: string | null;
  productName: string | null;
  value: CountertopSeamMode | null;
  onChoose: (mode: CountertopSeamMode) => void;
}) {
  const plan = useMemo(() => (sheet ? countertopSlabPlan(sheet, slabSizeText, "all") : null), [sheet, slabSizeText]);

  const option = (mode: CountertopSeamMode, fit: SlabFit | null, title: string, detail: string, button: string) => (
    <section
      data-testid={`countertop-seam-option-${mode}`}
      className={`min-w-0 space-y-2 rounded-lg border p-3 ${value === mode ? "border-[#1a2744] ring-2 ring-[#1a2744]/30" : "border-border"}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        {fit && <span className="text-sm font-bold text-[#1a2744]" data-testid={`countertop-seam-count-${mode}`}>{slabs(fit.slabCount)}</span>}
      </div>
      <p className="text-xs text-muted-foreground">{detail}</p>
      {plan && sheet && fit && (
        <>
          <CountertopPiecePlan plan={plan} fit={fit} showSeams={mode === "seams"} testId={`countertop-seam-plan-${mode}`} />
          <CountertopSlabSheets fit={fit} plan={plan} testId={`countertop-seam-slabs-${mode}`} />
          {fit.oversize.filter((label) => !fit.unplaced.includes(label)).length > 0 && (
            <p className="text-[11px] text-amber-700">Bigger than one slab, so it is cut where shown even with No seams: {fit.oversize.filter((label) => !fit.unplaced.includes(label)).join(", ")}.</p>
          )}
          {(fit.flagged ?? []).map((flag, i) => (
            <p key={`flag-${i}`} className="text-[11px] font-medium text-orange-600" data-testid={`countertop-seam-flag-${mode}`}>{flag.label}: {flag.note}.</p>
          ))}
          {fit.unplaced.length > 0 && (
            <p className="text-[11px] text-red-700" data-testid={`countertop-seam-unplaced-${mode}`}>Too big for this slab even when cut, so it is not counted: {fit.unplaced.join(", ")}.</p>
          )}
        </>
      )}
      <Button className="w-full" variant={value === mode ? "default" : "outline"} onClick={() => onChoose(mode)} data-testid={`countertop-seam-choose-${mode}`}>
        {button}{fit ? ` (${slabs(fit.slabCount)})` : ""}
      </Button>
    </section>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-1.5rem)] max-w-4xl overflow-y-auto sm:max-w-4xl" data-testid="countertop-seam-dialog">
        <DialogHeader>
          <DialogTitle>Countertop slab layout: seams or no seams?</DialogTitle>
          <DialogDescription>
            Your choice sets how many slabs are ordered{productName ? ` of ${productName}` : ""}. Each piece runs break to break (a range or fridge starts a new piece).
            {plan ? ` Slab size: ${plan.slab.lengthIn}″ × ${plan.slab.widthIn}″.` : ""}
          </DialogDescription>
        </DialogHeader>
        {!plan && (
          <p className="text-sm text-muted-foreground" data-testid="countertop-seam-no-plan">
            This countertop has no slab size on file, so the slab count comes from square feet. You can still say whether seams are OK.
          </p>
        )}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {option(
            "seams",
            plan?.seams ?? null,
            "Seams in these places",
            plan && plan.seams.seamsCut
              ? "The red dashed lines are the cuts: at a corner, or straight across a run. Every part keeps its true depth, and the parts share slabs to use fewer."
              : "Seams wouldn't save a slab here, so nothing extra is cut.",
            "Approve these seams",
          )}
          {option(
            "no-seams",
            plan?.noSeams ?? null,
            "No seams",
            "A piece that fits a slab stays whole. A piece bigger than the slab is still cut so the parts fit. This can take more slabs.",
            "No seams",
          )}
        </div>
        {plan && (
          <p className="text-xs text-muted-foreground" data-testid="countertop-seam-sink-note">
            {plan.sinkFound
              ? "Cuts stay 4″ or more off the sink (shown in blue); one goes through the sink's center only when that saves a slab. No cut is ever over a dishwasher."
              : "No sink was found in this design, so the cuts were not checked against a sink."}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
