// Affiliate dashboard → Email → Cart reminders. The store owner (or a
// Old Guys Cabinetry admin) turns the one abandoned-cart reminder on or off for this
// store's own shoppers. The server re-checks ownership on every call.

import { toast } from "sonner";
import { AlertCircle, ShoppingCart } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export function AffiliateCartRemindersCard({ affiliateId }: { affiliateId: number }) {
  const utils = trpc.useUtils();
  const setting = trpc.cartReminders.storeSetting.useQuery({ affiliateId }, { retry: false });
  const save = trpc.cartReminders.setStoreSetting.useMutation({
    onSuccess: (next) => {
      toast.success(next.enabled ? "Cart reminders are on for your store." : "Cart reminders are off for your store.");
      void utils.cartReminders.storeSetting.invalidate({ affiliateId });
    },
    onError: (error) => toast.error(error.message || "Could not save the cart reminder setting."),
  });

  // Not deployed yet, or not this login's store: show nothing rather than an error.
  if (setting.error || !setting.data) return null;
  const data = setting.data;
  if (!data.tablesReady) return null;

  const days = Math.round(data.delayHours / 24);
  const problems: string[] = [];
  if (!data.addressSet) problems.push("Add your mailing address (street or P.O. box) as the Public address in your storefront setup. The law requires it at the bottom of this email, so reminders wait until it is there.");

  return (
    <Card data-testid="affiliate-cart-reminders">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-base">Cart reminders</CardTitle>
          </div>
          <Badge variant={data.enabled ? "default" : "secondary"} className={data.enabled ? "bg-emerald-700 text-white" : ""}>
            {data.enabled ? "On" : "Off"}
          </Badge>
        </div>
        <CardDescription>
          When a signed-in shopper leaves items in their cart at your store, we send them one friendly reminder
          {` ${days} days later`}, in your store's name, with a link back to their cart. It goes out from your own
          email address once your mailbox above is set up; until then it goes out from the main Old Guys Cabinetry address,
          and replies go to your public email if you have added one. No discount is offered, and they can unsubscribe
          in one click. Shoppers who are not signed in are never emailed.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-4 rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium">Send cart reminders to my store's shoppers</p>
            <p className="mt-0.5 text-xs text-muted-foreground">You can turn this off at any time.</p>
          </div>
          <Switch
            aria-label="Send cart reminders to my store's shoppers"
            checked={data.enabled}
            disabled={save.isPending}
            onCheckedChange={(enabled) => save.mutate({ affiliateId, enabled })}
          />
        </div>
        {data.enabled && problems.length > 0 ? (
          <div role="alert" className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            {problems.map((problem) => (
              <p key={problem} className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {problem}
              </p>
            ))}
          </div>
        ) : null}
        {data.enabled && !data.platformLive ? (
          <p className="text-xs text-muted-foreground">
            Old Guys Cabinetry has not switched cart reminders on for shoppers yet. Your choice is saved and takes effect when it does.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
