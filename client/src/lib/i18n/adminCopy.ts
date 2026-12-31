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
import { ADMIN_COPY_ES } from "./adminCopy.es";
import { ADMIN_COPY_ZH } from "./adminCopy.zh";

export function translateAdminCopy(
  text: string,
  lang: Lang | string,
  vars?: Record<string, string | number | null | undefined>,
): string {
  if (!text) return text;
  const leading = text.match(/^\s*/)?.[0] ?? "";
  const trailing = text.match(/\s*$/)?.[0] ?? "";
  const key = text.trim();
  let out = key;
  if (lang === "zh") out = ADMIN_COPY_ZH[key] ?? key;
  else if (lang === "es") out = ADMIN_COPY_ES[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      out = out.replace(new RegExp(`\\{${name}\\}`, "g"), String(value));
    }
  }
  return `${leading}${out}${trailing}`;
}

export function adminCopyTables() {
  return { es: ADMIN_COPY_ES, zh: ADMIN_COPY_ZH };
}
