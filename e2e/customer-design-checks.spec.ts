/**
 * Customers never see the plan-check popup or the exposed-sides banner.
 * Staff still get the plan check. A dishwasher butted to a tall pantry is a
 * closed side, so neither audience is told it needs a DWR panel.
 *
 * Viewports: phone 390×844, tablet 820×1180, desktop 1366×768.
 */
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { mockApi, mockSupabaseAuth } from "../client/src/testing/perTabApi";

const OUT_DIR = "/opt/cursor/artifacts";
const SESSION_KEY = "cabinetdealz.auth.session.v1";

const VIEWPORTS = [
  ["phone", 390, 844],
  ["tablet", 820, 1180],
  ["desktop", 1366, 768],
] as const;

function jwtFor(accountId: string, email: string): string {
  const b64 = (value: object) => btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: accountId, email, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }), "c2ln"].join(".");
}

function draftFor(accountId: number) {
  const cabinet = (uid: string, masterCode: string, placement: string, offset: number, width: number, height: number) => ({
    uid,
    cabinetId: 1,
    masterCode,
    description: masterCode,
    category: placement === "tall" ? "Tall" : placement === "appliance" ? "Appliance" : "Base",
    placement,
    x: offset,
    y: 0,
    width,
    depth: 24,
    height,
    rotation: 0,
    wallId: "top",
    wallOffset: offset,
    mountBottom: 0,
    numberOfDoors: placement === "base" ? 2 : 0,
    numberOfDrawers: 0,
  });
  return {
    v: 2,
    originScope: "owner",
    savedAt: Date.now(),
    room: { width: 144, depth: 120, ceilingHeight: 96 },
    placed: [
      cabinet("base", "B24", "base", 0, 24, 34.5),
      cabinet("dw", "DW-24", "appliance", 24, 24, 34.5),
      cabinet("pantry", "U249624", "tall", 48, 24, 96),
    ],
    openings: [],
    island: null,
    styleId: 390019,
    styleA: 390019,
    styleB: null,
    activeSlot: "A",
    roomType: "kitchen",
    layoutLocked: true,
  };
}

async function prepare(page: Page, accountId: string, email: string, numericId: number) {
  await mockSupabaseAuth(page);
  await mockApi(page);
  const token = jwtFor(accountId, email);
  const session = {
    access_token: token,
    refresh_token: `test-refresh-token.${accountId}`,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: "bearer",
    user: { id: accountId, email },
  };
  const draftKey = `cabinet-dealz:designer-draft:v2:owner:acct-${numericId}`;
  await page.addInitScript(([sessionKey, sessionValue, key, draft]) => {
    window.localStorage.setItem(sessionKey, sessionValue);
    window.localStorage.setItem(key, draft);
    window.localStorage.setItem("cabinet-dealz:designer-draft:active:v2:owner", key);
  }, [SESSION_KEY, JSON.stringify(session), draftKey, JSON.stringify(draftFor(numericId))] as const);
}

async function openDesigner(page: Page) {
  await page.goto("/design", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="designer-root"]', { timeout: 45_000 });
  await page.waitForTimeout(1200);
}

async function save(page: Page, width: number) {
  if (width >= 1024) {
    await page.getByTestId("designer-save-design").click();
  } else {
    await page.locator('[data-testid="mobile-designer-top-actions"] button[title="Save design"]').click();
  }
}

test.describe("customer and staff design checks", () => {
  test.setTimeout(180_000);

  for (const [name, width, height] of VIEWPORTS) {
    test(`customer ${name} saves without plan check or a dishwasher-panel banner`, async ({ page }) => {
      mkdirSync(OUT_DIR, { recursive: true });
      await page.setViewportSize({ width, height });
      await prepare(page, "regular-customer", "customer@example.com", 9001);
      await openDesigner(page);
      await expect(page.getByTestId("design-check-panel")).toHaveCount(0);
      await expect(page.getByText(/needs a dishwasher panel/i)).toHaveCount(0);
      await page.screenshot({ path: `${OUT_DIR}/design-checks-customer-${name}.png` });
      await save(page, width);
      await expect(page.getByText("Plan check before saving")).toHaveCount(0);
      await expect(page.getByText(/Save kitchen design/i)).toBeVisible();
      await page.screenshot({ path: `${OUT_DIR}/design-checks-customer-${name}-save.png` });
    });

    test(`staff ${name} still gets the plan check, and no false dishwasher panel`, async ({ page }) => {
      mkdirSync(OUT_DIR, { recursive: true });
      await page.setViewportSize({ width, height });
      await prepare(page, "admin-tom", "7809tom@gmail.com", 7809);
      await openDesigner(page);
      await expect(page.getByTestId("design-check-panel")).toHaveCount(0);
      await expect(page.getByText(/needs a dishwasher panel/i)).toHaveCount(0);
      await page.screenshot({ path: `${OUT_DIR}/design-checks-staff-${name}.png` });
      await save(page, width);
      await expect(page.getByText("Plan check before saving")).toBeVisible();
      await page.screenshot({ path: `${OUT_DIR}/design-checks-staff-${name}-save.png` });
    });
  }
});
