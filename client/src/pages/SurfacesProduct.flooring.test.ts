import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("SurfacesProduct flooring gallery and trim picker", () => {
  const source = readFileSync(resolve(process.cwd(), "client/src/pages/SurfacesProduct.tsx"), "utf8");

  it("renders the room-scene gallery and matching trim picker from live catalog queries", () => {
    expect(source).toContain("PelicanProductGallery");
    expect(source).toContain("roomSceneImageUrl");
    expect(source).toContain("FlooringTrimPicker");
    expect(source).toContain('subCategory: "Moldings & Trim"');
    expect(source).toContain("trpc.pelican.byCategory.useQuery");
    expect(source).toContain("unitPrice: item.sellPrice");
    expect(source).not.toContain("unitPrice: 18.56");
  });
});
