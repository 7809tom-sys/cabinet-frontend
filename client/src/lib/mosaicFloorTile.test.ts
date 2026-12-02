import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  descriptionMarksUsableAsFloor,
  floorCapableMosaics,
  hasExplicitUsableAsFloor,
  isMosaicCatalogItem,
  isMosaicFloorProduct,
  isSelectableDesignerFloorMosaic,
  mosaicApplicationBadgeLabel,
  mosaicApplicationUse,
  mosaicFloorPatternDegrees,
  mosaicFloorPatternLabel,
  mosaicFloorPatternOrStraight,
  mosaicFloorUv,
  readUsableAsFloor,
  shopFlooringWithFloorMosaics,
  usableAsFloorSavePatch,
} from "./mosaicFloorTile";

const mosaic = {
  category: "Tile & Mosaic",
  subCategory: "Mosaic",
  name: "Arctic Vail",
  sellPrice: 34,
  showInDesigner: true,
  isActive: true,
};

describe("Pelican mosaic floor tile flag", () => {
  it("treats a missing flag as wall backsplash only", () => {
    expect(readUsableAsFloor(null)).toBe(false);
    expect(readUsableAsFloor({})).toBe(false);
    expect(readUsableAsFloor({ usableAsFloor: false })).toBe(false);
    expect(readUsableAsFloor({ usableAsFloor: 0 })).toBe(false);
    expect(readUsableAsFloor({ usableAsFloor: "false" })).toBe(false);
    expect(readUsableAsFloor({ usableAsFloor: true })).toBe(true);
    expect(readUsableAsFloor({ usableAsFloor: 1 })).toBe(true);
    expect(readUsableAsFloor({ usableAsFloor: null })).toBe(false);
    expect(hasExplicitUsableAsFloor({})).toBe(false);
    expect(hasExplicitUsableAsFloor({ usableAsFloor: null })).toBe(false);
    expect(hasExplicitUsableAsFloor({ usableAsFloor: 0 })).toBe(true);
  });

  it("reads Use on Wall & Floor from the description when the flag is unset", () => {
    const floorPhrase = "11.14 x 12.09 x 8mm Marble Mosaic - Use on Wall & Floor";
    expect(descriptionMarksUsableAsFloor({ description: floorPhrase })).toBe(true);
    expect(readUsableAsFloor({ description: floorPhrase })).toBe(true);
    expect(readUsableAsFloor({ usableAsFloor: null, description: floorPhrase })).toBe(true);
    expect(readUsableAsFloor({ usableAsFloor: false, description: floorPhrase })).toBe(false);
    expect(readUsableAsFloor({ description: "Marble Mosaic - Use on Wall" })).toBe(false);
    expect(readUsableAsFloor({ description: "Marble Mosaic - Use on Wall Without Water" })).toBe(false);
    expect(mosaicApplicationBadgeLabel(mosaicApplicationUse({
      ...mosaic,
      description: floorPhrase,
    }))).toBe("Use for: Wall / Floor");
    expect(mosaicApplicationBadgeLabel(mosaicApplicationUse({
      ...mosaic,
      description: "Use on Wall Without Water",
    }))).toBe("Use for: Wall");
    expect(mosaicApplicationUse({
      category: "Flooring",
      subCategory: "Planks & Flooring",
      description: floorPhrase,
    })).toBeNull();
  });

  it("shows the checkbox only for Mosaic in Tile & Mosaic", () => {
    expect(isMosaicCatalogItem(mosaic)).toBe(true);
    expect(isMosaicCatalogItem({ ...mosaic, subCategory: "Tile" })).toBe(false);
    expect(isMosaicCatalogItem({ category: "Flooring", subCategory: "Mosaic", name: "Look" })).toBe(false);
  });

  it("lets a checked mosaic into the floor list and keeps an unchecked mosaic out", () => {
    const rows = [
      { ...mosaic, id: 1, usableAsFloor: true },
      { ...mosaic, id: 2, name: "Moonstone Hex", usableAsFloor: false },
      { ...mosaic, id: 3, name: "No flag yet" },
      { ...mosaic, id: 4, name: "Field", subCategory: "Tile", usableAsFloor: true },
      { ...mosaic, id: 5, name: "Hidden", usableAsFloor: true, showInDesigner: false },
    ];
    expect(floorCapableMosaics(rows).map((row) => row.id)).toEqual([1]);
    expect(isSelectableDesignerFloorMosaic(rows[1]!)).toBe(false);
    expect(isMosaicFloorProduct({ category: "Flooring", subCategory: "Planks & Flooring", name: "Mosaic Look Plank" })).toBe(false);
  });

  it("lets a description-rated mosaic into the floor list without changing its category", () => {
    const plank = {
      id: 9,
      category: "Flooring",
      subCategory: "Planks & Flooring",
      name: "Oak Plank",
      sellPrice: 40,
      showInDesigner: true,
      isActive: true,
    };
    const carbon = {
      ...mosaic,
      id: 12,
      name: "Carbon Hex",
      description: "Marble Mosaic - Use on Wall & Floor",
    };
    const wallOnly = {
      ...mosaic,
      id: 13,
      name: "Arctic Vail",
      description: "Marble Mosaic - Use on Wall",
    };
    const union = shopFlooringWithFloorMosaics([plank], [carbon, wallOnly]);
    expect(union.map((row) => row.id)).toEqual([9, 12]);
    expect(union[1]).toMatchObject({ category: "Tile & Mosaic", subCategory: "Mosaic" });
    expect(shopFlooringWithFloorMosaics([plank], [carbon], false).map((row) => row.id)).toEqual([9]);
    expect(isMosaicFloorProduct(carbon)).toBe(true);
    expect(usableAsFloorSavePatch(carbon, true)).toEqual({});
    expect(usableAsFloorSavePatch({ ...carbon, usableAsFloor: true }, true)).toEqual({ usableAsFloor: true });
    expect(usableAsFloorSavePatch(carbon, false)).toEqual({ usableAsFloor: false });
    expect(usableAsFloorSavePatch(plank, true)).toEqual({});
  });
});

