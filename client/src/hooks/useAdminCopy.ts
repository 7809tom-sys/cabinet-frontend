import { useCallback } from "react";
import { useLanguageOptional } from "@/contexts/LanguageContext";
import { translateAdminCopy } from "@/lib/i18n/adminCopy";
import { getAdminRuntimeLang } from "@/lib/i18n/adminLang";

/**
 * Translate admin UI chrome. English source strings are the dictionary keys,
 * matching the literal-copy pattern already used for Chinese storefront text,
 * with Spanish and Chinese tables beside them. Unknown strings — document
 * titles, customer names, filenames, supplier records — pass through unchanged.
 *
 * Tests that render admin panels without LanguageProvider keep seeing English.
 */
export function useAdminCopy() {
  const ctx = useLanguageOptional();
  const lang = ctx?.lang ?? getAdminRuntimeLang();
  const tx = useCallback(
    (text: string, vars?: Record<string, string | number | null | undefined>) => translateAdminCopy(text, lang, vars),
    [lang],
  );
  return { tx, lang };
}

/** Non-hook translator for admin helpers rendered under the language provider. */
export function adminTx(text: string, vars?: Record<string, string | number | null | undefined>) {
  return translateAdminCopy(text, getAdminRuntimeLang(), vars);
}
