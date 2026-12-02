import { verifiedPelicanBathroomFixtureProfile } from "@/lib/pelicanBathroomFixtureProfiles";
import {
  verifiedPelicanFaucetProfile,
  verifiedPelicanPotFillerProfile,
  verifiedPelicanSinkProfile,
} from "@/lib/pelicanFixtureProfiles";
import { isPelicanVanityFaucetSku, isPelicanVanitySinkSku } from "@shared/pelicanBathroomFixtures";

/**
 * Admin Pelican Catalog tabs. Membership is an exact category + subcategory
 * pair. Nothing here reads a product name, description, or SKU.
 *
 * The pricing category (`pelican_products.category`) stays the markup key.
 * Kitchen vs bathroom vs tub is the subcategory, so a sell price does not move
 * when a row is filed onto a tab.
 */
export const PELICAN_SUBCATEGORY = {
  kitchenFaucets: "Kitchen Faucets",
  kitchenSinks: "Kitchen Sinks",
  bathroomSinks: "Bathroom Sinks",
  bathroomFaucets: "Bathroom Faucets",
  bathtubs: "Bathtubs",
} as const;

export type PelicanFixtureSubcategory = (typeof PELICAN_SUBCATEGORY)[keyof typeof PELICAN_SUBCATEGORY];

export type PelicanAdminCatalogTabId =
  | "all"
  | "kitchen-faucets"
  | "kitchen-sinks"
  | "bathroom-sinks"
  | "bathroom-faucets"
  | "bathtubs"
  | "other";

export const PELICAN_ADMIN_CATALOG_TABS: readonly { id: PelicanAdminCatalogTabId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "kitchen-faucets", label: "Kitchen Faucets" },
  { id: "kitchen-sinks", label: "Kitchen Sinks" },
  { id: "bathroom-sinks", label: "Bathroom Sinks" },
  { id: "bathroom-faucets", label: "Bathroom Faucets" },
  { id: "bathtubs", label: "Bathtubs" },
  { id: "other", label: "Other" },
];

export type PelicanCatalogCategoryRow = {
  pelicanCode?: string | null;
  category?: string | null;
  subCategory?: string | null;
};

const SINK_FAUCET_CATEGORY = "Sinks & Faucets";
const SHOWER_BATH_CATEGORY = "Shower & Bath";
const TILE_CATEGORY = "Tile & Mosaic";

