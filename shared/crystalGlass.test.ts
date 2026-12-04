import { describe, expect, it } from "vitest";
import catalog from "./fixtures/doorStyleSideCatalog.json";
import {
  CRYSTAL_GLASS_UNFINISHED_FRAME,
  crystalGlassEmptyShelfCount,
  crystalGlassFrameColor,
  crystalGlassInteriorLightTakeoff,
  isMilestoneCrystalGlass,
  normalizeCrystalGlassType,
  planUsesMilestoneCrystalGlass,
  readCrystalGlassPlanSettings,
  readCrystalGlassType,
  saveCrystalGlassType,
  withCrystalGlassDoorProfile,
} from "./crystalGlass";

const crystal = catalog.find((row) => row.id === 390027);
const midnight = catalog.find((row) => row.id === 390028);

describe("Milestone Crystal Glass identity", () => {
  it("matches the catalog row and leaves the Drism Clear alias alone", () => {
    expect(crystal).toMatchObject({
      id: 390027,
      distributorId: 180001,
      styleCode: "CG",
      ourName: "Crystal Glass",
      aliasName: "Drism Clear (Preston)",
      finish: "Matching",
      doorStyle: "Glass",
    });
    expect(isMilestoneCrystalGlass(crystal)).toBe(true);
    expect(crystal?.aliasName).toBe("Drism Clear (Preston)");
  });

  it("does not match Midnight Glass, the alias alone, or a generic glass door", () => {
    expect(isMilestoneCrystalGlass(midnight)).toBe(false);
    expect(isMilestoneCrystalGlass({ id: 390028, ourName: "Midnight Glass", styleCode: "MG", distributorId: 180001, doorStyle: "Glass" })).toBe(false);
    expect(isMilestoneCrystalGlass({ aliasName: "Drism Clear (Preston)" })).toBe(false);
    expect(isMilestoneCrystalGlass({ ourName: "Crystal Glass" })).toBe(false);
    expect(isMilestoneCrystalGlass({ masterCode: "W3030GD" } as never)).toBe(false);
  });

  it("matches the style code and distributor when the id is absent", () => {
    expect(isMilestoneCrystalGlass({ styleCode: "CG", distributorId: 180001, ourName: "Crystal Glass" })).toBe(true);
    expect(isMilestoneCrystalGlass({ styleCode: "CG", distributorId: 210001 })).toBe(false);
  });
});

describe("Crystal Glass frame, glass type, and lighting", () => {
  it("uses a black frame while the finish is still Matching or only the swatch neutral", () => {
    expect(crystalGlassFrameColor(crystal)).toBe(CRYSTAL_GLASS_UNFINISHED_FRAME);
    expect(crystalGlassFrameColor({ finish: "Matching", color: "#f2f0ea", renderHex: "#e1e0de" })).toBe(CRYSTAL_GLASS_UNFINISHED_FRAME);
    expect(crystalGlassFrameColor({ finish: "", color: null })).toBe(CRYSTAL_GLASS_UNFINISHED_FRAME);
  });

  it("follows a chosen finish color", () => {
    expect(crystalGlassFrameColor({ finish: "White", color: "#f7f6f3" })).toBe("#f7f6f3");
    expect(crystalGlassFrameColor({ finish: "Matching", doorColorSource: "hex", doorColorSourceValue: { hex: "#4f5549" } })).toBe("#4f5549");
    expect(crystalGlassFrameColor({ finish: "Navy", color: null })).toBe("#435b77");
  });

  it("defaults the style-wide glass type to ribbed and keeps lighting unpriced", () => {
    expect(normalizeCrystalGlassType(undefined)).toBe("ribbed");
    expect(normalizeCrystalGlassType("Clear")).toBe("clear");
    expect(normalizeCrystalGlassType("frosted")).toBe("frosted");
    expect(crystalGlassInteriorLightTakeoff()).toBeNull();
    expect(crystalGlassEmptyShelfCount(30)).toBe(2);
    expect(crystalGlassEmptyShelfCount(12)).toBe(1);
    expect(crystalGlassEmptyShelfCount(42)).toBe(3);
  });

  it("stores one glass type for the style and reads plan lighting separately", () => {
    const memory = new Map<string, string>();
    const store = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
    };
    expect(readCrystalGlassType(390027, store)).toBe("ribbed");
    saveCrystalGlassType(390027, "frosted", store);
    expect(readCrystalGlassType(390027, store)).toBe("frosted");
    expect(readCrystalGlassPlanSettings({ crystalGlassType: "clear", crystalGlassInteriorLight: true })).toEqual({
      glassType: "clear",
      interiorLight: true,
    });
  });

  it("attaches glass settings only to Crystal Glass profiles", () => {
    const crystalProfile = withCrystalGlassDoorProfile(crystal, { doorStyle: "Glass" }, { glassType: "clear", interiorLight: true });
    expect(crystalProfile).toMatchObject({
      doorStyle: "Glass",
      crystalGlass: { glassType: "clear", frameColor: CRYSTAL_GLASS_UNFINISHED_FRAME, interiorLight: true },
    });
    const midnightProfile = { doorStyle: "Glass" };
    expect(withCrystalGlassDoorProfile(midnight, midnightProfile, { glassType: "clear", interiorLight: true })).toBe(midnightProfile);
    expect(planUsesMilestoneCrystalGlass([null, 12, 390027])).toBe(true);
    expect(planUsesMilestoneCrystalGlass([390028, 12], [midnight!])).toBe(false);
  });
});
