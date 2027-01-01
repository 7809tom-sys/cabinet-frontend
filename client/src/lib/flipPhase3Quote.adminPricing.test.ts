import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_FLIP_PHASE3_PRICING,
  FLIP_DEFAULT_NEW_KITCHEN_SUPPLIER_NAME,
  FLIP_DEFAULT_REFACE_SUPPLIER_NAME,
  FLIP_PHASE3_PRICING_KEY,
  buildFlipPhase3Comparison,
  computeFlipAdminPriceView,
  formatUsd,
  readFlipPhase3PricingConfig,
  writeFlipPhase3PricingConfig,
  type FlipLayoutItem,
} from "./flipPhase3Quote";

function kitchen60005(): FlipLayoutItem[] {
  const items: FlipLayoutItem[] = [];
  for (let i = 0; i < 8; i += 1) {
    items.push({
      kind: "base_cabinet",
      label: `Base ${i + 1}`,
      widthIn: 30,
      fronts: [
        { kind: "door" },
        { kind: "door" },
        { kind: "drawer_front" },
        ...(i < 2 ? [{ kind: "drawer_front" }] : []),
      ],
    });
  }
  for (let i = 0; i < 9; i += 1) {
    items.push({
      kind: "wall_cabinet",
      label: `Wall ${i + 1}`,
      widthIn: 30,
      fronts: i < 3 ? [{ kind: "door" }, { kind: "door" }] : [{ kind: "door" }],
    });
  }
  return items;
}

afterEach(() => {
  try {
    localStorage.removeItem(FLIP_PHASE3_PRICING_KEY);
  } catch {
    /* node environment may not expose localStorage */
  }
});

describe("Flip Phase 3 admin pricing defaults", () => {
  it("defaults the Reface supplier to Innovation (Eagle) and New Kitchen to RTA Catalog", () => {
    expect(FLIP_DEFAULT_REFACE_SUPPLIER_NAME).toBe("Innovation (Eagle)");
    expect(FLIP_DEFAULT_NEW_KITCHEN_SUPPLIER_NAME).toBe("RTA Catalog");
    expect(DEFAULT_FLIP_PHASE3_PRICING.refaceSupplierName).toBe("Innovation (Eagle)");
    expect(DEFAULT_FLIP_PHASE3_PRICING.newKitchenSupplierName).toBe("RTA Catalog");
    expect(DEFAULT_FLIP_PHASE3_PRICING.refaceMarginPercent).toBe(20);
    expect(DEFAULT_FLIP_PHASE3_PRICING.newKitchenHomeownerMarkupPercent).toBe(55);

    const comparison = buildFlipPhase3Comparison(kitchen60005(), {
      pricingTier: "homeowner",
      recomputeFromCost: true,
    });
    expect(comparison.reface.supplierName).toBe("Innovation (Eagle)");
    expect(comparison.newKitchen.supplierName).toBe("RTA Catalog");
  });

  it("computes simultaneous Customer, Wholesale, and Your Cost prices for Admin", () => {
    const comparison = buildFlipPhase3Comparison(kitchen60005(), {
      pricingTier: "homeowner",
      recomputeFromCost: true,
    });
    const reface = computeFlipAdminPriceView(comparison.reface, comparison.pricingConfig);
    const next = computeFlipAdminPriceView(comparison.newKitchen, comparison.pricingConfig);
    expect(reface.yourCostUsd).toBe(comparison.reface.costUsd);
    expect(reface.wholesalePriceUsd).toBe(comparison.reface.costUsd);
    expect(reface.customerPriceUsd).toBeGreaterThan(reface.yourCostUsd);
    expect(reface.customerMarginUsd).toBeGreaterThan(0);
    expect(next.customerPriceUsd).toBe(13859.57);
    expect(next.wholesalePriceUsd).toBe(9225.53);
    expect(next.yourCostUsd).toBe(9225.53);
  });

  it("flows a saved Reface margin and supplier into Reface quotes", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem(key: string) {
        return store.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        store.set(key, value);
      },
    };
    writeFlipPhase3PricingConfig(
      { refaceMarginPercent: 30, refaceSupplierName: "Eagle Shop" },
      storage,
    );
    const config = readFlipPhase3PricingConfig(storage);
    expect(config.refaceMarginPercent).toBe(30);
    expect(config.refaceSupplierName).toBe("Eagle Shop");

    const comparison = buildFlipPhase3Comparison(kitchen60005(), {
      pricingTier: "homeowner",
      pricingConfig: config,
      recomputeFromCost: true,
    });
    expect(comparison.reface.totalUsd).toBeGreaterThan(comparison.reface.costUsd);
    expect(comparison.reface.supplierName).toBe("Eagle Shop");
    expect(comparison.newKitchen.supplierName).toBe("RTA Catalog");
    expect(comparison.reface.totalUsd).not.toBe(Math.round(4744 * 1.55 * 100) / 100);
  });
});
