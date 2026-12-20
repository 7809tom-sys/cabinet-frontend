/**
 * Countertop slabs that have no approved 3D swatch.
 *
 * An uploaded Designer swatch (`materialImageUrl`) and a source-qualified
 * Pelican quartz map still win. Every other selected slab uses its own catalog
 * picture: tiled across the published slab size, with the same polished-quartz
 * roughness the 3D counters already use for a real stone map. The picture has
 * to be an Old Guys Cabinetry or manufacturer URL. A slab with no usable picture stays
 * on the neutral preview; a loaded picture that cannot be repeated can still
 * supply its dominant stone color.
 */

import {
  designerMaterialRenderReady,
  type DesignerPaletteRow,
} from "@/lib/designerTileMosaicCatalog";
import {
  threeDAverageMaterialHex,
  threeDTextureUrlIsColorMap,
} from "@/lib/flooringMaterialAppearance";
import { pelicanQuartzMaterialMap } from "@/lib/pelicanQuartzMaterialMaps";

/** Matches `threeDPhysicalSurfaceProfile("countertop", true)`. Polished stone, not a mirror. */
export const COUNTERTOP_CATALOG_PHOTO_ROUGHNESS = 0.32;
export const COUNTERTOP_CATALOG_PHOTO_CLEARCOAT = 0.24;

export const COUNTERTOP_STANDARD_SLAB_WIDTH_IN = 126;
export const COUNTERTOP_STANDARD_SLAB_DEPTH_IN = 63;
export const COUNTERTOP_JUMBO_SLAB_WIDTH_IN = 138;
export const COUNTERTOP_JUMBO_SLAB_DEPTH_IN = 79;

export type CountertopCatalogPhotoMaterial = {
  url: string;
  key: string;
  physicalWidthIn: number;
  physicalDepthIn: number;
  source: "catalog-photo";
  roughness: number;
  clearcoat: number;
};

const PELICAN_SHOPIFY_SHOP = "/1/0624/4476/5324/";

function trimmed(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

/**
 * Old Guys Cabinetry asset paths and the manufacturer's own published photography.
 * Anything else — a data URL, a blob, a placeholder, or another site — is not
 * a countertop texture.
 */
export function isCabinetDealzOrManufacturerImageUrl(
  value: string | null | undefined,
): boolean {
  const raw = trimmed(value);
  if (!raw || raw === "img") return false;
  if (/^(?:blob:|data:|javascript:)/i.test(raw)) return false;
  if (raw.startsWith("/manus-storage/") || raw.startsWith("/textures/"))
    return true;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "cabinetdealz.com" || host.endsWith(".cabinetdealz.com"))
    return true;
  if (host === "oldguyscabinetry.com" || host.endsWith(".oldguyscabinetry.com"))
    return true;
  if (host === "buildpelican.com" || host.endsWith(".buildpelican.com"))
    return true;
  return (
    host === "cdn.shopify.com" && url.pathname.includes(PELICAN_SHOPIFY_SHOP)
  );
}

