import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(resolve(process.cwd(), "client/src/components/admin/AdminOrderDetailPage.tsx"), "utf8");
const breakdown = readFileSync(resolve(process.cwd(), "client/src/components/admin/AdminOrderStripeBreakdown.tsx"), "utf8");

describe("admin order payment link", () => {
  it("offers the action from the Not paid Stripe box, not only the bottom row", () => {
    expect(page).toContain("paymentAction={canSendPaymentLink ? (");
    expect(page).toContain("const canSendPaymentLink = !order.paidAt && amountDue > 0;");
    expect(page).toContain('data-testid="admin-order-send-payment-link"');
    expect(page).toContain("onClick={openPaymentLink}");
    expect(page).toContain("Send payment link");
    expect(breakdown).toContain("paymentAction?: React.ReactNode");
    expect(breakdown).toContain('data-testid="admin-order-not-paid-note"');
    expect(breakdown).toContain("{paymentAction}");
  });

  it("uses the same adjustable dialog as the affiliate order card", () => {
    expect(page).toContain("SendPaymentLinkDialog");
    expect(page).toContain("order={paymentOrder}");
    expect(page).toContain("openPaymentLink");
    expect(page).not.toContain("sendPaymentLink.mutate");
    expect(page).not.toContain('"Pay link"');
  });
});
