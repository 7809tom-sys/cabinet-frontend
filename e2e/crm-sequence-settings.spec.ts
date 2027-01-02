/**
 * Screenshots of the Outreach sequence settings card and the Email 1 date
 * picker, on the sample data at /dev/crm-sequence-settings. The cadence stays
 * off: the confirm dialog is cancelled, and nothing is saved or sent.
 *
 *   npx vite --port 5178 --strictPort
 *   CLOSET_STUDIO_BASE_URL=http://127.0.0.1:5178 npx playwright test e2e/crm-sequence-settings.spec.ts
 */
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";

const OUT_DIR = "/opt/cursor/artifacts";

test("sequence settings stay off and show Email 2 and Email 3", async ({ page }) => {
  mkdirSync(OUT_DIR, { recursive: true });
  const blocked: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (/saveSequenceConfig|sequenceSchedule|sequenceReschedule|sendTest|testOwnerAlert/.test(url)) blocked.push(url);
  });
  page.on("pageerror", (error) => {
    throw error;
  });

  await page.goto("/dev/crm-sequence-settings", { waitUntil: "load" });
  await page.setViewportSize({ width: 1280, height: 900 });

  const panel = page.getByTestId("sequence-settings");
  await expect(panel.getByRole("heading", { name: "Sequence settings", exact: true })).toBeVisible();
  await expect(panel.getByLabel("Send cadence (Mon to Fri)")).not.toBeChecked();
  await expect(panel.getByLabel("Daily send cap (20 to 50)")).toHaveValue("30");
  await expect(panel.getByLabel("Contact line (email or phone)")).toHaveValue("sales@oldguyscabinetry.com");
  await expect(panel.getByLabel("Demo link")).toBeVisible();
  await expect(panel.getByTestId("cadence-status-state")).toHaveText("Off");
  await expect(page.getByTestId("sequence-settings-missing")).toContainText("Sequence settings aren't available yet");

  await page.screenshot({ path: `${OUT_DIR}/crm-sequence-settings-panel.png`, fullPage: true });

  await panel.getByLabel("Send cadence (Mon to Fri)").click();
  await expect(page.getByTestId("cadence-confirm")).toBeVisible();
  await expect(page.getByText("Turn on the send cadence?")).toBeVisible();
  await page.screenshot({ path: `${OUT_DIR}/crm-sequence-settings-confirm.png` });
  await page.getByTestId("cadence-confirm-cancel").click();
  await expect(page.getByTestId("cadence-confirm")).toBeHidden();
  await expect(panel.getByLabel("Send cadence (Mon to Fri)")).not.toBeChecked();

  const dates = page.getByTestId("sequence-schedule-8801");
  await dates.getByLabel("Email 1 date").fill("2026-12-18");
  await expect(dates.getByTestId("email-2-shown-8801")).toHaveAttribute("data-date", "2026-12-25");
  await expect(dates.getByTestId("email-3-shown-8801")).toHaveAttribute("data-date", "2027-01-01");
  await expect(dates).toContainText("five business days");
  await page.screenshot({ path: `${OUT_DIR}/crm-sequence-settings-dates.png`, fullPage: true });

  expect(blocked).toEqual([]);
});
