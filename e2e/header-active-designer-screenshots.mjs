/**
 * Capture the site header while the kitchen Designer is open.
 *
 *   HEADER_VARIANT=before node e2e/header-active-designer-screenshots.mjs
 *
 * Needs the Vite app on http://127.0.0.1:5178. tRPC is mocked so the Designer
 * can open without the production API.
 */
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const BASE = process.env.HEADER_BASE ?? "http://127.0.0.1:5178";
const VARIANT = process.env.HEADER_VARIANT ?? "after";
const OUT = resolve(process.env.HEADER_OUT ?? "artifacts/header-active-designer");
mkdirSync(OUT, { recursive: true });

const ok = (json) => ({ result: { data: { json } } });

async function mockTrpc(page) {
  await page.route("**/api/trpc/**", async (route) => {
    const url = new URL(route.request().url());
    const paths = url.pathname.replace(/^\/api\/trpc\/?/, "").split(",");
    const results = paths.map((path) => {
      if (path === "auth.me") return ok(null);
      if (
        path.endsWith(".list")
        || path.includes("placeable")
        || path.includes("catalog")
        || path.includes("recommended")
      ) {
        return ok([]);
      }
      return ok(null);
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(results.length === 1 ? results[0] : results),
    });
  });
}

async function enterDesigner(page) {
  await mockTrpc(page);
  await page.goto(`${BASE}/design`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForSelector('[data-testid="site-toolbar-row"]', { timeout: 45_000 });
  await page.waitForSelector('input[type="email"], [data-testid="designer-root"]', { timeout: 45_000 });
  const email = page.locator('input[type="email"]');
  if (await email.count()) {
    await email.fill("header-check@example.com");
    await page.getByRole("button", { name: /Launch Designer/i }).click();
  }
  await page.waitForSelector('[data-testid="designer-root"]', { timeout: 45_000 });
  const skip = page.locator('[data-testid="fresh-room-catalog-setup-skip"]');
  if (await skip.count()) {
    await skip.click();
    await page.waitForTimeout(300);
  }
}

async function headerClip(page) {
  return page.evaluate(() => {
    const header = document.querySelector("[data-site-header]");
    const menu = document.querySelector("[data-site-header] .slide-up");
    const row = document.querySelector('[data-testid="site-toolbar-row"]');
    const target = menu ?? header ?? row;
    if (!target) return null;
    const r = target.getBoundingClientRect();
    const headerBox = header?.getBoundingClientRect();
    const top = Math.max(0, Math.round((headerBox ?? r).top) - 2);
    const bottom = Math.round(Math.max(r.bottom, headerBox?.bottom ?? r.bottom)) + 2;
    return {
      x: 0,
      y: top,
      width: Math.round(window.innerWidth),
      height: Math.max(48, bottom - top),
    };
  });
}

async function shot(page, name) {
  const clip = await headerClip(page);
  if (!clip) throw new Error(`no header for ${name}`);
  await page.screenshot({
    path: `${OUT}/${name}`,
    clip,
    animations: "disabled",
  });
}

async function openAutoDesign(page) {
  const desktop = page.locator('[data-testid="toolbar-auto-design-auto-build"]');
  const mobile = page.locator('[data-testid="mobile-auto-design-auto-build"]');
  if (await desktop.count() && await desktop.isVisible()) {
    await desktop.click({ force: true });
  } else if (await mobile.count()) {
    await mobile.click({ force: true });
  } else {
    throw new Error("Auto-Design control not found");
  }
  await page.waitForTimeout(800);
}

const VIEWPORTS = [
  { key: "1440", width: 1440, height: 900 },
  { key: "820", width: 820, height: 1100 },
  { key: "390", width: 390, height: 844 },
];

const browser = await chromium.launch();
try {
  for (const viewport of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    await enterDesigner(page);
    await page.waitForTimeout(600);
    await shot(page, `${VARIANT}-manual-3d-${viewport.key}.png`);

    if (viewport.width < 1280) {
      await page.getByRole("button", { name: /Toggle menu/i }).click();
      await page.waitForTimeout(300);
      await shot(page, `${VARIANT}-manual-3d-${viewport.key}-menu.png`);
      await page.getByRole("button", { name: /Toggle menu/i }).click();
      await page.waitForTimeout(200);
    }

    await openAutoDesign(page);
    await shot(page, `${VARIANT}-auto-designer-${viewport.key}.png`);

    if (viewport.width < 1280) {
      const menuButton = page.getByRole("button", { name: /Toggle menu/i });
      const opened = await menuButton.click({ timeout: 2500 }).then(() => true).catch(() => false);
      if (opened) {
        await page.waitForTimeout(300);
        await shot(page, `${VARIANT}-auto-designer-${viewport.key}-menu.png`);
      }
    }

    await page.close();
  }
} finally {
  await browser.close();
}

console.log(`Wrote ${VARIANT} header screenshots to ${OUT}`);
