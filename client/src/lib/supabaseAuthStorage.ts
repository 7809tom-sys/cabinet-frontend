import type { SupportedStorage } from "@supabase/supabase-js";

/**
 * Where supabase-js keeps the signed-in session.
 *
 * One browser profile has one session, in `localStorage`, until the person
 * signs out. A reload, a new tab, a duplicated tab, and coming back after the
 * laptop slept all read the same record. The access token still expires (the
 * server decides that); the refresh token stored here is what gets a new one.
 *
 * This used to be `sessionStorage` under the same key, with the cross-tab
 * channel closed. That isolated two accounts in two tabs, and it also signed
 * people out in the middle of a design:
 *   - a new tab starts with an empty sessionStorage, so it looks logged out
 *   - duplicating a tab copies the refresh token, and Supabase rotates refresh
 *     tokens. The second copy's refresh is rejected and the whole token family
 *     is revoked, which signs out the tab they were designing in
 *   - a backgrounded phone tab can lose sessionStorage when the OS discards it
 *
 * The library's BroadcastChannel stays open. It is how another tab hears
 * `SIGNED_OUT` / `TOKEN_REFRESHED`. The tokens themselves sync because every
 * tab reads this one localStorage record on each `getSession()`.
 */
export const AUTH_STORAGE_KEY = "cabinetdealz.auth.session.v1";

/** supabase-js also splits the cached user out under `<key>-user`. */
const LEGACY_KEY_SUFFIXES = ["", "-user"] as const;

/** Crash-recovery copies of a design. Safe to drop when the session cannot be saved. */
const CRASH_DRAFT_SUFFIX = "::crashed";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type ListableStorage = StorageLike & {
  readonly length?: number;
  key?: (index: number) => string | null;
};

/** Project ref from `https://<ref>.supabase.co`; null when it is not a URL. */
export function projectRefFromSupabaseUrl(supabaseUrl: string | undefined): string | null {
  const raw = (supabaseUrl ?? "").trim();
  if (!raw) return null;
  try {
    const ref = new URL(raw).hostname.split(".")[0];
    return ref || null;
  } catch {
    return null;
  }
}

/**
 * Keys the default supabase-js client used for this project. Adopted into
 * `AUTH_STORAGE_KEY` once, then removed so a second refresh token is not left
 * behind.
 */
export function legacySharedAuthStorageKeys(supabaseUrl: string | undefined): string[] {
  const ref = projectRefFromSupabaseUrl(supabaseUrl);
  if (!ref) return [];
  return LEGACY_KEY_SUFFIXES.map((suffix) => `sb-${ref}-auth-token${suffix}`);
}

export function authStorageKeys(): readonly string[] {
  return [AUTH_STORAGE_KEY, `${AUTH_STORAGE_KEY}-user`];
}

function memoryStorage(): StorageLike {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, String(value));
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
}

function probeStorage(store: Storage | null | undefined, label: string): StorageLike | null {
  if (!store) return null;
  try {
    const probe = `${AUTH_STORAGE_KEY}.probe.${label}`;
    store.setItem(probe, "1");
    store.removeItem(probe);
    return store;
  } catch {
    return null;
  }
}

/** `window.localStorage` when a real write succeeds. */
export function browserLocalStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return probeStorage(window.localStorage, "local");
  } catch {
    return null;
  }
}

/** `window.sessionStorage` when a real write succeeds. Used only as a fallback. */
export function browserSessionStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return probeStorage(window.sessionStorage, "session");
  } catch {
    return null;
  }
}

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const code = "code" in error ? Number(error.code) : NaN;
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED" || code === 22 || code === 1014;
}

/**
 * Drop crash-recovery copies so the small auth record can be written. The
 * live design draft is not touched. Returns how many keys were removed.
 */
export function releaseRoomForAuthSession(storage: ListableStorage | null): number {
  if (!storage || typeof storage.length !== "number" || typeof storage.key !== "function") return 0;
  const doomed: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.endsWith(CRASH_DRAFT_SUFFIX)) doomed.push(key);
  }
  for (const key of doomed) {
    try {
      storage.removeItem(key);
    } catch {
      // Keep going; a locked key should not block the others.
    }
  }
  return doomed.length;
}

