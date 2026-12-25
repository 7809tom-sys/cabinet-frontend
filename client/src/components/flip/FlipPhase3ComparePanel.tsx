import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  isMissingFlipPricingProcedure,
  useFlipPhase3PricingApi,
} from "@/lib/flipPhase3PricingApi";
import {
  FLIP_ADA_NOTICE,
  FLIP_PHASE3_PRICING_EVENT,
  FLIP_PHASE3_PRICING_KEY,
  buildFlipPhase3Comparison,
  computeFlipAdminPriceView,
  formatFlipMarginLabel,
  formatUsd,
  normalizeFlipPhase3PricingConfig,
  readFlipPhase3PricingConfig,
  writeFlipPhase3PricingConfig,
  type FlipDesignerMode,
  type FlipLayoutItem,
  type FlipPhase3Comparison,
  type FlipPhase3PricingConfig,
  type FlipPhase3QuoteSide,
  type FlipProjectGoal,
} from "@/lib/flipPhase3Quote";
import { DEFAULT_PRICING_TIER, normalizeTier, type PricingTier } from "@shared/pricingTier";
import { findFlipRefaceMaterial, formatFlipRefaceMaterialRate } from "@shared/flipPricingConfig";
import { FlipRefaceMaterialSelect } from "@/components/flip/FlipRefaceMaterialSelect";
import { useFlipRefaceMaterials } from "@/lib/flipRefaceMaterials";

