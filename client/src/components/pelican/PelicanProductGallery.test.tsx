// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PelicanProductGallery } from "./PelicanProductGallery";

afterEach(cleanup);

describe("PelicanProductGallery", () => {
  it("lets the shopper switch between the material photo and the installed room", () => {
    render(
      <PelicanProductGallery
        product={{ category: "Flooring", imageUrl: "/closeup.webp", roomSceneImageUrl: "/room.webp" }}
        alt="Aveline"
        fallbackLabel="Flooring"
        gradient="none"
        featuredLabel="Featured"
        translate={(value) => value}
      />,
    );
    expect(screen.getByTestId("pelican-product-gallery-image").getAttribute("src")).toBe("/closeup.webp");
    fireEvent.click(screen.getByTestId("pelican-product-gallery-roomScene"));
    expect(screen.getByTestId("pelican-product-gallery-image").getAttribute("src")).toBe("/room.webp");
  });

  it("hides the switcher when the room scene is missing", () => {
    render(
      <PelicanProductGallery
        product={{ category: "Flooring", imageUrl: "/closeup.webp", roomSceneImageUrl: null }}
        alt="Aveline"
        fallbackLabel="Flooring"
        gradient="none"
        featuredLabel="Featured"
        translate={(value) => value}
      />,
    );
    expect(screen.queryByTestId("pelican-product-gallery-switcher")).toBeNull();
    expect(screen.getByTestId("pelican-product-gallery-image").getAttribute("src")).toBe("/closeup.webp");
  });
});
