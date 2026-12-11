/**
 * Where an affiliate's published embed snippet (chat, reviews, booking) may
 * appear, and how it is sealed. The ONE place for both decisions.
 *
 * A store path is /store/<slug>/<section>/... ; the section decides.
 *  - EXCLUDED: pages that hold a signed-in person's work, customer details,
 *    money or account data. No embed, ever.
 *  - ALLOWED: public shop pages.
 *  - Anything else (a new section nobody classified, a non-store page): no
 *    embed. The route test fails until a new store section is put in a list.
 */
export const EMBED_EXCLUDED_STORE_SECTIONS = [
  "design", // the Designer, including /design/session/:token
  "3d", // shared 3D room previews of a customer's design
  "cart",
  "checkout", // including /checkout/success and /checkout/cancelled
  "order", // quotes and /order/new
  "account",
  "signin",
  "admin", // store admin alias
  "affiliate", // store dashboard alias (CRM lives behind it)
  "crm",
  "portal",
  "dashboard",
] as const;

export const EMBED_ALLOWED_STORE_SECTIONS = [
  "", // store home
  "bundles",
  "catalog",
  "closet",
  "family",
  "hardware",
  "kitchens",
  "styles",
  "surfaces",
] as const;

/**
 * The sealed frame's sandbox. Scripts, popups and forms only.
 * NEVER allow-same-origin: with it the snippet would share our origin and could
 * read the sign-in session, storage and page. NEVER allow-top-navigation: the
 * snippet must not be able to send the whole page elsewhere. Popups opened
 * from the frame inherit this sandbox (no allow-popups-to-escape-sandbox).
 */
export const STORE_EMBED_SANDBOX = "allow-scripts allow-popups allow-forms";

const STORE_PATH = /^\/store\/[^/]+(?:\/([^/?#]*))?/;

export function storeEmbedSection(pathname: string): string | null {
  const match = STORE_PATH.exec(pathname || "");
  if (!match) return null;
  let section = match[1] ?? "";
  try {
    section = decodeURIComponent(section);
  } catch {
    return null;
  }
  return section.toLowerCase();
}

export function storeEmbedAllowedOnPath(pathname: string): boolean {
  const section = storeEmbedSection(pathname);
  if (section == null) return false;
  if ((EMBED_EXCLUDED_STORE_SECTIONS as readonly string[]).includes(section)) return false;
  return (EMBED_ALLOWED_STORE_SECTIONS as readonly string[]).includes(section);
}

/**
 * The document the sealed frame loads. The snippet is the body as-is: it runs,
 * but in its own blank origin. No referrer, so the frame's requests do not
 * carry our page address; links open in a new tab instead of inside the frame.
 */
export function storeEmbedFrameDocument(snippet: string): string {
  return [
    "<!doctype html><html><head><meta charset=\"utf-8\">",
    "<meta name=\"referrer\" content=\"no-referrer\">",
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">",
    "<base target=\"_blank\">",
    "<style>html,body{margin:0;background:transparent}</style>",
    "</head><body>",
    snippet,
    "</body></html>",
  ].join("");
}
