import { useCallback } from "react";
import { useLanguageOptional } from "@/contexts/LanguageContext";
import { zhCopy, zhProductText } from "@/lib/i18n/zhCopy";

/**
 * Returns a memoized translator for literal English copy in public storefront
 * components. It is intentionally separate from `t(key)`: keyed strings keep
 * using the shared SITE_STRINGS dictionary, while this hook covers legacy JSX
 * and mixed English/Chinese phrases where no dictionary key exists.
 *
 * For English and Spanish the input is returned unchanged, so existing copy
 * and CMS overrides keep working. Components rendered alone in tests (without
 * the global provider) fall back to English instead of throwing.
 */
export function useZhCopy() {
  const ctx = useLanguageOptional();
  const lang = ctx?.lang ?? "en";
  const copy = useCallback((text: string) => zhCopy(text, lang), [lang]);
  const product = useCallback(
    (text: string | null | undefined) => zhProductText(text, lang),
    [lang]
  );
  return { copy, product, lang };
}
