import { useState } from "react";
import { Lock, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getLoginUrl } from "@/const";
import { useAutoDesignAccessProcedures, type AutoDesignPlanId } from "@/lib/autoDesignAccessProcedures";
import { AUTO_DESIGN_CREDIT_COPY, type AutoDesignRunBlockReason } from "@shared/autoDesignAccess";

import { useDesignerPricesHidden } from "@/lib/designerPriceVisibility";
interface Props {
  open: boolean;
  reason: AutoDesignRunBlockReason | null;
  message: string | null;
  onOpenChange: (open: boolean) => void;
  /** Called after the phone is verified so the caller can refetch status. */
  onVerified: () => void;
}

/**
 * Shown when the Auto Design gate refuses a run. Browsing stays open; this only
 * explains what is needed to RUN Auto Design: sign in, verify a mobile number
 * (one free design per number), or subscribe. The credit copy states the
 * store-fee policy: the full fee is credited, store cuts are never passed on.
 */
export function AutoDesignAccessDialog({ open, reason, message, onOpenChange, onVerified }: Props) {
  const hidePrices = useDesignerPricesHidden();
  const api = useAutoDesignAccessProcedures();
  const plans = api.plans.useQuery(undefined, { enabled: open && reason === "subscribe" });
  const requestCode = api.sendCode.useMutation();
  const confirmCode = api.verifyCode.useMutation();
  const checkout = api.startCheckout.useMutation();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  // The server validates and normalizes the number.
  const phoneReady = phone.replace(/\D/g, "").length >= 10;

  async function sendCode() {
    if (!phoneReady) return;
    try {
      await requestCode.mutateAsync({ phone });
      setCodeSent(true);
      toast.success("Code sent. Check your text messages.");
    } catch (error) {
      toast.error((error as Error).message || "We could not send a verification code.");
    }
  }

  async function verify() {
    if (!phoneReady || !code.trim()) return;
    try {
      await confirmCode.mutateAsync({ phone, code: code.trim() });
      toast.success("Mobile number verified.");
      onVerified();
    } catch (error) {
      toast.error((error as Error).message || "We could not verify that code.");
    }
  }

  async function subscribe(plan: AutoDesignPlanId) {
    try {
      const result = await checkout.mutateAsync({ plan });
      window.location.assign(result.url);
    } catch (error) {
      toast.error((error as Error).message || "Checkout could not start.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="auto-design-access-dialog" className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Lock className="h-4 w-4" /> Run Auto Design</DialogTitle>
          <DialogDescription>{message ?? "Auto Design needs a design available."}</DialogDescription>
        </DialogHeader>

        {reason === "sign_in" && (
          <Button onClick={() => window.location.assign(getLoginUrl())}>Sign in or create an account</Button>
        )}

        {reason === "verify_phone" && (
          <div className="space-y-3">
            <label className="text-sm font-medium flex items-center gap-2"><Phone className="h-4 w-4" /> Mobile number</label>
            <Input inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(555) 555-1234" />
            {!codeSent ? (
              <Button disabled={!phoneReady || requestCode.isPending} onClick={sendCode}>Text me a code</Button>
            ) : (
              <div className="flex gap-2">
                <Input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" />
                <Button disabled={!code.trim() || confirmCode.isPending} onClick={verify}>Verify</Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">3 free designs per mobile number. Message and data rates may apply.</p>
          </div>
        )}

        {reason === "subscribe" && (
          <div className="flex flex-col gap-2">
            {(plans.data ?? []).map((plan) => (
              <Button key={plan.id} variant={plan.id === "design_pack_5" ? "default" : "outline"} disabled={checkout.isPending} onClick={() => subscribe(plan.id)}>
                {hidePrices ? plan.name : `${plan.name}: ${plan.priceLabel}`}
              </Button>
            ))}
          </div>
        )}

        <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1" data-testid="auto-design-credit-copy">
          {AUTO_DESIGN_CREDIT_COPY.filter((line) => !hidePrices || !/\$\d/.test(line)).map((line) => <li key={line}>{line}</li>)}
        </ul>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Keep browsing</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
