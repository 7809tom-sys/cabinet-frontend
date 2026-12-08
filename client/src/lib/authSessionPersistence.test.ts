// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AUTH_STORAGE_KEY, createDurableAuthStorage } from "./supabaseAuthStorage";

/**
 * A signed-in designer stays signed in when the access token expires, including
 * when another tab is open. The failure this locks:
 *
 * sessionStorage gives a duplicated tab its own copy of the refresh token.
 * Supabase rotates that token on use and revokes the whole family if the old
 * one is presented again. The tab the person is designing in then has nothing
 * left to refresh with, and the UI treats that as a logout.
 *
 * One shared store (localStorage) means the second tab reads the rotated
 * token instead of presenting the old one.
 */

const SUPABASE_URL = "https://abcdefghijklmnop.supabase.co";

function storage(seed: Record<string, string> = {}) {
  const values = new Map(Object.entries(seed));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, String(value));
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

function jwt(sub: string, exp: number): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    sub,
    aud: "authenticated",
    role: "authenticated",
    exp,
  })}.c2ln`;
}

function userRecord() {
  return {
    id: "user-1",
    aud: "authenticated",
    role: "authenticated",
    email: "designer@example.com",
    app_metadata: { provider: "email" },
    user_metadata: { name: "Designer" },
    created_at: "2026-01-01T00:00:00Z",
  };
}

function sessionFor(refreshToken: string, expiresAt: number) {
  return {
    access_token: jwt("user-1", expiresAt),
    refresh_token: refreshToken,
    token_type: "bearer",
    expires_in: Math.max(1, expiresAt - Math.floor(Date.now() / 1000)),
    expires_at: expiresAt,
    user: userRecord(),
  };
}

function refreshResponse(refreshToken: string, accessExp: number) {
  return {
    access_token: jwt("user-1", accessExp),
    refresh_token: refreshToken,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: accessExp,
    user: userRecord(),
  };
}

const clients: SupabaseClient[] = [];

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.auth.dispose()));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function createTab(store: ReturnType<typeof storage>, autoRefreshToken = true): SupabaseClient {
  const client = createClient(SUPABASE_URL, "publishable-key", {
    auth: {
      storage: createDurableAuthStorage(store, null),
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken,
      detectSessionInUrl: false,
    },
  });
  clients.push(client);
  return client;
}

describe("a long session refreshes instead of signing out", () => {
  it("refreshes an access token that is inside the expiry window and keeps the new session", async () => {
    const now = Math.floor(Date.now() / 1000);
    const store = storage({
      [AUTH_STORAGE_KEY]: JSON.stringify(sessionFor("refresh-1", now + 30)),
    });
    let currentRefresh = "refresh-1";
    const presented: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("grant_type=refresh_token")) {
          const body = JSON.parse(String(init?.body ?? "{}")) as { refresh_token?: string };
          const presentedToken = body.refresh_token ?? "";
          presented.push(presentedToken);
          if (presentedToken !== currentRefresh) {
            return new Response(
              JSON.stringify({
                error: "invalid_grant",
                error_description: "Invalid Refresh Token",
                msg: "Invalid Refresh Token",
              }),
              { status: 400, headers: { "content-type": "application/json" } },
            );
          }
          currentRefresh = "refresh-2";
          return new Response(JSON.stringify(refreshResponse(currentRefresh, now + 3600)), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify(userRecord()), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }),
    );

    const designer = createTab(store);
    const { data, error } = await designer.auth.getSession();

    expect(error).toBeNull();
    expect(data.session?.refresh_token).toBe("refresh-2");
    expect(presented).toEqual(["refresh-1"]);
    const stored = JSON.parse(store.getItem(AUTH_STORAGE_KEY) ?? "{}") as { refresh_token?: string };
    expect(stored.refresh_token).toBe("refresh-2");

    // A second tab opened after the refresh reads the rotated token. It must
    // not present refresh-1, which is what used to revoke the family.
    const otherTab = createTab(store);
    const second = await otherTab.auth.getSession();
    expect(second.data.session?.refresh_token).toBe("refresh-2");
    expect(presented).toEqual(["refresh-1"]);
  });

  it("keeps a still-valid access token when a proactive refresh is rejected", async () => {
    const now = Math.floor(Date.now() / 1000);
    const store = storage({
      [AUTH_STORAGE_KEY]: JSON.stringify(sessionFor("refresh-1", now + 30)),
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("grant_type=refresh_token")) {
          return new Response(
            JSON.stringify({ error: "invalid_grant", error_description: "temporarily unavailable", msg: "temporarily unavailable" }),
            { status: 400, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(JSON.stringify(userRecord()), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }),
    );

    const designer = createTab(store);
    const { data } = await designer.auth.getSession();

    expect(data.session?.refresh_token).toBe("refresh-1");
    expect(store.getItem(AUTH_STORAGE_KEY)).toContain("refresh-1");
  });

  it("a copied session store is what signed the other tab out", async () => {
    const now = Math.floor(Date.now() / 1000);
    const original = storage({
      [AUTH_STORAGE_KEY]: JSON.stringify(sessionFor("refresh-1", now - 10)),
    });
    // What "Duplicate tab" used to do with sessionStorage: a second store that
    // holds the same refresh token, and will not see the first store's write.
    const duplicate = storage({
      [AUTH_STORAGE_KEY]: original.getItem(AUTH_STORAGE_KEY) ?? "",
    });
    let currentRefresh = "refresh-1";

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("grant_type=refresh_token")) {
          const body = JSON.parse(String(init?.body ?? "{}")) as { refresh_token?: string };
          if (body.refresh_token !== currentRefresh) {
            return new Response(
              JSON.stringify({
                error: "invalid_grant",
                error_description: "Invalid Refresh Token",
                msg: "Invalid Refresh Token",
              }),
              { status: 400, headers: { "content-type": "application/json" } },
            );
          }
          currentRefresh = "refresh-2";
          return new Response(JSON.stringify(refreshResponse(currentRefresh, now + 3600)), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify(userRecord()), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }),
    );

    const designer = createTab(original);
    expect((await designer.auth.getSession()).data.session?.refresh_token).toBe("refresh-2");

    const copiedTab = createTab(duplicate);
    const copied = await copiedTab.auth.getSession();

    expect(copied.data.session).toBeNull();
    expect(duplicate.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(JSON.parse(original.getItem(AUTH_STORAGE_KEY) ?? "{}").refresh_token).toBe("refresh-2");
  });
});
