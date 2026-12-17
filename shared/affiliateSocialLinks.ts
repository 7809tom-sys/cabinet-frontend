// Affiliate storefront social profiles.
// One JSON field on affiliates.socialLinks is the source of truth.
// facebookUrl and instagramUrl are mirrored for older Customize Store saves.
// Profile URLs and public handles only — never passwords or tokens.
//
// Affiliates paste whatever they have: a full link, a link with no https,
// an http link, a mobile share link, or an @username. Save and blur turn
// that into one public https link. Empty rows never become storefront icons.

export const AFFILIATE_SOCIAL_PLATFORMS = [
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "pinterest",
  "x",
  "linkedin",
  "houzz",
  "google_business",
  "yelp",
  "nextdoor",
  "custom",
] as const;

export type AffiliateSocialPlatform = (typeof AFFILIATE_SOCIAL_PLATFORMS)[number];

export type AffiliateSocialLink = {
  id: string;
  platform: AffiliateSocialPlatform;
  label: string;
  url: string;
  handle: string | null;
  enabled: boolean;
  sortOrder: number;
};

export type PublicAffiliateSocialLink = {
  platform: AffiliateSocialPlatform;
  label: string;
  url: string;
};

export const SOCIAL_PLATFORM_LABELS: Record<AffiliateSocialPlatform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
  pinterest: "Pinterest",
  x: "X",
  linkedin: "LinkedIn",
  houzz: "Houzz",
  google_business: "Google Business Profile",
  yelp: "Yelp",
  nextdoor: "Nextdoor",
  custom: "Custom",
};

/** Shown inside the single link box on each row. */
export const SOCIAL_LINK_PLACEHOLDERS: Record<AffiliateSocialPlatform, string> = {
  facebook: "facebook.com/yourpage or @yourpage",
  instagram: "instagram.com/yourname or @yourname",
  tiktok: "tiktok.com/@yourname or @yourname",
  youtube: "youtube.com/@yourchannel or @yourchannel",
  pinterest: "pinterest.com/yourname or @yourname",
  x: "x.com/yourname or @yourname",
  linkedin: "linkedin.com/in/yourname or @yourname",
  houzz: "houzz.com/pro/yourname",
  google_business: "Paste the link from Google Maps → Share → Copy link",
  yelp: "yelp.com/biz/your-business",
  nextdoor: "nextdoor.com/pages/your-business",
  custom: "yoursite.com/your-page",
};

export type SocialLinkHelp = {
  phone: [string, string, string];
  computer: [string, string, string];
};

