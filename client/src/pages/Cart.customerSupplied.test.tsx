// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import Cart from "./Cart";
import { CartProvider, cartStorageKeys, type CartItem } from "@/contexts/CartContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { OWNER_STORE_SCOPE } from "@/lib/affiliateContext";

const { quoteInputs } = vi.hoisted(() => ({ quoteInputs: [] as unknown[] }));

vi.mock("@/lib/cartReminderSync", () => ({ useCartReminderSync: () => {} }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: null, loading: false }) }));
vi.mock("@/hooks/useSeo", () => ({ useSeo: () => {} }));
vi.mock("@/components/shipping/ShippingQuoteBox", () => ({
  ShippingQuoteBox: ({ items }: { items: unknown[] }) => { quoteInputs.push(items); return <div data-testid="quote-box" />; },
  ShippingQuoteResults: () => null,
}));
vi.mock("@/lib/trpc", () => {
  const mutation = { mutate: () => {}, mutateAsync: async () => ({}), isPending: false };
  const query = { data: undefined, isLoading: false, error: null };
  return { trpc: new Proxy({}, { get: () => new Proxy({}, { get: () => ({ useQuery: () => query, useMutation: () => mutation }) }) }) };
});

const cabinet: CartItem = { masterCode: "SB-33", name: "Sink Base", styleId: 7, styleLabel: "Shaker", distributorId: 2, tier: "homeowner", unitPrice: 500, qty: 1 };
const basin: CartItem = {
  masterCode: "PEL-1083", name: "Sink", styleId: 0, styleLabel: "", distributorId: null, tier: "homeowner", unitPrice: 120, qty: 1,
  category: "Sinks & Faucets", productKind: "surface", pelicanProductId: 1083, fixtureKind: "sink",
};

afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); quoteInputs.length = 0; });

function renderCart(items: CartItem[]) {
  localStorage.setItem(cartStorageKeys(OWNER_STORE_SCOPE).storage, JSON.stringify(items));
  render(<LanguageProvider><CartProvider><Cart /></CartProvider></LanguageProvider>);
}

describe("Cart page: I'm buying my own", () => {
  it("offers the choice on a sink line, and picking it shows $0, the label, and a lower subtotal", async () => {
    renderCart([cabinet, basin]);
    expect(screen.getByText("$620.00", { selector: ".font-medium" })).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByTestId("cart-customer-supplied-sink-own")); });
    expect(screen.getByTestId("cart-customer-supplied-badge")).toBeTruthy();
    expect(screen.getByTestId("cart-customer-supplied-sink-note").textContent).toContain("Customer-supplied, $0");
    expect(screen.getByText("$500.00", { selector: ".font-medium" })).toBeTruthy();
    expect(screen.getAllByText("$0.00").length).toBeGreaterThan(0);
    // The line is still in the cart, and the shipping quote no longer includes it.
    expect(screen.getByText("PEL-1083")).toBeTruthy();
    const lastQuote = quoteInputs.at(-1) as Array<{ pelicanProductId?: number }> | undefined;
    expect(lastQuote?.some((i) => i.pelicanProductId === 1083)).not.toBe(true);
    await act(async () => { fireEvent.click(screen.getByTestId("cart-customer-supplied-sink-order")); });
    expect(screen.queryByTestId("cart-customer-supplied-badge")).toBeNull();
    expect(screen.getByText("$620.00", { selector: ".font-medium" })).toBeTruthy();
  });

  it("does not offer the choice on a cabinet or on an older sink line without the tag", () => {
    renderCart([cabinet, { ...basin, fixtureKind: undefined }]);
    expect(screen.queryByTestId("cart-customer-supplied-sink")).toBeNull();
  });

  it("when every line is the customer's own, checkout is not opened with an empty order", async () => {
    renderCart([{ ...basin, customerSupplied: true, unitPrice: 0, listUnitPrice: 120 }]);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: /secure checkout/i })); });
    expect(Object.keys(sessionStorage).filter((k) => k.startsWith("cd_cart_prefill"))).toEqual([]);
    expect(Object.keys(localStorage).filter((k) => k.startsWith("cd_cart_prefill"))).toEqual([]);
  });
});
