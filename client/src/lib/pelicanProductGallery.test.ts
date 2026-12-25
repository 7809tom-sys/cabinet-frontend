import { describe, expect, it } from "vitest";
import {
  pelicanProductGalleryHasSwitcher,
  pelicanProductGalleryImages,
  pelicanProductShowsRoomSceneGallery,
} from "./pelicanProductGallery";

describe("Pelican flooring and mosaic product gallery", () => {
  it("shows a switcher when the room scene is a different photo from the catalog close-up", () => {
    const product = {
      category: "Flooring",
      imageUrl: "/closeup.webp",
      roomSceneImageUrl: "/room.webp",
    };
    expect(pelicanProductShowsRoomSceneGallery(product)).toBe(true);
    expect(pelicanProductGalleryImages(product)).toEqual([
      { url: "/closeup.webp", kind: "material", label: "Material photo" },
      { url: "/room.webp", kind: "roomScene", label: "Installed room" },
    ]);
    expect(pelicanProductGalleryHasSwitcher(product)).toBe(true);
  });

  it("falls back to the single catalog photo when the room scene is empty or the same URL", () => {
    expect(pelicanProductGalleryImages({
      category: "Flooring",
      imageUrl: "/closeup.webp",
      roomSceneImageUrl: null,
    })).toEqual([{ url: "/closeup.webp", kind: "material", label: "Material photo" }]);
    expect(pelicanProductGalleryHasSwitcher({
      category: "Tile & Mosaic",
      imageUrl: "/sheet.webp",
      roomSceneImageUrl: "/sheet.webp",
    })).toBe(false);
    expect(pelicanProductGalleryImages({
      category: "Tile & Mosaic",
      imageUrl: "  /sheet.webp  ",
      roomSceneImageUrl: "/sheet.webp",
    })).toEqual([{ url: "/sheet.webp", kind: "material", label: "Material photo" }]);
  });

  it("does not add a room-scene switcher on unrelated Pelican categories", () => {
    expect(pelicanProductGalleryImages({
      category: "Sinks & Faucets",
      imageUrl: "/sink.webp",
      roomSceneImageUrl: "/sink-room.webp",
    })).toEqual([{ url: "/sink.webp", kind: "material", label: "Material photo" }]);
  });
});
