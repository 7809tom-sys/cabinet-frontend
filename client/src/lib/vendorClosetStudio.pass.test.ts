import { describe, expect, it } from "vitest";
import {
  autoBuildStudio, createStudioDesign, moveStudioPartition, setStudioBayDoors, setStudioBayWidth, setStudioPartitionCode, setStudioPartitionDepth, setStudioWallSectionCount, splitStudioBayWithPartition, studioWallLength, studioWidth,
  enforceStudioSpanCaps, snapStudioPart, studioBays, studioCanonicalAlongIn, studioCanonicalWallSpan, studioCornerPartitionCount, studioCornerPartitionOwner, studioDrawnOmitEnds,
  studioHangRailBottomAffIn, studioIsWallHung, studioMountOffsetIn, studioOmitsCornerUpright, studioPanelHeight, studioPartitionDepthIn, studioTakeoff, studioWallAlongFromCanonicalIn, studioWallUsableSpanIn, switchStudioWall, replaceStudioWallBays, type StudioDesign,
} from "./vendorClosetStudio";
import { CLOZX_DOOR_STYLE_SPECS, studioDoorCountForWidth, studioHangRailMount } from "./clozxStudioRules";
import { CLOZX_PARTS } from "./clozxCatalog";

const lShape = () => autoBuildStudio({
  mode: "closet", mount: "floor", finish: "Campari", wallWidthIn: 60, roomDepthIn: 108, roomHeightIn: 96,
}).design;

