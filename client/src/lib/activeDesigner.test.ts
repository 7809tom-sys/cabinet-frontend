import { describe, expect, it } from "vitest";
import { isDesignerSurfacePath, resolveActiveDesigner } from "./activeDesigner";

describe("resolveActiveDesigner", () => {
  it("names the manual kitchen Designer on /design", () => {
    expect(resolveActiveDesigner("/design", "", null)).toEqual({
      id: "3d",
      href: "/design",
      labelKey: "nav_design_tool",
    });
  });

  it("names Auto Designer when the kitchen was drawn with Auto-Design", () => {
    expect(resolveActiveDesigner("/design", "", {
      roomType: "kitchen",
      autoDesignActive: true,
      multiUnit: false,
    })).toEqual({
      id: "auto",
      href: "/design",
      labelKey: "nav_auto_designer",
    });
  });

  it("names the Bathroom Designer from the room tab or a bathroom link", () => {
    expect(resolveActiveDesigner("/design", "?room=bathroom", null)?.id).toBe("bathroom");
    expect(resolveActiveDesigner("/design", "", {
      roomType: "bathroom",
      autoDesignActive: false,
      multiUnit: false,
    })?.labelKey).toBe("nav_bathroom_designer");
  });

  it("names Closet Studio and Multi-Unit Builder from their own routes", () => {
    expect(resolveActiveDesigner("/closet", "", null)?.id).toBe("closet-studio");
    expect(resolveActiveDesigner("/multi-unit-builder/12", "", null)?.id).toBe("multi-unit");
  });

  it("keeps Auto Designer ahead of a Multi-Unit kitchen session", () => {
    expect(resolveActiveDesigner("/design", "?multiUnitProject=9&multiUnitRoom=3", {
      roomType: "kitchen",
      autoDesignActive: true,
      multiUnit: true,
    })?.id).toBe("auto");
    expect(resolveActiveDesigner("/design", "?multiUnitProject=9&multiUnitRoom=3", {
      roomType: "kitchen",
      autoDesignActive: false,
      multiUnit: true,
    })?.id).toBe("multi-unit");
  });

  it("does not invent a designer on shopping pages", () => {
    expect(resolveActiveDesigner("/catalog", "", null)).toBeNull();
    expect(isDesignerSurfacePath("/design")).toBe(true);
    expect(isDesignerSurfacePath("/catalog")).toBe(false);
  });
});
