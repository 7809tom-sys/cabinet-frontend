import { describe, expect, it } from "vitest";
import { CLOZX_PARTS } from "./clozxCatalog";
import { clozxBridgeSku, clozxCamBridgeForFinish } from "./clozxCamBridge";
import {
  addStudioBay, autoBuildStudio, createStudioDesign, restoreStudioDesign, snapStudioPart, studioBays,
  studioBridgeConnectorCount, studioBridgeSeam, studioBridgedCorners, studioCornerShelves, studioTakeoff,
  studioTowerFootprint, switchStudioWall, type StudioDesign,
} from "./vendorClosetStudio";

const walkIn = (overrides: Partial<Parameters<typeof autoBuildStudio>[0]> = {}) => autoBuildStudio({
  mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96, ...overrides,
});

function lShape(): StudioDesign {
  return walkIn({ wallWidthIn: 60, roomDepthIn: 108 }).design;
}

function uShape(): StudioDesign {
  return walkIn({ wallWidthIn: 120, roomDepthIn: 108 }).design;
}

describe("Quest CLOzX bridged 90° corners", () => {
  it("does not invent a bridge on a one-wall reach-in", () => {
    const { design } = walkIn({ wallWidthIn: 78, roomDepthIn: 30 });
    expect(studioBays(design, "left")).toEqual([]);
    expect(studioBays(design, "right")).toEqual([]);
    expect(studioBridgedCorners(design)).toEqual([]);
    expect(studioBridgeConnectorCount(design)).toBe(0);
    expect(studioTakeoff(design).lines.some((line) => /BRIDGE/i.test(line.sku))).toBe(false);
  });

  it("detects one bridged 90° corner in an L-shaped walk-in and butts the returning shelves at 14 in", () => {
    const design = lShape();
    const sides = (["left", "right"] as const).filter((wall) => studioBays(design, wall).length);
    expect(sides).toHaveLength(1);
    const corners = studioBridgedCorners(design);
    expect(corners).toHaveLength(1);
    expect(corners[0].depthIn).toBe(14);
    expect(corners[0].elevationsIn.length).toBeGreaterThanOrEqual(2);
    expect(studioCornerShelves(design)).toEqual([]);
    const seam = studioBridgeSeam(design, corners[0]);
    expect(seam?.lengthIn).toBe(14);
    const side = sides[0];
    expect(studioTowerFootprint(design, side).zMin).toBeCloseTo(14, 5);
    expect(studioTowerFootprint(design, "back").zMax).toBeCloseTo(14, 5);
  });

  it("detects two bridged 90° corners in a U-shaped walk-in and counts one H-channel per matching shelf", () => {
    const design = uShape();
    expect(studioBays(design, "left").length).toBeGreaterThan(0);
    expect(studioBays(design, "right").length).toBeGreaterThan(0);
    const corners = studioBridgedCorners(design);
    expect(corners.map((corner) => corner.cornerId).sort()).toEqual(["back-left", "back-right"]);
    const count = studioBridgeConnectorCount(design);
    expect(count).toBe(corners.reduce((sum, corner) => sum + corner.elevationsIn.length, 0));
    expect(count).toBeGreaterThanOrEqual(4);
    for (const corner of corners) {
      expect(studioBridgeSeam(design, corner)?.lengthIn).toBe(14);
      expect(corner.elevationsIn).toEqual([...corner.elevationsIn].sort((a, b) => a - b));
    }
  });

  it("puts finish-matched Bridge and Cam colors on the material list at $0 pending a dealer quote", () => {
    const design = { ...uShape(), finish: "Hardy" as const };
    const bill = studioTakeoff(design);
    const colors = clozxCamBridgeForFinish("Hardy");
    const line = bill.lines.find((entry) => entry.sku === clozxBridgeSku(colors.bridgeColor));
    expect(colors).toMatchObject({ camColor: "Brown", bridgeColor: "Black" });
    expect(line).toMatchObject({ section: "hardware", qty: studioBridgeConnectorCount(design), unitUsd: 0 });
    expect(line?.label).toMatch(/H-channel Corner Bridge/);
    expect(line?.label).toMatch(/Bridge Black/);
    expect(line?.label).toMatch(/Cam Brown/);
    expect(line?.label).toMatch(/p\. 242/);
    expect(line?.packNote).toMatch(/Confirm with Quest dealer quote/);
    expect(line?.packNote).toMatch(/\$0/);
    expect(bill.missing.some((note) => /Cam Color Brown/.test(note) && /Bridge Color Black/.test(note))).toBe(true);
    expect(bill.lines.every((entry) => CLOZX_PARTS.some((part) => part.sku === entry.sku))).toBe(true);
    expect(bill.lines.some((entry) => /CORNER|REVOLVE|CONTINUOUS-CURVED/i.test(entry.sku))).toBe(false);
    expect(bill.subtotalUsd).toBe(Math.round(bill.lines.reduce((sum, entry) => sum + entry.qty * entry.unitUsd, 0) * 100) / 100);
  });

  it("counts a manual L-shaped plan once both walls have shelves at the shared corner", () => {
    let design = createStudioDesign();
    const left = addStudioBay(switchStudioWall(design, "left"), 18);
    expect(left.ok).toBe(true);
    if (!left.ok) return;
    const shelf = snapStudioPart(left.design, 0, "shelf", 38, "left-bridge-shelf");
    expect(shelf.ok).toBe(true);
    if (!shelf.ok) return;
    design = switchStudioWall(shelf.design, "back");
    const corners = studioBridgedCorners(design);
    expect(corners).toHaveLength(1);
    expect(corners[0].cornerId).toBe("back-left");
    // Fixed top and bottom always meet; the unmatched 38 vs 46 adjustable shelves do not add a third connector.
    expect(corners[0].elevationsIn.length).toBeGreaterThanOrEqual(2);
    expect(restoreStudioDesign(JSON.stringify(design))).toEqual(design);
  });
});
