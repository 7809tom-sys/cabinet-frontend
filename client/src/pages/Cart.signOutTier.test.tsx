// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import Cart from "./Cart";
import { CartProvider, cartStorageKeys, type CartItem } from "@/contexts/CartContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { OWNER_STORE_SCOPE } from "@/lib/affiliateContext";

const auth = vi.hoisted(() => ({ user: null as null | { role: string; pricingTier: string } }));
vi.mock("@/lib/cartReminderSync", () => ({ useCartReminderSync: () => {} }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: auth.user, loading: false }) }));
vi.mock("@/hooks/useSeo", () => ({ useSeo: () => {} }));
vi.mock("@/components/shipping/ShippingQuoteBox", () => ({
  ShippingQuoteBox: () => null,
  ShippingQuoteResults: () => null,
}));
vi.mock("@/lib/trpc", () => {
  const mutation = { mutate: () => {}, mutateAsync: async () => ({}), isPending: false };
  const query = {
    data: [{
      masterCode: "SB36",
      styleId: 330022,
      distributorId: 210002,
      wholesalePrice: "286.09",
      contractorPrice: "295.24",
      homeownerPrice: "361.61",
    }],
    isLoading: false,
    error: null,
  };
  return { trpc: new Proxy({}, { get: () => new Proxy({}, { get: () => ({ useQuery: () => query, useMutation: () => mutation }) }) }) };
});

const leftoverWholesale: CartItem = {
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

afterEach(() => {
  auth.user = null;
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

describe("Cart after a signed-in trade session ends", () => {
  it("keeps the leftover item, drops the wholesale label, and shows the Homeowner price", () => {
    localStorage.setItem(cartStorageKeys(OWNER_STORE_SCOPE).storage, JSON.stringify([leftoverWholesale]));
    render(<LanguageProvider><CartProvider><Cart /></CartProvider></LanguageProvider>);

    expect(screen.getByText("SB36")).toBeTruthy();
    expect(screen.queryByText("wholesale")).toBeNull();
    expect(screen.getByText("Pricing tier").parentElement?.textContent).toContain("homeowner");
    expect(screen.getAllByText("$361.61").length).toBeGreaterThan(0);
    expect(screen.queryByText("$286.09")).toBeNull();
    expect(screen.getByTestId("cart-guest-session-notice").textContent).toContain("Sign in");
  });
});

describe("Cart pricing label", () => {
  it.each([
    [null, "Homeowner pricing", "$361.61"],
    [{ role: "contractor", pricingTier: "contractor" }, "Contractor pricing", "$295.24"],
  ])("names the price shown to %o", (user, label, price) => {
    auth.user = user;
    localStorage.setItem(cartStorageKeys(OWNER_STORE_SCOPE).storage, JSON.stringify([{ ...leftoverWholesale, tier: "homeowner", priceLocked: false }]));
    render(<LanguageProvider><CartProvider><Cart /></CartProvider></LanguageProvider>);

    expect(screen.getByTestId("cart-pricing-label").textContent).toBe(label);
    expect(screen.getByTestId("cart-line-pricing-label").textContent).toBe(label);
    expect(screen.getAllByText(price).length).toBeGreaterThan(0);
  });
});
