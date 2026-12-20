// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { VendorClosetScene } from "./VendorClosetScene";
import { autoBuildStudio, studioBridgeConnectorCount, studioBridgedCompanionWalls, switchStudioWall, type StudioDesign } from "@/lib/vendorClosetStudio";

vi.mock("three", async () => {
  const actual = await vi.importActual<typeof import("three")>("three");
  class StubRenderer {
    domElement = document.createElement("canvas");
    shadowMap = { enabled: false, type: 0 };
    outputColorSpace = "";
    toneMapping = 0;
    toneMappingExposure = 1;
    setPixelRatio() {}
    setSize() {}
    render() {}
    dispose() {}
    forceContextLoss() {}
    setAnimationLoop() {}
    setRenderTarget() {}
    renderLists = { dispose() {} };
    getContext() { return { isContextLost: () => false }; }
  }
  return { ...actual, WebGLRenderer: StubRenderer };
});

vi.mock("three/examples/jsm/controls/OrbitControls.js", async () => {
  const actual = await vi.importActual<typeof import("three")>("three");
  return {
    OrbitControls: class {
      target = new actual.Vector3();
      enableDamping = false;
      enablePan = false;
      zoomToCursor = false;
      minPolarAngle = 0;
      maxPolarAngle = 0;
      minDistance = 0;
      maxDistance = 0;
      enabled = true;
      addEventListener() {}
      removeEventListener() {}
      update() {}
      dispose() {}
    },
  };
});

function stubCanvas2d() {
  const context = {
    fillStyle: "", strokeStyle: "", globalAlpha: 1, lineWidth: 1,
    fillRect() {}, beginPath() {}, moveTo() {}, bezierCurveTo() {}, stroke() {},
  };
  const webgl2 = { isContextLost: () => false, getExtension: () => null };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(((kind: string) => kind === "2d" ? context : kind === "webgl2" ? webgl2 : null) as unknown as HTMLCanvasElement["getContext"]);
}

async function mountScene(design: StudioDesign) {
  stubCanvas2d();
  class ResizeObserverStub {
    observe() {}
    disconnect() {}
  }
  const original = globalThis.ResizeObserver;
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;
  const { unmount } = render(
    <VendorClosetScene design={design} selectedBay={0} partToPlace={null} decor={false} onSelectBay={() => {}} onPlace={() => {}} onError={() => {}} />,
  );
  await waitFor(() => expect(document.querySelector("canvas")?.dataset.designWall).toBe(design.wall));
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = original;
  const canvas = document.querySelector<HTMLCanvasElement>(`canvas[data-design-wall="${design.wall}"]`)!;
  return { canvas, unmount };
}

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("VendorClosetScene bridged 90° corners", () => {
  it("seats a color-matched Bridge strip on every matching shelf of a U-shaped closet", async () => {
    const design = autoBuildStudio({
      mode: "closet", mount: "floor", finish: "Cloud", wallWidthIn: 120, roomDepthIn: 108, roomHeightIn: 96,
    }).design;
    const { canvas, unmount } = await mountScene(switchStudioWall(design, "back"));
    expect(Number(canvas.dataset.bridgeCount)).toBe(studioBridgeConnectorCount(design));
    expect(canvas.dataset.bridgeColor).toBe("Lt. Silver");
    expect(canvas.dataset.camColor).toBe("Almond");
    expect(canvas.dataset.hasCompanion).toBe("true");
    expect(studioBridgedCompanionWalls(design, "back").sort()).toEqual(["left", "right"]);
    unmount();
  });

  it("keeps every 3D Bridge inside a slim real-world bounding box", async () => {
    const design = autoBuildStudio({
      mode: "closet", mount: "floor", finish: "Campari", wallWidthIn: 60, roomDepthIn: 108, roomHeightIn: 96,
    }).design;
    const { canvas, unmount } = await mountScene(switchStudioWall(design, "back"));
    expect(Number(canvas.dataset.bridgeCount)).toBeGreaterThan(0);
    expect(Number(canvas.dataset.bridgeMaxHeightIn)).toBeLessThanOrEqual(1.1);
    expect(Number(canvas.dataset.bridgeMaxWidthIn)).toBeLessThanOrEqual(1.5);
    expect(Number(canvas.dataset.bridgeMaxLengthIn)).toBeLessThanOrEqual(14);
    expect(Number(canvas.dataset.bridgeMaxHeightIn)).toBeGreaterThan(0.75);
    expect(Number(canvas.dataset.bridgeMaxWidthIn)).toBeLessThanOrEqual(0.7);
    expect(Number(canvas.dataset.hangRailCount)).toBeGreaterThanOrEqual(2);
    unmount();
  });
});
