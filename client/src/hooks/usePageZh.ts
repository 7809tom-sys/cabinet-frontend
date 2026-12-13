import { useCallback } from "react";
import { useLanguageOptional } from "@/contexts/LanguageContext";

/**
 * Page-local Chinese translator for long-tail public pages that have not been
 * moved into the shared SITE_STRINGS dictionary yet.
 *
 * Pass a page-owned English -> Chinese map. English and Spanish receive the
 * original text unchanged. Components rendered without a LanguageProvider in
 * tests fall back to English.
 */
export function usePageZh(map: Record<string, string>) {
  const ctx = useLanguageOptional();
  const lang = ctx?.lang ?? "en";
  return useCallback(
    (text: string) => {
      if (lang !== "zh" || !text) return text;
      return map[text] ?? text;
    },
    [lang, map]
  );
}
