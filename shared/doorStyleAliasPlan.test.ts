import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import catalog from "./fixtures/doorStyleSideCatalog.json";
import { styleDisplayName } from "../client/src/lib/styleDisplayName";
import {
  DL_ALIAS_FILLS,
  DL_DISTRIBUTOR_ID,
  decideDoorStyleAlias,
  type CatalogDoorStyle,
} from "./doorStyleAliasPlan";
import {
  cartCabinetIdentity,
  customerDoorStyleName,
  orderNomenclatureSku,
  storedOrderPoSku,
} from "./doorStyleOrderIdentity";
import { buildPoDocument } from "./poDocument";

const styles = catalog as CatalogDoorStyle[];
const MODEL = "B24";
const SENTINEL_ALIAS = "ZZZ DISPLAY ONLY";

function skuPair(style: CatalogDoorStyle, aliasName: string | null) {
  const code = decideDoorStyleAlias(style).orderCode;
  const input = {
    distributorCode: code,
    styleCode: style.styleCode,
    modelNumber: MODEL,
    aliasName,
    ourName: style.ourName,
  };
  return {
    shown: orderNomenclatureSku(input),
    stored: storedOrderPoSku(code, style.styleCode, MODEL),
  };
}

describe("door style display names stay off the order SKU", () => {
  it("uses the same customer name the designer already shows", () => {
    for (const style of styles) {
      expect(customerDoorStyleName(style), style.styleCode).toBe(styleDisplayName(style));
    }
  });

  it("keeps every door style SKU byte-identical when the alias changes", () => {
    expect(styles.length).toBeGreaterThan(100);
    for (const style of styles) {
      const decision = decideDoorStyleAlias(style);
      const before = skuPair(style, style.aliasName);
      const after = skuPair(style, decision.status === "renamed" ? decision.after : style.aliasName);
      const sentinel = skuPair(style, SENTINEL_ALIAS);
      expect(after.shown, style.styleCode).toBe(before.shown);
      expect(after.stored, style.styleCode).toBe(before.stored);
      expect(sentinel.shown, style.styleCode).toBe(before.shown);
      expect(sentinel.stored, style.styleCode).toBe(before.stored);
      expect(before.shown.toLowerCase(), style.styleCode).not.toContain("zzz");
      expect(before.stored.toLowerCase(), style.styleCode).not.toContain("zzz");
      expect(before.stored.includes(style.styleCode.toLowerCase()), `${style.styleCode} -> ${before.stored}`).toBe(true);
    }
  });

  it("puts the style code on the purchase order and invoice item, not the alias", () => {
    const sku = orderNomenclatureSku({
      distributorCode: "CS",
      styleCode: "CS",
      modelNumber: "DB18",
      aliasName: "Terra Shaker (Ashford)",
      ourName: "Carmel Shaker",
    });
    expect(sku).toBe("cs-db18");
    expect(storedOrderPoSku("CS", "CS", "DB18")).toBe("cs-cs-db18");
    const doc = buildPoDocument({
      orderNumber: "CD-1",
      lines: [{
        sku,
        description: "18 in drawer base",
        doorStyle: "Terra Shaker (Ashford)",
        qty: 1,
        distributorUnitCost: 10,
      }],
    });
    expect(doc.lines[0]?.sku).toBe("cs-db18");
    expect(doc.lines[0]?.sku).not.toContain("terra");
    expect(doc.lines[0]?.doorStyle).toBe("Terra Shaker (Ashford)");

    const invoice = readFileSync(resolve(process.cwd(), "client/src/pages/InvoicePage.tsx"), "utf8");
    expect(invoice).toContain("{item.sku}");
    expect(invoice).toContain("{item.name ?? \"—\"}");
    const skuCell = invoice.indexOf("{item.sku}");
    const nameCell = invoice.indexOf("{item.name ?? \"—\"}");
    expect(skuCell).toBeGreaterThan(-1);
    expect(nameCell).toBeGreaterThan(skuCell);
  });

  it("keys a cart line by cabinet code and style id, not the display name", () => {
    const source = readFileSync(resolve(process.cwd(), "client/src/lib/designCartLines.ts"), "utf8");
    expect(source).toContain("const key = `${masterCode}::${resolvedStyleId}::");
    expect(source).not.toMatch(/const key = `\$\{[^`]*styleLabel/);
    expect(cartCabinetIdentity({ masterCode: "B24", styleId: 330003, styleLabel: "Terra Shaker" }))
      .toBe(cartCabinetIdentity({ masterCode: "B24", styleId: 330003, styleLabel: "Carmel Shaker" }));
    expect(cartCabinetIdentity({ masterCode: "B24", styleId: 330003, styleLabel: "Terra Shaker" })).toBe("B24::330003");
  });
});

