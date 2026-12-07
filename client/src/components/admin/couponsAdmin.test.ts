import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (relative: string) => readFileSync(resolve(process.cwd(), relative), "utf8");

describe("admin coupons", () => {
  it("adds a Coupons tab with create, test, pause, edit, and delete controls", () => {
    const tabs = source("client/src/components/admin/AdminGroupedTabs.tsx");
    expect(tabs).toContain('{ value: "coupons", label: "Coupons" }');
    expect(tabs).toContain("<CouponsAdmin />");

    const admin = source("client/src/components/admin/CouponsAdmin.tsx");
    expect(admin).toContain("Test a coupon");
    expect(admin).toContain("utils.coupons.validate.fetch");
    expect(admin).toContain("New coupon");
    expect(admin).toContain("adminDelete");
    expect(admin).toContain("active: !coupon.active");
  });
});

describe("cart coupon field", () => {
  it("validates, shows the discount, removes it, and submits the code", () => {
    const review = source("client/src/components/order/OrderReview.tsx");
    expect(review).toContain("utils.client.coupons.validate.query");
    expect(review).toContain("couponCode: appliedCoupon?.code");
    expect(review).toContain("coupon-discount-row");
    expect(review).toContain("const discountedTotal = Math.max(0, Number((total - couponDiscount).toFixed(2)))");
    expect(review).toContain("function removeCoupon()");
  });
  it("shows the coupon discount on the Stripe confirmation page", () => {
    const success = source("client/src/pages/CheckoutSuccess.tsx");
    expect(success).toContain("breakdown.discountCents");
    expect(success).toContain("Coupon discount");
  });
});

describe("coupon preview math", () => {  it("matches the server rule for percent and fixed coupons", async () => {
    const { couponDiscountCentsForSubtotal, couponMeetsMinimum } = await import("@/lib/couponCheckout");
    expect(couponDiscountCentsForSubtotal({ discountType: "percent", discountBps: 1000, discountCents: 0 }, 10000)).toBe(1000);
    expect(couponDiscountCentsForSubtotal({ discountType: "fixed_amount", discountBps: 0, discountCents: 2500 }, 10000)).toBe(2500);
    expect(couponDiscountCentsForSubtotal({ discountType: "fixed_amount", discountBps: 0, discountCents: 2500 }, 1000)).toBe(1000);
    expect(couponMeetsMinimum({ minSubtotalCents: 5000 }, 5000)).toBe(true);
    expect(couponMeetsMinimum({ minSubtotalCents: 5000 }, 4999)).toBe(false);
  });
});
