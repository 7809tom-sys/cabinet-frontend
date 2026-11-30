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
  const seamCount = plan ? plan.pieces.reduce((sum, piece) => sum + piece.seams.length, 0) : 0;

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
          <CountertopPiecePlan sheet={sheet} plan={plan} showSeams={mode === "seams"} testId={`countertop-seam-plan-${mode}`} />
          <CountertopSlabSheets fit={fit} plan={plan} testId={`countertop-seam-slabs-${mode}`} />
          {fit.oversize.length > 0 && (
            <p className="text-[11px] text-amber-700">Too big for one slab, so it needs a seam: {fit.oversize.join(", ")}.</p>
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
            seamCount > 0
              ? `The red dashed lines are where a piece may be cut and joined, so the parts can share slabs.${plan && !plan.seams.seamsCut ? " Here seams don't save a slab, so the pieces stay whole." : ""}`
              : "This layout has no place for a seam; every piece goes on whole.",
            "Approve these seams",
          )}
          {option(
            "no-seams",
            plan?.noSeams ?? null,
            "No seams",
            "Every piece is cut whole from a slab. This can take more slabs.",
            "No seams",
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
