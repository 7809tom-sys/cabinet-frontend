import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAdminCopy } from "@/hooks/useAdminCopy";


export type PaymentLinkCouponChoice = {
  id: string;
  label: string;
};

export function paymentLinkCouponChoices(coupons: Array<{
  id: string;
  name: string;
  percentOff: number | null;
  amountOffCents: number | null;
}>): PaymentLinkCouponChoice[] {
  return coupons.map((coupon) => ({
    id: coupon.id,
    label: coupon.percentOff != null
      ? `${coupon.name} (${coupon.percentOff}% off)`
      : coupon.amountOffCents != null
        ? `${coupon.name} ($${(coupon.amountOffCents / 100).toFixed(2)} off)`
        : coupon.name,
  }));
}

/**
 * Confirm before a payment-link email leaves.
 * The offer is whatever the admin types. A Stripe coupon is optional and only
 * listed when Stripe already has one. Neither field invents a discount.
 */
export function SendPaymentLinkDialog({
  open,
  onOpenChange,
  orderNumber,
  customerEmail,
  amountLabel,
  hasDesign,
  coupons,
  couponsLoading,
  pending,
  onConfirm,
  storeName,
  amountDraft,
  onAmountDraft,
  amountError,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orderNumber: string;
  customerEmail: string | null;
  amountLabel: string;
  hasDesign: boolean;
  coupons: PaymentLinkCouponChoice[];
  couponsLoading: boolean;
  pending: boolean;
  onConfirm: (input: { offerText: string; couponId?: string }) => void;
  /** Store name on a white-label send. House and admin sends omit it. */
  storeName?: string | null;
  /** When set, the sender can collect less than the amount due. */
  amountDraft?: string;
  onAmountDraft?: (value: string) => void;
  amountError?: string | null;
}) {
  const { tx } = useAdminCopy();
  const [offer, setOffer] = useState("");
  const [couponId, setCouponId] = useState("none");

  useEffect(() => {
    if (open) {
      setOffer("");
      setCouponId("none");
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next); }}>
      <DialogContent className="sm:max-w-lg" data-testid="admin-payment-link-dialog">
        <DialogHeader>
          <DialogTitle>{tx("Send a payment link")}</DialogTitle>
          <DialogDescription>
            {storeName?.trim() ? tx("Sending from {0}. ", { "0": storeName.trim() }) : ""}
            {tx("Order")} {orderNumber}{tx(". The customer gets the payment link, an invoice PDF, and a design PDF when this order has a saved design.")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 text-sm">
          <dl className="space-y-1 rounded-md border bg-muted/40 p-3">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{tx("To")}</dt>
              <dd className="font-medium" data-testid="admin-payment-link-to">{customerEmail || tx("No customer email on this order")}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{tx("Amount due")}</dt>
              <dd className="font-medium tabular-nums" data-testid="admin-payment-link-amount">{amountLabel}</dd>
            </div>
          </dl>
          {onAmountDraft ? (
            <div className="space-y-1.5">
              <Label htmlFor="payment-link-amount">{tx("Amount to collect")}</Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                <Input
                  id="payment-link-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  className="pl-6"
                  value={amountDraft ?? ""}
                  onChange={(event) => onAmountDraft(event.target.value)}
                  disabled={pending}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {tx("Amount due")} {amountLabel}{tx(". Enter less to collect a partial payment.")}
              </p>
              {amountError ? <p role="alert" className="text-xs text-destructive">{amountError}</p> : null}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="payment-link-offer">{tx("Offer (optional)")}</Label>
            <Textarea
              id="payment-link-offer"
              value={offer}
              onChange={(event) => setOffer(event.target.value)}
              maxLength={500}
              rows={2}
              placeholder={tx("For example a note about a free item, or leave this blank")}
              disabled={pending}
              data-testid="admin-payment-link-offer"
            />
            <p className="text-xs text-muted-foreground">
              {tx("This text is sent as written. It does not change the amount due.")}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="payment-link-coupon">{tx("Stripe coupon")}</Label>
            <Select value={couponId} onValueChange={setCouponId} disabled={pending || couponsLoading}>
              <SelectTrigger id="payment-link-coupon" data-testid="admin-payment-link-coupon">
                <SelectValue placeholder={couponsLoading ? tx("Loading coupons…") : tx("No Stripe coupon")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{tx("No Stripe coupon")}</SelectItem>
                {coupons.map((coupon) => (
                  <SelectItem key={coupon.id} value={coupon.id}>{coupon.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!couponsLoading && coupons.length === 0 ? (
              <p className="text-xs text-muted-foreground" data-testid="admin-payment-link-no-coupons">
                {tx("No Stripe coupons are available. The offer above is sent as text only.")}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {tx("Choosing a coupon applies that Stripe coupon to the payment link. The amount due stays the order total until the customer pays.")}
              </p>
            )}
          </div>
          <ul className="space-y-1 text-xs text-muted-foreground" data-testid="admin-payment-link-preview">
            <li>{tx("Invoice PDF attached, including the thirty percent (30%) restocking fee terms.")}</li>
            <li data-testid="admin-payment-link-design-note">
              {hasDesign
                ? tx("Design PDF attached from the saved plan.")
                : tx("This order has no saved design, so no design PDF will be attached.")}
            </li>
          </ul>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
            {tx("Cancel")}
          </Button>
          <Button
            type="button"
            onClick={() => onConfirm({ offerText: offer.trim(), couponId: couponId === "none" ? undefined : couponId })}
            disabled={pending || !customerEmail}
            data-testid="admin-payment-link-confirm"
          >
            {pending ? <Spinner className="mr-1.5 h-3.5 w-3.5" /> : <Send className="mr-1.5 h-3.5 w-3.5" />}
            {pending ? tx("Sending…") : tx("Send payment link")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
