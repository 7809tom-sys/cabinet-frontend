/**
 * Before/after 3D of the upper run beside an over-the-range microwave.
 *
 *   npx playwright test e2e/otr-microwave-filler-screenshot.spec.ts
 *
 * Output:
 *   /opt/cursor/artifacts/otr-microwave-gap-before.png
 *   /opt/cursor/artifacts/otr-microwave-gap-after.png
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";

test("before and after the wall filler beside the over-range microwave", async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  page.on("pageerror", (error) => console.log("[pageerror]", error.message));
  for (const view of ["before", "after"] as const) {
    await page.goto(`/dev/bridge-shot.html?scene=otr&view=${view}&w=1400&h=900`, { waitUntil: "load" });
    await page.waitForFunction(() => (window as unknown as { __bridgeShot?: string }).__bridgeShot != null, null, { timeout: 120_000 });
    const status = await page.evaluate(() => (window as unknown as { __bridgeShot?: string }).__bridgeShot!);
    expect(status, await page.locator("#caption").textContent()).toBe("ok");
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT_DIR}/otr-microwave-gap-${view}.png`, fullPage: false });
  }
});
