import { describe, expect, it, vi } from "vitest";
import {
  alternativeDetail,
  cartItemsForKitchen,
  isPriceShopCartUnavailable,
  labeledCartName,
  lineIsAlternative,
  lineIsDimmed,
  lineMoneyLabel,
  loadPriceShopCart,
  missingKitchenNotice,
  priceShopCartErrorMessage,
  readPriceShopCart,
  styleOffersAlternative,
  type PriceShopCartKitchen,
} from "./priceShopKitchen";

const alternativeLine = {
  masterCode: "DCW-24-30",
  label: "Diagonal Corner Wall 24×30",
  qty: 1,
  available: true,
  unitPrice: "210.50",
  lineTotal: "210.50",
  isAlternative: true,
  alternativeMasterCode: "WER2430",
  alternativeReason: "Suggested alternative: WER2430, 24×30 easy-reach wall corner",
};

const missingLine = {
  masterCode: "B-18",
  label: 'Base 18"',
  qty: 2,
  available: false,
  unitPrice: null,
  lineTotal: null,
};

describe("Price Shop alternative display", () => {
  it("shows a price for a suggested alternative and keeps the layout cabinet", () => {
    expect(lineIsAlternative(alternativeLine)).toBe(true);
    expect(lineIsDimmed(alternativeLine)).toBe(false);
    expect(lineMoneyLabel(alternativeLine, "unitPrice", "fixed")).toBe("$210.50");
    expect(lineMoneyLabel(alternativeLine, "lineTotal", "fixed")).not.toBe("Unavailable");
    expect(alternativeLine.masterCode).toBe("DCW-24-30");
    expect(alternativeLine.label).toBe("Diagonal Corner Wall 24×30");
    expect(alternativeDetail(alternativeLine)).toBe(
      "Suggested alternative: WER2430, 24×30 easy-reach wall corner",
    );
  });

  it("still says Unavailable when a line has no price and no substitute", () => {
    expect(lineIsAlternative(missingLine)).toBe(false);
    expect(lineIsDimmed(missingLine)).toBe(true);
    expect(alternativeDetail(missingLine)).toBeNull();
    expect(lineMoneyLabel(missingLine, "unitPrice", "fixed")).toBe("Unavailable");
    expect(lineMoneyLabel(missingLine, "lineTotal", "locale")).toBe("Unavailable");
  });

  it("labels a reason that arrived without the words Suggested alternative", () => {
    expect(alternativeDetail({
      isAlternative: true,
      alternativeReason: "WER2430, 24×30 easy-reach wall corner",
    })).toBe("Suggested alternative: WER2430, 24×30 easy-reach wall corner");
  });

  it("shows the amber alternative badge only when the style says so", () => {
    expect(styleOffersAlternative({ hasAlternative: true, completeness: 1 })).toBe(true);
    expect(styleOffersAlternative({ completeness: 0.5 })).toBe(false);
    expect(styleOffersAlternative({ hasAlternative: false })).toBe(false);
  });

  it("keeps today's priced line working when the new fields are absent", () => {
    const legacy = { masterCode: "W-30-30", label: "Wall 30×30", qty: 1, available: true, unitPrice: "100.00", lineTotal: "100.00" };
    expect(lineIsAlternative(legacy)).toBe(false);
    expect(lineMoneyLabel(legacy, "unitPrice", "fixed")).toBe("$100.00");
    expect(styleOffersAlternative({ completeness: 1, totalPrice: "100.00" })).toBe(false);
  });
});

