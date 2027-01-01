// Admin UI chrome for EN / ES / ZH.
//
// English source strings are the keys, the same literal-copy pattern as
// zhCopy.ts, because the admin screens were written as English JSX. Spanish
// and Chinese tables sit beside those keys. A missing entry falls back to the
// English source so a new label never renders blank.
//
// Do not put document titles, customer names, filenames, or supplier records
// in these tables. Brand and product names that stay in English are omitted
// on purpose and pass through.

import type { Lang } from "@/lib/storefrontI18n";

type CopyTable = Record<string, string>;

// The two tables are the largest text in the site (about 690 KB before
// compression) and English visitors never need them, so each one is fetched
// only when its language is chosen. Until it arrives the English source shows.
const loaders: Record<string, () => Promise<CopyTable>> = {
  es: () => import("./adminCopy.es").then((m) => m.ADMIN_COPY_ES),
  zh: () => import("./adminCopy.zh").then((m) => m.ADMIN_COPY_ZH),
};
const tables: Record<string, CopyTable | undefined> = {};

/** Fetches a language's admin table. True when it was added by this call. */
export async function loadAdminCopy(lang: Lang | string): Promise<boolean> {
  const load = loaders[lang];
  if (!load || tables[lang]) return false;
  try {
    tables[lang] = await load();
    return true;
  } catch {
    return false; // English stays on screen; the next switch tries again.
  }
}

export function translateAdminCopy(
  text: string,
  lang: Lang | string,
  vars?: Record<string, string | number | null | undefined>,
): string {
  if (!text) return text;
  const leading = text.match(/^\s*/)?.[0] ?? "";
  const trailing = text.match(/\s*$/)?.[0] ?? "";
  const key = text.trim();
  let out = tables[lang]?.[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      out = out.replace(new RegExp(`\\{${name}\\}`, "g"), String(value));
    }
  }
  return `${leading}${out}${trailing}`;
}
