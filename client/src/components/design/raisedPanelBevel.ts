/**
 * Sloped raised-panel bevel for the 3D Designer.
 *
 * A flat box catches the same light as the center panel, so a raised door
 * reads as shaker. These four trapezoids rise from the recessed bed to the
 * center panel. Vertex colors keep the left slope lighter and the right and
 * bottom slopes darker. The top slope stays in shade: it faces the key light,
 * and a bright top strip made the panel read as bumped out of the frame.
 *
 * Geometries and bevel materials are cached. Callers must not dispose them.
 */
import * as THREE from "three";
import { raisedPanelFaceRoleAllowed } from "@shared/raisedPanelDoorBlueprint";

const INCH = 1 / 12;

/** Depth used when the stored bevel is too shallow to read from the front. */
export const RAISED_PANEL_READABLE_BEVEL_DEPTH_IN = 0.45;
/** Dark groove between the stile and the start of the slope. */
export const RAISED_PANEL_GROOVE_IN = 0.18;

const SHARED_RESOURCE = { sharedRaisedPanelBevel: true };

/**
 * Top bevel / inner top rail shade. The upward-facing top slope used to be
 * full white and caught the key light as a bright strip. Side and bottom
 * tones stay as they were.
 */
export const RAISED_PANEL_TOP_SHADE: readonly [number, number, number] = [0.26, 0.26, 0.26];
const TOP_SHADE: RGB = [RAISED_PANEL_TOP_SHADE[0], RAISED_PANEL_TOP_SHADE[1], RAISED_PANEL_TOP_SHADE[2]];
const LEFT_SHADE: RGB = [0.8, 0.8, 0.8];
const RIGHT_SHADE: RGB = [0.46, 0.46, 0.46];
const BOTTOM_SHADE: RGB = [0.34, 0.34, 0.34];

/** Any surface a cabinet has; only door and drawer fronts may carry the profile. */
export type RaisedPanelFaceRole = "door" | "drawer" | (string & {});

/**
 * Raised treatment follows the resolved profile only.
 * Doors use a raised profile or raised panel construction.
 * Drawers use a five-piece raised front, or the raised door profile unless
 * the drawer front is explicitly flat or slab. Names and style ids are ignored.
 *
 * Door and drawer fronts are the only surfaces: a cabinet side, top, bottom,
 * end skin, or carcass is a flat finished surface even when the style is raised.
 * See `shared/raisedPanelDoorBlueprint.ts`.
 */
export function threeDFaceUsesRaisedPanelBevel(input: {
  profileKind: string;
  panelConstruction?: string | null;
  drawerFrontType?: string | null;
  faceRole: RaisedPanelFaceRole;
  forceGlassFrame?: boolean;
}): boolean {
  if (!raisedPanelFaceRoleAllowed(input.faceRole)) return false;
  if (input.forceGlassFrame) return false;
  const profileRaised = input.profileKind === "raised" || input.panelConstruction === "raised";
  if (input.faceRole === "drawer") {
    if (input.drawerFrontType === "five-piece-flat" || input.drawerFrontType === "slab") return false;
    return input.drawerFrontType === "five-piece-raised" || profileRaised;
  }
  return profileRaised;
}

/** Lift a shallow catalog step into the range that reads as raised, and keep an already-deep step. */
export function effectiveRaisedBevelDepthIn(requestedInches: number): number {
  const requested = Number.isFinite(requestedInches) && requestedInches > 0 ? requestedInches : 0.28;
  return requested < 0.4 ? RAISED_PANEL_READABLE_BEVEL_DEPTH_IN : requested;
}

type Vec3 = [number, number, number];
type RGB = [number, number, number];

const bevelGeometryCache = new Map<string, THREE.BufferGeometry>();
const steppedGeometryCache = new Map<string, THREE.BufferGeometry>();
const grooveGeometryCache = new Map<string, THREE.BufferGeometry>();
const boxGeometryCache = new Map<string, THREE.BoxGeometry>();
const bevelMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

function quantize(value: number): string {
  return value.toFixed(4);
}

function markShared(resource: { userData: Record<string, unknown> }) {
  resource.userData = { ...resource.userData, ...SHARED_RESOURCE };
}

function pushQuad(
  positions: number[],
  colors: number[],
  a: Vec3,
  b: Vec3,
  c: Vec3,
  d: Vec3,
  color: RGB,
) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const acx = c[0] - a[0];
  const acy = c[1] - a[1];
  const facingViewer = abx * acy - aby * acx >= 0;
  const winding = facingViewer ? [a, b, c, a, c, d] : [a, d, c, a, c, b];
  for (const vertex of winding) {
    positions.push(vertex[0], vertex[1], vertex[2]);
    colors.push(color[0], color[1], color[2]);
  }
}

