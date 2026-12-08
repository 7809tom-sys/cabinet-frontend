import { lazy, Suspense } from "react";
import { Redirect } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { affiliateViewAsSignInHref } from "@/lib/affiliateDashboardSelection";
import { tabMayBeSignedIn } from "@/lib/affiliateSignup";
import { affiliateSignupHref } from "@/lib/portalSignIn";
import { readReferralCode } from "@/hooks/useReferral";
import { Spinner } from "@/components/ui/spinner";
import AffiliateLanding from "@/pages/AffiliateLanding";

const AffiliateDashboard = lazy(() => import("@/pages/AffiliateDashboard"));

function DashboardLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Spinner className="h-8 w-8" />
    </div>
  );
}

/**
 * `/affiliate` used to lazy-load the whole dashboard module (the marketing
 * page lived in that file, which statically imports the CRM, catalog, and
 * dozens of other chunks) and then waited on auth.me before painting. Guests
 * therefore saw only a spinner until that graph downloaded.
 *
 * The marketing page is rendered on the first commit. The dashboard bundle
 * loads only after this tab already has a session, or auth.me confirms one.
 */
export default function AffiliateEntry() {
  const { isAuthenticated, loading } = useAuth();
  const search = typeof window === "undefined" ? "" : window.location.search;
  const viewAsSignIn = affiliateViewAsSignInHref(search);
  const likelySignedIn = typeof window === "undefined"
    ? false
    : tabMayBeSignedIn(window.localStorage) || tabMayBeSignedIn(window.sessionStorage);

  if (!viewAsSignIn && !likelySignedIn && !isAuthenticated) {
    return <AffiliateLanding />;
  }

  if (viewAsSignIn && !loading && !isAuthenticated) {
    return <Redirect to={viewAsSignIn} replace />;
  }

  if (!loading && !isAuthenticated) {
    return <AffiliateLanding />;
  }

  if (loading || !isAuthenticated) {
    return <DashboardLoader />;
  }

  return (
    <Suspense fallback={<DashboardLoader />}>
      <AffiliateDashboard />
    </Suspense>
  );
}

/** `/affiliate-signup` sends people to Create Account, keeping a referral code. */
export function AffiliateSignupRedirect() {
  const target = affiliateSignupHref({
    pathname: "/affiliate",
    search: typeof window === "undefined" ? "" : window.location.search,
    storedRef: readReferralCode(),
  });
  return <Redirect to={target} replace />;
}
