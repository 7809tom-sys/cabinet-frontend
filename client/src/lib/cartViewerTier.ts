import { normalizeTier, type PricingTier } from "@shared/pricingTier";
import type { CartItem } from "@/contexts/CartContext";

const TIER_RANK: Record<PricingTier, number> = {
  homeowner: 0,
  contractor: 1,
  wholesale: 2,
};

/** True when a stored cart tier is a trade tier the current viewer is not entitled to keep. */
export function cartTierExceedsViewer(storedTier: unknown, viewerTier: PricingTier): boolean {
  return TIER_RANK[normalizeTier(storedTier)] > TIER_RANK[viewerTier];
}

/**
 * A design price lock is valid only while the viewer is still entitled to the
 * tier that produced it. After sign-out, a wholesale lock must not keep trade
 * prices on a Homeowner cart.
 */
export function cartPriceLockApplies(
  item: Pick<CartItem, "tier" | "priceLocked">,
  viewerTier: PricingTier,
): boolean {
  return item.priceLocked === true && !cartTierExceedsViewer(item.tier, viewerTier);
}

/**
 * Rewrite cart lines so labels, checkout hand-off, and stored prices match the
 * current viewer. Items stay in the cart: signing out keeps the guest cart,
 * and signing back in restores account pricing on those same lines.
 */
export function repriceCartItemsForViewer(items: readonly CartItem[], viewerTier: PricingTier): CartItem[] {
  let changed = false;
  const next = items.map((item) => {
    const storedTier = normalizeTier(item.tier);
    if (storedTier === viewerTier && item.tier === viewerTier) return item;
    changed = true;
    const demoted = cartTierExceedsViewer(item.tier, viewerTier);
    const cabinetLine = item.productKind == null;
    return {
      ...item,
      tier: viewerTier,
      // Trade locks and stored trade prices cannot survive a drop to a lower tier.
      ...(demoted && cabinetLine
        ? { priceLocked: false, unitPrice: item.customerSupplied ? item.unitPrice : null }
        : {}),
      // A tier change in either direction makes a previous design lock stale.
      ...(!demoted && cabinetLine && item.priceLocked ? { priceLocked: false } : {}),
    };
  });
  return changed ? next : (items as CartItem[]);
}
