import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PREVIEW_PURCHASES_DISABLED_NOTICE, purchasesDisabled } from "./previewPurchaseGuard";

const source = (relative: string) => readFileSync(resolve(process.cwd(), relative), "utf8");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("preview purchase guard", () => {
  it("blocks checkout unless the build is the Vercel production deployment", () => {
    vi.stubEnv("VITE_VERCEL_ENV", "");
    expect(purchasesDisabled()).toBe(true);
    vi.stubEnv("VITE_VERCEL_ENV", "preview");
    expect(purchasesDisabled()).toBe(true);
    vi.stubEnv("VITE_VERCEL_ENV", "production");
    expect(purchasesDisabled()).toBe(false);
  });

  it("uses the notice shown on the cart and on payment", () => {
    expect(PREVIEW_PURCHASES_DISABLED_NOTICE).toBe("Test preview: purchases disabled");
  });

  it("keeps the cart, order submit, and both payment buttons behind the guard", () => {
    for (const file of [
      "client/src/pages/Cart.tsx",
      "client/src/components/order/OrderReview.tsx",
      "client/src/components/order/PayWithStripe.tsx",
      "client/src/components/order/PayWithCard.tsx",
    ]) {
      const text = source(file);
      expect(text, file).toContain("purchasesDisabled()");
      expect(text, file).toContain("PreviewPurchasesDisabledNotice");
    }
    expect(source("vite.config.ts")).toContain("VITE_VERCEL_ENV");
    expect(source("vite.config.ts")).toContain("VERCEL_ENV");
  });
});
