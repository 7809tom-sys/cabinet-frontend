import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const admin = readFileSync(
  resolve(process.cwd(), "client/src/components/admin/FlipMyKitchenAdmin.tsx"),
  "utf8",
);

describe("Flip My Kitchen admin launch button", () => {
  it("adds an Open Flip My Kitchen button in the header above the switches", () => {
    expect(admin).toContain('import { Link } from "wouter";');
    const header = admin.indexOf("Private test controls");
    const button = admin.indexOf('data-testid="flip-admin-open-btn"');
    const switches = admin.indexOf('<div className="grid gap-4 lg:grid-cols-2">');
    expect(header).toBeGreaterThan(-1);
    expect(button).toBeGreaterThan(header);
    expect(switches).toBeGreaterThan(button);
    expect(admin).toContain("Open Flip My Kitchen");
  });

  it("links to /flip-my-kitchen when the feature is in Test or On", () => {
    expect(admin).toContain('data.featureState !== "off" ? (');
    expect(admin).toContain('<Button asChild size="lg"');
    expect(admin).toContain('<Link href="/flip-my-kitchen" data-testid="flip-admin-open-btn">');
    expect(admin).toContain("<ArrowRight");
  });

  it("disables the button with a note when the feature is Off", () => {
    const disabledStart = admin.indexOf('title={tx("Flip My Kitchen must be in Test or On first.")}');
    expect(disabledStart).toBeGreaterThan(-1);
    const disabledBlock = admin.slice(disabledStart - 400, disabledStart + 200);
    expect(disabledBlock).toContain("disabled");
    expect(disabledBlock).toContain('data-testid="flip-admin-open-btn"');
    expect(admin).toContain(
      'aria-label={tx("Open Flip My Kitchen. Flip My Kitchen must be in Test or On first.")}',
    );
  });

  it("keeps the header layout mobile-friendly", () => {
    expect(admin).toContain(
      'className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"',
    );
  });
});
