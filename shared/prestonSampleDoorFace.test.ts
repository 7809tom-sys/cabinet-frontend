import { describe, expect, it } from "vitest";
import { isPrestonCompositeSwatch, prestonCompositeSwatchWindow, prestonDoorFrontCopiesSample } from "./prestonSampleDoorFace";

describe("prestonDoorFrontCopiesSample", () => {
  it("uses the sample photograph for every Preston style that has a door photo", () => {
    expect(prestonDoorFrontCopiesSample({
      distributorId: 180001,
      samplePhotoUrl: "https://cdn.example/doors/air-dawn.jpg",
    })).toBe(true);
    expect(prestonDoorFrontCopiesSample({
      distributorName: "Preston",
      samplePhotoUrl: "/samples/aero-sage.png",
    })).toBe(true);
  });

  it("leaves other vendors, grain tiles, and missing photos on their own renderer", () => {
    expect(prestonDoorFrontCopiesSample({
      distributorId: 210001,
      distributorName: "Ashford",
      samplePhotoUrl: "https://cdn.example/doors/classic-cream.jpg",
    })).toBe(false);
    expect(prestonDoorFrontCopiesSample({
      distributorId: 180001,
      samplePhotoUrl: "/grain/vertical-grain.png",
    })).toBe(false);
    expect(prestonDoorFrontCopiesSample({
      distributorId: 180001,
      samplePhotoUrl: "https://cdn.example/dlc-fr26/door/versa.jpg",
    })).toBe(false);
    expect(prestonDoorFrontCopiesSample({
      distributorName: "Preston",
      samplePhotoUrl: null,
    })).toBe(false);
  });
});

describe("Skyline Milestone composite sample window", () => {
  const milestone = "/manus-storage/door-samples/milestone/390026_2f2fab1e.jpg";
  it("recognises only the Milestone drawer-over-door swatches", () => {
    expect(isPrestonCompositeSwatch(milestone)).toBe(true);
    expect(isPrestonCompositeSwatch("https://www.cabinetdealz.com" + milestone)).toBe(true);
    expect(isPrestonCompositeSwatch("/manus-storage/media-library/1785436538723_shaker_gray_door_6180caf3")).toBe(false);
    expect(isPrestonCompositeSwatch(null)).toBe(false);
    expect(prestonCompositeSwatchWindow("/manus-storage/media-library/door.png", "door")).toBeNull();
  });
  it("door faces show the photo below the reveal; drawer faces only the band above it", () => {
    const door = prestonCompositeSwatchWindow(milestone, "door")!;
    const drawer = prestonCompositeSwatchWindow(milestone, "drawer")!;
    // flipY: image top = v 1. Door covers image rows 0.255..1, drawer rows 0.01..0.2.
    expect(1 - (door.offsetY + door.repeatY)).toBeCloseTo(0.255, 6);
    expect(door.offsetY).toBe(0);
    expect(1 - drawer.offsetY).toBeCloseTo(0.2, 6);
    expect(1 - (drawer.offsetY + drawer.repeatY)).toBeCloseTo(0.01, 6);
  });
});
