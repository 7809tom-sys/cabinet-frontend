/**
 * Test-only helpers for the audit-builder gate tests: live door records, the
 * Designer build path, and a full-cabinet serializer for byte-identity checks.
 */
import * as THREE from "three";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addCabinet, withCatalogDoorStyleIdentity } from "./InteractiveRoom3D";
import { designerCatalogDoorProfile } from "@/lib/doorStyleAppearance";
import { designerFacePlan } from "@/lib/designerFacePlan";

export const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), "__fixtures__");

type Row = Record<string, unknown>;
/** doorStyles.list rows, live Dec 2 2026 4:12 AM CT (Haven Dune, Palermo PGW, Versa, Driftwood, Cyber Grey). */
export const LIVE = JSON.parse(readFileSync(join(FIXTURES, "live-door-styles.dec2.json"), "utf8")) as Record<string, Row>;
export const VERSA = LIVE["600004"]!;
export const DRIFTWOOD = LIVE["600008"]!;
export const CYBER_GREY = LIVE["600011"]!;
export const HAVEN_DUNE = LIVE["330028"]!;
export const PALERMO = LIVE["540004"]!;

export const SKUS = {
  W1830: { placementUid: "W1830", masterCode: "W1830", description: '18" Wall Cabinet', placementType: "wall", width: 18, depth: 12, height: 30, numberOfDoors: 1, numberOfDrawers: 0, category: "Wall" },
  W3030G: { placementUid: "W3030G", masterCode: "W3030", description: '30" Wall Cabinet', placementType: "wall", width: 30, depth: 12, height: 30, numberOfDoors: 2, numberOfDrawers: 0, category: "Wall", glassDoor: true },
  B24: { placementUid: "B24", distributorSkuId: 1, cabinetId: 1, masterCode: "B24", description: '24" 2 Door 1 Drawer Base Cabinet', placementType: "base", width: 24, height: 34.5, depth: 24, numberOfDoors: 2, numberOfDrawers: 1, category: "Base" },
  B24E: { placementUid: "B24E", distributorSkuId: 3, cabinetId: 3, masterCode: "B24", description: '24" 2 Door 1 Drawer Base Cabinet', placementType: "base", width: 24, height: 34.5, depth: 24, numberOfDoors: 2, numberOfDrawers: 1, category: "Base", decorativeEnd: "both" },
  DB18: { placementUid: "DB18", distributorSkuId: 2, cabinetId: 2, masterCode: "3DB18", description: '18" 3 Drawer Base Cabinet', placementType: "base", width: 18, height: 34.5, depth: 24, numberOfDoors: 0, numberOfDrawers: 3, category: "Base" },
} as const;
export type SkuKey = keyof typeof SKUS;

export function profileFor(style: Row) {
  return withCatalogDoorStyleIdentity(style as never, designerCatalogDoorProfile(style as never) as never);
}

/** The Designer's own path for one cabinet: face plan -> profile -> addCabinet. */
export function build(style: Row, sku: SkuKey) {
  const placement = SKUS[sku].placementType;
  const plan = designerFacePlan(style as never, placement);
  const crop = plan?.dlcCrop ?? null;
  const profile = profileFor(style);
  const root = new THREE.Group();
  addCabinet(root, { ...SKUS[sku] } as never, "back", { back: 0 }, 144, 120, crop?.solidColor ?? "#e8e2d4", "#eeeeee", profile as never, { x: 0, z: 0, rotation: 0 }, plan?.doorUrl ?? null, undefined, {
    selectedToeKick: true,
    faceSourceKind: plan?.sourceKind as never,
    faceCrop: crop,
    drawerSampleUrl: plan?.drawerUrl ?? null,
  });
  root.updateMatrixWorld(true);
  return root;
}

function round(value: number) {
  const r = Math.round(value * 1e6) / 1e6;
  return Object.is(r, -0) ? 0 : r;
}

export function clean(value: unknown, depth = 0): unknown {
  if (value == null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? round(value) : String(value);
  if (typeof value === "function") return undefined;
  if (depth > 4) return "[deep]";
  const object = value as Record<string, unknown> & { isTexture?: boolean; isColor?: boolean; isMaterial?: boolean; isObject3D?: boolean; getHexString?: () => string };
  if (object.isTexture) return "[texture]";
  if (object.isColor && object.getHexString) return `#${object.getHexString()}`;
  if (object.isMaterial || object.isObject3D) return "[ref]";
  if ((object as { isBufferGeometry?: boolean }).isBufferGeometry) {
    const g = object as unknown as THREE.BufferGeometry & { parameters?: unknown };
    return { geometry: g.type, parameters: clean(g.parameters ?? null, depth + 1) };
  }
  if (Array.isArray(value)) return value.map((item) => clean(item, depth + 1));
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(object).sort()) {
    if (key === "uuid") continue;
    const item = clean(object[key], depth + 1);
    if (item !== undefined) out[key] = item;
  }
  return out;
}

function material(m: THREE.Material) {
  const any = m as THREE.MeshPhysicalMaterial;
  return clean({
    type: m.type,
    color: any.color ? `#${any.color.getHexString()}` : null,
    opacity: m.opacity,
    transparent: m.transparent,
    depthWrite: m.depthWrite,
    toneMapped: m.toneMapped,
    visible: m.visible,
    roughness: any.roughness,
    metalness: any.metalness,
    userData: m.userData,
    map: any.map ? { repeat: [any.map.repeat.x, any.map.repeat.y], offset: [any.map.offset.x, any.map.offset.y], rotation: any.map.rotation } : null,
  });
}

