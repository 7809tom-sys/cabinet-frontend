/**
 * DL Cabinetry "Shaker · Driftwood" (door style 600008 / DL-DW) only.
 *
 * Every other line, finish and door must keep the existing 3D shaker path.
 * Match by catalog style id or style code — never by distributor / line.
 */
import * as THREE from "three";

export const DL_DRIFTWOOD_STYLE_ID = 600008;
export const DL_DRIFTWOOD_STYLE_CODE = "DL-DW";

/** Overall door thickness, in inches. */
export const DRIFTWOOD_SHAKER_THICKNESS_IN = 0.75;
/** Recess from frame face to panel face, in inches. */
export const DRIFTWOOD_SHAKER_RECESS_IN = 0.25;
/** Inside-edge ease width, in inches (3/32). */
export const DRIFTWOOD_SHAKER_EASE_IN = 0.09375;
/** Panel thickness so the back of the panel lines up with the back of the 3/4 in frame. */
export const DRIFTWOOD_SHAKER_PANEL_THICKNESS_IN =
  DRIFTWOOD_SHAKER_THICKNESS_IN - DRIFTWOOD_SHAKER_RECESS_IN;

export const DRIFTWOOD_SHAKER_THICKNESS_FT = DRIFTWOOD_SHAKER_THICKNESS_IN / 12;
export const DRIFTWOOD_SHAKER_RECESS_FT = DRIFTWOOD_SHAKER_RECESS_IN / 12;
export const DRIFTWOOD_SHAKER_EASE_FT = DRIFTWOOD_SHAKER_EASE_IN / 12;
export const DRIFTWOOD_SHAKER_PANEL_THICKNESS_FT = DRIFTWOOD_SHAKER_PANEL_THICKNESS_IN / 12;

export type DriftwoodStyleIdentity = {
  styleId?: number | null;
  id?: number | null;
  styleCode?: string | null;
  distributorId?: number | null;
};

/**
 * True only for the Driftwood shaker door. A DL line id (450001) or another
 * DL shaker (White Shaker, Dove Grey, …) must not match.
 */
export function isDlDriftwoodShaker(style: DriftwoodStyleIdentity | null | undefined): boolean {
  if (!style) return false;
  const id = style.styleId ?? style.id ?? null;
  if (id === DL_DRIFTWOOD_STYLE_ID) return true;
  const code = (style.styleCode ?? "").trim().toUpperCase();
  return code === DL_DRIFTWOOD_STYLE_CODE;
}

export type ShakerFramePiece = {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  piece: "rail" | "stile";
};

/** Stiles run the full face height; rails sit between the stiles. */
export function driftwoodShakerFramePieces(
  faceWidth: number,
  faceHeight: number,
  rail: number,
  stile: number,
): ShakerFramePiece[] {
  const railWidth = Math.max(0.02, faceWidth - stile * 2);
  return [
    { width: railWidth, height: rail, offsetX: 0, offsetY: faceHeight / 2 - rail / 2, piece: "rail" },
    { width: railWidth, height: rail, offsetX: 0, offsetY: -faceHeight / 2 + rail / 2, piece: "rail" },
    { width: stile, height: faceHeight, offsetX: -faceWidth / 2 + stile / 2, offsetY: 0, piece: "stile" },
    { width: stile, height: faceHeight, offsetX: faceWidth / 2 - stile / 2, offsetY: 0, piece: "stile" },
  ];
}

/** Today's default joint: rails run the full face width; stiles sit between the rails. */
export function legacyShakerFramePieces(
  faceWidth: number,
  faceHeight: number,
  rail: number,
  stile: number,
): ShakerFramePiece[] {
  const stileHeight = Math.max(0.02, faceHeight - rail * 2);
  return [
    { width: faceWidth, height: rail, offsetX: 0, offsetY: faceHeight / 2 - rail / 2, piece: "rail" },
    { width: faceWidth, height: rail, offsetX: 0, offsetY: -faceHeight / 2 + rail / 2, piece: "rail" },
    { width: stile, height: stileHeight, offsetX: -faceWidth / 2 + stile / 2, offsetY: 0, piece: "stile" },
    { width: stile, height: stileHeight, offsetX: faceWidth / 2 - stile / 2, offsetY: 0, piece: "stile" },
  ];
}

export function findFrontPanelMesh(
  frontGroup: THREE.Object3D,
  faceX: number,
  faceY: number,
  faceWidth: number,
  faceHeight: number,
): THREE.Mesh | null {
  let best: THREE.Mesh | null = null;
  let bestDist = 0.08;
  for (const child of frontGroup.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const data = child.userData ?? {};
    if (!data.cabinetFront) continue;
    if (data.physicalRails || data.physicalRail || data.shakerNotch) continue;
    if (data.driftwoodEasedEdge || data.shakerFrameOutline) continue;
    if (data.cabinetFaceShadowGap || data.cabinetDrawerReveal || data.cabinetDoorSeam) continue;
    if (!(child.geometry instanceof THREE.BoxGeometry)) continue;
    const dist = Math.hypot(child.position.x - faceX, child.position.y - faceY);
    if (dist > bestDist) continue;
    const { width, height } = child.geometry.parameters;
    const sizeOk = Math.abs(width - faceWidth) <= 0.04 || Math.abs(height - faceHeight) <= 0.04 || dist <= 0.02;
    if (!sizeOk) continue;
    bestDist = dist;
    best = child;
  }
  return best;
}

