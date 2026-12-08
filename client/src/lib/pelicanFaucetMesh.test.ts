import fs from "fs";
import path from "path";
import { describe, expect, it, afterEach } from "vitest";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { addSinkFixture } from "@/components/design/InteractiveRoom3D";
import {
  PELICAN_FAUCET_DECK_LIFT_FT,
  PELICAN_FAUCET_METERS_TO_FEET,
  attachPelicanFaucetMesh,
  clearPelicanFaucetMeshCache,
  hideProceduralFaucet,
  mountPelicanFaucetMesh,
  orientPelicanFaucetMesh,
  paintPelicanFaucet,
  placePelicanFaucet,
  showPelicanFaucetOrKeepProcedural,
} from "./pelicanFaucetMesh";

const MODEL = path.resolve("client/public/models/pelican/pl-8203.glb");

afterEach(() => {
  clearPelicanFaucetMeshCache();
});

function nickel(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: "#c8d0d4", metalness: 0.88, roughness: 0.14 });
}

/** A stand-in for the authored file: spray at -X, side spout at +Z, base on the origin. */
function authoredFaucet(): THREE.Group {
  const root = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.04));
  base.position.y = 0.025;
  base.name = "base";
  const spray = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02));
  spray.position.set(-0.25, 0.125, 0);
  spray.name = "spray";
  const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.08));
  side.position.set(0, 0.26, 0.16);
  side.name = "side-spout";
  root.add(base, spray, side);
  return root;
}

function sprayWorld(root: THREE.Object3D): THREE.Vector3 {
  let spray: THREE.Object3D | null = null;
  root.traverse((node) => {
    if (node.name === "spray") spray = node;
  });
  if (!spray) throw new Error("missing spray");
  root.updateMatrixWorld(true);
  return (spray as THREE.Object3D).getWorldPosition(new THREE.Vector3());
}

function proceduralSpout(): THREE.Mesh {
  const spout = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.4));
  spout.userData = { sinkFaucetSpout: true, sinkFaucetArc: true };
  return spout;
}

async function flush(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await Promise.resolve();
}

