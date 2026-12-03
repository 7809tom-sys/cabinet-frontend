import { useState } from "react";
import { toast } from "sonner";
import { affiliateStoreInput } from "@/lib/affiliateSiteScope";
import { trpc } from "@/lib/trpc";
import { serverApi } from "@/lib/server-contract";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, Loader2, Send } from "lucide-react";

export type TrackedOrder = {
  id: number;
  requestNumber: string;
  status: string;
  paidAt: string | Date | null;
  /** Merchandise + freight (unless pickup) + tax: what the payment link collects. */
  amountDue?: number;
  customerName: string | null;
  customerEmail: string | null;
  styleName: string | null;
  createdAt: string | Date;
  timeline: Array<{ key: string; label: string; done: boolean; at: string | null; detail: string | null }>;
  lines: Array<{ description: string; code: string | null; qty: number; unitPrice: number | null; linePrice: number | null }>;
  invoice: {
    merchandise: number;
    tax: number | null;
    freight: number;
    total: number | null;
    qboInvoiceId: string | null;
  };
};

function when(value: string | Date | null | undefined): string {
  if (value == null || value === "") return "Pending";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "Pending";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function money(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

export function OrderTrackingPanel({
  previewOrders = null,
  heading = "Your orders",
  affiliateId,
  canSendPaymentLink = false,
}: {
  previewOrders?: TrackedOrder[] | null;
  heading?: string;
  /** Store desk. Omit on account and contractor pages so the list is only orders that person placed. */
  affiliateId?: number;
  /** Store owner or admin: offer a payment link on orders that are still unpaid. */
  canSendPaymentLink?: boolean;
}) {
  const query = trpc.orderTracking.list.useQuery(affiliateStoreInput(affiliateId), { enabled: previewOrders == null, retry: false });
  const orders = previewOrders ?? query.data ?? [];
  const [sendingOrderId, setSendingOrderId] = useState<number | null>(null);
  const paymentLink = serverApi.orders.paymentLink.useMutation({
    onSuccess: async ({ url, emailedTo, viaAffiliate }) => {
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        /* clipboard blocked; the toasts still carry the result */
      }
      setSendingOrderId(null);
      if (emailedTo) {
        toast.success(`Payment link emailed to ${emailedTo}`, {
          description: viaAffiliate
            ? "Sent from your store mailbox. A copy is on your clipboard."
            : "A copy is on your clipboard.",
        });
      } else {
        toast.success("Payment link copied — no customer email on this order", { description: url });
      }
    },
    onError: (error) => {
      setSendingOrderId(null);
      toast.error(error.message ?? "Could not create a payment link");
    },
  });

  function sendPaymentLink(order: TrackedOrder) {
    const amount = order.amountDue
      ?? (order.invoice.merchandise + order.invoice.freight + (order.invoice.tax ?? 0));
    const who = order.customerName?.trim() || order.customerEmail?.trim() || "the customer";
    if (!window.confirm(`Send a ${money(amount)} payment link to ${who}?`)) return;
    setSendingOrderId(order.id);
    paymentLink.mutate({ id: order.id });
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">{heading}</h2>
        <p className="text-sm text-muted-foreground mt-1">Placed, sent to the distributor, shipped, and delivered. Invoice totals stay with the order.</p>
      </div>
      {previewOrders == null && query.isLoading ? <p className="text-sm text-muted-foreground">Loading orders…</p> : null}
      {previewOrders == null && query.error ? <p className="text-sm text-destructive">{query.error.message}</p> : null}
      {!query.isLoading && orders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No orders yet.</div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <article key={order.id} className="rounded-xl border border-border bg-card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold">{order.requestNumber || `Order ${order.id}`}</h3>
                  <p className="text-sm text-muted-foreground">
                    {order.customerName || order.customerEmail || "Your order"}
                    {order.styleName ? ` · ${order.styleName}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {canSendPaymentLink && order.paidAt === null && (order.amountDue ?? 0) > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => sendPaymentLink(order)}
                      disabled={sendingOrderId === order.id}
                    >
                      {sendingOrderId === order.id
                        ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        : <Send className="mr-1.5 h-3.5 w-3.5" />}
                      {sendingOrderId === order.id ? "Sending link\u2026" : "Send payment link"}
                    </Button>
                  ) : null}
                  <Badge variant="outline" className="capitalize">{order.status}</Badge>
                </div>
              </div>
              <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {order.timeline.map((step) => (
                  <li key={step.key} className="rounded-lg border border-border p-3">
                    <div className="flex items-center gap-2">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${step.done ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground"}`}>
                        {step.done ? <Check className="h-3.5 w-3.5" /> : "·"}
                      </span>
                      <span className="text-sm font-medium">{step.label}</span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">{when(step.at)}</p>
                    {step.detail ? <p className="mt-1 text-xs break-words">{step.detail}</p> : null}
                  </li>
                ))}
              </ol>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[280px] text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 pr-3 font-medium">Item</th>
                      <th className="py-2 pr-3 font-medium">Qty</th>
                      <th className="py-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.lines.map((line, index) => (
                      <tr key={`${order.id}-${index}`} className="border-t border-border">
                        <td className="py-2 pr-3">
                          <div>{line.description}</div>
                          {line.code ? <div className="text-xs text-muted-foreground">{line.code}</div> : null}
                        </td>
                        <td className="py-2 pr-3 tabular-nums">{line.qty}</td>
                        <td className="py-2 text-right tabular-nums">{money(line.linePrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div><dt className="text-muted-foreground">Merchandise</dt><dd className="font-medium tabular-nums">{money(order.invoice.merchandise)}</dd></div>
                <div><dt className="text-muted-foreground">Freight</dt><dd className="font-medium tabular-nums">{money(order.invoice.freight)}</dd></div>
                <div><dt className="text-muted-foreground">Tax</dt><dd className="font-medium tabular-nums">{money(order.invoice.tax)}</dd></div>
                <div><dt className="text-muted-foreground">Invoice total</dt><dd className="font-semibold tabular-nums">{money(order.invoice.total)}</dd></div>
              </dl>
              {order.invoice.qboInvoiceId ? <p className="text-xs text-muted-foreground">Invoice {order.invoice.qboInvoiceId}</p> : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export const SAMPLE_TRACKED_ORDERS: TrackedOrder[] = [
  {
    id: 1042,
    requestNumber: "CD-1042",
    status: "confirmed",
    paidAt: null,
    amountDue: 1918.4,
    customerName: "Ada Lovelace",
    customerEmail: "ada@example.com",
    styleName: "Shaker White",
    createdAt: "2026-10-01T12:00:00.000Z",
    timeline: [
      { key: "placed", label: "Placed", done: true, at: "2026-10-01T12:05:00.000Z", detail: null },
      { key: "sent_to_distributor", label: "Sent to distributor", done: true, at: "2026-10-02T15:00:00.000Z", detail: "orders@mill.com" },
      { key: "shipped", label: "Shipped", done: true, at: "2026-10-04T18:00:00.000Z", detail: "UPS · 1Z999" },
      { key: "delivered", label: "Delivered", done: false, at: null, detail: null },
    ],
    lines: [
      { description: "Base cabinet 36", code: "B36", qty: 2, unitPrice: 420, linePrice: 840 },
      { description: "Wall cabinet 30", code: "W3030", qty: 3, unitPrice: 260, linePrice: 780 },
    ],
    invoice: { merchandise: 1620, tax: 113.4, freight: 185, total: 1918.4, qboInvoiceId: "INV-1042" },
  },
];
