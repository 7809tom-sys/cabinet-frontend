/**
 * Mosaic sheets are wall backsplash unless they are also rated for the floor.
 *
 * The flag lives on the Pelican product (`usableAsFloor`). An explicit
 * true/false wins. Null or a missing field falls back to the application
 * phrase already stored in the description ("Use on Wall & Floor"), the same
 * text Pelican prints on the sheet. "Use on Wall" and "Use on Wall Without
 * Water" stay wall-only. Category and subCategory do not change.
 *
 * A floor-rated mosaic stays a backsplash and may also be chosen as the room floor.
 * The floor pattern is saved with the design, not on the product. Straight (90°)
 * keeps the sheet grid square to the walls. Diagonal (45°) rotates that same
 * seamless sheet. Offset/brick is not offered: a half-sheet row shift moves an
 * interlocking mosaic off its pitch and would draw a sheet seam. The continuous
 * field rule forbids that.
 */

import { catalogCategoryValuesEqual } from "@shared/catalogCategorySpelling";
import {
  hasPositiveSellPrice,
  TILE_MOSAIC_CATEGORY,
  type DesignerPaletteRow,
} from "@/lib/designerTileMosaicCatalog";

export const MOSAIC_SUBCATEGORY = "Mosaic";

export const MOSAIC_FLOOR_PATTERNS = [
  { id: "straight", label: "Straight (90°)", degrees: 0 },
  { id: "diagonal", label: "Diagonal (45°)", degrees: 45 },
] as const;

export type MosaicFloorPattern = (typeof MOSAIC_FLOOR_PATTERNS)[number]["id"];

export type MosaicFloorProduct = {
  category?: string | null;
  subCategory?: string | null;
  name?: string | null;
  description?: string | null;
  usableAsFloor?: unknown;
  isActive?: boolean | null;
  showInDesigner?: boolean | null;
  sellPrice?: number | string | null;
  installedAs?: "flooring" | "backsplash" | null;
};

/** Pelican's own floor-rated application line, kept inside the description. */
export const MOSAIC_WALL_AND_FLOOR_PHRASE = /use\s+on\s+wall\s*&\s*floor/i;

export type MosaicApplicationUse = "wall" | "wall-and-floor";

export function mosaicDescriptionText(record: object | null | undefined): string {
  if (!record || typeof record !== "object") return "";
  const description = (record as { description?: unknown }).description;
  return typeof description === "string" ? description : "";
}

/** True when the stored description carries Pelican's wall-and-floor line. */
export function descriptionMarksUsableAsFloor(record: object | null | undefined): boolean {
  return MOSAIC_WALL_AND_FLOOR_PHRASE.test(mosaicDescriptionText(record));
}

/** True when the catalog row itself stored 0/1, not when the field is absent. */
export function hasExplicitUsableAsFloor(record: object | null | undefined): boolean {
  if (!record || typeof record !== "object") return false;
  const value = (record as { usableAsFloor?: unknown }).usableAsFloor;
  return value === true || value === false
    || value === 1 || value === 0
    || value === "1" || value === "0"
    || value === "true" || value === "false";
}

/**
 * Explicit usableAsFloor wins. Null and a missing field use the description
 * phrase, so floor-rated mosaics still qualify before the column exists.
 */
export function readUsableAsFloor(record: object | null | undefined): boolean {
  if (!record || typeof record !== "object") return false;
  const value = (record as { usableAsFloor?: unknown }).usableAsFloor;
  if (value === true || value === 1 || value === "1" || value === "true") return true;
  if (value === false || value === 0 || value === "0" || value === "false") return false;
  return descriptionMarksUsableAsFloor(record);
}

/**
 * Include the flag on a catalog save only when it records a real choice.
 * A mosaic whose checkbox still matches the description, and whose row has
 * no stored flag yet, omits the field so the save does not require the column.
 */
export function usableAsFloorSavePatch(
  record: { category?: string | null; subCategory?: string | null; description?: string | null; usableAsFloor?: unknown } | null | undefined,
  next: boolean,
): { usableAsFloor: boolean } | Record<string, never> {
  if (!isMosaicCatalogItem(record)) return {};
  if (!hasExplicitUsableAsFloor(record) && next === readUsableAsFloor(record)) return {};
  return { usableAsFloor: next };
}

/** Wall / floor application for a mosaic card. Other categories have none. */
export function mosaicApplicationUse(record: {
  category?: string | null;
  subCategory?: string | null;
  description?: string | null;
  usableAsFloor?: unknown;
} | null | undefined): MosaicApplicationUse | null {
  if (!isMosaicCatalogItem(record)) return null;
  return readUsableAsFloor(record) ? "wall-and-floor" : "wall";
}