describe("floor mosaic shop and designer wiring", () => {
  it("unions floor mosaics onto the Flooring shop page and keeps the mosaic pattern dialog", () => {
    const category = readFileSync(resolve(process.cwd(), "client/src/pages/SurfacesCategory.tsx"), "utf8");
    const design = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");
    const card = readFileSync(resolve(process.cwd(), "client/src/components/pelican/PelicanProductCard.tsx"), "utf8");
    const product = readFileSync(resolve(process.cwd(), "client/src/pages/SurfacesProduct.tsx"), "utf8");
    expect(category).toContain("shopFlooringWithFloorMosaics");
    expect(category).toContain('category: "Tile & Mosaic"');
    expect(card).toContain("MosaicApplicationBadge");
    expect(product).toContain("MosaicApplicationBadge");
    const floorBranch = design.slice(design.indexOf('if (role === "flooring")'), design.indexOf('} else if (role === "backsplash")'));
    expect(floorBranch.indexOf("isMosaicFloorProduct(item)")).toBeGreaterThan(-1);
    expect(floorBranch.indexOf("setMosaicFloorPrompt(item)")).toBeLessThan(floorBranch.indexOf("setFlooringAccessoryPromptFloor(item)"));
  });
});

describe("mosaic floor pattern", () => {
  it("defaults an older design to Straight (90°)", () => {
    expect(mosaicFloorPatternOrStraight(undefined)).toBe("straight");
    expect(mosaicFloorPatternOrStraight(null)).toBe("straight");
    expect(mosaicFloorPatternOrStraight("brick")).toBe("straight");
    expect(mosaicFloorPatternLabel(null)).toBe("Straight (90°)");
    expect(mosaicFloorPatternDegrees(null)).toBe(0);
    expect(mosaicFloorPatternDegrees("diagonal")).toBe(45);
  });

  it("rotates the sheet 45° along the continuous pitch and leaves Straight square to the walls", () => {
    expect(mosaicFloorUv(12, 0, 12, 12, "straight")).toEqual({ u: 1, v: 0 });
    const diagonal = mosaicFloorUv(12, 0, 12, 12, "diagonal");
    expect(diagonal.u).toBeCloseTo(Math.SQRT1_2);
    expect(diagonal.v).toBeCloseTo(-Math.SQRT1_2);
    const step = 12 * Math.SQRT1_2;
    const next = mosaicFloorUv(step, step, 12, 12, "diagonal");
    expect(next.u).toBeCloseTo(1);
    expect(next.v).toBeCloseTo(0);
  });
});
