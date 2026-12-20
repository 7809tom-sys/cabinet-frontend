/**
 * Selected backsplash → 3D material.
 *
 * A Designer tile or mosaic is stored on the saved design as one surface:
 * `id`, `pelicanCode` (the catalog SKU), `name`, `size`, `materialImageUrl`,
 * and `imageUrl`. The 3D backsplash used to read only `materialImageUrl`.
 * Products that only have a catalog picture — most of the Tile & Mosaic list —
 * therefore had no texture URL, and the renderer substituted a generic tile.
 *
 * An approved repeatable swatch still wins. Otherwise the product's own
 * picture is the texture, repeated at the sheet size printed on the product.
 */

export { BACKSPLASH_ROOM_SCENE_FIDELITY } from "@shared/photorealPrompt";

export const DEFAULT_BACKSPLASH_SHEET_IN = 12;

export type BacksplashImageSource = "approved-swatch" | "product-image" | "missing";

export type BacksplashPatternKind = "field-tile" | "interlocking-mosaic" | "subway-mosaic";

export type BacksplashSelection = {
  id?: number | null;
  name?: string | null;
  /** Catalog SKU. Saved designs store this as `pelicanCode`. */
  pelicanCode?: string | null;
  sku?: string | null;
  size?: string | null;
  category?: string | null;
  subCategory?: string | null;
  materialImageUrl?: string | null;
  imageUrl?: string | null;
};

export type BacksplashSheetSize = {
  widthIn: number;
  heightIn: number;
  patternKind: BacksplashPatternKind;
};

export type BacksplashMaterialMapping = {
  productId: number | null;
  name: string | null;
  sku: string | null;
  textureUrl: string | null;
  imageSource: BacksplashImageSource;
  widthIn: number;
  heightIn: number;
  patternKind: BacksplashPatternKind;
  /** Catalog backsplash pictures are never replaced by the neutral preview tile. */
  proceduralFallback: false;
  warning: string | null;
};

const CABINETDEALZ_ASSET_ORIGIN = "https://www.oldguyscabinetry.com";

