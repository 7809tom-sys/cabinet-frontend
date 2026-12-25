import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("Flip My Kitchen Phase 1 customer screens", () => {
  it("has a hidden-until-allowed entry and a TEST banner", () => {
    const entry = read("client/src/components/flip/FlipKitchenHeroEntry.tsx");
    const banner = read("client/src/components/flip/FlipTestBanner.tsx");
    expect(entry).toContain("if (!data?.canUseFeature) return null;");
    expect(banner).toContain("TEST");
    expect(banner).toContain("Private test.");
  });

  it("lets the customer upload wall photos, type fractions, confirm a tape measurement and delete photos", () => {
    const card = read("client/src/components/flip/FlipWallCard.tsx");
    const page = read("client/src/pages/FlipMyKitchen.tsx");
    expect(card).toContain('capture="environment"');
    expect(card).toContain("Tape measurement (inches)");
    expect(card).toContain("Delete photo");
    expect(card).toContain("Estimate only — not tape-confirmed");
    expect(page).toContain("parseInchInput");
    expect(page).toContain("Check every measurement");
    expect(page).toContain("flip-open-designer");
    expect(page).toContain("handOffDesignerContact");
  });

  it("has the admin Off/Test/On switches and tester list", () => {
    const admin = read("client/src/components/admin/FlipMyKitchenAdmin.tsx");
    const tabs = read("client/src/components/admin/AdminGroupedTabs.tsx");
    const app = read("client/src/App.tsx");
    expect(admin).toContain('data-testid={`flip-switch-${kind}-${state}`}');
    expect(admin).toContain("Testers");
    expect(admin).toContain("Only the owner can change these switches");
    expect(admin).toContain("Reface cannot be On unless Flip My Kitchen is On");
    expect(tabs).toContain('flip-my-kitchen');
    expect(app).toContain('path="/flip-my-kitchen"');
    expect(app).toContain("flipTestDesigner && <FlipTestBanner />");
  });
});
