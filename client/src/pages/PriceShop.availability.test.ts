import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const priceShop = readFileSync(new URL("./PriceShop.tsx", import.meta.url), "utf8");
const priceShop10x10 = readFileSync(new URL("./PriceShop10x10.tsx", import.meta.url), "utf8");
const kitchen = readFileSync(new URL("../components/priceShop/PriceShopKitchen.tsx", import.meta.url), "utf8");
const kitchenLogic = readFileSync(new URL("../lib/priceShopKitchen.ts", import.meta.url), "utf8");

describe("Price Shop unavailable cabinet status", () => {
  it("marks a line with no price Unavailable and shows a priced substitute instead", () => {
    expect(kitchenLogic).toContain('return "Unavailable"');
    expect(kitchen).toContain("PriceShopMoney");
    expect(priceShop).toContain("<PriceShopMoney line={item} field=\"unitPrice\" format=\"locale\" />");
    expect(priceShop).toContain("<PriceShopMoney line={item} field=\"lineTotal\" format=\"locale\" emphasize />");
    expect(priceShop).toContain("<PriceShopAlternativeNote line={item} />");
    expect(priceShop10x10).toContain("<PriceShopMoney line={item} field=\"unitPrice\" format=\"fixed\" />");
    expect(priceShop10x10).toContain("<PriceShopMoney line={item} field=\"lineTotal\" format=\"fixed\" emphasize />");
    expect(priceShop10x10).toContain("<PriceShopAlternativeNote line={item} />");
    expect(priceShop).not.toContain('text-muted-foreground text-xs">N/A');
    expect(priceShop10x10).not.toContain('text-muted-foreground text-xs">N/A');
  });

  it("shows an amber alternative badge in addition to the partial-availability badge", () => {
    expect(priceShop).toContain("<PriceShopAlternativeBadge style={style} />");
    expect(priceShop).toContain("% available");
    expect(priceShop10x10).toContain("<PriceShopAlternativeBadge style={style} />");
    expect(priceShop10x10).toContain("% complete");
    expect(kitchen).toContain("Suggested alternatives");
    expect(kitchen).toContain("Suggested alternative");
  });

  it("adds each style's whole kitchen on both Price Shop pages", () => {
    expect(kitchen).toContain("Add this kitchen to cart");
    expect(priceShop).toContain('layout="19L"');
    expect(priceShop10x10).toContain('layout="10x10"');
    expect(priceShop.match(/<AddPriceShopKitchenButton/g)?.length).toBe(2);
    expect(priceShop10x10.match(/<AddPriceShopKitchenButton/g)?.length).toBe(2);
    expect(kitchenLogic).toContain("cartForStyle");
    expect(kitchenLogic).toContain("missingLabels");
    expect(kitchenLogic).toContain("priceLocked: true");
  });
});
