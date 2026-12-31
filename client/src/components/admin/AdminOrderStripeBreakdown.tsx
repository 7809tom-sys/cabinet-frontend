import { serverApi } from "@/lib/server-contract";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ADMIN_ORDER_NOT_AVAILABLE,
  ADMIN_ORDER_SHIPPING_NOT_RECORDED,
  buildAdminOrderBreakdown,
  describeAdminOrderList,
  formatOrderMoney,
  type AdminOrderBreakdown,
  type AdminOrderMoneyInput,
} from "@/lib/adminOrderReconciliation";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function moneyOrUnavailable(cents: number | null): string {
  return formatOrderMoney(cents);
}

/**
 * Today's margins, read live from Pricing & Margins.
 *
 * Deliberately labelled as CURRENT settings: these are today's policy, not the
 * margin this order was sold at. The procedure is declared in
 * @/lib/server-contract because this repo has no server/ router to type against.
 */
function CurrentMarginSettings() {
  const { tx } = useAdminCopy();
  const { data } = serverApi.pricing.adminGetMargins.useQuery();
  const settings = data?.settings;
  if (!settings) return null;
  const pct = (bps: number | null | undefined) =>
    typeof bps === "number" && Number.isFinite(bps)
      ? `${(bps / 100).toFixed(bps % 100 === 0 ? 0 : 2)}%`
      : "—";
  return (
    <p className="text-xs text-muted-foreground" data-testid="admin-order-current-margins">
      {tx("Current margin settings — Homeowner")} {pct(settings.homeownerMarkupBps)} {tx("· Contractor")} {pct(settings.contractorMarkupBps)} {tx("· Wholesale")} {pct(settings.wholesaleMarkupBps)}{tx(".\n      These are today's settings, not what this order was priced at.")}
    </p>
  );
}

function shippingAmountLabel(breakdown: AdminOrderBreakdown): string {
  const amount = formatOrderMoney(breakdown.shippingCents);
  if (!breakdown.shippingRecorded) return `${amount} · ${ADMIN_ORDER_SHIPPING_NOT_RECORDED}`;
  return breakdown.shippingCarrier ? `${amount} · ${breakdown.shippingCarrier}` : amount;
}

function ShippingWarning({ testId }: { testId: string }) {
  const { tx } = useAdminCopy();
  return (
    <p role="status" data-testid={testId} className="text-xs font-medium text-amber-800">
      {tx("Warning: shipping was not recorded. $0.00 is included so this total does not hide a missing freight charge.")}
    </p>
  );
}

export function StripeReconciliationStatus({ breakdown }: { breakdown: AdminOrderBreakdown }) {
  const { tx } = useAdminCopy();
  if (breakdown.reconciliation.status === "reconciled") {
    return (
      <Badge data-testid="admin-stripe-reconciled" className="border-transparent bg-green-600 text-white">
        {tx("Reconciled with Stripe")}
      </Badge>
    );
  }
  if (breakdown.reconciliation.status === "mismatch") {
    const difference = formatOrderMoney(Math.abs(breakdown.reconciliation.differenceCents));
    return (
      <p
        role="alert"
        data-testid="admin-stripe-mismatch"
        className="rounded-md border border-red-300 bg-red-50 px-2 py-1 text-xs font-medium text-red-700"
      >
        {tx("Order total and the Stripe charge differ by")} {difference}.
      </p>
    );
  }
  return <span data-testid="admin-stripe-reconciliation-unavailable">{ADMIN_ORDER_NOT_AVAILABLE}</span>;
}

export function AdminOrderListIdentity({ order }: { order: AdminOrderMoneyInput }) {
  const { tx } = useAdminCopy();
  const identity = describeAdminOrderList(order);
  return (
    <div className="min-w-0 flex-1" data-testid="admin-order-list-identity">
      <p className="truncate text-sm font-medium" data-testid="admin-order-customer" title={identity.customerName ?? undefined}>
        {identity.customerName ?? ADMIN_ORDER_NOT_AVAILABLE}
      </p>
      <p
        className="truncate text-xs text-muted-foreground"
        data-testid="admin-order-ship-to"
        title={identity.shippingLocation ?? undefined}
      >
        {identity.shippingLocationDisplay ?? tx("Shipping location not recorded")}
      </p>
    </div>
  );
}

