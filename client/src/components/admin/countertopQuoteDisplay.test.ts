import { describe, expect, it } from "vitest";
import {
  CORIAN_SHEET_SQ_FT,
  countertopQuoteSlabsNeeded,
  countertopQuoteStyleDetails,
  formatQuoteDateCT,
} from "./countertopQuoteDisplay";

describe("formatQuoteDateCT", () => {
  it("shows the quote date in Central time with a CT label", () => {
    // 17:47 UTC on Nov 25 2026 is 11:47 AM CST.
    expect(formatQuoteDateCT(new Date("2026-11-25T17:47:00Z"))).toBe("Nov 25, 2026, 11:47 AM CT");
    expect(formatQuoteDateCT("2026-11-25T17:47:00Z")).toBe("Nov 25, 2026, 11:47 AM CT");
  });

  it("uses daylight time in summer", () => {
    expect(formatQuoteDateCT("2026-07-04T15:05:00Z")).toBe("Jul 4, 2026, 10:05 AM CT");
  });

  it("returns null for missing or bad dates", () => {
    expect(formatQuoteDateCT(null)).toBeNull();
    expect(formatQuoteDateCT("")).toBeNull();
    expect(formatQuoteDateCT("not a date")).toBeNull();
  });
});

describe("countertopQuoteStyleDetails", () => {
  it("shows the material column", () => {
    expect(countertopQuoteStyleDetails({ material: "Quartz" })).toEqual([{ label: "Material", value: "Quartz" }]);
  });

  it("returns nothing when no style was recorded", () => {
    expect(countertopQuoteStyleDetails({ material: null, roomData: { width: 144, depth: 120 } })).toEqual([]);
    expect(countertopQuoteStyleDetails({ material: "  ", roomData: null })).toEqual([]);
  });

  it("adds a specific island top only when roomData really holds a known one", () => {
    const roomData = { width: 144, persistedEntities: { island: { countertopMaterialId: "carrara-marble" } } };
    expect(countertopQuoteStyleDetails({ material: "Marble", roomData })).toEqual([
      { label: "Material", value: "Marble" },
      { label: "Island top", value: "Carrara Marble" },
    ]);
    const unknown = { persistedEntities: { island: { countertopMaterialId: "mystery" } } };
    expect(countertopQuoteStyleDetails({ material: null, roomData: unknown })).toEqual([]);
  });

  it("reads explicit style, color and edge fields and JSON strings", () => {
    const roomData = JSON.stringify({ countertopStyle: "Calacatta Gold", countertopColor: "White", edgeProfileId: "bullnose" });
    expect(countertopQuoteStyleDetails({ material: "Quartz", roomData })).toEqual([
      { label: "Material", value: "Quartz" },
      { label: "Style", value: "Calacatta Gold" },
      { label: "Color", value: "White" },
      { label: "Edge", value: "Full Bullnose" },
    ]);
  });
});

describe("countertopQuoteSlabsNeeded", () => {
  it("uses the 30 x 144 inch Corian sheet (30 sq ft)", () => {
    expect(CORIAN_SHEET_SQ_FT).toBe(30);
  });

  it("rounds up to whole slabs, no partials", () => {
    expect(countertopQuoteSlabsNeeded(32.5)).toBe(2);
    expect(countertopQuoteSlabsNeeded("32.50")).toBe(2); // decimal column arrives as a string
    expect(countertopQuoteSlabsNeeded(30)).toBe(1);
    expect(countertopQuoteSlabsNeeded(30.01)).toBe(2);
    expect(countertopQuoteSlabsNeeded(0.5)).toBe(1);
    expect(countertopQuoteSlabsNeeded(60)).toBe(2);
    expect(countertopQuoteSlabsNeeded(91)).toBe(4);
  });

  it("shows nothing for a missing, zero or bad area", () => {
    expect(countertopQuoteSlabsNeeded(null)).toBeNull();
    expect(countertopQuoteSlabsNeeded(undefined)).toBeNull();
    expect(countertopQuoteSlabsNeeded("")).toBeNull();
    expect(countertopQuoteSlabsNeeded(0)).toBeNull();
    expect(countertopQuoteSlabsNeeded("0.00")).toBeNull();
    expect(countertopQuoteSlabsNeeded(-5)).toBeNull();
    expect(countertopQuoteSlabsNeeded("abc")).toBeNull();
  });
});

describe("countertopQuotePieceSlabs (Tom, Nov 30 2026)", () => {
  it("returns null without a saved design or slab size, so the card keeps the square-foot fallback", async () => {
    const { countertopQuotePieceSlabs } = await import("./countertopQuoteDisplay");
    expect(countertopQuotePieceSlabs({ id: 1 })).toBeNull();
    expect(countertopQuotePieceSlabs({ id: 2, roomData: { width: 144, depth: 120 }, placedCabinets: [] })).toBeNull();
  });

  it("counts slabs from the quote's pieces, the product's slab size and the seam choice", async () => {
    const { countertopQuotePieceSlabs } = await import("./countertopQuoteDisplay");
    const base = (uid: string, x: number) => ({ uid, cabinetId: 1, masterCode: "B36", description: "Base 36", width: 36, depth: 24, height: 34.5, x, y: 0, rotation: 0, placement: "base" });
    const roomData = (seam: "seams" | "no-seams") => ({
      width: 200, depth: 120,
      quoteFabrication: { selectedSurfaces: [{ name: "Quartz", category: "Quartz Slabs (Countertops)", size: '126" x 63"' }], countertopSeamMode: seam },
    });
    const placed = [base("a", 0), base("b", 36), base("c", 72)];
    const result = countertopQuotePieceSlabs({ id: 3, roomData: roomData("no-seams"), placedCabinets: placed });
    expect(result).toMatchObject({ slabs: 1, seamMode: "no-seams" });
    expect(result?.note).toMatch(/^No seams: 1 piece \(108×25\.5\) on 126×63 slabs = 1 slab$/);
  });
});
