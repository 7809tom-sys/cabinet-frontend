import { useEffect } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { resolveStorefrontTier } from "@shared/pricingTier";
import { useCart } from "@/contexts/CartContext";

/**
 * After sign-in, sign-out, or a session that can no longer be confirmed, rewrite
 * the browser cart to the current viewer's tier. The lines stay; only the
 * stored trade labels and locked trade prices are brought back in line.
 */
export function CartViewerTierSync() {
  const { user, loading } = useAuth();
  const { items, repriceForViewer } = useCart();
  const viewerTier = resolveStorefrontTier(user);

  useEffect(() => {
    if (loading) return;
    if (items.length === 0) return;
    repriceForViewer(viewerTier);
  }, [loading, items, viewerTier, repriceForViewer]);

  return null;
}