describe("Price Shop whole-kitchen cart", () => {
  const kitchenPayload = {
    layout: "19L",
    styleId: 44,
    styleLabel: "Crystal",
    hasAlternative: true,
    completeness: 0.83,
    totalPrice: "410.50",
    missingLabels: ['Base 18"', 'Sink Base 36"'],
    lines: [
      {
        cabinetId: 9,
        skuId: 90,
        platformSku: "WER-2430",
        masterCode: "WER2430",
        name: "24×30 easy-reach wall corner",
        styleId: 44,
        distributorId: 3,
        unitPrice: 210.5,
        qty: 1,
        priceLocked: true,
        isAlternative: true,
        alternativeMasterCode: "WER2430",
        alternativeReason: "Suggested alternative: WER2430, 24×30 easy-reach wall corner",
        requestedMasterCode: "DCW-24-30",
        requestedLabel: "Diagonal Corner Wall 24×30",
        category: "Wall",
        catalogImageUrl: "https://cdn.example/wer2430.jpg",
      },
      {
        masterCode: "W3030",
        name: "Wall 30×30",
        styleId: 44,
        distributorId: 3,
        unitPrice: "200.00",
        qty: 1,
        category: "Wall",
        catalogImageUrl: null,
      },
    ],
  };

  it("maps cart lines to the chosen door style and labels every substitute", () => {
    const kitchen = readPriceShopCart(kitchenPayload, 44);
    expect(kitchen).not.toBeNull();
    const items = cartItemsForKitchen(kitchen as PriceShopCartKitchen, "homeowner", "Crystal");
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      masterCode: "WER2430",
      name: "24×30 easy-reach wall corner — Suggested alternative",
      styleId: 44,
      styleLabel: "Crystal",
      distributorId: 3,
      tier: "homeowner",
      unitPrice: 210.5,
      qty: 1,
      priceLocked: true,
      catalogImageUrl: "https://cdn.example/wer2430.jpg",
      category: "Wall",
    });
    expect(items[1]).toMatchObject({
      masterCode: "W3030",
      name: "Wall 30×30",
      styleId: 44,
      styleLabel: "Crystal",
      priceLocked: true,
    });
    expect(items.every((item) => item.styleLabel === "Crystal" && item.styleId === 44)).toBe(true);
    expect(missingKitchenNotice(kitchen!.missingLabels)).toContain('Base 18"');
    expect(missingKitchenNotice(kitchen!.missingLabels)).toContain('Sink Base 36"');
  });

  it("does not add a line that belongs to a different door style", () => {
    const kitchen = readPriceShopCart({
      styleId: 44,
      styleLabel: "Crystal",
      lines: [
        { masterCode: "B18", name: "Base", styleId: 99, distributorId: 3, unitPrice: 10, qty: 1 },
      ],
      missingLabels: [],
    }, 44);
    expect(kitchen?.lines).toEqual([]);
    expect(kitchen?.missingLabels).toEqual(["A cabinet from another door style"]);
    expect(cartItemsForKitchen(kitchen as PriceShopCartKitchen, "contractor", "Crystal")).toEqual([]);
  });

  it("refuses a payload for a different style than the one the shopper clicked", () => {
    expect(readPriceShopCart({ ...kitchenPayload, styleId: 8 }, 44)).toBeNull();
  });

  it("keeps an alternative label that the server already put on the cart name", () => {
    expect(labeledCartName("Wall cabinet — Suggested alternative", true)).toBe(
      "Wall cabinet — Suggested alternative",
    );
    expect(labeledCartName("Wall cabinet", false)).toBe("Wall cabinet");
  });

  it("treats a missing cart query as unavailable and leaves other errors alone", async () => {
    const missing = Object.assign(new Error('No procedure found on path "priceShop.cartForStyle"'), {
      data: { code: "NOT_FOUND" },
    });
    expect(isPriceShopCartUnavailable(missing)).toBe(true);
    expect(priceShopCartErrorMessage(missing)).toMatch(/not available yet/);
    expect(isPriceShopCartUnavailable(new Error("network down"))).toBe(false);
    expect(priceShopCartErrorMessage(new Error("network down"))).toBe(
      "This kitchen could not be added. Please try again.",
    );

    await expect(loadPriceShopCart({}, { layout: "10x10", styleId: 44 })).rejects.toThrow(/not available yet/);

    const fetch = vi.fn(async () => kitchenPayload);
    // tRPC's utils object is a function proxy. A plain object would hide that.
    const utils = new Proxy(function priceShopUtils() {}, {
      get: (_target, key) => (key === "priceShop"
        ? new Proxy(function priceShopRouter() {}, {
          get: (_inner, innerKey) => (innerKey === "cartForStyle" ? { fetch } : undefined),
        })
        : undefined),
    });
    const loaded = await loadPriceShopCart(utils, { layout: "19L", styleId: 44 });
    expect(fetch).toHaveBeenCalledWith({ layout: "19L", styleId: 44 });
    expect(loaded.styleLabel).toBe("Crystal");
    expect(loaded.lines[0]?.isAlternative).toBe(true);
  });
});
