import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { surfaceRole } from "./pelican";
import {
  countAdminCatalogTabs,
  exactPelicanFixtureSubcategory,
  pelicanAdminCatalogTab,
  pelicanCategoryAuditRow,
  productMatchesAdminCatalogTab,
  scopeDesignerAudit,
} from "./pelicanCatalogTabs";

const tub = {
  pelicanCode: 'PL-02138 67"',
  name: 'PL-02138 67"',
  description: '67" Free Standing Acrylic Soaking Tub with Center Drain',
  category: "Sinks & Faucets",
  subCategory: "Sink & Faucet Accessories",
};

const kitchenFaucet = {
  pelicanCode: "PL-8237 BN",
  name: "PL-8237 BN Fountain Series Kitchen Faucet",
  category: "Sinks & Faucets",
  subCategory: "Faucets",
};

const kitchenSink = {
  pelicanCode: "PL-HA109 R0 18g",
  name: "PL-HA109 R0 18g",
  category: "Sinks & Faucets",
  subCategory: "Sinks",
};

const bathroomSink = {
  pelicanCode: "PL-3608",
  name: "StoneCreek Vanity Basin",
  category: "Sinks & Faucets",
  subCategory: "Sinks",
};

const bathroomFaucet = {
  pelicanCode: "PL-8112 BN",
  name: "StoneCreek Glacier Single Hole Vanity Faucet — Brushed Nickel",
  category: "Sinks & Faucets",
  subCategory: "Faucets",
};

const castIronSink = {
  pelicanCode: "PL-CI6004 White",
  name: "PL-CI6004 White",
  description: '33" x 22" Cast Iron Drop-In Double Bowl Kitchen Sink with 4 faucet holes in White',
  category: "Sinks & Faucets",
  subCategory: "Faucets",
};

const glassDoor = {
  pelicanCode: "PL-03A11S60 CHR",
  name: "Frameless sliding shower door",
  category: "Shower & Bath",
  subCategory: "Shower & Tub Doors",
};

const tubDoor = {
  pelicanCode: "PL-03A42T60 CHR",
  name: "Frameless sliding tub door",
  category: "Shower & Bath",
  subCategory: "Shower & Tub Doors",
};

function filed<T extends { subCategory?: string | null }>(row: T) {
  const proposed = exactPelicanFixtureSubcategory(row);
  return { ...row, subCategory: proposed?.subCategory ?? row.subCategory };
}