function geometryFrom(positions: number[], colors: number[]): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  markShared(geometry);
  return geometry;
}

/**
 * Picture-frame frustum: four trapezoids from the outer recess up to the
 * raised center. Normals face the room so the key light shades each slope.
 */
export function createSlopedRaisedPanelBevelGeometry(
  outerWidth: number,
  outerHeight: number,
  bevelWidth: number,
  bevelDepth: number,
): THREE.BufferGeometry {
  const key = [outerWidth, outerHeight, bevelWidth, bevelDepth].map(quantize).join("|");
  const cached = bevelGeometryCache.get(key);
  if (cached) return cached;

  const ow = outerWidth / 2;
  const oh = outerHeight / 2;
  const iw = Math.max(0.004, ow - bevelWidth);
  const ih = Math.max(0.004, oh - bevelWidth);
  const z1 = Math.max(0.001, bevelDepth);
  const positions: number[] = [];
  const colors: number[] = [];
  pushQuad(positions, colors, [-ow, oh, 0], [ow, oh, 0], [iw, ih, z1], [-iw, ih, z1], TOP_SHADE);
  pushQuad(positions, colors, [-ow, -oh, 0], [ow, -oh, 0], [iw, -ih, z1], [-iw, -ih, z1], BOTTOM_SHADE);
  pushQuad(positions, colors, [-ow, oh, 0], [-iw, ih, z1], [-iw, -ih, z1], [-ow, -oh, 0], LEFT_SHADE);
  pushQuad(positions, colors, [ow, oh, 0], [iw, ih, z1], [iw, -ih, z1], [ow, -oh, 0], RIGHT_SHADE);

  const geometry = geometryFrom(positions, colors);
  bevelGeometryCache.set(key, geometry);
  return geometry;
}

export type SteppedMoldingStep = {
  /** Distance in from the frame opening, in scene feet. */
  inset: number;
  /** Face height above the door plane, in scene feet. */
  z: number;
};

/**
 * Multi-step molding band: concentric rectangles joined by trapezoids, from the
 * frame opening down through the cove/ogee steps, across the groove and up the
 * shallow bevel to the panel field. One geometry for the whole band so the
 * moldings cannot z-fight each other.
 */
export function createSteppedRaisedPanelGeometry(
  outerWidth: number,
  outerHeight: number,
  steps: readonly SteppedMoldingStep[],
): THREE.BufferGeometry {
  const key = [outerWidth, outerHeight, ...steps.flatMap((step) => [step.inset, step.z])].map(quantize).join("|");
  const cached = steppedGeometryCache.get(key);
  if (cached) return cached;

  const positions: number[] = [];
  const colors: number[] = [];
  const rect = (step: SteppedMoldingStep) => {
    const halfWidth = Math.max(0.004, outerWidth / 2 - step.inset);
    const halfHeight = Math.max(0.004, outerHeight / 2 - step.inset);
    return { l: -halfWidth, r: halfWidth, b: -halfHeight, t: halfHeight, z: step.z };
  };
  for (let index = 0; index < steps.length - 1; index += 1) {
    const a = rect(steps[index]!);
    const b = rect(steps[index + 1]!);
    pushQuad(positions, colors, [a.l, a.t, a.z], [a.r, a.t, a.z], [b.r, b.t, b.z], [b.l, b.t, b.z], TOP_SHADE);
    pushQuad(positions, colors, [a.l, a.b, a.z], [a.r, a.b, a.z], [b.r, b.b, b.z], [b.l, b.b, b.z], BOTTOM_SHADE);
    pushQuad(positions, colors, [a.l, a.t, a.z], [b.l, b.t, b.z], [b.l, b.b, b.z], [a.l, a.b, a.z], LEFT_SHADE);
    pushQuad(positions, colors, [a.r, a.t, a.z], [b.r, b.t, b.z], [b.r, b.b, b.z], [a.r, a.b, a.z], RIGHT_SHADE);
  }
  const geometry = geometryFrom(positions, colors);
  steppedGeometryCache.set(key, geometry);
  return geometry;
}

/**
 * The stepped cove/ogee band the catalog raised doors actually carry: a proud
 * flat, a shoulder, a second flat, the groove, and the shallow bevel to the
 * panel field. The panel field sits just under the frame face, which is how a
 * real raised panel reads; the old single bevel rose 0.45 in above the frame.
 */
