/**
 * Before/after 3D of the L-shape Tom sent: refrigerator at the left wall,
 * wall cabinet above it, tall side panel, then the base run and the range.
 *
 * Output (under /opt/cursor/artifacts):
 *   l-fridge-run-<view>.png
 *   l-fridge-gap-<view>.png
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";

test("L-shape refrigerator at the left wall, gap beside the panel", async ({ page }) => {
  test.setTimeout(180_000);
  mkdirSync(OUT_DIR, { recursive: true });
  page.on("pageerror", (error) => console.log("[pageerror]", error.message));
  await page.setViewportSize({ width: 1400, height: 900 });
  for (const view of ["before", "after"] as const) {
    for (const shot of ["wide", "close"] as const) {
      await page.goto(`/dev/bridge-shot.html?scene=l-fridge&shot=${shot}&view=${view}&w=1400&h=900`, { waitUntil: "load" });
      await page.waitForFunction(() => (window as unknown as { __bridgeShot?: string }).__bridgeShot != null, null, { timeout: 120_000 });
      const status = await page.evaluate(() => (window as unknown as { __bridgeShot?: string }).__bridgeShot!);
      expect(status, await page.locator("#caption").textContent()).toBe("ok");
      await page.waitForTimeout(600);
      const name = shot === "wide" ? "run" : "gap";
      await page.screenshot({ path: `${OUT_DIR}/l-fridge-${name}-${view}.png`, fullPage: false });
    }
  }
});
