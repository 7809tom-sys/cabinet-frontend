/**
 * Capture Auto Design kitchens with a decorative range hood at desktop, tablet,
 * and phone widths. Output: /opt/cursor/artifacts/no-bridge-above-range-hood/
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts/no-bridge-above-range-hood";
const WIDTHS = [1440, 820, 390] as const;

async function openShot(page: import("@playwright/test").Page, scene: string, width: number) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await page.goto(`/dev/range-hood-clear-shot.html?scene=${scene}&w=${width}`, { waitUntil: "load" });
  await page.waitForFunction(() => (window as unknown as { __hoodShot?: string }).__hoodShot != null, null, { timeout: 120_000 });
  const status = await page.evaluate(() => (window as unknown as { __hoodShot?: string }).__hoodShot!);
  expect(status).toBe("ok");
  await page.waitForTimeout(800);
}

test.describe("no bridge above a range hood", () => {
  test.beforeAll(() => {
    mkdirSync(OUT_DIR, { recursive: true });
  });

  for (const width of WIDTHS) {
    test(`after: hood kitchen open above the hood at ${width}px`, async ({ page }) => {
      await openShot(page, "hood", width);
      const meta = await page.evaluate(() => (window as unknown as { __hoodShotMeta?: { cabinetsAbove: string[]; bridge: string | null } }).__hoodShotMeta);
      expect(meta?.cabinetsAbove ?? []).toEqual([]);
      expect(meta?.bridge ?? null).toBeNull();
      await page.screenshot({ path: `${OUT_DIR}/after-hood-${width}.png`, fullPage: false });
    });

    test(`after: manual placement block at ${width}px`, async ({ page }) => {
      await openShot(page, "block", width);
      await expect(page.locator("#banner")).toBeVisible();
      await expect(page.locator("#banner")).toContainText("cannot go above a range hood");
      await page.screenshot({ path: `${OUT_DIR}/after-manual-block-${width}.png`, fullPage: false });
    });
  }

  test("after: OTR microwave still keeps its bridge at 1440px", async ({ page }) => {
    await openShot(page, "otr", 1440);
    await page.screenshot({ path: `${OUT_DIR}/after-otr-bridge-1440.png`, fullPage: false });
  });
});
