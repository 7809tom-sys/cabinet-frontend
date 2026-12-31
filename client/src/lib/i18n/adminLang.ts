import { readInitialLang, type Lang } from "@/lib/storefrontI18n";

// Kept in sync by LanguageProvider so admin helpers that are not hooks can
// translate during the same render as a language switch.
let runtimeLang: Lang = typeof window === "undefined" ? "en" : readInitialLang();

export function setAdminRuntimeLang(lang: Lang) {
  runtimeLang = lang;
}

export function getAdminRuntimeLang(): Lang {
  return runtimeLang;
}
