import { describe, expect, it } from "vitest";
import { designerToolbarLabelLines } from "./designerToolbarStackedLabel";

describe("designerToolbarLabelLines", () => {
  it("stacks hyphenated and two-word toolbar labels onto two lines", () => {
    expect(designerToolbarLabelLines("Multi-Unit")).toEqual(["Multi", "Unit"]);
    expect(designerToolbarLabelLines("Auto-Design")).toEqual(["Auto", "Design"]);
    expect(designerToolbarLabelLines("Edit window")).toEqual(["Edit", "window"]);
    expect(designerToolbarLabelLines("Room size")).toEqual(["Room", "size"]);
    expect(designerToolbarLabelLines("Tablet preview")).toEqual(["Tablet", "preview"]);
    expect(designerToolbarLabelLines("Save design")).toEqual(["Save", "design"]);
    expect(designerToolbarLabelLines("Stone Creek")).toEqual(["Stone", "Creek"]);
    expect(designerToolbarLabelLines("Edit door")).toEqual(["Edit", "door"]);
  });

  it("keeps single-word labels on one line", () => {
    expect(designerToolbarLabelLines("Plan")).toEqual(["Plan"]);
    expect(designerToolbarLabelLines("3D")).toEqual(["3D"]);
    expect(designerToolbarLabelLines("Materials")).toEqual(["Materials"]);
  });

  it("keeps ampersand phrases readable on two lines", () => {
    expect(designerToolbarLabelLines("Materials & Parts")).toEqual(["Materials", "& Parts"]);
    expect(designerToolbarLabelLines("Price & cart")).toEqual(["Price", "& cart"]);
  });
});
