import { describe, expect, it } from "vitest";
import {
  documentMatchesLibrarySearch,
  documentMatchesLibraryTab,
  filterAndSortLibraryDocuments,
  libraryFilterTabForCategory,
  libraryTabCounts,
  parseLibraryFilterTab,
  readLibraryFilterTabFromSearch,
  sortLibraryDocuments,
  writeLibraryFilterTabToUrl,
} from "./libraryAdminFilters";

const rows = [
  { id: 1, title: "Showroom ad", description: "Holiday video", category: "Video Ads", createdAt: "2026-12-20T12:00:00.000Z" },
  { id: 2, title: "Sales brochure", description: "Customer overview", category: "Sales", createdAt: "2026-11-05T10:00:00.000Z" },
  { id: 3, title: "Brand kit", description: "Logos and colors", category: "Marketing", createdAt: "2026-12-01T10:00:00.000Z" },
  { id: 4, title: "Internal strategy", description: "Admin only notes", category: "Internal", createdAt: "2026-12-24T18:00:00.000Z" },
  { id: 5, title: "Portal brochure", description: null, category: "Sales & Marketing", createdAt: "2026-10-02T15:00:00.000Z" },
  { id: 6, title: "SolidTrac Catalog", description: "Product literature", category: "Product Catalogs", createdAt: null },
  { id: 7, title: "Price list", description: "Dealer pricing", category: "Pricing", createdAt: "2026-09-01T00:00:00.000Z" },
  { id: 8, title: "Unknown bucket", description: "Legacy row", category: "Archive", createdAt: "2026-08-01T00:00:00.000Z" },
];

describe("library admin filters", () => {
  it("maps named categories to their tabs and everything else to Other", () => {
    expect(libraryFilterTabForCategory("Video Ads")).toBe("video-ads");
    expect(libraryFilterTabForCategory("Marketing")).toBe("marketing");
    expect(libraryFilterTabForCategory("Sales")).toBe("sales");
    expect(libraryFilterTabForCategory("Internal")).toBe("other");
    expect(libraryFilterTabForCategory("Sales & Marketing")).toBe("other");
    expect(libraryFilterTabForCategory("Product Catalogs")).toBe("other");
    expect(libraryFilterTabForCategory("General")).toBe("other");
    expect(libraryFilterTabForCategory("Archive")).toBe("other");
    expect(documentMatchesLibraryTab("Sales", "all")).toBe(true);
    expect(documentMatchesLibraryTab("Sales", "sales")).toBe(true);
    expect(documentMatchesLibraryTab("Sales & Marketing", "sales")).toBe(false);
  });

  it("reads the selected tab from the URL query", () => {
    expect(parseLibraryFilterTab("video-ads")).toBe("video-ads");
    expect(parseLibraryFilterTab("Video Ads")).toBe("video-ads");
    expect(parseLibraryFilterTab("nope")).toBe("all");
    expect(readLibraryFilterTabFromSearch("?tab=affiliate-literature&library=training")).toBe("training");
    expect(writeLibraryFilterTabToUrl("legal", "https://example.test/admin?tab=affiliate-literature")).toBe(
      "/admin?tab=affiliate-literature&library=legal",
    );
    expect(writeLibraryFilterTabToUrl("all", "https://example.test/admin?tab=affiliate-literature&library=legal")).toBe(
      "/admin?tab=affiliate-literature",
    );
  });

  it("searches title and description, then sorts newest, oldest, and A–Z", () => {
    expect(documentMatchesLibrarySearch(rows[0], "holiday")).toBe(true);
    expect(documentMatchesLibrarySearch(rows[1], "customer")).toBe(true);
    expect(documentMatchesLibrarySearch(rows[1], "holiday")).toBe(false);

    expect(sortLibraryDocuments(rows, "newest").map((row) => row.id)).toEqual([4, 1, 3, 2, 5, 7, 8, 6]);
    expect(sortLibraryDocuments(rows, "oldest").map((row) => row.id)).toEqual([8, 7, 5, 2, 3, 1, 4, 6]);
    expect(sortLibraryDocuments(rows, "az").map((row) => row.title)).toEqual([
      "Brand kit",
      "Internal strategy",
      "Portal brochure",
      "Price list",
      "Sales brochure",
      "Showroom ad",
      "SolidTrac Catalog",
      "Unknown bucket",
    ]);
  });

  it("counts tabs after search and filters the visible rows", () => {
    expect(libraryTabCounts(rows, "")).toEqual({
      all: 8,
      "video-ads": 1,
      marketing: 1,
      sales: 1,
      training: 0,
      installation: 0,
      pricing: 1,
      legal: 0,
      other: 4,
    });
    expect(libraryTabCounts(rows, "brochure")).toMatchObject({ all: 2, sales: 1, other: 1 });
    expect(filterAndSortLibraryDocuments(rows, { tab: "other", query: "", sort: "az" }).map((row) => row.title)).toEqual([
      "Internal strategy",
      "Portal brochure",
      "SolidTrac Catalog",
      "Unknown bucket",
    ]);
    expect(filterAndSortLibraryDocuments(rows, { tab: "sales", query: "customer", sort: "newest" }).map((row) => row.id)).toEqual([2]);
  });
});
