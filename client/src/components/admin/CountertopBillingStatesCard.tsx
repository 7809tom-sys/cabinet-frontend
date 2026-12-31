import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { COUNTERTOP_AUTO_BILL_LABEL } from "@shared/countertopBilling";
import { useCountertopBillingStates, useSetCountertopBillingState } from "@/lib/countertopBillingProcedures";
import { useAdminCopy } from "@/hooks/useAdminCopy";


/**
 * Countertop billing by delivery state (admin, Shipping tab).
 *
 * Unticked (the default for every state): the countertop is a separate quote,
 * shown as an estimate in checkout and left out of the Stripe payment until its
 * price and shipping are confirmed. Ticked: the countertop and its shipping are
 * part of the Stripe payment for orders delivered to that state. A change takes
 * effect on the next order, with no deploy.
 */
export default function CountertopBillingStatesCard() {
  const { tx } = useAdminCopy();
  const states = useCountertopBillingStates();
  const setState = useSetCountertopBillingState();
  const [saving, setSaving] = useState<string | null>(null);

  const rows = states.data?.states ?? [];
  const ticked = rows.filter((row) => row.autoBill);
  const schemaReady = states.data?.schemaReady !== false;

  async function toggle(code: string, name: string, autoBill: boolean) {
    setSaving(code);
    try {
      await setState.mutateAsync({ state: code, autoBill });
      await states.refetch();
      toast.success(autoBill
        ? `${name}: the countertop is now billed with the order.`
        : `${name}: the countertop now waits for confirmation.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The setting could not be saved.");
    } finally {
      setSaving(null);
    }
  }

  return (
    <Card id="countertop-billing-states" data-testid="countertop-billing-states">
      <CardHeader>
        <CardTitle className="text-base">{tx("Countertop billing by state")}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {tx("Unchecked, the countertop is a separate quote: checkout shows it as an estimate and the customer is not billed for it\n          until its price and shipping are confirmed. Checked, the countertop and its shipping are included in the Stripe payment\n          for orders delivered to that state.")} {ticked.length === 0
            ? tx("No state is checked.")
            : tx("Checked: {0}.", { "0": ticked.map((row) => row.code).join(", ") })}
        </p>
      </CardHeader>
      <CardContent>
        {states.isLoading && <Spinner className="h-5 w-5" />}
        {states.error && (
          <p className="text-sm text-destructive">{tx("This setting is not available on the server yet. Every state stays unchecked.")}</p>
        )}
        {!schemaReady && (
          <p className="mb-3 text-sm text-amber-700" data-testid="countertop-billing-sql-needed">
            {tx("Run docs/sql/0312_countertop_billing_states.tidb.sql before checking a state. Until then every state stays unchecked.")}
          </p>
        )}
        {rows.length > 0 && (
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((row) => (
              <label key={row.code} className="flex items-start gap-2 text-sm" data-testid={`countertop-billing-${row.code}`}>
                <Checkbox
                  checked={row.autoBill}
                  disabled={!schemaReady || saving != null}
                  onCheckedChange={(value) => void toggle(row.code, row.name, value === true)}
                  aria-label={tx("{0}: {1}", { "0": row.name, "1": COUNTERTOP_AUTO_BILL_LABEL })}
                />
                <span>
                  <span className="font-medium">{row.name}</span>
                  <span className="block text-xs text-muted-foreground">{COUNTERTOP_AUTO_BILL_LABEL}</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