describe("PL-8203 mesh placement", () => {
  it("scales meters into feet and leaves the base on the mount", () => {
    const root = authoredFaucet();
    orientPelicanFaucetMesh(root);
    const spray = sprayWorld(root);
    expect(spray.x).toBeCloseTo(-0.25 * PELICAN_FAUCET_METERS_TO_FEET, 5);
    expect(spray.y).toBeCloseTo(0.125 * PELICAN_FAUCET_METERS_TO_FEET, 5);
    expect(spray.z).toBeCloseTo(0, 5);
    const bounds = new THREE.Box3().setFromObject(root);
    expect(bounds.min.y).toBeCloseTo(0, 5);
  });

  it.each([
    ["top", 0, 1],
    ["bottom", 0, -1],
    ["left", 1, 0],
    ["right", -1, 0],
  ] as const)("points the spray head over the basin on a %s wall", (_wall, forwardX, forwardZ) => {
    const root = authoredFaucet();
    orientPelicanFaucetMesh(root);
    const placed = placePelicanFaucet(root, forwardX, forwardZ, "-x");
    const spray = sprayWorld(placed);
    expect(spray.x).toBeCloseTo(forwardX * 0.25 * PELICAN_FAUCET_METERS_TO_FEET, 4);
    expect(spray.z).toBeCloseTo(forwardZ * 0.25 * PELICAN_FAUCET_METERS_TO_FEET, 4);
  });

  it("subtracts a rotated fixture group's yaw so the world direction is unchanged", () => {
    const root = authoredFaucet();
    orientPelicanFaucetMesh(root);
    const placed = placePelicanFaucet(root, 0, 1, "-x", Math.PI / 2);
    expect(placed.rotation.y).toBeCloseTo(0, 5);
  });

  it("paints one flat nickel material and does not change the procedural material", () => {
    const source = nickel();
    source.map = new THREE.Texture();
    const root = authoredFaucet();
    const painted = paintPelicanFaucet(root, source);
    expect(painted).not.toBe(source);
    expect(source.side).toBe(THREE.FrontSide);
    expect(source.map).toBeTruthy();
    const standard = painted as THREE.MeshStandardMaterial;
    expect(standard.color.getHexString()).toBe("c8d0d4");
    expect(standard.metalness).toBeCloseTo(0.88, 5);
    expect(standard.roughness).toBeCloseTo(0.14, 5);
    expect(standard.map).toBeNull();
    expect(standard.side).toBe(THREE.DoubleSide);
    expect(standard.vertexColors).toBe(false);
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) expect(mesh.material).toBe(painted);
    });
  });

  it("hides only the procedural faucet, not the basin or the loaded mesh", () => {
    const spout = proceduralSpout();
    const bowl = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    bowl.userData = { sinkBowl: true };
    const loaded = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    loaded.userData = { manufacturerFaucetMesh: true };
    hideProceduralFaucet([spout, bowl, loaded]);
    expect(spout.visible).toBe(false);
    expect(bowl.visible).toBe(true);
    expect(loaded.visible).toBe(true);
  });

  it("keeps the procedural faucet when the mesh never arrives", async () => {
    const spout = proceduralSpout();
    const holder = new THREE.Group();
    const root = new THREE.Group();
    root.add(holder);
    const shown = await showPelicanFaucetOrKeepProcedural(
      holder,
      Promise.reject(new Error("network")),
      [spout],
      { forwardX: 0, forwardZ: 1, spoutAxis: "-x", material: nickel() },
    );
    expect(shown).toBe(false);
    expect(spout.visible).toBe(true);
    expect(holder.parent).toBeNull();
    expect(holder.userData.manufacturerFaucetFailed).toBe(true);
  });

  it("swaps the procedural faucet for the mesh once the file is ready", async () => {
    const spout = proceduralSpout();
    const bowl = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1));
    bowl.userData = { sinkBowl: true };
    const template = authoredFaucet();
    orientPelicanFaucetMesh(template);
    const holder = new THREE.Group();
    const root = new THREE.Group();
    root.add(holder);
    const shown = await showPelicanFaucetOrKeepProcedural(
      holder,
      Promise.resolve(template),
      [spout, bowl],
      { forwardX: 0, forwardZ: 1, spoutAxis: "-x", material: nickel() },
    );
    expect(shown).toBe(true);
    expect(spout.visible).toBe(false);
    expect(bowl.visible).toBe(true);
    expect(holder.userData.manufacturerFaucetLoaded).toBe(true);
    expect(sprayWorld(holder).z).toBeGreaterThan(0.5);
  });

  it("does not mount a mesh for a faucet that is not registered", () => {
    const added: THREE.Object3D[] = [];
    const model = attachPelicanFaucetMesh(
      {
        pelicanFaucetCode: "PL-8248 BN",
        x: 1, y: 3, z: 2, forwardX: 0, forwardZ: 1,
      },
      nickel(),
      (node) => added.push(node),
      [],
      async () => authoredFaucet(),
    );
    expect(model).toBeNull();
    expect(added).toHaveLength(0);
  });

  it("leaves the procedural faucet in place when this process cannot load files", () => {
    const spout = proceduralSpout();
    const added: THREE.Object3D[] = [];
    const model = attachPelicanFaucetMesh(
      {
        pelicanFaucetProfileId: "pelican-pl-8203-fountain-pull-down",
        x: 1, y: 3, z: 2, forwardX: 0, forwardZ: 1,
      },
      nickel(),
      (node) => added.push(node),
      [spout],
    );
    expect(model).toBeNull();
    expect(added).toHaveLength(0);
    expect(spout.visible).toBe(true);
  });

  it("loads a registered mesh once, then reuses it and hides the procedural faucet", async () => {
    let loads = 0;
    const template = authoredFaucet();
    orientPelicanFaucetMesh(template);
    const loader = async () => {
      loads += 1;
      return template;
    };
    const firstSpout = proceduralSpout();
    const first: THREE.Object3D[] = [];
    const model = attachPelicanFaucetMesh(
      {
        pelicanFaucetCode: "PL-8203 BN",
        x: 4, y: 3, z: 5, forwardX: 0, forwardZ: 1,
      },
      nickel(),
      (node) => {
        first.push(node);
        node.position.set(4, 3 + PELICAN_FAUCET_DECK_LIFT_FT, 5);
        new THREE.Group().add(node);
      },
      [firstSpout],
      loader,
    );
    expect(model?.sku).toBe("PL-8203");
    expect(firstSpout.visible).toBe(true);
    await flush();
    expect(loads).toBe(1);
    expect(firstSpout.visible).toBe(false);
    expect(first[0]?.userData.manufacturerFaucetLoaded).toBe(true);
    expect(first[0]?.position.y).toBeCloseTo(3 + PELICAN_FAUCET_DECK_LIFT_FT, 5);

    const secondSpout = proceduralSpout();
    const second: THREE.Object3D[] = [];
    attachPelicanFaucetMesh(
      {
        pelicanFaucetCode: "PL-8203",
        x: 1, y: 3, z: 1, forwardX: 1, forwardZ: 0,
      },
      nickel(),
      (node) => {
        second.push(node);
        new THREE.Group().add(node);
      },
      [secondSpout],
      loader,
    );
    expect(loads).toBe(1);
    expect(secondSpout.visible).toBe(false);
    expect(second[0]?.userData.manufacturerFaucetLoaded).toBe(true);
  });

  it("keeps the procedural faucet when the loaded file has no triangles", async () => {
    const spout = proceduralSpout();
    const added: THREE.Object3D[] = [];
    attachPelicanFaucetMesh(
      {
        pelicanFaucetCode: "PL-8203",
        x: 0, y: 3, z: 0, forwardX: 0, forwardZ: 1,
      },
      nickel(),
      (node) => {
        added.push(node);
        new THREE.Group().add(node);
      },
      [spout],
      async () => new THREE.Group(),
    );
    await flush();
    expect(spout.visible).toBe(true);
    expect(added[0]?.parent).toBeNull();
    expect(added[0]?.userData.manufacturerFaucetFailed).toBe(true);
  });
});

