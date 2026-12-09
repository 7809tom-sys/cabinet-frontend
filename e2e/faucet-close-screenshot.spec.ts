/**
 * The last Auto-Design choice is the faucet. Tapping one applies it and closes
 * the dialog so the design underneath is visible. Reopening to change that
 * faucet closes again on the next tap.
 *
 *   npx vite --port 5178 --strictPort
 *   npx playwright test e2e/faucet-close-screenshot.spec.ts
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";

test("tapping the last faucet choice closes the dialog and reveals the design", async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  await page.goto("/dev/faucet-close-shot.html", { waitUntil: "networkidle" });
  const dialog = page.getByTestId("auto-design-faucet-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("StoneCreek")).toBeVisible();
  await expect(page.getByTestId("auto-design-faucet-option-8231")).toContainText("PL-8231 CHR");
  await expect(page.getByTestId("auto-design-faucet-option-8231")).toContainText("Chrome");
  await page.screenshot({ path: `${OUT_DIR}/faucet-step-open.png` });

  await page.getByTestId("auto-design-faucet-option-8231").click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("design-revealed")).toBeVisible();
  await expect(page.getByTestId("chosen-faucet")).toHaveText("Faucet applied: PL-8231 CHR");
  await page.screenshot({ path: `${OUT_DIR}/faucet-step-closed.png` });

  await page.getByTestId("reopen-faucet").click();
  await expect(dialog).toBeVisible();
  await page.getByTestId("auto-design-faucet-option-8203").click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("chosen-faucet")).toHaveText("Faucet applied: PL-8203");
  await page.screenshot({ path: `${OUT_DIR}/faucet-reopen-closed.png` });
});
