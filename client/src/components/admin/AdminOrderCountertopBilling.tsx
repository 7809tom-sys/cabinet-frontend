import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COUNTERTOP_STATUS_LABEL } from "@shared/countertopBilling";
import { useAdminCountertopBilling, useAdminCountertopPaymentLink } from "@/lib/countertopBillingProcedures";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Dollars typed by the admin, as whole cents. Blank means "keep the stored amount". */
function centsFromInput(value: string): number | undefined | null {
  const text = value.trim().replace(/[$,]/g, "");
  if (!text) return undefined;
  const dollars = Number(text);
  if (!Number.isFinite(dollars) || dollars < 0) return null;
  return Math.round(dollars * 100);
}

/**
 * Countertop billing on the admin order page: whether the countertop was billed
 * with the order, is pending confirmation, or was paid on its own. A pending
 * countertop gets a Stripe link of its own once the price and shipping are
 * confirmed; paying it marks only the countertop paid, never the order.
 */
export default function AdminOrderCountertopBilling({ orderId }: { orderId: number }) {
  const { tx } = useAdminCopy();
  const billing = useAdminCountertopBilling(orderId);
  const createLink = useAdminCountertopPaymentLink();
  const [price, setPrice] = useState("");
  const [shipping, setShipping] = useState("");
  const [link, setLink] = useState<string | null>(null);

  const status = billing.data?.status ?? null;
  const amounts = billing.data?.amounts ?? null;
  if (billing.isLoading || billing.error || !status || !amounts) return null;

  async function create() {
    const confirmedMerchandiseCents = centsFromInput(price);
    const confirmedShippingCents = centsFromInput(shipping);
    if (confirmedMerchandiseCents === null || confirmedShippingCents === null) {
      toast.error(tx("Enter amounts in dollars, for example 1250.00."));
      return;
    }
    try {
      const result = await createLink.mutateAsync({
        id: orderId,
        ...(confirmedMerchandiseCents != null ? { confirmedMerchandiseCents } : {}),
        ...(confirmedShippingCents != null ? { confirmedShippingCents } : {}),
      });
      setLink(result.url);
      await navigator.clipboard?.writeText(result.url).catch(() => undefined);
      toast.success(tx("Countertop payment link for {0} created and copied.", { "0": money(result.totalCents) }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The countertop payment link could not be created.");
    }
  }

  return (
    <section className="space-y-2 rounded-lg border p-4" data-testid="admin-order-countertop-billing">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">{tx("Countertop")}</h3>
        <Badge variant={status === "pending" ? "outline" : "secondary"} data-testid="admin-order-countertop-status">
          {COUNTERTOP_STATUS_LABEL[status]}
        </Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {tx("Countertop")} {money(amounts.merchandiseCents)}
        {amounts.shippingCents > 0 ? tx(", shipping {0}", { "0": money(amounts.shippingCents) }) : ""}
        {amounts.taxCents > 0 ? tx(", tax {0}", { "0": money(amounts.taxCents) }) : ""}
        {amounts.discountCents > 0 ? tx(", discount -{0}", { "0": money(amounts.discountCents) }) : ""}
        {" "}= {money(billing.data?.totalCents ?? 0)}
        {status === "pending" ? tx(". Not included in the order payment.") : "."}
      </p>
      {status === "pending" && (
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="countertop-confirmed-price" className="text-xs">{tx("Confirmed countertop price ($, optional)")}</Label>
            <Input id="countertop-confirmed-price" className="h-8 w-40" value={price} onChange={(event) => setPrice(event.target.value)} placeholder={(amounts.merchandiseCents / 100).toFixed(2)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="countertop-confirmed-shipping" className="text-xs">{tx("Confirmed countertop shipping ($, optional)")}</Label>
            <Input id="countertop-confirmed-shipping" className="h-8 w-40" value={shipping} onChange={(event) => setShipping(event.target.value)} placeholder={(amounts.shippingCents / 100).toFixed(2)} />
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => void create()} disabled={createLink.isPending} data-testid="admin-order-countertop-link">
            {createLink.isPending ? tx("Creating…") : tx("Create countertop payment link")}
          </Button>
        </div>
      )}
      {link && (
        <p className="break-all text-xs" data-testid="admin-order-countertop-link-url">
          <a href={link} target="_blank" rel="noreferrer" className="underline">{link}</a>
        </p>
      )}
    </section>
  );
}