describe("shipped PL-8203 file", () => {
  it("is the 9,000-triangle mesh, base on the origin, spray toward -X", async () => {
    expect(fs.existsSync(MODEL)).toBe(true);
    const buffer = fs.readFileSync(MODEL);
    expect(buffer.byteLength).toBeLessThan(200_000);
    const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve as never, reject);
    });
    let triangles = 0;
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const position = mesh.geometry.getAttribute("position");
      const index = mesh.geometry.getIndex();
      triangles += (index ? index.count : position.count) / 3;
    });
    expect(triangles).toBe(9000);

    const root = new THREE.Group();
    root.add(gltf.scene);
    orientPelicanFaucetMesh(root);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.y * 12).toBeCloseTo(27.19, 1);
    expect(bounds.min.y * 12).toBeCloseTo(0, 1);
    expect(size.x * 12).toBeGreaterThan(11);
    expect(size.z * 12).toBeGreaterThan(9);

    const points: THREE.Vector3[] = [];
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      const position = mesh.geometry?.getAttribute?.("position");
      if (!mesh.isMesh || !position) return;
      for (let index = 0; index < position.count; index += 1) {
        points.push(new THREE.Vector3(position.getX(index), position.getY(index), position.getZ(index)).applyMatrix4(mesh.matrixWorld));
      }
    });
    const spray = points.filter((point) => point.y < 0.55 && Math.hypot(point.x, point.z) > 0.35);
    const sprayCenter = spray.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / spray.length);
    expect(spray.length).toBeGreaterThan(10);
    expect(sprayCenter.x).toBeLessThan(-0.4);
    expect(Math.abs(sprayCenter.z)).toBeLessThan(0.25);

    const placed = placePelicanFaucet(root, 0, 1, "-x");
    placed.updateMatrixWorld(true);
    const turned = new THREE.Box3().setFromObject(placed);
    expect(turned.max.z).toBeGreaterThan(0.6);
    expect(turned.min.y).toBeCloseTo(0, 2);

    const holder = new THREE.Group();
    new THREE.Group().add(holder);
    const spout = proceduralSpout();
    expect(mountPelicanFaucetMesh(holder, root, [spout], {
      forwardX: 0,
      forwardZ: 1,
      spoutAxis: "-x",
      material: nickel(),
    })).toBe(true);
    expect(spout.visible).toBe(false);
    holder.updateMatrixWorld(true);
    const mounted = new THREE.Box3().setFromObject(holder);
    expect((mounted.max.y - mounted.min.y) * 12).toBeCloseTo(27.19, 1);
  });
});

