import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const panel = readFileSync(resolve(process.cwd(), "client/src/components/affiliate/AffiliateSocialLinksPanel.tsx"), "utf8");

describe("social links editor copy", () => {
  it("uses one link box per platform and explains the next step on that row", () => {
    expect(panel).toContain("Profile link or @username");
    expect(panel).toContain("Google Maps share link");
    expect(panel).toContain("SOCIAL_LINK_PLACEHOLDERS");
    expect(panel).toContain("How do I find my link?");
    expect(panel).toContain("Test link");
    expect(panel).toContain("Looks good. Customers will see this icon.");
    expect(panel).toContain("Open Plugins & Add-ons");
    expect(panel).not.toContain("Public handle");
  });
});
