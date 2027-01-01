import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { resolveStorefrontTier, resolveTierPrice } from "@shared/pricingTier";

const cartSource = readFileSync(resolve(process.cwd(), "client/src/pages/Cart.tsx"), "utf8");

const sku = {
  wholesalePrice: "40",
  contractorPrice: "55",
  homeownerPrice: "80",
};

describe("Cart viewer pricing tier", () => {
  it("uses viewerTier for both live cabinet prices and the Pricing tier label", () => {
    expect(cartSource).toContain("const viewerTier = resolveStorefrontTier(user);");
    expect(cartSource).toContain("resolveTierPrice(viewerTier, r)");
    expect(cartSource).toContain("Pricing tier");
    expect(cartSource).toContain("{priceLabelTier}");
    expect(cartSource).toContain("cartPriceLockApplies(item, viewerTier)");
    expect(cartSource).toContain("repriceCartItemsForViewer(items, viewerTier)");
    expect(cartSource).not.toContain('user?.role === "admin"');
    expect(cartSource).not.toContain('tier: "wholesale"');
    expect(cartSource).not.toContain("{item.tier}</Badge>");
  });

  it("quotes homeowner retail for an admin whose assigned tier is homeowner", () => {
    const tom = { role: "admin", pricingTier: "homeowner" };
    const viewerTier = resolveStorefrontTier(tom);
    expect(viewerTier).toBe("homeowner");
    expect(resolveTierPrice(viewerTier, sku)).toBe(80);
  });
});
