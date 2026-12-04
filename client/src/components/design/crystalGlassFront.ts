/**
 * Milestone Crystal Glass wall fronts: a thin finish-colored frame, one shared
 * flute normal map, empty shelves, and a warm interior light only when the
 * plan switch is on.
 */

import * as THREE from "three";
import {
  CRYSTAL_GLASS_FRAME_IN,
  crystalGlassEmptyShelfCount,
  type CrystalGlassDoorSettings,
  type CrystalGlassType,
} from "@shared/crystalGlass";

const INCH = 1 / 12;
const PANEL_IN = 0.75;

let fluteNormalMap: THREE.Texture | null = null;

/** One vertical-flute normal map for every ribbed Crystal Glass door. */
export function crystalGlassFluteNormalMap(): THREE.Texture {
  if (fluteNormalMap) return fluteNormalMap;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const slope = Math.cos((x / size) * Math.PI * 2);
      const nx = slope * 0.9;
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx));
      const index = (y * size + x) * 4;
      data[index] = Math.round((nx * 0.5 + 0.5) * 255);
      data[index + 1] = 128;
      data[index + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[index + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 1);
  texture.needsUpdate = true;
  texture.userData = { sharedCrystalGlassFlute: true };
  fluteNormalMap = texture;
  return texture;
}

export function isSharedCrystalGlassTexture(texture: THREE.Texture | null | undefined): boolean {
  return texture?.userData?.sharedCrystalGlassFlute === true;
}

