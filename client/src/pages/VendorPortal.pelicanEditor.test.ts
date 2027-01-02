import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Pelican vendor catalog editor", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/VendorPortal.tsx"), "utf8");
  const photoSource = readFileSync(resolve(process.cwd(), "client/src/components/vendor/VendorCatalogPhotoFields.tsx"), "utf8");
  const categoryFieldsSource = readFileSync(resolve(process.cwd(), "client/src/components/vendor/PelicanCatalogCategoryFields.tsx"), "utf8");
  const catalogSource = source.slice(source.indexOf("function PelicanVendorCatalogPage"), source.indexOf("function PelicanVendorOverviewPage")) + photoSource;

  it("renders image, description, cost, and retail price editing fields", () => {
    expect(catalogSource).toContain('id="pelican-edit-image"');
    expect(catalogSource).toContain('id="pelican-edit-description"');
    expect(catalogSource).toContain('id="pelican-edit-cost"');
    expect(catalogSource).toContain('id="pelican-edit-retail"');
    expect(catalogSource).toContain("updateProduct");
  });

  it("lets the Pelican vendor move an item to another category and sub-category", () => {
    expect(catalogSource).toContain("PelicanCatalogCategoryFields");
    expect(catalogSource).toContain("buildPelicanCategoryUpdate");
    expect(catalogSource).toContain("usePelicanSubcategoryChoices(draft.category, Boolean(editingProduct))");
    expect(catalogSource).toContain("category: catalogCategoryKey(item.category)");
    expect(catalogSource).toContain("subCategory: catalogCategoryKey(item.subCategory)");
    expect(catalogSource).toContain("subCategory: changed ? \"\" : current.subCategory");
    expect(catalogSource).toContain("...categoryUpdate.value");
    expect(categoryFieldsSource).toContain('data-testid="pelican-edit-category-fields"');
    expect(categoryFieldsSource).toContain('data-testid="pelican-edit-category"');
    expect(categoryFieldsSource).toContain('data-testid="pelican-edit-subcategory"');
    expect(categoryFieldsSource).toContain("Choose a category");
    expect(categoryFieldsSource).toContain("Choose a sub-category");
    expect(categoryFieldsSource).toContain("Loading sub-categories");
    expect(categoryFieldsSource).toContain("No sub-categories are on file");
    expect(categoryFieldsSource).toContain("category markup used for the selling price");
  });

  it("opens the existing editor for a forecast product and shows vendor cost read-only", () => {
    expect(catalogSource).toContain("productForVendorEdit");
    expect(catalogSource).toContain('data-testid="pelican-vendor-cost"');
    expect(catalogSource).toContain("pelicanVendorCostLabel(editingProduct?.vendorWholesale)");
    expect(catalogSource).toContain("Read-only");
    expect(catalogSource).not.toContain('id="pelican-edit-vendor-wholesale"');
  });

  it("pages the Pelican catalog from the same category source as Overview", () => {
    expect(catalogSource).toContain("limit: CATALOG_PAGE_SIZE");
    expect(catalogSource).toContain('trpc.pelican.categories.useQuery({ scope: "admin" })');
    expect(catalogSource).toContain("selectedCatalogCategory");
    expect(catalogSource).toContain("Previous page");
    expect(catalogSource).toContain("Next page");
    expect(catalogSource).not.toContain("limit: 200");
    expect(catalogSource).toContain("Edit");
  });

  it("shows separate catalog and Designer photo uploads that store the trimmed response", () => {
    expect(catalogSource).toContain('data-testid="pelican-upload-catalog-photo"');
    expect(catalogSource).toContain('data-testid="pelican-upload-designer-photo"');
    expect(catalogSource).toContain("Upload regular photo");
    expect(catalogSource).toContain("Upload Designer photo");
    expect(catalogSource).toContain('data-testid="pelican-catalog-photo-preview"');
    expect(catalogSource).toContain('data-testid="pelican-designer-photo-preview"');
    expect(catalogSource).toContain('alt="Current catalog photo"');
    expect(catalogSource).toContain('alt="Current Designer photo"');
    expect(catalogSource).toContain("JPEG_PNG_WEBP_AVIF_ACCEPT");
    expect(catalogSource).toContain('uploadPelicanPhoto(file, "catalog")');
    expect(catalogSource).toContain('uploadPelicanPhoto(file, "designer")');
    expect(catalogSource).toContain('uploadPelicanPhoto(file, "roomScene")');
    expect(catalogSource).toContain("Upload room scene photo");
    expect(catalogSource).toContain('data-testid="pelican-room-scene-photo-preview"');
    expect(catalogSource).toContain('alt="Current room scene photo"');
    expect(catalogSource).toContain("pelicanRoomSceneImageUrl");
    expect(catalogSource).toContain("roomSceneImageUrl: photos.roomSceneImageUrl");
    expect(catalogSource).toContain('target,');
    expect(catalogSource).toContain('useAsDesignerPhoto: target === "designer"');
    expect(catalogSource).toContain('alsoSetCatalogImage: target === "catalog"');
    expect(catalogSource).toContain("trimmedPelicanPhotoUrl");
    expect(catalogSource).toContain("catalogPhotoUrl");
    expect(catalogSource).toContain("pelicanItemSavePhotos");
    expect(catalogSource).toContain("productForVendorEdit.fetch");
    expect(catalogSource).toContain("productForVendorEdit.invalidate");
    expect(catalogSource).not.toContain("imageUrl: trimmedUrl");
    expect(catalogSource).toContain("White border trimmed automatically");
    expect(catalogSource).toContain("validatePelicanProductImageFile");
    expect(catalogSource).toContain("utils.pelican.adminList.invalidate()");
    expect(catalogSource).toContain("utils.pelican.categories.invalidate()");
    expect(catalogSource).toContain("utils.pelican.byCategory.invalidate()");
    expect(catalogSource).toContain("utils.pelican.bySlug.invalidate()");
    expect(catalogSource).toContain('id="pelican-edit-image"');
    expect(catalogSource).not.toContain("Use as Designer photo");
    expect(catalogSource).toContain('id="pelican-use-as-floor-tile"');
    expect(catalogSource).toContain("Use as floor tile");
    expect(catalogSource).toContain('data-testid="pelican-mosaic-use-options"');
    expect(catalogSource).toContain("Wall backsplash");
    expect(catalogSource).toContain("isMosaicCatalogItem(editingProduct)");
    expect(catalogSource).toContain("readUsableAsFloor(item)");
    expect(catalogSource).toContain("usableAsFloor");
    expect(catalogSource).toContain("Floor use");
    expect(catalogSource).toContain("setUsableAsFloor");
    expect(catalogSource).toContain("usableAsFloorSavePatch");
    expect(catalogSource).not.toContain("gemini");
    expect(catalogSource).not.toContain("banana");
    expect(catalogSource).not.toContain("createObjectURL");
    expect(catalogSource).toContain("isPelicanTileOrMosaicItem");
    expect(catalogSource).toContain("prepareDesignerTileUpload");
    expect(catalogSource).toContain('data-testid="pelican-designer-cleaned-preview"');
    expect(catalogSource).toContain('data-testid="pelican-designer-transparency-warning"');
    const checkerboard = readFileSync(resolve(process.cwd(), "client/src/lib/mosaicCheckerboard.ts"), "utf8");
    expect(checkerboard).toContain("This image has no transparency - mosaic edges may show seams");
    expect(catalogSource).toContain('uploadPelicanPhoto(file, "catalog")');
    expect(catalogSource).toContain('uploadPelicanPhoto(file, "roomScene")');
  });

  it("shows the Pelican room scene photo on flooring and mosaic product pages", () => {
    const productPage = readFileSync(resolve(process.cwd(), "client/src/pages/SurfacesProduct.tsx"), "utf8");
    expect(productPage).toContain("roomSceneImageUrl");
    expect(productPage).toContain("PelicanProductGallery");
    expect(productPage).toContain("FlooringTrimPicker");
  });

  it("routes Pelican vendors to the shipping profile editor", () => {
    expect(source).toContain("PelicanShippingProfilesPanel");
    expect(source).toContain("page === \"shipping\" && (isPelican");
    expect(source).toContain("distList.find((d: any) => d.id === activeDistributorId)");
  });
});