describe("shipped PL-8480 bridge file", () => {
  it("is the author-supplied four-hole bridge, 17 1/2 in tall, based on the origin, arch toward -X", async () => {
    expect(fs.existsSync(PL_8480)).toBe(true);
    const buffer = fs.readFileSync(PL_8480);
    expect(buffer.byteLength).toBeGreaterThan(1_000_000);
    expect(buffer.byteLength).toBeLessThan(2_000_000);
    const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve as never, reject);
    });
    let triangles = 0;
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const position = mesh.geometry.getAttribute("position");
      const index = mesh.geometry.getIndex();
      triangles += (index ? index.count : position.count) / 3;
    });
    expect(triangles).toBe(89_216);

    const root = new THREE.Group();
    root.add(gltf.scene);
    orientPelicanFaucetMesh(root);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.y * 12).toBeCloseTo(17.5, 1);
    expect(bounds.min.y * 12).toBeCloseTo(0, 2);
    // The centre spout foot is the local origin. The outlet reaches forward
    // (-X); the two handles and the side spray spread across Z.
    expect(bounds.min.x * 12).toBeCloseTo(-7.89, 1);
    expect(bounds.max.x * 12).toBeCloseTo(2.89, 1);
    expect(bounds.min.z * 12).toBeLessThan(-15);
    expect(bounds.max.z * 12).toBeGreaterThan(7);
    expect(size.z * 12).toBeCloseTo(23.86, 0);

    const placed = placePelicanFaucet(root, 0, 1, "-x");
    placed.updateMatrixWorld(true);
    const turned = new THREE.Box3().setFromObject(placed);
    // Yaw sends the -X spout onto the room's +Z basin direction.
    expect(turned.max.z * 12).toBeGreaterThan(7.5);
    expect(turned.min.y * 12).toBeCloseTo(0, 2);

    const holder = new THREE.Group();
    new THREE.Group().add(holder);
    const spout = proceduralSpout();
    expect(mountPelicanFaucetMesh(holder, root, [spout], {
      forwardX: 0,
      forwardZ: 1,
      spoutAxis: "-x",
      material: nickel(),
    })).toBe(true);
    expect(spout.visible).toBe(false);
    holder.updateMatrixWorld(true);
    const mounted = new THREE.Box3().setFromObject(holder);
    expect((mounted.max.y - mounted.min.y) * 12).toBeCloseTo(17.5, 1);
  });
});