describe("alias plan", () => {
  it("renames only blank DL aliases and keeps every alias that is already set", () => {
    const decisions = styles.map(decideDoorStyleAlias);
    const renamed = decisions.filter((row) => row.status === "renamed");
    const kept = decisions.filter((row) => row.status === "kept");
    expect(renamed.map((row) => row.styleCode).sort()).toEqual(Object.keys(DL_ALIAS_FILLS).sort());
    expect(kept.length).toBe(styles.filter((style) => (style.aliasName ?? "").trim()).length);
    for (const row of kept) expect(row.after).toBe(row.before);
    for (const row of renamed) {
      expect(row.distributorId).toBe(DL_DISTRIBUTOR_ID);
      expect(row.after).not.toBe(row.before);
      expect(row.after).toBe(DL_ALIAS_FILLS[row.styleCode]?.alias);
    }
  });

  it("keeps customer names unique inside each distributor", () => {
    const byDistributor = new Map<number, string[]>();
    for (const style of styles) {
      const name = decideDoorStyleAlias(style).after.toLowerCase();
      const names = byDistributor.get(style.distributorId) ?? [];
      names.push(name);
      byDistributor.set(style.distributorId, names);
    }
    for (const [distributorId, names] of byDistributor) {
      expect(new Set(names).size, `distributor ${distributorId}`).toBe(names.length);
    }
  });

  it("matches the un-run SQL, which writes aliasName only and only when the alias is blank", () => {
    const sql = readFileSync(resolve(process.cwd(), "docs/sql/0291_door_style_customer_alias.tidb.sql"), "utf8");
    expect(sql).toContain("USE");
    expect(sql).toContain("cabinet_dealz.door_styles");
    expect(sql).not.toMatch(/UPDATE\s+cabinet_dealz\.(?!door_styles)/i);
    const updates = sql.match(/UPDATE cabinet_dealz\.door_styles SET aliasName =[\s\S]*?;/g) ?? [];
    expect(updates).toHaveLength(Object.keys(DL_ALIAS_FILLS).length);
    for (const statement of updates) {
      expect(statement).toMatch(/SET aliasName = '/);
      expect(statement).not.toMatch(/SET\s+(?!aliasName)/);
      expect(statement).toContain("aliasName IS NULL OR TRIM(aliasName) = ''");
      expect(statement).toContain("distributorId = 450001");
      expect(statement).toMatch(/SET aliasName = '[^']+' WHERE/);
      expect(statement).not.toMatch(/\b(listPrice|yourCost|markup|doorSampleImageUrl|railWidth)\b/);
    }
    for (const [styleCode, fill] of Object.entries(DL_ALIAS_FILLS)) {
      expect(sql).toContain(`styleCode = '${styleCode}' AND ourName = '${fill.ourName}'`);
      expect(sql).toContain(`SET aliasName = '${fill.alias}'`);
    }
    expect(sql).not.toMatch(/SET aliasName = '[^']+' WHERE(?![\s\S]*aliasName IS NULL)/);
  });
});