function geometry(g: THREE.BufferGeometry) {
  const params = (g as THREE.BufferGeometry & { parameters?: Record<string, unknown> }).parameters;
  if (params) return { type: g.type, parameters: clean(params) };
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox!;
  return { type: g.type, vertices: g.getAttribute("position")?.count ?? 0, box: clean([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]) };
}

export function serialize(root: THREE.Object3D) {
  const out: unknown[] = [];
  const walk = (node: THREE.Object3D, path: string) => {
    const mesh = node as THREE.Mesh;
    out.push({
      path,
      type: node.type,
      visible: node.visible,
      position: clean(node.position.toArray()),
      rotation: clean([node.rotation.x, node.rotation.y, node.rotation.z]),
      scale: clean(node.scale.toArray()),
      renderOrder: node.renderOrder,
      userData: clean(node.userData),
      ...(mesh.isMesh || (node as THREE.LineSegments).isLineSegments ? {
        geometry: geometry(mesh.geometry),
        material: Array.isArray(mesh.material) ? mesh.material.map(material) : material(mesh.material as THREE.Material),
      } : {}),
    });
    node.children.forEach((child, index) => walk(child, `${path}/${index}`));
  };
  walk(root, "0");
  return out;
}

/** Non-DL test records (same shapes the earlier byte-identity fixture used). */
const ASH = { distributorId: 210001, distributorName: "Ashford" };
export const PLAIN = { ...ASH, id: 990001, styleCode: "PLAIN", ourName: "Plain Shaker", color: "#c4a574", finish: "Stain", doorStyle: "Shaker", panelConstruction: "flat" };
export const PAINTED = { ...PLAIN, id: 330002, styleCode: "CC", ourName: "Classic Cream", color: "f9f7eb", finish: "Painted", renderHex: "#eae5d6" };
export const WOOD_PHOTO = { ...ASH, id: 330011, styleCode: "RH", ourName: "Rustic Hickory", color: "#7a5a3a", finish: "Stain", woodSpecies: "Hickory", doorStyle: "Shaker", panelConstruction: "flat", doorSampleImageUrl: "https://example.test/hickory-door.png" };
export const SLAB = { ...ASH, id: 330040, styleCode: "SLB", ourName: "Gloss Slab", color: "#f2f2f2", finish: "Painted", doorStyle: "Slab", panelConstruction: "slab" };
export const RAISED = { ...ASH, id: 330050, styleCode: "RP", ourName: "Raised Cherry", color: "#7b3f2a", finish: "Stain", doorStyle: "Raised Panel", panelConstruction: "raised" };
export const SLIM = { ...ASH, id: 330060, styleCode: "SS", ourName: "Slim Shaker White", color: "#f4f4f0", finish: "Painted", doorStyle: "Slim Shaker", panelConstruction: "flat", railWidth: 1, stileWidth: 1 };
export const GLASS = { ...ASH, id: 330070, styleCode: "GL", ourName: "Glass Front", color: "#ffffff", finish: "Painted", doorStyle: "Glass", panelConstruction: "glass" };

const SHAKER_TEXT = "1) Style: shaker\n2) Frame: present; cope-and-stick\n3) Rail width and stile width: 4 inches\n4) Panel: raised";

/**
 * Doors that must NOT use the audit builder. On origin/main the gate fields are
 * ignored, so main's output for these is the baseline.
 */
export const NON_QUALIFYING: Array<[string, Row]> = [
  ["versa-approved-unscored", VERSA],
  ["versa-score10-not-approved", { ...VERSA, approvedVersionId: null, approvedOverallScore: 10 }],
  ["versa-approved-score9", { ...VERSA, approvedOverallScore: 9 }],
  ["driftwood-approved-unscored", DRIFTWOOD],
  ["driftwood-approved-score3", { ...DRIFTWOOD, approvedOverallScore: 3 }],
  ["cyber-grey-unscored", CYBER_GREY],
  ["haven-dune-unscored", HAVEN_DUNE],
  ["palermo-approved-at-3", { ...PALERMO, approvedOverallScore: 3 }],
  ["plain-shaker-desc-score10-unapproved", { ...PLAIN, profileDescription: SHAKER_TEXT, approvedOverallScore: 10 }],
  ["painted-shaker", PAINTED],
  ["wood-photo-shaker", WOOD_PHOTO],
  ["slab-score10-unapproved", { ...SLAB, approvedOverallScore: 10, approvedVersionId: null }],
  ["raised-approved-score8", { ...RAISED, approvedVersionId: 5, approvedOverallScore: 8 }],
  ["slim-shaker", SLIM],
  ["glass-approved-unscored", { ...GLASS, approvedVersionId: 6 }],
];

export function snapshotNonQualifying() {
  const result: Record<string, unknown> = {};
  for (const [name, style] of NON_QUALIFYING) {
    for (const sku of Object.keys(SKUS) as SkuKey[]) result[`${name}|${sku}`] = serialize(build(style, sku));
  }
  return result;
}
