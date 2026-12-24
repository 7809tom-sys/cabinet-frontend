/**
 * Screenshots of the admin Kitchen Rules page and an Auto Design layout
 * with a pantry and a base against a wall, at phone, tablet, and desktop.
 *
 * Output: /opt/cursor/artifacts/door_cabinet_wall_filler_*.png
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";
const VIEWPORTS = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
});

for (const viewport of VIEWPORTS) {
  test(`admin Kitchen Rules shows the corrected wall filler rules at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/dev/wall-filler-shot.html?shot=admin", { waitUntil: "load" });
    await expect(page.getByTestId("kitchen-rules-admin")).toBeVisible({ timeout: 60_000 });
    await page.getByLabel("Search kitchen rules").fill("Door-cabinet-to-wall");
    await expect(page.getByText("Door-cabinet-to-wall filler (hinged side)")).toBeVisible();
    await expect(page.getByText("Use 3 in if the cabinet has roll-out trays")).toBeVisible();
    await expect(page.getByText("pantry-to-wall")).toHaveCount(0);
    await page.screenshot({ path: `${OUT_DIR}/door_cabinet_wall_filler_admin_${viewport.name}.png`, fullPage: true });

    await page.getByLabel("Search kitchen rules").fill("Wall cabinet filler matches");
    await expect(page.getByText("Wall cabinet filler matches base")).toBeVisible();
    await page.screenshot({ path: `${OUT_DIR}/door_cabinet_wall_filler_admin_match_${viewport.name}.png`, fullPage: true });
  });

  test(`Auto Design layout shows wall fillers beside a pantry and a base at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto("/dev/wall-filler-shot.html?shot=layout", { waitUntil: "load" });
    await expect(page.getByTestId("auto-design-layout-shot")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId("layout-error")).toHaveCount(0);
    await expect(page.getByTestId("wall-filler-legend")).toContainText("2 in");
    await expect(page.getByTestId("wall-filler-legend")).toContainText("wall");
    await page.screenshot({ path: `${OUT_DIR}/door_cabinet_wall_filler_layout_${viewport.name}.png`, fullPage: true });
  });
}
