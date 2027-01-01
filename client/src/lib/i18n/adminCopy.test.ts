import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_COPY_ES } from "./adminCopy.es";
import { ADMIN_COPY_ZH } from "./adminCopy.zh";
import { loadAdminCopy, translateAdminCopy } from "./adminCopy";

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, out);
    else if (/\.(tsx|ts)$/.test(name) && !/\.(test|spec)\.(tsx|ts)$/.test(name)) out.push(path);
  }
  return out;
}

function adminUiKeys(): string[] {
  const roots = [
    "client/src/pages/Admin.tsx",
    "client/src/pages/AdminOrderPage.tsx",
    "client/src/pages/AdminDesignView.tsx",
    "client/src/pages/AdminCatalogImport.tsx",
    "client/src/pages/AdminHelperRequestJoin.tsx",
    "client/src/pages/MultiUnitAdmin.tsx",
    "client/src/pages/PriceShop10x10.tsx",
    "client/src/components/admin",
    "client/src/components/crm",
    "client/src/components/samples",
    "client/src/components/priceShop",
    "client/src/components/library",
  ];
  const files = roots.flatMap((root) => {
    try {
      return statSync(root).isDirectory() ? walk(root) : [root];
    } catch {
      return [];
    }
  });
  const keys = new Set<string>();
  const call = /\b(?:tx|adminTx)\(\s*(["'])((?:\\.|(?!\1).)*)\1/g;
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    let match: RegExpExecArray | null;
    while ((match = call.exec(text))) {
      const key = JSON.parse(`"${match[2].replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`);
      if (key.trim()) keys.add(key);
    }
  }
  for (const label of ["Sales & Orders", "People", "Products & Catalog", "Pricing", "Operations", "Settings", "Affiliate Literature"]) {
    keys.add(label);
  }
  return [...keys];
}

describe("admin copy dictionaries", () => {
  it("shows English until a language is loaded", async () => {
    expect(translateAdminCopy("Settings", "zh")).toBe("Settings");
    expect(await loadAdminCopy("en")).toBe(false);
    expect(await loadAdminCopy("zh")).toBe(true);
    expect(await loadAdminCopy("zh")).toBe(false);
    expect(await loadAdminCopy("es")).toBe(true);
  });

  it("translates the admin shell and literature labels in Chinese and Spanish", () => {
    expect(translateAdminCopy("Admin", "zh")).toBe("管理后台");
    expect(translateAdminCopy("Sales & Orders", "zh")).toBe("销售与订单");
    expect(translateAdminCopy("Settings", "zh")).toBe("设置");
    expect(translateAdminCopy("Affiliate Literature", "zh")).toBe("联盟资料");
    expect(translateAdminCopy("Literature Library", "zh")).toBe("资料库");
    expect(translateAdminCopy("Add literature", "zh")).toBe("添加资料");
    expect(translateAdminCopy("Admin", "es")).toBe("Administración");
    expect(translateAdminCopy("Sales & Orders", "es")).toBe("Ventas y pedidos");
    expect(translateAdminCopy("Literature Library", "en")).toBe("Literature Library");
  });

  it("leaves unknown user data unchanged", () => {
    expect(translateAdminCopy("Website Improvement Proposal — Lessons from Marazzi USA", "zh"))
      .toBe("Website Improvement Proposal — Lessons from Marazzi USA");
  });

  it("has a Spanish and Chinese entry for every admin UI key", () => {
    const missingEs: string[] = [];
    const missingZh: string[] = [];
    for (const key of adminUiKeys()) {
      if (!(key in ADMIN_COPY_ES)) missingEs.push(key);
      if (!(key in ADMIN_COPY_ZH)) missingZh.push(key);
    }
    expect(missingEs).toEqual([]);
    expect(missingZh).toEqual([]);
  });

  it("does not leave Chinese admin chrome identical to English", () => {
    const allowed = new Set([
      "QuickBooks",
      "Stripe",
      "SKU",
      "SKUs",
      "API Status",
      "ElevenLabs Audio",
      "Old Guys Cabinetry",
      "PDF",
      "CSV",
      "ZIP",
      "URL",
      "UPS",
      "FedEx",
      "SVG",
      "LTL",
      "hex",
      "Hex",
      ". Hash",
      "| SKUs:",
      "PDF → Excel",
      "XLSX / Excel",
    ]);
    const identical = Object.keys(ADMIN_COPY_ZH).filter((key) => {
      if (allowed.has(key)) return false;
      // Codes, filenames, example tokens, HTML entities, carrier names, and
      // CRM strings that are already Spanish stay as written. User names and
      // document titles are not dictionary keys.
      if (!/[A-Za-z]{4,}/.test(key)) return false;
      if (/^[A-Z0-9 .:/·|_#←&;-]+$/.test(key)) return false;
      if (/&(quot|rdquo|lt|gt|amp|apos);/.test(key)) return false;
      if (/[áéíóúñ¿¡]/i.test(key)) return false;
      if (/^(Abrir|Agregar|Actividad|Asunto|Buscar|Contacto|Crear|Desde|Desvincular|Eliminar|Empresa|Enviado|Enviando|Enviar|Estimado|Guardado|Guardar|Idioma|Importar|Mano|Mensaje|Notas|Para|Pendiente|Precio|Prioridad|Sin|Solicitudes|Teléfono|Título|Ubicación|Valor)\b/.test(key)) return false;
      if (/\.(jpg|png|pdf|csv)$/i.test(key)) return false;
      if (/^(e\.g\.|usd-|CS-|G-|dist:)/.test(key)) return false;
      if (/^(EasyPost|Freightquote|GitHub|GlobalTranz|Shippo|Alabaster|Alex Smith|Osprey, FL|Temp1234!|cabinet-backend|cabinet-frontend|pelican|Pelican SKU)$/.test(key)) return false;
      if (/^(465 = SSL|masterCode|ReplacementMasterCode|distributor-style-partno|delete-row|evidence-complete|price-only)/.test(key)) return false;
      return ADMIN_COPY_ZH[key] === key;
    });
    expect(identical).toEqual([]);
  });
});
