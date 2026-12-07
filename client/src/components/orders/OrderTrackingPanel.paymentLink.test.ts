import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const panel = readFileSync(resolve(process.cwd(), "client/src/components/orders/OrderTrackingPanel.tsx"), "utf8");
const dialog = readFileSync(resolve(process.cwd(), "client/src/components/admin/SendPaymentLinkDialog.tsx"), "utf8");
const dashboard = readFileSync(resolve(process.cwd(), "client/src/pages/AffiliateDashboard.tsx"), "utf8");
const contract = readFileSync(resolve(process.cwd(), "client/src/lib/server-contract.ts"), "utf8");

describe("affiliate order card payment link", () => {
  it("offers the payment link only on an unpaid order for an owner or admin", () => {
    expect(panel).toContain("canSendPaymentLink = false");
    expect(panel).toContain("canSendPaymentLink && order.paidAt === null && (order.amountDue ?? 0) > 0");
    expect(panel).toContain("Send payment link");
    expect(panel).toContain("serverApi.orders.paymentLink.useMutation");
    expect(panel).toContain("SendPaymentLinkDialog");
    expect(panel).toContain("paymentLink.mutate({ id: paymentOrder.id, amountCents: parsed.cents, offerText: offerText || undefined, couponId })");
  });

  it("lets the sender adjust the amount before sending", () => {
    expect(panel).toContain("parsePaymentLinkAmount(amountDraft, paymentOrder.amountDue ?? 0)");
    expect(dialog).toContain("Amount to collect");
    expect(dialog).toContain("Enter less to collect a partial payment.");
    expect(panel).toContain("setAmountDraft((order.amountDue ?? 0).toFixed(2))");
    expect(panel).not.toContain("window.confirm");
  });

  it("copies the link and tells the affiliate whether it was emailed", () => {
    expect(panel).toContain("navigator.clipboard.writeText(url)");
    expect(panel).toContain("Payment link for ${amount} emailed to ${emailedTo}");
    expect(panel).toContain("Sent from your store mailbox. A copy is on your clipboard.");
    expect(panel).toContain("no customer email on this order");
    expect(panel).toContain("amountCents: parsed.cents");
    expect(contract).toContain("amountCents: number");
  });

  it("keeps the customer and contractor pages read-only", () => {
    expect(panel).toContain("paidAt: string | Date | null");
    expect(panel).toContain("paidAt: null");
    expect(dashboard).toContain(
      "<OrderTrackingPanel heading=\"Order status\" affiliateId={affiliate.id} storeName={affiliate.storeName} canSendPaymentLink={isAdmin || isAdminViewAs || access.isOwner} />",
    );
    expect(contract).toContain("paymentLink:");
    expect(contract).toContain("amountCents?: number");
    expect(contract).toContain("viaAffiliate?: boolean");
  });
});
