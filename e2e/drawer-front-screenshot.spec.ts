/**
 * Slim Dove White drawer fronts, as the 3D Designer builds them.
 *
 *   DRAWER_SHOT_LABEL=before npx playwright test e2e/drawer-front-screenshot.spec.ts
 *   DRAWER_SHOT_LABEL=after  npx playwright test e2e/drawer-front-screenshot.spec.ts
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";
const LABEL = process.env.DRAWER_SHOT_LABEL ?? "after";
const OUT_FILE = `${OUT_DIR}/slim-dove-white-drawers-${LABEL}.png`;

test("Slim Dove White base, sink base, and drawer base", async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  page.on("pageerror", (error) => console.log("[pageerror]", error.message));
  page.on("console", (message) => {
    if (message.type() === "error") console.log("[console]", message.text());
  });

  await page.goto("/dev/drawer-front-shot.html", { waitUntil: "load" });
  await page.waitForFunction(
    () => (window as unknown as { __drawerFrontShot?: unknown }).__drawerFrontShot != null,
    null,
    { timeout: 120_000 },
  );
  const shot = await page.evaluate(() => (window as unknown as { __drawerFrontShot?: { fronts: Array<{ masterCode: string; doorRails: number; drawerRails: number }> } }).__drawerFrontShot);
  console.log("DRAWER FRONTS", JSON.stringify(shot, null, 2));
  await page.locator("#pane canvas").screenshot({ path: OUT_FILE });
  expect(shot?.fronts?.length).toBeGreaterThan(0);
  if (LABEL !== "before") {
    for (const front of shot?.fronts ?? []) {
      expect(front.drawerRails, front.masterCode).toBeGreaterThan(0);
      if (front.masterCode !== "3DB30") expect(front.doorRails).toBeGreaterThan(0);
    }
  }
});