/** Three plain steps for a phone and three for a computer, on every row. */
export const SOCIAL_LINK_HELP: Record<AffiliateSocialPlatform, SocialLinkHelp> = {
  facebook: {
    phone: [
      "Open the Facebook app and go to your page or profile.",
      "Tap Share, or the three dots, then tap Copy link.",
      "Paste it here. You can also type @yourpage.",
    ],
    computer: [
      "Open facebook.com and go to your page or profile.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here, or type facebook.com/yourpage.",
    ],
  },
  instagram: {
    phone: [
      "Open the Instagram app and go to your profile.",
      "Tap Share profile, then tap Copy link.",
      "Paste it here, or type @yourname.",
    ],
    computer: [
      "Open instagram.com and go to your profile.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here. instagram.com/yourname and @yourname both work.",
    ],
  },
  tiktok: {
    phone: [
      "Open the TikTok app and go to your profile.",
      "Tap the Share arrow, then tap Copy link.",
      "Paste it here, or type @yourname.",
    ],
    computer: [
      "Open tiktok.com and go to your profile.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here, or type @yourname.",
    ],
  },
  youtube: {
    phone: [
      "Open the YouTube app and go to your channel.",
      "Tap Share, then tap Copy link.",
      "Paste it here, or type @yourchannel.",
    ],
    computer: [
      "Open youtube.com and go to your channel.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here, or type @yourchannel.",
    ],
  },
  pinterest: {
    phone: [
      "Open the Pinterest app and go to your profile.",
      "Tap Share, then tap Copy link.",
      "Paste it here, or type @yourname.",
    ],
    computer: [
      "Open pinterest.com and go to your profile.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here, or type @yourname.",
    ],
  },
  x: {
    phone: [
      "Open the X app and go to your profile.",
      "Tap Share, then tap Copy link.",
      "Paste it here, or type @yourname.",
    ],
    computer: [
      "Open x.com and go to your profile.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here, or type @yourname.",
    ],
  },
  linkedin: {
    phone: [
      "Open the LinkedIn app and go to your profile or company page.",
      "Tap Share, or the three dots, then tap Copy link.",
      "Paste it here. For your personal profile you can also type @yourname.",
    ],
    computer: [
      "Open linkedin.com and go to your profile or company page.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here. A company page needs the full link.",
    ],
  },
  houzz: {
    phone: [
      "Open the Houzz app and go to your profile.",
      "Tap Share, then tap Copy link.",
      "Paste that link here.",
    ],
    computer: [
      "Open houzz.com and go to your profile.",
      "Click the address at the top of the browser and copy it.",
      "Paste that link here.",
    ],
  },
  google_business: {
    phone: [
      "Open the Google Maps app and find your business.",
      "Tap Share, then tap Copy link.",
      "Paste that link here. A link from the business dashboard will not open for customers.",
    ],
    computer: [
      "Open Google Maps in your browser and find your business.",
      "Click Share, then Copy link.",
      "Paste that link here. Skip any link that starts with business.google.com.",
    ],
  },
  yelp: {
    phone: [
      "Open the Yelp app and go to your business page.",
      "Tap Share, then tap Copy link.",
      "Paste that link here.",
    ],
    computer: [
      "Open yelp.com and go to your business page.",
      "Click the address at the top of the browser and copy it.",
      "Paste that link here.",
    ],
  },
  nextdoor: {
    phone: [
      "Open the Nextdoor app and go to your business page.",
      "Tap Share, then tap Copy link.",
      "Paste that link here.",
    ],
    computer: [
      "Open nextdoor.com and go to your business page.",
      "Click the address at the top of the browser and copy it.",
      "Paste that link here.",
    ],
  },
  custom: {
    phone: [
      "Open the page you want customers to see.",
      "Tap Share, then Copy link. If you do not see Share, copy the address from the browser.",
      "Paste it here, then add a short name for the icon.",
    ],
    computer: [
      "Open the page you want customers to see.",
      "Click the address at the top of the browser and copy it.",
      "Paste it here, then add a short name such as My website.",
    ],
  },
};

const PLATFORM_HOSTS: Record<Exclude<AffiliateSocialPlatform, "custom">, string[]> = {
  facebook: ["facebook.com", "fb.com", "fb.me"],
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
  pinterest: ["pinterest.com", "pin.it"],
  x: ["x.com", "twitter.com"],
  linkedin: ["linkedin.com", "lnkd.in"],
  houzz: ["houzz.com"],
  google_business: ["g.page", "maps.app.goo.gl", "goo.gl", "google.com", "share.google", "g.co"],
  yelp: ["yelp.com", "yelp.to"],
  nextdoor: ["nextdoor.com"],
};

/** @username or a single plain name maps to the public profile for these platforms. */
const HANDLE_PROFILE_URL: Partial<Record<AffiliateSocialPlatform, (handle: string) => string>> = {
  facebook: (handle) => `https://www.facebook.com/${handle}`,
  instagram: (handle) => `https://www.instagram.com/${handle}`,
  tiktok: (handle) => `https://www.tiktok.com/@${handle}`,
  youtube: (handle) => `https://www.youtube.com/@${handle}`,
  pinterest: (handle) => `https://www.pinterest.com/${handle}`,
  x: (handle) => `https://x.com/${handle}`,
  linkedin: (handle) => `https://www.linkedin.com/in/${handle}`,
};

const HANDLE_PATTERN = /^(?=.*[A-Za-z0-9])[A-Za-z0-9._-]{1,80}$/;
const SECRET_QUERY = /(?:^|[?&])(?:password|passwd|token|access_token|secret|auth)=/i;
const EMBED_MARKUP = /<\s*(?:script|iframe)\b/i;
const DANGEROUS_SCHEME = /^(?:javascript|data|vbscript):/i;
const MAX_LINK_LENGTH = 512;

export const SOCIAL_EMBED_CODE_MESSAGE =
  "That looks like widget code. Paste it in Plugins & Add-ons → Custom widget code instead.";

export const GOOGLE_DASHBOARD_LINK_MESSAGE =
  "That's the private Google Business dashboard, which customers can't open. Open Google Maps, tap Share, then Copy link, and paste that link here.";

const PUBLIC_LINK_ONLY = "We only need your public profile link.";

export function isAffiliateSocialPlatform(value: string): value is AffiliateSocialPlatform {
  return (AFFILIATE_SOCIAL_PLATFORMS as readonly string[]).includes(value);
}

