import { describe, expect, it } from "vitest";
import { CLOZX_PARTS } from "./clozxCatalog";
import { clozxBridgeSku, clozxCamBridgeForFinish } from "./clozxCamBridge";
import {
  addStudioBay, autoBuildStudio, createStudioDesign, restoreStudioDesign, snapStudioPart, studioBays,
  studioBayBlocksDrawers, studioBridgeConnectorCount, studioBridgeSeam, studioBridgedCorners, studioCornerShelves, studioTakeoff,
  studioTowerFootprint, switchStudioWall, ensureStudioBridgedCorners, setStudioPartitionCode, studioPanelHeight,
  STUDIO_CORNER_DRAWER_CLEARANCE_IN, STUDIO_WALLS, studioOmitsCornerUpright, type StudioDesign,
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
    // Fixed top and bottom always meet, and the 38 in shelf is paired onto the returning wall.
    expect(corners[0].elevationsIn.length).toBeGreaterThanOrEqual(3);
    const backBay = studioBays(design, "back")[0];
    const leftBay = studioBays(switchStudioWall(design, "left"), "left")[0];
    expect(backBay.items.some((item) => item.kind === "shelf" && Math.abs(item.bottomIn - 38) < 0.06)).toBe(true);
    expect(leftBay.items.some((item) => item.kind === "shelf" && Math.abs(item.bottomIn - 38) < 0.06)).toBe(true);
    expect(restoreStudioDesign(JSON.stringify(design))).toEqual(design);
  });

  it("auto-places a bridged L or U corner as soon as the walk-in walls meet", () => {
    const blank = { ...createStudioDesign(), wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96 };
    const placed = ensureStudioBridgedCorners(blank);
    expect(studioBays(placed, "left").length).toBeGreaterThan(0);
    expect(studioBays(placed, "right").length).toBeGreaterThan(0);
    expect(studioBridgedCorners(placed).map((corner) => corner.cornerId).sort()).toEqual(["back-left", "back-right"]);
    expect(studioBridgeConnectorCount(placed)).toBeGreaterThan(0);
    expect(studioTakeoff(placed).lines.some((line) => /BRIDGE/i.test(line.sku))).toBe(true);
    expect(studioOmitsCornerUpright(placed, "left", "start")).toBe(true);
    expect(studioOmitsCornerUpright(placed, "left", "end")).toBe(false);
    expect(studioOmitsCornerUpright(placed, "back", "start")).toBe(false);
  });

  it("never puts drawers in a bay that starts inside the 18 in corner clearance", () => {
    expect(STUDIO_CORNER_DRAWER_CLEARANCE_IN).toBe(18);
    for (const room of [{ wallWidthIn: 60, roomDepthIn: 108 }, { wallWidthIn: 120, roomDepthIn: 108 }]) {
      const { design } = autoBuildStudio({ mode: "closet", mount: "floor", finish: "Campari", roomHeightIn: 96, ...room });
      for (const wall of STUDIO_WALLS) {
        studioBays(design, wall).forEach((bay, index) => {
          if (!bay.items.some((item) => item.kind === "drawer")) return;
          expect(studioBayBlocksDrawers(design, wall, index), `${room.wallWidthIn}x${room.roomDepthIn} ${wall} bay ${index}`).toBe(false);
        });
      }
    }
  });

  it("updates partition height, 3D panel size, and the P-code material SKU together", () => {
    const design = uShape();
    const shorter = setStudioPartitionCode(design, "P_48");
    expect(shorter.ok).toBe(true);
    if (!shorter.ok) return;
    expect(studioPanelHeight(shorter.design)).toBe(47.375);
    expect(studioTakeoff(shorter.design).lines.some((line) => line.sku.includes("47375") && line.section === "panel")).toBe(true);
    expect(studioBridgeConnectorCount(shorter.design)).toBeGreaterThan(0);
  });

  it("counts Quest installation hardware and keeps unpublished prices at $0 dealer quote", () => {
    const design = uShape();
    const bill = studioTakeoff(design);
    const partitions = STUDIO_WALLS.reduce((sum, wall) => {
      const bays = studioBays(design, wall);
      if (!bays.length) return sum;
      return sum + bays.length + 1 - (studioOmitsCornerUpright(design, wall, "start") ? 1 : 0) - (studioOmitsCornerUpright(design, wall, "end") ? 1 : 0);
    }, 0);
    expect(bill.lines.find((line) => line.sku === "CLOZX-WALL-TRACK")?.qty).toBeGreaterThan(0);
    expect(bill.lines.find((line) => line.sku === "CLOZX-WALL-TRACK-CAP")?.qty).toBeGreaterThan(0);
    expect(bill.lines.find((line) => line.sku === "CLOZX-PANEL-HANGER-L")?.qty).toBe(partitions);
    expect(bill.lines.find((line) => line.sku === "CLOZX-PANEL-HANGER-R")?.qty).toBe(partitions);
    expect(bill.lines.find((line) => line.sku === "CLOZX-EURO-SCREW-5MM")?.qty).toBe(partitions * 2);
    expect(bill.lines.find((line) => line.sku === "CLOZX-CAM-LOCK-WHITE")?.qty).toBeGreaterThan(0);
    expect(bill.lines.find((line) => line.sku === "CLOZX-CONNECTOR-DOWEL")?.qty).toBe(bill.lines.find((line) => line.sku === "CLOZX-CAM-LOCK-WHITE")?.qty);
    expect(bill.lines.find((line) => line.sku === "CLOZX-SHELF-PIN-5MM")?.qty).toBeGreaterThan(0);
    expect(bill.lines.find((line) => line.sku === "CLOZX-TOE-KICK-CLEAT")?.qty).toBeGreaterThan(0);
    for (const sku of ["CLOZX-PANEL-HANGER-L", "CLOZX-CAM-LOCK-WHITE", "CLOZX-SHELF-PIN-5MM", "CLOZX-TOE-KICK-CLEAT"]) {
      expect(bill.lines.find((line) => line.sku === sku)?.unitUsd).toBe(0);
      expect(bill.lines.find((line) => line.sku === sku)?.packNote).toMatch(/Quest dealer quote/);
    }
  });
});
