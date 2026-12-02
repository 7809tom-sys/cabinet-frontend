// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const addItem = vi.fn(() => ({ ok: true as const }));
const fetchCart = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock("@/contexts/CartContext", () => ({
  useCart: () => ({ addItem }),
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      priceShop: {
        cartForStyle: { fetch: fetchCart },
      },
    }),
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

import { AddPriceShopKitchenButton, PriceShopAlternativeNote, PriceShopMoney } from "./PriceShopKitchen";

afterEach(() => {
  cleanup();
  addItem.mockClear();
  fetchCart.mockReset();
  toastSuccess.mockClear();
  toastError.mockClear();
});

const alternativeLine = {
  masterCode: "DCW-24-30",
  label: "Diagonal Corner Wall 24×30",
  available: true,
  unitPrice: "210.50",
  lineTotal: "210.50",
  isAlternative: true,
  alternativeMasterCode: "WER2430",
  alternativeReason: "Suggested alternative: WER2430, 24×30 easy-reach wall corner",
};

describe("Price Shop kitchen presentation", () => {
  it("shows the substitute price and a visible alternative label without replacing the layout name", () => {
    render(
      <div>
        <span>Diagonal Corner Wall 24×30</span>
        <span>DCW-24-30</span>
        <PriceShopAlternativeNote line={alternativeLine} />
        <PriceShopMoney line={alternativeLine} field="unitPrice" format="fixed" />
      </div>,
    );

    expect(screen.getByText("Diagonal Corner Wall 24×30")).toBeTruthy();
    expect(screen.getByText("DCW-24-30")).toBeTruthy();
    expect(screen.getByTestId("price-shop-alternative-reason").textContent).toContain("Suggested alternative");
    expect(screen.getByTestId("price-shop-alternative-reason").textContent).toContain("WER2430");
    expect(screen.getByText("$210.50")).toBeTruthy();
    expect(screen.queryByText("Unavailable")).toBeNull();
  });

  it("tells the shopper what is missing before adding the rest of the kitchen", async () => {
    fetchCart.mockResolvedValue({
      styleId: 12,
      styleLabel: "Midnight Glass",
      hasAlternative: false,
      completeness: 0.4,
      totalPrice: "800.00",
      missingLabels: ['Base 18"', 'Sink Base 36"'],
      lines: [
        {
          masterCode: "W3030",
          name: "Wall 30×30",
          styleId: 12,
          distributorId: 4,
          unitPrice: 180,
          qty: 2,
          category: "Wall",
          catalogImageUrl: null,
        },
      ],
    });

    render(
      <AddPriceShopKitchenButton layout="19L" styleId={12} styleLabel="Midnight Glass" />,
    );
    fireEvent.click(screen.getByTestId("add-price-shop-kitchen-12"));

    expect(await screen.findByTestId("price-shop-missing-confirm")).toBeTruthy();
    expect(screen.getByText(/Not included: Base 18", Sink Base 36"/)).toBeTruthy();
    expect(addItem).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("price-shop-missing-confirm-add"));
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({
      masterCode: "W3030",
      name: "Wall 30×30",
      styleId: 12,
      styleLabel: "Midnight Glass",
      distributorId: 4,
      tier: "homeowner",
      unitPrice: 180,
      qty: 2,
      priceLocked: true,
    }));
  });

  it("adds a complete kitchen immediately and keeps the alternative label on the cart name", async () => {
    fetchCart.mockResolvedValue({
      styleId: 7,
      styleLabel: "Slim Amber Oak",
      hasAlternative: true,
      completeness: 1,
      totalPrice: "210.50",
      missingLabels: [],
      lines: [
        {
          masterCode: "WER2430",
          name: "24×30 easy-reach wall corner",
          styleId: 7,
          distributorId: 2,
          unitPrice: 210.5,
          qty: 1,
          isAlternative: true,
          category: "Wall",
          catalogImageUrl: "https://cdn.example/wer.jpg",
        },
      ],
    });

    render(<AddPriceShopKitchenButton layout="10x10" styleId={7} styleLabel="Slim Amber Oak" />);
    fireEvent.click(screen.getByTestId("add-price-shop-kitchen-7"));

    await vi.waitFor(() => expect(addItem).toHaveBeenCalledTimes(1));
    expect(addItem).toHaveBeenCalledWith(expect.objectContaining({
      masterCode: "WER2430",
      name: "24×30 easy-reach wall corner — Suggested alternative",
      styleId: 7,
      styleLabel: "Slim Amber Oak",
      priceLocked: true,
      catalogImageUrl: "https://cdn.example/wer.jpg",
      category: "Wall",
    }));
    expect(toastSuccess.mock.calls[0]?.[0]).toMatch(/Suggested alternatives stay labeled/);
  });

  it("stays on the page when the cart query is not on this backend yet", async () => {
    fetchCart.mockRejectedValue(Object.assign(
      new Error('No procedure found on path "priceShop.cartForStyle"'),
      { data: { code: "NOT_FOUND" } },
    ));

    render(<AddPriceShopKitchenButton layout="19L" styleId={3} styleLabel="Crystal" />);
    fireEvent.click(screen.getByTestId("add-price-shop-kitchen-3"));

    await vi.waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0]?.[0]).toMatch(/not available yet/);
    expect(addItem).not.toHaveBeenCalled();
    expect(screen.getByTestId("add-price-shop-kitchen-3")).toBeTruthy();
  });
});
