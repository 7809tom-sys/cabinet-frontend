import { describe, expect, it } from "vitest";
import { flooringSceneTextureUrl, isDesignerPaletteItemVisible } from "./designerTileMosaicCatalog";
import {
  IMAGELESS_PLANK_PHOTOS,
  flooringCardPhotoUrl,
  flooringRowHasVisual,
  flooringSuppliedTextureUrl,
  siblingCatalogFloorImageUrl,
} from "./flooringImagelessPlankPhotos";

const options = {
  isBathroom: false,
  hasVerifiedFixtureProfile: () => false,
  matchesCountertopSwatch: () => true,
};

describe("reviewed Pelican photos for imageless short-name planks", () => {
  it("covers the 16 catalog ids and never uses a room or chart photo as the floor", () => {
    expect(IMAGELESS_PLANK_PHOTOS.map((row) => row.id)).toEqual([
      39, 77, 113, 115, 124, 212, 235, 290, 305, 398, 420, 1165, 1238, 1264, 1313, 1331,
    ]);
    for (const row of IMAGELESS_PLANK_PHOTOS) {
      expect(row.floorImageUrl).not.toEqual(row.cardImageUrl);
      expect(row.notFloorImageUrls).toContain(row.cardImageUrl);
      expect(row.notFloorImageUrls).not.toContain(row.floorImageUrl);
      expect(row.floorImageKind).toBe("flat-top-down-plank-field");
      expect(flooringSceneTextureUrl({
        id: row.id,
        category: "Flooring",
        name: row.pelicanCode,
        imageUrl: null,
        materialImageUrl: null,
        designerRenderReady: false,
        hasSwatch: false,
      })).toBe(row.floorImageUrl);
      expect(flooringSceneTextureUrl({
        id: row.id,
        imageUrl: row.cardImageUrl,
        materialImageUrl: null,
        designerRenderReady: false,
      })).toBe(row.floorImageUrl);
      expect(flooringCardPhotoUrl({ id: row.id, name: row.pelicanCode, imageUrl: null })).toBe(row.cardImageUrl);
    }
  });

  it("keeps Stone, Calden, Broadway, and Acorn on the flat field, not the room or the variations chart", () => {
    const stone = IMAGELESS_PLANK_PHOTOS.find((row) => row.id === 1264)!;
    const calden = IMAGELESS_PLANK_PHOTOS.find((row) => row.id === 124)!;
    const broadway = IMAGELESS_PLANK_PHOTOS.find((row) => row.id === 115)!;
    const acorn = IMAGELESS_PLANK_PHOTOS.find((row) => row.id === 39)!;
    expect(stone.floorImageUrl).toContain("StonePlanks");
    expect(stone.cardImageUrl).toContain("StoneRoom");
    expect(calden.floorImageUrl).toContain("CaldenInstalled");
    expect(calden.notFloorImageUrls.some((url) => url.includes("CaldenPlanks"))).toBe(true);
    expect(broadway.floorImageUrl).toContain("BroadwayPlanks");
    expect(acorn.floorImageUrl).toContain("AcornPlanks");
    expect(acorn.cardImageUrl).toContain("AcornRoom");
  });

  it("falls back to a same-color sibling swatch only when Pelican published no flat photo", () => {
    const peers = [
      { id: 1, name: "Widget", category: "Flooring", imageUrl: null, materialImageUrl: null },
      { id: 2, name: "Widget 20mil Dryback Planks", category: "Flooring", imageUrl: "/manus-storage/pelican/widget.png", materialImageUrl: null },
    ];
    expect(siblingCatalogFloorImageUrl(peers[0], peers)).toBe("/manus-storage/pelican/widget.png");
    expect(flooringSuppliedTextureUrl(peers[0], peers)).toBe("/manus-storage/pelican/widget.png");
    expect(flooringRowHasVisual(peers[0], peers)).toBe(true);
    expect(flooringRowHasVisual(
      { id: 3, name: "Nameless", category: "Flooring", imageUrl: null, materialImageUrl: null },
      peers,
    )).toBe(false);
    expect(flooringRowHasVisual({ id: 9, name: "Sink", category: "Sinks & Faucets", imageUrl: null })).toBe(true);
  });

  it("hides a flooring row the catalog marked showInDesigner false", () => {
    expect(isDesignerPaletteItemVisible({
      category: "Flooring",
      subCategory: "Planks & Flooring",
      name: "Acorn",
      sellPrice: 80,
      showInDesigner: false,
      isActive: true,
      imageUrl: null,
    }, options)).toBe(false);
  });
});