export function steppedRaisedPanelProfile(
  outerWidth: number,
  outerHeight: number,
  bevelWidth: number,
): { steps: SteppedMoldingStep[]; panelWidth: number; panelHeight: number; panelFieldZ: number } | null {
  const available = Math.min(outerWidth, outerHeight) * 0.5 - 0.02;
  if (available <= bevelWidth + 0.015) return null;
  const molding = Math.min(0.64 * INCH, available - bevelWidth);
  if (molding < 0.12 * INCH) return null;
  const scale = molding / (0.64 * INCH);
  const inset = (inches: number) => inches * INCH * scale;
  const steps: SteppedMoldingStep[] = [
    { inset: 0, z: 0.012 },
    { inset: inset(0.12), z: 0.022 },
    { inset: inset(0.34), z: 0.022 },
    { inset: inset(0.38), z: 0.006 },
    { inset: inset(0.52), z: 0.006 },
    { inset: inset(0.58), z: -0.006 },
    { inset: inset(0.64), z: 0.004 },
    { inset: inset(0.64) + bevelWidth, z: 0.010 },
  ];
  const panelInset = steps[steps.length - 1]!.inset;
  return {
    steps,
    panelWidth: Math.max(0.02, outerWidth - panelInset * 2),
    panelHeight: Math.max(0.02, outerHeight - panelInset * 2),
    panelFieldZ: steps[steps.length - 1]!.z,
  };
}

function createRaisedPanelGrooveGeometry(outerWidth: number, outerHeight: number, groove: number): THREE.BufferGeometry {
  const key = [outerWidth, outerHeight, groove].map(quantize).join("|");
  const cached = grooveGeometryCache.get(key);
  if (cached) return cached;

  const ow = outerWidth / 2;
  const oh = outerHeight / 2;
  const iw = Math.max(0.004, ow - groove);
  const ih = Math.max(0.004, oh - groove);
  const positions: number[] = [];
  const colors: number[] = [];
  const tone: RGB = [1, 1, 1];
  // Inner top edge of the frame sits in the rail's shadow.
  pushQuad(positions, colors, [-ow, oh, 0], [ow, oh, 0], [iw, ih, 0], [-iw, ih, 0], TOP_SHADE);
  pushQuad(positions, colors, [-ow, -oh, 0], [ow, -oh, 0], [iw, -ih, 0], [-iw, -ih, 0], tone);
  pushQuad(positions, colors, [-ow, oh, 0], [-iw, ih, 0], [-iw, -ih, 0], [-ow, -oh, 0], tone);
  pushQuad(positions, colors, [ow, oh, 0], [iw, ih, 0], [iw, -ih, 0], [ow, -oh, 0], tone);

  const geometry = geometryFrom(positions, colors);
  grooveGeometryCache.set(key, geometry);
  return geometry;
}

function sharedBox(width: number, height: number, depth: number): THREE.BoxGeometry {
  const key = [width, height, depth].map(quantize).join("|");
  const cached = boxGeometryCache.get(key);
  if (cached) return cached;
  const geometry = new THREE.BoxGeometry(width, height, depth);
  markShared(geometry);
  boxGeometryCache.set(key, geometry);
  return geometry;
}

const recessMaterialCache = new Map<string, THREE.MeshStandardMaterial>();
const grooveMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

/**
 * Groove/recess shadow tinted from the door color (dark doors stay near-black;
 * white doors get a soft gray line, not a black box). `toneMapped` follows the
 * face it sits on: a photo-compensated front writes its color without the ACES
 * shoulder, so its groove must skip tone mapping too or the two shades split.
 */
function sharedRecessMaterial(faceColor = "#f4f1ea", toneMapped = true): THREE.MeshStandardMaterial {
  const key = `${faceColor.trim().toLowerCase() || "#f4f1ea"}|${toneMapped ? "tm" : "raw"}`;
  const cached = recessMaterialCache.get(key);
  if (cached) return cached;
  const shade = new THREE.Color(faceColor.trim() || "#f4f1ea");
  const luma = 0.2126 * shade.r + 0.7152 * shade.g + 0.0722 * shade.b;
  const material = new THREE.MeshStandardMaterial({
    color: shade.clone().multiplyScalar(luma > 0.6 ? 0.46 : 0.12),
    roughness: 0.94,
    metalness: 0,
    transparent: true,
    opacity: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    toneMapped,
  });
  markShared(material);
  recessMaterialCache.set(key, material);
  return material;
}

