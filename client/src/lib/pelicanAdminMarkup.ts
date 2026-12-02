import { authorizedSurfacePriceBasis } from "@shared/surfacePricing";

/**
 * The markup line shown to admins beside a Pelican product's description.
 *
 * It reads the effective markup already attached to the catalog row (`markupBps`,
 * the category markup the product line badge uses) plus that row's cost and sell
 * price. It is display-only. Callers must not write the result into `description`.
 */
export function pelicanAdminMarkupLine(product: {
  markupBps?: number | null;
  yourCost?: string | number | null;
  listPrice?: string | number | null;
  sellPrice?: number | null;
}): string | null {
  if (typeof product.markupBps !== "number" || !Number.isFinite(product.markupBps)) return null;
  const basis = authorizedSurfacePriceBasis({
    yourCost: product.yourCost == null || product.yourCost === "" ? null : String(product.yourCost),
    listPrice: product.listPrice == null || product.listPrice === "" ? null : String(product.listPrice),
  });
  const sell = product.sellPrice == null ? null : Number(product.sellPrice);
  if (!basis || sell == null || !Number.isFinite(sell)) return null;
  const percent = (product.markupBps / 100).toFixed(0);
  return `Markup: ${percent}% (cost $${basis.amount.toFixed(2)}, sell $${sell.toFixed(2)})`;
}
