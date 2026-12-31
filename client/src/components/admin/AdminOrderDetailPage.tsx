import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { serverApi } from "@/lib/server-contract";
import AdminOrderCountertopBilling from "@/components/admin/AdminOrderCountertopBilling";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  MapPin,
  Mail,
  Package,
  Palette,
  Send,
  Truck,
} from "lucide-react";
import AdminOrderStripeBreakdown, { type PaymentLinkSendStamp } from "@/components/admin/AdminOrderStripeBreakdown";
import { SendPaymentLinkDialog, paymentLinkCouponChoices } from "@/components/admin/SendPaymentLinkDialog";
import { buildAdminOrderBreakdown, describeAdminOrderList, formatOrderMoney } from "@/lib/adminOrderReconciliation";
import OrderActivityTimeline from "@/components/admin/OrderActivityTimeline";
import OrderFulfillmentTrail, { type OrderTrailAction } from "@/components/admin/OrderFulfillmentTrail";
import PalletPhotoPrompt from "@/components/admin/PalletPhotoPrompt";
import { adminOrderPalletPhotos } from "@/lib/orderPalletPhoto";
import { orderStatusActionError } from "@/lib/orderStatusActionError";
import { describeOrderActor } from "@/lib/orderStatusActor";
import type { OrderEventRecord } from "@/lib/orderTimeline";
import { downloadPoCsv, downloadPoPdf } from "@/lib/poDocumentExport";
import { poDocumentFromOrder } from "@/lib/poOrderView";
import { formatPoUsd, poPricingWarning, poSummaryRows } from "@shared/poDocument";
import { buildOrderReceivedEmail } from "@shared/orderCustomerEmails";
import {
  ADMIN_ORDER_CARRIERS,
  ADMIN_ORDER_STATUS_COLORS,
  adminOrderCarrierOptions,
  adminOrderCarrierUsesOrderNumber,
  adminOrderShipment,
  adminOrderTrackingFieldLabel,
  adminOrderVerified,
  type AdminOrderRow,
} from "@/lib/adminOrderRow";
import { useAdminCopy, adminTx } from "@/hooks/useAdminCopy";


function copyPoSkus(lines: AdminOrderRow["lineItems"]) {
  const text = lines
    .filter((l) => l.poSku)
    .map((l) => `${l.qty}x  ${l.poSku}  — ${l.description}`)
    .join("\n");
  navigator.clipboard.writeText(text).then(() => toast.success(adminTx("PO SKUs copied to clipboard")));
}

/**
 * Full-page admin order view. Every block here is the same content, actions and
 * mutations the quarter-page dialog used to render; only the container changed
 * (a route instead of a modal) plus the editable carrier/tracking controls.
 */
