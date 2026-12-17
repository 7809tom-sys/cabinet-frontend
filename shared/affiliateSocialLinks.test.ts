import { describe, expect, it } from "vitest";
import {
  AFFILIATE_SOCIAL_PLATFORMS,
  GOOGLE_DASHBOARD_LINK_MESSAGE,
  SOCIAL_EMBED_CODE_MESSAGE,
  SOCIAL_LINK_HELP,
  SOCIAL_LINK_PLACEHOLDERS,
  legacySocialColumns,
  publicSocialLinks,
  reviewSocialLinkDrafts,
  sanitizeSocialLinkDrafts,
  validateSocialProfileUrl,
  type AffiliateSocialPlatform,
} from "./affiliateSocialLinks";

const BANNED_AFFILIATE_COPY = /pelican|uscd|us cabinet depot|hardware resources|line dl/i;

function expectHttps(platform: AffiliateSocialPlatform, raw: string) {
  const result = validateSocialProfileUrl(platform, raw);
  expect(result, `${platform} ${raw}`).toMatchObject({ ok: true });
  if (!result.ok) return;
  expect(result.url.startsWith("https://"), result.url).toBe(true);
  expect(result.url.toLowerCase().startsWith("http://")).toBe(false);
  expect(result.url).not.toMatch(/javascript:|data:/i);
}

