import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FLIP_ADA_NOTICE,
  formatUsd,
  type FlipDesignerMode,
  type FlipPhase3Comparison,
  type FlipPhase3QuoteSide,
  type FlipProjectGoal,
} from "@/lib/flipPhase3Quote";

function CountRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function QuoteCard({
  side,
  highlight,
  opening,
  onOpenDesigner,
}: {
  side: FlipPhase3QuoteSide;
  highlight: boolean;
  opening: boolean;
  onOpenDesigner: (mode: FlipDesignerMode) => void;
}) {
  return (
    <Card className={highlight ? "border-[#b88a3d] shadow-md" : ""} data-testid={`flip-quote-${side.mode}`}>
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-xl">{side.title}</CardTitle>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{side.estimateLabel}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {side.mode === "reface" ? (
          <div className="space-y-1.5">
            <CountRow label="Detected doors" value={side.counts.doorCount} />
            <CountRow label="Drawer fronts" value={side.counts.drawerFrontCount} />
            <CountRow label="Exposed end panels" value={side.counts.exposedEndPanelCount} />
            <CountRow label="Hardware" value={side.counts.hardwareCount} />
          </div>
        ) : (
          <div className="space-y-1.5">
            <CountRow label="Base cabinets" value={side.counts.baseCabinetCount} />
            <CountRow label="Wall cabinets" value={side.counts.wallCabinetCount} />
            <CountRow label="Tall cabinets" value={side.counts.tallCabinetCount} />
            <p className="rounded-md border border-sky-200 bg-sky-50 p-2 text-xs leading-5 text-sky-950">
              Auto Design New Construction rules optimize the replacement layout for standard cabinet widths,
              appliance openings and fillers.
            </p>
          </div>
        )}

        <div className="space-y-1.5 rounded-md border bg-muted/20 p-3">
          {side.lines.map((entry) => (
            <div key={entry.key} className="flex items-center justify-between gap-3 text-xs">
              <span>
                {entry.label} × {entry.quantity}
              </span>
              <span className="tabular-nums">{formatUsd(entry.amountUsd)}</span>
            </div>
          ))}
          {side.freightUsd > 0 && (
            <div className="flex items-center justify-between gap-3 text-xs font-semibold" data-testid="flip-ltl-freight">
              <span>RTA LTL freight</span>
              <span className="tabular-nums">~{formatUsd(side.freightUsd)}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-3 border-t pt-2 text-sm font-semibold">
            <span>Estimate total</span>
            <span className="tabular-nums">{formatUsd(side.totalUsd)}</span>
          </div>
          <p className="text-[11px] leading-5 text-muted-foreground">
            20% margin floor built in. This is an estimate, not a checkout price.
          </p>
        </div>

        {side.needsInput && (
          <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950" data-testid="flip-quote-needs-input">
            NEEDS INPUT: {side.needsInputItems.join(", ") || "one or more detected items still need a measurement."}
          </p>
        )}

        <ul className="list-disc space-y-1 pl-4 text-xs leading-5 text-muted-foreground">
          {side.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>

        <Button
          type="button"
          className="w-full"
          disabled={opening}
          onClick={() => onOpenDesigner(side.mode)}
          data-testid={`flip-open-3d-${side.mode}`}
        >
          Open in Editable 3D Designer
        </Button>
      </CardContent>
    </Card>
  );
}

export function FlipPhase3ComparePanel({
  comparison,
  projectGoal,
  opening,
  onOpenDesigner,
}: {
  comparison: FlipPhase3Comparison;
  projectGoal: FlipProjectGoal;
  opening: boolean;
  onOpenDesigner: (mode: FlipDesignerMode) => void;
}) {
  const showReface = projectGoal !== "new_kitchen";
  const showNewKitchen = projectGoal !== "reface";
  return (
    <section className="space-y-3" data-testid="flip-phase3-compare">
      <div>
        <h3 className="font-serif text-xl font-bold">Reface vs. New Kitchen</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Side-by-side estimates from the detected layout. Numbers stay labeled as estimates until a supplier quote is confirmed.
        </p>
        {comparison.isAda && (
          <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950">
            {FLIP_ADA_NOTICE} Bases calibrate to {comparison.baseHeightIn}&quot; + 1.5&quot; countertop = {comparison.counterHeightIn}&quot; max.
          </p>
        )}
      </div>
      <div className={`grid gap-4 ${showReface && showNewKitchen ? "lg:grid-cols-2" : ""}`}>
        {showReface && (
          <QuoteCard
            side={comparison.reface}
            highlight={projectGoal === "reface" || projectGoal === "compare"}
            opening={opening}
            onOpenDesigner={onOpenDesigner}
          />
        )}
        {showNewKitchen && (
          <QuoteCard
            side={comparison.newKitchen}
            highlight={projectGoal === "new_kitchen" || projectGoal === "compare"}
            opening={opening}
            onOpenDesigner={onOpenDesigner}
          />
        )}
      </div>
    </section>
  );
}
