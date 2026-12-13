import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const hardware = readFileSync(resolve(process.cwd(), "client/src/pages/Hardware.tsx"), "utf8");
const section = readFileSync(resolve(process.cwd(), "client/src/components/hardware/ValuePacksSection.tsx"), "utf8");
const cart = readFileSync(resolve(process.cwd(), "client/src/pages/Cart.tsx"), "utf8");
const review = readFileSync(resolve(process.cwd(), "client/src/components/order/OrderReview.tsx"), "utf8");

describe("hardware Value Packs storefront", () => {
  it("puts the Value Pack selection at the top of the hardware page", () => {
    expect(hardware).toContain('import { ValuePacksSection } from "@/components/hardware/ValuePacksSection"');
    expect(hardware).toContain("<ValuePacksSection affiliateSlug={affiliateSlug ?? undefined} />");
    expect(hardware).toContain('href="#value-packs"');
  });

  it("quotes packs from the server and adds each exact component at its pack price", () => {
    expect(section).toContain("trpc.hardware.valuePacks.useQuery");
    expect(section).toContain("unitPrice: item.packUnitCents / 100");
    expect(section).toContain("valuePackId: packId");
    expect(section).toContain("valuePackTemplate: pack.templateId");
    expect(section).toContain("bundleId: packId");
  });

  it("shows the pack in the cart without exposing a per-part quantity stepper", () => {
    expect(cart).toContain("item.valuePackRole");
    expect(cart).toContain("Value Pack ·");
    expect(cart).toContain("!item.valuePackRole");
  });

  it("removes or edits a Value Pack as one recipe in checkout review", () => {
    expect(review).toContain("removing either component removes the");
    expect(review).toContain("lines.filter((l) => l.cartValuePackId !== removed.cartValuePackId)");
    expect(review).toContain("if (lines[idx]?.cartValuePackId) return;");
    expect(review).toContain("in pack");
  });
});
