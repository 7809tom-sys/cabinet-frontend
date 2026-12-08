// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_STORAGE_KEY,
  adoptExistingAuthSession,
  authStorageKeys,
  browserLocalStorage,
  createDurableAuthStorage,
  legacySharedAuthStorageKeys,
  projectRefFromSupabaseUrl,
  releaseRoomForAuthSession,
} from "./supabaseAuthStorage";

/**
 * The session has to outlive a reload, a new tab, and a duplicated tab.
 * sessionStorage cannot do that: a duplicate copies the refresh token, and the
 * second refresh revokes the whole sign-in.
 */

const SUPABASE_URL = "https://abcdefghijklmnop.supabase.co";

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("durable auth storage", () => {
  it("keeps a stable, app-owned storage key", () => {
    expect(AUTH_STORAGE_KEY).toBe("cabinetdealz.auth.session.v1");
    expect(authStorageKeys()).toEqual([AUTH_STORAGE_KEY, `${AUTH_STORAGE_KEY}-user`]);
  });

  it("writes the session to localStorage, which every tab of this browser can read", () => {
    const storage = createDurableAuthStorage(window.localStorage, window.sessionStorage);

    storage.setItem(AUTH_STORAGE_KEY, "session-json");

    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBe("session-json");
    expect(window.sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBe("session-json");

    storage.removeItem(AUTH_STORAGE_KEY);
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it("reads a session that only exists in sessionStorage, then promotes the next write", () => {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, "from-this-tab");
    const storage = createDurableAuthStorage(window.localStorage, window.sessionStorage);

    expect(storage.getItem(AUTH_STORAGE_KEY)).toBe("from-this-tab");

    storage.setItem(AUTH_STORAGE_KEY, "rotated");

    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBe("rotated");
    expect(window.sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it("falls back to memory when both browser stores are missing", () => {
    const storage = createDurableAuthStorage(null, null);

    expect(() => storage.setItem(AUTH_STORAGE_KEY, "x")).not.toThrow();
    expect(storage.getItem(AUTH_STORAGE_KEY)).toBe("x");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("makes room by dropping crash drafts when localStorage is full, and keeps the live draft", () => {
    window.localStorage.setItem("design-draft", "the open kitchen");
    window.localStorage.setItem("design-draft::crashed", "x".repeat(50));
    const local = {
      getItem: (key: string) => window.localStorage.getItem(key),
      setItem: (key: string, value: string) => {
        if (key === AUTH_STORAGE_KEY && window.localStorage.getItem("design-draft::crashed")) {
          const error = new Error("quota");
          error.name = "QuotaExceededError";
          throw error;
        }
        window.localStorage.setItem(key, value);
      },
      removeItem: (key: string) => window.localStorage.removeItem(key),
      get length() {
        return window.localStorage.length;
      },
      key: (index: number) => window.localStorage.key(index),
    };
    const storage = createDurableAuthStorage(local, window.sessionStorage);

    storage.setItem(AUTH_STORAGE_KEY, "rotated-session");

    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBe("rotated-session");
    expect(window.localStorage.getItem("design-draft")).toBe("the open kitchen");
    expect(window.localStorage.getItem("design-draft::crashed")).toBeNull();
    expect(releaseRoomForAuthSession(local)).toBe(0);
  });

  it("reports no browser localStorage instead of throwing when it is blocked", () => {
    const blocked = vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new Error("blocked by policy");
    });

    expect(browserLocalStorage()).toBeNull();
    blocked.mockRestore();
  });
});

describe("adopting an older session", () => {
  it("derives the project-ref keys the default supabase-js client used", () => {
    expect(projectRefFromSupabaseUrl(SUPABASE_URL)).toBe("abcdefghijklmnop");
    expect(projectRefFromSupabaseUrl("not a url")).toBeNull();
    expect(projectRefFromSupabaseUrl(undefined)).toBeNull();
    expect(legacySharedAuthStorageKeys(SUPABASE_URL)).toEqual([
      "sb-abcdefghijklmnop-auth-token",
      "sb-abcdefghijklmnop-auth-token-user",
    ]);
  });

  it("moves a per-tab sessionStorage session into localStorage and deletes the copy", () => {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, '{"refresh_token":"live"}');
    window.localStorage.setItem("unrelated", "keep me");

    const adopted = adoptExistingAuthSession(SUPABASE_URL, window.localStorage, window.sessionStorage);

    expect(adopted).toContain("session");
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBe('{"refresh_token":"live"}');
    expect(window.sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(window.localStorage.getItem("unrelated")).toBe("keep me");
  });

  it("does not let a second tab's sessionStorage overwrite a session already adopted", () => {
    window.localStorage.setItem(AUTH_STORAGE_KEY, '{"refresh_token":"first-tab"}');
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, '{"refresh_token":"second-tab"}');

    adoptExistingAuthSession(SUPABASE_URL, window.localStorage, window.sessionStorage);

    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBe('{"refresh_token":"first-tab"}');
    expect(window.sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it("adopts the legacy sb- key once and then removes it", () => {
    window.localStorage.setItem("sb-abcdefghijklmnop-auth-token", '{"refresh_token":"old"}');
    window.localStorage.setItem("sb-abcdefghijklmnop-auth-token-user", '{"user":{"id":1}}');

    const adopted = adoptExistingAuthSession(SUPABASE_URL, window.localStorage, window.sessionStorage);

    expect(adopted).toEqual(expect.arrayContaining(["legacy", "legacy-user"]));
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBe('{"refresh_token":"old"}');
    expect(window.localStorage.getItem(`${AUTH_STORAGE_KEY}-user`)).toBe('{"user":{"id":1}}');
    expect(window.localStorage.getItem("sb-abcdefghijklmnop-auth-token")).toBeNull();
    expect(window.localStorage.getItem("sb-abcdefghijklmnop-auth-token-user")).toBeNull();
  });

  it("leaves another project's legacy key alone when this project's ref does not match", () => {
    window.localStorage.setItem("sb-otherproject-auth-token", '{"refresh_token":"theirs"}');

    expect(adoptExistingAuthSession(SUPABASE_URL, window.localStorage, window.sessionStorage)).toEqual([]);
    expect(window.localStorage.getItem("sb-otherproject-auth-token")).toBe('{"refresh_token":"theirs"}');
  });

  it("keeps the sessionStorage copy when localStorage cannot accept it", () => {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, '{"refresh_token":"only-copy"}');
    const blocked = {
      getItem: () => null,
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => undefined,
    };

    expect(adoptExistingAuthSession(SUPABASE_URL, blocked, window.sessionStorage)).toEqual([]);
    expect(window.sessionStorage.getItem(AUTH_STORAGE_KEY)).toBe('{"refresh_token":"only-copy"}');
  });
});
