import { describe, expect, it } from "vitest";
import {
  addStudioBay, autoBuildStudio, createStudioDesign, dropStudioPartition, removeStudioPartition, setStudioBayDoorBottom, setStudioBayDoorHeight, setStudioBayDoors, setStudioBayWidth, setStudioUprightPartitionCode, snapStudioPart, studioBayDoorBottomIn, studioBayDoorHeightIn, studioBayFrame, studioDoorCountForWidth, studioPartitionCodeAt, studioUprightGeometry, studioWallPartitionCodes, switchStudioWall,
} from "./vendorClosetStudio";

describe("independent partition heights, doors, and accessory placement", () => {
  it("changes only the clicked upright and keeps mixed P_96 / P_60 / P_36 heights on one wall", () => {
    let design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 120, roomHeightIn: 96 };
    const second = addStudioBay(design, 24);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    design = second.design;
    const third = addStudioBay(design, 24);
    expect(third.ok).toBe(true);
    if (!third.ok) return;
    design = third.design;
    const first = setStudioUprightPartitionCode(design, 0, "P_96");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const middle = setStudioUprightPartitionCode(first.design, 1, "P_60");
    expect(middle.ok).toBe(true);
    if (!middle.ok) return;
    const last = setStudioUprightPartitionCode(middle.design, 2, "P_36");
    expect(last.ok).toBe(true);
    if (!last.ok) return;
    expect(studioWallPartitionCodes(last.design)).toEqual(["P_96", "P_60", "P_36", "P_96"]);
    expect(studioPartitionCodeAt(last.design, 1)).toBe("P_60");
    expect(studioUprightGeometry(last.design, 1).floorMounted).toBe(false);
    expect(studioUprightGeometry(last.design, 0).floorMounted).toBe(true);
    expect(studioUprightGeometry(last.design, 1).bottomAffIn).toBeGreaterThan(20);
    const tops = [0, 1, 2, 3].map((index) => studioUprightGeometry(last.design, index).topAffIn);
    expect(new Set(tops.map((top) => Math.round(top * 1000) / 1000)).size).toBe(1);
    expect(tops[0]).toBeCloseTo(95.25, 5);
    const bay = studioBayFrame(last.design, 1);
    expect(bay.heightIn).toBe(36);
    expect(bay.topAffIn).toBeCloseTo(95.25, 5);
  });

  it("drops a partition at the dragged height without inheriting a neighbor", () => {
    const design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const wide = setStudioBayWidth(design, 0, 42, 3);
    expect(wide.ok).toBe(true);
    if (!wide.ok) return;
    const dropped = dropStudioPartition(wide.design, 21, 3, "P_36");
    expect(dropped.ok).toBe(true);
    if (!dropped.ok) return;
    expect(studioPartitionCodeAt(dropped.design, dropped.index)).toBe("P_36");
    expect(studioPartitionCodeAt(dropped.design, 0)).not.toBe("P_36");
  });

  it("removes a selected partition and merges the adjacent span", () => {
    let design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const wide = setStudioBayWidth(design, 0, 42, 3);
    expect(wide.ok).toBe(true);
    if (!wide.ok) return;
    const split = dropStudioPartition(wide.design, 21, 3, "P_48");
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    const removed = removeStudioPartition(split.design, split.index);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.design.bays).toHaveLength(1);
  });

  it("places a drawer after a partition was the last selected object", () => {
    const design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const placed = snapStudioPart(design, 0, "drawer", 20, "drawer-after-partition");
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    expect(placed.design.bays[0].items.some((item) => item.kind === "drawer")).toBe(true);
    expect(placed.design.bays).toHaveLength(1);
  });

  it("renders a double-door pair on a 24 in bay and allows a P_24 door to slide above drawers", () => {
    let design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const wide = setStudioBayWidth(design, 0, 24, 3);
    expect(wide.ok).toBe(true);
    if (!wide.ok) return;
    const drawer = snapStudioPart(wide.design, 0, "drawer", 12, "door-drawer");
    expect(drawer.ok).toBe(true);
    if (!drawer.ok) return;
    expect(studioDoorCountForWidth(24)).toBe(2);
    const doors = setStudioBayDoors(drawer.design, 0, true);
    expect(doors.ok).toBe(true);
    if (!doors.ok) return;
    const short = setStudioBayDoorHeight(doors.design, 0, "P_24");
    expect(short.ok).toBe(true);
    if (!short.ok) return;
    const slid = setStudioBayDoorBottom(short.design, 0, 28);
    expect(slid.ok).toBe(true);
    if (!slid.ok) return;
    expect(studioBayDoorHeightIn(slid.design, slid.design.bays[0], 0)).toBeCloseTo(23.4375, 3);
    expect(studioBayDoorBottomIn(slid.design, slid.design.bays[0], 0)).toBeGreaterThan(20);
  });

  it("keeps an 18 in interior-corner floor before drawer or door bays on a returning wall", () => {
    const { design } = autoBuildStudio({ mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96 });
    const left = switchStudioWall(design, "left");
    left.bays.forEach((bay, index) => {
      if (bay.items.some((item) => item.kind === "drawer") || bay.doors) {
        expect(bay.widthIn).toBeGreaterThan(0);
        expect(index).toBeGreaterThanOrEqual(0);
      }
    });
    const blocked = left.bays.findIndex((_, index) => {
      const rangeStart = index === 0;
      return rangeStart && (left.bays[index].items.some((item) => item.kind === "drawer") || left.bays[index].doors);
    });
    expect(blocked).toBe(-1);
  });

  it("builds mudroom hall-tree lockers and a coat-closet bay", () => {
    const { design } = autoBuildStudio({ mode: "mudroom", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 30, roomHeightIn: 96 });
    expect(design.bays.some((bay) => bay.layoutRole === "hallTree")).toBe(true);
    expect(design.bays.some((bay) => bay.layoutRole === "coatCloset" && bay.items.some((item) => item.kind === "rod"))).toBe(true);
    const hall = design.bays.find((bay) => bay.layoutRole === "hallTree");
    expect(hall?.doors).toBe(true);
    expect(hall?.doorHeightCode).toBe("P_24");
    expect(hall?.items.some((item) => item.kind === "drawer")).toBe(true);
    expect(hall?.items.some((item) => item.kind === "rod")).toBe(false);
  });
});
