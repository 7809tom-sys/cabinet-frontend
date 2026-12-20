import { describe, expect, it } from "vitest";
import {
  addStudioBay, alignStudioBridgedCornerShelves, autoBuildStudio, createStudioDesign, setStudioPartitionCode,
  setStudioUprightPartitionCode, snapStudioPart, studioBayShelfAlongSpan, studioBays, studioBridgedCorners,
  studioClosetTopIn, studioHangRailAlongSpan, studioHangRailBottomAffIn, studioOmitsCornerUpright,
  studioUprightGeometry, studioWallLength, switchStudioWall, type StudioDesign,
} from "./vendorClosetStudio";

function mixedCloset(): StudioDesign {
  const built = autoBuildStudio({
    mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96,
  }).design;
  let design = built;
  for (const [index, code] of [[1, "P_60"], [2, "P_36"]] as const) {
    const next = setStudioUprightPartitionCode(design, index, code, "back");
    if (!next.ok) throw new Error(next.reason);
    design = next.design;
  }
  return design;
}

describe("Closet Studio unified top datum, bridged L shelves, and hang-rail clamp", () => {
  it("keeps every partition top on one closetTopY when P_96 towers sit beside wall-hung uprights", () => {
    const design = mixedCloset();
    expect(studioClosetTopIn(design)).toBeCloseTo(95.25, 5);
    expect(studioHangRailBottomAffIn(design)).toBeCloseTo(91.375, 5);
    for (const wall of ["back", "left", "right"] as const) {
      const count = studioBays(design, wall).length;
      for (let index = 0; index <= count; index++) {
        expect(studioUprightGeometry(design, index, wall).topAffIn, `${wall} upright ${index}`).toBeCloseTo(95.25, 5);
      }
    }
    expect(studioUprightGeometry(design, 1, "back").code).toBe("P_60");
    expect(studioUprightGeometry(design, 1, "back").bottomAffIn).toBeCloseTo(35.25, 5);
    expect(studioUprightGeometry(design, 0, "back").bottomAffIn).toBe(0);
  });

  it("uses the 86-7/16 in top only when every upright is wall-hung", () => {
    const hung = setStudioPartitionCode(createStudioDesign(), "P_60");
    expect(hung.ok).toBe(true);
    if (!hung.ok) return;
    expect(studioClosetTopIn(hung.design)).toBeCloseTo(86.4375, 5);
    expect(studioUprightGeometry(hung.design, 0).topAffIn).toBeCloseTo(86.4375, 5);
    expect(studioHangRailBottomAffIn(hung.design)).toBe(82.5);
  });

  it("pairs a corner shelf onto the returning wall at the same height, even beside a rod", () => {
    const design = alignStudioBridgedCornerShelves(autoBuildStudio({
      mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96,
    }).design);
    const corners = studioBridgedCorners(design);
    expect(corners.map((corner) => corner.cornerId).sort()).toEqual(["back-left", "back-right"]);
    for (const corner of corners) {
      const throughBay = studioBays(design, corner.throughWall)[corner.throughWall === "back" ? (corner.cornerId.endsWith("left") ? 0 : studioBays(design, "back").length - 1) : 0];
      const returnBay = studioBays(design, corner.returnWall)[corner.returnWall === "back" ? (corner.cornerId.endsWith("left") ? 0 : studioBays(design, "back").length - 1) : 0];
      const throughShelves = throughBay.items.filter((item) => item.kind === "shelf").map((item) => item.bottomIn);
      for (const bottomIn of throughShelves) {
        expect(returnBay.items.some((item) => item.kind === "shelf" && Math.abs(item.bottomIn - bottomIn) < 0.06), `${corner.cornerId} ${bottomIn}`).toBe(true);
      }
      expect(corner.elevationsIn.length).toBeGreaterThanOrEqual(throughShelves.length + 2);
    }
  });

  it("extends a corner-bay shelf through the omitted upright so it meets the returning wall", () => {
    const design = autoBuildStudio({
      mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96,
    }).design;
    expect(studioOmitsCornerUpright(design, "back", "end")).toBe(true);
    const last = studioBays(design, "back").length - 1;
    const span = studioBayShelfAlongSpan(design, "back", last);
    expect(span).not.toBeNull();
    const rangeEnd = span!.endIn;
    expect(rangeEnd).toBeGreaterThan(studioBayShelfAlongSpan(design, "back", last - 1)!.endIn);
    expect(span!.widthIn).toBeCloseTo(studioBays(design, "back")[last].widthIn + 0.75, 5);
  });

  it("clamps every hang rail 1 in inside the wall ends", () => {
    const design = autoBuildStudio({
      mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96,
    }).design;
    for (const wall of ["back", "left", "right"] as const) {
      const span = studioHangRailAlongSpan(design, wall);
      const length = studioWallLength(design, wall);
      expect(span.startIn).toBeGreaterThanOrEqual(1);
      expect(span.endIn).toBeLessThanOrEqual(length - 1);
      expect(span.endIn).toBeLessThanOrEqual(length);
      expect(span.startIn).toBeGreaterThanOrEqual(0);
    }
  });

  it("places a matching L-corner shelf as soon as a shelf is dropped in a corner bay", () => {
    let design = createStudioDesign();
    const left = addStudioBay(switchStudioWall(design, "left"), 18);
    expect(left.ok).toBe(true);
    if (!left.ok) return;
    const shelf = snapStudioPart(left.design, 0, "shelf", 46, "left-pair-shelf");
    expect(shelf.ok).toBe(true);
    if (!shelf.ok) return;
    design = shelf.design;
    expect(studioBays(design, "left")[0].items.some((item) => item.kind === "shelf" && Math.abs(item.bottomIn - 46) < 0.06)).toBe(true);
    expect(studioBays(switchStudioWall(design, "back"), "back")[0].items.some((item) => item.kind === "shelf" && Math.abs(item.bottomIn - 46) < 0.06)).toBe(true);
  });
});
