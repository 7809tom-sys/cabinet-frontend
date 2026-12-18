/**
 * Versa Shaker (DL Cabinetry, 600004, DL-VS) keeps its clean pale blonde grain
 * even while the live record still checkmarks Approved AI image. That sample is
 * a framed drawer-over-door photo and must not be tiled onto the shaker.
 */
import { describe, expect, it } from "vitest";
import { designerFacePlan } from "./designerFacePlan";
import { auditBuilderFrontFor } from "./doorAuditSnapshot";
import { isHickoryDoor } from "@shared/shakerDoorBlueprint";

const VERSA_PHOTO = "https://static.wixstatic.com/media/036bd4_464438d9cdcb4c43987f5837e14e1159~mv2.png";
const VERSA_GRAIN = "/textures/dlc-fr26/grain/versa-shaker.png";
const VERSA_DRAWER_GRAIN = "/textures/dlc-fr26/grain/versa-shaker-drawer.png";

const VERSA = {
  id: 600004,
  distributorId: 450001,
  styleCode: "DL-VS",
  ourName: "Versa Shaker",
  doorStyle: "Shaker",
  approvedReferenceImageUrl: VERSA_PHOTO,
  approvedVersionId: 780022,
  approvedOverallScore: 10,
  doorSampleImageUrl: VERSA_PHOTO,
  thumbnailImageUrl: VERSA_PHOTO,
  doorColorSource: "approved-ai-image",
  doorColorSourceUpdatedAt: "2026-12-02T09:42:06.000Z",
  panelConstruction: "flat",
  drawerFrontType: "slab",
  grainDirection: "none",
};

describe("Versa Shaker clean grain", () => {
  it("uses the built-in grain while doorColorSource is still approved-ai-image", () => {
    const plan = designerFacePlan(VERSA as never, "base");
    expect(plan?.doorUrl).toBe(VERSA_GRAIN);
    expect(plan?.drawerUrl).toBe(VERSA_DRAWER_GRAIN);
    expect(plan?.dlcCrop?.grainUrl).toBe(VERSA_GRAIN);
    expect(plan?.dlcCrop?.slug).toBe("versa-shaker");
    expect(plan?.doorUrl).not.toBe(VERSA_PHOTO);
  });

  it("keeps the same grain on a wall cabinet", () => {
    const plan = designerFacePlan(VERSA as never, "wall");
    expect(plan?.doorUrl).toBe(VERSA_GRAIN);
    expect(plan?.drawerUrl ?? null).toBeNull();
  });

  it("still uses clean grain when nothing is checkmarked", () => {
    const plan = designerFacePlan({ ...VERSA, doorColorSource: null, doorColorSourceUpdatedAt: null } as never, "base");
    expect(plan?.doorUrl).toBe(VERSA_GRAIN);
  });

  it("paints score-10 audit fronts with the clean grain, not the framed sample", () => {
    const front = auditBuilderFrontFor(VERSA as never, () => ({
      finishHex: "#c7b695",
      stainedWood: true,
      profile: { doorStyle: "Shaker", panelConstruction: "flat" },
    }));
    expect(front?.samplePhotoUrl).toBe(VERSA_GRAIN);
    expect(front?.samplePhotoUrl).not.toBe(VERSA_PHOTO);
  });

  it("does not treat Versa as Hickory", () => {
    expect(isHickoryDoor(VERSA)).toBe(false);
  });
});

describe("other wood styles keep their own photos", () => {
  it("Hickory Shaker still uses its catalog door photo", () => {
    const hickory = {
      id: 330007,
      distributorId: 210001,
      styleCode: "HS",
      ourName: "Hickory Shaker",
      doorStyle: "Shaker",
      doorSampleImageUrl: "/manus-storage/media-library/1785261615471_hickory_shaker_door_6297a4ee",
      drawerSampleImageUrl: "/manus-storage/media-library/1785261623957_hickory_shaker_drawer_c2c5fa8b",
    };
    expect(isHickoryDoor(hickory)).toBe(true);
    expect(designerFacePlan(hickory as never, "base")?.doorUrl).toBe(hickory.doorSampleImageUrl);
  });

  it("Oxford Mist still shows its checkmarked door photo", () => {
    const oxford = {
      id: 330029,
      distributorId: 210002,
      styleCode: "OM",
      ourName: "Oxford Mist",
      aliasName: "Slate Gray (Madison)",
      doorStyle: "Shaker",
      woodSpecies: "Birch",
      doorSampleImageUrl: "/manus-storage/media-library/1785508648171_oxford_mist_door_089b8d4d",
      drawerSampleImageUrl: "/manus-storage/media-library/1785508655897_oxford_mist_full_drawer_bd729c64",
      doorColorSource: "approved-ai-image",
      doorColorSourceUpdatedAt: "2026-11-20T15:08:15.000Z",
      approvedVersionId: 750002,
      approvedReferenceImageUrl: "/manus-storage/media-library/1785508648171_oxford_mist_door_089b8d4d",
    };
    expect(designerFacePlan(oxford as never, "base")?.doorUrl).toBe(oxford.doorSampleImageUrl);
  });
});