function trimmed(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/**
 * The tab a stored row belongs on. `other` is every product that is not an
 * exact member of one fixture tab, including glass doors, accessories, tile,
 * and any row whose subcategory is still the shared legacy bucket.
 */
export function pelicanAdminCatalogTab(row: PelicanCatalogCategoryRow): Exclude<PelicanAdminCatalogTabId, "all"> {
  const category = trimmed(row.category);
  const subCategory = trimmed(row.subCategory);
  if (category === SINK_FAUCET_CATEGORY && subCategory === PELICAN_SUBCATEGORY.kitchenFaucets) return "kitchen-faucets";
  if (category === SINK_FAUCET_CATEGORY && subCategory === PELICAN_SUBCATEGORY.kitchenSinks) return "kitchen-sinks";
  if (
    subCategory === PELICAN_SUBCATEGORY.bathroomSinks
    && (category === SINK_FAUCET_CATEGORY || category === TILE_CATEGORY)
  ) return "bathroom-sinks";
  if (category === SINK_FAUCET_CATEGORY && subCategory === PELICAN_SUBCATEGORY.bathroomFaucets) return "bathroom-faucets";
  if (
    subCategory === PELICAN_SUBCATEGORY.bathtubs
    && (category === SINK_FAUCET_CATEGORY || category === SHOWER_BATH_CATEGORY)
  ) return "bathtubs";
  // The four verified kitchen pot fillers are a kitchen-program faucet even
  // while the stored subcategory is still the shared "Faucets" bucket.
  if (category === SINK_FAUCET_CATEGORY && verifiedPelicanPotFillerProfile(trimmed(row.pelicanCode))) {
    return "kitchen-faucets";
  }
  return "other";
}

export function productMatchesAdminCatalogTab(row: PelicanCatalogCategoryRow, tab: PelicanAdminCatalogTabId): boolean {
  if (tab === "all") return true;
  return pelicanAdminCatalogTab(row) === tab;
}

export function countAdminCatalogTabs(rows: readonly PelicanCatalogCategoryRow[]): Record<PelicanAdminCatalogTabId, number> {
  const counts: Record<PelicanAdminCatalogTabId, number> = {
    all: rows.length,
    "kitchen-faucets": 0,
    "kitchen-sinks": 0,
    "bathroom-sinks": 0,
    "bathroom-faucets": 0,
    bathtubs: 0,
    other: 0,
  };
  for (const row of rows) counts[pelicanAdminCatalogTab(row)] += 1;
  return counts;
}

/**
 * Cast-iron kitchen sinks Pelican's own row text files under subcategory
 * "Faucets". The codes are exact; the description is not scanned for other rows.
 * Recorded in `bathroomTabClassification` from the source sheets.
 */
export const DOCUMENTED_CAST_IRON_KITCHEN_SINK_SKUS = [
  "PL-CI6004 White",
  "PL-CI6008 White",
  "PL-CI6012 White",
] as const;

/**
 * Bathroom faucets that are in the live catalog and on the Bathroom Designer
 * faucet list, and that have no vanity-faucet specification entry yet.
 */
const ADDITIONAL_BATHROOM_FAUCET_SKUS = new Set([
  "PL-8114 BN",
  "PL-8114 CHR",
  "PL-8164 BN",
  "PL-8303 BN",
  "PL-8303 CHR",
]);

const CAST_IRON_KITCHEN_SINKS = new Set<string>(DOCUMENTED_CAST_IRON_KITCHEN_SINK_SKUS);

export type ExactFixtureSubcategory = {
  subCategory: PelicanFixtureSubcategory;
  /** Pricing category that must stay put. Null when any current category is acceptable. */
  pricingCategory: string | null;
  reason: string;
};

/**
 * The subcategory a row should carry, from a verified SKU profile or an exact
 * code list. Returns null when the row is not one of those identities.
 * Name and description are ignored.
 */
export function exactPelicanFixtureSubcategory(row: { pelicanCode?: string | null }): ExactFixtureSubcategory | null {
  const code = trimmed(row.pelicanCode);
  if (!code) return null;

  const bathroom = verifiedPelicanBathroomFixtureProfile(code);
  if (bathroom?.kind === "freestanding-tub" || bathroom?.kind === "alcove-tub") {
    return {
      subCategory: PELICAN_SUBCATEGORY.bathtubs,
      pricingCategory: null,
      reason: `Verified ${bathroom.kind} profile for ${bathroom.pelicanCode}. Pricing category stays unchanged.`,
    };
  }
  if (bathroom?.kind === "floor-tub-filler") {
    return {
      subCategory: PELICAN_SUBCATEGORY.bathroomFaucets,
      pricingCategory: SINK_FAUCET_CATEGORY,
      reason: "Verified floor-mounted tub filler. It is a bathroom faucet, not a bathtub and not a kitchen faucet.",
    };
  }
  if (
    bathroom?.kind === "shower-door"
    || bathroom?.kind === "tub-door"
    || bathroom?.kind === "shower-wall"
    || bathroom?.kind === "shower-pan"
  ) {
    return null;
  }

  if (isPelicanVanitySinkSku(code) || verifiedPelicanSinkProfile(code)?.vanityMount || verifiedPelicanSinkProfile(code)?.vanityKind) {
    return {
      subCategory: PELICAN_SUBCATEGORY.bathroomSinks,
      pricingCategory: null,
      reason: "Verified vanity basin or integrated vanity top. Pricing category stays unchanged.",
    };
  }
  if (isPelicanVanityFaucetSku(code) || verifiedPelicanFaucetProfile(code)?.vanity || ADDITIONAL_BATHROOM_FAUCET_SKUS.has(code)) {
    return {
      subCategory: PELICAN_SUBCATEGORY.bathroomFaucets,
      pricingCategory: SINK_FAUCET_CATEGORY,
      reason: "Verified bathroom vanity faucet, or an exact additional bathroom-faucet SKU.",
    };
  }
  if (CAST_IRON_KITCHEN_SINKS.has(code)) {
    return {
      subCategory: PELICAN_SUBCATEGORY.kitchenSinks,
      pricingCategory: SINK_FAUCET_CATEGORY,
      reason: "Exact cast-iron kitchen sink SKU stored under Faucets. The source row is a drop-in kitchen sink.",
    };
  }
  const faucet = verifiedPelicanFaucetProfile(code);
  if (faucet && !faucet.vanity) {
    return {
      subCategory: PELICAN_SUBCATEGORY.kitchenFaucets,
      pricingCategory: SINK_FAUCET_CATEGORY,
      reason: `Verified kitchen faucet profile ${faucet.pelicanCode}.`,
    };
  }
  const sink = verifiedPelicanSinkProfile(code);
  if (sink && !sink.vanityMount && !sink.vanityKind) {
    return {
      subCategory: PELICAN_SUBCATEGORY.kitchenSinks,
      pricingCategory: SINK_FAUCET_CATEGORY,
      reason: `Verified kitchen sink profile ${sink.pelicanCode}.`,
    };
  }
  if (verifiedPelicanPotFillerProfile(code)) {
    return {
      subCategory: PELICAN_SUBCATEGORY.kitchenFaucets,
      pricingCategory: SINK_FAUCET_CATEGORY,
      reason: "Verified kitchen pot filler. These four SKUs belong to the kitchen faucet program.",
    };
  }
  return null;
}

const SHARED_FIXTURE_SUBCATEGORIES = new Set(["Faucets", "Sinks"]);
const UNVERIFIED_TUB_TEXT = /\b(?:soaking tub|skirted bathtub|alcove (?:left|right)-handed drain bathtub)\b/i;
const TUB_DRAIN_TEXT = /\b(?:tub drain|drain kit|drain and stopper)\b/i;

export type PelicanCategoryAuditRow = {
  sku: string;
  name: string;
  currentCategory: string;
  correctCategory: string;
  reason: string;
};

export type PelicanCategoryAuditInput = {
  pelicanCode?: string | null;
  name?: string | null;
  description?: string | null;
  category?: string | null;
  subCategory?: string | null;
};

function currentCategoryLabel(row: PelicanCategoryAuditInput): string {
  const category = trimmed(row.category) || "(blank)";
  const subCategory = trimmed(row.subCategory);
  return subCategory ? `${category} / ${subCategory}` : category;
}

/**
 * One CSV row for a product whose stored subcategory is wrong, or that sits in
 * a shared faucet/sink bucket with no verified identity. Description text is
 * used only to flag an unverified tub for review. It never assigns a category.
 */
export function pelicanCategoryAuditRow(row: PelicanCategoryAuditInput): PelicanCategoryAuditRow | null {
  const sku = trimmed(row.pelicanCode);
  const name = trimmed(row.name) || sku;
  const currentCategory = currentCategoryLabel(row);
  const proposed = exactPelicanFixtureSubcategory(row);
  const subCategory = trimmed(row.subCategory);
  if (proposed) {
    if (subCategory === proposed.subCategory) return null;
    if (proposed.pricingCategory && trimmed(row.category) !== proposed.pricingCategory) {
      return {
        sku,
        name,
        currentCategory,
        correctCategory: "needs review",
        reason: `${proposed.reason} The stored pricing category is ${trimmed(row.category) || "(blank)"}, so the subcategory was not changed.`,
      };
    }
    return {
      sku,
      name,
      currentCategory,
      correctCategory: proposed.subCategory,
      reason: proposed.reason,
    };
  }
  if (SHARED_FIXTURE_SUBCATEGORIES.has(subCategory)) {
    return {
      sku,
      name,
      currentCategory,
      correctCategory: "needs review",
      reason: "Shared Faucets or Sinks subcategory does not say kitchen or bathroom, and no verified profile covers this SKU.",
    };
  }
  const description = `${row.name ?? ""} ${row.description ?? ""}`;
  if (subCategory === "Sink & Faucet Accessories" && UNVERIFIED_TUB_TEXT.test(description) && !TUB_DRAIN_TEXT.test(description)) {
    return {
      sku,
      name,
      currentCategory,
      correctCategory: "needs review",
      reason: "Source text names a soaking or skirted bathtub, but this SKU has no verified tub profile. Left in place rather than guessed.",
    };
  }
  return null;
}

export type DesignerAuditLike = {
  totals: {
    configured: number;
    paletteReady: number;
    evidenceComplete: number;
  };
  roles: Array<{ role: string; configured: number; paletteReady: number }>;
  blockers: Array<{ reason: string; count: number }>;
  rows: Array<{
    category?: string | null;
    subCategory?: string | null;
    role?: string | null;
    paletteReady?: boolean;
    evidenceComplete?: boolean;
    blockers?: string[];
  }>;
};

/** The evidence audit for one admin tab. `all` returns the server report unchanged. */
export function scopeDesignerAudit<T extends DesignerAuditLike>(audit: T, tab: PelicanAdminCatalogTabId): T {
  if (tab === "all") return audit;
  const rows = audit.rows.filter((row) => pelicanAdminCatalogTab(row) === tab);
  const roles = new Map<string, { configured: number; paletteReady: number }>();
  const blockers = new Map<string, number>();
  for (const row of rows) {
    const role = row.role ?? "unsupported";
    const value = roles.get(role) ?? { configured: 0, paletteReady: 0 };
    value.configured += 1;
    if (row.paletteReady) value.paletteReady += 1;
    roles.set(role, value);
    for (const blocker of row.blockers ?? []) blockers.set(blocker, (blockers.get(blocker) ?? 0) + 1);
  }
  return {
    ...audit,
    totals: {
      ...audit.totals,
      configured: rows.length,
      paletteReady: rows.filter((row) => row.paletteReady).length,
      evidenceComplete: rows.filter((row) => row.evidenceComplete).length,
    },
    roles: Array.from(roles, ([role, value]) => ({ role, ...value })).sort((left, right) => left.role.localeCompare(right.role)),
    blockers: Array.from(blockers, ([reason, count]) => ({ reason, count })).sort((left, right) => right.count - left.count || left.reason.localeCompare(right.reason)),
    rows,
  } as T;
}
