/**
 * Kitchen base eligibility (Tom, voice, Dec 1 and Dec 16 2026).
 *
 * "When you make an island, never use vanities. You've been using vanities for
 * the island." Auto Design is kitchen-only, so a bathroom vanity row (VSD48,
 * VS36, V3321DL, 3VDB24, VKD36, ...) is never a kitchen cabinet. The diagnosis on
 * Dec 1 found the island picked VSD48 because it was the only 48 in base in the
 * line and the island filled largest-first from every base width in the pool.
 *
 * This module is the one predicate every kitchen picker shares. It never edits
 * a catalog row and never renames a SKU: it only decides which rows are allowed.
 */

export type KitchenEligibilityRow = {
  masterCode?: string | null;
  description?: string | null;
  category?: string | null;
  subCategory?: string | null;
  placement?: string | null;
  placementType?: string | null;
  width?: number | string | null;
  depth?: number | string | null;
  height?: number | string | null;
  isCornerCabinet?: boolean | null;
};

const VANITY_TEXT = /\bvanit(?:y|ies)\b|\bbath(?:room)?\b|\blavatory\b/i;
/** Vanity master codes, used only when a row carries no category to go by. */
const VANITY_CODE = /^(?:ADA-?)?(?:VSD\d|VS\d|VDB\d|[23]VDB\d|VKD\d|V\d{3,})/i;

function numeric(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** True for any bathroom vanity row, by category/sub-category/description, or by code when uncategorised. */
export function isVanityCabinetRow(row: KitchenEligibilityRow): boolean {
  if (/vanity/i.test(row.placement ?? "") || /vanity/i.test(row.placementType ?? "")) return true;
  const text = (row.category ?? "") + " " + (row.subCategory ?? "") + " " + (row.description ?? "");
  if (VANITY_TEXT.test(text)) return true;
  const hasCategory = Boolean((row.category ?? "").trim());
  return !hasCategory && VANITY_CODE.test((row.masterCode ?? "").trim());
}

/** Drops every vanity row; the order of the rest is unchanged. */
export function withoutVanityRows<T extends KitchenEligibilityRow>(rows: readonly T[]): T[] {
  return rows.filter((row) => !isVanityCabinetRow(row));
}

function placementOf(row: KitchenEligibilityRow): string {
  return (row.placement ?? row.placementType ?? "base").toLowerCase();
}

function haystack(row: KitchenEligibilityRow): string {
  return ((row.masterCode ?? "") + " " + (row.description ?? "") + " " + (row.subCategory ?? "")).toLowerCase();
}

/**
 * A plain kitchen base that may stand in an island run: base placement, not a
 * vanity, not a filler/panel, not a corner/blind/lazy-susan, not a sink base or
 * a range-top base, standard base depth (20-30 in) and counter height (30-36 in).
 */
export function isKitchenIslandBaseRow(row: KitchenEligibilityRow): boolean {
  if (placementOf(row) !== "base") return false;
  if (isVanityCabinetRow(row)) return false;
  if (row.isCornerCabinet === true) return false;
  const hay = haystack(row);
  const code = (row.masterCode ?? "").toUpperCase();
  if (/\bfiller\b|\bscribe\b|\bpanel\b|\bskin\b|molding|moulding|toe kick|valance|\bfront\b/.test(hay)) return false;
  if (/corner|lazy|susan|blind|easy reach|diagonal/.test(hay)) return false;
  if (/\bsink\b|farmhouse|apron/.test(hay) || /^(?:SB|FSB|ADA-?SB)\d/.test(code)) return false;
  if (/^RB[23]DB/.test(code.replace(/[\s_-]/g, ""))) return false;
  if (/appliance|microwave|oven|dishwasher|wine|beverage|refrigerator/.test(hay)) return false;
  const width = numeric(row.width);
  if (width == null || width < 9) return false;
  const depth = numeric(row.depth);
  if (depth != null && (depth < 20 || depth > 30)) return false;
  const height = numeric(row.height);
  if (height != null && (height < 30 || height > 36)) return false;
  return true;
}

/**
 * Fixed kitchen ranking at one width, never price and never pool order:
 * plain door base (B##) first, then drawer bases (3DB/2DB/DB##), then the rest,
 * alphabetical within a rank so the pick is stable.
 */
export function islandBaseRank(row: KitchenEligibilityRow): number {
  const code = (row.masterCode ?? "").toUpperCase().replace(/[\s_]/g, "");
  if (/^B-?\d+$/.test(code)) return 0;
  if (/^(?:3DB|2DB|DB|4DB)-?\d+$/.test(code)) return 1;
  return 2;
}

/** The kitchen island row to seat at one width, or null when the line sells none. */
export function pickKitchenIslandBase<T extends KitchenEligibilityRow>(rows: readonly T[], widthIn: number): T | null {
  const matches = rows
    .filter((row) => isKitchenIslandBaseRow(row) && Math.abs((numeric(row.width) ?? 0) - widthIn) < 0.01)
    .sort((a, b) => islandBaseRank(a) - islandBaseRank(b) || String(a.masterCode ?? "").localeCompare(String(b.masterCode ?? "")));
  return matches[0] ?? null;
}

/**
 * The cabinet a cooktop sits on in an island: a drop-in range-top base
 * (RB2DB/RB3DB) or a row the catalog calls a cooktop base first; otherwise a
 * plain kitchen door base 30-36 in wide that the counter is cut for. Never a
 * vanity, never invented. Returns null when the line has neither.
 */
export function pickIslandCooktopBase<T extends KitchenEligibilityRow>(rows: readonly T[]): { row: T; dedicated: boolean } | null {
  const bases = rows.filter((row) => placementOf(row) === "base" && !isVanityCabinetRow(row));
  const width = (row: T) => numeric(row.width) ?? 0;
  const dedicated = bases
    .filter((row) => /^RB[23]DB/i.test((row.masterCode ?? "").replace(/[\s_-]/g, "")) || /cooktop|range\s*top/i.test(haystack(row)))
    .filter((row) => width(row) >= 30 && width(row) <= 36)
    .sort((a, b) => Math.abs(width(a) - 30) - Math.abs(width(b) - 30) || String(a.masterCode ?? "").localeCompare(String(b.masterCode ?? "")));
  if (dedicated[0]) return { row: dedicated[0], dedicated: true };
  const plain = bases
    .filter((row) => isKitchenIslandBaseRow(row) && islandBaseRank(row) === 0 && width(row) >= 30 && width(row) <= 36)
    .sort((a, b) => Math.abs(width(a) - 30) - Math.abs(width(b) - 30) || String(a.masterCode ?? "").localeCompare(String(b.masterCode ?? "")));
  return plain[0] ? { row: plain[0], dedicated: false } : null;
}
