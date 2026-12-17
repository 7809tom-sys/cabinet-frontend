import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MARKETING_HUB_TABS, marketingHubTabFromSearch } from "./affiliateMarketingHubTabs";

const hub = readFileSync(new URL("../components/affiliate/AffiliateMarketingHub.tsx", import.meta.url), "utf8");

describe("Marketing Hub tab from the page address", () => {
  it("opens Start Here when the address has no tab", () => {
    expect(marketingHubTabFromSearch("")).toBe("start");
    expect(marketingHubTabFromSearch("?section=marketing")).toBe("start");
  });

  it("keeps every current tab", () => {
    for (const tab of MARKETING_HUB_TABS) {
      expect(marketingHubTabFromSearch(`?tab=${tab}`)).toBe(tab);
      expect(marketingHubTabFromSearch(`?section=marketing&viewAs=12&tab=${tab}`)).toBe(tab);
    }
  });

  it("sends a leftover My Social Links link to Social Media", () => {
    expect(marketingHubTabFromSearch("?tab=my-social")).toBe("social");
    expect(marketingHubTabFromSearch("?section=marketing&tab=my-social")).toBe("social");
  });

  it("sends a leftover KBIS booth link back to Start Here", () => {
    expect(marketingHubTabFromSearch("?tab=booth")).toBe("start");
    expect(marketingHubTabFromSearch("?section=marketing&tab=booth")).toBe("start");
    expect(marketingHubTabFromSearch("?tab=not-a-tab")).toBe("start");
  });
});

describe("Marketing Hub tab row", () => {
  it("drops the booth tab and the separate My Social Links tab", () => {
    expect(hub).toContain("marketingHubTabFromSearch(");
    expect(hub).not.toContain("KbisBoothAssetsPanel");
    expect(hub).not.toContain('value="booth"');
    expect(hub).not.toContain("kbis-booth-tab");
    expect(hub).not.toContain("KBIS 2027 Booth");
    expect(hub).not.toContain('value="my-social"');
    expect(hub).not.toContain("> My Social Links<");
  });

  it("puts published social posts and the social links editor on Social Media", () => {
    expect(hub).toContain('data-testid="social-media-tab"');
    expect(hub).toContain("> Social Media</TabsTrigger>");
    const panel = hub.slice(hub.indexOf('data-testid="social-media-panel"'));
    expect(panel).toContain('section="social"');
    expect(panel).toContain("<AffiliateSocialLinksPanel affiliateId={affiliate.id}");
    expect(panel).toContain("AffiliateSocialSetupNote");
    expect(panel.indexOf('section="social"')).toBeLessThan(panel.indexOf("<AffiliateSocialLinksPanel"));
  });
});