/** Groove material reads the top-edge vertex shade; the recess bed stays uncolored. */
function sharedGrooveMaterial(faceColor = "#f4f1ea", toneMapped = true): THREE.MeshStandardMaterial {
  const key = `${faceColor.trim().toLowerCase() || "#f4f1ea"}|${toneMapped ? "tm" : "raw"}`;
  const cached = grooveMaterialCache.get(key);
  if (cached) return cached;
  const material = sharedRecessMaterial(faceColor, toneMapped).clone();
  material.vertexColors = true;
  markShared(material);
  grooveMaterialCache.set(key, material);
  return material;
}

const topShadowMaterialCache = new Map<string, THREE.MeshBasicMaterial>();

/** Soft shadow the top rail casts onto the panel and the top bevel. */
function sharedTopShadowMaterial(faceColor: string, toneMapped: boolean): THREE.MeshBasicMaterial {
  const key = `${faceColor.trim().toLowerCase() || "#f4f1ea"}|${toneMapped ? "tm" : "raw"}`;
  const cached = topShadowMaterialCache.get(key);
  if (cached) return cached;
  const shade = new THREE.Color(faceColor.trim() || "#f4f1ea");
  const material = new THREE.MeshBasicMaterial({
    color: shade.clone().multiplyScalar(0.16),
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    toneMapped,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  markShared(material);
  topShadowMaterialCache.set(key, material);
  return material;
}

function attachRaisedPanelTopShadow(
  parent: THREE.Object3D,
  panelWidth: number,
  panelHeight: number,
  panelFrontZ: number,
  faceColor: string,
  toneMapped: boolean,
) {
  const band = Math.min(0.07, Math.max(0.018, panelHeight * 0.12));
  const shadow = new THREE.Mesh(
    sharedBox(Math.max(0.02, panelWidth * 0.98), band, 0.002),
    sharedTopShadowMaterial(faceColor, toneMapped),
  );
  shadow.position.set(0, panelHeight / 2 - band / 2, panelFrontZ + 0.0015);
  shadow.castShadow = false;
  shadow.receiveShadow = false;
  shadow.userData = { raisedPanelTopShadow: true, raisedPanelRecess: true };
  parent.add(shadow);
}

function sharedBevelMaterial(color: string, toneMapped = true): THREE.MeshStandardMaterial {
  const key = `${color.trim().toLowerCase() || "#f4f1ea"}|${toneMapped ? "tm" : "raw"}`;
  const cached = bevelMaterialCache.get(key);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    color: color.trim() || "#f4f1ea",
    roughness: 0.58,
    metalness: 0.02,
    vertexColors: true,
    toneMapped,
  });
  markShared(material);
  bevelMaterialCache.set(key, material);
  return material;
}

