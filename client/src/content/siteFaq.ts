import siteFaq from "./siteFaq.json";
import siteFaqZh from "./siteFaq.zh.json";
import type { Lang } from "@/lib/storefrontI18n";

export type FaqLink = { label: string; href: string };

export type FaqEntry = {
  question: string;
  answer: string;
  links?: FaqLink[];
};

export type FaqSection = {
  id: string;
  title: string;
  entries: FaqEntry[];
};

export type FaqSeo = {
  title: string;
  description: string;
  canonical: string;
  h1: string;
  intro: string;
};

export const FAQ_SEO = {
  title: siteFaq.title,
  description: siteFaq.description,
  canonical: siteFaq.canonical,
  h1: siteFaq.h1,
  intro: siteFaq.intro,
} as const;

export const FAQ_SECTIONS: readonly FaqSection[] = siteFaq.sections;

/** Flattened question list, in page order, for JSON-LD and tests. */
export const FAQ_ENTRIES: readonly FaqEntry[] = FAQ_SECTIONS.flatMap(
  (section) => section.entries,
);

const FAQ_SEO_ZH: FaqSeo = {
  title: siteFaqZh.title,
  description: siteFaqZh.description,
  canonical: siteFaqZh.canonical,
  h1: siteFaqZh.h1,
  intro: siteFaqZh.intro,
};

const FAQ_SECTIONS_ZH: readonly FaqSection[] = siteFaqZh.sections;

/** Language-aware FAQ content. English remains the source of truth. */
export function getFaqSeo(lang: Lang | string): FaqSeo {
  return lang === "zh" ? FAQ_SEO_ZH : FAQ_SEO;
}

export function getFaqSections(lang: Lang | string): readonly FaqSection[] {
  return lang === "zh" ? FAQ_SECTIONS_ZH : FAQ_SECTIONS;
}

export function getFaqEntries(lang: Lang | string): readonly FaqEntry[] {
  return getFaqSections(lang).flatMap((section) => section.entries);
}

export function answerWithLinks(entry: FaqEntry, origin = "https://www.oldguyscabinetry.com"): string {
  if (!entry.links?.length) return entry.answer;
  const seen = new Set<string>();
  const extras: string[] = [];
  for (const link of entry.links) {
    const href = link.href.startsWith("http") ? link.href : `${origin}${link.href}`;
    if (seen.has(href)) continue;
    seen.add(href);
    extras.push(`${link.label}: ${href}`);
  }
  return extras.length ? `${entry.answer} ${extras.join(" ")}` : entry.answer;
}

export function buildFaqPageJsonLd(
  origin = "https://www.oldguyscabinetry.com",
  lang: Lang | string = "en",
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: getFaqEntries(lang).map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: answerWithLinks(entry, origin),
      },
    })),
  };
}