/** Keep the panel's back plane and set its thickness to 1/2 in (so 1/4 in recess + 3/4 in overall). */
export function applyDriftwoodPanelThickness(mesh: THREE.Mesh): void {
  if (!(mesh.geometry instanceof THREE.BoxGeometry)) return;
  const geo = mesh.geometry;
  const oldDepth = geo.parameters.depth;
  const newDepth = DRIFTWOOD_SHAKER_PANEL_THICKNESS_FT;
  if (Math.abs(oldDepth - newDepth) < 1e-6) return;
  const next = new THREE.BoxGeometry(geo.parameters.width, geo.parameters.height, newDepth);
  geo.dispose();
  mesh.geometry = next;
  const outward = new THREE.Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
  mesh.position.addScaledVector(outward, (newDepth - oldDepth) / 2);
}

/**
 * Frame-group origin so the rails are 3/4 in thick, backs aligned with the
 * panel, and the frame face sits 1/4 in in front of the panel face.
 */
export function driftwoodShakerFrameOrigin(
  requested: { x: number; y: number; z: number; rotationY: number },
  panel: THREE.Mesh | null,
  frameDepthFt: number,
): { x: number; y: number; z: number } {
  if (!panel || !(panel.geometry instanceof THREE.BoxGeometry)) {
    return { x: requested.x, y: requested.y, z: requested.z };
  }
  const depth = panel.geometry.parameters.depth;
  const outward = new THREE.Vector3(0, 0, 1).applyQuaternion(panel.quaternion);
  const origin = panel.position.clone().addScaledVector(outward, -depth / 2 + frameDepthFt / 2);
  if (Math.abs(requested.rotationY) < 1e-6) {
    return { x: requested.x, y: requested.y, z: origin.z };
  }
  const currentAlong = requested.x * outward.x + requested.z * outward.z;
  const targetAlong = origin.x * outward.x + origin.z * outward.z;
  const delta = targetAlong - currentAlong;
  return {
    x: requested.x + outward.x * delta,
    y: requested.y,
    z: requested.z + outward.z * delta,
  };
}

export function attachDriftwoodEasedOpening(
  frameGroup: THREE.Group,
  args: {
    openingWidth: number;
    openingHeight: number;
    easeFt?: number;
    recessFt?: number;
    frameDepthFt: number;
    material: THREE.Material;
  },
): THREE.Mesh | null {
  const openingWidth = args.openingWidth;
  const openingHeight = args.openingHeight;
  const easeFt = args.easeFt ?? DRIFTWOOD_SHAKER_EASE_FT;
  const recessFt = args.recessFt ?? DRIFTWOOD_SHAKER_RECESS_FT;
  if (openingWidth < easeFt * 2 + 0.01 || openingHeight < easeFt * 2 + 0.01) return null;

  const hw = openingWidth / 2;
  const hh = openingHeight / 2;
  const zFront = args.frameDepthFt / 2;
  const zInner = args.frameDepthFt / 2 - recessFt;
  const e = easeFt;

  const quads: Array<[number, number, number, number, number, number, number, number, number, number, number, number]> = [
    // top, bottom, left, right: each is (outerA, outerB, innerB, innerA)
    [-hw, hh, zFront, hw, hh, zFront, hw - e, hh - e, zInner, -hw + e, hh - e, zInner],
    [hw, -hh, zFront, -hw, -hh, zFront, -hw + e, -hh + e, zInner, hw - e, -hh + e, zInner],
    [-hw, -hh, zFront, -hw, hh, zFront, -hw + e, hh - e, zInner, -hw + e, -hh + e, zInner],
    [hw, hh, zFront, hw, -hh, zFront, hw - e, -hh + e, zInner, hw - e, hh - e, zInner],
  ];

  const positions: number[] = [];
  const normals: number[] = [];
  const pushTri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => {
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / len, ny / len, nz / len];
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normals.push(...n, ...n, ...n);
  };

  for (const q of quads) {
    pushTri(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]);
    pushTri(q[0], q[1], q[2], q[6], q[7], q[8], q[9], q[10], q[11]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  const mesh = new THREE.Mesh(geometry, args.material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData = { driftwoodEasedEdge: true, dimensionalCabinetDetail: true };
  frameGroup.add(mesh);
  return mesh;
}
