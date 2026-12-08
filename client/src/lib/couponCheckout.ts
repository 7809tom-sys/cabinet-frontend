/**
 * Client-side mirror of the coupon money rule for the cart preview.
 *
 * The server is authoritative: orders.createRequest runs shared/coupons.ts
 * against its own line prices and rejects a stale code. This helper only keeps
 * the number on screen in step while the shopper edits the cart, so the UI never
 * reuses the amount from the first validation call after the subtotal changes.
 */
export type AppliedCoupon = {
  code: string;
  label: string;
  discountType: "percent" | "fixed_amount";
  discountBps: number;
  discountCents: number;
  minSubtotalCents: number;
  amountOffCents: number;
};

export function couponDiscountCentsForSubtotal(
  coupon: Pick<AppliedCoupon, "discountType" | "discountBps" | "discountCents">,
  subtotalCents: number,
): number {
  const subtotal = Number.isFinite(subtotalCents) ? Math.max(0, Math.round(subtotalCents)) : 0;
  if (subtotal <= 0) return 0;
  const raw = coupon.discountType === "percent"
    ? Math.round((subtotal * Math.max(0, coupon.discountBps)) / 10_000)
    : Math.max(0, Math.round(coupon.discountCents));
  return Math.min(subtotal, Math.max(0, raw));
}

export function couponMeetsMinimum(coupon: Pick<AppliedCoupon, "minSubtotalCents">, subtotalCents: number): boolean {
  return Math.max(0, Math.round(subtotalCents)) >= Math.max(0, Math.round(coupon.minSubtotalCents));
}
