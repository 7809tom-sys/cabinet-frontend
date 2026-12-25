import { describe, expect, it } from "vitest";
import {
  FLIP_DEFAULT_REFACE_MATERIAL_ID,
  FLIP_DEFAULT_REFACE_MATERIALS,
  extractFlipRefaceMaterials,
  findFlipRefaceMaterial,
  formatFlipRefaceMaterialOption,
  normalizeFlipPricingConfig,
  resolveFlipRefaceMaterials,
} from "./flipPricingConfig";

describe("Innovation (Eagle) reface material catalog", () => {
  it("ships every default species with door, drawer, and end-panel sq-ft rates", () => {
    expect(FLIP_DEFAULT_REFACE_MATERIALS.map((material) => material.id)).toEqual([
      "paint_grade_maple",
      "mdf",
      "red_oak",
      "birch",
      "white_oak",
      "hard_maple",
      "cherry",
      "walnut",
      "rift_white_oak",
    ]);
    expect(findFlipRefaceMaterial(FLIP_DEFAULT_REFACE_MATERIALS, FLIP_DEFAULT_REFACE_MATERIAL_ID)).toMatchObject({
      name: "Paint-Grade Hard Maple (MDF Center)",
      doorPerSqFtUsd: 23.5,
      drawerPerSqFtUsd: 18,
      endPanelPerSqFtUsd: 14,
    });
    expect(formatFlipRefaceMaterialOption(findFlipRefaceMaterial(FLIP_DEFAULT_REFACE_MATERIALS, "red_oak"))).toBe(
      "Red Oak (Solid Wood) — $17.95/sq ft",
    );
  });

  it("falls back to the default catalog when live pricing config has no materials", () => {
    expect(resolveFlipRefaceMaterials(null)).toHaveLength(9);
    expect(resolveFlipRefaceMaterials({ refaceSupplierName: "Innovation (Eagle)" })[0]?.id).toBe("paint_grade_maple");
    expect(normalizeFlipPricingConfig({}).refaceMaterials).toHaveLength(9);
  });

  it("reads live Innovation (Eagle) supplier materials and keeps edited rates", () => {
    const live = extractFlipRefaceMaterials({
      refaceSupplierName: "Innovation (Eagle)",
      suppliers: [
        {
          name: "Innovation (Eagle)",
          refaceMaterials: [
            { id: "red_oak", name: "Red Oak (Solid Wood)", doorPerSqFtUsd: 19.25, drawerPerSqFtUsd: 15, endPanelPerSqFtUsd: 12.5 },
          ],
        },
      ],
    });
    expect(live).toHaveLength(1);
    const resolved = resolveFlipRefaceMaterials({
      suppliers: [{ name: "Innovation (Eagle)", refaceMaterials: live }],
    });
    expect(resolved).toHaveLength(9);
    expect(findFlipRefaceMaterial(resolved, "red_oak").doorPerSqFtUsd).toBe(19.25);
    expect(findFlipRefaceMaterial(resolved, "mdf").doorPerSqFtUsd).toBe(15);
  });
});
