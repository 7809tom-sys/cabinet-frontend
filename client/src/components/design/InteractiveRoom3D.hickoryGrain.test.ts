// @vitest-environment jsdom
/**
 * Hickory Shaker, Dec 16 2026. The door sample was cropped to its knots and
 * stretched once across every door, so the knots became large swirls and the
 * box stayed the orange render hex. A photographed wood door now tiles that
 * center at the photo's real inch size, on the doors and on the cabinet.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { photoWoodSampleInches } from "@/lib/woodPanelGrain";
import { addCabinet } from "./InteractiveRoom3D";

const HICKORY = {
  distributorId: 210001,
  ourName: "Hickory Shaker",
  doorStyle: "Shaker",
  doorPanelType: "shaker",
  paintedFinish: false,
  grainDirection: "horizontal",
  railWidth: 2.5,
  stileWidth: 2.5,
};

function doorPhoto() {
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 280;
  return canvas;
}

beforeEach(() => {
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
    getImageData: () => ({ data: new Uint8ClampedArray(16), width: 2, height: 2 }),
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

function uvSpan(geometry: THREE.BufferGeometry) {
  const uv = geometry.getAttribute("uv");
  const position = geometry.getAttribute("position");
  let maxZ = -Infinity;
  for (let index = 0; index < position.count; index += 1) maxZ = Math.max(maxZ, position.getZ(index));
  let minY = Infinity;
  let maxY = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let index = 0; index < position.count; index += 1) {
    if (position.getZ(index) < maxZ - 0.001) continue;
    const y = position.getY(index);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    const v = uv.getY(index);
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  return { heightIn: (maxY - minY) * 12, vSpan: maxV - minV };
}

describe("Hickory grain stays at the door photo's real size", () => {
  afterEach(() => vi.restoreAllMocks());

  it("tiles the sample across a tall door instead of stretching one crop, and paints the box with that wood", async () => {
    mockPhoto();
    const root = new THREE.Group();
    addCabinet(
      root,
      {
        placementUid: "hickory-tall",
        masterCode: "U1896",
        description: "18 inch pantry",
        placementType: "tall",
        width: 18,
        depth: 24,
        height: 84,
        numberOfDoors: 1,
        numberOfDrawers: 0,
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
    const sample = photoWoodSampleInches(200, 280);
    const doors: THREE.Mesh[] = [];
    const frames: THREE.Mesh[] = [];
    const sides: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      if (node.userData.flushPhysicalFace || node.userData.cabinetFront && !node.userData.cabinetFaceFrame && !node.userData.grainPiece) doors.push(node);
      if (node.userData.cabinetFaceFrame) frames.push(node);
      if (node.userData.carcassShell || node.userData.baseToeKick) sides.push(node);
    });
    expect(doors.length).toBeGreaterThan(0);
    expect(frames.length).toBeGreaterThan(0);
    expect(sides.length).toBeGreaterThan(0);
    const tallest = doors.reduce((best, door) => uvSpan(door.geometry).heightIn > uvSpan(best.geometry).heightIn ? door : best);
    const material = tallest.material as THREE.MeshStandardMaterial;
    expect(material.userData.photographWoodGrain).toBe(true);
    expect(material.userData.photographWoodTone).toBe(true);
    expect(material.color.getHexString()).toBe("ffffff");
    expect(material.map?.repeat.x).toBe(1);
    expect(material.map?.wrapS).toBe(THREE.RepeatWrapping);
    const span = uvSpan(tallest.geometry);
    const cycles = span.heightIn / sample.height;
    // Three boards, each a few inches wide. A stretched crop would cover this
    // tall door in a single 0–1 span.
    expect(sample.width).toBeCloseTo(13.5, 0);
    expect(sample.height).toBeGreaterThan(18);
    expect(sample.height).toBeLessThan(32);
    expect(cycles).toBeGreaterThan(1.5);
    expect(span.vSpan).toBeGreaterThan(cycles * 0.7);
    expect(span.vSpan).toBeLessThan(cycles + 1.2);
    for (const mesh of frames) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      expect(material.userData.photographWoodGrain).toBe(true);
      expect(material.userData.photographWoodTone).toBe(true);
      expect(material.color.getHexString()).toBe("ffffff");
      expect(material.map?.wrapS).toBe(THREE.RepeatWrapping);
    }
    for (const mesh of sides) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      expect(material.userData.photographWoodGrain).toBe(true);
      expect(material.userData.photographWoodTone).toBe(true);
      expect(material.color.getHexString()).toBe("ffffff");
      expect(material.toneMapped).toBe(false);
      expect(mesh.userData.plainSideGrain).not.toBe(true);
    }
    const stiles: THREE.Mesh[] = [];
    const drawers: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      if (node.userData.grainPiece === "stile" || node.userData.grainPiece === "rail") stiles.push(node);
      if (node.userData.cabinetDrawerFront) drawers.push(node);
    });
    expect(stiles.length).toBeGreaterThan(0);
    for (const mesh of [...stiles, ...drawers]) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      expect(material.userData.photographWoodTone).toBe(true);
      expect(material.color.getHexString()).toBe("ffffff");
    }
  });

  it("shifts the grain on two cabinets so the same knot does not line up", async () => {
    mockPhoto();
    const root = new THREE.Group();
    const cabinet = (uid: string, x: number) => addCabinet(
      root,
      {
        placementUid: uid, masterCode: "B18", description: "base", placementType: "base",
        width: 18, depth: 24, height: 34.5, numberOfDoors: 1, numberOfDrawers: 1,
      } as never,
      null, {}, 144, 120, "#cc9f5e", "#f4f1ea", HICKORY as never,
      { x, z: 12, rotation: 0 },
      "/manus-storage/media-library/hickory_shaker_door.jpg",
      undefined,
      { selectedToeKick: true },
    );
    cabinet("left", 12);
    cabinet("right", 48);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const phase = (uid: string) => {
      let door: THREE.Mesh | null = null;
      root.traverse((node) => {
        if (door || !(node instanceof THREE.Mesh) || !node.userData.flushPhysicalFace) return;
        let owner: THREE.Object3D | null = node;
        while (owner && owner.userData?.placedUid !== uid) owner = owner.parent;
        if (owner) door = node;
      });
      return door!.geometry.getAttribute("uv").getY(0);
    };
    expect(Math.abs(phase("left") - phase("right"))).toBeGreaterThan(0.05);
    const drawers: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && node.userData.cabinetDrawerFront) drawers.push(node);
    });
    expect(drawers.length).toBeGreaterThan(0);
    for (const mesh of drawers) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      expect(material.userData.photographWoodTone).toBe(true);
      expect(material.color.getHexString()).toBe("ffffff");
    }
  });

  it("leaves a Preston sample door on its own photograph, not the wood-grain tile", async () => {
    mockPhoto();
    const root = new THREE.Group();
    addCabinet(
      root,
      {
        placementUid: "sage",
        masterCode: "B24",
        description: "base",
        placementType: "base",
        width: 24,
        depth: 24,
        height: 34.5,
        numberOfDoors: 2,
        numberOfDrawers: 0,
      } as never,
      null,
      {},
      144,
      120,
      "#4e5448",
      "#f4f1ea",
      { distributorId: 180001, doorStyle: "Slim Shaker", paintedFinish: false } as never,
      { x: 12, z: 12, rotation: 0 },
      "/manus-storage/door-samples/milestone/390017_aero-sage.jpg",
      undefined,
      { selectedToeKick: true },
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    let photographed = 0;
    let woodTiled = 0;
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
      const material = node.material as THREE.MeshStandardMaterial;
      if (material.userData.samplePhotographFace) photographed += 1;
      if (material.userData.photographWoodGrain) woodTiled += 1;
    });
    expect(photographed).toBeGreaterThan(0);
    expect(woodTiled).toBe(0);
  });
});
