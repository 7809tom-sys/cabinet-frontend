import { useEffect } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { activateAnalyticsEvents } from "@/lib/analyticsEvents";
import { campaignSearch, sendGoogleAnalyticsPageView } from "@/lib/googleAnalytics";

// Read once, as the site loads: wouter's location has no query string, and a
// redirect can drop it before the measurement ID arrives. Only the first page
// view carries it, so later pages are not counted as new campaign arrivals.
let landingCampaign = typeof window === "undefined" ? "" : campaignSearch(window.location.search);

/**
 * Shared application-root GA4 tracker. Rendering it outside route layouts makes
 * the configured tag apply equally to Old Guys Cabinetry and affiliate storefronts.
 */
export function GoogleAnalyticsTracker() {
  const [location] = useLocation();
  const { data: settings } = trpc.siteSettings.getPublicSettings.useQuery(undefined, {
    staleTime: 60_000,
    retry: false,
  });
  const measurementId = settings?.googleAnalyticsMeasurementId;

  useEffect(() => {
    if (!measurementId || typeof window === "undefined") return;
    const [pathname] = location.split("?");
    const search = landingCampaign;
    landingCampaign = "";
    sendGoogleAnalyticsPageView({
      measurementId,
      hostname: window.location.hostname,
      pathname: pathname || "/",
      search,
      origin: window.location.origin,
      title: document.title,
    });
  }, [location, measurementId]);

  // Declared after the page view so queued events follow it.
  useEffect(() => {
    if (!measurementId || typeof window === "undefined") return;
    activateAnalyticsEvents(measurementId, window.location.hostname);
  }, [measurementId]);

  return null;
}
