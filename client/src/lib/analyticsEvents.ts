import { configureGoogleAnalytics } from "@/lib/googleAnalytics";

/**
 * Business events sent to GA4. Call these only after the server has confirmed
 * the action, never on a button click. Never pass names, emails, phone numbers,
 * addresses, or account ids: Google does not allow personal data in Analytics.
 */
export type AnalyticsEventParams = {
  sign_up: { method: "email" | "google" };
  affiliate_signup: { method: "email" };
  design_saved: { room_type?: string };
  generate_lead: { lead_type: "countertop_quote" | "design_quote" | "multi_unit_quote" };
  purchase: {
    transaction_id: string;
    value: number;
    currency: "USD";
    shipping?: number;
    tax?: number;
    payment_type: "stripe" | "card";
  };
};

export type AnalyticsEventName = keyof AnalyticsEventParams;

type QueuedEvent = { name: AnalyticsEventName; params: Record<string, unknown> };

const QUEUE_KEY = "ogc-ga4-event-queue";
const ONCE_PREFIX = "ogc-ga4-once:";
const QUEUE_LIMIT = 20;

const INTERNAL_BROWSER_KEY = "ogc-ga4-internal-browser";

let activeMeasurementId: string | null = null;
let excluded = false;

/** True once a staff account has signed in on this browser, even after they sign out. */
export function isInternalBrowser(): boolean {
  try {
    return window.localStorage.getItem(INTERNAL_BROWSER_KEY) === "1";
  } catch {
    return false;
  }
}

/** Keep staff visits out of the numbers. Stops this page and every later visit on this browser. */
export function excludeInternalBrowser(): void {
  excluded = true;
  activeMeasurementId = null;
  writeQueue([]);
  try {
    window.localStorage.setItem(INTERNAL_BROWSER_KEY, "1");
  } catch {
    // Without storage, the signed-in role still excludes each visit.
  }
}

function readQueue(): QueuedEvent[] {
  try {
    const parsed: unknown = JSON.parse(window.sessionStorage.getItem(QUEUE_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed as QueuedEvent[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedEvent[]): void {
  try {
    if (queue.length === 0) window.sessionStorage.removeItem(QUEUE_KEY);
    else window.sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-QUEUE_LIMIT)));
  } catch {
    // Storage can be blocked. Analytics must never break the page.
  }
}

/**
 * Called by GoogleAnalyticsTracker once the site's measurement ID is known.
 * Sends anything that happened before then, including on the previous page
 * (returning from Google sign-in navigates away before settings have loaded).
 */
export function activateAnalyticsEvents(measurementId: string, hostname: string): void {
  const configured = configureGoogleAnalytics(measurementId, hostname);
  activeMeasurementId = configured ? measurementId : null;
  const queued = readQueue();
  writeQueue([]);
  if (!configured) return;
  for (const event of queued) window.gtag?.("event", event.name, event.params);
}

export function trackEvent<Name extends AnalyticsEventName>(name: Name, params: AnalyticsEventParams[Name]): void {
  if (typeof window === "undefined" || excluded || isInternalBrowser()) return;
  try {
    const payload = {
      ...params,
      // Without this GA4 attaches the full URL, whose query can hold a checkout
      // session id or a return path.
      page_location: `${window.location.origin}${window.location.pathname}`,
      site_hostname: window.location.hostname.toLowerCase(),
    };
    if (activeMeasurementId && window.gtag) window.gtag("event", name, payload);
    else writeQueue([...readQueue(), { name, params: payload }]);
  } catch {
    // Analytics must never break the page.
  }
}

/** Send an event once per browser for `key`, so a page refresh cannot count twice. The key is not sent. */
export function trackEventOnce<Name extends AnalyticsEventName>(
  key: string,
  name: Name,
  params: AnalyticsEventParams[Name],
): void {
  if (typeof window === "undefined") return;
  const storageKey = `${ONCE_PREFIX}${name}:${key}`;
  try {
    if (window.localStorage.getItem(storageKey)) return;
    window.localStorage.setItem(storageKey, "1");
  } catch {
    // Fall through: GA4 also de-duplicates purchases by transaction_id.
  }
  trackEvent(name, params);
}

/** Stripe test-mode Checkout Sessions start with cs_test_ and are not real sales. */
export function isStripeTestSession(sessionId: string): boolean {
  return sessionId.startsWith("cs_test_");
}

type AuthUserLike = {
  created_at?: string;
  last_sign_in_at?: string;
  app_metadata?: { provider?: string };
};

/** Google uses one button for sign-in and sign-up, so a first sign-in is the only sign of a new account. */
export function isNewGoogleAccount(user: AuthUserLike | null | undefined): boolean {
  if (user?.app_metadata?.provider !== "google" || !user.created_at || !user.last_sign_in_at) return false;
  const gap = Date.parse(user.last_sign_in_at) - Date.parse(user.created_at);
  return Number.isFinite(gap) && Math.abs(gap) < 60_000;
}