function trimmed(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

function safeHost(value: string): string {
  try {
    return new URL(value).host;
  } catch {
    return "";
  }
}

function pageHostname(pageOrigin: string | null | undefined): string {
  if (!pageOrigin) return "";
  try {
    return new URL(pageOrigin).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Vercel previews ship the same `/manus-storage` rewrite as production, and
 * the Vite dev server proxies that path. A relative URL stays same-origin
 * there, so the texture loader does not need CORS. Any other host has no
 * rewrite and must use the permanent asset origin.
 */
function manusStorageIsSameOrigin(hostname: string): boolean {
  if (!hostname) return true;
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") return true;
  if (hostname === "cabinetdealz.com" || hostname.endsWith(".cabinetdealz.com")) return true;
  if (hostname === "oldguyscabinetry.com" || hostname.endsWith(".oldguyscabinetry.com")) return true;
  if (hostname === "vercel.app" || hostname.endsWith(".vercel.app")) return true;
  return false;
}

/** Swatch first, then the product picture the customer actually picked. */
export function selectedBacksplashTextureUrl(
  selection: Pick<BacksplashSelection, "materialImageUrl" | "imageUrl"> | null | undefined,
): { url: string | null; source: BacksplashImageSource } {
  const swatch = trimmed(selection?.materialImageUrl);
  if (swatch) return { url: swatch, source: "approved-swatch" };
  const photo = trimmed(selection?.imageUrl);
  if (photo) return { url: photo, source: "product-image" };
  return { url: null, source: "missing" };
}

/**
 * Sheet or tile size from the catalog `size` (and the name, when the size
 * string is the only place a dimension is written). A third number is
 * thickness or pieces-per-sheet and is not a wall dimension. Unknown sizes
 * repeat on a 12-inch module.
 */
export function parseBacksplashSheetInches(selection: Pick<BacksplashSelection, "name" | "size" | "category" | "subCategory"> | null | undefined): BacksplashSheetSize {
  const identity = `${selection?.name ?? ""} ${selection?.subCategory ?? ""} ${selection?.category ?? ""}`.toLowerCase();
  const patternKind: BacksplashPatternKind = /subway/.test(identity)
    ? "subway-mosaic"
    : /mosaic|\bhex\b/.test(identity)
      ? "interlocking-mosaic"
      : "field-tile";
  const raw = `${selection?.size ?? ""} ${selection?.name ?? ""}`;
  const match = raw.match(/(\d+(?:\.\d+)?)\s*(?:in(?:ch(?:es)?)?|["”])?\s*[x×]\s*(\d+(?:\.\d+)?)/i);
  const widthIn = Number(match?.[1]);
  const heightIn = Number(match?.[2]);
  const plausible = Number.isFinite(widthIn) && Number.isFinite(heightIn)
    && widthIn >= 0.5 && heightIn >= 0.5
    && widthIn <= 96 && heightIn <= 96;
  if (!plausible) {
    return { widthIn: DEFAULT_BACKSPLASH_SHEET_IN, heightIn: DEFAULT_BACKSPLASH_SHEET_IN, patternKind };
  }
  return { widthIn, heightIn, patternKind };
}

export function backsplashTextureWarningMessage(productName: string | null | undefined, reason: "missing" | "failed"): string {
  const name = trimmed(productName) || "the selected backsplash";
  if (reason === "missing") {
    return `No product image is available for ${name}. A substitute tile is not being shown.`;
  }
  return `The image for ${name} did not load. A substitute tile is not being shown.`;
}

/** The fields a saved design already stores, turned into the 3D backsplash material. */
export function mapBacksplashSelectionToMaterial(selection: BacksplashSelection | null | undefined): BacksplashMaterialMapping {
  const texture = selectedBacksplashTextureUrl(selection);
  const sheet = parseBacksplashSheetInches(selection);
  const name = trimmed(selection?.name) || null;
  const sku = trimmed(selection?.sku) || trimmed(selection?.pelicanCode) || null;
  return {
    productId: selection?.id ?? null,
    name,
    sku,
    textureUrl: texture.url,
    imageSource: texture.source,
    widthIn: sheet.widthIn,
    heightIn: sheet.heightIn,
    patternKind: sheet.patternKind,
    proceduralFallback: false,
    warning: texture.url ? null : backsplashTextureWarningMessage(name, "missing"),
  };
}

/**
 * `/manus-storage/...` is same-origin on oldguyscabinetry.com and
 * cabinetdealz.com. On any other host it has to be loaded from the permanent
 * asset origin, or the relative path 404s and the backsplash would be left blank.
 */
export function resolveDesignerMaterialUrl(
  value: string | null | undefined,
  pageOrigin?: string | null,
): { url: string; crossOrigin: "anonymous" | null } | null {
  const raw = trimmed(value);
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) {
    const assetHost = safeHost(raw);
    const pageHost = pageOrigin ? safeHost(pageOrigin) : "";
    return { url: raw, crossOrigin: assetHost && pageHost && assetHost !== pageHost ? "anonymous" : null };
  }
  if (raw.startsWith("/manus-storage/")) {
    if (manusStorageIsSameOrigin(pageHostname(pageOrigin))) return { url: raw, crossOrigin: null };
    return { url: `${CABINETDEALZ_ASSET_ORIGIN}${raw}`, crossOrigin: "anonymous" };
  }
  return { url: raw, crossOrigin: null };
}

/**
 * Manifest and approved-material references sent to the protected image
 * service. Every relative path (including `/manus-storage/...` uploads such as
 * `/manus-storage/pelican/products/<id>/<file>.webp` and static `/textures/...`
 * files) resolves on the permanent asset host, never on a preview or custom
 * storefront origin. Browser-only references (`blob:` pre-tinted textures,
 * `data:` images) and any other non-http(s) scheme return null: the server
 * cannot fetch them, so the entry falls back to the locked Designer JPEG.
 */
export function absoluteApprovedMaterialUrl(
  value: string | null | undefined,
): string | null {
  const raw = trimmed(value);
  if (!raw) return null;
  try {
    const url = new URL(raw, CABINETDEALZ_ASSET_ORIGIN);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}
