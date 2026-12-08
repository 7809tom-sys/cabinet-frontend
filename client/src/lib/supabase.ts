import { createClient } from "@supabase/supabase-js";
import { adoptExistingAuthSession, AUTH_STORAGE_KEY, createDurableAuthStorage } from "./supabaseAuthStorage";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!supabaseUrl || !supabaseKey) {
  // createClient() throws on missing values, which would blank the entire site.
  // Keep the public pages working and make the misconfiguration obvious instead.
  console.error(
    "[Supabase] VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY are not set; sign-in is unavailable."
  );
}

// Move a session saved by an older build (per-tab sessionStorage, or the
// default `sb-<ref>-auth-token` localStorage key) into the durable key before
// the client reads it. Doing this first means a reload after this deploy does
// not sign anyone out, and it does not leave a second refresh token behind.
adoptExistingAuthSession(supabaseUrl);

/**
 * One signed-in session per browser, kept until the person signs out.
 *
 * The session lives in localStorage (`AUTH_STORAGE_KEY`). persistSession and
 * autoRefreshToken stay on: supabase-js refreshes the access token before it
 * expires and writes the rotated refresh token back to that same record.
 * Every tab reads that record, so a refresh in one tab does not invalidate
 * the others. The BroadcastChannel the library opens on this key stays open
 * so a sign-out or a completed refresh is visible to the other tabs.
 *
 * `signOut({ scope: "local" })` still ends only this browser. Other devices
 * keep their own refresh tokens. The API still requires a valid Supabase
 * access token on each request; nothing here extends a token the server has
 * rejected.
 */
export const supabase = createClient(
  supabaseUrl || "http://localhost:54321",
  supabaseKey || "supabase-key-not-configured",
  {
    auth: {
      storage: createDurableAuthStorage(),
      storageKey: AUTH_STORAGE_KEY,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
