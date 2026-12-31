// Admin CRM → Outreach → Cart reminders. The master switch, test mode and the
// daily cap for the one abandoned-cart reminder, plus what was sent recently.
// Sending happens on the server every 15 minutes (cabinet-backend
// server/lib/cartReminders); nothing here sends mail by itself.

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  CART_REMINDER_DAILY_CAP_MAX,
  type CartReminderSettings,
} from "@shared/cartReminders";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function when(value: unknown): string {
  if (!value) return "—";
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" }) + " ET";
}

const CART_STATUS_LABELS: Record<string, string> = {
  open: "Waiting",
  reminded: "Reminded",
  skipped: "Skipped",
  cleared: "Emptied or ordered",
};

export function CartRemindersPanel() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const status = trpc.cartReminders.status.useQuery(undefined, { retry: false, refetchInterval: 60000 });
  const [form, setForm] = useState<CartReminderSettings | null>(null);
  const data = status.data;
  useEffect(() => {
    if (data && data.tablesReady && !form) setForm(data.settings);
  }, [data, form]);
  const save = trpc.cartReminders.saveSettings.useMutation({
    onSuccess: (next) => { setForm(next); toast.success(tx("Cart reminder settings saved.")); void utils.cartReminders.status.invalidate(); },
    onError: (error) => toast.error(error.message),
  });

  if (status.error) {
    return <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">{status.error.message}</div>;
  }
  if (!data) return <p className="text-sm text-muted-foreground">{tx("Loading cart reminders…")}</p>;
  if (!data.tablesReady) {
    return (
      <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" data-testid="cart-reminders-missing-tables">
        <h4 className="mb-1 font-semibold">{tx("Cart reminders")}</h4>
        <p>{data.message}</p>
      </section>
    );
  }
  if (!form) return null;

  const live = form.enabled && !form.testMode;
  const days = Math.round(data.delayHours / 24);

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4" data-testid="cart-reminders-panel">
      <div>
        <h4 className="font-semibold text-foreground">{tx("Cart reminders")}</h4>
        <p className="text-sm text-muted-foreground">
          {tx("One email to a signed-in shopper")} {days} {tx("days after they last changed their cart without ordering. No discount.\n          Guests are never emailed. Each affiliate store turns this on or off for its own shoppers. A store's reminders\n          are in its name and go out from its own mailbox, or from the main Old Guys Cabinetry address (replies to the store's\n          public email) when it has no mailbox set up.")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge className={live ? "bg-green-600 text-white" : form.enabled ? "bg-amber-500 text-white" : "bg-slate-200 text-slate-800"}>
          {live ? tx("On — emailing shoppers") : form.enabled ? tx("Test mode — emailing only {0}", { "0": data.env.testRecipient }) : tx("Off — nothing is sent")}
        </Badge>
        <Badge variant="outline">{tx("Sent in last 24 h:")} {data.sentLast24h} {tx("of")} {form.dailyCap}</Badge>
        <Badge variant="outline">{tx("Stores with reminders on:")} {data.storesOn}</Badge>
        <Badge variant="outline">{tx("Unsubscribed:")} {data.suppressed}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        {tx("Saved carts:")} {Object.entries(data.carts).map(([key, n]) => `${CART_STATUS_LABELS[key] ?? key} ${n}`).join(" · ") || tx("none yet")}
      </p>
      {data.blockers.length > 0 && (
        <ul className="list-disc pl-5 text-sm text-muted-foreground">
          {data.blockers.map((note: string) => <li key={note}>{note}</li>)}
        </ul>
      )}

      <div className="space-y-3 rounded border border-border p-3">
        <div className="flex items-center gap-3">
          <Switch id="cart-reminders-enabled" checked={form.enabled} onCheckedChange={(enabled) => setForm({ ...form, enabled })} />
          <Label htmlFor="cart-reminders-enabled">{tx("Cart reminders on")}</Label>
        </div>
        <div className="flex items-center gap-3">
          <Switch id="cart-reminders-test" checked={form.testMode} onCheckedChange={(testMode) => setForm({ ...form, testMode })} />
          <Label htmlFor="cart-reminders-test">
            {tx("Test mode: send every reminder to")} {data.env.testRecipient} {tx("instead of the shopper")}
          </Label>
        </div>
        <p className="text-xs text-muted-foreground">
          {tx("A cart reminded in test mode counts as reminded, so it is not emailed again to the shopper when you turn test mode off.")}
        </p>
        <div className="max-w-xs space-y-1">
          <Label htmlFor="cart-reminders-cap">{tx("Daily cap (emails in any 24 h, test or real)")}</Label>
          <Input
            id="cart-reminders-cap"
            type="number"
            min={0}
            max={CART_REMINDER_DAILY_CAP_MAX}
            value={form.dailyCap}
            onChange={(e) => setForm({ ...form, dailyCap: Math.max(0, Math.min(CART_REMINDER_DAILY_CAP_MAX, Math.floor(Number(e.target.value) || 0))) })}
          />
        </div>
        <dl className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
          <div><dt className="inline font-medium">{tx("Postal address in footer:")} </dt><dd className="inline">{data.env.mailingAddress || tx("not set (OUTREACH_MAILING_ADDRESS)")}</dd></div>
          <div><dt className="inline font-medium">{tx("Sent as:")} </dt><dd className="inline">{data.env.businessName}{tx("; stores send as themselves")}</dd></div>
        </dl>
        <Button disabled={save.isPending} onClick={() => save.mutate(form)} className="bg-[var(--color-navy,#1a2b4a)] text-white">
          {save.isPending ? tx("Saving…") : tx("Save cart reminder settings")}
        </Button>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer font-medium">{tx("Recent reminders (")}{data.recent.length})</summary>
        {data.recent.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">{tx("None yet.")}</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-left text-muted-foreground">
                <tr><th className="py-1 pr-3">{tx("When")}</th><th className="pr-3">{tx("Store")}</th><th className="pr-3">{tx("Shopper")}</th><th className="pr-3">{tx("Sent to")}</th><th className="pr-3">{tx("Result")}</th></tr>
              </thead>
              <tbody>
                {data.recent.map((row) => (
                  <tr key={row.id} className="border-t border-border">
                    <td className="py-1 pr-3">{when(row.createdAt)}</td>
                    <td className="pr-3">{row.store ?? tx("Old Guys Cabinetry")}</td>
                    <td className="pr-3">{row.shopperEmail}</td>
                    <td className="pr-3">{row.toEmail}{row.testMode ? tx(" (test)") : ""}</td>
                    <td className="pr-3">{row.status === "sent" ? tx("Sent") : tx("Failed: {0}", { "0": row.error ?? "" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
    </section>
  );
}