/** Shopper-facing chip. Reuses the short "Use for" wording of the application line. */
export function mosaicApplicationBadgeLabel(use: MosaicApplicationUse | null | undefined): string | null {
  if (use === "wall-and-floor") return "Use for: Wall / Floor";
  if (use === "wall") return "Use for: Wall";
  return null;
}

export function isMosaicCatalogItem(item: {
  category?: string | null;
  subCategory?: string | null;
} | null | undefined): boolean {
  if (!item) return false;
  return item.category === TILE_MOSAIC_CATEGORY
    && catalogCategoryValuesEqual(item.subCategory, MOSAIC_SUBCATEGORY);
}

/**
 * A floor installation of a mosaic. Flooring-category planks are never mosaics,
 * even when the product name mentions a mosaic look.
 */
export function isMosaicFloorProduct(item: {
  category?: string | null;
  subCategory?: string | null;
  name?: string | null;
} | null | undefined): boolean {
  if (!item || item.category === "Flooring") return false;
  if (isMosaicCatalogItem(item)) return true;
  return item.category === TILE_MOSAIC_CATEGORY && /mosaic/i.test(item.name ?? "");
}

/** Priced Designer mosaic that the vendor marked as a floor tile. */
export function isSelectableDesignerFloorMosaic(item: DesignerPaletteRow & { usableAsFloor?: unknown }): boolean {
  if (!isMosaicCatalogItem(item)) return false;
  if (!readUsableAsFloor(item)) return false;
  if (item.isActive === false || item.showInDesigner === false) return false;
  return hasPositiveSellPrice(item.sellPrice);
}

export function floorCapableMosaics<T extends DesignerPaletteRow & { usableAsFloor?: unknown; description?: string | null }>(rows: readonly T[]): T[] {
  return rows.filter((row) => isSelectableDesignerFloorMosaic(row));
}

/**
 * Shop Flooring keeps its Flooring rows and adds floor-capable mosaics beside
 * them. The mosaic category stays Tile & Mosaic. Trim and underlayment pages
 * pass includeMosaics false.
 */
export function shopFlooringWithFloorMosaics<T extends DesignerPaletteRow & { id?: number; usableAsFloor?: unknown; description?: string | null }>(
  flooringRows: readonly T[],
  mosaicRows: readonly T[],
  includeMosaics = true,
): T[] {
  if (!includeMosaics) return [...flooringRows];
  const seen = new Set(flooringRows.map((row) => row.id));
  const extras = floorCapableMosaics(mosaicRows).filter((row) => !seen.has(row.id));
  return [...flooringRows, ...extras];
}

export function isMosaicFloorPattern(value: unknown): value is MosaicFloorPattern {
  return value === "straight" || value === "diagonal";
}

/** Older designs omit the pattern. That is Straight (90°). */
export function mosaicFloorPatternOrStraight(value: unknown): MosaicFloorPattern {
  return isMosaicFloorPattern(value) ? value : "straight";
}

export function mosaicFloorPatternLabel(pattern: MosaicFloorPattern | null | undefined): string {
  const id = mosaicFloorPatternOrStraight(pattern);
  return MOSAIC_FLOOR_PATTERNS.find((entry) => entry.id === id)?.label ?? "Straight (90°)";
}

/**
 * Texture rotation for the seamless sheet. Straight (90°) is square to the
 * walls, so the sheet is not turned. Diagonal turns the same unit 45°.
 */
export function mosaicFloorPatternDegrees(pattern: MosaicFloorPattern | null | undefined): 0 | 45 {
  return mosaicFloorPatternOrStraight(pattern) === "diagonal" ? 45 : 0;
}

/**
 * Floor UVs measured in whole seamless sheets. Rotation is applied to the
 * floor inches before dividing by the pitch, so RepeatWrapping stays on the
 * sheet lattice. A 45° turn does not cut the field into sheet rectangles.
 */
export function mosaicFloorUv(
  xIn: number,
  yIn: number,
  pitchXIn: number,
  pitchYIn: number,
  pattern: MosaicFloorPattern | null | undefined,
): { u: number; v: number } {
  const radians = (mosaicFloorPatternDegrees(pattern) * Math.PI) / 180;
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  const xr = xIn * c + yIn * s;
  const yr = -xIn * s + yIn * c;
  return {
    u: xr / Math.max(0.125, pitchXIn),
    v: yr / Math.max(0.125, pitchYIn),
  };
}
