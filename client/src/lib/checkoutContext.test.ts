import { describe, expect, it } from "vitest";
import { checkoutUsesReadOnlyContext, resolveCheckoutTier } from "./checkoutContext";

describe("checkout context", () => {
  it("preserves a selected tier and otherwise applies the authenticated account tier", () => {
    expect(resolveCheckoutTier("Wholesale", "Contractor")).toBe("Contractor");
    expect(resolveCheckoutTier("Wholesale", undefined)).toBe("Homeowner");
    expect(resolveCheckoutTier(undefined, "wholesale")).toBe("Wholesale");
    expect(resolveCheckoutTier(undefined, "homeowner")).toBe("Homeowner");
    expect(resolveCheckoutTier(undefined, undefined)).toBe("Homeowner");
    expect(resolveCheckoutTier("homeowner", "Contractor")).toBe("Homeowner");
    expect(resolveCheckoutTier("Wholesale", "wholesale")).toBe("Wholesale");
  });

  it("keeps door style and pricing read-only at checkout", () => {
    expect(checkoutUsesReadOnlyContext()).toEqual({ styleEditable: false, pricingEditable: false });
  });
});
