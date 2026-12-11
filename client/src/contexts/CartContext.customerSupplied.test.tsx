// @vitest-environment jsdom
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { CartProvider, cartStorageKeys, useCart, type CartItem } from "./CartContext";
import { OWNER_STORE_SCOPE } from "@/lib/affiliateContext";

vi.mock("@/lib/cartReminderSync", () => ({ useCartReminderSync: () => {} }));

const basin = (extra: Partial<CartItem> = {}): CartItem => ({
  masterCode: "PEL-1083", name: "Sink", styleId: 0, styleLabel: "", distributorId: null, tier: "homeowner", unitPrice: 120, qty: 1,
  category: "Sinks & Faucets", productKind: "surface", pelicanProductId: 1083, fixtureKind: "sink", ...extra,
});
const cabinet: CartItem = { masterCode: "SB-33", name: "Sink Base", styleId: 7, styleLabel: "Shaker", distributorId: 2, tier: "homeowner", unitPrice: 500, qty: 1 };
const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); });

describe("cart toggle: I'm buying my own", () => {
  it("sets the line to $0, takes it out of the subtotal, keeps it visible, and keeps the saved-design link", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.replaceWithDesignItems([cabinet, basin()], 42));
    expect(result.current.subtotal).toBe(620);
    act(() => result.current.setCustomerSupplied(result.current.items[1]!, true));
    expect(result.current.items).toHaveLength(2);
    expect(result.current.items[1]).toMatchObject({ customerSupplied: true, unitPrice: 0, listUnitPrice: 120 });
    expect(result.current.subtotal).toBe(500);
    expect(result.current.sourceDesignId).toBe(42);
    act(() => result.current.setCustomerSupplied(result.current.items[1]!, false));
    expect(result.current.items[1]).toMatchObject({ unitPrice: 120 });
    expect(result.current.subtotal).toBe(620);
    expect(result.current.sourceDesignId).toBe(42);
  });

  it("does nothing to a line that is not a sink or faucet", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.replaceWithDesignItems([cabinet], 42));
    act(() => result.current.setCustomerSupplied(result.current.items[0]!, true));
    expect(result.current.items[0]).toEqual(cabinet);
  });

  it("re-adding the same design from the designer keeps the choice and does not re-bill it", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.replaceWithDesignItems([cabinet, basin()], 42));
    act(() => result.current.setCustomerSupplied(result.current.items[1]!, true));
    act(() => result.current.replaceWithDesignItems([cabinet, basin()], 42));
    expect(result.current.items[1]).toMatchObject({ customerSupplied: true, unitPrice: 0 });
    expect(result.current.subtotal).toBe(500);
  });

  it("a different design starts from its own lines, priced", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.replaceWithDesignItems([cabinet, basin()], 42));
    act(() => result.current.setCustomerSupplied(result.current.items[1]!, true));
    act(() => result.current.replaceWithDesignItems([cabinet, basin()], 43));
    expect(result.current.items[1]).toMatchObject({ unitPrice: 120 });
    expect(result.current.items[1]!.customerSupplied).toBeUndefined();
  });

  it("a cart saved by an older build (no new fields) loads and sums as before", () => {
    localStorage.setItem(cartStorageKeys(OWNER_STORE_SCOPE).storage, JSON.stringify([cabinet, { ...basin(), fixtureKind: undefined }]));
    const { result } = renderHook(() => useCart(), { wrapper });
    expect(result.current.subtotal).toBe(620);
  });
});
