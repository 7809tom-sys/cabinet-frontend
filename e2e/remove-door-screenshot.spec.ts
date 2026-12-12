/**
 * Browser check for Remove door on a base, wall, and tall cabinet.
 *
 *   npx vite --port 5179 --strictPort
 *   CLOSET_STUDIO_BASE_URL=http://127.0.0.1:5179 npx playwright test e2e/remove-door-screenshot.spec.ts
 */
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";

async function openStage(page: Page) {
  await page.goto("/dev/remove-door-shot.html", { waitUntil: "load" });
  await expect(page.locator("canvas")).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1800);
}

async function fitsViewport(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test.beforeAll(() => {
  mkdirSync(OUT_DIR, { recursive: true });
});

test.beforeEach(() => {
  test.setTimeout(150_000);
});

test("removes the door in 3D and in the popup on desktop, tablet, and phone", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openStage(page);
  const front = page.getByRole("button", { name: "Front", exact: true });
  if (await front.count()) await front.click();
  await page.waitForTimeout(600);
  const beforeHardware = await page.getByTestId("hardware-count").innerText();
  await page.screenshot({ path: `${OUT_DIR}/remove-door-before-3d-desktop.png` });

  await page.getByTestId("edit-base").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByTestId("cabinet-remove-door")).toHaveText("Remove door");
  await expect(dialog.getByText("Door swing (hinge side)")).toBeVisible();
  await expect(dialog.getByText("Hardware placement")).toBeVisible();
  await page.screenshot({ path: `${OUT_DIR}/remove-door-before-popup-desktop.png` });
  await dialog.getByTestId("cabinet-remove-door").click();
  await expect(dialog.getByTestId("cabinet-remove-door")).toHaveText("Add door back");
  await expect(dialog.getByText("Door swing (hinge side)")).toHaveCount(0);
  await expect(dialog.getByText("Hardware placement")).toHaveCount(0);
  await page.screenshot({ path: `${OUT_DIR}/remove-door-after-popup-desktop.png` });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  for (const uid of ["wall", "tall"]) {
    await page.getByTestId(`edit-${uid}`).click();
    await dialog.getByTestId("cabinet-remove-door").click();
    await expect(dialog.getByTestId("cabinet-remove-door")).toHaveText("Add door back");
    await page.keyboard.press("Escape");
  }
  await expect(page.getByTestId("hardware-count")).toHaveText("Door hardware: 0");
  expect(beforeHardware).not.toBe("Door hardware: 0");
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT_DIR}/remove-door-after-3d-desktop.png` });

  for (const [width, height, label] of [[820, 900, "tablet"], [390, 844, "phone"]] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    await fitsViewport(page);
    await page.screenshot({ path: `${OUT_DIR}/remove-door-after-3d-${label}.png` });
    await page.getByTestId("edit-wall").click();
    await expect(dialog.getByTestId("cabinet-remove-door")).toHaveText("Add door back");
    await expect(dialog.getByText("Hardware placement")).toHaveCount(0);
    await fitsViewport(page);
    const box = await dialog.getByTestId("cabinet-remove-door").boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(120);
    expect(box!.height).toBeGreaterThanOrEqual(40);
    await page.screenshot({ path: `${OUT_DIR}/remove-door-after-popup-${label}.png` });
    await dialog.getByTestId("cabinet-remove-door").click();
    await expect(dialog.getByTestId("cabinet-remove-door")).toHaveText("Remove door");
    await expect(dialog.getByText("Hardware placement")).toBeVisible();
    await dialog.getByTestId("cabinet-remove-door").click();
    await expect(dialog.getByTestId("cabinet-remove-door")).toHaveText("Add door back");
    await page.keyboard.press("Escape");
  }
});
