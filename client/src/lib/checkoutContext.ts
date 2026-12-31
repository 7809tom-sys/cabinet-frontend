export type CheckoutTier = "Homeowner" | "Contractor" | "Wholesale";

const TIER_RANK: Record<CheckoutTier, number> = {
  Homeowner: 0,
  Contractor: 1,
  Wholesale: 2,
};

function parseCheckoutTier(value: string | null | undefined): CheckoutTier | null {
  if (value === "Homeowner" || value === "homeowner") return "Homeowner";
  if (value === "Wholesale" || value === "wholesale") return "Wholesale";
  if (value === "Contractor" || value === "contractor") return "Contractor";
  return null;
}

/** Signed-out shoppers and accounts with no assigned tier check out at Homeowner retail. */
function entitledCheckoutTier(accountTier: string | null | undefined): CheckoutTier {
  return parseCheckoutTier(accountTier) ?? "Homeowner";
}

export function resolveCheckoutTier(initialTier: string | null | undefined, accountTier: string | null | undefined): CheckoutTier {
  const entitled = entitledCheckoutTier(accountTier);
  const requested = parseCheckoutTier(initialTier);
  if (!requested) return entitled;
  // A cart left over from a trade session must not lift a Homeowner or guest
  // checkout onto contractor or wholesale prices.
  return TIER_RANK[requested] > TIER_RANK[entitled] ? entitled : requested;
}

export function checkoutUsesReadOnlyContext() {
  return { styleEditable: false, pricingEditable: false } as const;
}
