import type { Lang } from "@/lib/storefrontI18n";

const CHINESE_FONTS_ID = "cd-chinese-fonts";
const CHINESE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700&family=Noto+Serif+SC:wght@600;700&display=swap";

/**
 * Adds the Chinese fonts once, when Chinese is chosen. Their stylesheet alone
 * is over 600 KB, and in index.html it held up the first paint for everyone.
 */
export function ensureLanguageFonts(lang: Lang, doc: Document | undefined = typeof document === "undefined" ? undefined : document): void {
  if (lang !== "zh" || !doc || doc.getElementById(CHINESE_FONTS_ID)) return;
  const link = doc.createElement("link");
  link.id = CHINESE_FONTS_ID;
  link.rel = "stylesheet";
  link.href = CHINESE_FONTS_URL;
  doc.head.appendChild(link);
}
