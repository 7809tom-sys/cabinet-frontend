// @vitest-environment jsdom
/**
 * A confirmed hex on Driftwood keeps the stain grain and tints toward the hex.
 * A confirmed hex on a painted style stays a flat solid.
 */
import { describe, expect, it } from "vitest";
import { designerFacePlan, selectedDoorColorFacePlan } from "./designerFacePlan";
import { classifyDoorFinish } from "@shared/doorFrontFinish";
import { resolveDoorColor } from "@shared/doorColorResolve";

const NOW = "2026-12-02T05:26:41.000Z";

const DRIFTWOOD = {
  id: 600008,
  distributorId: 450001,
  styleCode: "DL-DW",
  ourName: "Driftwood",
  color: "Driftwood",
  woodSpecies: "Birch",
  doorStyle: "Shaker",
  panelConstruction: "flat",
  drawerFrontType: "five-piece-flat",
  renderHex: "#b0a8a0",
  doorColorSource: "hex",
  doorColorSourceValue: { hex: "#b0a8a0" },
  doorColorSourceUpdatedAt: NOW,
  doorSampleImageUrl: "https://static.wixstatic.com/media/036bd4_5f4c6789cab54564b781feac9d7ab224~mv2.png",
};

const SHAKER_GRAY = {
  id: 360001,
  distributorId: 180001,
  styleCode: "GR",
  ourName: "Shaker Gray",
  aliasName: "Stone Gray (Preston)",
  color: "Gray",
  woodSpecies: "Solid Birch",
  finish: "Shaker Gray (Preston)",
  doorStyle: "Shaker",
  renderHex: "#939899",
  doorColorSource: "hex",
  doorColorSourceValue: { hex: "#939899" },
  doorColorSourceUpdatedAt: NOW,
};

describe("hex on Driftwood keeps grain and tints", () => {
  it("selectedDoorColorFacePlan keeps Driftwood grain and tints toward the hex", () => {
    const plan = selectedDoorColorFacePlan(DRIFTWOOD, "base", {
      source: "hex",
      confirmed: true,
      chosenAt: NOW,
      hex: "#b0a8a0",
    });
    expect(plan?.dlcCrop?.grainUrl).toBe("/textures/dlc-fr26/grain/driftwood.png");
    expect(plan?.doorUrl).toBe("/textures/dlc-fr26/grain/driftwood.png");
    expect(plan?.drawerUrl).toBe("/textures/dlc-fr26/grain/driftwood-drawer.png");
    expect(plan?.dlcCrop?.solidColor).toBe("#b0a8a0");
    expect(plan?.dlcCrop?.grainUrl).toBeTruthy();
  });

  it("designerFacePlan follows the stored hex without flattening Driftwood", () => {
    const plan = designerFacePlan(DRIFTWOOD, "base");
    expect(plan?.dlcCrop?.grainUrl).toBe("/textures/dlc-fr26/grain/driftwood.png");
    expect(plan?.dlcCrop?.solidColor?.toLowerCase()).toBe("#b0a8a0");
  });

  it("classifies Driftwood as stain even with a confirmed hex", () => {
    expect(classifyDoorFinish(DRIFTWOOD).family).toBe("stain");
    expect(resolveDoorColor(DRIFTWOOD).appliedCategory).toBe("stain");
    expect(resolveDoorColor(DRIFTWOOD).usesGrain).toBe(true);
  });
});

describe("hex on a painted style stays flat paint", () => {
  it("Shaker Gray 360001 stays an opaque solid", () => {
    const plan = selectedDoorColorFacePlan(SHAKER_GRAY, "base", {
      source: "hex",
      confirmed: true,
      chosenAt: NOW,
      hex: "#939899",
    });
    expect(plan?.dlcCrop?.solidColor).toBe("#939899");
    expect(plan?.dlcCrop?.grainUrl ?? null).toBeNull();
    expect(classifyDoorFinish(SHAKER_GRAY).family).toBe("paint");
  });
});
