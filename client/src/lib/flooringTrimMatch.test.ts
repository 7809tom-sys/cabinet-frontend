import { describe, expect, it } from "vitest";
import {
  flooringLineName,
  flooringTrimType,
  groupMatchingFlooringTrim,
  matchingFlooringTrimForProduct,
} from "./flooringTrimMatch";

const floor = {
  id: 73,
  name: "Aveline 20mil Vinyl Flooring",
  category: "Flooring",
  subCategory: "Planks & Flooring",
};

const catalog = [
  { id: 76, name: "Aveline T-Molding", pelicanCode: "Aveline T-Molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 18.56 },
  { id: 75, name: "Aveline Reducer", pelicanCode: "Aveline Reducer", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 18.56 },
  { id: 74, name: "Aveline Quarter Round", pelicanCode: "Aveline Quarter Round", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 18.56 },
  { id: 68, name: "Aveline 12mil Stair Nose", pelicanCode: "Aveline 12mil Stair Nose", category: "Flooring", subCategory: "Mouldings & Trim", sellPrice: 48.26 },
  { id: 72, name: "Aveline 20mil Stair Nose", pelicanCode: "Aveline 20mil Stair Nose", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 48.26 },
  { id: 60, name: "Astoria T-Molding", pelicanCode: "Astoria T-Molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 24.34 },
  { id: 172, name: "Crest T-Molding", pelicanCode: "Crest T-Molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 25.58 },
  { id: 170, name: "Crest End Cap", pelicanCode: "Crest End Cap", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 25.58 },
  { id: 48, name: "ArtisanEdge Primed Pine Baseboard Molding", pelicanCode: "ArtisanEdge Primed Pine Baseboard Molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 42.88 },
  { id: 1203, name: "Shoe Molding", pelicanCode: "Shoe Molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 8.23 },
  { id: 73, name: "Aveline 20mil Vinyl Flooring", pelicanCode: "Aveline 20mil Vinyl Flooring", category: "Flooring", subCategory: "Planks & Flooring", sellPrice: 49.09 },
  { id: 999, name: "Aveline T-Molding inactive", pelicanCode: "Aveline T-Molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 18.56, isActive: false },
];

describe("flooring trim matching", () => {
  it("reads the flooring line from the catalog name", () => {
    expect(flooringLineName("Aveline 20mil Vinyl Flooring")).toBe("aveline");
    expect(flooringLineName("Crest 20mil Vinyl Flooring")).toBe("crest");
    expect(flooringTrimType("Aveline 12mil Stair Nose")).toBe("Stair Nose");
    expect(flooringTrimType("Astoria Reducer Molding")).toBe("Reducer");
    expect(flooringTrimType("Astoria Multi-Functional Molding")).toBe("Multi-Functional Molding");
  });

  it("returns every trim for the flooring line, including both stair-nose thicknesses", () => {
    const matched = matchingFlooringTrimForProduct(floor, catalog);
    expect(matched.map((row) => row.name)).toEqual([
      "Aveline T-Molding",
      "Aveline Reducer",
      "Aveline Quarter Round",
      "Aveline 12mil Stair Nose",
      "Aveline 20mil Stair Nose",
      "ArtisanEdge Primed Pine Baseboard Molding",
      "Shoe Molding",
    ]);
    expect(matched.every((row) => row.sellPrice != null && row.sellPrice > 0)).toBe(true);
    expect(matched.map((row) => row.name)).not.toContain("Astoria T-Molding");
    expect(matched.map((row) => row.name)).not.toContain("Crest T-Molding");
  });

  it("matches stone-look tile lines and groups the picker by trim type", () => {
    const crest = matchingFlooringTrimForProduct({
      id: 169,
      name: "Crest 20mil Vinyl Flooring",
      category: "Flooring",
      subCategory: "Planks & Flooring",
    }, catalog);
    expect(crest.map((row) => row.name)).toEqual([
      "Crest T-Molding",
      "Crest End Cap",
      "ArtisanEdge Primed Pine Baseboard Molding",
      "Shoe Molding",
    ]);
    expect(groupMatchingFlooringTrim(crest).map((group) => group.type)).toEqual([
      "T-Molding",
      "End Cap",
      "Baseboard",
      "Shoe Molding",
    ]);
  });

  it("does not offer trim on a trim product page or a non-flooring product", () => {
    expect(matchingFlooringTrimForProduct({
      id: 76,
      name: "Aveline T-Molding",
      category: "Flooring",
      subCategory: "Moldings & Trim",
    }, catalog)).toEqual([]);
    expect(matchingFlooringTrimForProduct({
      id: 1,
      name: "Farm sink",
      category: "Sinks & Faucets",
      subCategory: "Sinks",
    }, catalog)).toEqual([]);
  });
});
