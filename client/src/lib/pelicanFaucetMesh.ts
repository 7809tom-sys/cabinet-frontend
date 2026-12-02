/**
 * Places a Pelican faucet mesh on the deck mount.
 *
 * The file is already real size in meters, Y-up, with its origin at the center
 * of the base. This scales meters into the room (one unit is one foot) and yaws
 * the spray head over the basin. The procedural faucet stays visible until the
 * mesh is ready, and stays for good if the file never arrives.
 */

import * as THREE from "three";
import {
  designerPelicanFaucetModel,
  type PelicanFaucetModel,
  type PelicanFaucetModelQuery,
  type PelicanFaucetSpoutAxis,
} from "./pelicanFaucetModels";

/** 1 meter in scene feet. The room uses one unit per foot. */
export const PELICAN_FAUCET_METERS_TO_FEET = 1 / 0.3048;

/**
 * Lift of the mount above the countertop, in feet. The base is authored on
 * y = 0, so this only keeps that face from z-fighting the stone. About 0.3 mm.
 */
export const PELICAN_FAUCET_DECK_LIFT_FT = 0.001;

const PROCEDURAL_FAUCET_FLAGS = [
  "sinkFaucet",
  "sinkFaucetBase",
  "sinkFaucetSpout",
  "sinkFaucetSprayHead",
  "sinkFaucetHandleBase",
  "sinkFaucetHandle",
  "sinkFaucetSwingJoint",
  "sinkDeckPlate",
] as const;

const prepared = new Map<string, THREE.Object3D>();
const pending = new Map<string, Promise<THREE.Object3D>>();

export type PelicanFaucetMeshLoader = (url: string) => Promise<THREE.Object3D>;

export type PelicanFaucetMount = PelicanFaucetModelQuery & {
  /** World position of the deck mount, in feet. */
  x: number;
  y: number;
  z: number;
  /** World XZ direction the spray head should point, over the basin. */
  forwardX: number;
  forwardZ: number;
  /**
   * Yaw the parent fixture group already applies. Subtracted so the mesh's
   * world yaw still matches `forward`.
   */
  parentYaw?: number;
};

export function clearPelicanFaucetMeshCache(): void {
  prepared.clear();
  pending.clear();
}

function hasDisplayMesh(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) found = true;
  });
  return found;
}

/** Scales an authored meter mesh into feet and gives it normals when the file has none. */
export function orientPelicanFaucetMesh(root: THREE.Object3D): void {
  root.scale.setScalar(PELICAN_FAUCET_METERS_TO_FEET);
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.getAttribute("normal")) mesh.geometry.computeVertexNormals();
  });
  root.updateMatrixWorld(true);
}

/**
 * Yaw that sends the file's spray axis onto a world-space forward vector.
 * Three.js yaw sends local -X to (-cos θ, sin θ) and local +Z to (sin θ, cos θ).
 */
export function pelicanFaucetYaw(forwardX: number, forwardZ: number, spoutAxis: PelicanFaucetSpoutAxis): number {
  const length = Math.hypot(forwardX, forwardZ) || 1;
  const fx = forwardX / length;
  const fz = forwardZ / length;
  switch (spoutAxis) {
    case "+z":
      return Math.atan2(fx, fz);
    case "-z":
      return Math.atan2(-fx, -fz);
    case "+x":
      return Math.atan2(-fz, fx);
    case "-x":
      return Math.atan2(fz, -fx);
    default:
      return 0;
  }
}

/**
 * One flat metal material. Color, metalness, and roughness come from the
 * procedural faucet so a registered mesh matches the faucets around it.
 * Texture maps are cleared: the mesh is an untextured display surface.
 */
export function paintPelicanFaucet(root: THREE.Object3D, source: THREE.Material): THREE.Material {
  const material = source.clone();
  if ("side" in material) material.side = THREE.DoubleSide;
  const standard = material as THREE.MeshStandardMaterial;
  if (standard.isMeshStandardMaterial) {
    standard.map = null;
    standard.normalMap = null;
    standard.roughnessMap = null;
    standard.metalnessMap = null;
    standard.aoMap = null;
    standard.emissiveMap = null;
    standard.lightMap = null;
    standard.vertexColors = false;
  }
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
  });
  return material;
}

/** Hides the measured tube, base, handle, and deck plate. The basin is left alone. */
export function hideProceduralFaucet(nodes: readonly THREE.Object3D[]): void {
  for (const node of nodes) {
    node.traverse((child) => {
      const data = child.userData as Record<string, unknown>;
      if (data.manufacturerFaucetMesh === true) return;
      if (PROCEDURAL_FAUCET_FLAGS.some((flag) => data[flag] === true)) child.visible = false;
    });
  }
}

export function placePelicanFaucet(
  template: THREE.Object3D,
  forwardX: number,
  forwardZ: number,
  spoutAxis: PelicanFaucetSpoutAxis,
  parentYaw = 0,
): THREE.Object3D {
  const pivot = new THREE.Group();
  pivot.name = "pelican-faucet-mesh-pivot";
  pivot.userData = { manufacturerFaucetMesh: true };
  pivot.add(template.clone(true));
  pivot.rotation.y = pelicanFaucetYaw(forwardX, forwardZ, spoutAxis) - parentYaw;
  return pivot;
}

