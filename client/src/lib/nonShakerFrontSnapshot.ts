/**
 * Rebuild the non-shaker front snapshot captured on origin/main @ 3b6647a
 * (slab, raised, glass, slim-shaker) so the 1.6 in drawer-rail change can
 * prove those fronts stay byte-identical.
 */
import * as THREE from "three";
import { raisedPanelDoorBox, slabDoorBox, slimShakerDoorBox } from "@shared/doorBoxBlueprint";
import { addCabinet } from "@/components/design/InteractiveRoom3D";
import { auditDoorConstruction } from "@/lib/doorAuditDoorRender";
import type { DoorAuditDoorProfile } from "@/lib/doorRenderingAudit";

export const NON_SHAKER_SNAPSHOT_MAIN_SHA = "3b6647a2093fbdc52b18ca7451f529b4cebed205";

export const NON_SHAKER_SNAPSHOT_SIZES = [
  { widthIn: 18, heightIn: 30 },
  { widthIn: 15, heightIn: 30 },
  { widthIn: 9, heightIn: 30 },
  { widthIn: 15, heightIn: 6 },
  { widthIn: 12, heightIn: 5.25 },
  { widthIn: 24, heightIn: 5.7 },
] as const;

const base = {
  doorPanelType: null,
  bevelWidth: null,
  bevelDepth: null,
  insideEdgeProfile: "square",
  grainDirection: "vertical",
  finishSheen: "satin",
} as const satisfies Partial<DoorAuditDoorProfile>;

export const NON_SHAKER_SNAPSHOT_PROFILES = {
  slab: { ...base, doorStyle: "Slab", panelConstruction: "slab", railWidth: "3", stileWidth: "3", drawerFrontType: "slab" },
  raised: { ...base, doorStyle: "Raised", panelConstruction: "raised", railWidth: "2.5", stileWidth: "2.5", bevelWidth: "0.5", bevelDepth: "0.18", drawerFrontType: "five-piece-raised" },
  glass: { ...base, doorStyle: "Shaker", panelConstruction: "glass", railWidth: "3", stileWidth: "3", drawerFrontType: "five-piece-flat" },
  slimShaker: { ...base, doorStyle: "Slim Shaker", panelConstruction: "flat", railWidth: "1", stileWidth: "1", drawerFrontType: "five-piece-flat" },
} as const satisfies Record<string, DoorAuditDoorProfile>;

export type NonShakerMeshPiece = {
  faceRole: string | null;
  keys: string[];
  width: number;
  height: number;
  depth: number;
  x: number;
  y: number;
  z: number;
  physicalRail: boolean;
  grainPiece: string | null;
  cabinetFront: boolean;
  cabinetDrawerFront: boolean;
  glassCenter: boolean;
  raisedCenterPanel: boolean;
};

export function summarizeCabinetMeshes(root: THREE.Object3D): NonShakerMeshPiece[] {
  const pieces: NonShakerMeshPiece[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !(node.geometry instanceof THREE.BoxGeometry)) return;
    const { width, height, depth } = node.geometry.parameters;
    const ud = node.userData ?? {};
    const keys = Object.keys(ud).filter((k) => ud[k]).sort();
    const parent = node.parent as THREE.Object3D | null;
    pieces.push({
      faceRole: parent?.userData?.faceRole ?? null,
      keys,
      width,
      height,
      depth,
      x: node.position.x,
      y: node.position.y,
      z: node.position.z,
      physicalRail: Boolean(ud.physicalRail),
      grainPiece: ud.grainPiece ?? null,
      cabinetFront: Boolean(ud.cabinetFront),
      cabinetDrawerFront: Boolean(ud.cabinetDrawerFront),
      glassCenter: Boolean(ud.glassCenter),
      raisedCenterPanel: Boolean(ud.raisedCenterPanel),
    });
  });
  pieces.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return pieces;
}

function renderStyle(profile: Record<string, unknown>) {
  const root = new THREE.Group();
  addCabinet(
    root,
    {
      distributorSkuId: 1,
      cabinetId: 1,
      masterCode: "B24",
      description: '24" Base Cabinet',
      placementType: "base",
      width: 24,
      height: 34.5,
      depth: 24,
      numberOfDoors: 1,
      numberOfDrawers: 1,
      drawerLayout: null,
    },
    null,
    {},
    144,
    120,
    "#f4f1ea",
    "#ffffff",
    profile as never,
  );
  return summarizeCabinetMeshes(root);
}

export function buildNonShakerFrontSnapshot() {
  const profiles = NON_SHAKER_SNAPSHOT_PROFILES;
  const sizes = NON_SHAKER_SNAPSHOT_SIZES;
  return {
    capturedFrom: NON_SHAKER_SNAPSHOT_MAIN_SHA,
    boxes: sizes.map((size) => ({
      size,
      slab: slabDoorBox(size.widthIn, size.heightIn),
      raised: raisedPanelDoorBox(size.widthIn, size.heightIn),
      slimShaker: slimShakerDoorBox(size.widthIn, size.heightIn),
    })),
    audit: sizes.map((size) => ({
      size,
      slab: auditDoorConstruction(profiles.slab, size),
      raised: auditDoorConstruction(profiles.raised, size),
      glass: auditDoorConstruction(profiles.glass, size),
      slimShaker: auditDoorConstruction(profiles.slimShaker, size),
    })),
    designer: {
      slab: renderStyle(profiles.slab),
      raised: renderStyle(profiles.raised),
      glass: renderStyle(profiles.glass),
      slimShaker: renderStyle(profiles.slimShaker),
    },
  };
}

export function withoutDrawerFacePieces<T extends { faceRole: string | null }>(pieces: T[]): T[] {
  return pieces.filter((piece) => piece.faceRole !== "drawer");
}
