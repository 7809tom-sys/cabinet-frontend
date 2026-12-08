/**
 * Photos for the 16 short-name Pelican planks whose catalog rows have no
 * imageUrl and no materialImageUrl.
 *
 * The pictures were taken from each product's public Shopify page
 * (https://buildpelican.com/products/<handle>.json) and reviewed one by one.
 * `floorImageUrl` is a flat top-down plank field. Room shots, angled installs,
 * and the labeled "pattern variations" charts are listed in
 * `notFloorImageUrls` and must never be tiled across the 3D floor.
 *
 * Laminate rows (Calden, Orelle, Palis, Sora, Tressa, Vailen) name the flat
 * field "Installed" and the variations chart "Planks". Vinyl rows name the
 * flat field "Planks". The kind recorded here follows the picture, not the
 * filename.
 *
 * This file does not write the live catalog. `scripts/flooring-imageless-plank-import.mjs`
 * only prints the rows an admin import should write at publish time.
 */
import { threeDTextureUrlIsColorMap } from "@/lib/flooringMaterialAppearance";
import photos from "./flooringImagelessPlankPhotos.json";

export type ImagelessPlankPhoto = {
  id: number;
  pelicanCode: string;
  handle: string;
  cardImageUrl: string;
  floorImageUrl: string;
  floorImageKind: "flat-top-down-plank-field";
  notFloorImageUrls: string[];
};

export const IMAGELESS_PLANK_PHOTOS: readonly ImagelessPlankPhoto[] = photos as ImagelessPlankPhoto[];

const BY_ID = new Map(IMAGELESS_PLANK_PHOTOS.map((row) => [row.id, row]));

export function imagelessPlankPhoto(id: number | null | undefined): ImagelessPlankPhoto | null {
  if (id == null || !Number.isFinite(Number(id))) return null;
  return BY_ID.get(Number(id)) ?? null;
}

export function flooringColorName(name: string | null | undefined): string {
  return (name ?? "").trim().toLowerCase().split(/\s+/)[0] ?? "";
}

type FlooringVisualRow = {
  id?: number | null;
  name?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  materialImageUrl?: string | null;
};

function trimmed(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

/** A catalog photo that is safe to repeat on the floor. Room and chart URLs for the 16 are not. */
export function flooringRepeatableImageUrl(id: number | null | undefined, url: string | null | undefined): string | null {
  const value = trimmed(url);
  if (!value || !threeDTextureUrlIsColorMap(value)) return null;
  const reviewed = imagelessPlankPhoto(id);
  if (reviewed?.notFloorImageUrls.includes(value)) return null;
  return value;
}

/**
 * Flat floor texture for a short-name plank, from Pelican when that product
 * published one. Null for every other catalog id.
 */
export function importedPelicanFloorTextureUrl(id: number | null | undefined): string | null {
  return imagelessPlankPhoto(id)?.floorImageUrl ?? null;
}

/** Picker thumbnail. The product's own catalog photo wins; otherwise the reviewed Pelican card. */
export function flooringCardPhotoUrl(item: FlooringVisualRow | null | undefined): string | null {
  const own = trimmed(item?.imageUrl);
  if (own) return own;
  return imagelessPlankPhoto(item?.id)?.cardImageUrl ?? null;
}

function catalogFloorImage(peer: FlooringVisualRow): string | null {
  return flooringRepeatableImageUrl(peer.id, peer.materialImageUrl)
    ?? flooringRepeatableImageUrl(peer.id, peer.imageUrl);
}

/**
 * Same color name, different row, with a catalog photo that can be repeated.
 * Used only when this row and the Pelican review both have no flat floor image.
 */
export function siblingCatalogFloorImageUrl(
  item: FlooringVisualRow | null | undefined,
  peers: readonly FlooringVisualRow[],
): string | null {
  const key = flooringColorName(item?.name);
  if (!item || !key || item.category !== "Flooring") return null;
  const matches = peers.filter((peer) => {
    if (peer.id === item.id) return false;
    if (peer.category !== "Flooring") return false;
    if (flooringColorName(peer.name) !== key) return false;
    return Boolean(catalogFloorImage(peer));
  });
  matches.sort((a, b) => (b.name?.length ?? 0) - (a.name?.length ?? 0));
  return matches[0] ? catalogFloorImage(matches[0]) : null;
}

/**
 * Texture to use when the catalog row itself has no repeatable floor image.
 * Pelican's flat photo wins. A same-color sibling swatch is the backup.
 */
export function flooringSuppliedTextureUrl(
  item: FlooringVisualRow | null | undefined,
  peers: readonly FlooringVisualRow[] = [],
): string | null {
  if (!item) return null;
  if (flooringRepeatableImageUrl(item.id, item.materialImageUrl) || flooringRepeatableImageUrl(item.id, item.imageUrl)) {
    return null;
  }
  return importedPelicanFloorTextureUrl(item.id) ?? siblingCatalogFloorImageUrl(item, peers);
}

/** False only for a Flooring row that still has no card and no floor image after the fallbacks. */
export function flooringRowHasVisual(
  item: FlooringVisualRow | null | undefined,
  peers: readonly FlooringVisualRow[] = [],
): boolean {
  if (!item || item.category !== "Flooring") return true;
  if (trimmed(item.imageUrl) || trimmed(item.materialImageUrl)) return true;
  if (flooringCardPhotoUrl(item) || flooringSuppliedTextureUrl(item, peers)) return true;
  return false;
}
