import { affiliateSlugForStoreScope, resolveStoreScope } from "@/lib/affiliateContext";
import { trpc } from "@/lib/trpc";

/**
 * Supplier name to print on a public policy page.
 * On an affiliate store the supplier is hidden behind the store name, or
 * "the manufacturer" until the store name has loaded.
 * On the Old Guys Cabinetry site the original manufacturer name stays.
 */
export function useAffiliatePolicyLabel(): string | null {
  const slug = typeof window === "undefined"
    ? null
    : affiliateSlugForStoreScope(resolveStoreScope());
  const store = trpc.affiliates.bySlug.useQuery(
    { slug: slug ?? "" },
    { enabled: Boolean(slug), retry: false },
  );
  if (!slug) return null;
  return store.data?.storeName?.trim() || "the manufacturer";
}

export function policyName(affiliateLabel: string | null, houseName: string): string {
  return affiliateLabel ?? houseName;
}
