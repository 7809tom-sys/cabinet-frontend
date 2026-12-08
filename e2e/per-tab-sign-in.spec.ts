/**
 * A signed-in person stays signed in across a new tab, a reload, and an
 * expired access token.
 *
 * The session lives in localStorage under one key. A second tab reads that
 * same record. When the access token is already expired, the app refreshes it
 * and the same person is still signed in. This drives the real sign-in form,
 * useAuth, and the tRPC client, with the API and Supabase auth mocked.
 */
import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { mockApi, mockSupabaseAuth } from "../client/src/testing/perTabApi";

const AFFILIATE = { email: "fcd@firstclass.example", password: "test-password", id: "affiliate-fcd" };

/** The Supabase storage key this app pins; the session lives under it. */
const SESSION_KEY = "cabinetdealz.auth.session.v1";

function accountIdForEmail(email: string): string | null {
  if (email === AFFILIATE.email) return AFFILIATE.id;
  return null;
}

/** Who is stored in the durable session. Null while the page is navigating. */
async function storedAccountId(page: Page): Promise<string | null> {
  try {
    return await page.evaluate((sessionKey) => {
      const raw = window.localStorage.getItem(sessionKey);
      if (!raw) return null;
      try {
        const session = JSON.parse(raw) as { access_token?: string };
        const parts = (session.access_token ?? "").split(".");
        if (parts.length !== 3) return null;
        const payload = JSON.parse(atob(parts[1]!.replace(/-/g, "+").replace(/_/g, "/"))) as { sub?: string };
        return payload.sub ?? null;
      } catch {
        return null;
      }
    }, SESSION_KEY);
  } catch {
    return null;
  }
}

function jwtFor(accountId: string, email: string): string {
  const b64 = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return [
    b64({ alg: "HS256", typ: "JWT" }),
    b64({ sub: accountId, email, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }),
    "c2ln",
  ].join(".");
}

/**
 * Answer the Supabase password grant, so submitting the real sign-in form in a
 * tab produces that tab's own session. A tab that asks for a different email
 * gets a different account and a different token.
 */
async function mockPasswordGrant(page: Page) {
  await page.route("**/auth/v1/token?grant_type=password", async (route) => {
    const body = JSON.parse(route.request().postData() ?? "{}") as { email?: string; password?: string };
    const accountId = body.email ? accountIdForEmail(body.email) : null;
    if (!accountId || body.password !== "test-password") {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "invalid_grant", error_description: "Invalid login credentials" }),
      });
      return;
    }
    const email = body.email!;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        access_token: jwtFor(accountId, email),
        token_type: "bearer",
        expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        refresh_token: `test-refresh-token.${accountId}`,
        user: {
          id: `supabase-${accountId}`,
          aud: "authenticated",
          role: "authenticated",
          email,
          app_metadata: { provider: "email" },
          user_metadata: { name: "First Class Affiliate" },
          created_at: "2026-01-01T00:00:00.000Z",
        },
      }),
    });
  });
}

async function prepare(page: Page) {
  // Playwright matches the most recently added route first, so the specific
  // password grant is registered last to win over the generic token route.
  const auth = await mockSupabaseAuth(page);
  const api = await mockApi(page);
  await mockPasswordGrant(page);
  return { ...api, ...auth };
}

/**
 * Wait until this tab has landed on a page under `pathPrefix`.
 *
 * Sign-in redirects through `/signin` → the destination → `?viewAs=`, so this
 * polls `page.url()` instead of waiting for one navigation to finish.
 */
async function waitForPath(page: Page, pathPrefix: RegExp) {
  await expect.poll(() => page.url(), { timeout: 30_000 }).toMatch(pathPrefix);
}
async function submitSignInForm(page: Page, credentials: { email: string; password: string }) {
  await page.goto("/signin");
  await page.getByLabel("Email", { exact: true }).fill(credentials.email);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  // Scope to the form: the header has its own "Sign In" link to this page.
  await page.locator('form:has(input#login-email)').getByRole("button", { name: "Sign In", exact: true }).click();
}

/** The affiliate dashboard only renders this once auth.me has a user. */
function signedInWorkspace(page: Page) {
  return page.getByRole("button", { name: "Design Workspace" });
}

test.describe("signed-in session persistence", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("a new tab, a reload, and an expired access token all stay signed in until sign-out", async ({ browser }) => {
    test.slow();
    const context: BrowserContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const designer = await context.newPage();
    const prepared = await prepare(designer);

    try {
      await submitSignInForm(designer, AFFILIATE);
      await waitForPath(designer, /\/affiliate/);
      await expect.poll(() => storedAccountId(designer), {
        message: "sign-in never wrote the durable session",
      }).toBe(AFFILIATE.id);
      await expect(signedInWorkspace(designer)).toBeVisible();

      const otherTab = await context.newPage();
      await prepare(otherTab);
      await otherTab.goto("/affiliate");
      await expect.poll(() => storedAccountId(otherTab), {
        message: "a new tab did not pick up the signed-in session",
      }).toBe(AFFILIATE.id);
      await expect(signedInWorkspace(otherTab)).toBeVisible();

      await designer.reload();
      await expect.poll(() => storedAccountId(designer), {
        message: "reload dropped the session",
      }).toBe(AFFILIATE.id);
      await expect(signedInWorkspace(designer)).toBeVisible();

      const refreshesBefore = prepared.refreshes.length;
      await designer.evaluate((key) => {
        const raw = window.localStorage.getItem(key);
        if (!raw) return;
        const session = JSON.parse(raw) as { expires_at?: number };
        session.expires_at = Math.floor(Date.now() / 1000) - 30;
        window.localStorage.setItem(key, JSON.stringify(session));
      }, SESSION_KEY);
      await designer.reload();
      await expect.poll(() => storedAccountId(designer), {
        message: "an expired access token signed the designer out instead of refreshing",
      }).toBe(AFFILIATE.id);
      await expect.poll(() => prepared.refreshes.length, {
        message: "the expired access token was not refreshed",
      }).toBeGreaterThan(refreshesBefore);
      await expect(signedInWorkspace(designer)).toBeVisible();

      await designer.locator('[data-sidebar="footer"] button').first().click();
      await designer.getByRole("menuitem", { name: "Sign out" }).click();
      await expect.poll(() => storedAccountId(designer)).toBeNull();
      await expect.poll(() => storedAccountId(otherTab), {
        message: "sign-out left the shared session in the other tab",
      }).toBeNull();
    } finally {
      await context.close();
    }
  });
});
