import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  defaultCommissionSettings,
  normalizeCommissionSettings,
  SALES_REP_FEE_TODO,
  type SalesRepCommissionSettings,
} from "@shared/salesRepCommission";
import { useMembershipProgramProcedures, type AffiliateSaleCommission } from "@/lib/membershipProgramProcedures";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function money(cents: number) {
  return (cents / 100).toLocaleString(undefined, { style: "currency", currency: "USD" });
}

export default function SalesRepCommissionSettings() {
  const { tx } = useAdminCopy();
  const { user } = useAuth();
  const api = useMembershipProgramProcedures();
  const utils = api.useUtils();
  const settingsQuery = api.salesRepProgram.commissionSettings.useQuery(undefined, { retry: false });
  const commissions = api.salesRepProgram.listAffiliateSaleCommissions.useQuery(undefined, { retry: false });
  const [draft, setDraft] = useState<SalesRepCommissionSettings>(defaultCommissionSettings());
  const [feeText, setFeeText] = useState("");

  useEffect(() => {
    if (!settingsQuery.data) return;
    setDraft({
      flatFeeUsd: settingsQuery.data.flatFeeUsd,
      residualRate: settingsQuery.data.residualRate,
      residualBase: "confirmed_material_subtotal",
      repFeeUsd: settingsQuery.data.repFeeUsd,
      repFeeCheckoutEnabled: settingsQuery.data.repFeeCheckoutEnabled,
    });
    setFeeText(settingsQuery.data.repFeeUsd == null ? "" : String(settingsQuery.data.repFeeUsd));
  }, [settingsQuery.data]);

  const save = api.salesRepProgram.saveCommissionSettings.useMutation({
    onSuccess: () => {
      toast.success(tx("Commission settings saved. Past commissions keep the rate they were earned at."));
      void utils.salesRepProgram.commissionSettings.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const rows = commissions.data ?? [];
  const byRep = new Map<number, { name: string; flat: number; residual: number }>();
  for (const row of rows) {
    const current = byRep.get(row.repUserId) ?? { name: row.repName, flat: 0, residual: 0 };
    if (row.kind === "flat") current.flat += row.amountCents;
    if (row.kind === "residual" && !row.flagReason) current.residual += row.amountCents;
    byRep.set(row.repUserId, current);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border p-4 space-y-4">
        <div>
          <h3 className="font-semibold">{tx("Affiliate-sale commission settings")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {tx("Seeded defaults are a $400 flat fee and 0.5% of material sales.\n            Material sales are the merchandise subtotal of the affiliate's confirmed orders.\n            Freight, shipping, tax, fees, and affiliate-only cost fees are excluded.\n            If an order has no separate material subtotal, it is flagged and no residual is calculated.\n            Saving changes future sales only. Each commission keeps the rate from the day it was earned. The $400 flat fee is separate from this residual.")}
          </p>
        </div>
        {user?.role === "admin" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="flat-fee">{tx("Flat fee (dollars)")}</Label>
              <Input id="flat-fee" type="number" min={0} step="0.01" value={draft.flatFeeUsd} onChange={(event) => setDraft({ ...draft, flatFeeUsd: Number(event.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="residual-rate">{tx("Residual rate (0.005 = 0.5%)")}</Label>
              <Input id="residual-rate" type="number" min={0} max={1} step="0.0001" value={draft.residualRate} onChange={(event) => setDraft({ ...draft, residualRate: Number(event.target.value) })} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>{tx("Residual base")}</Label>
              <p className="text-sm">{tx("Confirmed material sales only. Merchandise subtotal, not the order total. Freight, shipping, tax, fees, and affiliate-only cost fees stay out.")}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="rep-fee">{SALES_REP_FEE_TODO}</Label>
              <Input id="rep-fee" type="number" min={0} step="0.01" placeholder={tx("Leave blank")} value={feeText} onChange={(event) => setFeeText(event.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.repFeeCheckoutEnabled}
                onChange={(event) => setDraft({ ...draft, repFeeCheckoutEnabled: event.target.checked })}
              />
              {tx("Turn on rep fee checkout once an amount is set")}
            </label>
            <div>
              <Button
                className="bg-[var(--color-navy)] text-white"
                disabled={save.isPending}
                onClick={() => {
                  const normalized = normalizeCommissionSettings({
                    ...draft,
                    repFeeUsd: feeText.trim() === "" ? null : Number(feeText),
                  });
                  if (!normalized.ok) {
                    toast.error(normalized.message);
                    return;
                  }
                  save.mutate(normalized.settings);
                }}
              >
                {tx("Save settings")}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">{tx("Flat and residual by rep")}</h3>
        {byRep.size === 0 ? (
          <p className="text-sm text-muted-foreground">{tx("No affiliate-sale commissions yet. A flat fee is recorded when a credited affiliate pays for membership. Residual lines follow that affiliate's confirmed material sales.")}</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {[...byRep.entries()].map(([id, totals]) => (
              <li key={id} className="rounded-lg border border-border px-3 py-2">
                {totals.name}{tx(": flat")} {money(totals.flat)} {tx("· residual")} {money(totals.residual)}
              </li>
            ))}
          </ul>
        )}
        {rows.length > 0 && (
          <ul className="space-y-1 text-xs text-muted-foreground">
            {rows.map((row: AffiliateSaleCommission) => (
              <li key={row.id}>
                {row.repName} · {row.affiliateName} · {row.kind} · {row.flagReason ? tx("Material subtotal missing — residual not calculated") : money(row.amountCents)} {tx("· rate snapshot")} {row.kind === "flat" ? money(row.flatFeeCents) : tx("{0}% of material sales", { "0": (row.residualRateBps / 100).toFixed(2) })}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
