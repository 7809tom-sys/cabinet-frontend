/**
 * Match Pelican flooring trim to a plank or tile by the flooring line name.
 *
 * Live catalog rows are named like "Aveline 20mil Vinyl Flooring" and
 * "Aveline T-Molding". `surfaces.matchingFlooringAccessories` currently returns
 * only a narrow exact-family subset, so the storefront matches every Moldings
 * & Trim row whose name starts with the same line. Universal primed-pine
 * baseboards and shoe molding are offered on every flooring plank/tile page.
 */

import { isFlooringMouldingsAndTrim } from "@shared/catalogCategorySpelling";
import { surfaceRole } from "@/lib/pelican";

export const FLOORING_TRIM_TYPE_ORDER = [
  "T-Molding",
  "Reducer",
  "Quarter Round",
  "Stair Nose",
  "End Cap",
  "Multi-Functional Molding",
  "Baseboard",
  "Shoe Molding",
  "Other trim",
] as const;

export type FlooringTrimType = (typeof FLOORING_TRIM_TYPE_ORDER)[number];

export type FlooringTrimCatalogRow = {
  id: number;
  name?: string | null;
  pelicanCode?: string | null;
  slug?: string | null;
  category?: string | null;
  subCategory?: string | null;
  size?: string | null;
  imageUrl?: string | null;
  sellPrice?: number | null;
  isActive?: boolean | null;
};

const UNIVERSAL_TRIM = /\b(?:primed pine baseboard|shoe molding)\b/i;

export function isFlooringPlankOrTileProduct(product: {
  category?: string | null;
  subCategory?: string | null;
  name?: string | null;
} | null | undefined): boolean {
  if (!product) return false;
  return surfaceRole(product) === "flooring";
}

/** First token of the catalog name: "Aveline 20mil Vinyl Flooring" → "aveline". */
export function flooringLineName(name: string | null | undefined): string {
  const token = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return token.toLowerCase();
}

export function isUniversalFlooringTrim(row: Pick<FlooringTrimCatalogRow, "name" | "pelicanCode">): boolean {
  const identity = `${row.name ?? ""} ${row.pelicanCode ?? ""}`;
  return UNIVERSAL_TRIM.test(identity);
}

export function flooringTrimType(name: string | null | undefined): FlooringTrimType {
  const value = (name ?? "").toLowerCase();
  if (/\bt-?molding\b/.test(value)) return "T-Molding";
  if (/\breducer\b/.test(value)) return "Reducer";
  if (/\bquarter round\b/.test(value)) return "Quarter Round";
  if (/\bstair nose\b/.test(value)) return "Stair Nose";
  if (/\bend cap\b/.test(value)) return "End Cap";
  if (/\bmulti-?functional molding\b/.test(value)) return "Multi-Functional Molding";
  if (/\bbaseboard\b/.test(value)) return "Baseboard";
  if (/\bshoe molding\b/.test(value)) return "Shoe Molding";
  return "Other trim";
}

export function isFlooringTrimRow(row: FlooringTrimCatalogRow | null | undefined): boolean {
  if (!row) return false;
  if (row.isActive === false) return false;
  if ((row.category ?? "").trim() !== "Flooring") return false;
  return isFlooringMouldingsAndTrim(row.subCategory) || isUniversalFlooringTrim(row);
}

function trimMatchesFlooringLine(
  floor: Pick<FlooringTrimCatalogRow, "name">,
  trim: FlooringTrimCatalogRow,
): boolean {
  if (isUniversalFlooringTrim(trim)) return true;
  const line = flooringLineName(floor.name);
  if (!line) return false;
  const trimName = (trim.name ?? "").trim().toLowerCase();
  const trimCode = (trim.pelicanCode ?? "").trim().toLowerCase();
  return trimName === line
    || trimName.startsWith(`${line} `)
    || trimCode === line
    || trimCode.startsWith(`${line} `);
}

/**
 * Every active matching trim for this flooring line, plus universal baseboard
 * and shoe molding. Prices stay whatever the catalog row already carries.
 */
export function matchingFlooringTrimForProduct<T extends FlooringTrimCatalogRow>(
  floor: Pick<FlooringTrimCatalogRow, "id" | "name" | "category" | "subCategory"> | null | undefined,
  catalog: readonly T[],
): T[] {
  if (!floor || !isFlooringPlankOrTileProduct(floor)) return [];
  const matched = catalog.filter((row) => {
    if (row.id === floor.id) return false;
    if (!isFlooringTrimRow(row)) return false;
    return trimMatchesFlooringLine(floor, row);
  });
  const rank = (row: T) => {
    const typeIndex = FLOORING_TRIM_TYPE_ORDER.indexOf(flooringTrimType(row.name));
    return typeIndex < 0 ? FLOORING_TRIM_TYPE_ORDER.length : typeIndex;
  };
  return [...matched].sort((a, b) => {
    const byType = rank(a) - rank(b);
    if (byType !== 0) return byType;
    return (a.name ?? "").localeCompare(b.name ?? "");
  });
}

export function groupMatchingFlooringTrim<T extends FlooringTrimCatalogRow>(
  rows: readonly T[],
): Array<{ type: FlooringTrimType; items: T[] }> {
  const groups = new Map<FlooringTrimType, T[]>();
  for (const row of rows) {
    const type = flooringTrimType(row.name);
    const list = groups.get(type) ?? [];
    list.push(row);
    groups.set(type, list);
  }
  return FLOORING_TRIM_TYPE_ORDER
    .filter((type) => (groups.get(type)?.length ?? 0) > 0)
    .map((type) => ({ type, items: groups.get(type)! }));
}
