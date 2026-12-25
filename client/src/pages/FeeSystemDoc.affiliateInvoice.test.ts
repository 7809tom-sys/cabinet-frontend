import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (relative: string) => readFileSync(resolve(process.cwd(), relative), "utf8");

describe("FeeSystemDoc affiliate invoice example", () => {
  it("shows base cost, affiliate markup, then the fee stack in order", () => {
    const doc = source("client/src/pages/FeeSystemDoc.tsx");
    expect(doc).toContain("baseCostCents: exampleBaseCents");
    const base = doc.indexOf("Base cabinetry cost");
    const markup = doc.indexOf("Affiliate markup ({pct(s.affiliateMarkupBps)})");
    const affiliateCost = doc.indexOf("Affiliate cabinet cost");
    const damage = doc.indexOf("Damage fee ({pct(s.damageFeeBps)})");
    const tech = doc.indexOf("Tech fee ({pct(s.techFeeBps)}");
    const card = doc.indexOf("Card fee ({pct(s.cardFeeBps)})");
    const total = doc.indexOf("Affiliate cost total");
    expect(base).toBeGreaterThan(-1);
    expect(markup).toBeGreaterThan(base);
    expect(affiliateCost).toBeGreaterThan(markup);
    expect(damage).toBeGreaterThan(affiliateCost);
    expect(tech).toBeGreaterThan(damage);
    expect(card).toBeGreaterThan(tech);
    expect(total).toBeGreaterThan(card);
  });
});