export function normalizeSocialHandle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/^@+/, "");
  if (!trimmed) return null;
  if (!HANDLE_PATTERN.test(trimmed)) return null;
  return trimmed;
}

function hostMatches(host: string, domains: readonly string[]): boolean {
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function bareDomain(value: string): boolean {
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value);
}

function platformLinkMessage(platform: AffiliateSocialPlatform): string {
  if (platform === "google_business") {
    return "Use a Google Maps share link. Open Google Maps, tap Share, then Copy link.";
  }
  if (platform === "custom") return "Paste a public link, like yoursite.com/your-page.";
  return `Paste a ${SOCIAL_PLATFORM_LABELS[platform]} link, like ${SOCIAL_LINK_PLACEHOLDERS[platform]}.`;
}

function needsFullLinkMessage(platform: AffiliateSocialPlatform): string {
  const label = SOCIAL_PLATFORM_LABELS[platform];
  return `Paste your ${label} link. Open the app or website, tap Share, then Copy link, and paste it here.`;
}

function isPrivateGoogleDashboard(host: string): boolean {
  return host === "business.google.com" || host.endsWith(".business.google.com");
}

function isPublicGoogleShare(host: string, pathAndSearch: string): boolean {
  if (host === "g.page" || host.endsWith(".g.page")) return true;
  if (host === "maps.app.goo.gl" || host.endsWith(".maps.app.goo.gl")) return true;
  if (host === "maps.google.com" || host.endsWith(".maps.google.com")) return true;
  if (host === "share.google" || host.endsWith(".share.google")) return true;
  if ((host === "goo.gl" || host.endsWith(".goo.gl")) && pathAndSearch.includes("maps")) return true;
  if ((host === "google.com" || host.endsWith(".google.com")) && pathAndSearch.includes("/maps")) return true;
  if ((host === "g.co" || host.endsWith(".g.co")) && pathAndSearch.includes("/kgs")) return true;
  return false;
}

function hasPublicPath(parsed: URL): boolean {
  const path = parsed.pathname;
  return (path !== "" && path !== "/") || parsed.search.length > 1;
}

function validateHttpsUrl(
  platform: AffiliateSocialPlatform,
  candidate: string,
): { ok: true; url: string } | { ok: false; message: string } {
  let parsed: URL;
  try {
    let href = candidate.trim();
    if (href.startsWith("//")) href = `https:${href}`;
    else if (!/^[a-z][a-z0-9+.-]*:/i.test(href)) href = `https://${href}`;
    parsed = new URL(href);
  } catch {
    return { ok: false, message: platformLinkMessage(platform) };
  }
  if (parsed.protocol === "http:") parsed.protocol = "https:";
  if (parsed.protocol !== "https:") return { ok: false, message: PUBLIC_LINK_ONLY };
  if (parsed.username || parsed.password) return { ok: false, message: PUBLIC_LINK_ONLY };
  if (SECRET_QUERY.test(parsed.search) || SECRET_QUERY.test(parsed.hash)) {
    return { ok: false, message: PUBLIC_LINK_ONLY };
  }
  const url = parsed.toString();
  if (url.length > MAX_LINK_LENGTH) return { ok: false, message: "That link is too long." };
  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  if (platform === "google_business" && isPrivateGoogleDashboard(host)) {
    return { ok: false, message: GOOGLE_DASHBOARD_LINK_MESSAGE };
  }
  if (platform === "custom") {
    if (!host || host === "localhost" || host.endsWith(".localhost")) {
      return { ok: false, message: "Enter a public link customers can open." };
    }
    return { ok: true, url };
  }
  if (!hostMatches(host, PLATFORM_HOSTS[platform])) {
    return { ok: false, message: platformLinkMessage(platform) };
  }
  if (platform === "google_business") {
    const pathAndSearch = `${parsed.pathname}${parsed.search}`.toLowerCase();
    if (!isPublicGoogleShare(host, pathAndSearch)) {
      return { ok: false, message: "Use a Google Maps share link. Open Google Maps, tap Share, then Copy link." };
    }
  }
  if (!hasPublicPath(parsed)) return { ok: false, message: platformLinkMessage(platform) };
  return { ok: true, url };
}

