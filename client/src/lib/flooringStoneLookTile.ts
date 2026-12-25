/**
 * Pelican Core Collection stone-look vinyl tiles.
 *
 * Crest, Flint, Nova, Ridge, Slate, and Terra are 12" × 24" tiles stored under
 * Planks & Flooring and named "… Vinyl Flooring". The 3D floor must treat them
 * as tile, not as wood-look planks.
 */

export const CORE_COLLECTION_STONE_LOOK_TILES = [
  "crest",
  "flint",
  "nova",
  "ridge",
  "slate",
  "terra",
] as const;

const TWELVE_BY_TWENTY_FOUR = /(?:12(?:\.0+)?)\s*(?:in(?:ch(?:es)?)?|["”])?\s*[x×]\s*(?:24(?:\.0+)?)\s*(?:in(?:ch(?:es)?)?|["”])?|(?:24(?:\.0+)?)\s*(?:in(?:ch(?:es)?)?|["”])?\s*[x×]\s*(?:12(?:\.0+)?)\s*(?:in(?:ch(?:es)?)?|["”])?/i;

export type StoneLookTileIdentity = {
  name?: string | null;
  size?: string | null;
  description?: string | null;
  category?: string | null;
  subCategory?: string | null;
};

export function flooringIdentityText(input: StoneLookTileIdentity | null | undefined): string {
  return `${input?.name ?? ""} ${input?.size ?? ""} ${input?.description ?? ""}`;
}

export function isTwelveByTwentyFourFlooring(input: StoneLookTileIdentity | null | undefined): boolean {
  return TWELVE_BY_TWENTY_FOUR.test(flooringIdentityText(input));
}

export function isCoreCollectionStoneLookTile(input: StoneLookTileIdentity | null | undefined): boolean {
  const line = (input?.name ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  if (!CORE_COLLECTION_STONE_LOOK_TILES.includes(line as (typeof CORE_COLLECTION_STONE_LOOK_TILES)[number])) {
    return false;
  }
  const category = (input?.category ?? "").trim();
  if (category && category !== "Flooring") return false;
  return true;
}

/** True when this flooring row should render as a 12×24 tile, not a plank. */
export function isStoneLookFloorTile(input: StoneLookTileIdentity | null | undefined): boolean {
  if (!input) return false;
  if (isTwelveByTwentyFourFlooring(input)) return true;
  return isCoreCollectionStoneLookTile(input);
}

export function stoneLookFloorTileSizeIn(input: StoneLookTileIdentity | null | undefined): {
  widthIn: number;
  heightIn: number;
} {
  const raw = flooringIdentityText(input);
  const match = raw.match(/(\d+(?:\.\d+)?)\s*(?:in(?:ch(?:es)?)?|["”])?\s*[x×]\s*(\d+(?:\.\d+)?)/i);
  const first = Number(match?.[1]);
  const second = Number(match?.[2]);
  if (Number.isFinite(first) && Number.isFinite(second) && first > 0 && second > 0) {
    return { widthIn: first, heightIn: second };
  }
  return { widthIn: 12, heightIn: 24 };
}

/** Pre-laid staggered floor assemblies should be mapped as a field, not rebuilt. */
export function threeDFloorTextureAlreadyLaid(url: string | null | undefined): boolean {
  return /staggered_floor/i.test(url ?? "");
}
