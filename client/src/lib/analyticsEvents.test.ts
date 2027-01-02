// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ID = "G-PSW1MY7HB4";

describe("Analytics business events", () => {
  let gtag: ReturnType<typeof vi.fn>;
  const load = async () => import("./analyticsEvents");
  const sent = (name: string) => gtag.mock.calls.filter((call) => call[0] === "event" && call[1] === name);

  beforeEach(() => {
    vi.resetModules();
    window.sessionStorage.clear();
    window.localStorage.clear();
    gtag = vi.fn();
    (window as unknown as { gtag: unknown }).gtag = gtag;
  });
  afterEach(() => {
    document.querySelectorAll("script[data-cabinet-dealz-ga4]").forEach((element) => element.remove());
  });

  it("holds events until the tag is configured, even across a page load, then sends each once", async () => {
    (await load()).trackEvent("sign_up", { method: "google" });
    expect(gtag).not.toHaveBeenCalled();
    vi.resetModules();
    const next = await load();
    next.activateAnalyticsEvents(ID, "www.oldguyscabinetry.com");
    next.activateAnalyticsEvents(ID, "www.oldguyscabinetry.com");
    expect(sent("sign_up")).toHaveLength(1);
  });

  it("sends a page address without its query string", async () => {
    window.history.replaceState(null, "", "/checkout/success?session_id=cs_live_secret");
    const events = await load();
    events.activateAnalyticsEvents(ID, "www.oldguyscabinetry.com");
    events.trackEvent("generate_lead", { lead_type: "countertop_quote" });
    expect(sent("generate_lead")[0][2].page_location).toBe(`${window.location.origin}/checkout/success`);
    expect(JSON.stringify(gtag.mock.calls)).not.toContain("cs_live_secret");
  });

  it("counts a purchase once when the success page is refreshed", async () => {
    const purchase = { transaction_id: "R-1", value: 4400, currency: "USD", payment_type: "stripe" } as const;
    for (let visit = 0; visit < 2; visit += 1) {
      vi.resetModules();
      const events = await load();
      events.activateAnalyticsEvents(ID, "www.oldguyscabinetry.com");
      events.trackEventOnce("R-1", "purchase", purchase);
    }
    expect(sent("purchase")).toHaveLength(1);
  });

  it("sends nothing from a Vercel preview", async () => {
    const events = await load();
    events.activateAnalyticsEvents(ID, "cabinet-frontend-git-test.vercel.app");
    events.trackEvent("design_saved", {});
    expect(gtag).not.toHaveBeenCalled();
  });

  it("recognizes test payments and brand-new Google accounts", async () => {
    const { isNewGoogleAccount, isStripeTestSession } = await load();
    expect(isStripeTestSession("cs_test_abc")).toBe(true);
    expect(isStripeTestSession("cs_live_abc")).toBe(false);
    const created_at = "2027-01-02T08:00:00Z";
    const google = { provider: "google" };
    expect(isNewGoogleAccount({ created_at, last_sign_in_at: "2027-01-02T08:00:01Z", app_metadata: google })).toBe(true);
    expect(isNewGoogleAccount({ created_at, last_sign_in_at: "2027-01-05T08:00:00Z", app_metadata: google })).toBe(false);
    expect(isNewGoogleAccount({ created_at, last_sign_in_at: created_at, app_metadata: { provider: "email" } })).toBe(false);
  });
});