const missingPricingMutation = {
  mutateAsync: async () => {
    throw new Error("no procedure found: flipMyKitchen.admin.setPricingConfig");
  },
  isPending: false,
};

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
  isAdmin,
  pricingConfig,
  onPricingChange,
  onOpenDesigner,
  refaceMaterialId,
  onRefaceMaterialChange,
}: {
  side: FlipPhase3QuoteSide;
  highlight: boolean;
  opening: boolean;
  isAdmin: boolean;
  pricingConfig: FlipPhase3PricingConfig;
  onPricingChange: (patch: Partial<FlipPhase3PricingConfig>) => void;
  onOpenDesigner: (mode: FlipDesignerMode) => void;
  refaceMaterialId?: string;
  onRefaceMaterialChange?: (materialId: string) => void;
}) {
  const { materials, supplierName } = useFlipRefaceMaterials();
  const selectedMaterial = findFlipRefaceMaterial(
    pricingConfig.refaceMaterials.length > 0 ? pricingConfig.refaceMaterials : materials,
    refaceMaterialId ?? side.refaceMaterialId,
  );
  const isReface = side.mode === "reface";
  const marginValue = isReface
    ? pricingConfig.refaceMarginPercent
    : side.pricingTier === "contractor"
      ? pricingConfig.newKitchenContractorMarkupPercent
      : pricingConfig.newKitchenHomeownerMarkupPercent;
  const supplierValue = isReface ? pricingConfig.refaceSupplierName : pricingConfig.newKitchenSupplierName;
  const adminPrices = computeFlipAdminPriceView(side, pricingConfig);
  const adminMarginLabel = formatFlipMarginLabel({
    marginUsd: adminPrices.customerMarginUsd,
    marginPercent: adminPrices.customerMarginPercent,
  });

  return (
    <Card className={highlight ? "border-[#b88a3d] shadow-md" : ""} data-testid={`flip-quote-${side.mode}`}>
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-xl">{side.title}</CardTitle>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{side.estimateLabel}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {isReface ? (
          <div className="space-y-1.5">
            <CountRow label="Detected doors" value={side.counts.doorCount} />
            <CountRow label="Drawer fronts" value={side.counts.drawerFrontCount} />
            <CountRow label="Exposed end panels" value={side.counts.exposedEndPanelCount} />
            <CountRow label="Hardware" value={side.counts.hardwareCount} />
            <p className="rounded-md border border-[#e4d3b0] bg-[#fffaf1] p-2 text-xs leading-5" data-testid="flip-reface-material-summary">
              Door Material / Finish: {side.refaceMaterialRateLabel ?? formatFlipRefaceMaterialRate(selectedMaterial)}
            </p>
            {onRefaceMaterialChange && (
              <FlipRefaceMaterialSelect
                id="flip-estimate-reface-material"
                testId="flip-estimate-reface-material"
                value={selectedMaterial.id}
                materials={materials}
                supplierName={supplierName}
                onChange={onRefaceMaterialChange}
              />
            )}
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

          <div className="space-y-1 border-t pt-2">
            {isAdmin ? (
              <>
                <p className="text-sm font-semibold" data-testid={`flip-customer-price-${side.mode}`}>
                  Customer Price: {formatUsd(adminPrices.customerPriceUsd)}
                </p>
                <p className="text-sm font-semibold" data-testid={`flip-wholesale-price-${side.mode}`}>
                  Wholesale Price: {formatUsd(adminPrices.wholesalePriceUsd)}
                </p>
                <p className="text-sm font-semibold text-amber-800" data-testid={`flip-your-cost-${side.mode}`}>
                  {side.yourCostLabel}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold" data-testid={`flip-customer-estimate-${side.mode}`}>
                  {side.estimateLineLabel}
                </p>
                <p className="text-sm font-semibold text-amber-800" data-testid={`flip-your-cost-${side.mode}`}>
                  {side.yourCostLabel}
                </p>
              </>
            )}
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold" data-testid={`flip-margin-${side.mode}`}>
              <span>{isAdmin ? adminMarginLabel : formatFlipMarginLabel(side)}</span>
              {isAdmin && (
                <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                  {isReface ? "Margin %" : "Markup %"}
                  <Input
                    type="number"
                    min={0}
                    max={isReface ? 80 : 90}
                    step={0.5}
                    className="h-8 w-20"
                    value={isReface ? marginValue : pricingConfig.newKitchenHomeownerMarkupPercent}
                    data-testid={`flip-margin-input-${side.mode}`}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      if (!Number.isFinite(next)) return;
                      if (isReface) onPricingChange({ refaceMarginPercent: next });
                      else onPricingChange({ newKitchenHomeownerMarkupPercent: next });
                    }}
                  />
                </label>
              )}
            </div>
            <p className="text-[11px] leading-5 text-muted-foreground">{side.markupLabel}</p>
          </div>
          <p className="text-[11px] leading-5 text-muted-foreground">
            This is an estimate, not a checkout price.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm" data-testid={`flip-supplier-${side.mode}`}>
          <span className="font-semibold">Supplier: {side.supplierName}</span>
          {isAdmin && (
            <Input
              className="h-8 max-w-[14rem]"
              value={supplierValue}
              data-testid={`flip-supplier-input-${side.mode}`}
              onChange={(event) => {
                const next = event.target.value;
                if (isReface) onPricingChange({ refaceSupplierName: next });
                else onPricingChange({ newKitchenSupplierName: next });
              }}
            />
          )}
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
  isAdmin = false,
  pricingTier,
  layoutItems,
  isAda,
  refaceMaterialId,
  onRefaceMaterialChange,
}: {
  comparison: FlipPhase3Comparison;
  projectGoal: FlipProjectGoal;
  opening: boolean;
  onOpenDesigner: (mode: FlipDesignerMode) => void;
  isAdmin?: boolean;
  pricingTier?: PricingTier | string | null;
  layoutItems?: readonly FlipLayoutItem[];
  isAda?: boolean;
  refaceMaterialId?: string;
  onRefaceMaterialChange?: (materialId: string) => void;
}) {
  const { materials } = useFlipRefaceMaterials();
  const [pricingConfig, setPricingConfig] = useState<FlipPhase3PricingConfig>(() =>
    normalizeFlipPhase3PricingConfig({
      ...comparison.pricingConfig,
      ...readFlipPhase3PricingConfig(),
    }),
  );
  const pricingApi = useFlipPhase3PricingApi();
  const setPricingProcedure = pricingApi.updatePricingConfig ?? pricingApi.admin?.setPricingConfig ?? {
    useMutation: () => missingPricingMutation,
  };
  const savePricing = setPricingProcedure.useMutation();
  const tier = normalizeTier(pricingTier ?? comparison.pricingTier ?? DEFAULT_PRICING_TIER);

  useEffect(() => {
    setPricingConfig((current) =>
      normalizeFlipPhase3PricingConfig({
        ...current,
        ...comparison.pricingConfig,
        ...readFlipPhase3PricingConfig(),
      }),
    );
  }, [comparison.pricingConfig]);

  useEffect(() => {
    const syncFromStorage = () => setPricingConfig(readFlipPhase3PricingConfig());
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key !== FLIP_PHASE3_PRICING_KEY) return;
      syncFromStorage();
    };
    window.addEventListener(FLIP_PHASE3_PRICING_EVENT, syncFromStorage);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(FLIP_PHASE3_PRICING_EVENT, syncFromStorage);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const liveComparison = useMemo(() => {
    if (!layoutItems) {
      return {
        ...comparison,
        pricingConfig,
        reface: { ...comparison.reface, supplierName: pricingConfig.refaceSupplierName },
        newKitchen: { ...comparison.newKitchen, supplierName: pricingConfig.newKitchenSupplierName },
      };
    }
    return buildFlipPhase3Comparison(layoutItems, {
      isAda: isAda ?? comparison.isAda,
      pricingTier: tier,
      pricingConfig: { ...pricingConfig, refaceMaterials: materials },
      refaceMaterialId: refaceMaterialId ?? comparison.reface.refaceMaterialId,
      recomputeFromCost: true,
    });
  }, [comparison, isAda, layoutItems, materials, pricingConfig, refaceMaterialId, tier]);

  async function persistPricing(patch: Partial<FlipPhase3PricingConfig>) {
    const next = writeFlipPhase3PricingConfig({ ...pricingConfig, ...patch });
    setPricingConfig(next);
    try {
      await savePricing.mutateAsync(next);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error ?? "");
      if (!isMissingFlipPricingProcedure(message)) {
        /* local fallback already saved */
      }
    }
  }

  const showReface = projectGoal !== "new_kitchen";
  const showNewKitchen = projectGoal !== "reface";
  return (
    <section className="space-y-3" data-testid="flip-phase3-compare">
      <div>
        <h3 className="font-serif text-xl font-bold">Reface vs. New Kitchen</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Side-by-side estimates from the detected layout. Numbers stay labeled as estimates until a supplier quote is confirmed.
        </p>
        {liveComparison.isAda && (
          <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950">
            {FLIP_ADA_NOTICE} Bases calibrate to {liveComparison.baseHeightIn}&quot; + 1.5&quot; countertop = {liveComparison.counterHeightIn}&quot; max.
          </p>
        )}
      </div>
      {isAdmin && (
        <div className="rounded-md border bg-muted/20 p-3 text-xs" data-testid="flip-admin-pricing-bar">
          Admin pricing: Customer Price, Wholesale Price, and Your Cost stay visible together. Edit margin or supplier on
          each card. Changes recalculate the customer estimate immediately and stay saved on this device if the backend
          pricing config is not deployed yet.
        </div>
      )}
      <div className={`grid gap-4 ${showReface && showNewKitchen ? "lg:grid-cols-2" : ""}`}>
        {showReface && (
          <QuoteCard
            side={liveComparison.reface}
            highlight={projectGoal === "reface" || projectGoal === "compare"}
            opening={opening}
            isAdmin={isAdmin}
            pricingConfig={pricingConfig}
            onPricingChange={(patch) => void persistPricing(patch)}
            onOpenDesigner={onOpenDesigner}
            refaceMaterialId={refaceMaterialId ?? liveComparison.reface.refaceMaterialId}
            onRefaceMaterialChange={onRefaceMaterialChange}
          />
        )}
        {showNewKitchen && (
          <QuoteCard
            side={liveComparison.newKitchen}
            highlight={projectGoal === "new_kitchen" || projectGoal === "compare"}
            opening={opening}
            isAdmin={isAdmin}
            pricingConfig={pricingConfig}
            onPricingChange={(patch) => void persistPricing(patch)}
            onOpenDesigner={onOpenDesigner}
          />
        )}
      </div>
    </section>
  );
}
