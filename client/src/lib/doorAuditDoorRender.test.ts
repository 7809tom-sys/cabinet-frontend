import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  auditDoorConstruction,
  buildAuditDoor,
  configureDoorAuditSampleTexture,
  shakerPhotoTileUsesPlainColor,
} from "./doorAuditDoorRender";
import { ASPEN_CHARCOAL_STAIN } from "./doorStyleAppearance";
import { normalizeDoorAuditStartRun, type DoorAuditRenderInput } from "./doorRenderingAudit";

function input(profile: DoorAuditRenderInput["doorProfile"]): Pick<DoorAuditRenderInput, "doorProfile" | "color" | "samplePhotoUrl"> {
  return { doorProfile: profile, color: "#f7f4ee", samplePhotoUrl: null };
}

const shaker: DoorAuditRenderInput["doorProfile"] = {
  doorStyle: "Shaker",
  doorPanelType: null,
  railWidth: "3",
  stileWidth: "3",
  panelConstruction: "flat",
  bevelWidth: null,
  bevelDepth: null,
  insideEdgeProfile: "square",
  drawerFrontType: "five-piece-flat",
  grainDirection: "vertical",
  finishSheen: "satin",
};

describe("audit door construction", () => {
  it("builds the regular 2.75-inch shaker frame with the designer rail helper (a stored 3 means 2.75)", () => {
    const plan = auditDoorConstruction(shaker);
    expect(plan).toMatchObject({ kind: "shaker", framed: true, widthIn: 18, heightIn: 30, railIn: 2.75, stileIn: 2.75 });
    const door = buildAuditDoor(input(shaker), null);
    const rails = door.children.flatMap((child) => child.children ?? []).filter((child) => child.userData.physicalRail);
    expect(rails).toHaveLength(4);
    expect(door.userData.auditDoorKind).toBe("shaker");
  });

  it("honors a slim stile and stays identical across calls", () => {
    const slim = { ...shaker, railWidth: "2.5", stileWidth: "1" };
    expect(auditDoorConstruction(slim).stileIn).toBeCloseTo(1);
    expect(auditDoorConstruction(slim).railIn).toBeCloseTo(2.5);
    expect(auditDoorConstruction(slim)).toEqual(auditDoorConstruction(slim));
  });

  it("leaves a slab door without rails and raises a center panel for raised profiles", () => {
    const slab = buildAuditDoor(input({ ...shaker, doorStyle: "Slab", panelConstruction: "slab" }), null);
    expect(slab.userData.auditDoorKind).toBe("flat");
    expect(JSON.stringify(slab.userData)).not.toContain("physicalRail");
    const raised = buildAuditDoor(input({
      ...shaker,
      doorStyle: "Raised",
      panelConstruction: "raised",
      bevelWidth: "0.5",
      bevelDepth: "0.18",
    }), null);
    const center = raised.children.flatMap((child) => child.children ?? []).find((child) => child.userData.raisedCenterPanel);
    expect(center).toBeTruthy();
    expect(auditDoorConstruction({
      ...shaker,
      doorStyle: "Raised",
      panelConstruction: "raised",
      bevelWidth: "0.5",
      bevelDepth: "0.18",
    }).bevelWidthIn).toBeCloseTo(0.5);
  });

  it("draws a Preston sample photograph as the door, without a second frame", () => {
    const texture = new THREE.Texture();
    const door = buildAuditDoor({
      ...input(shaker),
      name: "Air Dawn",
      distributorName: "Preston",
      samplePhotoUrl: "https://cdn.example/air-dawn.jpg",
    }, texture);
    expect(door.userData.samplePhotographFace).toBe(true);
    expect(door.userData.auditDoorKind).toBe("sample-photograph");
    const rails = door.children.flatMap((child) => child.children ?? []).filter((child) => child.userData.physicalRail);
    expect(rails).toHaveLength(0);
    const slab = door.children.find((child) => child.userData.auditDoorSlab) as THREE.Mesh;
    expect(slab.material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect((slab.material as THREE.MeshBasicMaterial).map).toBe(texture);
  });

  it("keeps an Ashford shaker on the constructed frame", () => {
    const texture = new THREE.Texture();
    const door = buildAuditDoor({
      ...input(shaker),
      name: "Classic Cream",
      distributorName: "Ashford",
      samplePhotoUrl: "https://cdn.example/classic-cream.jpg",
    }, texture);
    expect(door.userData.samplePhotographFace).toBeUndefined();
    const rails = door.children.flatMap((child) => child.children ?? []).filter((child) => child.userData.physicalRail);
    expect(rails).toHaveLength(4);
  });

  it("frames a glass door with a glass center instead of an opaque slab", () => {
    const glass = buildAuditDoor(input({ ...shaker, panelConstruction: "glass" }), null);
    expect(glass.userData.auditDoorKind).toBe("glass");
    expect(glass.children.some((child) => child.userData.glassCenter)).toBe(true);
    expect(glass.children.some((child) => child.userData.auditDoorSlab)).toBe(false);
  });

  it("renders a selected-run style from the backend profile field", () => {
    const run = normalizeDoorAuditStartRun({
      runId: 15,
      status: "awaiting_renders",
      scope: "selected",
      styles: [{
        styleId: 41,
        styleCode: "SW-41",
        ourName: "Summit White Shaker",
        distributorName: "Summit Cabinets",
        samplePhotoUrl: null,
        color: "#f4f1ea",
        profile: {
          doorStyle: "Shaker",
          doorPanelType: null,
          railWidth: "3",
          stileWidth: "3",
          panelConstruction: "flat",
          bevelWidth: null,
          bevelDepth: null,
          insideEdgeProfile: null,
          drawerFrontType: null,
          grainDirection: "vertical",
          finishSheen: "satin",
        },
      }],
    });
    const door = buildAuditDoor(run.styles[0], null);
    expect(door.userData.auditDoorKind).toBe("shaker");
    expect(run.styles[0]?.doorProfile.finishSheen).toBe("satin");
  });

  it("reports a missing profile instead of reading a property of undefined", () => {
    expect(() => buildAuditDoor({ color: "#fff", samplePhotoUrl: null, name: "Summit White Shaker" }, null))
      .toThrow(/Summit White Shaker is missing its door profile/);
  });

  it("renders Aspen Charcoal as a dark stained raised panel, not a light gray slab", () => {
    const door = buildAuditDoor({
      name: "Aspen Charcoal",
      code: "AC",
      distributorName: "Skyline Cabinetry",
      distributorCode: "SK",
      color: "Espresso Brown",
      finish: "Matching",
      woodSpecies: "Solid Birch",
      samplePhotoUrl: null,
      doorProfile: {
        doorStyle: "Raised Panel",
        doorPanelType: "Raised Panel",
        railWidth: "3.00",
        stileWidth: "3.00",
        panelConstruction: "raised",
        bevelWidth: null,
        bevelDepth: null,
        insideEdgeProfile: null,
        drawerFrontType: "five-piece-raised",
        grainDirection: "none",
        finishSheen: "satin",
      },
    }, null);
    expect(door.userData).toMatchObject({
      auditDoorKind: "raised",
      auditHardware: false,
      finishHex: ASPEN_CHARCOAL_STAIN,
      stainedWood: true,
    });
    const meshes: THREE.Object3D[] = [];
    door.traverse((node) => meshes.push(node));
    expect(meshes.some((node) => node.userData.raisedCenterPanel)).toBe(true);
    expect(meshes.some((node) => node.userData.profiledSticking)).toBe(true);
    expect(meshes.some((node) => node.userData.cabinetHardware || node.userData.cabinetPull)).toBe(false);
    const slab = door.children.find((child) => child.userData.auditDoorSlab) as THREE.Mesh;
    expect((slab.material as THREE.MeshPhysicalMaterial).color.getHexString()).toBe(ASPEN_CHARCOAL_STAIN.slice(1));
    const plan = auditDoorConstruction({
      doorStyle: "Raised Panel",
      doorPanelType: null,
      railWidth: "3",
      stileWidth: "3",
      panelConstruction: "raised",
      bevelWidth: null,
      bevelDepth: null,
      insideEdgeProfile: null,
      drawerFrontType: null,
      grainDirection: null,
      finishSheen: "satin",
    });
    expect(plan.kind).toBe("raised");
    expect(plan.bevelDepthIn).toBeGreaterThan(0.18);
  });

  it("promotes Aspen White onto the raised panel and does not paint an empty color light gray", () => {
    const white = buildAuditDoor({
      name: "Aspen White",
      code: "AW",
      distributorName: "Preston",
      distributorCode: "SK",
      color: "White",
      samplePhotoUrl: null,
      doorProfile: {
        ...shaker,
        doorStyle: "Shaker",
        panelConstruction: "raised",
        bevelWidth: null,
        bevelDepth: null,
        insideEdgeProfile: null,
      },
    }, null);
    expect(white.userData.auditDoorKind).toBe("raised");
    const slab = white.children.find((child) => child.userData.auditDoorSlab) as THREE.Mesh;
    const hex = (slab.material as THREE.MeshPhysicalMaterial).color.getHexString();
    expect(hex).not.toBe("d8d2c8");
    expect(hex).not.toBe("ffffff");

    const espresso = buildAuditDoor({
      name: "Shaker Espresso",
      code: "SE",
      distributorName: "Preston",
      distributorCode: "SK",
      color: null,
      samplePhotoUrl: null,
      doorProfile: { ...shaker, doorStyle: "Shaker", panelConstruction: "flat" },
    }, null);
    const espressoSlab = espresso.children.find((child) => child.userData.auditDoorSlab) as THREE.Mesh;
    expect((espressoSlab.material as THREE.MeshPhysicalMaterial).color.getHexString()).not.toBe("d8d2c8");
    expect(espresso.userData.auditDoorKind).toBe("shaker");
  });

  it("crops a sample photo to the designer center grain", () => {
    const texture = new THREE.Texture();
    configureDoorAuditSampleTexture(texture, "https://cdn.example/door.jpg");
    expect(texture.repeat.x).toBeCloseTo(0.42);
    expect(texture.repeat.y).toBeCloseTo(0.42);
    expect(texture.offset.x).toBeCloseTo(0.29);
    expect(texture.offset.y).toBeCloseTo(0.29);
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
  });

  it("gives each door style its own repeatable grain crop without changing sheen or the shared sample", () => {
    const texture = new THREE.Texture();
    configureDoorAuditSampleTexture(texture, "https://cdn.example/door.jpg");
    const uvOf = (styleId: number) => {
      const door = buildAuditDoor({ ...input(shaker), styleId }, texture);
      const slab = door.children.find((child) => child.userData.auditDoorSlab) as THREE.Mesh;
      const uv = slab.geometry.getAttribute("uv");
      const values: number[] = [];
      for (let index = 0; index < uv.count; index += 1) values.push(uv.getX(index), uv.getY(index));
      const material = slab.material as THREE.MeshPhysicalMaterial;
      return { values, material, roughness: material.roughness, color: material.color.getHexString(), map: material.map };
    };
    const first = uvOf(10);
    const firstAgain = uvOf(10);
    const second = uvOf(11);
    expect(firstAgain.values).toEqual(first.values);
    expect(second.values).not.toEqual(first.values);
    expect(first.map).toBe(texture);
    expect(second.map).toBe(texture);
    expect(texture.offset.x).toBeCloseTo(0.29);
    expect(texture.offset.y).toBeCloseTo(0.29);
    expect(texture.repeat.x).toBeCloseTo(0.42);
    expect(first.roughness).toBeCloseTo(0.4);
    expect(first.color).toBe("ffffff");
    expect((first.material).clearcoat).toBeCloseTo(0.1);
  });

  it("keeps horizontal rail grain turned while the slab crop follows the style", () => {
    const texture = new THREE.Texture();
    const url = "https://cdn.example/rail-grain.jpg";
    configureDoorAuditSampleTexture(texture, url);
    const door = buildAuditDoor({
      ...input({ ...shaker, grainDirection: "vertical-stiles-horizontal-rails" }),
      styleId: 22,
    }, texture);
    const rails = door.children.flatMap((child) => child.children ?? []).filter((child) => child.userData.grainPiece === "rail") as THREE.Mesh[];
    expect(rails.length).toBeGreaterThan(0);
    const railMaterial = rails[0]!.material as THREE.MeshPhysicalMaterial;
    expect(railMaterial.map).not.toBe(texture);
    expect(railMaterial.map?.source).toBe(texture.source);
    expect(railMaterial.map?.rotation).toBeCloseTo(Math.PI / 2);
    expect(railMaterial.roughness).toBeCloseTo(0.4);
    const slab = door.children.find((child) => child.userData.auditDoorSlab) as THREE.Mesh;
    expect((slab.material as THREE.MeshPhysicalMaterial).map).toBe(texture);
    expect(slab.userData.woodGrainTransform).not.toEqual(rails[0]!.userData.woodGrainTransform);
    const replay = buildAuditDoor({
      ...input({ ...shaker, grainDirection: "vertical-stiles-horizontal-rails" }),
      styleId: 22,
    }, texture);
    const replaySlab = replay.children.find((child) => child.userData.auditDoorSlab) as THREE.Mesh;
    expect(replaySlab.userData.woodGrainTransform).toEqual(slab.userData.woodGrainTransform);
  });
});

describe("shaker photo tiles", () => {
  const base = (over: Partial<DoorAuditRenderInput> = {}) => ({
    styleId: 330005,
    name: "Fresh Sage",
    code: "FS",
    distributorName: "Ashford",
    samplePhotoUrl: "/photo.jpg",
    color: "#8FAF8A",
    doorProfile: shaker,
    ...over,
  });

  it("paints a shaker's photo tile as the shaker generic image in one plain color", () => {
    expect(shakerPhotoTileUsesPlainColor(base())).toBe(true);
    expect(shakerPhotoTileUsesPlainColor(base({ woodSpecies: "Paint grade HDF" }))).toBe(true);
    expect(shakerPhotoTileUsesPlainColor(base({ doorProfile: { ...shaker, doorStyle: "Slim Shaker", stileWidth: "1" } }))).toBe(true);
  });

  it("leaves slab and raised doors, and stained wood, on their photo path", () => {
    expect(shakerPhotoTileUsesPlainColor(base({ doorProfile: { ...shaker, doorStyle: "Slab", panelConstruction: "slab" } }))).toBe(false);
    expect(shakerPhotoTileUsesPlainColor(base({ doorProfile: { ...shaker, doorStyle: "Raised Panel", panelConstruction: "raised" } }))).toBe(false);
    expect(shakerPhotoTileUsesPlainColor(base({ woodSpecies: "Hickory" }))).toBe(false);
    expect(shakerPhotoTileUsesPlainColor(base({ name: "Aspen Charcoal", code: "AC" }))).toBe(false);
  });
});