/**
 * Shows a prepared mesh and hides the procedural faucet. Returns false when
 * the holder was already removed (the sink went away while the file loaded).
 */
export function mountPelicanFaucetMesh(
  holder: THREE.Object3D,
  template: THREE.Object3D,
  ownedNodes: readonly THREE.Object3D[],
  placement: { forwardX: number; forwardZ: number; spoutAxis: PelicanFaucetSpoutAxis; parentYaw?: number; material: THREE.Material },
): boolean {
  if (!holder.parent) return false;
  if (!hasDisplayMesh(template)) {
    holder.userData.manufacturerFaucetFailed = true;
    holder.removeFromParent();
    return false;
  }
  const pivot = placePelicanFaucet(template, placement.forwardX, placement.forwardZ, placement.spoutAxis, placement.parentYaw ?? 0);
  paintPelicanFaucet(pivot, placement.material);
  holder.add(pivot);
  holder.userData.manufacturerFaucetLoaded = true;
  hideProceduralFaucet(ownedNodes);
  return true;
}

/**
 * Resolves `ready`, then mounts it. A rejection leaves the procedural faucet
 * visible and drops the empty holder.
 */
export async function showPelicanFaucetOrKeepProcedural(
  holder: THREE.Object3D,
  ready: Promise<THREE.Object3D>,
  ownedNodes: readonly THREE.Object3D[],
  placement: { forwardX: number; forwardZ: number; spoutAxis: PelicanFaucetSpoutAxis; parentYaw?: number; material: THREE.Material },
): Promise<boolean> {
  try {
    const template = await ready;
    return mountPelicanFaucetMesh(holder, template, ownedNodes, placement);
  } catch {
    if (!holder.parent) return false;
    holder.userData.manufacturerFaucetFailed = true;
    holder.removeFromParent();
    return false;
  }
}

async function loadGlb(url: string): Promise<THREE.Object3D> {
  const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = new THREE.Group();
  root.add(gltf.scene);
  orientPelicanFaucetMesh(root);
  if (!hasDisplayMesh(root)) throw new Error("Faucet mesh was empty.");
  return root;
}

function loadPrepared(url: string, loader?: PelicanFaucetMeshLoader): Promise<THREE.Object3D> {
  const ready = prepared.get(url);
  if (ready) return Promise.resolve(ready);
  const inflight = pending.get(url);
  if (inflight) return inflight;
  const task = (loader ? loader(url) : loadGlb(url)).then((root) => {
    prepared.set(url, root);
    pending.delete(url);
    return root;
  }).catch((error: unknown) => {
    pending.delete(url);
    throw error;
  });
  pending.set(url, task);
  return task;
}

function browserCanLoadFaucetMesh(): boolean {
  if (typeof window === "undefined") return false;
  const agent = window.navigator?.userAgent ?? "";
  // jsdom has no file server for /models, and a relative fetch keeps the test
  // runner alive. The procedural faucet is the same picture a failed load shows.
  if (/jsdom|Node\.js/i.test(agent)) return false;
  return true;
}

/**
 * Adds a holder at the deck mount and loads the registered mesh into it.
 * Returns null when this faucet has no mesh, or when this process cannot load
 * one: the caller has already drawn the procedural faucet, and it stays.
 * Pass `loader` from tests to supply a prepared template without fetching.
 */
export function attachPelicanFaucetMesh(
  faucet: PelicanFaucetMount,
  material: THREE.Material,
  addNode: (node: THREE.Object3D) => void,
  ownedNodes: readonly THREE.Object3D[],
  loader?: PelicanFaucetMeshLoader,
): PelicanFaucetModel | null {
  const model = designerPelicanFaucetModel(faucet);
  if (!model) return null;
  if (!loader && !browserCanLoadFaucetMesh()) return null;
  const holder = new THREE.Group();
  holder.name = "pelican-faucet-mesh";
  holder.position.set(faucet.x, faucet.y + PELICAN_FAUCET_DECK_LIFT_FT, faucet.z);
  holder.userData = {
    manufacturerFaucetMesh: true,
    pelicanFaucetSku: model.sku,
    pelicanFaucetGlb: model.glbUrl,
    manufacturerFaucetLoaded: false,
  };
  addNode(holder);
  const placement = {
    forwardX: faucet.forwardX,
    forwardZ: faucet.forwardZ,
    spoutAxis: model.spoutAxis,
    parentYaw: faucet.parentYaw ?? 0,
    material,
  };
  const cached = prepared.get(model.glbUrl);
  if (cached) mountPelicanFaucetMesh(holder, cached, ownedNodes, placement);
  else void showPelicanFaucetOrKeepProcedural(holder, loadPrepared(model.glbUrl, loader), ownedNodes, placement);
  return model;
}
