import { describe, expect, it } from "vitest";
import { FLAT_GRAIN_SAMPLE_IN, WOOD_FLAT_CENTER, WOOD_LARGE_FACE_WINDOW, WOOD_PANEL_WINDOW, blendSeamlessEdges, drawerGrainPositionUvs, evenStainPixels, exposedCabinetSideGrain, flatGrainPositionUvs, largeFacePositionUvs, largeFacePreviewUv, largeWoodFaceGrain, plainWoodMemberGrain, warmHoneyRgb, woodPanelPieceCrop, woodPanelPieceUv, woodPanelPreviewUv, woodPanelSampleInches, woodPanelSourceRect } from "./woodPanelGrain";

describe("wood panel grain", () => {
  it("blends only the outer band of a photo tile so the repeat has no hard edge", () => {
    const width = 40;
    const height = 30;
    const source = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4;
        source[index] = x * 4;
        source[index + 1] = y * 5;
        source[index + 2] = 80;
        source[index + 3] = 255;
      }
    }
    const blended = blendSeamlessEdges(source, width, height, 0.1);
    const at = (x: number, y: number, channel = 0) => blended[(y * width + x) * 4 + channel];
    for (const y of [0, 8, 15, 29]) expect(at(0, y)).toBe(at(width - 1, y));
    for (const x of [0, 10, 20, 39]) expect(at(x, 0, 1)).toBe(at(x, height - 1, 1));
    const center = (15 * width + 20) * 4;
    expect(blended[center]).toBe(source[center]);
    expect(blended[center + 1]).toBe(source[center + 1]);
  });

  it("warms a bright yellow board toward honey without lifting it", () => {
    const [red, green, blue] = warmHoneyRgb(219, 171, 99);
    expect(green).toBeLessThan(171);
    expect(red - green).toBeGreaterThan(219 - 171);
    expect(red).toBeLessThan(219);
    expect(blue).toBeLessThan(99);
  });

  it("keeps the full-height center strip inside the frame", () => {
    const rect = woodPanelSourceRect(454, 715);
    expect(rect.x).toBeGreaterThanOrEqual(Math.floor(454 * WOOD_PANEL_WINDOW.x));
    expect(rect.x + rect.width).toBeLessThanOrEqual(Math.ceil(454 * (WOOD_PANEL_WINDOW.x + WOOD_PANEL_WINDOW.width)));
    expect(rect.y).toBeGreaterThanOrEqual(Math.floor(715 * WOOD_PANEL_WINDOW.y));
    expect(rect.y + rect.height).toBeLessThanOrEqual(Math.ceil(715 * (WOOD_PANEL_WINDOW.y + WOOD_PANEL_WINDOW.height)));
    expect(WOOD_PANEL_WINDOW.width).toBeCloseTo(0.4);
    expect(WOOD_PANEL_WINDOW.height).toBeCloseTo(0.7);
    const large = woodPanelSourceRect(454, 715, WOOD_LARGE_FACE_WINDOW);
    expect(large.y).toBeGreaterThanOrEqual(Math.floor(715 * 0.24));
    expect(large.y + large.height).toBeLessThanOrEqual(Math.ceil(715 * 0.76));
    expect(large.x).toBeGreaterThanOrEqual(Math.floor(454 * 0.35));
    expect(large.x + large.width).toBeLessThanOrEqual(Math.ceil(454 * 0.65));
    expect(WOOD_LARGE_FACE_WINDOW.height).toBeCloseTo(0.52);
    expect(WOOD_LARGE_FACE_WINDOW.width).toBeCloseTo(0.3);
  });

  it("previews that window as one clamped copy", () => {
    const uv = woodPanelPreviewUv();
    expect(uv.repeatX).toBeLessThanOrEqual(1);
    expect(uv.repeatY).toBeLessThanOrEqual(1);
    expect(uv.repeatX).toBe(WOOD_PANEL_WINDOW.width);
    expect(uv.offsetX).toBe(WOOD_PANEL_WINDOW.x);
    expect(uv.offsetY).toBeCloseTo(1 - WOOD_PANEL_WINDOW.y - WOOD_PANEL_WINDOW.height);
  });

  it("crops one copy to the piece aspect and never repeats", () => {
    const panel = woodPanelPieceUv(14, 24, "vertical", 0.2);
    expect(panel.repeatX).toBeLessThanOrEqual(1);
    expect(panel.repeatY).toBeLessThanOrEqual(1);
    expect(panel.rotation).toBe(0);
    expect(panel.repeatX / panel.repeatY).toBeCloseTo(14 / 24, 1);
    const rail = woodPanelPieceCrop(24, 2.75, "horizontal", 0.4);
    expect(rail.rotation).toBe(Math.PI / 2);
    expect(rail.width / rail.height).toBeCloseTo(2.75 / 24, 1);
    expect(rail.x).toBeGreaterThanOrEqual(WOOD_PANEL_WINDOW.x);
    expect(rail.y).toBeGreaterThanOrEqual(WOOD_PANEL_WINDOW.y);
    expect(rail.x + rail.width).toBeLessThanOrEqual(WOOD_PANEL_WINDOW.x + WOOD_PANEL_WINDOW.width + 0.001);
    expect(rail.y + rail.height).toBeLessThanOrEqual(WOOD_PANEL_WINDOW.y + WOOD_PANEL_WINDOW.height + 0.001);
  });

  it("keeps one real-inch scale on large faces and does not stretch a wide face", () => {
    const sample = woodPanelSampleInches(1017, 1928);
    expect(sample.width).toBeCloseTo(15 * WOOD_LARGE_FACE_WINDOW.width, 2);
    expect(sample.height).toBeCloseTo(15 * (1928 / 1017) * WOOD_LARGE_FACE_WINDOW.height, 2);
    // A side face: X is the normal, Y is height, Z is depth.
    const side = (height: number, depth: number) => largeFacePositionUvs([
      { x: 0, y: 0, z: 0 }, { x: 0, y: height, z: 0 }, { x: 0, y: height, z: depth },
      { x: 0, y: 0, z: 0 }, { x: 0, y: height, z: depth }, { x: 0, y: 0, z: depth },
    ], "vertical", sample, 0.2);
    const span = (uvs: Array<{ u: number; v: number }>, key: "u" | "v") => {
      const values = uvs.map((uv) => uv[key]);
      return Math.max(...values) - Math.min(...values);
    };
    const door = side(30, 12);
    const tall = side(96, 24);
    // One UV cycle is the crop plus its mirror, so the real tile is twice the span.
    expect(30 / (span(door, "v") * 2)).toBeCloseTo(sample.height, 2);
    expect(96 / (span(tall, "v") * 2)).toBeCloseTo(sample.height, 2);
    expect(96 / span(tall, "v")).toBeCloseTo(30 / span(door, "v"), 2);
    // 24 inches across repeats at the tile's real width. It is not stretched to 1.
    expect(span(tall, "u")).toBeCloseTo(24 / (sample.width * 2), 2);
    expect(span(tall, "u")).toBeGreaterThan(1);
    const narrow = side(40, 4);
    expect(span(narrow, "u")).toBeCloseTo(4 / (sample.width * 2), 2);
    expect(span(narrow, "u")).toBeLessThan(1);
    const preview = largeFacePreviewUv();
    expect(preview.repeatY).toBeCloseTo(WOOD_LARGE_FACE_WINDOW.height);
    expect(preview.offsetY).toBeGreaterThan(woodPanelPreviewUv().offsetY);
  });

  it("runs top grain along the width and toe-kick grain along the length", () => {
    const sample = { width: 6, height: 20 };
    const top = largeFacePositionUvs([
      { x: 0, y: 40, z: 0 }, { x: 36, y: 40, z: 0 }, { x: 36, y: 40, z: 12 },
      { x: 0, y: 40, z: 0 }, { x: 36, y: 40, z: 12 }, { x: 0, y: 40, z: 12 },
    ], "vertical", sample, 0);
    const v = top.map((uv) => uv.v);
    expect(Math.max(...v) - Math.min(...v)).toBeCloseTo(36 / (sample.height * 2), 2);
    const kick = largeFacePositionUvs([
      { x: 0, y: 0, z: 0 }, { x: 36, y: 0, z: 0 }, { x: 36, y: 4.5, z: 0 },
      { x: 0, y: 0, z: 0 }, { x: 36, y: 4.5, z: 0 }, { x: 0, y: 4.5, z: 0 },
    ], "along-length", sample, 0);
    const kickV = kick.map((uv) => uv.v);
    expect(Math.max(...kickV) - Math.min(...kickV)).toBeCloseTo(36 / (sample.height * 2), 2);
    expect(largeWoodFaceGrain({ cabinetFront: true, grainPiece: "rail" })).toBeNull();
    expect(largeWoodFaceGrain({ cabinetDrawerFront: true })).toBeNull();
    expect(largeWoodFaceGrain({ cabinetFaceFrame: true, faceFrameEdge: "left" })).toBeNull();
    expect(largeWoodFaceGrain({ baseFillerFace: true })).toBeNull();
    expect(largeWoodFaceGrain({ decorativeEndPanel: true })).toBe("vertical");
    expect(exposedCabinetSideGrain({ selectedFinishSideSkin: true })).toBe("vertical");
    expect(exposedCabinetSideGrain({ carcassShell: true })).toBe("vertical");
    expect(exposedCabinetSideGrain({ cabinetSideToFloor: true })).toBe("horizontal");
    expect(exposedCabinetSideGrain({ decorativeEndPanel: true })).toBe("vertical");
    expect(exposedCabinetSideGrain({ refrigeratorEndPanel: true })).toBe("vertical");
    expect(exposedCabinetSideGrain({ baseToeKick: true })).toBe("horizontal");
    expect(exposedCabinetSideGrain({ cabinetFront: true })).toBeNull();
    expect(exposedCabinetSideGrain({ cabinetDrawerFront: true })).toBeNull();
    expect(exposedCabinetSideGrain({ grainPiece: "rail" })).toBeNull();
    expect(largeWoodFaceGrain({ baseToeKick: true })).toBe("along-length");
    expect(largeWoodFaceGrain({ carcassShell: true, selectedStyleSideSkin: true })).toBe("vertical");
    expect(plainWoodMemberGrain({ cabinetFaceFrame: true, faceFrameEdge: "left" })).toBe("vertical");
    expect(plainWoodMemberGrain({ cabinetFaceFrame: true, faceFrameEdge: "top" })).toBe("horizontal");
    expect(plainWoodMemberGrain({ grainPiece: "stile" })).toBe("vertical");
    expect(plainWoodMemberGrain({ grainPiece: "rail" })).toBe("horizontal");
    expect(plainWoodMemberGrain({ cabinetDrawerFront: true })).toBeNull();
    expect(plainWoodMemberGrain({ drawerRaisedCenter: true })).toBeNull();
    const drawer = drawerGrainPositionUvs([
      { x: 0, y: 0, z: 0 }, { x: 30, y: 0, z: 0 }, { x: 30, y: 6, z: 0 },
      { x: 0, y: 0, z: 0 }, { x: 30, y: 6, z: 0 }, { x: 0, y: 6, z: 0 },
    ], { width: 4.5, height: 12 }, 0);
    const drawerU = drawer.map((uv) => uv.u);
    const drawerV = drawer.map((uv) => uv.v);
    const span = (values: number[]) => Math.max(...values) - Math.min(...values);
    // Grain runs the 30 inch width. One cycle is the crop plus its mirror.
    expect(span(drawerV)).toBeCloseTo(30 / 24, 2);
    expect(span(drawerU)).toBeCloseTo(6 / 9, 2);
    expect(plainWoodMemberGrain({ baseFillerFace: true, carcassShell: true })).toBe("vertical");
    expect(plainWoodMemberGrain({ cabinetFront: true })).toBeNull();
    expect(plainWoodMemberGrain({ cabinetFront: true, raisedDoorBacking: true })).toBe("vertical");
    expect(plainWoodMemberGrain({ raisedCenterPanel: true })).toBeNull();
    const flatRect = woodPanelSourceRect(454, 715, WOOD_FLAT_CENTER);
    expect(flatRect.x).toBeGreaterThanOrEqual(Math.floor(454 * WOOD_LARGE_FACE_WINDOW.x));
    expect(flatRect.y).toBeGreaterThanOrEqual(Math.floor(715 * WOOD_LARGE_FACE_WINDOW.y));
    expect(flatRect.width).toBeLessThan(Math.round(454 * WOOD_LARGE_FACE_WINDOW.width));
    const stile = flatGrainPositionUvs([
      { x: 0, y: 0, z: 0 }, { x: 0, y: 30, z: 0 }, { x: 1.5, y: 30, z: 0 },
      { x: 0, y: 0, z: 0 }, { x: 1.5, y: 30, z: 0 }, { x: 1.5, y: 0, z: 0 },
    ], "vertical");
    const stileV = stile.map((uv) => uv.v);
    const stileU = stile.map((uv) => uv.u);
    expect(Math.max(...stileV) - Math.min(...stileV)).toBeCloseTo(30 / FLAT_GRAIN_SAMPLE_IN.along, 2);
    expect(Math.max(...stileU) - Math.min(...stileU)).toBeCloseTo(1.5 / FLAT_GRAIN_SAMPLE_IN.across, 2);
  });

  it("removes a light band from a door center without turning the wood gray", () => {
    const width = 8;
    const height = 12;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4;
        const band = y < 3 ? 90 : 0;
        const grain = (x % 2) * 14;
        data[offset] = 48 + band + grain;
        data[offset + 1] = 28 + Math.round(band * 0.55);
        data[offset + 2] = 18;
        data[offset + 3] = 255;
      }
    }
    const out = evenStainPixels(data, width, height);
    const row = (y: number) => {
      let sum = 0;
      for (let x = 0; x < width; x += 1) {
        const offset = (y * width + x) * 4;
        sum += 0.2126 * (out[offset] ?? 0) + 0.7152 * (out[offset + 1] ?? 0) + 0.0722 * (out[offset + 2] ?? 0);
      }
      return sum / width;
    };
    expect(Math.abs(row(0) - row(8))).toBeLessThan(6);
    const mid = (8 * width + 3) * 4;
    expect((out[mid] ?? 0)).toBeGreaterThan((out[mid + 2] ?? 0) + 8);
  });

  it("shifts neighboring pieces onto different patches", () => {
    const left = woodPanelPieceCrop(2.75, 24, "vertical", 0.05);
    const right = woodPanelPieceCrop(2.75, 24, "vertical", 0.85);
    expect(left.x).not.toBeCloseTo(right.x, 2);
    expect(left.width).toBeCloseTo(right.width);
  });
});
