import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EMBED_ALLOWED_STORE_SECTIONS,
  EMBED_EXCLUDED_STORE_SECTIONS,
  STORE_EMBED_SANDBOX,
  storeEmbedAllowedOnPath,
  storeEmbedFrameDocument,
  storeEmbedSection,
} from "./storeEmbedRoutes";

describe("where store embeds may appear", () => {
  it.each([
    "/store/firstclass/design",
    "/store/firstclass/design?load=12&crmDeal=4",
    "/store/firstclass/design/session/abc",
    "/store/firstclass/3d/tok",
    "/store/firstclass/cart",
    "/store/firstclass/checkout",
    "/store/firstclass/checkout/success",
    "/store/firstclass/checkout/cancelled",
    "/store/firstclass/order",
    "/store/firstclass/order/new",
    "/store/firstclass/account",
    "/store/firstclass/signin",
    "/store/firstclass/admin",
    "/store/firstclass/affiliate",
    "/store/firstclass/crm",
    "/store/firstclass/portal",
    "/store/firstclass/dashboard",
    "/store/firstclass/DESIGN",
    "/store/firstclass/%64esign",
  ])("never on %s", (path) => {
    expect(storeEmbedAllowedOnPath(path)).toBe(false);
  });

  it.each([
    "/store/firstclass",
    "/store/firstclass/",
    "/store/firstclass/catalog",
    "/store/firstclass/catalog/B12",
    "/store/firstclass/styles",
    "/store/firstclass/family/SW",
    "/store/firstclass/surfaces/product/x",
    "/store/firstclass/hardware",
    "/store/firstclass/kitchens",
    "/store/firstclass/bundles",
    "/store/firstclass/closet",
  ])("on the public shop page %s", (path) => {
    expect(storeEmbedAllowedOnPath(path)).toBe(true);
  });

  it.each(["/", "/design", "/crm", "/admin", "/affiliate", "/signin", "/store", "/store/firstclass/something-new"])(
    "not on %s (non-store or unclassified page)",
    (path) => {
      expect(storeEmbedAllowedOnPath(path)).toBe(false);
    },
  );

  it("classifies every store route in App.tsx exactly once", () => {
    const app = readFileSync(resolve(process.cwd(), "client/src/App.tsx"), "utf8");
    const routes = Array.from(app.matchAll(/path="(\/store\/:slug[^"]*)"/g), (m) => m[1]);
    expect(routes.length).toBeGreaterThan(10);
    const excluded = EMBED_EXCLUDED_STORE_SECTIONS as readonly string[];
    const allowed = EMBED_ALLOWED_STORE_SECTIONS as readonly string[];
    for (const route of routes) {
      const section = storeEmbedSection(route.replace(":slug", "s"));
      expect(section, route).not.toBeNull();
      const inExcluded = excluded.includes(section!);
      const inAllowed = allowed.includes(section!);
      expect(inExcluded !== inAllowed, `${route} must be in exactly one list in storeEmbedRoutes.ts`).toBe(true);
    }
    expect(excluded.filter((s) => allowed.includes(s))).toEqual([]);
  });
});

describe("the sealed frame", () => {
  const tokens = STORE_EMBED_SANDBOX.split(/\s+/);

  it("allows scripts, popups and forms only", () => {
    expect(tokens.sort()).toEqual(["allow-forms", "allow-popups", "allow-scripts"]);
  });

  it("never shares our origin, navigates the page, or lets popups escape", () => {
    expect(tokens).not.toContain("allow-same-origin");
    expect(tokens.some((t) => t.startsWith("allow-top-navigation"))).toBe(false);
    expect(tokens).not.toContain("allow-popups-to-escape-sandbox");
  });

  it("wraps the snippet in a document that sends no referrer", () => {
    const doc = storeEmbedFrameDocument('<script src="https://widget.example/x.js"></script>');
    expect(doc).toContain('<meta name="referrer" content="no-referrer">');
    expect(doc).toContain('<script src="https://widget.example/x.js"></script>');
  });
});
