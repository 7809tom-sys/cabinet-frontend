import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { computeFeeStack, formatCents, priceLadder, DEFAULT_PRICING_SETTINGS } from "@shared/pricing";

const source = (relative: string) => readFileSync(resolve(process.cwd(), relative), "utf8");

describe("FeeSystemAdmin affiliate invoice preview", () => {
  it("passes baseCostCents and renders the full affiliate invoice chain", () => {
    const admin = source("client/src/components/admin/FeeSystemAdmin.tsx");
    expect(admin).toContain("baseCostCents: SAMPLE_INVOICE_BASE_CENTS");
    expect(admin).toContain("Base cabinetry cost");
    expect(admin).toContain('{tx("Affiliate markup (")}{pct(preview.settings.affiliateMarkupBps)})');
    expect(admin).toContain("Affiliate cabinet cost");
    expect(admin).toContain('{tx("Damage fee (")}{pct(preview.settings.damageFeeBps)})');
    expect(admin).toContain('{tx("Tech fee (")}{pct(preview.settings.techFeeBps)})');
    expect(admin).toContain('tx(" (capped)")');
    expect(admin).toContain('{tx("Card fee (")}{pct(preview.settings.cardFeeBps)})');
    expect(admin).toContain("Affiliate cost total (card)");
    expect(admin).toContain("Affiliate cost total (ACH)");
  });

  it("previews the $5,000 base → $250 markup → $5,612.50 card / $5,402.50 ACH chain", () => {
    const baseCostCents = 500_000;
    const affiliateCostCents = priceLadder(baseCostCents, DEFAULT_PRICING_SETTINGS).affiliateCents;
    const card = computeFeeStack({
      cabinetSubtotalCents: 0,
      baseCostCents,
      affiliateCostCents,
      paymentMethod: "card",
      isAffiliateOrder: true,
    });
    const ach = computeFeeStack({
      cabinetSubtotalCents: 0,
      baseCostCents,
      affiliateCostCents,
      paymentMethod: "ach",
      achApproved: true,
      isAffiliateOrder: true,
    });

    expect(formatCents(card.baseCostCents)).toBe("$5,000.00");
    expect(formatCents(card.affiliateMarkupCents)).toBe("$250.00");
    expect(formatCents(card.affiliateCostCents)).toBe("$5,250.00");
    expect(formatCents(card.damageFeeCents)).toBe("$52.50");
    expect(formatCents(card.techFeeCents)).toBe("$100.00");
    expect(formatCents(card.cardFeeCents)).toBe("$210.00");
    expect(formatCents(card.affiliateTotalCostCents)).toBe("$5,612.50");
    expect(formatCents(ach.cardFeeCents)).toBe("$0.00");
    expect(formatCents(ach.affiliateTotalCostCents)).toBe("$5,402.50");
  });
});
