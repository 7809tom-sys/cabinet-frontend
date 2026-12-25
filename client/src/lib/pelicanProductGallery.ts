/**
 * Storefront gallery for Pelican flooring and mosaic product pages.
 *
 * Catalog `imageUrl` is the close-up material photo. `roomSceneImageUrl` is the
 * installed room. The gallery shows both only when the URLs are distinct.
 * A missing or identical room scene falls back to the single catalog photo.
 */

export type PelicanGalleryImage = {
  url: string;
  kind: "material" | "roomScene";
  label: string;
};

export type PelicanGallerySource = {
  category?: string | null;
  imageUrl?: string | null;
  roomSceneImageUrl?: string | null;
};

function trimmedUrl(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

/** Flooring and Tile & Mosaic product pages may show the installed room scene. */
export function pelicanProductShowsRoomSceneGallery(
  product: Pick<PelicanGallerySource, "category"> | null | undefined,
): boolean {
  const category = product?.category?.trim() ?? "";
  return category === "Flooring" || category === "Tile & Mosaic";
}

/**
 * Distinct gallery frames for a product. Empty when there is no photo at all.
 * Room scenes are included only for flooring and mosaic, and only when they
 * differ from the catalog photo.
 */
export function pelicanProductGalleryImages(
  product: PelicanGallerySource | null | undefined,
): PelicanGalleryImage[] {
  const material = trimmedUrl(product?.imageUrl);
  const roomScene = trimmedUrl(product?.roomSceneImageUrl);
  const images: PelicanGalleryImage[] = [];
  if (material) {
    images.push({ url: material, kind: "material", label: "Material photo" });
  }
  const showScene = pelicanProductShowsRoomSceneGallery(product)
    && Boolean(roomScene)
    && roomScene !== material;
  if (showScene) {
    images.push({ url: roomScene, kind: "roomScene", label: "Installed room" });
  } else if (!material && roomScene && pelicanProductShowsRoomSceneGallery(product)) {
    images.push({ url: roomScene, kind: "roomScene", label: "Installed room" });
  }
  return images;
}

export function pelicanProductGalleryHasSwitcher(
  product: PelicanGallerySource | null | undefined,
): boolean {
  return pelicanProductGalleryImages(product).length > 1;
}
