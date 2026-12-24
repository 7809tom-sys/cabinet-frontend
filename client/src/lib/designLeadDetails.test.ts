import { describe, expect, it } from "vitest";
import {
  EMPTY_LEAD_VALUE,
  designLeadCampaign,
  designLeadDevice,
  designLeadLandingPage,
  designLeadLocation,
  designLeadMatchesSearch,
  designLeadReferrer,
  formatLeadActivity,
  leadDash,
} from "./designLeadDetails";

describe("designLeadDetails", () => {
  it("joins approximate location, device, and campaign tags", () => {
    const lead = {
      city: "Sarasota",
      region: "FL",
      country: "US",
      deviceType: "mobile",
      browser: "Safari",
      referrer: "https://google.com",
      landingPage: "/design?utm_source=google",
      utmSource: "google",
      utmMedium: "cpc",
      utmCampaign: "spring",
    };
    expect(designLeadLocation(lead)).toBe("Sarasota, FL, US");
    expect(designLeadDevice(lead)).toBe("mobile · Safari");
    expect(designLeadReferrer(lead)).toBe("https://google.com");
    expect(designLeadLandingPage(lead)).toBe("/design?utm_source=google");
    expect(designLeadCampaign(lead)).toBe("google / cpc / spring");
  });

  it("reads snake_case campaign tags and location aliases", () => {
    const lead = {
      locationCity: "Tampa",
      state: "FL",
      locationCountry: "US",
      device: "desktop",
      browserName: "Chrome",
      referringSite: "https://example.com",
      landingUrl: "/kitchen",
      utm_source: "newsletter",
      utm_medium: "email",
      utm_campaign: "june",
    };
    expect(designLeadLocation(lead)).toBe("Tampa, FL, US");
    expect(designLeadDevice(lead)).toBe("desktop · Chrome");
    expect(designLeadReferrer(lead)).toBe("https://example.com");
    expect(designLeadLandingPage(lead)).toBe("/kitchen");
    expect(designLeadCampaign(lead)).toBe("newsletter / email / june");
  });

  it("treats missing, null, and blank fields as empty", () => {
    expect(designLeadLocation({})).toBe("");
    expect(designLeadDevice({ deviceType: null, browser: "  " })).toBe("");
    expect(designLeadReferrer({ referrer: null })).toBe("");
    expect(designLeadLandingPage(undefined)).toBe("");
    expect(designLeadCampaign({ utmSource: null, utmMedium: undefined })).toBe("");
    expect(leadDash(null)).toBe(EMPTY_LEAD_VALUE);
    expect(leadDash("")).toBe(EMPTY_LEAD_VALUE);
    expect(formatLeadActivity(null)).toBe(EMPTY_LEAD_VALUE);
    expect(formatLeadActivity("not-a-date")).toBe(EMPTY_LEAD_VALUE);
  });

  it("matches search against contact fields and the new details", () => {
    const lead = {
      name: "Jordan Tester",
      email: "jordan@example.com",
      phone: "941-555-0100",
      city: "Sarasota",
      referrer: "houzz.com",
      utmCampaign: "spring",
    };
    expect(designLeadMatchesSearch(lead, "jordan")).toBe(true);
    expect(designLeadMatchesSearch(lead, "sarasota")).toBe(true);
    expect(designLeadMatchesSearch(lead, "houzz")).toBe(true);
    expect(designLeadMatchesSearch(lead, "spring")).toBe(true);
    expect(designLeadMatchesSearch(lead, "miami")).toBe(false);
    expect(designLeadMatchesSearch({ email: "legacy@example.com" }, "legacy")).toBe(true);
  });
});