describe("designer fallback", () => {
  it("keeps the measured PL-8203 tube when the mesh cannot be fetched", () => {
    const root = new THREE.Group();
    const sink = {
      uid: "pelican-pl-8203",
      type: "single",
      x: 24,
      y: 48,
      width: 30,
      depth: 18,
      faucet: true,
      wallSide: "top",
      pelicanFaucetProfileId: "pelican-pl-8203-fountain-pull-down",
      pelicanFaucetProductName: "PL-8203 BN",
      faucetOverallHeight: 27.1875,
      faucetSpoutLength: 9.875,
      faucetSpoutHeight: 4.9375,
      faucetFinish: "brushed-nickel",
      faucetForm: "pull-down",
    } as never;
    addSinkFixture(root, sink);
    let spout: THREE.Object3D | null = null;
    let loaded = false;
    root.traverse((node) => {
      if (node.userData.sinkFaucetSpout === true) spout = node;
      if (node.userData.manufacturerFaucetLoaded === true) loaded = true;
    });
    expect(spout).not.toBeNull();
    expect((spout as THREE.Object3D | null)?.visible).toBe(true);
    expect(loaded).toBe(false);
  });

  it("still draws a procedural faucet for a model that has no mesh", () => {
    const root = new THREE.Group();
    addSinkFixture(root, {
      uid: "pelican-pl-8248",
      type: "single",
      x: 24,
      y: 48,
      width: 30,
      depth: 18,
      faucet: true,
      wallSide: "top",
      pelicanFaucetProfileId: "pelican-pl-8248-fountain-pull-out-brushed-nickel",
      pelicanFaucetProductName: "PL-8248 BN",
      faucetOverallHeight: 12.375,
      faucetSpoutLength: 10.0625,
      faucetSpoutHeight: 10.875,
      faucetFinish: "brushed-nickel",
      faucetForm: "pull-out",
    } as never);
    let spout: THREE.Object3D | null = null;
    let holder = false;
    root.traverse((node) => {
      if (node.name === "pelican-faucet-mesh") holder = true;
      if (node.userData.sinkFaucetSpout === true && node.userData.faucetForm === "pull-out") spout = node;
    });
    expect(spout).not.toBeNull();
    expect((spout as THREE.Object3D | null)?.visible).toBe(true);
    expect(holder).toBe(false);
  });
});

const PL_8480 = path.resolve("client/public/models/pelican/pl-8480.glb");
const PL_8330 = path.resolve("client/public/models/pelican/pl-8330.glb");
const PL_8207 = path.resolve("client/public/models/pelican/pl-8207.glb");
const PL_8237 = path.resolve("client/public/models/pelican/pl-8237.glb");
const PL_8237_HEIGHT_IN = 12.8125;
const FINISH_MATERIALS: Record<string, { finish: string; color: string; metalness: number; roughness: number }> = {
  BG: { finish: "brushed-gold", color: "#b28a42", metalness: 0.88, roughness: 0.24 },
  BN: { finish: "brushed-nickel", color: "#c8d0d4", metalness: 0.88, roughness: 0.14 },
  CHR: { finish: "chrome", color: "#d8dde0", metalness: 0.88, roughness: 0.14 },
  MB: { finish: "matte-black", color: "#24272a", metalness: 0.7, roughness: 0.32 },
};

async function loadShippedPl8237(): Promise<THREE.Object3D> {
  const buffer = fs.readFileSync(PL_8237);
  const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    new GLTFLoader().parse(data, "", resolve as never, reject);
  });
  const root = new THREE.Group();
  root.add(gltf.scene);
  orientPelicanFaucetMesh(root);
  return root;
}

