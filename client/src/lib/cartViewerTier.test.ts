import { describe, expect, it } from "vitest";
import type { CartItem } from "@/contexts/CartContext";
import { cartPriceLockApplies, cartTierExceedsViewer, repriceCartItemsForViewer } from "./cartViewerTier";

const wholesaleLocked: CartItem = {
  masterCode: "SB36",
  name: "36\" Sink Base Cabinet",
  styleId: 330022,
  styleLabel: "Cinder Core",
  distributorId: 210002,
  tier: "wholesale",
  unitPrice: 286.09,
  priceLocked: true,
  qty: 1,
};

describe("cart viewer tier", () => {
  it("treats a wholesale cart line as above a signed-out Homeowner viewer", () => {
    expect(cartTierExceedsViewer("wholesale", "homeowner")).toBe(true);
    expect(cartTierExceedsViewer("homeowner", "homeowner")).toBe(false);
    expect(cartPriceLockApplies(wholesaleLocked, "homeowner")).toBe(false);
    expect(cartPriceLockApplies({ ...wholesaleLocked, tier: "homeowner" }, "homeowner")).toBe(true);
  });

  it("keeps the items, drops the wholesale label, and clears a trade price lock after sign-out", () => {
    const next = repriceCartItemsForViewer([wholesaleLocked], "homeowner");
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({
      masterCode: "SB36",
      qty: 1,
      tier: "homeowner",
      priceLocked: false,
      unitPrice: null,
    });
  });

  it("leaves a Homeowner cart unchanged", () => {
    const homeowner: CartItem = { ...wholesaleLocked, tier: "homeowner", unitPrice: 361.61, priceLocked: false };
    expect(repriceCartItemsForViewer([homeowner], "homeowner")).toEqual([homeowner]);
  });
});
