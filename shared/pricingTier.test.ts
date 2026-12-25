import { describe, expect, it } from "vitest";
import { resolvePricingFor, resolveStorefrontTier } from "./pricingTier";

describe("resolveStorefrontTier for admin accounts", () => {
  it("uses the assigned homeowner tier instead of forcing wholesale", () => {
    expect(resolveStorefrontTier({ role: "admin", pricingTier: "homeowner" })).toBe("homeowner");
    expect(resolvePricingFor({ role: "admin", pricingTier: "homeowner" })).toMatchObject({
      audience: "admin",
      canSeeTradePricing: true,
    });
  });

  it("still honors an admin assigned wholesale or contractor", () => {
    expect(resolveStorefrontTier({ role: "admin", pricingTier: "wholesale" })).toBe("wholesale");
    expect(resolveStorefrontTier({ role: "admin", pricingTier: "contractor" })).toBe("contractor");
  });

  it("defaults an admin with no assigned tier to homeowner retail", () => {
    expect(resolveStorefrontTier({ role: "admin" })).toBe("homeowner");
    expect(resolvePricingFor({ role: "admin" }).canSeeTradePricing).toBe(true);
  });
});
