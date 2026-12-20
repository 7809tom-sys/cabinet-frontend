// @vitest-environment jsdom
/**
 * Hickory Shaker, Dec 16 2026. The door sample was cropped to its knots and
 * stretched once across every door, so the knots became large swirls and the
 * box stayed the orange render hex. A photographed wood door now tiles that
 * center at the photo's real inch size, on the doors and on the cabinet.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { flatStainGrainCanvas, honeyStraightGrainCanvas, photoWoodCanvas, photoWoodSampleInches } from "@/lib/woodPanelGrain";
import { addCabinet, restoreThreeDFinishShader, syncContinuousToeKickMaterials } from "./InteractiveRoom3D";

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
      // Straight grain (no honey board strips or seams), in the honey colour, unlit like the doors.
      expect(material.userData.photographWoodGrain).not.toBe(true);
      expect(material.userData.hickoryHoneySideGrain).toBe(true);
      expect(material.userData.plainSideGrain).toBe(true);
      expect(mesh.geometry.userData.plainWoodGrainUv).toBe(true);
      expect(mesh.geometry.userData.photoWoodUv).not.toBe(true);
      expect(material.userData.photographWoodTone).toBe(true);
      expect(material.userData.cleanWoodSurface).not.toBe(true);
      expect(material.color.getHexString()).toBe("ffffff");
      expect(material.toneMapped).toBe(false);
      expect(mesh.userData.plainSideGrain).toBe(true);
      expect(material.customProgramCacheKey()).toBe("photograph-wood-tone");
    }
    const kicks: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && (node.userData.baseToeKick || node.userData.selectedToeKickFinishSkin)) kicks.push(node);
    });
    expect(kicks.length).toBeGreaterThan(0);
    for (const mesh of kicks) {
      const material = mesh.material as THREE.MeshStandardMaterial;
      expect(material.userData.photographWoodTone).toBe(true);
      expect(material.customProgramCacheKey()).toBe("photograph-wood-tone");
      expect(mesh.geometry.userData.plainWoodGrain === "horizontal" || mesh.userData.cabinetSideToFloor).toBeTruthy();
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

  it("puts the unlit honey finish back on a cloned toe-kick material", () => {
    const source = new THREE.MeshStandardMaterial({ color: "#ffffff" });
    source.userData = { photographWoodGrain: true, photographWoodTone: true, woodPanelSampleIn: { width: 13.5, height: 18 } };
    restoreThreeDFinishShader(source);
    const cloned = source.clone();
    expect(cloned.customProgramCacheKey()).not.toBe("photograph-wood-tone");
    const root = new THREE.Group();
    const door = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), source);
    door.userData = { flushPhysicalFace: true };
    const cabinet = new THREE.Group();
    cabinet.userData.placedUid = "kick-owner";
    cabinet.add(door);
    const kick = new THREE.Mesh(new THREE.BoxGeometry(2, 0.3, 0.05), cloned);
    kick.userData = { continuousToeKick: true, placementUid: "kick-owner", memberUids: ["kick-owner"] };
    root.add(cabinet, kick);
    syncContinuousToeKickMaterials(root);
    expect((kick.material as THREE.MeshStandardMaterial).customProgramCacheKey()).toBe("photograph-wood-tone");
    expect(kick.geometry.userData.woodPanelGrain).toBe("along-length");
  });

  it("keeps Hickory fridge panels, upper fillers, lazy Susan toe kicks, and exposed sides on straight honey grain", async () => {
    mockPhoto();
    const cases = [
      { placementUid: "repv", masterCode: "REPV-96", description: 'Refrigerator End Panel 96"H', placementType: "tall", width: 0.75, depth: 27, height: 96, numberOfDoors: 0, numberOfDrawers: 0, customProfile: "refrigerator-end-panel" },
      { placementUid: "wf", masterCode: "WF342", description: '3" Wall Filler', placementType: "wall", width: 3, depth: 12, height: 42, numberOfDoors: 0, numberOfDrawers: 0 },
      { placementUid: "ls", masterCode: "LS36", description: "36 inch Lazy Susan Base Cabinet", placementType: "base", width: 36, depth: 36, height: 34.5, numberOfDoors: 2, numberOfDrawers: 0, cornerType: "lazy-susan" },
      { placementUid: "b24", masterCode: "B24", description: "base", placementType: "base", width: 24, depth: 24, height: 34.5, numberOfDoors: 1, numberOfDrawers: 1 },
    ];
    for (const sku of cases) {
      const root = new THREE.Group();
      addCabinet(
        root,
        sku as never,
        null,
        {},
        144,
        120,
        "#cc9f5e",
        "#f4f1ea",
        HICKORY as never,
        { x: 12, z: 12, rotation: 0 },
        "/manus-storage/media-library/hickory_shaker_door.jpg",
        undefined,
        { selectedToeKick: true },
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
      const sides: THREE.Mesh[] = [];
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
        const data = node.userData;
        if (data.carcassShell || data.selectedStyleSideSkin || data.selectedFinishSideSkin || data.refrigeratorEndPanel || data.baseToeKick || data.lCornerToeKick || data.cabinetSideToFloor) sides.push(node);
      });
      expect(sides.length, sku.masterCode).toBeGreaterThan(0);
      if (sku.placementUid === "ls") {
        expect(sides.some((mesh) => mesh.userData.lCornerToeKick), "lazy Susan toe kick").toBe(true);
      }
      for (const mesh of sides) {
        const material = mesh.material as THREE.MeshStandardMaterial;
        expect(material.userData.hickoryHoneySideGrain, sku.masterCode + " honey").toBe(true);
        expect(material.userData.plainSideGrain, sku.masterCode + " straight").toBe(true);
        expect(mesh.geometry.userData.plainWoodGrainUv, sku.masterCode + " straight uv").toBe(true);
        expect(mesh.geometry.userData.photoWoodUv, sku.masterCode + " no board uv").not.toBe(true);
        expect(material.customProgramCacheKey(), sku.masterCode + " unlit").toBe("photograph-wood-tone");
        expect(material.userData.cleanWoodSurface, sku.masterCode + " not darkened").not.toBe(true);
      }
      for (const mesh of sides.filter((candidate) => candidate.userData.baseToeKick || candidate.userData.lCornerToeKick)) {
        expect(mesh.geometry.userData.plainWoodGrain, sku.masterCode + " toe kick grain runs along").toBe("horizontal");
      }
    }
  });

  it("paints the Hickory straight side grain from the pale honey boards, not the dark center knot", () => {
    // Stand-in Hickory sample: pale boards with a darker knot in the flat center.
    const width = 200;
    const height = 280;
    // The mock cannot crop, so the small flat-center probe sees the knot colour
    // and the honey boards (strips beside the knot) see the pale board colour.
    void width; void height;
    const fills: string[] = [];
    const context = {
      fillStyle: "",
      imageSmoothingEnabled: true,
      fillRect() { fills.push(String(this.fillStyle)); },
      drawImage() {},
      save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
      createRadialGradient: () => ({ addColorStop() {} }),
      getImageData(_x: number, _y: number, w: number, h: number) {
        const out = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
          const di = (y * w + x) * 4;
          const knotProbe = w <= 24 && h <= 24;
          out[di] = knotProbe ? 150 : 222;
          out[di + 1] = knotProbe ? 100 : 172;
          out[di + 2] = knotProbe ? 50 : 101;
          out[di + 3] = 255;
        }
        return { data: out, width: w, height: h };
      },
      putImageData() {},
    };
    const spy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => context as unknown as CanvasRenderingContext2D);
    const image = { width, height } as unknown as CanvasImageSource & { width: number; height: number };
    const board = photoWoodCanvas(image, { knots: false })!;
    const boardPixels = context.getImageData(0, 0, board.width, board.height).data;
    const honey = [0, 0, 0];
    for (let i = 0; i < boardPixels.length; i += 4) { honey[0]! += boardPixels[i]!; honey[1]! += boardPixels[i + 1]!; honey[2]! += boardPixels[i + 2]!; }
    for (let c = 0; c < 3; c += 1) honey[c]! /= boardPixels.length / 4;
    const mean = (list: string[]) => {
      const sum = [0, 0, 0];
      let n = 0;
      for (const fill of list) {
        const m = /rgb\((\d+), (\d+), (\d+)\)/.exec(fill);
        if (!m) continue;
        sum[0]! += Number(m[1]); sum[1]! += Number(m[2]); sum[2]! += Number(m[3]); n += 1;
      }
      return sum.map((v) => v / Math.max(1, n));
    };
    fills.length = 0;
    honeyStraightGrainCanvas(image, "vertical");
    const straight = mean([...fills]);
    fills.length = 0;
    honeyStraightGrainCanvas(image, "horizontal");
    const straightAcross = mean([...fills]);
    fills.length = 0;
    flatStainGrainCanvas(image, "vertical");
    const dark = mean([...fills]);
    spy.mockRestore();
    expect(straight.length).toBe(3);
    for (let c = 0; c < 3; c += 1) {
      expect(Math.abs(straight[c]! - honey[c]!)).toBeLessThan(2);
      expect(Math.abs(straightAcross[c]! - honey[c]!)).toBeLessThan(2);
    }
    expect(straight[0]!).toBeGreaterThan(dark[0]! + 20);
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