export function validateSocialProfileUrl(
  platform: AffiliateSocialPlatform,
  raw: string,
): { ok: true; url: string } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, message: "Enter the public profile link." };
  if (EMBED_MARKUP.test(trimmed)) return { ok: false, message: SOCIAL_EMBED_CODE_MESSAGE };
  if (trimmed.length > MAX_LINK_LENGTH) return { ok: false, message: "That link is too long." };
  if (DANGEROUS_SCHEME.test(trimmed)) return { ok: false, message: PUBLIC_LINK_ONLY };

  const explicitHandle = trimmed.startsWith("@");
  const handleBody = trimmed.replace(/^@+/, "");
  const looksLikeHandle = !/^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    && !trimmed.startsWith("//")
    && !/[/?#\s]/.test(trimmed)
    && (explicitHandle || (HANDLE_PATTERN.test(handleBody) && !bareDomain(handleBody)));

  if (looksLikeHandle || explicitHandle) {
    if (!HANDLE_PATTERN.test(handleBody)) {
      return { ok: false, message: "Use letters, numbers, dots, dashes, or underscores, or paste the full link." };
    }
    const build = HANDLE_PROFILE_URL[platform];
    if (!build) return { ok: false, message: needsFullLinkMessage(platform) };
    return validateHttpsUrl(platform, build(handleBody));
  }

  return validateHttpsUrl(platform, trimmed);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function readStoredSocialLinks(stored: unknown): AffiliateSocialLink[] | null {
  if (stored == null || stored === "") return null;
  if (typeof stored === "string") {
    try {
      return readStoredSocialLinks(JSON.parse(stored));
    } catch {
      return null;
    }
  }
  if (!Array.isArray(stored)) return null;
  const links: AffiliateSocialLink[] = [];
  stored.forEach((entry, index) => {
    const row = asRecord(entry);
    if (!row || typeof row.platform !== "string" || !isAffiliateSocialPlatform(row.platform)) return;
    const checked = typeof row.url === "string" ? validateSocialProfileUrl(row.platform, row.url) : { ok: false as const, message: "" };
    if (!checked.ok) return;
    const label = typeof row.label === "string" && row.label.trim()
      ? row.label.trim().slice(0, 40)
      : SOCIAL_PLATFORM_LABELS[row.platform];
    links.push({
      id: typeof row.id === "string" && /^[A-Za-z0-9:_-]{1,64}$/.test(row.id) ? row.id : `${row.platform}-${index}`,
      platform: row.platform,
      label,
      url: checked.url,
      handle: normalizeSocialHandle(row.handle),
      enabled: row.enabled !== false,
      sortOrder: typeof row.sortOrder === "number" && Number.isFinite(row.sortOrder) ? row.sortOrder : index,
    });
  });
  return links.sort((a, b) => a.sortOrder - b.sortOrder);
}

function legacyLink(platform: "facebook" | "instagram", url: string | null | undefined, sortOrder: number): AffiliateSocialLink | null {
  if (!url) return null;
  const checked = validateSocialProfileUrl(platform, url);
  if (!checked.ok) return null;
  return {
    id: `legacy-${platform}`,
    platform,
    label: SOCIAL_PLATFORM_LABELS[platform],
    url: checked.url,
    handle: null,
    enabled: true,
    sortOrder,
  };
}

export function socialLinksFromLegacy(legacy?: {
  facebookUrl?: string | null;
  instagramUrl?: string | null;
}): AffiliateSocialLink[] {
  return [
    legacyLink("facebook", legacy?.facebookUrl, 0),
    legacyLink("instagram", legacy?.instagramUrl, 1),
  ].filter((link): link is AffiliateSocialLink => Boolean(link));
}

export function publicSocialLinks(
  stored: unknown,
  legacy?: { facebookUrl?: string | null; instagramUrl?: string | null },
): PublicAffiliateSocialLink[] {
  const storedLinks = readStoredSocialLinks(stored);
  const source = storedLinks ?? socialLinksFromLegacy(legacy);
  const seen = new Set<string>();
  return source
    .filter((link) => link.enabled && link.url.trim().length > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((link) => {
      try {
        if (new URL(link.url).protocol !== "https:") return false;
      } catch {
        return false;
      }
      const key = `${link.platform}:${link.url}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((link) => ({ platform: link.platform, label: link.label, url: link.url }));
}

export function legacySocialColumns(links: AffiliateSocialLink[]): { facebookUrl: string | null; instagramUrl: string | null } {
  const facebook = links.find((link) => link.platform === "facebook" && link.enabled);
  const instagram = links.find((link) => link.platform === "instagram" && link.enabled);
  return {
    facebookUrl: facebook?.url ?? null,
    instagramUrl: instagram?.url ?? null,
  };
}

export function editorSocialLinks(
  stored: unknown,
  legacy?: { facebookUrl?: string | null; instagramUrl?: string | null },
): AffiliateSocialLink[] {
  const storedLinks = readStoredSocialLinks(stored);
  const base = storedLinks ?? socialLinksFromLegacy(legacy);
  const missing = AFFILIATE_SOCIAL_PLATFORMS.filter(
    (platform) => platform !== "custom" && !base.some((link) => link.platform === platform),
  ).map((platform, index) => ({
    id: `platform:${platform}`,
    platform,
    label: SOCIAL_PLATFORM_LABELS[platform],
    url: "",
    handle: null,
    enabled: true,
    sortOrder: base.length + index,
  }));
  return [...base, ...missing];
}

export type SocialLinkDraft = {
  id?: string;
  platform: AffiliateSocialPlatform;
  label?: string;
  url?: string;
  handle?: string | null;
  enabled?: boolean;
};

export type SocialLinkDraftIssue = {
  index: number;
  message: string;
};

/**
 * Check every row on its own. Valid rows are returned ready to save.
 * Invalid rows stay in `issues` with the same index as the draft list.
 * Blank rows are skipped so an empty box never publishes an icon.
 */
export function reviewSocialLinkDrafts(drafts: SocialLinkDraft[]): {
  links: AffiliateSocialLink[];
  issues: SocialLinkDraftIssue[];
} {
  if (drafts.length > 24) {
    return { links: [], issues: [{ index: 0, message: "Save up to 24 profile links." }] };
  }
  const links: AffiliateSocialLink[] = [];
  const issues: SocialLinkDraftIssue[] = [];
  const ids = new Set<string>();
  drafts.forEach((draft, index) => {
    const urlText = (draft.url ?? "").trim();
    const handleText = typeof draft.handle === "string" ? draft.handle.trim() : "";
    const handle = normalizeSocialHandle(draft.handle);
    if (!urlText && !handleText) return;
    const candidate = urlText || handle || "";
    if (!candidate) {
      issues.push({
        index,
        message: "Use letters, numbers, dots, dashes, or underscores, or paste the full link.",
      });
      return;
    }
    const checked = validateSocialProfileUrl(draft.platform, candidate);
    if (!checked.ok) {
      issues.push({ index, message: checked.message });
      return;
    }
    const fallbackLabel = SOCIAL_PLATFORM_LABELS[draft.platform];
    const label = (draft.label ?? "").trim();
    if (draft.platform === "custom" && (!label || label.toLowerCase() === fallbackLabel.toLowerCase())) {
      issues.push({ index, message: "Add a short name for this icon, like My website." });
      return;
    }
    if (handleText && !handle) {
      issues.push({
        index,
        message: "Use letters, numbers, dots, dashes, or underscores, or paste the full link.",
      });
      return;
    }
    let id = draft.id && /^[A-Za-z0-9:_-]{1,64}$/.test(draft.id) ? draft.id : `link-${index}`;
    while (ids.has(id)) id = `${id}-${index}`;
    ids.add(id);
    links.push({
      id,
      platform: draft.platform,
      label: (label || fallbackLabel).slice(0, 40),
      url: checked.url,
      handle,
      enabled: draft.enabled !== false,
      sortOrder: links.length,
    });
  });
  return { links, issues };
}

export function sanitizeSocialLinkDrafts(drafts: SocialLinkDraft[]): { ok: true; links: AffiliateSocialLink[] } | { ok: false; message: string } {
  const review = reviewSocialLinkDrafts(drafts);
  if (review.issues.length) return { ok: false, message: review.issues[0].message };
  return { ok: true, links: review.links };
}

export function mergeLegacySocialColumns(
  stored: unknown,
  next: { facebookUrl?: string | null; instagramUrl?: string | null },
  previous?: { facebookUrl?: string | null; instagramUrl?: string | null },
): AffiliateSocialLink[] {
  const storedLinks = readStoredSocialLinks(stored);
  const base = (storedLinks ?? socialLinksFromLegacy(previous ?? next)).filter(
    (link) => link.platform !== "facebook" && link.platform !== "instagram",
  );
  const facebook = legacyLink("facebook", next.facebookUrl, 0);
  const instagram = legacyLink("instagram", next.instagramUrl, 1);
  const merged = [...(facebook ? [facebook] : []), ...(instagram ? [instagram] : []), ...base];
  return merged.map((link, index) => ({ ...link, sortOrder: index }));
}
