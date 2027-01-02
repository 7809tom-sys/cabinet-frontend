// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let me: { data?: { role: string } | null; isLoading: boolean };
let settings: { googleAnalyticsMeasurementId: string } | undefined;
vi.mock("@/lib/trpc", () => ({
  trpc: { auth: { me: { useQuery: () => me } }, siteSettings: { getPublicSettings: { useQuery: () => ({ data: settings }) } } },
}));
vi.mock("@shared/googleAnalytics", async (original) => ({
  ...(await original<typeof import("@shared/googleAnalytics")>()),
  shouldTrackGoogleAnalytics: () => true,
}));

describe("campaign tags on the landing page", () => {
  let root: Root;
  const gtag = vi.fn();
  const pages = () => gtag.mock.calls.filter((c) => c[1] === "page_view").map((c) => c[2].page_location.replace(window.location.origin, ""));
  beforeEach(() => {
    vi.resetModules();
    gtag.mockClear();
    settings = undefined;
    me = { data: null, isLoading: false };
    window.localStorage.clear();
    window.sessionStorage.clear();
    (window as unknown as { gtag: unknown }).gtag = gtag;
    root = createRoot(document.createElement("div"));
  });
  afterEach(() => act(() => root.unmount()));

  it("credits the campaign once, survives an early redirect, and drops other parameters", async () => {
    window.history.replaceState(null, "", "/affiliate?utm_source=outreach&utm_campaign=florida&token=private");
    const { GoogleAnalyticsTracker } = await import("./GoogleAnalyticsTracker");
    act(() => root.render(<GoogleAnalyticsTracker />));
    act(() => window.history.replaceState(null, "", "/signin"));
    settings = { googleAnalyticsMeasurementId: "G-PSW1MY7HB4" };
    act(() => root.render(<GoogleAnalyticsTracker key="ready" />));
    act(() => window.history.pushState(null, "", "/catalog"));
    expect(pages()).toEqual(["/signin?utm_source=outreach&utm_campaign=florida", "/catalog"]);
  });

  it("waits for the sign-in check, then never counts staff, even after they sign out", async () => {
    settings = { googleAnalyticsMeasurementId: "G-PSW1MY7HB4" };
    me = { isLoading: true };
    const { GoogleAnalyticsTracker } = await import("./GoogleAnalyticsTracker");
    act(() => root.render(<GoogleAnalyticsTracker key="1" />));
    me = { data: { role: "admin" }, isLoading: false };
    act(() => root.render(<GoogleAnalyticsTracker key="2" />));
    me = { data: null, isLoading: false };
    act(() => root.render(<GoogleAnalyticsTracker key="3" />));
    const { trackEvent } = await import("@/lib/analyticsEvents");
    trackEvent("sign_up", { method: "email" });
    expect(gtag).not.toHaveBeenCalled();
  });

  it("still counts customers and affiliates who are signed in", async () => {
    settings = { googleAnalyticsMeasurementId: "G-PSW1MY7HB4" };
    me = { data: { role: "user" }, isLoading: false };
    const { GoogleAnalyticsTracker } = await import("./GoogleAnalyticsTracker");
    act(() => root.render(<GoogleAnalyticsTracker />));
    expect(pages()).toHaveLength(1);
  });
});
