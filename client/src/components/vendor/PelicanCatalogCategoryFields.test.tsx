// @vitest-environment jsdom

import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { PelicanCatalogCategoryFields } from "./PelicanCatalogCategoryFields";

beforeAll(() => {
  const proto = window.HTMLElement.prototype as unknown as Record<string, unknown>;
  proto.hasPointerCapture ??= () => false;
  proto.setPointerCapture ??= () => undefined;
  proto.releasePointerCapture ??= () => undefined;
  proto.scrollIntoView ??= () => undefined;
});

afterEach(cleanup);

const subcategoriesByCategory: Record<string, string[]> = {
  "Tile & Mosaic": ["Mosaic", "Tile", "Bathroom Sinks"],
  Flooring: ["Planks & Flooring", "Underlayment"],
  "Samples": [],
};

function Harness({ loading = false, initialSubCategory = "Mosaic" }: { loading?: boolean; initialSubCategory?: string }) {
  const [value, setValue] = useState({ category: "Tile & Mosaic", subCategory: initialSubCategory });
  return (
    <>
      <PelicanCatalogCategoryFields
        category={value.category}
        subCategory={value.subCategory}
        categories={["Tile & Mosaic", "Flooring", "Samples"]}
        subcategories={loading ? [] : (subcategoriesByCategory[value.category] ?? [])}
        subcategoriesLoading={loading}
        onCategoryChange={(category) => setValue((current) => ({
          category,
          subCategory: current.category === category ? current.subCategory : "",
        }))}
        onSubCategoryChange={(subCategory) => setValue((current) => ({ ...current, subCategory }))}
      />
      <output data-testid="selected-category">{value.category}</output>
      <output data-testid="selected-subcategory">{value.subCategory}</output>
    </>
  );
}

describe("PelicanCatalogCategoryFields", () => {
  it("shows the stored placement and clears the old sub-category when the category changes", () => {
    render(<Harness />);
    expect(screen.getByTestId("selected-category").textContent).toBe("Tile & Mosaic");
    expect(screen.getByTestId("selected-subcategory").textContent).toBe("Mosaic");

    fireEvent.keyDown(screen.getByTestId("pelican-edit-category"), { key: "ArrowDown" });
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(
      expect.arrayContaining(["Tile & Mosaic", "Flooring", "Samples"]),
    );
    fireEvent.click(screen.getByRole("option", { name: "Flooring" }));
    expect(screen.getByTestId("selected-category").textContent).toBe("Flooring");
    expect(screen.getByTestId("selected-subcategory").textContent).toBe("");
    expect(screen.getByTestId("pelican-edit-subcategory").textContent).toContain("Choose a sub-category");

    fireEvent.keyDown(screen.getByTestId("pelican-edit-subcategory"), { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: "Planks & Flooring" }));
    expect(screen.getByTestId("selected-subcategory").textContent).toBe("Planks & Flooring");
  });

  it("disables the sub-category while its choices load and explains an empty family", () => {
    render(<Harness loading initialSubCategory="" />);
    expect((screen.getByTestId("pelican-edit-subcategory") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId("pelican-edit-subcategory").textContent).toContain("Loading sub-categories");
    cleanup();

    render(<Harness />);
    fireEvent.keyDown(screen.getByTestId("pelican-edit-category"), { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: "Samples" }));
    expect((screen.getByTestId("pelican-edit-subcategory") as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("No sub-categories are on file for this category yet.")).toBeTruthy();
  });
});
