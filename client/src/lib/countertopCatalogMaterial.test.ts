import { describe, expect, it } from "vitest";
import {
  COUNTERTOP_CATALOG_PHOTO_CLEARCOAT,
  COUNTERTOP_CATALOG_PHOTO_ROUGHNESS,
  countertopCatalogDominantColor,
  countertopCatalogPhotoMaterial,
  countertopFollowsCatalogPhoto,
  countertopHasDedicatedMaterial,
  countertopSlabInches,
  countertopUsesWorldSlabCoordinates,
  isCabinetDealzOrManufacturerImageUrl,
} from "./countertopCatalogMaterial";

const PIETRA_PHOTO = "/manus-storage/pelican/products/4/pietra-grey.webp";

describe("countertop catalog photos", () => {
  it("accepts only Old Guys Cabinetry and manufacturer image URLs", () => {
    expect(isCabinetDealzOrManufacturerImageUrl(PIETRA_PHOTO)).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl("/textures/quartz/pietra.webp"),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://www.cabinetdealz.com/manus-storage/pelican/products/4/pietra-grey.webp",
      ),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://preview.cabinetdealz.com/manus-storage/pelican/products/4/pietra-grey.webp",
      ),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://www.oldguyscabinetry.com/manus-storage/pelican/products/4/pietra-grey.webp",
      ),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://oldguyscabinetry.com/manus-storage/pelican/products/4/pietra-grey.webp",
      ),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://preview.oldguyscabinetry.com/manus-storage/pelican/products/4/pietra-grey.webp",
      ),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://buildpelican.com/products/pietra-grey-3cm",
      ),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://cdn.shopify.com/s/files/1/0624/4476/5324/files/PietraGrey.jpg",
      ),
    ).toBe(true);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "https://cdn.shopify.com/s/files/1/0000/0000/0000/files/other-shop.jpg",
      ),
    ).toBe(false);
    expect(
      isCabinetDealzOrManufacturerImageUrl("https://example.com/pietra.jpg"),
    ).toBe(false);
    expect(isCabinetDealzOrManufacturerImageUrl("img")).toBe(false);
    expect(
      isCabinetDealzOrManufacturerImageUrl(
        "blob:https://www.cabinetdealz.com/abc",
      ),
    ).toBe(false);
    expect(
      isCabinetDealzOrManufacturerImageUrl("data:image/png;base64,aaaa"),
    ).toBe(false);
    expect(isCabinetDealzOrManufacturerImageUrl(null)).toBe(false);
  });

  it("builds a slab map from Pietra Grey's catalog photo and from other swatch-pending slabs", () => {
    expect(
      countertopHasDedicatedMaterial({
        name: "Pietra Grey 3cm",
        pelicanCode: "Pietra Grey 3cm",
        materialImageUrl: null,
      }),
    ).toBe(false);
    expect(
      countertopFollowsCatalogPhoto({
        category: "Quartz Slabs (Countertops)",
        name: "Pietra Grey 3cm",
        pelicanCode: "Pietra Grey 3cm",
        imageUrl: PIETRA_PHOTO,
        materialImageUrl: null,
      }),
    ).toBe(true);
    expect(
      countertopCatalogPhotoMaterial({
        name: "Pietra Grey 3cm",
        pelicanCode: "Pietra Grey 3cm",
        productId: 4,
        size: '126" x 63"',
        imageUrl: PIETRA_PHOTO,
        materialImageUrl: null,
      }),
    ).toEqual({
      url: PIETRA_PHOTO,
      key: `catalog-slab:4:${PIETRA_PHOTO}`,
      physicalWidthIn: 126,
      physicalDepthIn: 63,
      source: "catalog-photo",
      roughness: COUNTERTOP_CATALOG_PHOTO_ROUGHNESS,
      clearcoat: COUNTERTOP_CATALOG_PHOTO_CLEARCOAT,
    });
    expect(COUNTERTOP_CATALOG_PHOTO_ROUGHNESS).toBe(0.32);
    expect(COUNTERTOP_CATALOG_PHOTO_CLEARCOAT).toBe(0.24);

    const calacatta =
      "https://www.cabinetdealz.com/manus-storage/pelican/products/2/calacatta.webp";
    expect(
      countertopCatalogPhotoMaterial({
        name: "Calacatta Terremotto Left",
        productId: 2,
        size: '126" x 63"',
        imageUrl: calacatta,
      })?.url,
    ).toBe(calacatta);
    const liveCalacatta =
      "https://www.oldguyscabinetry.com/manus-storage/pelican/products/2/calacatta.webp";
    expect(
      countertopCatalogPhotoMaterial({
        name: "Calacatta Terremotto Left",
        productId: 2,
        size: '126" x 63"',
        imageUrl: liveCalacatta,
      })?.url,
    ).toBe(liveCalacatta);
    expect(
      countertopCatalogPhotoMaterial({
        name: "Apollo 3cm",
        productId: 1,
        size: '126" x 63"',
        imageUrl: null,
      }),
    ).toBeNull();
    expect(
      countertopFollowsCatalogPhoto({
        category: "Quartz Slabs (Countertops)",
        name: "Placeholder Slab",
        imageUrl: "img",
        materialImageUrl: null,
      }),
    ).toBe(false);
  });

  it("keeps an approved swatch or a built-in quartz map ahead of the catalog card", () => {
    expect(
      countertopHasDedicatedMaterial({
        name: "Bedrock 3cm",
        pelicanCode: "Bedrock 3cm",
        materialImageUrl: null,
      }),
    ).toBe(true);
    expect(
      countertopCatalogPhotoMaterial({
        name: "Bedrock 3cm",
        imageUrl: PIETRA_PHOTO,
        size: '126" x 63"',
      }),
    ).toBeNull();
    expect(
      countertopCatalogPhotoMaterial({
        name: "Pietra Grey 3cm",
        productId: 4,
        imageUrl: PIETRA_PHOTO,
        materialImageUrl: "/manus-storage/pelican/products/4/approved.webp",
        size: '126" x 63"',
      }),
    ).toBeNull();
    expect(
      countertopFollowsCatalogPhoto({
        category: "Quartz Slabs (Countertops)",
        name: "Pietra Grey 3cm",
        imageUrl: PIETRA_PHOTO,
        materialImageUrl: "/manus-storage/pelican/products/4/approved.webp",
      }),
    ).toBe(false);
  });

  it("reads the published slab size and otherwise uses the standard or jumbo slab", () => {
    expect(countertopSlabInches('126" x 63"', "Pietra Grey 3cm")).toEqual({
      widthIn: 126,
      depthIn: 63,
    });
    expect(
      countertopSlabInches('138" x 79"', "Nocturne 3cm Super Jumbo"),
    ).toEqual({ widthIn: 138, depthIn: 79 });
    expect(countertopSlabInches(null, "Nocturne 3cm Super Jumbo")).toEqual({
      widthIn: 138,
      depthIn: 79,
    });
    expect(countertopSlabInches(null, "Pietra Grey 3cm")).toEqual({
      widthIn: 126,
      depthIn: 63,
    });
  });

  it("samples the stone color and ignores a white retail margin", () => {
    const width = 10;
    const height = 10;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i += 1) {
      const offset = i * 4;
      const whiteVein = i % 5 === 0;
      data[offset] = whiteVein ? 255 : 142;
      data[offset + 1] = whiteVein ? 255 : 144;
      data[offset + 2] = whiteVein ? 255 : 148;
      data[offset + 3] = 255;
    }
    const color = countertopCatalogDominantColor(data, width, height);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
    expect(color).not.toBe("#ffffff");
    expect(color).not.toBe("#000000");
  });

  it("shares one slab coordinate system across counter segments", () => {
    expect(
      countertopUsesWorldSlabCoordinates(
        "catalog-slab:4:/manus-storage/pietra.webp",
      ),
    ).toBe(true);
    expect(
      countertopUsesWorldSlabCoordinates("pelican-quartz:bedrock-3cm"),
    ).toBe(true);
    expect(
      countertopUsesWorldSlabCoordinates("representative-countertop"),
    ).toBe(false);
    expect(countertopUsesWorldSlabCoordinates(null)).toBe(false);
  });
});
