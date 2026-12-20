// @vitest-environment jsdom
/**
 * Versa Shaker 3D: uniform pale blonde grain on doors, drawers, frames, and
 * plain slab sides. Hickory keeps its board treatment. Other wood photos do
 * not get Hickory honey strips. Score-10 audit frames and center panels stay
 * the same tone.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { designerFacePlan } from "@/lib/designerFacePlan";
import { addCabinet, usesHickoryPhotoWoodBoard, withCatalogDoorStyleIdentity } from "./InteractiveRoom3D";
import { designerCatalogDoorProfile } from "@/lib/doorStyleAppearance";

const VERSA_PHOTO = "https://static.wixstatic.com/media/036bd4_464438d9cdcb4c43987f5837e14e1159~mv2.png";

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
  finishSheen: "satin",
};

const HICKORY = {
  id: 330007,
  distributorId: 210001,
  styleCode: "HS",
  ourName: "Hickory Shaker",
  doorStyle: "Shaker",
  doorPanelType: "shaker",
  paintedFinish: false,
  grainDirection: "horizontal",
  railWidth: 2.5,
  stileWidth: 2.5,
};

const WOOD_PHOTOS = [
  { ourName: "Slim White Oak", doorStyle: "Slim Shaker", url: "/manus-storage/door-samples/milestone/390020_58a26625.jpg" },
  { ourName: "Oak Blonde", doorStyle: "Slab", url: "/manus-storage/door-samples/milestone/390025_33e59aac.jpg" },
  { ourName: "Designer Natural", doorStyle: "Shaker", url: "/manus-storage/media-library/1785437970467_designer_natural_door_e92f1e17" },
] as const;

function doorPhoto() {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 280;
  return canvas;
}

beforeEach(() => {
  if (typeof globalThis.ImageData === "undefined") {
    (globalThis as { ImageData: typeof ImageData }).ImageData = class {
      data: Uint8ClampedArray;
      width: number;
      height: number;
      constructor(data: Uint8ClampedArray, width: number, height: number) {
        this.data = data;
        this.width = width;
        this.height = height;
      }
    } as unknown as typeof ImageData;
  }
  const pixels = new Uint8ClampedArray(200 * 280 * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = 214;
    pixels[i + 1] = 196;
    pixels[i + 2] = 158;
    pixels[i + 3] = 255;
  }
  const context = {
    fillStyle: "",
    fillRect() {},
    beginPath() {},
    arc() {},
    fill() {},
    drawImage() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    getImageData: () => ({ data: pixels, width: 200, height: 280 }),
    putImageData() {},
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => context as unknown as CanvasRenderingContext2D);
});

function mockPhoto() {
  const image = doorPhoto();
  return vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(((url: string, onLoad?: (texture: THREE.Texture) => void) => {
    const texture = new THREE.Texture(image);
    texture.image = image;
    texture.name = String(url);
    texture.needsUpdate = true;
    onLoad?.(texture);
    return texture;
  }) as THREE.TextureLoader["load"]);
}

function meshes(root: THREE.Object3D) {
  const found: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node instanceof THREE.Mesh && !Array.isArray(node.material)) found.push(node);
  });
  return found;
}

function buildStyle(style: Record<string, unknown>, sampleUrl: string | null, extras: Record<string, unknown> = {}) {
  const plan = designerFacePlan(style as never, "base");
  const profile = withCatalogDoorStyleIdentity(style as never, designerCatalogDoorProfile(style as never) as never);
  const root = new THREE.Group();
  addCabinet(
    root,
    {
      placementUid: "versa-base",
      masterCode: "B24",
      description: "24 inch base",
      placementType: "base",
      width: 24,
      depth: 24,
      height: 34.5,
      numberOfDoors: 2,
      numberOfDrawers: 1,
      decorativeEnd: "both",
    } as never,
    "back",
    { back: 0 },
    144,
    120,
    (plan?.dlcCrop?.solidColor as string | undefined) ?? "#c7b695",
    "#f4f1ea",
    profile as never,
    { x: 12, z: 12, rotation: 0 },
    sampleUrl ?? plan?.doorUrl ?? null,
    undefined,
    {
      selectedToeKick: true,
      faceSourceKind: plan?.sourceKind as never,
      faceCrop: plan?.dlcCrop ?? null,
      drawerSampleUrl: plan?.drawerUrl ?? null,
      ...extras,
    },
  );
  return root;
}

describe("Hickory board treatment stays on Hickory", () => {
  it("recognizes Hickory Shaker and not the other wood photos", () => {
    expect(usesHickoryPhotoWoodBoard(HICKORY, "/manus-storage/media-library/hickory_shaker_door.jpg")).toBe(true);
    expect(usesHickoryPhotoWoodBoard(VERSA, VERSA_PHOTO)).toBe(false);
    for (const style of WOOD_PHOTOS) {
      expect(usesHickoryPhotoWoodBoard(style, style.url)).toBe(false);
    }
  });
});

describe("Versa Shaker 3D grain", () => {
  afterEach(() => vi.restoreAllMocks());

  it("paints doors, drawers, frames, and slab sides with clean grain and no Hickory boards", async () => {
    mockPhoto();
    const root = buildStyle(VERSA, null);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const all = meshes(root);
    expect(all.length).toBeGreaterThan(0);
    const honey = all.filter((mesh) => (mesh.material as THREE.MeshStandardMaterial).userData?.photographWoodGrain);
    expect(honey).toHaveLength(0);

    const frames = all.filter((mesh) => mesh.userData.grainPiece === "stile" || mesh.userData.grainPiece === "rail");
    const slabs = all.filter((mesh) => mesh.userData.auditDoorSlab);
    const sides = all.filter((mesh) => mesh.userData.carcassShell || mesh.userData.selectedFinishSideSkin || mesh.userData.decorativeEndPanel || mesh.userData.cabinetSideToFloor);
    expect(frames.length).toBeGreaterThan(0);
    expect(slabs.length).toBeGreaterThan(0);
    expect(sides.length).toBeGreaterThan(0);

    const tone = (mesh: THREE.Mesh) => {
      const material = mesh.material as THREE.MeshStandardMaterial;
      return {
        honey: material.userData?.photographWoodGrain === true,
        photoWoodUv: mesh.geometry.userData?.photoWoodUv === true,
        color: material.color.getHexString(),
      };
    };
    for (const mesh of [...frames, ...slabs, ...sides]) {
      expect(tone(mesh).honey).toBe(false);
      expect(tone(mesh).photoWoodUv).toBe(false);
    }
    const frameColors = new Set(frames.map((mesh) => tone(mesh).color));
    const slabColors = new Set(slabs.filter((mesh) => mesh.parent?.userData?.auditFrontRole !== "panel").map((mesh) => tone(mesh).color));
    expect(frameColors.size).toBe(1);
    expect(slabColors.size).toBe(1);
    expect([...frameColors][0]).toBe([...slabColors][0]);

    for (const mesh of sides) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      expect(material.userData.photographWoodGrain).not.toBe(true);
      expect(mesh.geometry.userData?.photoWoodUv).not.toBe(true);
    }
    const endPanels = all.filter((mesh) => mesh.parent?.userData?.auditFrontRole === "panel" || mesh.userData.auditFrontRole === "panel");
    for (const panel of endPanels) {
      expect(panel.children.some((child) => child.userData?.physicalRails || child.userData?.grainPiece)).toBe(false);
    }
  });
});

describe("Hickory Shaker keeps pale honey boards on the fronts", () => {
  afterEach(() => vi.restoreAllMocks());

  it("still tiles Hickory doors and frames from the sample boards", async () => {
    mockPhoto();
    const root = new THREE.Group();
    addCabinet(
      root,
      {
        placementUid: "hickory-base",
        masterCode: "B18",
        description: "base",
        placementType: "base",
        width: 18,
        depth: 24,
        height: 34.5,
        numberOfDoors: 1,
        numberOfDrawers: 1,
      } as never,
      null,
      {},
      144,
      120,
      "#cc9f5e",
      "#f4f1ea",
      HICKORY as never,
      { x: 9, z: 12, rotation: 0 },
      "/manus-storage/media-library/hickory_shaker_door.jpg",
      undefined,
      { selectedToeKick: true },
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    const doors: THREE.Mesh[] = [];
    const sides: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      if (node.userData.flushPhysicalFace || (node.userData.grainPiece === "stile" || node.userData.grainPiece === "rail")) doors.push(node);
      if (node.userData.carcassShell || node.userData.baseToeKick) sides.push(node);
    });
    expect(doors.length).toBeGreaterThan(0);
    for (const mesh of doors) {
      expect((mesh.material as THREE.MeshStandardMaterial).userData.photographWoodGrain).toBe(true);
    }
    expect(sides.length).toBeGreaterThan(0);
    for (const mesh of sides) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      // Straight honey grain, not the board strips, with the doors' unlit tone.
      expect(material.userData.photographWoodGrain).not.toBe(true);
      expect(material.userData.hickoryHoneySideGrain).toBe(true);
      expect(material.userData.plainSideGrain).toBe(true);
      expect(mesh.geometry.userData.plainWoodGrainUv).toBe(true);
      expect(material.userData.photographWoodTone).toBe(true);
      expect(material.color.getHexString()).toBe("ffffff");
      expect(material.toneMapped).toBe(false);
    }
  });
});

describe("other wood-photo styles skip Hickory honey boards", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(WOOD_PHOTOS)("$ourName does not get photographWoodGrain", async (style) => {
    mockPhoto();
    const root = new THREE.Group();
    addCabinet(
      root,
      {
        placementUid: style.ourName,
        masterCode: "B24",
        description: "base",
        placementType: "base",
        width: 24,
        depth: 24,
        height: 34.5,
        numberOfDoors: 2,
        numberOfDrawers: 1,
      } as never,
      null,
      {},
      144,
      120,
      "#b9a281",
      "#f4f1ea",
      { ...style, paintedFinish: false, railWidth: 2.75, stileWidth: 2.75 } as never,
      { x: 12, z: 12, rotation: 0 },
      style.url,
      undefined,
      { selectedToeKick: true },
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    let honey = 0;
    let sides = 0;
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      const material = node.material as THREE.MeshStandardMaterial;
      if (material.userData.photographWoodGrain) honey += 1;
      if (node.userData.carcassShell || node.userData.baseToeKick) {
        sides += 1;
        expect(material.userData.photographWoodGrain).not.toBe(true);
        expect(node.geometry.userData?.photoWoodUv).not.toBe(true);
      }
    });
    expect(honey).toBe(0);
    expect(sides).toBeGreaterThan(0);
  });
});