export function countertopSlabInches(
  size: string | null | undefined,
  name?: string | null,
): { widthIn: number; depthIn: number } {
  const match = `${size ?? ""}`.match(
    /(\d+(?:\.\d+)?)\s*(?:in(?:ch(?:es)?)?|["”])?\s*[x×]\s*(\d+(?:\.\d+)?)/i,
  );
  const widthIn = Number(match?.[1]);
  const depthIn = Number(match?.[2]);
  const plausible =
    Number.isFinite(widthIn) &&
    Number.isFinite(depthIn) &&
    widthIn >= 24 &&
    depthIn >= 24 &&
    widthIn <= 200 &&
    depthIn <= 200;
  if (plausible) return { widthIn, depthIn };
  if (/super jumbo/i.test(name ?? "")) {
    return {
      widthIn: COUNTERTOP_JUMBO_SLAB_WIDTH_IN,
      depthIn: COUNTERTOP_JUMBO_SLAB_DEPTH_IN,
    };
  }
  return {
    widthIn: COUNTERTOP_STANDARD_SLAB_WIDTH_IN,
    depthIn: COUNTERTOP_STANDARD_SLAB_DEPTH_IN,
  };
}

/** Uploaded color swatch or a built-in Pelican quartz map. The catalog card is not either of those. */
export function countertopHasDedicatedMaterial(
  item:
    | Pick<
        DesignerPaletteRow,
        | "name"
        | "pelicanCode"
        | "materialImageUrl"
        | "designerRenderReady"
        | "hasSwatch"
      >
    | null
    | undefined,
): boolean {
  if (!item) return false;
  const uploaded = trimmed(item.materialImageUrl);
  if (
    uploaded &&
    threeDTextureUrlIsColorMap(uploaded) &&
    designerMaterialRenderReady(item)
  )
    return true;
  const code = trimmed(item.pelicanCode) || trimmed(item.name);
  return Boolean(code && pelicanQuartzMaterialMap(code));
}

/**
 * True when the 3D counters will be dressed from this product's catalog photo
 * because it has no dedicated swatch.
 */
export function countertopFollowsCatalogPhoto(
  item:
    | Pick<
        DesignerPaletteRow,
        | "category"
        | "name"
        | "pelicanCode"
        | "imageUrl"
        | "materialImageUrl"
        | "designerRenderReady"
        | "hasSwatch"
      >
    | null
    | undefined,
): boolean {
  if (!item || item.category !== "Quartz Slabs (Countertops)") return false;
  if (countertopHasDedicatedMaterial(item)) return false;
  const photo = trimmed(item.imageUrl);
  return (
    Boolean(photo) &&
    threeDTextureUrlIsColorMap(photo) &&
    isCabinetDealzOrManufacturerImageUrl(photo)
  );
}

/**
 * Catalog photo for a slab that `resolvePelicanDesignerMaterial` could not map.
 * Returns null when a dedicated swatch should be used instead, or when the
 * picture is missing or not an Old Guys Cabinetry/manufacturer image.
 */
export function countertopCatalogPhotoMaterial(input: {
  name?: string | null;
  pelicanCode?: string | null;
  productId?: number | null;
  size?: string | null;
  imageUrl?: string | null;
  materialImageUrl?: string | null;
  designerRenderReady?: boolean | null;
  hasSwatch?: boolean | null;
}): CountertopCatalogPhotoMaterial | null {
  if (countertopHasDedicatedMaterial(input)) return null;
  const photo = trimmed(input.imageUrl);
  if (
    !photo ||
    !threeDTextureUrlIsColorMap(photo) ||
    !isCabinetDealzOrManufacturerImageUrl(photo)
  )
    return null;
  const slab = countertopSlabInches(
    input.size,
    input.name ?? input.pelicanCode,
  );
  const identity =
    input.productId != null
      ? String(input.productId)
      : trimmed(input.pelicanCode) || trimmed(input.name) || "selected";
  return {
    url: photo,
    key: `catalog-slab:${identity}:${photo}`,
    physicalWidthIn: slab.widthIn,
    physicalDepthIn: slab.depthIn,
    source: "catalog-photo",
    roughness: COUNTERTOP_CATALOG_PHOTO_ROUGHNESS,
    clearcoat: COUNTERTOP_CATALOG_PHOTO_CLEARCOAT,
  };
}

/** Average stone color from a catalog picture, ignoring a white retail margin. */
export function countertopCatalogDominantColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): string | null {
  return threeDAverageMaterialHex(data, width, height);
}

/** World-slab coordinates: one physical slab shared by every counter segment. */
export function countertopUsesWorldSlabCoordinates(
  textureKey: string | null | undefined,
): boolean {
  const key = textureKey ?? "";
  return key.startsWith("pelican-quartz:") || key.startsWith("catalog-slab:");
}
