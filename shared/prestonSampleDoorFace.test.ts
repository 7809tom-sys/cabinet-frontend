import { describe, expect, it } from "vitest";
import { prestonDoorFrontCopiesSample } from "./prestonSampleDoorFace";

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
