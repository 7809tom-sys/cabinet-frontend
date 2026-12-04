import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { addCabinet } from "./InteractiveRoom3D";
import { CRYSTAL_GLASS_FRAME_IN, CRYSTAL_GLASS_UNFINISHED_FRAME, type CrystalGlassDoorSettings } from "@shared/crystalGlass";
import { crystalGlassFluteNormalMap } from "./crystalGlassFront";

function settings(overrides: Partial<CrystalGlassDoorSettings> = {}): CrystalGlassDoorSettings {
  return {
    glassType: "ribbed",
    frameColor: CRYSTAL_GLASS_UNFINISHED_FRAME,
    interiorLight: false,
    ...overrides,
  };
}

function crystalProfile(overrides: Partial<CrystalGlassDoorSettings> = {}) {
  return {
    doorStyle: "Glass",
    doorPanelType: "Glass",
    panelConstruction: "glass" as const,
    styleId: 390027,
    styleCode: "CG",
    distributorId: 180001,
    crystalGlass: settings(overrides),
  };
}

function place(placementType: "wall" | "base", profile: ReturnType<typeof crystalProfile> | object, extra: Record<string, unknown> = {}) {
  const root = new THREE.Group();
  addCabinet(root, {
    placementUid: "cab",
    distributorSkuId: 1,
    cabinetId: 1,
    masterCode: placementType === "wall" ? "W3030" : "B24",
    description: placementType === "wall" ? "30 inch Wall Cabinet" : "24 inch Base Cabinet",
    placementType,
    width: placementType === "wall" ? 30 : 24,
    height: placementType === "wall" ? 30 : 34.5,
    depth: placementType === "wall" ? 12 : 24,
    numberOfDoors: 2,
    numberOfDrawers: 0,
    ...extra,
  }, null, {}, 144, 120, "#f2f0ea", "#f4f1ea", profile as never);
  return root;
}

function meshes(root: THREE.Object3D) {
  const found: THREE.Mesh[] = [];
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) found.push(child as THREE.Mesh);
  });
  return found;
}

describe("Crystal Glass wall fronts", () => {
  it("draws a thin black frame, ribbed glass, and empty shelves with the light off", () => {
    const root = place("wall", crystalProfile());
    const all = meshes(root);
    const frames = all.filter((mesh) => mesh.userData.crystalGlassFrame === true);
    const panes = all.filter((mesh) => mesh.userData.crystalGlassPane === true);
    const shelves = all.filter((mesh) => mesh.userData.emptyShelf === true);
    expect(frames.length).toBeGreaterThan(0);
    expect(panes).toHaveLength(2);
    expect(panes.every((pane) => pane.userData.crystalGlassType === "ribbed")).toBe(true);
    expect(shelves.length).toBeGreaterThan(0);
    expect(all.some((mesh) => mesh.userData.dish === true || mesh.userData.crystalGlassDish === true)).toBe(false);
    const rail = frames[0].geometry as THREE.BoxGeometry;
    const thin = Math.min(rail.parameters.width, rail.parameters.height);
    expect(thin).toBeCloseTo(CRYSTAL_GLASS_FRAME_IN / 12, 4);
    expect((frames[0].material as THREE.MeshStandardMaterial).color.getHexString()).toBe("111111");
    expect(root.getObjectByProperty("type", "PointLight")).toBeUndefined();
    const normal = (panes[0].material as THREE.MeshPhysicalMaterial).normalMap;
    expect(normal).toBe(crystalGlassFluteNormalMap());
    expect(crystalGlassFluteNormalMap()).toBe(crystalGlassFluteNormalMap());
  });

  it("uses the chosen frame color and turns on one warm light for clear and frosted glass", () => {
    const clear = place("wall", crystalProfile({ glassType: "clear", frameColor: "#4f5549", interiorLight: true }));
    const frame = meshes(clear).find((mesh) => mesh.userData.crystalGlassFrame === true);
    expect((frame?.material as THREE.MeshStandardMaterial).color.getHexString()).toBe("4f5549");
    expect(meshes(clear).find((mesh) => mesh.userData.crystalGlassPane === true)?.userData.crystalGlassType).toBe("clear");
    const light = clear.getObjectByProperty("type", "PointLight") as THREE.PointLight | undefined;
    expect(light?.userData.crystalGlassInteriorLight).toBe(true);
    expect(light?.color.getHexString()).toBe("ffb15a");

    const frosted = place("wall", crystalProfile({ glassType: "frosted", interiorLight: false }));
    const pane = meshes(frosted).find((mesh) => mesh.userData.crystalGlassPane === true);
    expect(pane?.userData.crystalGlassType).toBe("frosted");
    expect((pane?.material as THREE.MeshPhysicalMaterial).normalMap).toBeNull();
  });

  it("does not glass base cabinets, Midnight Glass, or the generic GD door", () => {
    const base = place("base", crystalProfile({ interiorLight: true }));
    expect(meshes(base).some((mesh) => mesh.userData.crystalGlassDoor === true || mesh.userData.crystalGlassPane === true)).toBe(false);

    const midnight = place("wall", {
      doorStyle: "Glass",
      doorPanelType: "Glass",
      panelConstruction: "glass",
      styleId: 390028,
      styleCode: "MG",
      distributorId: 180001,
      crystalGlass: settings({ interiorLight: true }),
    });
    expect(meshes(midnight).some((mesh) => mesh.userData.crystalGlassPane === true)).toBe(false);

    const addon = place("wall", crystalProfile({ interiorLight: true }), { glassDoor: true, masterCode: "W3030GD", description: "30 inch Glass Door Wall Cabinet" });
    expect(meshes(addon).some((mesh) => mesh.userData.glassCabinetDoor === true)).toBe(true);
    expect(meshes(addon).some((mesh) => mesh.userData.crystalGlassPane === true)).toBe(false);
  });
});
