import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { pelicanAdminMarkupLine } from "./pelicanAdminMarkup";

const EXAMPLE = {
  pelicanCode: "PL-VS1513",
  description: "PL-VS1513 18 Gauge Stainless Steel Single Bowl Undermount Kitchen Sink 15'' x 12 3/4''",
  markupBps: 11500,
  yourCost: "48.60",
  listPrice: null,
  sellPrice: 104.49,
};

describe("admin Pelican markup line", () => {
  it("matches the product-line markup for PL-VS1513", () => {
    expect(pelicanAdminMarkupLine(EXAMPLE)).toBe("Markup: 115% (cost $48.60, sell $104.49)");
    expect(EXAMPLE.description).not.toContain("Markup:");
  });

  it("uses the row's effective markup for the sinks Tom named, without writing it into the description", () => {
    const products = [
      { pelicanCode: "PL-FC099", description: "Fireclay farm sink", markupBps: 11500, yourCost: "210.00", listPrice: null, sellPrice: 451.5 },
      { pelicanCode: "PL-FC101", description: "Fireclay farm sink", markupBps: 11500, yourCost: "220.00", listPrice: null, sellPrice: 473 },
      { pelicanCode: "PL-FC105", description: "Fireclay farm sink", markupBps: 11500, yourCost: "230.00", listPrice: null, sellPrice: 494.5 },
      { pelicanCode: 'PL-VS3018 8" Deep', description: "8 inch deep bowl", markupBps: 11500, yourCost: "70.00", listPrice: null, sellPrice: 150.5 },
      { pelicanCode: "Special Order PL-VT2522 M", description: "Special order top-mount sink", markupBps: 11500, yourCost: "90.00", listPrice: null, sellPrice: 193.5 },
    ];
    for (const product of products) {
      const line = pelicanAdminMarkupLine(product);
      expect(line).toBe(`Markup: 115% (cost $${Number(product.yourCost).toFixed(2)}, sell $${product.sellPrice.toFixed(2)})`);
      expect(product.description.includes(line!)).toBe(false);
      expect(product.description).not.toContain("Markup:");
    }
  });

  it("prefers landed cost over supplier list, the same basis as the catalog row", () => {
    expect(pelicanAdminMarkupLine({
      markupBps: 3800,
      yourCost: "10.00",
      listPrice: "99.00",
      sellPrice: 13.8,
    })).toBe("Markup: 38% (cost $10.00, sell $13.80)");
  });

  it("stays blank when the row has no effective markup", () => {
    expect(pelicanAdminMarkupLine({ yourCost: "48.60", sellPrice: 104.49 })).toBeNull();
  });
});

describe("markup stays off the public product", () => {
  const productPage = readFileSync(resolve(process.cwd(), "client/src/pages/SurfacesProduct.tsx"), "utf8");
  const portal = readFileSync(resolve(process.cwd(), "client/src/pages/VendorPortal.tsx"), "utf8");
  const catalog = portal.slice(portal.indexOf("function PelicanVendorCatalogPage"), portal.indexOf("function PelicanVendorOverviewPage"));

  it("does not render the admin markup line on the storefront product page", () => {
    expect(productPage).not.toContain("PelicanAdminMarkupNote");
    expect(productPage).not.toContain("pelican-admin-markup");
    expect(productPage).not.toContain("Markup:");
    expect(productPage).toContain("catalogDescription");
  });

  it("saves the description text alone and renders markup only for an admin", () => {
    expect(catalog).toContain("description: draft.description.trim()");
    expect(catalog).not.toContain("Markup:");
    expect(catalog).toContain("PelicanAdminMarkupNote");
    expect(catalog).toContain('user?.role === "admin"');
    expect(catalog).not.toContain("description: `${");
    expect(catalog).not.toContain("description: draft.description.trim() +");
  });
});
