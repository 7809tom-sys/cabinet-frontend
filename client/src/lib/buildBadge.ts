/**
 * Temporary production diagnostic: a small build stamp in the bottom-left
 * corner, so a broken deploy or a stale tab can be identified from a
 * screenshot. Shown to admins only (App.tsx AdminBuildBadge); visitors and
 * other signed-in users never see it. Unrelated to the stale-build recovery
 * in staleChunkReload.ts, which runs for everyone.
 */
export const BUILD_ID = "2026-12-04T01:30Z";

const BADGE_ID = "cd-build-badge";

export function installBuildBadge() {
  try {
    if (document.getElementById(BADGE_ID)) return;
    const badge = document.createElement("div");
    badge.id = BADGE_ID;
    badge.textContent = `build ${BUILD_ID}`;
    badge.style.cssText =
      "position:fixed;left:8px;bottom:8px;z-index:2147483647;background:rgba(17,24,39,.75);" +
      "color:#fff;font:11px/1.2 monospace;padding:3px 6px;border-radius:4px;pointer-events:none;opacity:.8";
    document.body.appendChild(badge);
  } catch {
    /* diagnostics must never break the app */
  }
}

export function removeBuildBadge() {
  try {
    document.getElementById(BADGE_ID)?.remove();
  } catch {
    /* diagnostics must never break the app */
  }
}