export default function AdminOrderDetailPage({ order, onBack }: { order: AdminOrderRow; onBack: () => void }) {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  // Local form state so the two new fields accept typing; they start from what
  // the order already has saved and follow a refetch that brings a new value.
  const [carrier, setCarrier] = useState(order.shipmentCarrier ?? "");
  const [tracking, setTracking] = useState(order.shipmentTracking ?? "");
  // The pallet photo prompt appears after a successful "mark shipped" and can be
  // reopened from the shipment section, so a photo can be added a day later.
  const [photoPromptOpen, setPhotoPromptOpen] = useState(false);
  const [paymentLinkOpen, setPaymentLinkOpen] = useState(false);
  const [freshPaymentSends, setFreshPaymentSends] = useState<PaymentLinkSendStamp[]>([]);
  useEffect(() => {
    setCarrier((current) => current || order.shipmentCarrier || "");
    setTracking((current) => current || order.shipmentTracking || "");
    setFreshPaymentSends([]);
    setPaymentLinkOpen(false);
  }, [order.id, order.shipmentCarrier, order.shipmentTracking]);

  const syncToQbo = trpc.qbo.syncOrder.useMutation({
    onSuccess: (data) => {
      toast.success(tx("Synced to QuickBooks — Invoice #{0}", { "0": data.invoiceId }));
      utils.orders.adminListWithPoSkus.invalidate();
    },
    onError: (e) => toast.error(e.message || "QBO sync failed"),
  });
  const confirm = trpc.orders.confirm.useMutation({
    onSuccess: () => {
      toast.success(tx("Order confirmed"));
      onBack();
    },
    onError: (e) => toast.error(e.message),
  });
  const sendToDistributor = trpc.orders.resendDistributorEmail.useMutation({
    onSuccess: (res) => {
      if (res.status === "sent") toast.success(tx("Email sent to {0}", { "0": res.sentTo }));
      else if (res.status === "no_email") toast.error(res.error || "No order email set");
      else toast.error(res.error || "Distributor email was not sent");
      utils.orders.adminListWithPoSkus.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });
  const markVerified = trpc.orders.markVerified.useMutation({
    onSuccess: (res) => {
      utils.orders.adminListWithPoSkus.invalidate();
      // Verifying also thanks the customer. Say which of the two happened so a
      // mail failure never looks like a status failure.
      if (res.customerEmailError) toast.warning(tx("Order verified, but the thank-you email was not sent: {0}", { "0": res.customerEmailError }));
      else if (res.customerEmailSentTo) toast.success(tx("Order verified — thank-you email sent to {0}", { "0": res.customerEmailSentTo }));
      else toast.success(tx("Order verified"));
    },
    onError: (e) => toast.error(orderStatusActionError("verified", e)),
  });
  const markShipped = trpc.orders.markShipped.useMutation({
    onSuccess: () => {
      toast.success(tx("Shipment saved"));
      utils.orders.adminListWithPoSkus.invalidate();
      // Ask for the pallet photo right after the order is marked shipped.
      setPhotoPromptOpen(true);
    },
    onError: (e) => toast.error(orderStatusActionError("shipped", e)),
  });
  const markSigned = trpc.orders.markSigned.useMutation({
    onSuccess: () => { toast.success(tx("Order marked signed")); utils.orders.adminListWithPoSkus.invalidate(); },
    onError: (e) => toast.error(orderStatusActionError("signed", e)),
  });
  const markPaid = trpc.orders.adminMarkPaid.useMutation({
    onSuccess: () => { toast.success(tx("Order marked paid. The CRM deal moves to New Sale.")); utils.orders.adminListWithPoSkus.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  // Creates a hosted Stripe Checkout for this order and emails it to the
  // customer, so money can be collected when no Stripe payment exists. The URL is
  // copied as a fallback for texting. Stripe stamps paidAt via the webhook.
  const paymentLinkSends = serverApi.orders.paymentLinkSends.useQuery({ id: order.id });
  const paymentLinkCoupons = serverApi.orders.paymentLinkCoupons.useQuery(undefined, { enabled: paymentLinkOpen });
  const sendPaymentLink = serverApi.orders.adminPaymentLink.useMutation({
    onSuccess: async (result) => {
      setPaymentLinkOpen(false);
      try {
        await navigator.clipboard.writeText(result.url);
      } catch {
        /* clipboard blocked; the toast still shows the link */
      }
      if (result.sentAt) {
        setFreshPaymentSends((current) => [
          {
            id: -Date.now(),
            sentAt: result.sentAt!,
            offerText: result.offerText ?? null,
            stripeCouponName: result.couponLabel ?? null,
          },
          ...current,
        ]);
      }
      const designNote = result.designPdfAttached
        ? "The invoice and the design PDF were attached."
        : "This order has no saved design, so no design PDF was attached.";
      const savedNote = result.recorded === false
        ? " The send time could not be saved until the payment-link SQL is run."
        : "";
      if (result.emailedTo) {
        toast.success(tx("Payment link emailed to {0}", { "0": result.emailedTo }), {
          description: `${designNote}${savedNote} A copy of the link is on your clipboard.`,
        });
      } else {
        toast.success(tx("Payment link copied — no customer email on this order"), { description: result.url });
      }
    },
    onError: (e) => toast.error(e.message ?? "Could not create a payment link"),
  });
  // The customer-facing "we received your order" note. It is separate from the
  // verified note: each has its own stamp on the order so one can never stand in
  // for the other.
  const sendOrderReceived = trpc.orders.sendOrderReceivedEmail.useMutation({
    onSuccess: (res) => {
      if (res.sentAt) toast.success(tx("Order received email sent to {0}", { "0": res.sentTo ?? "the customer" }));
      else toast.error(res.error || "The order received email was not sent");
      utils.orders.adminListWithPoSkus.invalidate();
    },
    onError: (e) => toast.error(orderStatusActionError("order_received_email", e)),
  });
  // Color/finish per line, de-duplicated, for the build-sheet summary.
  const colorFinishes = Array.from(
    new Set(order.lineItems.map((l) => l.colorFinish).filter((v): v is string => !!v))
  );
  const customer = describeAdminOrderList(order);
  const verified = adminOrderVerified(order);
  const shipment = adminOrderShipment(order);
  const po = poDocumentFromOrder(order);
  const poSummary = poSummaryRows(po);
  const pricingWarning = poPricingWarning(po);
  const paymentAmount = formatOrderMoney(buildAdminOrderBreakdown(order).orderTotalCents);
  const savedPaymentSends = paymentLinkSends.data ?? [];
  const knownSentAt = new Set(savedPaymentSends.map((send) => send.sentAt));
  const paymentSends = [...freshPaymentSends.filter((send) => !knownSentAt.has(send.sentAt)), ...savedPaymentSends];
  const couponChoices = paymentLinkCouponChoices(paymentLinkCoupons.data ?? []);
  const receivedEmailSentAt = order.orderReceivedEmailSentAt ?? null;
  const receivedEmailTo = order.orderReceivedEmailTo ?? customer.customerName ?? order.originatorEmail ?? null;
  // "Verified by Dana Reaves · Nov 5, 2026, 1:47 PM CT" for each step that has
  // happened. The full "Name · email" is the tooltip.
  const actorLines = {
    distributorEmail: describeOrderActor("Distributor emailed", {
      by: order.distributorEmailSentBy ?? null,
      at: order.distributorEmailSentAt ?? order.sentToDistributorAt ?? null,
    }),
    verified: describeOrderActor("Verified", { by: order.orderVerifiedBy ?? null, at: order.orderVerifiedAt ?? null }),
    shipped: describeOrderActor("Shipped", { by: order.orderShippedBy ?? null, at: order.orderShippedAt ?? null }),
    signed: describeOrderActor("Signed", { by: order.orderSignedBy ?? null, at: order.orderSignedAt ?? null }),
  };
  // The append-only log. It is optional: when the backend has not shipped
  // order_events yet the query simply returns nothing and the timeline is derived
  // from the order's own status columns.
  const eventsQuery = trpc.orders.orderEvents.useQuery({ id: order.id }, { retry: false });
  const orderEvents = (eventsQuery.data ?? []) as OrderEventRecord[];
  const savedCarrier = shipment.carrier;
  const savedTracking = shipment.tracking;
  const carrierOptions = adminOrderCarrierOptions(savedCarrier);
  const palletPhotos = adminOrderPalletPhotos(order);
  const trackingDirty = (carrier || "").trim() !== (savedCarrier ?? "") || (tracking || "").trim() !== (savedTracking ?? "");
  // The carrier and tracking fields unlock once the order is verified. After it
  // ships they stay editable so tracking can be corrected a day later.
  const canEditShipment = verified;

  // `orders.uploadPalletPhoto` ships in the cabinet-backend draft. Calling it
  // through trpc would break the bundle until it exists, so the prompt reports
  // that the attachment cannot be stored yet instead of dropping the photo.
  const uploadPalletPhoto = async () => ({ url: null as string | null });
  const palletPhotoUnavailable =
    "Photo capture works, but attaching it to the order needs the backend photo upload (orders.uploadPalletPhoto) that is still in review.";

  const saveShipment = () => {
    markShipped.mutate({
      id: order.id,
      carrier: carrier.trim() || undefined,
      tracking: tracking.trim() || undefined,
    });
  };

  // ─── Clickable status trail ────────────────────────────────────────────────
  // "Order verified" also emails the customer a short thank-you; shipped and
  // signed only move the order along. Each asks first because the steps are
  // stamped on the order and the verified step sends a real email.
  const ask = (message: string) => window.confirm(message);

  const markVerifiedAction = () => {
    if (verified) {
      if (!ask(`Order ${order.requestNumber} is already verified. Mark it verified again and resend the customer a thank-you email?`)) return;
    } else if (!ask(`Mark order ${order.requestNumber} verified and email the customer a short thank-you?`)) {
      return;
    }
    markVerified.mutate({ id: order.id });
  };

  const markShippedAction = () => {
    const prompt = shipment.shipped
      ? `Order ${order.requestNumber} is already marked shipped. Update the shipped date again?`
      : `Mark order ${order.requestNumber} shipped? Add the carrier and tracking in the Shipment section to include them.`;
    if (!ask(prompt)) return;
    markShipped.mutate({ id: order.id, carrier: carrier.trim() || undefined, tracking: tracking.trim() || undefined });
  };

  const markSignedAction = () => {
    const prompt = order.orderSignedAt
      ? `Order ${order.requestNumber} is already marked signed. Update the signed date again?`
      : `Mark order ${order.requestNumber} signed for?`;
    if (!ask(prompt)) return;
    markSigned.mutate({ id: order.id, signerName: order.signerName ?? undefined });
  };

  const trailActions: Partial<Record<"verified" | "shipped" | "signed", OrderTrailAction>> = {
    verified: { run: markVerifiedAction, pending: markVerified.isPending },
    shipped: {
      run: markShippedAction,
      pending: markShipped.isPending,
      hint: verified ? undefined : "Verify the order first.",
      disabled: !verified,
    },
    signed: {
      run: markSignedAction,
      pending: markSigned.isPending,
      hint: shipment.shipped ? undefined : "Mark the order shipped first.",
      disabled: !shipment.shipped,
    },
  };

  const sendReceivedEmail = () => {
    const already = receivedEmailSentAt
      ? `The order received email was already sent ${new Date(receivedEmailSentAt).toLocaleString()}. Send it again?`
      : `Email ${receivedEmailTo ?? "the customer"} to confirm order ${order.requestNumber} was received?`;
    if (!ask(already)) return;
    sendOrderReceived.mutate({ id: order.id });
  };

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background" data-testid="admin-order-full-page">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto w-full max-w-6xl px-4 py-3 sm:px-6">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={onBack} data-testid="admin-order-back">
            <ArrowLeft className="h-4 w-4" />
            {tx("Back to Incoming Orders")}
          </Button>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Package className="h-5 w-5 text-primary" />
            <h1 className="text-lg font-semibold">{tx("Order")} {order.requestNumber}</h1>
            <Badge className={ADMIN_ORDER_STATUS_COLORS[order.status]}>{order.status}</Badge>
            {order.orderKind === "sample" && <Badge variant="secondary">{tx("Sample")}</Badge>}
            {verified && (
              <Badge variant="outline" className="border-emerald-300 text-emerald-700" data-testid="admin-order-verified-badge">
                {tx("Verified")}
              </Badge>
            )}
            {shipment.shipped && (
              <Badge variant="outline" className="border-emerald-300 text-emerald-700" data-testid="admin-order-shipped-badge">
                {tx("Shipped")}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {tx("Invoice breakdown for")} {customer.customerName || order.requestNumber}{tx(", including shipping and the Stripe charge.")}
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-5 sm:px-6">
        {/* Customer info */}
        <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">{tx("Customer")}</p>
            <p className="font-medium">{customer.customerName || order.originatorName || "—"}</p>
            <p className="text-muted-foreground">{order.originatorEmail || ""}</p>
            <p className="text-muted-foreground">{order.originatorPhone || ""}</p>
          </div>
          <div>
            <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">{tx("Order Info")}</p>
            <p><span className="text-muted-foreground">{tx("Style:")}</span> {order.styleName || "—"}</p>
            <p><span className="text-muted-foreground">{tx("Tier:")}</span> {order.tier}</p>
            <p><span className="text-muted-foreground">{tx("Ship to:")}</span> {customer.shippingLocation || tx("Shipping location not recorded")}</p>
            <p><span className="text-muted-foreground">{tx("Date:")}</span> {new Date(order.createdAt).toLocaleDateString()}</p>
          </div>
        </div>

        {/* Fulfillment / distributor build-sheet block (admin-only) */}
        <div className="grid gap-4 rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
              <Building2 className="h-3.5 w-3.5" /> {tx("Distributor")}
            </p>
            <p className="font-medium">{order.distributorName || tx("— (no matched SKUs)")}</p>
            <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
              {order.deliveryMethod === "pickup" ? (
                <><MapPin className="h-3.5 w-3.5" /> {tx("Local pickup")}</>
              ) : (
                <><Truck className="h-3.5 w-3.5" /> {tx("Ship")}</>
              )}
            </p>
          </div>
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs uppercase tracking-wide text-muted-foreground">
              <Palette className="h-3.5 w-3.5" /> {tx("Cabinet Color / Finish")}
            </p>
            {colorFinishes.length ? (
              colorFinishes.map((c, i) => <p key={i} className="font-medium">{c}</p>)
            ) : (
              <p className="text-muted-foreground">—</p>
            )}
          </div>
          {order.sentToDistributorAt && !order.distributorEmailSentAt && (
            <div className="flex items-center gap-1.5 text-xs text-green-700 sm:col-span-2 dark:text-green-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {tx("Sent")} {new Date(order.sentToDistributorAt).toLocaleString()} {tx("to")} {order.sentToDistributorEmail}
            </div>
          )}
        </div>

        <OrderFulfillmentTrail order={order} actions={trailActions} />

        {order.notes && (
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-sm">
            <p className="mb-1 text-xs uppercase tracking-wide text-muted-foreground">{tx("Notes")}</p>
            <p>{order.notes}</p>
          </div>
        )}

        {/* Who did what, and exactly when. One line per completed step. */}
        <section className="space-y-1.5 rounded-lg border p-4 text-sm" data-testid="admin-order-actor-lines">
          <h3 className="mb-1 text-sm font-semibold">{tx("Status attribution")}</h3>
          {([
            ["distributor-email", actorLines.distributorEmail],
            ["verified", actorLines.verified],
            ["shipped", actorLines.shipped],
            ["signed", actorLines.signed],
          ] as const).map(([key, line]) => (
            <p
              key={key}
              className={line ? "text-foreground" : "text-muted-foreground"}
              title={line?.full ?? undefined}
              data-testid={`admin-order-actor-${key}`}
            >
              {line ? line.label : tx("{0}: waiting", { "0": key === "distributor-email" ? "Distributor emailed" : key[0].toUpperCase() + key.slice(1) })}
            </p>
          ))}
        </section>

        <OrderActivityTimeline order={order} events={orderEvents} loading={eventsQuery.isLoading} />

        <AdminOrderCountertopBilling orderId={order.id} />

        <AdminOrderStripeBreakdown
          order={order}
          paymentLinkSends={paymentSends}
          paymentLinkAction={
            order.paidAt ? null : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => setPaymentLinkOpen(true)}
                disabled={sendPaymentLink.isPending}
                title={tx("Create a Stripe payment link for this order and email it to the customer")}
                data-testid="admin-order-send-payment-link"
              >
                {sendPaymentLink.isPending ? tx("Sending…") : tx("Send payment link")}
              </Button>
            )
          }
          receiptAction={(
            <div className="flex flex-col items-end gap-1" data-testid="admin-order-customer-email">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={sendReceivedEmail}
                disabled={sendOrderReceived.isPending}
                title={buildOrderReceivedEmail({ orderNumber: order.requestNumber, customerName: customer.customerName }).subject}
                data-testid="admin-order-send-received-email"
              >
                {sendOrderReceived.isPending ? <Spinner className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                {receivedEmailSentAt ? tx("Send order received email again") : tx("Send order received email")}
              </Button>
              {receivedEmailSentAt && (
                <p className="text-[11px] text-emerald-700" data-testid="admin-order-received-email-sent">
                  {tx("Sent")} {new Date(receivedEmailSentAt).toLocaleString()}
                  {order.orderReceivedEmailTo ? tx(" to {0}", { "0": order.orderReceivedEmailTo }) : ""}
                </p>
              )}
            </div>
          )}
        />

        {/* Shipment: saved tracking plus the editable carrier/tracking fields */}
        <section className="space-y-3 rounded-lg border p-4" data-testid="admin-order-shipment">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{tx("Shipment")}</h3>
            {shipment.shipped ? (
              <Badge variant="outline" className="border-emerald-300 text-emerald-700" data-testid="admin-order-shipment-shipped">
                {tx("Shipped")}{shipment.shippedAt ? tx(" {0}", { "0": new Date(shipment.shippedAt).toLocaleString() }) : ""}
              </Badge>
            ) : (
              <Badge variant="secondary" data-testid="admin-order-shipment-not-shipped">{tx("Not shipped")}</Badge>
            )}
          </div>

          <div className="text-sm" data-testid="admin-order-saved-tracking">
            <p>
              <span className="text-muted-foreground">{adminOrderTrackingFieldLabel(savedCarrier)}:</span>{" "}
              {savedTracking ? (
                shipment.trackingUrl ? (
                  <a
                    href={shipment.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-primary underline-offset-2 hover:underline"
                  >
                    {savedTracking}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="font-mono">{savedTracking}</span>
                )
              ) : (
                <span className="text-muted-foreground">{tx("not recorded")}</span>
              )}
            </p>
            <p className="mt-1">
              <span className="text-muted-foreground">{tx("Carrier:")}</span> {savedCarrier ?? tx("not recorded")}
            </p>
            {savedCarrier && adminOrderCarrierUsesOrderNumber(savedCarrier) && (
              <p className="mt-1 text-xs text-muted-foreground">
                {tx("US Cabinet Depot does not issue a tracking number; this field holds their order number.")}
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="admin-order-carrier" className="text-xs">{tx("Carrier")}</Label>
              <Select
                value={carrier}
                onValueChange={setCarrier}
                disabled={!canEditShipment}
              >
                <SelectTrigger id="admin-order-carrier" className="w-full" aria-label={tx("Carrier")} data-testid="admin-order-carrier">
                  <SelectValue placeholder={tx("Choose a carrier")} />
                </SelectTrigger>
                <SelectContent>
                  {carrierOptions.map((option) => (
                    <SelectItem key={option} value={option}>{option}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="admin-order-tracking" className="text-xs">{adminOrderTrackingFieldLabel(carrier)}</Label>
              <Input
                id="admin-order-tracking"
                data-testid="admin-order-tracking"
                value={tracking}
                disabled={!canEditShipment}
                placeholder={adminOrderCarrierUsesOrderNumber(carrier) ? tx("US Cabinet Depot order number") : tx("Tracking number")}
                onChange={(event) => setTracking(event.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={saveShipment}
              disabled={!canEditShipment || markShipped.isPending || !trackingDirty}
              className="gap-2"
              data-testid="admin-order-save-shipment"
            >
              {markShipped.isPending && <Spinner className="h-4 w-4" />}
              {shipment.shipped ? tx("Save shipment details") : tx("Save and mark shipped")}
            </Button>
            {!canEditShipment && (
              <p className="text-xs text-muted-foreground" data-testid="admin-order-shipment-locked">
                {tx("Verify the order before entering a carrier or tracking number.")}
              </p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {tx("The four standard carriers are")} {ADMIN_ORDER_CARRIERS.join(", ")}{tx(". A carrier already saved on the order stays selectable.")}
          </p>

          {/* Pallet photo: prompt after shipping, and reopenable later. */}
          {photoPromptOpen ? (
            <PalletPhotoPrompt
              onSkip={() => setPhotoPromptOpen(false)}
              onUpload={uploadPalletPhoto}
              uploadUnavailableReason={palletPhotoUnavailable}
            />
          ) : (
            <div className="space-y-2" data-testid="admin-order-pallet-photos">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Camera className="h-3.5 w-3.5" /> {tx("Pallet photos")}
                </h4>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => setPhotoPromptOpen(true)}
                  data-testid="admin-order-add-pallet-photo"
                >
                  <Camera className="h-3.5 w-3.5" />
                  {palletPhotos.length ? tx("Add another photo") : tx("Add pallet photo")}
                </Button>
              </div>
              {palletPhotos.length ? (
                <ul className="flex flex-wrap gap-3">
                  {palletPhotos.map((photo) => (
                    <li key={photo.url}>
                      <a href={photo.url} target="_blank" rel="noreferrer" className="block">
                        <img
                          src={photo.url}
                          alt={tx("Pallet photo for order {0}", { "0": order.requestNumber })}
                          className="h-32 w-auto rounded-md border object-cover"
                          data-testid="admin-order-pallet-photo"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground" data-testid="admin-order-no-pallet-photo">
                  {tx("No pallet photo yet. Take one when the pallet is ready to leave.")}
                </p>
              )}
            </div>
          )}
        </section>

        {/* PO view. Priced by the shared PO builder, so this table, the PO PDF,
            the PO CSV and the emailed PO all show the same cents. */}
        <section className="space-y-3" data-testid="admin-order-po-view">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">{tx("Purchase order")}</h3>
              <p className="text-xs text-muted-foreground" data-testid="admin-order-po-basis">
                {po.basis === "distributor_cost"
                  ? tx("Prices are distributor cost — this is what the PO sent to the distributor shows.")
                  : po.basis === "customer_price"
                    ? tx("No distributor cost is stored on this order, so these prices are customer price. Review before sending.")
                    : po.basis === "mixed"
                      ? tx("Some lines have distributor cost and some only have customer price. Review before sending.")
                      : tx("This order has no line prices.")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => downloadPoPdf(po)}
                data-testid="admin-order-po-pdf"
              >
                <FileText className="h-3.5 w-3.5" />
                {tx("PO PDF")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => downloadPoCsv(po)}
                data-testid="admin-order-po-csv"
              >
                <Download className="h-3.5 w-3.5" />
                {tx("PO CSV")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => copyPoSkus(order.lineItems)}
              >
                <Copy className="h-3.5 w-3.5" />
                {tx("Copy PO SKUs")}
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12 text-center">{tx("Qty")}</TableHead>
                  <TableHead>{tx("PO SKU")}</TableHead>
                  <TableHead>{tx("Description")}</TableHead>
                  <TableHead className="text-right">{tx("Unit price")}</TableHead>
                  <TableHead className="text-right">{tx("Line total")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {po.lines.map((line, i) => (
                  <TableRow key={i} data-testid={`admin-order-po-line-${i}`}>
                    <TableCell className="text-center font-mono font-semibold">{line.qty}</TableCell>
                    <TableCell>
                      {line.sku ? (
                        <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-sm font-semibold text-primary">
                          {line.sku}
                        </span>
                      ) : (
                        <span className="font-mono text-xs italic text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {line.description || "—"}
                      {line.doorStyle && <span className="ml-1 text-xs text-muted-foreground">· {line.doorStyle}</span>}
                      {!line.priced && (
                        <Badge variant="destructive" className="ml-2 text-xs" data-testid="admin-order-po-line-unpriced">{tx("no price")}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm" data-testid={`admin-order-po-unit-${i}`}>
                      {formatPoUsd(line.unitPriceCents)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm font-medium" data-testid={`admin-order-po-line-total-${i}`}>
                      {formatPoUsd(line.lineTotalCents)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <dl className="ml-auto w-full max-w-sm space-y-1.5 rounded-lg border p-3 text-sm">
            {poSummary.map((row) => (
              <div
                key={row.key}
                className={row.emphasized ? "flex justify-between gap-3 border-t pt-2" : "flex justify-between gap-3"}
                data-testid={`admin-order-po-summary-${row.key}`}
              >
                <dt className={row.emphasized ? "font-semibold" : "text-muted-foreground"}>{row.label}</dt>
                <dd className={`tabular-nums ${row.emphasized ? "font-semibold" : "font-medium"} ${row.recorded ? "" : "text-amber-800"}`}>
                  {formatPoUsd(row.cents)}{row.recorded ? "" : tx(" · not recorded")}
                </dd>
              </div>
            ))}
          </dl>

          {pricingWarning && (
            <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-2 py-1 text-xs font-medium text-red-700" data-testid="admin-order-po-pricing-warning">
              {pricingWarning}
            </p>
          )}
        </section>

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-2 border-t pt-2">
          {/* QBO sync */}
          {order.qboInvoiceId ? (
            <div className="mr-auto flex items-center gap-1.5 text-xs text-green-700 dark:text-green-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {tx("QBO Invoice #")}{order.qboInvoiceId}
              {order.qboSyncedAt && <span className="text-muted-foreground">· {new Date(order.qboSyncedAt).toLocaleDateString()}</span>}
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="mr-auto gap-1.5 border-green-300 text-green-700 hover:bg-green-50 dark:border-green-800 dark:text-green-400 dark:hover:bg-green-950"
              onClick={() => syncToQbo.mutate({ orderId: order.id })}
              disabled={syncToQbo.isPending}
            >
              {syncToQbo.isPending ? <Spinner className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
              {tx("Sync to QuickBooks")}
            </Button>
          )}
          {order.status === "submitted" && (
            <Button
              variant="outline"
              onClick={() => confirm.mutate({ id: order.id })}
              disabled={confirm.isPending}
              className="gap-2"
            >
              {confirm.isPending && <Spinner className="h-4 w-4" />}
              {tx("Confirm Order")}
            </Button>
          )}
          {!order.paidAt && (
            <Button variant="outline" onClick={() => markPaid.mutate({ id: order.id })} disabled={markPaid.isPending}>
              {tx("Mark paid")}
            </Button>
          )}
          {!order.paidAt && (
            <Button
              variant="outline"
              onClick={() => setPaymentLinkOpen(true)}
              disabled={sendPaymentLink.isPending}
              title={tx("Create a Stripe payment link for this order and email it to the customer")}
            >
              {sendPaymentLink.isPending ? tx("Creating link…") : tx("Pay link")}
            </Button>
          )}
          <Button variant="outline" onClick={() => markVerified.mutate({ id: order.id })} disabled={markVerified.isPending}>
            {tx("Mark verified")}
          </Button>
          <Button variant="outline" onClick={() => markSigned.mutate({ id: order.id, signerName: order.signerName ?? undefined })} disabled={markSigned.isPending}>
            {tx("Mark signed")}
          </Button>
          {(order.status === "submitted" || order.status === "confirmed") && (
            <Button
              onClick={() => sendToDistributor.mutate({ id: order.id })}
              disabled={sendToDistributor.isPending}
              className="gap-2"
            >
              {sendToDistributor.isPending ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              {order.distributorEmailStatus === "sent" || order.sentToDistributorAt ? tx("Resend") : tx("Send to Distributor")}
            </Button>
          )}
        </div>

      </main>
      <SendPaymentLinkDialog
        open={paymentLinkOpen}
        onOpenChange={setPaymentLinkOpen}
        orderNumber={order.requestNumber}
        customerEmail={order.originatorEmail}
        amountLabel={paymentAmount}
        hasDesign={order.kitchenDesignId != null}
        coupons={couponChoices}
        couponsLoading={paymentLinkCoupons.isLoading}
        pending={sendPaymentLink.isPending}
        onConfirm={({ offerText, couponId }) => {
          sendPaymentLink.mutate({ id: order.id, offerText: offerText || undefined, couponId });
        }}
      />
    </div>
  );
}