export function AdminOrderListTotal({ order }: { order: AdminOrderMoneyInput }) {
  const { tx } = useAdminCopy();
  const breakdown = buildAdminOrderBreakdown(order);
  const identity = describeAdminOrderList(order);
  return (
    <div className="shrink-0 text-right" data-testid="admin-order-list-money">
      <p className="text-xs" data-testid="admin-order-list-shipping">
        <span className="text-muted-foreground">{tx("Shipping")} </span>
        <span className={breakdown.shippingRecorded ? "font-medium" : "font-semibold text-amber-800"}>{shippingAmountLabel(breakdown)}</span>
      </p>
      {!breakdown.shippingRecorded && <ShippingWarning testId="admin-order-list-shipping-warning" />}
      <p className="text-sm font-semibold tabular-nums" data-testid="admin-order-list-total">
        <span className="mr-1 text-[11px] font-normal text-muted-foreground">{tx("Order total")}</span>
        {moneyOrUnavailable(breakdown.orderTotalCents)}
      </p>
      <div className="mt-1 flex justify-end">
        <StripeReconciliationStatus breakdown={breakdown} />
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground" data-testid="admin-order-list-receipt">{identity.receiptLabel}</p>
    </div>
  );
}

export type PaymentLinkSendStamp = {
  id: number;
  /** ISO time in UTC. Shown in the browser's local zone. */
  sentAt: string;
  offerText?: string | null;
  stripeCouponName?: string | null;
};

function formatSentAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export function PaymentLinkSendHistory({ sends }: { sends: PaymentLinkSendStamp[] }) {
  const { tx } = useAdminCopy();
  if (sends.length === 0) return null;
  const [latest, ...earlier] = sends;
  return (
    <div className="space-y-1 text-xs" data-testid="admin-order-payment-link-sent">
      <p className="font-medium text-emerald-800">
        {tx("Payment link sent")} {formatSentAt(latest.sentAt)}
      </p>
      {latest.offerText ? <p className="text-muted-foreground">{tx("Offer:")} {latest.offerText}</p> : null}
      {latest.stripeCouponName ? <p className="text-muted-foreground">{tx("Stripe coupon:")} {latest.stripeCouponName}</p> : null}
      {earlier.length > 0 ? (
        <ul className="space-y-0.5 text-muted-foreground" data-testid="admin-order-payment-link-history">
          {earlier.map((send) => (
            <li key={send.id}>{tx("Also sent")} {formatSentAt(send.sentAt)}{send.offerText ? tx(" · {0}", { "0": send.offerText }) : ""}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function AdminOrderStripeBreakdown({
  order,
  receiptAction,
  paymentLinkAction,
  paymentLinkSends,
}: {
  order: AdminOrderMoneyInput;
  /** Optional control rendered beside the receipt status (e.g. "send order received email"). */
  receiptAction?: React.ReactNode;
  /** Optional "send payment link" control, rendered inside the Not paid box. */
  paymentLinkAction?: React.ReactNode;
  /** Newest first. UTC timestamps, displayed in local time. */
  paymentLinkSends?: PaymentLinkSendStamp[];
}) {
  const { tx } = useAdminCopy();
  const breakdown = buildAdminOrderBreakdown(order);
  const identity = describeAdminOrderList(order);
  return (
    <section data-testid="admin-order-stripe-breakdown" aria-label={tx("Order breakdown")} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{tx("Order breakdown")}</h3>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="text-[11px] text-muted-foreground" data-testid="admin-order-detail-receipt">{identity.receiptLabel}</p>
          {receiptAction}
        </div>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>{tx("Code")}</TableHead>
              <TableHead>{tx("Name")}</TableHead>
              <TableHead className="text-center">{tx("Qty")}</TableHead>
              <TableHead className="text-right">{tx("Customer price")}</TableHead>
              <TableHead className="text-right">
                <span className="block">{tx("Distributor cost")}</span>
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-amber-700">{tx("Admin only")}</span>
              </TableHead>
              <TableHead className="text-right">
                <span className="block">{tx("Margin")}</span>
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-amber-700">{tx("Admin only")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {breakdown.lines.map((line, index) => (
              <TableRow key={`${line.code ?? "line"}-${index}`}>
                <TableCell className="font-mono text-sm">{line.code ?? ADMIN_ORDER_NOT_AVAILABLE}</TableCell>
                <TableCell className="text-sm">{line.name ?? ADMIN_ORDER_NOT_AVAILABLE}</TableCell>
                <TableCell className="text-center font-mono">{line.qty ?? ADMIN_ORDER_NOT_AVAILABLE}</TableCell>
                <TableCell className="text-right font-mono text-sm">{moneyOrUnavailable(line.customerCents)}</TableCell>
                <TableCell className="text-right font-mono text-sm" data-testid="admin-order-distributor-cost">
                  {moneyOrUnavailable(line.distributorCostCents)}
                </TableCell>
                <TableCell className="text-right font-mono text-sm" data-testid="admin-order-margin">
                  {moneyOrUnavailable(line.marginCents)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-amber-800">
        {tx("Admin only. Distributor cost is our true cost and is already included in the customer price. It is not an extra charge.")}
      </p>
      <dl className="space-y-1.5 rounded-lg border p-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{tx("Subtotal")}</dt>
          <dd className="font-medium tabular-nums">{moneyOrUnavailable(breakdown.subtotalCents)}</dd>
        </div>
        <div data-testid="admin-order-detail-shipping">
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-muted-foreground">{tx("Shipping")}</dt>
            <dd className={`font-medium tabular-nums ${breakdown.shippingRecorded ? "" : "text-amber-800"}`}>{shippingAmountLabel(breakdown)}</dd>
          </div>
          {!breakdown.shippingRecorded && <ShippingWarning testId="admin-order-detail-shipping-warning" />}
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{tx("Sales tax")}</dt>
          <dd className="font-medium tabular-nums">{moneyOrUnavailable(breakdown.taxCents)}</dd>
        </div>
        {breakdown.discountCents != null && (
          <div className="flex justify-between gap-3" data-testid="admin-order-discount">
            <dt className="text-muted-foreground">{tx("Discounts")}</dt>
            <dd className="font-medium tabular-nums">−{formatOrderMoney(breakdown.discountCents)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t pt-2">
          <dt className="font-semibold">{tx("Order total")}</dt>
          <dd className="font-semibold tabular-nums" data-testid="admin-order-total">{moneyOrUnavailable(breakdown.orderTotalCents)}</dd>
        </div>
      </dl>
      {(() => {
        // Exact profit, product only. Every line carries a distributor cost, so
        // cost is the plain sum and profit is the plain difference; no assumed
        // margin, and shipping/tax stay out because freight is a pass-through
        // and is only an estimate until it is signed off.
        const costCents = breakdown.lines.reduce(
          (sum, line) => sum + (typeof line.distributorCostCents === "number" ? line.distributorCostCents : 0),
          0,
        );
        const sellCents = breakdown.subtotalCents;
        if (sellCents == null) return null;
        const profitCents = sellCents - costCents;
        const marginPct = sellCents > 0 ? (profitCents / sellCents) * 100 : 0;
        return (
          <div className="space-y-1.5 rounded-lg border p-3 text-sm" data-testid="admin-order-product-profit">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{tx("Product cost & profit")}</p>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">{tx("Our cost (sum of item cost)")}</span>
              <span className="font-medium tabular-nums" data-testid="admin-order-product-cost">{formatOrderMoney(costCents)}</span>
            </div>
            <div className="flex justify-between gap-3 border-t pt-1.5">
              <span className="text-muted-foreground">{tx("Profit on product")}</span>
              <span className={`font-semibold tabular-nums ${profitCents < 0 ? "text-red-700" : ""}`} data-testid="admin-order-product-profit-amount">
                {formatOrderMoney(profitCents)} · {marginPct.toFixed(1)}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {tx("Product only: shipping and tax are excluded, and freight is an estimate until it is signed off.")}
            </p>
            <CurrentMarginSettings />
          </div>
        );
      })()}
      <div className="space-y-2 rounded-lg border border-dashed p-3 text-sm" data-testid="admin-order-stripe-section">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold">{tx("Stripe")}</h4>
          {breakdown.stripeChargeCents == null ? (
            <Badge variant="destructive" data-testid="admin-order-not-paid">{tx("Not paid")}</Badge>
          ) : (
            <StripeReconciliationStatus breakdown={breakdown} />
          )}
        </div>
        {breakdown.stripeChargeCents == null && (
          <p className="text-xs font-medium text-red-700" data-testid="admin-order-not-paid-note">
            {tx("No Stripe charge exists for this order, so it was never paid online. Collect by cash, check or ACH and record it, or send a payment link.")}
          </p>
        )}
        {breakdown.stripeChargeCents == null && paymentLinkAction ? (
          <div className="pt-1" data-testid="admin-order-payment-link-action">{paymentLinkAction}</div>
        ) : null}
        <PaymentLinkSendHistory sends={paymentLinkSends ?? []} />
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">{tx("Amount Stripe charged")}</span>
          <span className="font-medium tabular-nums" data-testid="admin-stripe-charge">{moneyOrUnavailable(breakdown.stripeChargeCents)}</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">{tx("Stripe fee")}</span>
          <span className="font-medium tabular-nums" data-testid="admin-stripe-fee">{moneyOrUnavailable(breakdown.stripeFeeCents)}</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">{tx("Net payout")}</span>
          <span className="font-medium tabular-nums" data-testid="admin-stripe-net">{moneyOrUnavailable(breakdown.stripeNetCents)}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {tx("The Stripe fee is deducted from the payout. It is not added to the customer total.")}
        </p>
      </div>
    </section>
  );
}