export function attachSlopedRaisedPanel(
  parent: THREE.Object3D,
  input: {
    outerWidth: number;
    outerHeight: number;
    bevelWidth: number;
    bevelDepth: number;
    faceColor: string;
    insideEdgeProfile: string;
    drawerFrontType?: string | null;
    centerMaterial: THREE.Material;
    /**
     * Match the front's tone-map policy. A door photo or a DLC finish writes its
     * color with tone mapping off; leaving the bevel and groove tone-mapped lit
     * them brighter than the panel, so a raised door read as a recessed shaker.
     */
    toneMapped?: boolean;
    /**
     * The surface this panel is being built on. Only door and drawer fronts may
     * carry the raised profile; any other value is a no-op so a cabinet side, top,
     * bottom, end skin, or carcass can never receive it.
     */
    faceRole?: RaisedPanelFaceRole;
  },
) {
  if (input.faceRole != null && !raisedPanelFaceRoleAllowed(input.faceRole)) return;
  const groove = Math.min(
    RAISED_PANEL_GROOVE_IN * INCH,
    input.outerWidth * 0.12,
    input.outerHeight * 0.12,
    Math.max(0.004, input.bevelWidth * 0.45),
  );
  const slopeOuterWidth = Math.max(0.04, input.outerWidth - groove * 2);
  const slopeOuterHeight = Math.max(0.04, input.outerHeight - groove * 2);
  const bevelWidth = Math.max(0.008, Math.min(input.bevelWidth, slopeOuterWidth / 4, slopeOuterHeight / 4));
  const panelWidth = Math.max(0.02, slopeOuterWidth - bevelWidth * 2);
  const panelHeight = Math.max(0.02, slopeOuterHeight - bevelWidth * 2);
  const panelThickness = Math.max(0.012, Math.min(0.02, input.bevelDepth * 0.45));
  const insideEdgeProfile = input.insideEdgeProfile;
  const toneMapped = input.toneMapped ?? true;

  const recessedBed = new THREE.Mesh(sharedBox(input.outerWidth, input.outerHeight, 0.006), sharedRecessMaterial(input.faceColor, toneMapped));
  recessedBed.position.z = -0.01;
  recessedBed.userData = { raisedPanelRecess: true, insideEdgeProfile };
  parent.add(recessedBed);

  // Inner top edge of the frame: the rail underside stays in shade so the
  // opening does not read as a bright lip above the panel.
  const railShadeH = Math.min(0.028, Math.max(0.01, input.outerHeight * 0.035));
  const railShade = new THREE.Mesh(
    sharedBox(Math.max(0.02, input.outerWidth * 0.98), railShadeH, 0.002),
    sharedTopShadowMaterial(input.faceColor, toneMapped),
  );
  railShade.position.set(0, input.outerHeight / 2 - railShadeH / 2, 0.012);
  railShade.userData = { raisedPanelTopShadow: true, raisedPanelRailShade: true };
  parent.add(railShade);

  // A real cove/ogee raised door carries a stepped applied molding between the
  // frame and the panel. The single sloped bevel below cannot show those
  // concentric lines, so a molded inside edge builds the stack instead.
  const stepped = /cove|ogee|stepped|molding|moulding/i.test(insideEdgeProfile)
    ? steppedRaisedPanelProfile(input.outerWidth, input.outerHeight, bevelWidth)
    : null;
  if (stepped) {
    const molding = new THREE.Mesh(
      createSteppedRaisedPanelGeometry(input.outerWidth, input.outerHeight, stepped.steps),
      sharedBevelMaterial(input.faceColor, toneMapped),
    );
    molding.castShadow = false;
    molding.receiveShadow = false;
    molding.userData = {
      raisedPanelBevel: true,
      sloped: true,
      steppedMolding: true,
      bevelWidthIn: bevelWidth / INCH,
      bevelDepthIn: input.bevelDepth / INCH,
      insideEdgeProfile,
    };
    parent.add(molding);

    const centerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(stepped.panelWidth, stepped.panelHeight, Math.max(0.008, Math.min(0.014, panelThickness))),
      input.centerMaterial,
    );
    // The panel front sits at the end of the bevel, just under the frame face.
    centerPanel.position.z = stepped.panelFieldZ - Math.max(0.008, Math.min(0.014, panelThickness)) / 2;
    centerPanel.userData = {
      raisedCenterPanel: true,
      panelConstruction: "raised",
      drawerFrontType: input.drawerFrontType ?? null,
      grainPiece: "panel",
      faceRole: input.faceRole ?? "door",
      steppedMolding: true,
    };
    parent.add(centerPanel);
    attachRaisedPanelTopShadow(
      parent,
      stepped.panelWidth,
      stepped.panelHeight,
      stepped.panelFieldZ,
      input.faceColor,
      toneMapped,
    );
    return;
  }

  const grooveMesh = new THREE.Mesh(
    createRaisedPanelGrooveGeometry(input.outerWidth, input.outerHeight, groove),
    sharedGrooveMaterial(input.faceColor, toneMapped),
  );
  grooveMesh.position.z = 0.001;
  grooveMesh.userData = { raisedPanelRecess: true, raisedPanelGroove: true, insideEdgeProfile };
  parent.add(grooveMesh);

  const bevel = new THREE.Mesh(
    createSlopedRaisedPanelBevelGeometry(slopeOuterWidth, slopeOuterHeight, bevelWidth, input.bevelDepth),
    sharedBevelMaterial(input.faceColor, toneMapped),
  );
  bevel.position.z = 0.003;
  bevel.castShadow = false;
  bevel.receiveShadow = false;
  bevel.userData = {
    raisedPanelBevel: true,
    sloped: true,
    bevelWidthIn: bevelWidth / INCH,
    bevelDepthIn: input.bevelDepth / INCH,
    insideEdgeProfile,
  };
  parent.add(bevel);

  const centerPanel = new THREE.Mesh(new THREE.BoxGeometry(panelWidth, panelHeight, panelThickness), input.centerMaterial);
  centerPanel.position.z = 0.003 + input.bevelDepth + panelThickness / 2;
  centerPanel.userData = {
    raisedCenterPanel: true,
    panelConstruction: "raised",
    drawerFrontType: input.drawerFrontType ?? null,
    grainPiece: "panel",
    faceRole: input.faceRole ?? "door",
  };
  parent.add(centerPanel);
  attachRaisedPanelTopShadow(
    parent,
    panelWidth,
    panelHeight,
    0.003 + input.bevelDepth + panelThickness,
    input.faceColor,
    toneMapped,
  );
}
