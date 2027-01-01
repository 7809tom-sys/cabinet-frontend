/** What the measured doors and drawer fronts cost, to set beside the new cabinets in the design. */
import type { FlipRefaceMaterial } from "@shared/flipPricingConfig";
import { computeFlipRefaceSqFtCostUsd, refaceSellFromCost, type FlipPhase3PricingConfig } from "@/lib/flipPhase3Quote";
import type { DesignerRefaceWall } from "@/lib/designerReface";
import { frontInches } from "@/lib/refaceFronts";

export type RefacePriceTier = "homeowner" | "contractor" | "wholesale";
export type DesignerRefacePrice = { pieces: number; measured: number; priceUsd: number };

/** Only pieces somebody measured are priced. Nothing is guessed from the cabinet size. */
export function priceDesignerReface(walls: readonly DesignerRefaceWall[], material: FlipRefaceMaterial, tier: RefacePriceTier, config: FlipPhase3PricingConfig): DesignerRefacePrice {
  const fronts = walls.flatMap((wall) => wall.items.flatMap((item) => item.fronts));
  const measured = fronts.flatMap((front) => {
    const widthIn = frontInches(front.widthText);
    const heightIn = frontInches(front.heightText);
    return front.tapeConfirmed && widthIn && heightIn ? [{ kind: front.kind, widthIn, heightIn }] : [];
  });
  const cost = measured.length === 0 ? 0 : computeFlipRefaceSqFtCostUsd([{ kind: "base_cabinet", fronts: measured }], { refaceMaterialId: material.id, materials: [material], hardwareCount: 0 });
  return { pieces: fronts.length, measured: measured.length, priceUsd: cost > 0 ? refaceSellFromCost(cost, tier, config) : 0 };
}
