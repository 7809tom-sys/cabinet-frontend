import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The session has to stay in the shared localStorage record, with refresh
 * left on and the cross-tab channel left open.
 *
 * Putting it back in sessionStorage (or closing the BroadcastChannel while
 * two tabs can still hold the same refresh token) is what signed people out
 * in the middle of a design: a new tab started empty, and a duplicated tab
 * refreshed a copied refresh token, which revoked the whole family.
 */

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

const supabaseClientFile = path.join(repoRoot, "client", "src", "lib", "supabase.ts");
const supabaseClientSource = stripComments(readFileSync(supabaseClientFile, "utf8"));

describe("Supabase client keeps one durable session", () => {
  it("finds the Supabase client, so this scan cannot pass vacuously", () => {
    expect(readFileSync(supabaseClientFile, "utf8")).toContain("createClient(");
  });

  it("stores the auth session in localStorage through the durable adapter", () => {
    expect(supabaseClientSource).toContain("storage: createDurableAuthStorage()");
    expect(supabaseClientSource).not.toContain("createPerTabAuthStorage");
    expect(supabaseClientSource).not.toContain("detachCrossTabAuthBroadcast");
  });

  it("passes an explicit, app-owned storageKey", () => {
    expect(supabaseClientSource).toMatch(/storageKey:\s*AUTH_STORAGE_KEY/);
  });

  it("persists the session and refreshes the access token", () => {
    expect(supabaseClientSource).toContain("persistSession: true");
    expect(supabaseClientSource).toContain("autoRefreshToken: true");
  });

  it("adopts an older session instead of deleting it on startup", () => {
    expect(supabaseClientSource).toContain("adoptExistingAuthSession(");
    expect(supabaseClientSource).not.toContain("removeLegacySharedAuthSession(");
  });
});
