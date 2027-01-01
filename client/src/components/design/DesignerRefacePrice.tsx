import { useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { refaceCutListCsv, refaceProgress, type DesignerRefaceWall } from "@/lib/designerReface";
import { useFlipPhase3PricingApi } from "@/lib/flipPhase3PricingApi";
import { buildFlipPhase3Comparison, flipLayoutItemsFromDrafts, formatUsd, type FlipPhase3PricingConfig } from "@/lib/flipPhase3Quote";
import { trpc } from "@/lib/trpc";
import { findFlipRefaceMaterial } from "@shared/flipPricingConfig";
import type { PricingTier } from "@shared/pricingTier";

type Props = { walls: readonly DesignerRefaceWall[]; tier: PricingTier; newCabinetsUsd: number | null };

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

export function DesignerRefacePriceView({ walls, tier, newCabinetsUsd, config }: Props & { config: Partial<FlipPhase3PricingConfig> }) {
  const [materialId, setMaterialId] = useState<string | null>(null);
  const progress = refaceProgress(walls);
  const quote = useMemo(() => buildFlipPhase3Comparison(flipLayoutItemsFromDrafts(walls.flatMap((wall) => wall.items)), {
    pricingTier: tier, pricingConfig: config, refaceMaterialId: materialId,
  }), [walls, tier, config, materialId]);
  const materials = quote.pricingConfig.refaceMaterials;
  const material = findFlipRefaceMaterial(materials, materialId ?? quote.pricingConfig.defaultRefaceMaterialId);
  const downloadCutList = () => {
    const csv = refaceCutListCsv(walls, material.name);
    if (!csv) return;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "refacing-cut-list.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <section aria-label="Refacing price" data-testid="designer-reface-price" className="space-y-4 rounded-lg border p-4">
      <label className="flex flex-wrap items-center gap-2 text-sm font-medium">Door material
        <select className="h-9 rounded border bg-white px-2" value={material.id} onChange={(event) => setMaterialId(event.target.value)}>
          {materials.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">Reface</h3>
          {progress.ready
            ? <p className="text-2xl font-bold" data-testid="designer-reface-total">{formatUsd(quote.reface.totalUsd)}</p>
            : <p className="flex items-center gap-2 text-sm" data-testid="designer-reface-locked"><Lock aria-hidden className="h-4 w-4" />Check every piece to see the price. {progress.done} of {progress.total} done.</p>}
        </div>
        <div>
          <h3 className="text-sm font-semibold">New cabinets</h3>
          {newCabinetsUsd == null
            ? <p className="text-sm">Not every cabinet has a price yet.</p>
            : <p className="text-2xl font-bold">{formatUsd(newCabinetsUsd)}</p>}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">The refacing price is an estimate for doors, drawer fronts and knobs or pulls. Hinges, end panels and veneer: price to come. Shipping, tax and labor are not included in either price.</p>
      {progress.ready && <Button type="button" variant="outline" size="sm" onClick={downloadCutList}>Download cut list</Button>}
    </section>
  );
}
