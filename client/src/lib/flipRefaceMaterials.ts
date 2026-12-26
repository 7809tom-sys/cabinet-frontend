/**
 * Live Innovation (Eagle) door materials for Flip My Kitchen.
 *
 * Pulls `flipMyKitchen.projects.getPricingConfig` when that procedure exists, then
 * falls back to the shared default catalog so intake never breaks while the
 * backend catalog is still deploying.
 */

import { useEffect, useMemo, useState } from "react";
import {
  FLIP_DEFAULT_PRICING_CONFIG,
  FLIP_DEFAULT_REFACE_SUPPLIER_NAME,
  resolveFlipRefaceMaterials,
  type FlipRefaceMaterial,
} from "@shared/flipPricingConfig";
import { useFlipPhase3PricingApi } from "@/lib/flipPhase3PricingApi";
import {
  FLIP_PHASE3_PRICING_EVENT,
  FLIP_PHASE3_PRICING_KEY,
  readFlipPhase3PricingConfig,
} from "@/lib/flipPhase3Quote";

const missingPricingQuery = {
  useQuery: () => ({ data: undefined, error: null }),
};

function materialsDiffer(
  left: readonly FlipRefaceMaterial[],
  right: readonly FlipRefaceMaterial[],
): boolean {
  if (left.length !== right.length) return true;
  return left.some((material, index) => {
    const other = right[index];
    return (
      !other ||
      material.id !== other.id ||
      material.doorPerSqFtUsd !== other.doorPerSqFtUsd ||
      material.drawerPerSqFtUsd !== other.drawerPerSqFtUsd ||
      material.endPanelPerSqFtUsd !== other.endPanelPerSqFtUsd
    );
  });
}

export function useFlipRefaceMaterials(): {
  materials: FlipRefaceMaterial[];
  supplierName: string;
} {
  const pricingApi = useFlipPhase3PricingApi();
  const liveProcedure =
    pricingApi.projects?.getPricingConfig ??
    pricingApi.getPricingConfig ??
    pricingApi.admin?.pricingConfig ??
    missingPricingQuery;
  const live = liveProcedure.useQuery(undefined, { retry: false });
  const [localConfig, setLocalConfig] = useState(() => readFlipPhase3PricingConfig());

  useEffect(() => {
    const sync = () => setLocalConfig(readFlipPhase3PricingConfig());
    const onStorage = (event: StorageEvent) => {
      if (event.key && event.key !== FLIP_PHASE3_PRICING_KEY) return;
      sync();
    };
    window.addEventListener(FLIP_PHASE3_PRICING_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(FLIP_PHASE3_PRICING_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const materials = useMemo(() => {
    const liveMaterials = resolveFlipRefaceMaterials(live.data);
    const localEdited = materialsDiffer(localConfig.refaceMaterials, FLIP_DEFAULT_PRICING_CONFIG.refaceMaterials);
    return localEdited ? localConfig.refaceMaterials : liveMaterials;
  }, [live.data, localConfig.refaceMaterials]);

  const liveSupplier =
    live.data && typeof live.data === "object" && "refaceSupplierName" in live.data
      ? String((live.data as { refaceSupplierName?: unknown }).refaceSupplierName ?? "").trim()
      : "";
  const supplierName = liveSupplier || localConfig.refaceSupplierName || FLIP_DEFAULT_REFACE_SUPPLIER_NAME;

  return { materials, supplierName };
}
