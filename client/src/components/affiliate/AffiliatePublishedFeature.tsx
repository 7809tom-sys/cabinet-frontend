import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import { trpc } from "@/lib/trpc";
import { useAffiliateFeaturePublish } from "@/lib/useAffiliateFeaturePublish";
import { AFFILIATE_FEATURES, affiliateFeatureAlwaysOpen, type AffiliateFeatureKey } from "@shared/affiliateFeaturePublish";

/**
 * Affiliate entry check. When an admin has loaded the publish list, the
 * feature stays closed unless some distributor or vendor has it switched on.
 * Quote requests skip this check: the shopping cart and quote pages stay up.
 * When the list is missing or this caller cannot read it, the existing screen
 * stays up. Each feature read is still checked on the server. A real load
 * failure still shows the error.
 */
export function AffiliatePublishedFeature({
  feature,
  affiliateSlug,
  children,
}: {
  feature: AffiliateFeatureKey;
  /** Set on a public /store/:slug route. Reads the store's public switch map. */
  affiliateSlug?: string;
  children: ReactNode;
}) {
  const publish = useAffiliateFeaturePublish();
  const publicStore = trpc.affiliates.bySlug.useQuery(
    { slug: affiliateSlug ?? "" },
    { enabled: Boolean(affiliateSlug), retry: false },
  );
  const publicFeatures = (publicStore.data as { features?: Record<string, boolean> } | null)?.features;
  if (affiliateFeatureAlwaysOpen(feature)) return children;
  const label = AFFILIATE_FEATURES.find((item) => item.key === feature)?.label ?? feature;
  if (affiliateSlug && publicStore.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }
  if ((publicFeatures && publicFeatures[feature] === false) || (publish.features && publish.features[feature] === false)) {
    return (
      <p className="mx-auto max-w-lg px-6 py-16 text-sm text-muted-foreground" data-testid="affiliate-feature-blocked">
        {label} is not published for affiliates.
      </p>
    );
  }
  if (publish.status === "loading") {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }
  if (publish.status === "error") {
    return (
      <p className="mx-auto max-w-lg px-6 py-16 text-sm text-destructive" role="alert" data-testid="affiliate-feature-error">
        Could not check whether {label} is published for affiliates: {publish.errorMessage ?? "the publish list failed"}.
      </p>
    );
  }
  if (publish.status === "ready" && !publish.anyPublished(feature)) {
    return (
      <p className="mx-auto max-w-lg px-6 py-16 text-sm text-muted-foreground" data-testid="affiliate-feature-blocked">
        {label} is not published for affiliates.
      </p>
    );
  }
  return children;
}