describe("shipped PL-8237 file", () => {
  it("is the 15,000-triangle mesh, 12 13/16 in tall, base on the origin, spray toward +Z", async () => {
    expect(fs.existsSync(PL_8237)).toBe(true);
    const buffer = fs.readFileSync(PL_8237);
    expect(buffer.byteLength).toBeGreaterThan(100_000);
    expect(buffer.byteLength).toBeLessThan(400_000);
    const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve as never, reject);
    });
    let triangles = 0;
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const position = mesh.geometry.getAttribute("position");
      const index = mesh.geometry.getIndex();
      triangles += (index ? index.count : position.count) / 3;
    });
    expect(triangles).toBe(15_000);

    const root = new THREE.Group();
    root.add(gltf.scene);
    orientPelicanFaucetMesh(root);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.y * 12).toBeCloseTo(PL_8237_HEIGHT_IN, 3);
    expect(bounds.min.y * 12).toBeCloseTo(0, 3);
    // Spout reach is approximate (photo-generated). Official spout length is 7 1/16 in.
    expect(bounds.max.z * 12).toBeGreaterThan(6.5);
    expect(bounds.max.z * 12).toBeLessThan(8);
    expect(size.x * 12).toBeGreaterThan(3);

    const placed = placePelicanFaucet(root, 0, 1, "+z");
    placed.updateMatrixWorld(true);
    const turned = new THREE.Box3().setFromObject(placed);
    expect(turned.max.z * 12).toBeGreaterThan(6.5);
    expect(turned.min.y * 12).toBeCloseTo(0, 3);
  });

  it("paints every finish with the designer faucet material", async () => {
    const template = await loadShippedPl8237();
    for (const [suffix, slot] of Object.entries(FINISH_MATERIALS)) {
      const holder = new THREE.Group();
      new THREE.Group().add(holder);
      const material = new THREE.MeshStandardMaterial({
        color: slot.color,
        metalness: slot.metalness,
        roughness: slot.roughness,
      });
      expect(mountPelicanFaucetMesh(holder, template, [], {
        forwardX: 0,
        forwardZ: 1,
        spoutAxis: "+z",
        material,
      }), suffix).toBe(true);
      let painted: THREE.MeshStandardMaterial | null = null;
      holder.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (mesh.isMesh && mesh.material) painted = mesh.material as THREE.MeshStandardMaterial;
      });
      expect(painted, suffix).not.toBeNull();
      expect(painted!.color.getHexString(), suffix).toBe(slot.color.replace("#", ""));
      expect(painted!.metalness, suffix).toBe(slot.metalness);
      expect(painted!.roughness, suffix).toBe(slot.roughness);
      holder.clear();
    }
  });

  it("keeps the official height and deck lift after a design save and reload", async () => {
    // The design stores the faucet profile, not the mesh. A JSON round-trip is
    // the same path a saved design takes through persistedEntities.sinks.
    const sink = {
      uid: "sink-pl-8237",
      type: "single",
      x: 24,
      y: 3,
      width: 30,
      depth: 18,
      faucet: true,
      wallSide: "top" as const,
      pelicanFaucetProfileId: "pelican-pl-8237-fountain-standard-arc-brushed-nickel",
      pelicanFaucetProductName: "PL-8237 Fountain Series Kitchen Faucet — Brushed Nickel",
      faucetOverallHeight: 12.8125,
      faucetSpoutLength: 7.0625,
      faucetSpoutHeight: 8.375,
      faucetFinish: "brushed-nickel" as const,
      faucetForm: "standard-arc" as const,
    };
    const reloaded = JSON.parse(JSON.stringify({ sinks: [sink] })).sinks[0] as typeof sink;
    expect(reloaded.faucetOverallHeight).toBe(PL_8237_HEIGHT_IN);
    expect(reloaded.faucetFinish).toBe("brushed-nickel");
    expect(reloaded.pelicanFaucetProfileId).toBe(sink.pelicanFaucetProfileId);

    const { designerPelicanFaucetModel } = await import("./pelicanFaucetModels");
    const { sinkFaucetTransform } = await import("@/components/design/InteractiveRoom3D");
    const model = designerPelicanFaucetModel({
      pelicanFaucetProfileId: reloaded.pelicanFaucetProfileId,
      pelicanFaucetProductName: reloaded.pelicanFaucetProductName,
    });
    expect(model).toMatchObject({ sku: "PL-8237", unit: "m", spoutAxis: "+z" });

    const template = await loadShippedPl8237();
    const faucet = sinkFaucetTransform(reloaded);
    const scene = new THREE.Group();
    const holder = new THREE.Group();
    holder.position.set(faucet.x, faucet.countertopTop + PELICAN_FAUCET_DECK_LIFT_FT, faucet.z);
    scene.add(holder);
    expect(mountPelicanFaucetMesh(holder, template, [], {
      forwardX: 0,
      forwardZ: 1,
      spoutAxis: model!.spoutAxis,
      material: nickel(),
    })).toBe(true);
    holder.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(holder);
    expect((bounds.max.y - bounds.min.y) * 12).toBeCloseTo(PL_8237_HEIGHT_IN, 3);
    expect((bounds.min.y - faucet.countertopTop) * 12).toBeCloseTo(PELICAN_FAUCET_DECK_LIFT_FT * 12, 3);
    expect(bounds.min.y).toBeGreaterThan(faucet.countertopTop);
  });
});