describe("affiliate social links", () => {
  it("accepts a normal https profile on every platform", () => {
    const samples: Record<AffiliateSocialPlatform, string> = {
      facebook: "https://www.facebook.com/example",
      instagram: "https://instagram.com/example",
      tiktok: "https://www.tiktok.com/@example",
      youtube: "https://www.youtube.com/@example",
      pinterest: "https://www.pinterest.com/example/",
      x: "https://x.com/example",
      linkedin: "https://www.linkedin.com/in/example",
      houzz: "https://www.houzz.com/pro/example",
      google_business: "https://g.page/example-store",
      yelp: "https://www.yelp.com/biz/example",
      nextdoor: "https://nextdoor.com/pages/example",
      custom: "https://example.com/store",
    };
    for (const platform of AFFILIATE_SOCIAL_PLATFORMS) expectHttps(platform, samples[platform]);
    expect(validateSocialProfileUrl("facebook", "https://instagram.com/example").ok).toBe(false);
    expect(validateSocialProfileUrl("x", "https://twitter.com/example").ok).toBe(true);
    expect(validateSocialProfileUrl("youtube", "https://www.youtube.com/channel/UC123").ok).toBe(true);
    expect(validateSocialProfileUrl("linkedin", "https://www.linkedin.com/company/example").ok).toBe(true);
    expect(validateSocialProfileUrl("custom", "https://example.com/store").ok).toBe(true);
  });

  it("accepts mobile share links and Google share links", () => {
    expectHttps("facebook", "https://fb.me/example");
    expectHttps("facebook", "fb.me/example");
    expectHttps("facebook", "https://m.facebook.com/example");
    expectHttps("linkedin", "https://lnkd.in/example");
    expectHttps("linkedin", "lnkd.in/example");
    expectHttps("yelp", "https://yelp.to/abc");
    expectHttps("yelp", "yelp.to/abc");
    expectHttps("pinterest", "https://pin.it/abc123");
    expectHttps("youtube", "https://youtu.be/dQw4w9wg");
    expectHttps("tiktok", "https://vm.tiktok.com/ZExample/");
    expectHttps("google_business", "https://share.google/abc123");
    expectHttps("google_business", "share.google/abc123");
    expectHttps("google_business", "https://g.co/kgs/AbCdEf");
    expectHttps("google_business", "g.co/kgs/AbCdEf");
    expectHttps("google_business", "https://maps.app.goo.gl/abc");
    expectHttps("google_business", "https://goo.gl/maps/abc");
    expectHttps("google_business", "https://www.google.com/maps/place/Example");
    expectHttps("google_business", "https://maps.google.com/?cid=123");
    expect(validateSocialProfileUrl("google_business", "https://g.co/other").ok).toBe(false);
    expect(validateSocialProfileUrl("google_business", "https://www.google.com/search?q=store").ok).toBe(false);
  });

  it("adds https when it is missing and upgrades http", () => {
    expect(validateSocialProfileUrl("instagram", "instagram.com/example")).toMatchObject({
      ok: true,
      url: "https://instagram.com/example",
    });
    expect(validateSocialProfileUrl("facebook", "http://facebook.com/example")).toMatchObject({
      ok: true,
      url: "https://facebook.com/example",
    });
    expect(validateSocialProfileUrl("facebook", "HTTP://facebook.com/example")).toMatchObject({
      ok: true,
      url: "https://facebook.com/example",
    });
    expect(validateSocialProfileUrl("custom", "example.com/store")).toMatchObject({
      ok: true,
      url: "https://example.com/store",
    });
    expect(validateSocialProfileUrl("custom", "http://example.com/store").ok).toBe(true);
    expect(validateSocialProfileUrl("yelp", "www.yelp.com/biz/example").ok).toBe(true);
  });

  it("turns an @username or a plain name into the public profile", () => {
    expect(validateSocialProfileUrl("instagram", "@Your.Name")).toMatchObject({
      ok: true,
      url: "https://www.instagram.com/Your.Name",
    });
    expect(validateSocialProfileUrl("instagram", "yourname")).toMatchObject({
      ok: true,
      url: "https://www.instagram.com/yourname",
    });
    expect(validateSocialProfileUrl("tiktok", "@shop")).toMatchObject({
      ok: true,
      url: "https://www.tiktok.com/@shop",
    });
    expect(validateSocialProfileUrl("tiktok", "shop")).toMatchObject({
      ok: true,
      url: "https://www.tiktok.com/@shop",
    });
    expect(validateSocialProfileUrl("x", "@shop")).toMatchObject({ ok: true, url: "https://x.com/shop" });
    expect(validateSocialProfileUrl("youtube", "MyChannel")).toMatchObject({
      ok: true,
      url: "https://www.youtube.com/@MyChannel",
    });
    expect(validateSocialProfileUrl("pinterest", "@shop")).toMatchObject({
      ok: true,
      url: "https://www.pinterest.com/shop",
    });
    expect(validateSocialProfileUrl("facebook", "@MyPage")).toMatchObject({
      ok: true,
      url: "https://www.facebook.com/MyPage",
    });
    expect(validateSocialProfileUrl("linkedin", "@jane-doe")).toMatchObject({
      ok: true,
      url: "https://www.linkedin.com/in/jane-doe",
    });
    for (const platform of ["houzz", "yelp", "nextdoor", "google_business", "custom"] as const) {
      const result = validateSocialProfileUrl(platform, "@shop");
      expect(result.ok, platform).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/Share/);
    }
  });

  it("rejects the private Google Business dashboard", () => {
    for (const raw of [
      "https://business.google.com/locations",
      "http://business.google.com/locations",
      "business.google.com",
      "https://www.business.google.com/create",
    ]) {
      const result = validateSocialProfileUrl("google_business", raw);
      expect(result.ok, raw).toBe(false);
      if (!result.ok) {
        expect(result.message).toBe(GOOGLE_DASHBOARD_LINK_MESSAGE);
        expect(result.message).toMatch(/Google Maps/);
        expect(result.message).toMatch(/Share/);
        expect(result.message).toMatch(/Copy link/);
      }
    }
  });

  it("tells people to put widget code in Plugins & Add-ons", () => {
    for (const raw of [
      '<script src="https://widgets.example/app.js"></script>',
      "<SCRIPT>alert(1)</SCRIPT>",
      '<iframe src="https://example.com/widget"></iframe>',
      "  < iframe src='https://example.com'></iframe>",
    ]) {
      const result = validateSocialProfileUrl("instagram", raw);
      expect(result).toEqual({ ok: false, message: SOCIAL_EMBED_CODE_MESSAGE });
    }
    expect(SOCIAL_EMBED_CODE_MESSAGE).toMatch(/Plugins & Add-ons/);
    expect(SOCIAL_EMBED_CODE_MESSAGE).toMatch(/Custom widget code/);
  });

  it("keeps security checks for passwords, tokens, and unsafe schemes", () => {
    expect(validateSocialProfileUrl("facebook", "https://user:secret@facebook.com/example").ok).toBe(false);
    expect(validateSocialProfileUrl("x", "https://x.com/example?password=nope").ok).toBe(false);
    expect(validateSocialProfileUrl("x", "https://x.com/example?token=abc").ok).toBe(false);
    expect(validateSocialProfileUrl("x", "https://x.com/example?access_token=abc").ok).toBe(false);
    expect(validateSocialProfileUrl("custom", "javascript:alert(1)").ok).toBe(false);
    expect(validateSocialProfileUrl("custom", "data:text/html,hi").ok).toBe(false);
    expect(validateSocialProfileUrl("instagram", "JAVASCRIPT:alert(1)").ok).toBe(false);
    expect(validateSocialProfileUrl("facebook", `${"https://facebook.com/"}${"a".repeat(500)}`).ok).toBe(false);
    expect(validateSocialProfileUrl("custom", "http://localhost/secret").ok).toBe(false);
    expect(validateSocialProfileUrl("facebook", "https://facebook.com/example?fbclid=abc").ok).toBe(true);
    const rejected = validateSocialProfileUrl("facebook", "https://user:secret@facebook.com/example");
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.message).toBe("We only need your public profile link.");
  });

  it("publishes only enabled https links and drops blanks", () => {
    expect(publicSocialLinks([
      { id: "a", platform: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@example", handle: "example", enabled: true, sortOrder: 1 },
      { id: "b", platform: "yelp", label: "Yelp", url: "https://www.yelp.com/biz/example", handle: null, enabled: false, sortOrder: 0 },
      { id: "c", platform: "instagram", label: "Instagram", url: "", handle: null, enabled: true, sortOrder: 2 },
      { id: "d", platform: "facebook", label: "Facebook", url: "   ", handle: null, enabled: true, sortOrder: 3 },
    ], { facebookUrl: "https://facebook.com/should-not-win" })).toEqual([
      { platform: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@example" },
    ]);

    expect(publicSocialLinks(null, {
      facebookUrl: "https://facebook.com/legacy",
      instagramUrl: "javascript:alert(1)",
    })).toEqual([
      { platform: "facebook", label: "Facebook", url: "https://facebook.com/legacy" },
    ]);

    expect(publicSocialLinks([
      { id: "g", platform: "google_business", label: "Google", url: "https://business.google.com/locations", handle: null, enabled: true, sortOrder: 0 },
    ])).toEqual([]);
  });

  it("stores urls and handles only", () => {
    const saved = sanitizeSocialLinkDrafts([
      { platform: "facebook", url: "https://facebook.com/example", handle: "@Example", enabled: true },
      { platform: "instagram", url: "", handle: "" },
    ]);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.links).toHaveLength(1);
    expect(saved.links[0]).not.toHaveProperty("password");
    expect(saved.links[0].handle).toBe("Example");
    expect(legacySocialColumns(saved.links).facebookUrl).toBe("https://facebook.com/example");
    expect(JSON.stringify(saved.links)).not.toMatch(/password|token/i);
  });

  it("normalizes handles and http links when saving, and reports the bad row", () => {
    const saved = sanitizeSocialLinkDrafts([
      { platform: "instagram", url: "@shop" },
      { platform: "facebook", url: "http://facebook.com/example" },
    ]);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.links.map((link) => link.url)).toEqual([
      "https://www.instagram.com/shop",
      "https://facebook.com/example",
    ]);

    const review = reviewSocialLinkDrafts([
      { platform: "instagram", url: "@shop" },
      { platform: "facebook", url: "https://instagram.com/nope" },
      { platform: "yelp", url: "" },
      { platform: "google_business", url: "https://business.google.com/locations" },
    ]);
    expect(review.links).toHaveLength(1);
    expect(review.links[0].url).toBe("https://www.instagram.com/shop");
    expect(review.issues.map((issue) => issue.index)).toEqual([1, 3]);
    expect(review.issues[0].message).toMatch(/Facebook/);
    expect(review.issues[1].message).toMatch(/Google Maps/);
    expect(sanitizeSocialLinkDrafts([{ platform: "facebook", url: "not a link" }]).ok).toBe(false);
  });

  it("gives every platform a placeholder and three phone and computer steps", () => {
    for (const platform of AFFILIATE_SOCIAL_PLATFORMS) {
      expect(SOCIAL_LINK_PLACEHOLDERS[platform].length).toBeGreaterThan(8);
      expect(SOCIAL_LINK_HELP[platform].phone).toHaveLength(3);
      expect(SOCIAL_LINK_HELP[platform].computer).toHaveLength(3);
      const copy = [
        SOCIAL_LINK_PLACEHOLDERS[platform],
        ...SOCIAL_LINK_HELP[platform].phone,
        ...SOCIAL_LINK_HELP[platform].computer,
      ].join(" ");
      expect(copy).not.toMatch(BANNED_AFFILIATE_COPY);
    }
    expect(SOCIAL_LINK_PLACEHOLDERS.instagram).toBe("instagram.com/yourname or @yourname");
    expect(GOOGLE_DASHBOARD_LINK_MESSAGE).not.toMatch(BANNED_AFFILIATE_COPY);
    expect(SOCIAL_EMBED_CODE_MESSAGE).not.toMatch(BANNED_AFFILIATE_COPY);
  });
});
