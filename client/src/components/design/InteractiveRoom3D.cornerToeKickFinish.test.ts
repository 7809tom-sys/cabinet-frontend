// @vitest-environment jsdom
/**
 * Corner cabinet toe kicks, Dec 20 2026. Corner bases are left out of the
 * shared continuous toe-kick board, so they draw their own recessed toe-kick
 * boards. Those boards kept their plain lit structural finish while the shared
 * board on the neighboring base run carried the finished door material, so in
 * the shaded recess the corner toe kick read as flat gray and looked missing.
 * The toe-kick material sync now gives corner toe kicks the same finished
 * material (and unlit finish shader) as the shared board.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import {
  addCabinet,
  addThreeDContinuousToeKicks,
  existingCabinetSku,
  existingCabinetTransform,
  syncContinuousToeKickMaterials,
  threeDContinuousToeKickSegments,
} from "./InteractiveRoom3D";

const ROOM = { width: 144, depth: 144, ceilingHeight: 96 } as never;
const HICKORY = { distributorId: 210001, ourName: "Hickory Shaker", doorStyle: "Shaker", doorPanelType: "shaker", paintedFinish: false, grainDirection: "vertical", railWidth: 2.5, stileWidth: 2.5 };
const WHITE = { distributorId: 1, ourName: "White Shaker", doorStyle: "Shaker", doorPanelType: "shaker", paintedFinish: true, grainDirection: "vertical", railWidth: 2.5, stileWidth: 2.5 };

beforeEach(() => {
  const context = {
    fillStyle: "", fillRect() {}, beginPath() {}, arc() {}, fill() {}, drawImage() {}, save() {}, restore() {}, translate() {}, scale() {},
    getImageData: () => ({ data: new Uint8ClampedArray(16), width: 2, height: 2 }),
    putImageData() {},
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => context as unknown as CanvasRenderingContext2D);
  const image = document.createElement("canvas");
  image.width = 200;
  image.height = 280;
  vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(((url: string, onLoad?: (texture: THREE.Texture) => void) => {
    const texture = new THREE.Texture(image);
    texture.image = image;
    texture.name = String(url);
    onLoad?.(texture);
    return texture;
  }) as THREE.TextureLoader["load"]);
});

type Item = Record<string, unknown>;
const item = (uid: string, masterCode: string, description: string, x: number, y: number, width: number, depth: number, extra: Item = {}): Item => ({
  uid, cabinetId: 1, masterCode, description, placement: "base", x, y, width, depth, height: 34.5, rotation: 0,
  numberOfDoors: 2, numberOfDrawers: 0, wallId: "top", ...extra,
});

const corners: Record<string, Item> = {
  "lazy Susan L corner": item("ls", "LS36", "36 inch Lazy Susan Base Cabinet", 0, 0, 36, 36, { cornerType: "lazy-susan" }),
  "diagonal corner": item("dcb", "DCB36", "Diagonal Corner Base", 0, 0, 36, 36, { cornerType: "diagonal" }),
  "blind corner": item("bbc", "BBC36", "Blind Base Corner", 0, 0, 36, 36, { cornerType: "blind-corner" }),
  "corner drawer base": item("cdb", "CDB36", "Corner Drawer Base", 0, 0, 36, 36),
  "base end corner": item("bec", "BEC24", "Base End Corner", 0, 0, 24, 24),
};

async function buildScene(corner: Item, finish: "hickory" | "white", toeKick = true) {
  const cornerWidth = Number(corner.width);
  const placed = [
    corner,
    item("b24a", "B24", "base", cornerWidth, 0, 24, 24),
    item("b24b", "B24", "base", cornerWidth + 24, 0, 24, 24),
  ];
  const segments = toeKick ? threeDContinuousToeKickSegments(placed as never, ROOM) : [];
  const members = new Set(segments.flatMap((segment) => segment.memberUids));
  const root = new THREE.Group();
  for (const cabinet of placed) {
    addCabinet(
      root,
      existingCabinetSku(cabinet as never),
      null,
      {},
      144,
      144,
      "#ffffff",
      "#f8f8f6",
      (finish === "hickory" ? HICKORY : WHITE) as never,
      existingCabinetTransform(cabinet as never, ROOM),
      finish === "hickory" ? "/manus-storage/media-library/hickory_shaker_door.jpg" : "/door/white_shaker.jpg",
      undefined,
      { selectedToeKick: toeKick, suppressContinuousBaseToeKick: members.has(String(cabinet.uid)) },
    );
  }
  await new Promise((resolve) => setTimeout(resolve, 5));
  if (segments.length > 0) addThreeDContinuousToeKicks(root, segments, ROOM, undefined, "#ffffff");
  syncContinuousToeKickMaterials(root);
  return root;
}

function ownerOf(node: THREE.Object3D) {
  let current: THREE.Object3D | null = node;
  while (current && typeof current.userData?.cornerGeometryKind !== "string") current = current.parent;
  return current;
}

function cornerToeKicks(root: THREE.Object3D, uid: string) {
  const kicks: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
    const data = node.userData;
    if (data.continuousToeKick || data.cabinetSideToFloor) return;
    if (!(data.baseToeKick || data.selectedToeKickFinishSkin)) return;
    if (ownerOf(node)?.userData.placedUid === uid) kicks.push(node);
  });
  return kicks;
}

function continuousToeKicks(root: THREE.Object3D) {
  return root.children.filter((node): node is THREE.Mesh => node instanceof THREE.Mesh && node.userData.continuousToeKick === true);
}

describe("corner cabinet toe kicks match the shared base-run toe kick finish", () => {
  for (const [label, corner] of Object.entries(corners)) {
    it(`keeps the ${label} toe kick on its own unlit Hickory honey side grain`, async () => {
      const root = await buildScene(corner, "hickory");
      const kicks = cornerToeKicks(root, String(corner.uid));
      expect(kicks.length, label).toBeGreaterThan(0);
      for (const kick of kicks) {
        const material = kick.material as THREE.MeshStandardMaterial;
        expect(material.userData.hickoryHoneySideGrain, `${label} honey`).toBe(true);
        expect(material.customProgramCacheKey(), `${label} unlit`).toBe("photograph-wood-tone");
        expect(material.userData.cornerToeKickFinishSynced, `${label} not repainted`).not.toBe(true);
      }
    });

    it(`gives the ${label} toe kick the same material as the shared board (painted white)`, async () => {
      const root = await buildScene(corner, "white");
      const shared = continuousToeKicks(root);
      expect(shared.length).toBeGreaterThan(0);
      const reference = shared[0]!.material as THREE.MeshStandardMaterial;
      const kicks = cornerToeKicks(root, String(corner.uid));
      expect(kicks.length, label).toBeGreaterThan(0);
      for (const kick of kicks) {
        const material = kick.material as THREE.MeshStandardMaterial;
        expect(material.type, `${label} material type`).toBe(reference.type);
        expect(material.color.getHex(), `${label} color`).toBe(reference.color.getHex());
        expect(material.map, `${label} map`).toBe(reference.map);
        expect(material.roughness, `${label} roughness`).toBe(reference.roughness);
        expect(material.envMapIntensity, `${label} env`).toBe(reference.envMapIntensity);
        expect(material.customProgramCacheKey(), `${label} shader`).toBe(reference.customProgramCacheKey());
        // Its own clone, never the shared board's material object.
        expect(material, `${label} cloned`).not.toBe(reference);
      }
    });
  }

  it("leaves corner toe kicks alone when the toe-kick finish is off (dark recessed kick kept)", async () => {
    const root = await buildScene(corners["lazy Susan L corner"]!, "white", false);
    const kicks = cornerToeKicks(root, "ls");
    expect(kicks.length).toBeGreaterThan(0);
    for (const kick of kicks) {
      const material = kick.material as THREE.MeshStandardMaterial;
      expect(material.color.getHexString()).toBe("211f1c");
      expect(material.userData.cornerToeKickFinishSynced).not.toBe(true);
    }
  });

  it("does not touch a standard base cabinet's own toe kick", async () => {
    const root = new THREE.Group();
    const base = item("b30", "B30", "base", 0, 0, 30, 24);
    addCabinet(root, existingCabinetSku(base as never), null, {}, 144, 144, "#ffffff", "#f8f8f6", WHITE as never,
      existingCabinetTransform(base as never, ROOM), "/door/white_shaker.jpg", undefined, { selectedToeKick: true });
    await new Promise((resolve) => setTimeout(resolve, 5));
    syncContinuousToeKickMaterials(root);
    const kicks = cornerToeKicks(root, "b30");
    expect(kicks.length).toBeGreaterThan(0);
    for (const kick of kicks) expect((kick.material as THREE.MeshStandardMaterial).userData.cornerToeKickFinishSynced).not.toBe(true);
  });

  it("is stable when the sync runs again after a door sample loads", async () => {
    const root = await buildScene(corners["lazy Susan L corner"]!, "white");
    const before = cornerToeKicks(root, "ls").map((kick) => kick.material);
    syncContinuousToeKickMaterials(root);
    const after = cornerToeKicks(root, "ls").map((kick) => kick.material);
    expect(after).toEqual(before);
  });
});
