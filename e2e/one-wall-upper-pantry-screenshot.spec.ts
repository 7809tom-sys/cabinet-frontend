/**
 * Before/after 3D of the one-wall Auto-Design run: the open base gap beside
 * the refrigerator, and the upper run above the dishwasher.
 *
 *   SHOT_TAG=before npx playwright test e2e/one-wall-upper-pantry-screenshot.spec.ts
 *
 * Output (under /opt/cursor/artifacts):
 *   one-wall-run-<tag>.png
 *   one-wall-gap-<tag>.png
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";

test("one-wall Auto-Design, full run and the gap beside the refrigerator", async ({ page }) => {
  test.setTimeout(180_000);
  mkdirSync(OUT_DIR, { recursive: true });
  page.on("pageerror", (error) => console.log("[pageerror]", error.message));
  await page.setViewportSize({ width: 1400, height: 900 });
  for (const view of ["before", "after"] as const) {
    for (const shot of ["wide", "close"] as const) {
      await page.goto(`/dev/bridge-shot.html?scene=one-wall&shot=${shot}&view=${view}&w=1400&h=900`, { waitUntil: "load" });
      await page.waitForFunction(() => (window as unknown as { __bridgeShot?: string }).__bridgeShot != null, null, { timeout: 120_000 });
      const status = await page.evaluate(() => (window as unknown as { __bridgeShot?: string }).__bridgeShot!);
      expect(status, await page.locator("#caption").textContent()).toBe("ok");
      await page.waitForTimeout(600);
      const name = shot === "wide" ? "run" : "gap";
      await page.screenshot({ path: `${OUT_DIR}/one-wall-${name}-${view}.png`, fullPage: false });
    }
  }
});
