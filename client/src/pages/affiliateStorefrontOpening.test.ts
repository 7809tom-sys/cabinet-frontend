import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("affiliate storefront opening notice", () => {
  it("tells an unpaid affiliate that the storefront opens after membership payment", () => {
    const dashboard = readFileSync(resolve(process.cwd(), "client/src/pages/AffiliateDashboard.tsx"), "utf8");
    expect(dashboard).toContain("Your storefront is not public yet.");
    expect(dashboard).toContain("It opens automatically after your affiliate membership is paid.");
    expect(dashboard).toContain('href="/affiliate/membership"');
    expect(dashboard).toContain('affiliate.membershipStatus !== "active"');
  });

  it("points owners to social profiles and Google reviews from the overview", () => {
    const dashboard = readFileSync(resolve(process.cwd(), "client/src/pages/AffiliateDashboard.tsx"), "utf8");
    expect(dashboard).toContain("Get the most from your storefront");
    expect(dashboard).toContain("Add social media links");
    expect(dashboard).toContain('openSection("marketing", "social")');
    expect(dashboard).toContain("Connect Google reviews");
    expect(dashboard).toContain('openSection("plugins")');
  });
});
