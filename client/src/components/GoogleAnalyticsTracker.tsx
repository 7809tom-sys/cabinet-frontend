import { useEffect } from "react";
import { useLocation } from "wouter";
import { isCompanySalesForecastRole } from "@shared/internalSales";
import { trpc } from "@/lib/trpc";
import { activateAnalyticsEvents, excludeInternalBrowser, isInternalBrowser } from "@/lib/analyticsEvents";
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
  // Staff are the admin, designer and sales rep roles. Wait for the sign-in check, so a staff visit is never counted first.
  const me = trpc.auth.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const staff = isCompanySalesForecastRole(me.data?.role);
  const internal = staff || (typeof window !== "undefined" && isInternalBrowser());
  const measurementId = me.isLoading || internal ? null : settings?.googleAnalyticsMeasurementId;

  useEffect(() => {
    if (staff) excludeInternalBrowser();
  }, [staff]);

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
