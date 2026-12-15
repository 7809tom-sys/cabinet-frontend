// @vitest-environment jsdom
/**
 * Aero Sage (Preston Slim Shaker, swatch #4f5549) live bug, Dec 2026.
 *
 * PR #720 draws a Preston sample photograph as the door and writes that photo
 * straight to the screen, so the door stays sage. The carcass kept the same hex
 * on a lit material. Room lights plus ACES crush #4f5549 to near black on the
 * sides, face frame, wall bottoms, fillers, refrigerator panels, and toe kick.
 *
 * Those surfaces now use the door's finish color at the door's tone. The
 * photograph stays on the fronts, so the sample-match work is unchanged.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { addCabinet, applySampleMatchedStructure } from "./InteractiveRoom3D";

const AERO_SAGE = "#4f5549";
const AIR_DAWN = "#d1ba8f";
const AERO_BLANC = "#f7f6f3";
const AERO_OBSIDIAN = "#34363a";
const PANEL = "#6d7a62";
const SAMPLE = "/manus-storage/door-samples/milestone/390017_aero-sage.jpg";

const PRESTON_SHAKER = {
  distributorId: 180001,
  doorStyle: "Slim Shaker",
  doorPanelType: "shaker",
  // Live Aero Sage is Solid Birch, not a paint-category row. The sample
  // photograph is still the door.
  paintedFinish: false,
  railWidth: 1,
  stileWidth: 1,
};

function sku(overrides: Record<string, unknown>) {
  return {
    placementUid: "cab",
    masterCode: "B24",
    description: '24" Base Cabinet',
    placementType: "base",
    width: 24,
    depth: 24,
    height: 34.5,
    numberOfDoors: 2,
    numberOfDrawers: 1,
    category: "Base",
    ...overrides,
  };
}

function mockDoorPhoto(panelHex: string | null) {
  return vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(((url: string) => {
    const texture = new THREE.Texture();
    texture.name = String(url);
    if (panelHex) texture.userData = { doorPanelHex: panelHex };
    return texture;
  }) as THREE.TextureLoader["load"]);
}

function build(color: string, profile: Record<string, unknown>, item: Record<string, unknown>, doorUrl: string | null) {
  const root = new THREE.Group();
  addCabinet(
    root,
    sku(item) as never,
    null,
    {},
    144,
    120,
    color,
    "#f4f1ea",
    profile as never,
    { x: 12, z: 0, rotation: 0 },
    doorUrl,
    undefined,
    { selectedToeKick: true },
  );
  return root;
}

function meshes(root: THREE.Group) {
  const found: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh && !Array.isArray(node.material)) found.push(node);
  });
  return found;
}

function material(mesh: THREE.Mesh) {
  return mesh.material as THREE.MeshStandardMaterial;
}

describe("Preston sample cabinets paint the carcass the same tone as the door", () => {
  afterEach(() => vi.restoreAllMocks());

  it("writes a structure material as the finish color with the door's unlit tone", () => {
    const box = new THREE.MeshStandardMaterial({ color: "#000000", roughness: 0.5 });
    applySampleMatchedStructure(box, AERO_SAGE);
    expect(box.color.getHexString()).toBe(AERO_SAGE.slice(1));
    expect(box.map).toBeNull();
    expect(box.toneMapped).toBe(false);
    expect(box.userData.sampleMatchedStructure).toBe(true);
    expect(box.customProgramCacheKey()).toBe("sample-matched-structure");
  });

  it("keeps Aero Sage doors on the sample and paints the box, frame, and toe kick sage", () => {
    mockDoorPhoto(null);
    const root = build(AERO_SAGE, PRESTON_SHAKER, { placementUid: "aero" }, SAMPLE);
    const all = meshes(root);
    const doors = all.filter((mesh) => mesh.userData.cabinetFront === true && mesh.userData.cabinetDrawerFront !== true && mesh.userData.cabinetFaceFrame !== true);
    expect(doors.length).toBeGreaterThan(0);
    for (const door of doors) {
      const face = material(door);
      expect(face.userData.samplePhotographFace).toBe(true);
      expect(face.map).not.toBeNull();
      expect(face.userData.sampleMatchedStructure).not.toBe(true);
    }
    const structure = all.filter((mesh) => (
      mesh.userData.carcassShell === true
      || mesh.userData.cabinetFaceFrame === true
      || mesh.userData.baseToeKick === true
    ));
    expect(structure.length).toBeGreaterThan(0);
    for (const mesh of structure) {
      const finish = material(mesh);
      expect(finish.userData.sampleMatchedStructure).toBe(true);
      expect(finish.toneMapped).toBe(false);
      expect(finish.map).toBeNull();
      expect(finish.color.getHexString()).toBe(AERO_SAGE.slice(1));
    }
  });

  it("uses the photographed panel color for the carcass when the sample differs from the catalog hex", () => {
    mockDoorPhoto(PANEL);
    const root = build(AERO_SAGE, PRESTON_SHAKER, { placementUid: "panel" }, SAMPLE);
    const shell = meshes(root).find((mesh) => mesh.userData.carcassShell === true);
    expect(shell).toBeTruthy();
    expect(material(shell!).color.getHexString()).toBe(PANEL.slice(1));
    expect(material(shell!).toneMapped).toBe(false);
    const door = meshes(root).find((mesh) => mesh.userData.cabinetFront === true && mesh.userData.flushPhysicalFace === true);
    expect(material(door!).userData.samplePhotographFace).toBe(true);
  });

  it.each([
    ["Air Dawn", AIR_DAWN, { ...PRESTON_SHAKER, paintedFinish: false }],
    ["Aero Blanc", AERO_BLANC, PRESTON_SHAKER],
    ["Aero Obsidian", AERO_OBSIDIAN, PRESTON_SHAKER],
  ] as const)("%s carcass matches its door finish and the door stays the sample", (name, hex, profile) => {
    mockDoorPhoto(null);
    const root = build(hex, profile, { placementUid: name }, SAMPLE);
    const shell = meshes(root).find((mesh) => mesh.userData.carcassShell === true);
    const door = meshes(root).find((mesh) => mesh.userData.flushPhysicalFace === true);
    expect(material(shell!).color.getHexString()).toBe(hex.slice(1));
    expect(material(shell!).userData.sampleMatchedStructure).toBe(true);
    expect(material(shell!).toneMapped).toBe(false);
    expect(material(door!).userData.samplePhotographFace).toBe(true);
    expect(material(door!).map?.name).toBe(SAMPLE);
  });

  it("paints a filler and a refrigerator end panel with the door finish", () => {
    mockDoorPhoto(null);
    const filler = build(AERO_SAGE, PRESTON_SHAKER, {
      placementUid: "f342",
      masterCode: "F342",
      description: "3 inch filler",
      width: 3,
      numberOfDoors: 0,
      numberOfDrawers: 0,
    }, SAMPLE);
    const panel = build(AERO_SAGE, PRESTON_SHAKER, {
      placementUid: "repv",
      masterCode: "REPV2496",
      description: "Refrigerator End Panel",
      placementType: "tall",
      width: 0.75,
      height: 96,
      depth: 24,
      numberOfDoors: 0,
      numberOfDrawers: 0,
    }, SAMPLE);
    for (const root of [filler, panel]) {
      const shell = meshes(root).find((mesh) => mesh.userData.carcassShell === true || mesh.userData.selectedStyleSideSkin === true);
      expect(shell).toBeTruthy();
      expect(material(shell!).color.getHexString()).toBe(AERO_SAGE.slice(1));
      expect(material(shell!).userData.sampleMatchedStructure).toBe(true);
      expect(material(shell!).toneMapped).toBe(false);
    }
  });

  it("leaves a non-Preston painted cabinet on one lit finish, and leaves Dark Caramel off the sample-structure path", () => {
    mockDoorPhoto(null);
    const painted = build("#f4f1ea", {
      distributorId: 210002,
      doorStyle: "Shaker",
      doorPanelType: "shaker",
      paintedFinish: true,
    }, { placementUid: "white" }, null);
    const paintedColors = new Set<string>();
    for (const mesh of meshes(painted)) {
      if (mesh.userData.carcassEdgeLines) continue;
      const finish = material(mesh);
      expect(finish.userData.sampleMatchedStructure).not.toBe(true);
      if (finish.color) paintedColors.add(finish.color.getHexString());
    }
    expect(paintedColors.has("f4f1ea")).toBe(true);

    const caramel = build("#6a4631", {
      distributorId: 450001,
      doorStyle: "Raised Panel",
      panelConstruction: "raised",
      paintedFinish: false,
    }, { placementUid: "caramel" }, "/textures/dlc-fr26/door/dark-caramel.jpg");
    const shell = meshes(caramel).find((mesh) => mesh.userData.carcassShell === true);
    expect(material(shell!).userData.sampleMatchedStructure).not.toBe(true);
    const door = meshes(caramel).find((mesh) => mesh.userData.flushPhysicalFace === true);
    expect(material(door!).userData.samplePhotographFace).not.toBe(true);
  });
});