describe("shipped PL-8330 centerset file", () => {
  it("is a compact 20k-triangle mesh, 8 1/8 in tall, base on the origin, spout toward +Z", async () => {
    const buffer = fs.readFileSync(PL_8330);
    expect(buffer.byteLength).toBeLessThan(400_000);
    const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve as never, reject);
    });
    let triangles = 0;
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const position = mesh.geometry.getAttribute("position");
      const index = mesh.geometry.getIndex();
      triangles += (index ? index.count : position.count) / 3;
    });
    expect(triangles).toBe(20_000);

    const root = new THREE.Group();
    root.add(gltf.scene);
    orientPelicanFaucetMesh(root);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.y * 12).toBeCloseTo(8.125, 1);
    expect(bounds.min.y * 12).toBeCloseTo(0, 2);
    expect(size.x * 12).toBeCloseTo(7.81, 1);
    // The deck plate is centred on the origin; the arched outlet runs toward +Z.
    expect(bounds.min.z * 12).toBeCloseTo(-1.42, 1);
    expect(bounds.max.z * 12).toBeCloseTo(5.76, 1);
    expect(size.z * 12).toBeCloseTo(7.18, 1);

    const placed = placePelicanFaucet(root, 0, 1, "+z");
    placed.updateMatrixWorld(true);
    const turned = new THREE.Box3().setFromObject(placed);
    expect(turned.max.z * 12).toBeGreaterThan(5.5);
    expect(turned.min.y * 12).toBeCloseTo(0, 2);

    const holder = new THREE.Group();
    new THREE.Group().add(holder);
    const spout = proceduralSpout();
    expect(mountPelicanFaucetMesh(holder, root, [spout], {
      forwardX: 0,
      forwardZ: 1,
      spoutAxis: "+z",
      material: nickel(),
    })).toBe(true);
    expect(spout.visible).toBe(false);
    holder.updateMatrixWorld(true);
    const mounted = new THREE.Box3().setFromObject(holder);
    expect((mounted.max.y - mounted.min.y) * 12).toBeCloseTo(8.125, 1);
  });
});

describe("shipped PL-8207 pull-down file", () => {
  it("is the supplied 20k-triangle mesh, 26 1/8 in tall, base on the origin, spray toward +Z", async () => {
    expect(fs.existsSync(PL_8207)).toBe(true);
    const buffer = fs.readFileSync(PL_8207);
    expect(buffer.byteLength).toBeGreaterThan(250_000);
    expect(buffer.byteLength).toBeLessThan(450_000);
    const data = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      new GLTFLoader().parse(data, "", resolve as never, reject);
    });
    let triangles = 0;
    gltf.scene.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const position = mesh.geometry.getAttribute("position");
      const index = mesh.geometry.getIndex();
      triangles += (index ? index.count : position.count) / 3;
    });
    expect(triangles).toBe(19_998);

    const root = new THREE.Group();
    root.add(gltf.scene);
    orientPelicanFaucetMesh(root);
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    expect(size.y * 12).toBeCloseTo(26.125, 2);
    expect(bounds.min.y * 12).toBeCloseTo(0, 2);
    expect(size.x * 12).toBeCloseTo(4.75, 1);
    // The photo-generated source is deeper than the published 7 11/16 in reach;
    // keep its proportions but confirm the arch and spray head run toward +Z.
    expect(bounds.max.z * 12).toBeGreaterThan(9);
    expect(size.z * 12).toBeGreaterThan(10);

    const placed = placePelicanFaucet(root, 0, 1, "+z");
    placed.updateMatrixWorld(true);
    const turned = new THREE.Box3().setFromObject(placed);
    expect(turned.max.z * 12).toBeGreaterThan(9);
    expect(turned.min.y * 12).toBeCloseTo(0, 2);

    const holder = new THREE.Group();
    new THREE.Group().add(holder);
    const spout = proceduralSpout();
    expect(mountPelicanFaucetMesh(holder, root, [spout], {
      forwardX: 0,
      forwardZ: 1,
      spoutAxis: "+z",
      material: nickel(),
    })).toBe(true);
    expect(spout.visible).toBe(false);
    holder.updateMatrixWorld(true);
    const mounted = new THREE.Box3().setFromObject(holder);
    expect((mounted.max.y - mounted.min.y) * 12).toBeCloseTo(26.125, 2);
  });
});
