import { describe, expect, it } from "vitest";
import {
  CLOZX_CATALOG, CLOZX_FINISHES, CLOZX_PARTS, CLOZX_PRICE_LABEL, CLOZX_PRICE_STATUS,
  clozxCanonicalFinish, clozxHangRailBottomIn, clozxPublicReferenceCatalog,
} from "./clozxCatalog";

describe("Quest CLOzX catalog", () => {
  it("publishes 2025 construction, mounting, partition heights, and color codes without official dealer prices", () => {
    expect(CLOZX_CATALOG.construction.core).toMatch(/3\/4/);
    expect(CLOZX_CATALOG.construction.shelfPins).toMatch(/5mm nickel/);
    expect(CLOZX_CATALOG.dimensions.standardPartitionDepthIn).toBe(14);
    expect(CLOZX_CATALOG.dimensions.planningBayWidthsIn).toEqual([12, 18, 24, 30, 36, 42]);
    expect(CLOZX_PARTS.some((part) => part.sku === "CLOZX-SHELF-FIX-12-SM10")).toBe(true);
    expect(CLOZX_PARTS.some((part) => part.sku === "CLOZX-DRAWER-12-SM10")).toBe(true);
    expect(CLOZX_CATALOG.drawerBox.system).toBe("Q-Box");
    expect(CLOZX_CATALOG.drawerBox.bottomAndBack).toMatch(/0\.625/);
    expect(CLOZX_CATALOG.drawerBox.maxDepthIn).toBe(22);
    expect(CLOZX_CATALOG.drawerBox.maxBoxHeightIn).toBe(10.125);
    expect(CLOZX_CATALOG.pulls.drillingNote).toMatch(/drilling for pulls is not included/i);
    expect(CLOZX_PARTS.some((part) => /CORNER|REVOLVE|CONTINUOUS-CURVED/i.test(part.sku))).toBe(false);
    expect(CLOZX_PARTS.every((part) => part.sku.startsWith("CLOZX-"))).toBe(true);
    expect(JSON.stringify(CLOZX_CATALOG)).not.toMatch(/Sauder|MasterTrac|2022 List/i);
    expect(JSON.stringify(CLOZX_PARTS)).toMatch(/placeholder SKU pending Quest dealer catalog/);
    expect(CLOZX_CATALOG.dimensions.partitions.map((part) => part.code)).toEqual(["P_24", "P_36", "P_48", "P_60", "P_77", "P_86", "P_96"]);
    expect(CLOZX_CATALOG.mounting.wallTrackHanging.standardRailBottomAboveFloorIn).toBe(82.5);
    expect(CLOZX_CATALOG.mounting.wallTrackFloor.toeKickHeightIn).toBe(3.75);
    expect(CLOZX_CATALOG.mounting.wallCleat.cleatWidthIn).toBe(3.75);
    expect(CLOZX_FINISHES).toContain("White Velvet");
    expect(CLOZX_CATALOG.colors.find((color) => color.code === "SM10")?.swatchSrc).toBe("/clozx/swatches/sm10.webp");
    expect(CLOZX_CATALOG.doorStyles.map((style) => style.id)).toEqual(["quest-pure", "quest-profile", "quest-profile-slim", "aluminum-af003", "aluminum-af017"]);
    expect(CLOZX_PRICE_STATUS).toBe("placeholder-estimated-reference");
    expect(CLOZX_PRICE_LABEL).toMatch(/placeholder/i);
    expect(JSON.stringify(CLOZX_PARTS)).not.toMatch(/dealerPrice|wholesale/i);
    expect(clozxHangRailBottomIn(86.4375)).toBe(82.5);
    expect(clozxCanonicalFinish("Glacier White")).toBe("White Velvet");
    expect(clozxPublicReferenceCatalog().length).toBe(CLOZX_PARTS.length);
  });
});
