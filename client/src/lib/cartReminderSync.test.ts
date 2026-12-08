import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { restorableCartItems } from "./cartReminderSync";

const line = { masterCode: "B24", name: "Base 24", styleId: 3, styleLabel: "Shaker White", distributorId: 1, tier: "Homeowner", unitPrice: 200, qty: 1 };

describe("restorableCartItems", () => {
  it("keeps saved lines that look like cart lines", () => {
    expect(restorableCartItems([line])).toEqual([line]);
  });

  it("drops anything else", () => {
    expect(restorableCartItems(null)).toEqual([]);
    expect(restorableCartItems("x")).toEqual([]);
    expect(restorableCartItems([{ ...line, qty: 0 }, { ...line, masterCode: 5 }, 7, null])).toEqual([]);
  });
});

describe("cart reminder wiring", () => {
  const source = readFileSync(resolve(__dirname, "cartReminderSync.ts"), "utf8");
  const cartContext = readFileSync(resolve(__dirname, "../contexts/CartContext.tsx"), "utf8");

  it("saves only for a signed-in shopper, after the saved-cart check", () => {
    expect(source).toContain("if (!signedIn || !restoreDone) return;");
  });

  it("starts from an empty cart so a page load cannot wipe a cart saved on another device", () => {
    expect(source).toContain('const EMPTY = "[]";');
  });

  it("restores only into an empty cart", () => {
    expect(cartContext).toContain("current.length === 0 ? saved");
  });

  it("is keyed to the store the shopper is in", () => {
    expect(cartContext).toContain("useCartReminderSync({ storeSlug: affiliateSlugForStoreScope(scope)");
  });
});