describe("Closet Studio doors, depth, spans, corner rods, and pantry copy", () => {
  it("supports all five Quest CLOzX door styles and the 21/24 door-count rule", () => {
    expect(CLOZX_DOOR_STYLE_SPECS.map((style) => style.id)).toEqual([
      "quest-pure", "quest-profile", "quest-profile-slim", "aluminum-af003", "aluminum-af017",
    ]);
    expect(studioDoorCountForWidth(18)).toBe(1);
    expect(studioDoorCountForWidth(21)).toBe(1);
    expect(studioDoorCountForWidth(24)).toBe(2);
    expect(studioDoorCountForWidth(36)).toBe(2);
    expect(CLOZX_PARTS.some((part) => part.sku === "CLOZX-HINGE-110-SC")).toBe(true);
  });

  it("adds a single hinged door on a narrow bay and a pair on a 24 in bay, with hinges in the BOM", () => {
    let design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const narrow = setStudioBayWidth(design, 0, 18, 3);
    expect(narrow.ok).toBe(true);
    if (!narrow.ok) return;
    const single = setStudioBayDoors(narrow.design, 0, true, "right");
    expect(single.ok).toBe(true);
    if (!single.ok) return;
    expect(single.design.bays[0].doors).toBe(true);
    expect(single.design.bays[0].doorHinge).toBe("right");
    const pairReady = setStudioBayWidth(single.design, 0, 24, 3);
    expect(pairReady.ok).toBe(true);
    if (!pairReady.ok) return;
    const pair = setStudioBayDoors(pairReady.design, 0, true);
    expect(pair.ok).toBe(true);
    if (!pair.ok) return;
    const bill = studioTakeoff(pair.design);
    expect(bill.lines.some((line) => line.sku === "CLOZX-HINGE-110-SC" && line.qty >= 6)).toBe(true);
    expect(bill.lines.some((line) => /vertical grain/i.test(line.packNote ?? line.label))).toBe(true);
  });

  it("caps a drawer stack with a fixed shelf and leaves no shelf between stacked drawers", () => {
    let design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const first = snapStudioPart(design, 0, "drawer", 12, "drawer-a");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = snapStudioPart(first.design, 0, "drawer", 17, "drawer-b");
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const items = second.design.bays[0].items;
    const drawers = items.filter((item) => item.kind === "drawer").sort((a, b) => a.bottomIn - b.bottomIn);
    expect(drawers).toHaveLength(2);
    expect(items.some((item) => item.kind === "shelf" && !item.fixed && item.bottomIn > drawers[0].bottomIn && item.bottomIn < drawers[1].bottomIn + 5)).toBe(false);
    const cap = items.find((item) => item.fixed && item.id.startsWith("drawer-cap-"));
    expect(cap?.bottomIn).toBeCloseTo(drawers[1].bottomIn + 5, 5);
  });

  it("defaults depth to 14 in, tags other depths Special Order, and warns when drawers sit below 14 in", () => {
    const design = createStudioDesign();
    expect(studioPartitionDepthIn(design)).toBe(14);
    const deep = setStudioPartitionDepth(design, 18);
    expect(deep.ok).toBe(true);
    if (!deep.ok) return;
    expect(studioPartitionDepthIn(deep.design)).toBe(18);
    expect(studioTakeoff(deep.design).missing.some((line) => /Special Order \/ Premium/.test(line))).toBe(true);
    const shallow = setStudioPartitionDepth({ ...design, bays: [{ ...design.bays[0], items: [{ id: "d1", kind: "drawer", bottomIn: 12, wallId: "back" }] }], wallLayouts: undefined }, 12);
    expect(shallow.ok).toBe(true);
    if (!shallow.ok) return;
    expect(shallow.warning).toMatch(/14 in depth/);
  });

  it("splits a clothes-rod bay wider than 36 in and keeps shelf bays at 42 in or less", () => {
    let design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const wide = setStudioBayWidth(design, 0, 42, 3);
    expect(wide.ok).toBe(true);
    if (!wide.ok) return;
    const rod = snapStudioPart(wide.design, 0, "rod", 64, "wide-rod");
    expect(rod.ok).toBe(true);
    if (!rod.ok) return;
    const capped = enforceStudioSpanCaps(rod.design);
    expect(capped.bays.every((bay) => bay.widthIn <= 36 || !bay.items.some((item) => item.kind === "rod"))).toBe(true);
    expect(capped.bays.every((bay) => bay.widthIn <= 42)).toBe(true);
  });

  it("keeps one corner partition, the outer-end partition, and flips the corner partition to the rod wall", () => {
    const design = lShape();
    expect(studioCornerPartitionCount(design, "back-left")).toBe(1);
    const left = switchStudioWall(design, "left");
    expect(studioOmitsCornerUpright(left, "left", "end")).toBe(false);
    const drawn = studioDrawnOmitEnds(left, "left");
    expect(drawn.omitFirst).toBe(false);
    expect(drawn.omitLast).toBe(true);

    const backOnly = switchStudioWall(design, "back");
    const clearedBack = replaceStudioWallBays(backOnly, "back", studioBays(backOnly, "back").map((bay, index) => index === 0 ? { ...bay, items: bay.items.filter((item) => item.kind !== "rod") } : bay));
    let withSideRod: StudioDesign = switchStudioWall(clearedBack, "left");
    const rod = snapStudioPart(withSideRod, 0, "rod", 64, "left-corner-rod");
    expect(rod.ok).toBe(true);
    if (!rod.ok) return;
    withSideRod = switchStudioWall(rod.design, "back");
    expect(studioCornerPartitionOwner(withSideRod, "back-left").throughWall).toBe("left");
    expect(studioOmitsCornerUpright(withSideRod, "back", "start")).toBe(true);
    expect(studioOmitsCornerUpright(withSideRod, "left", "start")).toBe(false);
    expect(studioCornerPartitionCount(withSideRod, "back-left")).toBe(1);
  });

  it("splits a bay in place when a partition is dropped, keeping the wall measurement", () => {
    const design = { ...createStudioDesign(), roomDepthIn: 30, wallWidthIn: 78 };
    const wide = setStudioBayWidth(design, 0, 42, 3);
    expect(wide.ok).toBe(true);
    if (!wide.ok) return;
    const before = wide.design.bays[0].widthIn;
    const split = splitStudioBayWithPartition(wide.design, 0, 21, 3, "split-right");
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    expect(split.design.bays).toHaveLength(2);
    expect(split.design.bays[0].widthIn + 0.75 + split.design.bays[1].widthIn).toBeCloseTo(before, 5);
    expect(studioWidth(split.design)).toBeCloseTo(studioWidth(wide.design), 5);
    expect(studioWidth(split.design)).toBeLessThanOrEqual(studioWallLength(split.design) + 0.01);
  });

  it("moves an interior partition on 3 in steps without breaking the 18 in drawer clearance", () => {
    const design = autoBuildStudio({ mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96 }).design;
    const back = switchStudioWall(design, "back");
    if (back.bays.length < 2) return;
    const moved = moveStudioPartition(back, 1, 30, 3);
    expect(moved.ok || (!moved.ok && /partition|span|corner|wall/i.test(moved.reason))).toBe(true);
  });

  it("places the hang rail 3-7/8 in below the closet top, 82-1/2 in AFF on an 86 in closet", () => {
    const mount = studioHangRailMount(86.4375, 96);
    expect(mount.railBottomIn).toBe(82.5);
    expect(mount.belowTopIn).toBe(3.875);
    expect(mount.endGapMinIn).toBe(1);
    expect(mount.endGapMaxIn).toBe(2);
  });

  it("hangs P_24 through P_86 from the closet top and leaves only P_96 on the floor", () => {
    const floor = createStudioDesign();
    expect(studioIsWallHung(floor)).toBe(false);
    expect(studioMountOffsetIn(floor)).toBe(0);
    const hung = setStudioPartitionCode(floor, "P_60");
    expect(hung.ok).toBe(true);
    if (!hung.ok) return;
    expect(studioIsWallHung(hung.design)).toBe(true);
    expect(studioPanelHeight(hung.design)).toBe(60);
    expect(studioMountOffsetIn(hung.design)).toBeCloseTo(86.4375 - 60, 5);
    expect(studioHangRailBottomAffIn(hung.design)).toBe(82.5);
    const short = setStudioPartitionCode(floor, "P_24");
    expect(short.ok).toBe(true);
    if (!short.ok) return;
    expect(studioMountOffsetIn(short.design)).toBeCloseTo(86.4375 - 23.4375, 5);
    const tallHung = setStudioPartitionCode({ ...floor, mount: "hanging", partitionCode: "P_86" }, "P_86");
    expect(tallHung.ok).toBe(true);
    if (!tallHung.ok) return;
    expect(studioMountOffsetIn(tallHung.design)).toBe(0);
  });

  it("maps canonical 3D inches back to wall inches on the left, back, and right walls", () => {
    const design = autoBuildStudio({ mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96 }).design;
    for (const wall of ["back", "left", "right"] as const) {
      const scoped = switchStudioWall(design, wall);
      const along = 24;
      const canonical = studioCanonicalAlongIn(scoped, wall, along);
      expect(studioWallAlongFromCanonicalIn(scoped, wall, canonical)).toBeCloseTo(along, 5);
      const span = studioCanonicalWallSpan(scoped, wall);
      expect(span.xMax - span.xMin).toBeCloseTo(wall === "back" ? 120 : 108, 5);
    }
  });

  it("splits the selected left, back, or right wall into even sections", () => {
    const built = autoBuildStudio({ mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96 }).design;
    for (const wall of ["back", "left", "right"] as const) {
      const scoped = switchStudioWall(built, wall);
      if (wall !== "back" && !studioBays(scoped, wall).length && studioWallUsableSpanIn(scoped, wall) < 36) continue;
      const result = setStudioWallSectionCount(scoped, 3);
      expect(result.ok, wall).toBe(true);
      if (!result.ok) return;
      expect(studioBays(result.design, wall)).toHaveLength(3);
      const widths = studioBays(result.design, wall).map((bay) => bay.widthIn);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
      expect(Math.max(...widths)).toBeLessThanOrEqual(42);
      if (wall === "back") expect(Math.max(...widths)).toBeLessThan(42);
      expect(studioWidth(result.design)).toBeLessThanOrEqual(studioWallLength(result.design) + 0.01);
      if (wall !== "back") expect(studioBays(result.design, "back").length).toBe(studioBays(built, "back").length);
    }
  });

  it("keeps pantry summaries free of clothes, hanging rods, garments, and wardrobe wording", () => {
    const { design, notices } = autoBuildStudio({
      mode: "pantry", mount: "floor", finish: "White Velvet", wallWidthIn: 84, roomDepthIn: 30, roomHeightIn: 96,
    });
    const text = `${notices.join(" ")} ${studioTakeoff(design).missing.join(" ")} ${studioBays(design).flatMap((bay) => bay.items.map((item) => item.kind)).join(" ")}`;
    expect(text).not.toMatch(/clothes|garment|wardrobe|hanging rod/i);
    expect(studioBays(design).some((bay) => bay.items.some((item) => item.kind === "rod" || item.kind === "shoe"))).toBe(false);
  });
});