describe("Pelican admin catalog tabs", () => {
  it("keeps a bathtub out of the faucet and sink tabs", () => {
    expect(exactPelicanFixtureSubcategory(tub)?.subCategory).toBe("Bathtubs");
    const corrected = filed(tub);
    expect(pelicanAdminCatalogTab(corrected)).toBe("bathtubs");
    expect(productMatchesAdminCatalogTab(corrected, "kitchen-faucets")).toBe(false);
    expect(productMatchesAdminCatalogTab(corrected, "bathroom-faucets")).toBe(false);
    expect(productMatchesAdminCatalogTab(corrected, "kitchen-sinks")).toBe(false);
    expect(productMatchesAdminCatalogTab(corrected, "bathroom-sinks")).toBe(false);
    expect(surfaceRole(corrected)).toBe("other");
    expect(pelicanAdminCatalogTab({
      category: "Sinks & Faucets",
      subCategory: "Sink & Faucet Accessories",
    })).toBe("other");
  });

  it("puts a kitchen faucet only on the kitchen faucet tab", () => {
    expect(exactPelicanFixtureSubcategory(kitchenFaucet)?.subCategory).toBe("Kitchen Faucets");
    const corrected = filed(kitchenFaucet);
    expect(pelicanAdminCatalogTab(corrected)).toBe("kitchen-faucets");
    expect(surfaceRole(corrected)).toBe("faucet");
    for (const tab of ["kitchen-sinks", "bathroom-sinks", "bathroom-faucets", "bathtubs", "other"] as const) {
      expect(productMatchesAdminCatalogTab(corrected, tab)).toBe(false);
    }
  });

  it("puts a kitchen sink only on the kitchen sink tab", () => {
    expect(exactPelicanFixtureSubcategory(kitchenSink)?.subCategory).toBe("Kitchen Sinks");
    const corrected = filed(kitchenSink);
    expect(pelicanAdminCatalogTab(corrected)).toBe("kitchen-sinks");
    expect(surfaceRole(corrected)).toBe("sink");
    expect(productMatchesAdminCatalogTab(corrected, "kitchen-faucets")).toBe(false);
    expect(productMatchesAdminCatalogTab(corrected, "bathroom-sinks")).toBe(false);
    expect(productMatchesAdminCatalogTab(corrected, "bathtubs")).toBe(false);
  });

  it("puts a bathroom sink and a bathroom faucet on their own tabs", () => {
    const sink = filed(bathroomSink);
    const faucet = filed(bathroomFaucet);
    expect(pelicanAdminCatalogTab(sink)).toBe("bathroom-sinks");
    expect(pelicanAdminCatalogTab(faucet)).toBe("bathroom-faucets");
    expect(surfaceRole(sink)).toBe("other");
    expect(surfaceRole(faucet)).toBe("other");
    expect(productMatchesAdminCatalogTab(sink, "kitchen-sinks")).toBe(false);
    expect(productMatchesAdminCatalogTab(faucet, "kitchen-faucets")).toBe(false);
    expect(productMatchesAdminCatalogTab(faucet, "bathtubs")).toBe(false);
  });

  it("files a cast-iron sink that was stored as a faucet onto kitchen sinks", () => {
    expect(exactPelicanFixtureSubcategory(castIronSink)?.subCategory).toBe("Kitchen Sinks");
    const corrected = filed(castIronSink);
    expect(pelicanAdminCatalogTab(corrected)).toBe("kitchen-sinks");
    expect(productMatchesAdminCatalogTab(corrected, "kitchen-faucets")).toBe(false);
  });

  it("leaves glass shower and tub doors off the bathtub tab and out of the audit moves", () => {
    expect(exactPelicanFixtureSubcategory(glassDoor)).toBeNull();
    expect(exactPelicanFixtureSubcategory(tubDoor)).toBeNull();
    expect(pelicanAdminCatalogTab(glassDoor)).toBe("other");
    expect(pelicanAdminCatalogTab(tubDoor)).toBe("other");
    expect(pelicanCategoryAuditRow(glassDoor)).toBeNull();
    expect(pelicanCategoryAuditRow(tubDoor)).toBeNull();
  });

  it("does not treat a shared legacy subcategory as a room tab", () => {
    expect(pelicanAdminCatalogTab({ category: "Sinks & Faucets", subCategory: "Faucets" })).toBe("other");
    expect(pelicanAdminCatalogTab({ category: "Sinks & Faucets", subCategory: "Sinks" })).toBe("other");
    expect(pelicanAdminCatalogTab({ category: "Shower & Bath", subCategory: "Bathtubs" })).toBe("bathtubs");
    expect(pelicanAdminCatalogTab({ category: "Tile & Mosaic", subCategory: "Bathroom Sinks" })).toBe("bathroom-sinks");
  });

  it("counts every tab from exact membership, including Other", () => {
    const counts = countAdminCatalogTabs([
      filed(tub),
      filed(kitchenFaucet),
      filed(kitchenSink),
      filed(bathroomSink),
      filed(bathroomFaucet),
      glassDoor,
    ]);
    expect(counts).toMatchObject({
      all: 6,
      bathtubs: 1,
      "kitchen-faucets": 1,
      "kitchen-sinks": 1,
      "bathroom-sinks": 1,
      "bathroom-faucets": 1,
      other: 1,
    });
  });

  it("files the four kitchen pot fillers on Kitchen Faucets", () => {
    for (const code of ["PL-8369 BG", "PL-8369 BN", "PL-8369 CHR", "PL-8369 MB"]) {
      const row = {
        pelicanCode: code,
        name: `${code} Fountain Series Kitchen Pot Filler`,
        category: "Sinks & Faucets",
        subCategory: "Faucets",
      };
      expect(exactPelicanFixtureSubcategory(row)?.subCategory).toBe("Kitchen Faucets");
      expect(pelicanAdminCatalogTab(row)).toBe("kitchen-faucets");
      expect(productMatchesAdminCatalogTab(row, "other")).toBe(false);
      expect(productMatchesAdminCatalogTab(row, "bathroom-faucets")).toBe(false);
      expect(pelicanCategoryAuditRow(row)?.correctCategory).toBe("Kitchen Faucets");
    }
  });

  it("lists an unverified shared-bucket row as needs review instead of assigning it", () => {
    const review = pelicanCategoryAuditRow({
      pelicanCode: "PL-UNKNOWN",
      name: "Untitled fixture",
      category: "Sinks & Faucets",
      subCategory: "Faucets",
    });
    expect(review?.correctCategory).toBe("needs review");
    expect(exactPelicanFixtureSubcategory({ pelicanCode: "PL-UNKNOWN" })).toBeNull();
  });

  it("renders a counted tab for every group on the admin catalog page", () => {
    const source = readFileSync(new URL("../components/admin/PelicanCatalogAdmin.tsx", import.meta.url), "utf8");
    expect(source).toContain('aria-label="Pelican catalog groups"');
    expect(source).toContain("scopeDesignerAudit");
    expect(source).toContain("PELICAN_ADMIN_CATALOG_TABS");
    expect(source).toContain("pelican-catalog-tab-${tab.id}");
  });

  it("scopes the designer evidence audit to the selected tab", () => {
    const audit = scopeDesignerAudit({
      totals: { configured: 2, paletteReady: 1, evidenceComplete: 1 },
      roles: [{ role: "faucet", configured: 2, paletteReady: 1 }],
      blockers: [{ reason: "Measured technical fixture profile required", count: 1 }],
      rows: [
        { category: "Sinks & Faucets", subCategory: "Kitchen Faucets", role: "faucet", paletteReady: true, evidenceComplete: true, blockers: [] },
        { category: "Sinks & Faucets", subCategory: "Bathtubs", role: null, paletteReady: false, evidenceComplete: false, blockers: ["No exact supported Designer role"] },
      ],
    }, "bathtubs");
    expect(audit.totals).toMatchObject({ configured: 1, paletteReady: 0, evidenceComplete: 0 });
    expect(audit.rows).toHaveLength(1);
    expect(audit.roles[0]?.role).toBe("unsupported");
  });
});
