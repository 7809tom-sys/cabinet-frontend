import { useEffect, useState } from "react";
import { toast } from "sonner";
import { parsePaymentLinkAmount } from "@/lib/paymentLinkAmount";
import { serverApi } from "@/lib/server-contract";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Send } from "lucide-react";

export type PaymentLinkOrderSummary = {
  id: number;
  requestNumber: string;
  customerName?: string | null;
  customerEmail?: string | null;
  /** Full amount due, used to prefill the field and cap the editable amount. */
  amountDue: number;
};

function amountLabel(cents: number): string {
  return (cents / 100).toLocaleString(undefined, { style: "currency", currency: "USD" });
}

/**
 * One dialog for every "send a payment link" surface (affiliate order card and
 * admin order page). It starts at the full amount due so the common case is a
 * single click, and lets the sender lower it for a partial payment. The server
 * re-checks ownership, the paid state, and the 1 cent..amount-due range.
 */
export function SendPaymentLinkDialog({
  order,
  onClose,
  onSent,
}: {
  order: PaymentLinkOrderSummary | null;
  onClose: () => void;
  onSent?: (result: { amountCents: number; emailedTo: string | null; viaAffiliate: boolean }) => void;
}) {
  const [amountDraft, setAmountDraft] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const paymentLink = serverApi.orders.paymentLink.useMutation({
    onSuccess: async ({ url, emailedTo, viaAffiliate, amountCents }) => {
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        /* clipboard blocked; the toasts still carry the result */
      }
      onClose();
      const amount = amountLabel(amountCents);
      if (emailedTo) {
        toast.success(`Payment link for ${amount} emailed to ${emailedTo}`, {
          description: viaAffiliate
            ? "Sent from your store mailbox. A copy is on your clipboard."
            : "A copy is on your clipboard.",
        });
      } else {
        toast.success(`Payment link for ${amount} copied — no customer email on this order`, { description: url });
      }
      onSent?.({ amountCents, emailedTo: emailedTo ?? null, viaAffiliate: Boolean(viaAffiliate) });
    },
    onError: (error) => {
      setAmountError(error.message ?? "Could not create a payment link");
    },
  });

  // A new order (or a refetch with a new total) resets the field. Reopening the
  // same order also starts from the amount due rather than the last edit.
  useEffect(() => {
    if (!order) return;
    setAmountDraft(order.amountDue.toFixed(2));
    setAmountError(null);
  }, [order?.id, order?.amountDue]);

  function submit() {
    if (!order) return;
    const parsed = parsePaymentLinkAmount(amountDraft, order.amountDue);
    if (!parsed.ok) {
      setAmountError(parsed.message);
      return;
    }
    setAmountError(null);
    paymentLink.mutate({ id: order.id, amountCents: parsed.cents });
  }

  const close = () => {
    if (!paymentLink.isPending) onClose();
  };

  return (
    <Dialog open={order != null} onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Send a payment link</DialogTitle>
          <DialogDescription>
            {order
              ? `Order ${order.requestNumber} for ${order.customerName?.trim() || order.customerEmail?.trim() || "the customer"}.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="payment-link-amount">Amount to collect</Label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
            <Input
              id="payment-link-amount"
              inputMode="decimal"
              autoComplete="off"
              className="pl-6"
              value={amountDraft}
              onChange={(event) => {
                setAmountDraft(event.target.value);
                setAmountError(null);
              }}
              disabled={paymentLink.isPending}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Amount due {order ? amountLabel(order.amountDue * 100) : "—"}. Enter less to collect a partial payment.
          </p>
          {amountError ? <p role="alert" className="text-xs text-destructive">{amountError}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close} disabled={paymentLink.isPending}>
            Cancel
          </Button>
          <Button type="button" onClick={submit} disabled={paymentLink.isPending}>
            {paymentLink.isPending
              ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              : <Send className="mr-1.5 h-3.5 w-3.5" />}
            {paymentLink.isPending ? "Sending…" : "Send payment link"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
