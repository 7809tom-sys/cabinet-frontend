import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shouldShowBuildBadge } from "./buildBadgeVisibility";

const mainSource = readFileSync(new URL("../main.tsx", import.meta.url), "utf8");

describe("build badge visibility", () => {
  it("hides the stamp on the distributor preview and keeps it on internal pages", () => {
    expect(shouldShowBuildBadge("/distributor-preview")).toBe(false);
    expect(shouldShowBuildBadge("/distributor-preview/")).toBe(false);
    expect(shouldShowBuildBadge("/distributor-preview/shop")).toBe(false);
    expect(shouldShowBuildBadge("/distributor-preview/design")).toBe(false);
    expect(shouldShowBuildBadge("/distributor-preview/features?pricing=on")).toBe(false);
    expect(shouldShowBuildBadge("/")).toBe(true);
    expect(shouldShowBuildBadge("/admin")).toBe(true);
    expect(shouldShowBuildBadge("/design")).toBe(true);
  });

  it("syncs the live badge from the current path on navigation", () => {
    expect(mainSource).toContain("shouldShowBuildBadge(window.location.pathname)");
    expect(mainSource).toContain("subscribeToHistoryNavigation(syncBuildBadge)");
    expect(mainSource).toContain('badge.id = "cd-build-badge"');
  });
});
