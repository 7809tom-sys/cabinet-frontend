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
    // flipY: image top = v 1. Door covers image rows 0.28..1, drawer rows 0.01..0.2.
    expect(1 - (door.offsetY + door.repeatY)).toBeCloseTo(0.28, 6);
    expect(door.offsetY).toBe(0);
    expect(1 - drawer.offsetY).toBeCloseTo(0.2, 6);
    expect(1 - (drawer.offsetY + drawer.repeatY)).toBeCloseTo(0.01, 6);
  });
});

describe("Preston composite samples outside the Milestone folder (Tom, Dec 15 2026)", () => {
  const treasureChest = "/manus-storage/media-library/1785510786737_10279_c89fe895";
  const shakerGray = "/manus-storage/media-library/1785436538723_shaker_gray_door_6180caf3";
  const treasureChestDrawer = "/manus-storage/media-library/1785772565744_treasure_chest_drawer_17f8b449";
  it("Treasure Chest / Aurum Vault (390009) is a drawer-over-door composite, absolute or relative", () => {
    expect(isPrestonCompositeSwatch(treasureChest)).toBe(true);
    expect(isPrestonCompositeSwatch("https://www.cabinetdealz.com" + treasureChest)).toBe(true);
    const door = prestonCompositeSwatchWindow(treasureChest, "door")!;
    expect(1 - (door.offsetY + door.repeatY)).toBeCloseTo(0.28, 6);
    expect(prestonCompositeSwatchWindow(treasureChest, "drawer")).not.toBeNull();
  });
  it("door-only photos stay whole: Shaker Gray 360001 and Treasure Chest's own drawer photo", () => {
    expect(isPrestonCompositeSwatch(shakerGray)).toBe(false);
    expect(prestonCompositeSwatchWindow(shakerGray, "door")).toBeNull();
    expect(isPrestonCompositeSwatch(treasureChestDrawer)).toBe(false);
  });
  it("Milestone swatches are still composites", () => {
    expect(isPrestonCompositeSwatch("/manus-storage/door-samples/milestone/390025_33e59aac.jpg")).toBe(true);
  });
  it("Milestone glass doors are door-only even though they share the folder", () => {
    expect(isPrestonCompositeSwatch("/manus-storage/door-samples/milestone/390027_9618dba7.jpg")).toBe(false);
    expect(isPrestonCompositeSwatch("/manus-storage/door-samples/milestone/390028_e37a50e3.jpg")).toBe(false);
    expect(prestonCompositeSwatchWindow("/manus-storage/door-samples/milestone/390027_9618dba7.jpg", "door")).toBeNull();
  });
});

describe("Aspen Charcoal accepted composite sample (Dec 18 2026)", () => {
  const charcoalAccepted = "/manus-storage/aspen-charcoal-ac-door-reference_c039c830.jpg";
  const charcoalMilestone = "/manus-storage/door-samples/milestone/390012_af604ace.jpg";
  const rusticWoodDoor = "/manus-storage/media-library/1785509493760_rustic_wood_door_6fae4a95";
  it("the accepted Carbon Frost face is the same drawer-over-door swatch as the Milestone sample", () => {
    expect(isPrestonCompositeSwatch(charcoalAccepted)).toBe(true);
    expect(isPrestonCompositeSwatch("https://www.cabinetdealz.com" + charcoalAccepted)).toBe(true);
    expect(isPrestonCompositeSwatch(charcoalMilestone)).toBe(true);
    const door = prestonCompositeSwatchWindow(charcoalAccepted, "door")!;
    expect(1 - (door.offsetY + door.repeatY)).toBeCloseTo(0.28, 6);
    expect(prestonCompositeSwatchWindow(charcoalAccepted, "drawer")).not.toBeNull();
  });
  it("door-only accepted faces stay whole: Rustic Wood and Shaker Gray", () => {
    expect(isPrestonCompositeSwatch(rusticWoodDoor)).toBe(false);
    expect(prestonCompositeSwatchWindow(rusticWoodDoor, "door")).toBeNull();
    expect(isPrestonCompositeSwatch("/manus-storage/media-library/1785436538723_shaker_gray_door_6180caf3")).toBe(false);
  });
});

describe("catalog layouts that are not a full-width vertical band", () => {
  it("Syncron SCZ keeps only the main door and drawer, not the side strip", () => {
    const scz = "/manus-storage/aef-syncron-scz-clean-swatch_2c89c79e.png";
    const door = prestonCompositeSwatchWindow(scz, "door")!;
    const drawer = prestonCompositeSwatchWindow(scz, "drawer")!;
    expect(door.repeatX).toBeCloseTo(0.79, 6);
    expect(drawer.repeatX).toBeCloseTo(0.79, 6);
    expect(1 - (door.offsetY + door.repeatY)).toBeCloseTo(0.28, 6);
  });

  it("Torino caption cards crop to the slab, and Palermo PGW starts below its lower reveal", () => {
    const twp = prestonCompositeSwatchWindow("/manus-storage/TWP_2f0bf5fe.png", "door")!;
    expect(1 - twp.offsetY).toBeCloseTo(0.833, 6);
    expect(twp.repeatX).toBeLessThan(1);
    const pgw = prestonCompositeSwatchWindow("/manus-storage/media-library/1794784774177_images__3__877103c2", "door")!;
    expect(1 - (pgw.offsetY + pgw.repeatY)).toBeCloseTo(0.29, 6);
  });

  it("door-only photos named like a composite stay whole", () => {
    expect(prestonCompositeSwatchWindow("/manus-storage/media-library/1793294266094_scm_door_9bd97803", "door")).toBeNull();
    expect(prestonCompositeSwatchWindow("/manus-storage/media-library/1789888514808_harbor_door_only_77628bcf", "door")).toBeNull();
    expect(prestonCompositeSwatchWindow("/manus-storage/media-library/1785261615471_hickory_shaker_door_6297a4ee", "door")).toBeNull();
  });
});