function readItem(storage: StorageLike | null, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeItem(storage: StorageLike | null, key: string, value: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch (error) {
    if (isQuotaError(error)) {
      releaseRoomForAuthSession(storage);
      try {
        storage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

/**
 * Copy a session left in sessionStorage (the previous per-tab store) or under
 * the old `sb-<ref>-auth-token` key into the durable key. An existing durable
 * record wins, so a second tab cannot overwrite the session the first tab
 * already adopted. The copies are removed only after a successful write, so a
 * full disk cannot delete the only remaining refresh token.
 *
 * Returns the source labels it adopted (`session`, `legacy`).
 */
export function adoptExistingAuthSession(
  supabaseUrl: string | undefined,
  local: StorageLike | null = browserLocalStorage(),
  session: StorageLike | null = browserSessionStorage(),
): string[] {
  const adopted: string[] = [];
  if (!local) return adopted;

  for (const key of authStorageKeys()) {
    if (readItem(local, key) == null) {
      const fromSession = readItem(session, key);
      if (fromSession != null && writeItem(local, key, fromSession)) {
        adopted.push(key === AUTH_STORAGE_KEY ? "session" : "session-user");
      }
    }
    // A per-tab copy of the same refresh token is what got the family revoked.
    // Drop it once the durable record exists. If the copy is the only copy
    // (the durable write failed), leave it.
    if (readItem(local, key) != null) {
      try {
        session?.removeItem(key);
      } catch {
        // The durable copy is already in place.
      }
    }
  }

  const [legacySession, legacyUser] = legacySharedAuthStorageKeys(supabaseUrl);
  if (legacySession && readItem(local, AUTH_STORAGE_KEY) == null) {
    const old = readItem(local, legacySession);
    if (old != null && writeItem(local, AUTH_STORAGE_KEY, old)) adopted.push("legacy");
  }
  if (legacyUser && readItem(local, `${AUTH_STORAGE_KEY}-user`) == null) {
    const oldUser = readItem(local, legacyUser);
    if (oldUser != null && writeItem(local, `${AUTH_STORAGE_KEY}-user`, oldUser)) adopted.push("legacy-user");
  }
  for (const key of [legacySession, legacyUser]) {
    if (!key) continue;
    const durable = key === legacyUser ? `${AUTH_STORAGE_KEY}-user` : AUTH_STORAGE_KEY;
    if (readItem(local, durable) == null && readItem(local, key) != null) continue;
    try {
      local.removeItem(key);
    } catch {
      // A leftover legacy key is unused; the client reads AUTH_STORAGE_KEY only.
    }
  }
  return adopted;
}

/**
 * Durable storage adapter for supabase-js.
 *
 * Writes go to localStorage. sessionStorage is read only when that is the only
 * place a session still lives (private mode that blocks localStorage, or a
 * quota failure after the crash drafts were cleared). A successful local write
 * deletes the sessionStorage copy so two refresh tokens cannot exist.
 */
export function createDurableAuthStorage(
  local: StorageLike | null = browserLocalStorage(),
  session: StorageLike | null = browserSessionStorage(),
): SupportedStorage {
  const primary = local ?? session ?? memoryStorage();
  const secondary = local ? session : null;
  return {
    getItem(key) {
      return readItem(primary, key) ?? readItem(secondary, key);
    },
    setItem(key, value) {
      const written = writeItem(primary, key, value);
      if (written) {
        if (secondary && secondary !== primary) {
          try {
            secondary.removeItem(key);
          } catch {
            // The durable copy is the one that will be read first.
          }
        }
        return;
      }
      // The durable slot could not take the rotated token. Keep it in the
      // fallback, and only then drop the stale durable copy so the next read
      // does not refresh with the old token (that reuse revokes the family).
      if (secondary && writeItem(secondary, key, value)) {
        try {
          primary.removeItem(key);
        } catch {
          // The fallback holds the new token. getItem reads the durable slot
          // first, so a stale durable value would hide it; a failed remove
          // leaves that risk, which is still better than deleting both.
        }
        return;
      }
      throw new Error("Auth session could not be saved");
    },
    removeItem(key) {
      try {
        primary.removeItem(key);
      } catch {
        // Keep clearing the fallback.
      }
      try {
        secondary?.removeItem(key);
      } catch {
        // Nothing left to clear.
      }
    },
  };
}
