import { describe, expect, it } from "vitest";
import {
  isStoneLookFloorTile,
  isTwelveByTwentyFourFlooring,
  stoneLookFloorTileSizeIn,
  threeDFloorTextureAlreadyLaid,
} from "./flooringStoneLookTile";

describe("Pelican 12x24 stone-look floor tiles", () => {
  it("recognizes the six Core Collection tiles and any 12 x 24 size string", () => {
    for (const name of [
      "Crest 20mil Vinyl Flooring",
      "Flint 20mil Vinyl Flooring",
      "Nova 20mil Vinyl Flooring",
      "Ridge 20mil Vinyl Flooring",
      "Slate 20mil Vinyl Flooring",
      "Terra 20mil Vinyl Flooring",
    ]) {
      expect(isStoneLookFloorTile({ name, category: "Flooring", subCategory: "Planks & Flooring" })).toBe(true);
    }
    expect(isTwelveByTwentyFourFlooring({ name: "Custom tile", size: '12" x 24"' })).toBe(true);
    expect(isTwelveByTwentyFourFlooring({ description: 'Sold as 12"x24" tiles' })).toBe(true);
    expect(isStoneLookFloorTile({ name: "Aveline 20mil Vinyl Flooring", size: '7" x 48"', category: "Flooring" })).toBe(false);
  });

  it("keeps 12 by 24 proportions and detects a pre-laid staggered floor photo", () => {
    expect(stoneLookFloorTileSizeIn({ size: '12" x 24"' })).toEqual({ widthIn: 12, heightIn: 24 });
    expect(stoneLookFloorTileSizeIn({ name: "Crest 20mil Vinyl Flooring" })).toEqual({ widthIn: 12, heightIn: 24 });
    expect(threeDFloorTextureAlreadyLaid("/manus-storage/aveline_20mil_7x48_staggered_floor_2675d409.webp")).toBe(true);
    expect(threeDFloorTextureAlreadyLaid("https://cdn.shopify.com/s/files/AvilesPlanks.jpg")).toBe(false);
  });
});
