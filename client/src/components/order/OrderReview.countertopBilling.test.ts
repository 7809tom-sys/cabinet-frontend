import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COUNTERTOP_PENDING_COPY } from "@shared/countertopBilling";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("countertop billing by delivery state — checkout and admin wiring", () => {
  it("uses the agreed checkout copy", () => {
    expect(COUNTERTOP_PENDING_COPY).toBe(
      "Countertop price is an estimate. You are not billed for the countertop until it is confirmed.",
    );
  });

  it("shows the estimate notice and the amount due now unless the delivery state is ticked", () => {
    const review = read("./OrderReview.tsx");
    expect(review).toContain("useCountertopAutoBill(taxState)");
    expect(review).toContain("countertopAmountsForOrder(");
    expect(review).toContain("COUNTERTOP_PENDING_COPY");
    expect(review).toContain('data-testid="countertop-due-now"');
    // The submit button shows what will be charged now, not the full estimate.
    expect(review).toContain("dueNowTotal > 0");
  });

  it("puts the per-state checkboxes on the Shipping tab and the countertop panel on the order page", () => {
    expect(read("../admin/ShippingAdmin.tsx")).toContain("<CountertopBillingStatesCard />");
    expect(read("../admin/AdminOrderDetailPage.tsx")).toContain("<AdminOrderCountertopBilling orderId={order.id} />");
  });
});
