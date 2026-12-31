import { useState } from "react";
import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  alternativeDetail,
  cartItemsForKitchen,
  lineIsAlternative,
  lineMoneyLabel,
  loadPriceShopCart,
  missingKitchenNotice,
  priceShopCartErrorMessage,
  styleOffersAlternative,
  SUGGESTED_ALTERNATIVE_LABEL,
  type PriceShopCartKitchen,
  type PriceShopLayoutKey,
  type PriceShopMoneyField,
  type PriceShopMoneyFormat,
} from "@/lib/priceShopKitchen";
import { resolveStorefrontTier } from "@shared/pricingTier";
import { useAdminCopy } from "@/hooks/useAdminCopy";


export function PriceShopAlternativeBadge({ style }: { style: object }) {
  const { tx } = useAdminCopy();
  if (!styleOffersAlternative(style)) return null;
  return (
    <Badge
      variant="outline"
      className="text-amber-600 border-amber-600/40 text-xs"
      data-testid="price-shop-alternative-badge"
    >
      {tx("Suggested alternatives")}
    </Badge>
  );
}

export function PriceShopMoney({
  line,
  field,
  format,
  emphasize = false,
}: {
  line: object;
  field: PriceShopMoneyField;
  format: PriceShopMoneyFormat;
  emphasize?: boolean;
}) {
  const text = lineMoneyLabel(line, field, format);
  const missing = text === "Unavailable";
  return (
    <span className={missing ? "font-medium text-rose-700" : emphasize ? "font-medium" : undefined}>
      {text}
    </span>
  );
}

export function PriceShopAlternativeNote({ line }: { line: object }) {
  if (!lineIsAlternative(line)) return null;
  const detail = alternativeDetail(line);
  return (
    <div className="mt-1 space-y-1" data-testid="price-shop-alternative-reason">
      <Badge
        variant="outline"
        className="border-amber-500/50 bg-amber-50 text-[10px] text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
      >
        {SUGGESTED_ALTERNATIVE_LABEL}
      </Badge>
      {detail && (
        <p className="text-xs leading-snug text-amber-800 dark:text-amber-200">{detail}</p>
      )}
    </div>
  );
}

export function AddPriceShopKitchenButton({
  layout,
  styleId,
  styleLabel,
  className,
}: {
  layout: PriceShopLayoutKey;
  styleId: number;
  styleLabel: string;
  className?: string;
}) {
  const { tx } = useAdminCopy();
  const { user } = useAuth();
  const { addItem } = useCart();
  const utils = trpc.useUtils();
  const [busy, setBusy] = useState(false);
  const [pendingKitchen, setPendingKitchen] = useState<PriceShopCartKitchen | null>(null);

  function addKitchen(kitchen: PriceShopCartKitchen) {
    const items = cartItemsForKitchen(kitchen, resolveStorefrontTier(user), styleLabel);
    if (items.length === 0) {
      toast.error(
        kitchen.missingLabels.length > 0
          ? `Nothing from this kitchen can be added. ${missingKitchenNotice(kitchen.missingLabels)}`
          : "Nothing from this kitchen can be added yet.",
      );
      return;
    }
    let cabinets = 0;
    for (const item of items) {
      const result = addItem(item);
      if (!result.ok) {
        toast.error(
          tx("Your cart already has items from “{0}.” To avoid extra shipping, every item must come from the same supply line.", { "0": result.lockedStyleLabel }),
        );
        return;
      }
      cabinets += item.qty;
    }
    const label = kitchen.styleLabel ?? styleLabel;
    const alternatives = items.some((item) => /suggested alternative/i.test(item.name));
    toast.success(
      alternatives
        ? `Added ${cabinets} cabinets from ${label}. Suggested alternatives stay labeled in your cart.`
        : `Added ${cabinets} cabinets from ${label} to your cart.`,
    );
  }

  async function start() {
    if (busy) return;
    setBusy(true);
    try {
      const kitchen = await loadPriceShopCart(utils, { layout, styleId });
      if (kitchen.lines.length === 0) {
        addKitchen(kitchen);
        return;
      }
      if (kitchen.missingLabels.length > 0) {
        setPendingKitchen(kitchen);
        return;
      }
      addKitchen(kitchen);
    } catch (error) {
      toast.error(priceShopCartErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        className={cn("w-full bg-amber-500 text-white hover:bg-amber-600", className)}
        data-testid={`add-price-shop-kitchen-${styleId}`}
        disabled={busy}
        onClick={(event) => {
          event.stopPropagation();
          void start();
        }}
      >
        <ShoppingCart />
        {busy ? tx("Adding…") : tx("Add this kitchen to cart")}
      </Button>
      <AlertDialog open={pendingKitchen != null} onOpenChange={(open) => { if (!open) setPendingKitchen(null); }}>
        <AlertDialogContent data-testid="price-shop-missing-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Some cabinets are not included")}</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingKitchen ? missingKitchenNotice(pendingKitchen.missingLabels) : ""}
              {pendingKitchen?.hasAlternative
                ? tx(" Suggested alternatives stay labeled in your cart.")
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {pendingKitchen && pendingKitchen.missingLabels.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {pendingKitchen.missingLabels.map((label) => (
                <li key={label}>{label}</li>
              ))}
            </ul>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{tx("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              data-testid="price-shop-missing-confirm-add"
              onClick={() => {
                if (pendingKitchen) addKitchen(pendingKitchen);
                setPendingKitchen(null);
              }}
            >
              {tx("Add this kitchen to cart")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
