// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FlooringTrimPicker } from "./FlooringTrimPicker";

afterEach(cleanup);

const floor = {
  id: 73,
  name: "Aveline 20mil Vinyl Flooring",
  category: "Flooring",
  subCategory: "Planks & Flooring",
};

const catalog = [
  { id: 76, name: "Aveline T-Molding", slug: "aveline-t-molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 18.56, imageUrl: "/t.webp" },
  { id: 72, name: "Aveline 20mil Stair Nose", slug: "aveline-20mil-stair-nose", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 48.26, imageUrl: "/sn.webp" },
  { id: 60, name: "Astoria T-Molding", slug: "astoria-t-molding", category: "Flooring", subCategory: "Moldings & Trim", sellPrice: 24.34, imageUrl: "/astoria.webp" },
];

describe("FlooringTrimPicker", () => {
  it("shows every matching trim with its live catalog price and adds the chosen row", () => {
    const onAddTrim = vi.fn();
    render(
      <FlooringTrimPicker
        floor={floor}
        catalog={catalog}
        isLoading={false}
        translate={(value) => value}
        onAddTrim={onAddTrim}
      />,
    );
    expect(screen.getByText("Aveline T-Molding")).toBeTruthy();
    expect(screen.getByText("Aveline 20mil Stair Nose")).toBeTruthy();
    expect(screen.queryByText("Astoria T-Molding")).toBeNull();
    expect(screen.getByTestId("flooring-trim-price-76").textContent).toContain("$18.56");
    expect(screen.getByTestId("flooring-trim-price-72").textContent).toContain("$48.26");
    fireEvent.click(screen.getAllByRole("button", { name: "Add to Cart" })[0]!);
    expect(onAddTrim).toHaveBeenCalledTimes(1);
    expect(onAddTrim.mock.calls[0]?.[0].sellPrice).toBe(18.56);
  });
});