function paneMaterial(glassType: CrystalGlassType, interiorLight: boolean): THREE.MeshPhysicalMaterial {
  if (glassType === "clear") {
    return new THREE.MeshPhysicalMaterial({
      color: "#f7fbff",
      roughness: 0.04,
      metalness: 0,
      transmission: 0.94,
      thickness: 0.02,
      ior: 1.5,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }
  if (glassType === "frosted") {
    return new THREE.MeshPhysicalMaterial({
      color: interiorLight ? "#ffe3c2" : "#f4f1eb",
      roughness: 0.96,
      metalness: 0,
      transmission: 0.34,
      thickness: 0.05,
      ior: 1.45,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
      emissive: new THREE.Color(interiorLight ? "#ffb15a" : "#000000"),
      emissiveIntensity: interiorLight ? 0.42 : 0,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: "#f3efe6",
    roughness: 0.46,
    metalness: 0,
    transmission: 0.58,
    thickness: 0.04,
    ior: 1.45,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
    normalMap: crystalGlassFluteNormalMap(),
    normalScale: new THREE.Vector2(1.05, 0.04),
  });
}

function addBox(
  parent: THREE.Object3D,
  width: number,
  height: number,
  depth: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
  userData: Record<string, unknown>,
) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.userData = userData;
  parent.add(mesh);
  return mesh;
}

/** Open-front frameless box, white melamine inside, finish-colored outside, empty shelves. */
export function addCrystalGlassCarcass(
  cabinet: THREE.Object3D,
  bodyWidth: number,
  bodyHeight: number,
  bodyDepth: number,
  settings: CrystalGlassDoorSettings,
) {
  const panel = PANEL_IN * INCH;
  const exterior = new THREE.MeshStandardMaterial({
    color: settings.frameColor,
    roughness: 0.42,
    metalness: 0.16,
  });
  const interior = new THREE.MeshStandardMaterial({
    color: settings.interiorLight ? "#ffe4c4" : "#f6f3ed",
    roughness: 0.62,
    metalness: 0,
    emissive: new THREE.Color(settings.interiorLight ? "#ff9a3c" : "#000000"),
    emissiveIntensity: settings.interiorLight ? 1.15 : 0,
  });
  const shelfMaterial = new THREE.MeshStandardMaterial({
    color: settings.interiorLight ? "#fff3e4" : "#f7f4ee",
    roughness: 0.48,
    metalness: 0,
    emissive: new THREE.Color(settings.interiorLight ? "#ffb15a" : "#000000"),
    emissiveIntensity: settings.interiorLight ? 0.45 : 0,
  });

  addBox(cabinet, panel, bodyHeight, bodyDepth, -bodyWidth / 2 + panel / 2, 0, 0, exterior, { crystalGlassCarcass: true, crystalGlassShell: "left" });
  addBox(cabinet, panel, bodyHeight, bodyDepth, bodyWidth / 2 - panel / 2, 0, 0, exterior, { crystalGlassCarcass: true, crystalGlassShell: "right" });
  addBox(cabinet, bodyWidth, panel, bodyDepth, 0, bodyHeight / 2 - panel / 2, 0, exterior, { crystalGlassCarcass: true, crystalGlassShell: "top" });
  addBox(cabinet, bodyWidth, panel, bodyDepth, 0, -bodyHeight / 2 + panel / 2, 0, exterior, { crystalGlassCarcass: true, crystalGlassShell: "bottom" });

  const innerWidth = Math.max(panel, bodyWidth - panel * 2);
  const innerHeight = Math.max(panel, bodyHeight - panel * 2);
  const linerDepth = Math.max(panel, bodyDepth - panel - 0.04);
  const linerZ = -bodyDepth / 2 + panel + linerDepth / 2;
  const liner = 0.012;
  addBox(
    cabinet,
    innerWidth - 0.008,
    innerHeight - 0.008,
    0.02,
    0,
    0,
    -bodyDepth / 2 + panel + 0.01,
    interior,
    { crystalGlassInteriorBack: true, crystalGlassInteriorLight: settings.interiorLight, visibleThroughGlassDoor: true },
  );
  addBox(cabinet, liner, innerHeight, linerDepth, -bodyWidth / 2 + panel + liner / 2, 0, linerZ, interior, { crystalGlassInteriorLiner: "left" });
  addBox(cabinet, liner, innerHeight, linerDepth, bodyWidth / 2 - panel - liner / 2, 0, linerZ, interior, { crystalGlassInteriorLiner: "right" });
  addBox(cabinet, innerWidth, liner, linerDepth, 0, bodyHeight / 2 - panel - liner / 2, linerZ, interior, { crystalGlassInteriorLiner: "top" });
  addBox(cabinet, innerWidth, liner, linerDepth, 0, -bodyHeight / 2 + panel + liner / 2, linerZ, interior, { crystalGlassInteriorLiner: "bottom" });

  const shelfCount = crystalGlassEmptyShelfCount(bodyHeight / INCH);
  const shelfDepth = Math.max(panel, linerDepth * 0.9);
  for (let index = 0; index < shelfCount; index += 1) {
    const shelf = addBox(
      cabinet,
      Math.max(panel, innerWidth - 0.03),
      0.5 * INCH,
      shelfDepth,
      0,
      -innerHeight / 2 + (innerHeight * (index + 1)) / (shelfCount + 1),
      linerZ,
      shelfMaterial,
      {
        crystalGlassShelf: index + 1,
        emptyShelf: true,
        visibleThroughGlassDoor: true,
        crystalGlassInteriorLight: settings.interiorLight,
      },
    );
    shelf.userData = { ...shelf.userData, crystalGlassShelfCount: shelfCount };
  }

  if (settings.interiorLight) {
    const light = new THREE.PointLight("#ffb15a", 3.2, Math.max(0.55, bodyDepth * 0.95), 2);
    light.position.set(0, innerHeight * 0.18, linerZ);
    light.castShadow = false;
    light.userData = { crystalGlassInteriorLight: true };
    cabinet.add(light);
  }
}

/** Thin frame and glass pane. The parent is already on the cabinet face. */
export function addCrystalGlassDoorLeaf(
  parent: THREE.Object3D,
  width: number,
  height: number,
  x: number,
  y: number,
  z: number,
  settings: CrystalGlassDoorSettings,
) {
  const frame = CRYSTAL_GLASS_FRAME_IN * INCH;
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.userData = {
    crystalGlassDoor: true,
    cabinetFront: true,
    flushPhysicalFace: true,
    crystalGlassType: settings.glassType,
    crystalGlassFrameColor: settings.frameColor,
  };
  const paneWidth = Math.max(0.02, width - frame * 2);
  const paneHeight = Math.max(0.02, height - frame * 2);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(paneWidth, paneHeight, 0.012), paneMaterial(settings.glassType, settings.interiorLight));
  pane.position.z = -0.006;
  pane.renderOrder = 2;
  pane.userData = {
    crystalGlassPane: true,
    crystalGlassType: settings.glassType,
    transparentGlassCenter: true,
    cabinetFront: true,
  };
  group.add(pane);
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: settings.frameColor,
    roughness: 0.38,
    metalness: 0.18,
  });
  const pieces = [
    [width, frame, 0, height / 2 - frame / 2],
    [width, frame, 0, -height / 2 + frame / 2],
    [frame, Math.max(0.02, height - frame * 2), -width / 2 + frame / 2, 0],
    [frame, Math.max(0.02, height - frame * 2), width / 2 - frame / 2, 0],
  ] as const;
  for (const [pieceWidth, pieceHeight, offsetX, offsetY] of pieces) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(pieceWidth, pieceHeight, 0.03), frameMaterial);
    rail.position.set(offsetX, offsetY, 0.008);
    rail.userData = { crystalGlassFrame: true, frameColor: settings.frameColor, crystalGlassType: settings.glassType };
    group.add(rail);
  }
  parent.add(group);
  return group;
}
