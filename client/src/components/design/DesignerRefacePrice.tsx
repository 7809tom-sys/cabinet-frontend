import { Button } from "@/components/ui/button";
import { refaceCutListCsv, refaceProgress, type DesignerRefaceWall } from "@/lib/designerReface";
import { priceDesignerReface } from "@/lib/designerRefacePrice";
import { useFlipPhase3PricingApi } from "@/lib/flipPhase3PricingApi";
import { formatUsd, normalizeFlipPhase3PricingConfig, type FlipPhase3PricingConfig } from "@/lib/flipPhase3Quote";
import { REFACE_DOORS, refaceMaterialsFor, type RefaceDoorChoice } from "@/lib/refaceDoorChoice";
import { trpc } from "@/lib/trpc";
import type { PricingTier } from "@shared/pricingTier";

type Props = { walls: readonly DesignerRefaceWall[]; tier: PricingTier; newCabinetsUsd: number | null; choice: RefaceDoorChoice };

/** Shown only to people the Flip My Kitchen and refacing switches in admin let in. */
export function DesignerRefacePrice(props: Props) {
  const access = trpc.flipMyKitchen.access.useQuery(undefined, { staleTime: 60_000 });
  const allowed = Boolean(access.data?.canUseFeature && access.data?.canUseReface);
  return allowed ? <LivePrice {...props} /> : null;
}

function LivePrice(props: Props) {
  const api = useFlipPhase3PricingApi();
  const live = api.getPricingConfig!.useQuery(undefined, { retry: false });
  // Never quote from the built-in fallback rates: a wrong price is worse than none.
  if (live.error) return <p role="alert" className="text-sm text-red-800">The refacing price could not be loaded. Your sizes are not affected.</p>;
  if (!live.data) return <p className="text-sm text-muted-foreground">Loading refacing prices…</p>;
  return <DesignerRefacePriceView {...props} config={live.data as Partial<FlipPhase3PricingConfig>} />;
}

export function DesignerRefacePriceView({ walls, tier, newCabinetsUsd, choice, config }: Props & { config: Partial<FlipPhase3PricingConfig> }) {
  const pricing = normalizeFlipPhase3PricingConfig(config);
  const progress = refaceProgress(walls);
  const door = REFACE_DOORS.find((entry) => entry.id === choice.door);
  const material = choice.finish ? refaceMaterialsFor(choice.finish, pricing.refaceMaterials).find((entry) => entry.id === choice.materialId) : undefined;
  const reface = material && door ? priceDesignerReface(walls, material, tier, pricing) : null;
  const allMeasured = reface != null && reface.pieces > 0 && reface.measured === reface.pieces;
  const difference = allMeasured && newCabinetsUsd != null && reface.priceUsd > 0 ? newCabinetsUsd - reface.priceUsd : null;
  const downloadCutList = () => {
    const csv = refaceCutListCsv(walls, material?.name ?? "Not picked");
    if (!csv) return;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "refacing-cut-list.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section aria-label="Refacing and new cabinet prices" data-testid="designer-reface-price" className="space-y-4 rounded-lg border p-4 text-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Reface these cabinets</h3>
          <p className="text-2xl font-bold" data-testid="designer-reface-total">{reface && reface.measured > 0 ? formatUsd(reface.priceUsd) : "No price yet"}</p>
          <p className={allMeasured ? "text-green-700" : "text-red-700"}>
            {!door ? "Pick the door first." : !choice.finish ? "Pick painted or stained." : !reface ? (choice.finish === "stain" ? "Pick the wood." : "Pick what it is made of.")
              : allMeasured ? `All ${reface.pieces} doors and drawer fronts measured.` : `${reface.measured} of ${reface.pieces} measured. The price covers only those.`}
          </p>
          {reface && door && material ? <p className="mt-1">{door.name}, {choice.finish === "paint" ? "painted" : "stained"}, {material.name}</p> : null}
        </div>
        <div>
          <h3 className="text-sm font-semibold">New cabinets</h3>
          {newCabinetsUsd == null
            ? <p className="text-sm">Not every cabinet has a price yet.</p>
            : <p className="text-2xl font-bold" data-testid="new-kitchen-price">{formatUsd(newCabinetsUsd)}</p>}
        </div>
      </div>
      {difference != null && difference > 0 ? <p className="font-semibold">Refacing materials are {formatUsd(difference)} less.</p> : null}
      <p className="text-xs text-muted-foreground">Materials only. Refacing is an estimate for the doors and drawer fronts that have been measured. It leaves out end panels, hinges, handles, shipping, and the work at the house.</p>
      {progress.ready && <Button type="button" variant="outline" size="sm" onClick={downloadCutList}>Download cut list</Button>}
    </section>
  );
}
