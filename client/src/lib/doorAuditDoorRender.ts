/**
 * Offscreen front-on door capture for the Door Rendering Audit.
 *
 * Mounting the full Designer room would change with layout, camera, and
 * hardware. This capture reuses the Designer's door profile math, sample-photo
 * crop, finish sheen, and scene light colors, then frames one 18×30 in door
 * with a locked orthographic camera. The canvas is never attached to the page.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  doorProfileKind,
  threeDDoorFinishSurfaceProfile,
  threeDFaceMaterialColor,
  threeDShakerRailThickness,
  threeDUsesPhysicalShakerRails,
  type ThreeDDoorProfile,
} from "@/components/design/InteractiveRoom3D";
import {
  DOOR_AUDIT_CAPTURE,
  DOOR_AUDIT_LIGHTS,
  auditDoorCameraBounds,
  type DoorAuditDoorProfile,
  type DoorAuditRenderInput,
} from "@/lib/doorRenderingAudit";
import { attachSlopedRaisedPanel, effectiveRaisedBevelDepthIn } from "@/components/design/raisedPanelBevel";
import { resolveDoorStyleAppearance } from "@/lib/doorStyleAppearance";
import { RAISED_PANEL_BEVEL_DEPTH_IN, RAISED_PANEL_BEVEL_WIDTH_IN } from "@shared/doorStyleAppearance";
import { ColorGateBlock, runBestEffortColorGate, runColorGate } from "@shared/colorGate";
import { DL_SHAKER_GEOMETRY as SHAKER_GENERIC_IMAGE_GEOMETRY, shakerDoorFamily } from "@shared/shakerDoorBlueprint";
import { DLC_FRAME_DETAIL as SHAKER_GENERIC_IMAGE_FRAME } from "@shared/dlcFr26Textures";
import { doorLightsForFinish, type DoorLightRig } from "@shared/doorRenderLights";
import { hexFromCanvas } from "@/lib/doorColorProbe";
import { isPaintedFinish } from "@shared/paintedFinish";
import { applyThreeDCabinetPieceGrain } from "@/lib/woodGrainVariation";
import { outlineEdges } from "@/lib/shakerFrameOutline";
import { shakerDrawerStileIn, shakerDrawerTopBottomRailIn, shakerFrameWidthIn } from "@shared/shakerFrameRule";
import { parseDoorDescriptionSpec } from "@shared/doorDescriptionSpec";
import {
  AUDIT_RENDER_SNAPSHOT_VERSION,
  auditSnapshotProfile,
  type AuditBuilderFront,
  type AuditRenderSnapshot,
} from "@/lib/doorAuditSnapshot";
import { prestonCompositeSwatchWindow, prestonDoorFrontCopiesSample } from "@shared/prestonSampleDoorFace";

const INCH = 1 / 12;

export type AuditDoorKind = "flat" | "shaker" | "raised" | "glass";

/** A front other than the 18 x 30 in audit door: a drawer front, a wall door, a base door. */
export type AuditDoorSize = { widthIn: number; heightIn: number };

export type BuildAuditDoorOptions = {
  size?: AuditDoorSize;
  /**
   * Draw the shaker so it reads at a glance: outline edges on every rail and stile, a
   * soft inner shadow along the opening, and the shaker generic image's rail depth. The
   * audit capture leaves this off, so its renders do not change.
   */
  outline?: boolean;
  /**
   * Which front this is. "door" (the default) is the audit door. "drawer" follows
   * the record's drawerFrontType: slab draws no rails; five-piece-flat draws top and
   * bottom rails of SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN (shakerDrawerTopBottomRailIn) and
   * 2.75 in stiles, never a stored railWidth. "panel" is a finished end panel drawn
   * like a door of its size. Used by the 3D Designer for doors that scored 10.
   */
  role?: AuditDoorRole;
  /** Force a kind (a glass SKU, or a frame/panel the door description states). */
  kind?: AuditDoorKind;
  /**
   * Door rail / stile widths in inches that the door's description states. Drawn as
   * stated (only clamped so the opening stays open), ahead of the record and the
   * standard-width rule. Never applied to drawer top and bottom rails.
   */
  frameIn?: { rail?: number | null; stile?: number | null };
};

export type AuditDoorRole = "door" | "drawer" | "panel";

export type AuditDoorConstruction = {
  kind: AuditDoorKind;
  framed: boolean;
  widthIn: number;
  heightIn: number;
  thicknessIn: number;
  railIn: number | null;
  stileIn: number | null;
  bevelWidthIn: number | null;
  bevelDepthIn: number | null;
};

function toProfile(profile: DoorAuditDoorProfile | ThreeDDoorProfile | null | undefined): ThreeDDoorProfile {
  return {
    doorStyle: profile?.doorStyle ?? null,
    doorPanelType: profile?.doorPanelType ?? null,
    railWidth: profile?.railWidth ?? null,
    stileWidth: profile?.stileWidth ?? null,
    panelConstruction: profile?.panelConstruction ?? null,
    bevelWidth: profile?.bevelWidth ?? null,
    bevelDepth: profile?.bevelDepth ?? null,
    insideEdgeProfile: profile?.insideEdgeProfile ?? null,
    drawerFrontType: profile?.drawerFrontType ?? null,
    grainDirection: profile?.grainDirection ?? null,
    finishSheen: profile?.finishSheen ?? null,
  };
}

export function auditDoorKind(profile: DoorAuditDoorProfile | ThreeDDoorProfile | null | undefined): AuditDoorKind {
  const door = toProfile(profile);
  const profileKind = doorProfileKind(door.doorStyle, door.doorPanelType);
  if (door.panelConstruction === "glass") return "glass";
  if (profileKind === "raised" || door.panelConstruction === "raised") return "raised";
  if (threeDUsesPhysicalShakerRails(profileKind, true)) return "shaker";
  return "flat";
}

/** Rail, stile, and bevel sizes from the same helpers the Designer uses for a physical door. */
export function auditDoorConstruction(
  profile: DoorAuditDoorProfile | ThreeDDoorProfile | null | undefined,
  size?: AuditDoorSize,
  front: { role?: AuditDoorRole; kind?: AuditDoorKind; frameIn?: BuildAuditDoorOptions["frameIn"] } = {},
): AuditDoorConstruction {
  const door = toProfile(profile);
  const role = front.role ?? "door";
  const slabDrawer = role === "drawer" && door.drawerFrontType === "slab";
  const kind = slabDrawer ? "flat" : front.kind ?? auditDoorKind(door);
  const doorWidthIn = size?.widthIn ?? DOOR_AUDIT_CAPTURE.doorWidthIn;
  const doorHeightIn = size?.heightIn ?? DOOR_AUDIT_CAPTURE.doorHeightIn;
  const widthFt = doorWidthIn * INCH;
  const heightFt = doorHeightIn * INCH;
  const wantsFrame = kind !== "flat";
  // A five-piece-flat shaker drawer: Tom's standing rule, 1.6 in top and bottom
  // rails (the constant) and 2.75 in stiles. No stored width or description overrides it.
  const shakerDrawer = role === "drawer" && kind === "shaker";
  // Slim shaker drawers keep the one-inch slim frame, scaled so a short front
  // still has an opening. They are not the 1.6 in regular-shaker drawer rail.
  const slimDrawer = shakerDrawer && shakerDoorFamily(door.doorStyle) === "slim-shaker";
  const slimFrameIn = slimDrawer ? shakerFrameWidthIn(doorWidthIn, doorHeightIn, 1) : 0;
  const stated = (value: number | null | undefined) => (value != null && Number.isFinite(value) && value > 0
    ? Math.max(0, Math.min(value, doorWidthIn / 2 - 0.12, doorHeightIn / 2 - 0.12)) * INCH
    : null);
  const statedRail = role === "drawer" ? null : stated(front.frameIn?.rail);
  const statedStile = role === "drawer" ? null : stated(front.frameIn?.stile);
  const railFt = !wantsFrame ? 0 : slimDrawer
    ? slimFrameIn * INCH
    : shakerDrawer
    ? shakerDrawerTopBottomRailIn(doorHeightIn) * INCH
    : statedRail ?? threeDShakerRailThickness(widthFt, heightFt, door.railWidth);
  const stileFt = !wantsFrame ? 0 : slimDrawer
    ? slimFrameIn * INCH
    : shakerDrawer
    ? shakerDrawerStileIn(doorWidthIn) * INCH
    : statedStile ?? threeDShakerRailThickness(widthFt, heightFt, door.stileWidth);
  const framed = wantsFrame && railFt > 0 && stileFt > 0;
  let bevelWidthIn: number | null = null;
  let bevelDepthIn: number | null = null;
  if (kind === "raised" && framed) {
    const requestedBevelWidth = Number(door.bevelWidth);
    const requestedBevelDepth = Number(door.bevelDepth);
    const bevelWidthFt = Math.max(0.025, Math.min(
      Number.isFinite(requestedBevelWidth) && requestedBevelWidth > 0 ? requestedBevelWidth * INCH : RAISED_PANEL_BEVEL_WIDTH_IN * INCH,
      (widthFt - stileFt * 2) / 4,
      (heightFt - railFt * 2) / 4,
    ));
    // Same depth rule as the Designer: a shallow catalog step is lifted to a readable depth.
    const bevelDepthFt = Math.max(0.012, Math.min(
      effectiveRaisedBevelDepthIn(
        Number.isFinite(requestedBevelDepth) && requestedBevelDepth > 0 ? requestedBevelDepth : RAISED_PANEL_BEVEL_DEPTH_IN,
      ) * INCH,
      0.07,
    ));
    bevelWidthIn = bevelWidthFt / INCH;
    bevelDepthIn = bevelDepthFt / INCH;
  }
  return {
    kind: framed || kind === "flat" ? kind : "flat",
    framed,
    widthIn: doorWidthIn,
    heightIn: doorHeightIn,
    thicknessIn: DOOR_AUDIT_CAPTURE.doorThicknessIn,
    railIn: framed ? railFt / INCH : null,
    stileIn: framed ? stileFt / INCH : null,
    bevelWidthIn,
    bevelDepthIn,
  };
}

/** Center-crop a door sample the same way the Designer maps it onto a physical face. */
export function configureDoorAuditSampleTexture(texture: THREE.Texture, sampleUrl: string) {
  const curated = /rustic_hickory_vertical_grain/i.test(sampleUrl);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = curated ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = curated ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.repeat.set(curated ? 1 : 0.42, curated ? 1 : 0.42);
  texture.offset.set(curated ? 0 : 0.29, curated ? 0 : 0.29);
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  texture.userData = {
    ...texture.userData,
    materialOnlyNoDoorGeometry: true,
    curatedCabinetFinish: curated,
  };
  return texture;
}

/**
 * A featured sample is often a whole cabinet face: drawer front on top, door
 * below, frame included. Projecting that photograph onto a constructed door
 * prints the drawer and the photo's rails on top of the real profile. Keep
 * only the uninterrupted center of the door panel and tile that wood.
 */
export function cropAuditSampleToPanelGrain(texture: THREE.Texture): THREE.Texture {
  const image = texture.image as { width?: number; height?: number } | undefined;
  if (!image?.width || !image.height || typeof document === "undefined") return texture;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return texture;
  // Stay inside the raised center panel. The stile edges of a cabinet-face
  // photo are bright highlights, and tiling those highlights reads as bar pulls.
  const sx = image.width * 0.4;
  const sy = image.height * 0.52;
  const sw = image.width * 0.2;
  const sh = image.height * 0.22;
  context.drawImage(image as CanvasImageSource, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const cropped = new THREE.CanvasTexture(canvas);
  cropped.colorSpace = THREE.SRGBColorSpace;
  cropped.wrapS = THREE.RepeatWrapping;
  cropped.wrapT = THREE.RepeatWrapping;
  cropped.anisotropy = texture.anisotropy || 8;
  cropped.needsUpdate = true;
  cropped.userData = {
    ...texture.userData,
    materialOnlyNoDoorGeometry: true,
    curatedCabinetFinish: true,
    doorPanelGrainCrop: true,
  };
  return cropped;
}

/**
 * Vertical stained-wood board used when a door has no sample photo. The canvas
 * is already the stain color, so the material stays untinted (white) and the
 * grain reads as wood instead of a flat gray slab.
 */
export function stainedWoodGrainTexture(hex: string): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.fillStyle = hex;
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let line = 0; line < 42; line += 1) {
    const x = (line * 37) % canvas.width;
    context.strokeStyle = line % 4 === 0 ? "rgba(255,244,230,0.07)" : "rgba(0,0,0,0.22)";
    context.lineWidth = line % 5 === 0 ? 2 : 1;
    context.beginPath();
    context.moveTo(x, 0);
    context.bezierCurveTo(x + 8, 140, x - 6, 320, x + 3, canvas.height);
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  texture.userData = { stainedWoodGrain: true, curatedCabinetFinish: true };
  return texture;
}

/** Warm multiply that pulls Driftwood grain toward the sample taupe under scene lights. */
export const DRIFTWOOD_GRAIN_TINT = "#eadccb";

function faceMaterial(
  color: string,
  texture: THREE.Texture | null,
  sheen: DoorAuditDoorProfile["finishSheen"] | undefined,
  piece: "rail" | "stile" | "panel" | "slab",
  grain: DoorAuditDoorProfile["grainDirection"] | undefined,
  styleId?: number | null,
) {
  let map = texture;
  if (texture && grain === "vertical-stiles-horizontal-rails" && piece === "rail") {
    map = texture.clone();
    map.center.set(0.5, 0.5);
    map.rotation = Math.PI / 2;
    map.needsUpdate = true;
  }
  const driftwoodTint = Number(styleId) === 600008 && Boolean(map);
  const material = new THREE.MeshPhysicalMaterial({
    color: driftwoodTint ? DRIFTWOOD_GRAIN_TINT : map && piece === "rail" ? "#ffffff" : threeDFaceMaterialColor(color, Boolean(texture)),
    map,
    ...threeDDoorFinishSurfaceProfile(sheen ?? undefined, Boolean(texture)),
    // The room environment is only a soft fill. A stronger map lifts a
    // charcoal stain toward gray.
    envMapIntensity: 0.55,
  });
  material.userData = { grainPiece: piece };
  return material;
}

/**
 * Soft shadow along the top and left of the opening and a faint highlight along the
 * bottom and right, from the shaker generic image's own strip strengths. It sits on
 * the center panel just behind the rails, so the panel reads as recessed.
 */
function shakerOpeningShadow(openingW: number, openingH: number, railDepth: number, stronger = false): THREE.Mesh[] {
  const strips: THREE.Mesh[] = [];
  const z = -railDepth / 2 + SHAKER_GENERIC_IMAGE_FRAME.stripDepth;
  const add = (w: number, h: number, x: number, y: number, color: string, opacity: number) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, SHAKER_GENERIC_IMAGE_FRAME.stripDepth),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
    );
    mesh.position.set(x, y, z);
    mesh.userData = { shakerOpeningShade: true };
    strips.push(mesh);
  };
  for (const [width, opacity] of SHAKER_GENERIC_IMAGE_FRAME.shadow) {
    const t = Math.min(width * (stronger ? 2.4 : 2), openingW / 3, openingH / 3);
    const shade = Math.min(stronger ? 0.62 : 0.45, opacity * (stronger ? 2.1 : 1.6));
    add(openingW, t, 0, openingH / 2 - t / 2, "#000000", shade);
    add(t, openingH, -openingW / 2 + t / 2, 0, "#000000", shade);
  }
  const hw = Math.min(SHAKER_GENERIC_IMAGE_FRAME.highlight.width, openingW / 3, openingH / 3);
  add(openingW, hw, 0, -openingH / 2 + hw / 2, "#ffffff", SHAKER_GENERIC_IMAGE_FRAME.highlight.opacity);
  add(hw, openingH, openingW / 2 - hw / 2, 0, "#ffffff", SHAKER_GENERIC_IMAGE_FRAME.highlight.opacity);
  return strips;
}

export function buildAuditDoor(
  input: (Pick<DoorAuditRenderInput, "color" | "samplePhotoUrl" | "name" | "code" | "distributorName" | "distributorCode" | "finish" | "woodSpecies" | "renderHex"> & {
    doorProfile?: DoorAuditDoorProfile | null;
    ourName?: string | null;
    styleCode?: string | null;
    styleId?: number | null;
    distributorId?: number | null;
  }) | null | undefined,
  texture: THREE.Texture | null,
  options: BuildAuditDoorOptions = {},
): THREE.Group {
  if (!input?.doorProfile) {
    const label = input?.name?.trim() || "This door";
    throw new Error(`${label} is missing its door profile, so it cannot be rendered.`);
  }
  const appearance = resolveDoorStyleAppearance(input);
  const samplePhotoUrl = input.samplePhotoUrl ?? null;
  return buildAuditDoorFromAppearance({
    finishHex: appearance.finishHex,
    stainedWood: appearance.stainedWood,
    profile: appearance.profile,
    styleId: input.styleId ?? null,
    samplePhotoUrl,
    copySamplePhotograph: Boolean(texture) && prestonDoorFrontCopiesSample({
      distributorName: input.distributorName,
      distributorId: input.distributorId,
      samplePhotoUrl: samplePhotoUrl ?? "door-sample",
    }),
  }, texture, options);
}

/** The appearance buildAuditDoor resolves from a style, ready to draw. */
export type AuditDoorAppearance = {
  finishHex: string;
  stainedWood: boolean;
  profile: DoorAuditDoorProfile | ThreeDDoorProfile;
  styleId: number | null;
  samplePhotoUrl: string | null;
  /**
   * The sample photograph is the door. Used for Preston door photos so the
   * compare pane and a score-10 front match the sample's color, grain, and profile.
   */
  copySamplePhotograph?: boolean;
};

/**
 * The audit door builder after the style is resolved. buildAuditDoor calls it, and
 * the 3D Designer calls it for every front of a door that scored 10 and is approved.
 */
export function buildAuditDoorFromAppearance(
  input: AuditDoorAppearance,
  texture: THREE.Texture | null,
  options: BuildAuditDoorOptions = {},
): THREE.Group {
  const profile = toProfile(input.profile);
  const plan = auditDoorConstruction(profile, options.size, { role: options.role, kind: options.kind, frameIn: options.frameIn });
  const color = input.finishHex;
  const appearance = { stainedWood: input.stainedWood };
  const stainedGrain = !texture && appearance.stainedWood ? stainedWoodGrainTexture(color) : null;
  const faceTexture = texture ?? stainedGrain;
  const width = plan.widthIn * INCH;
  const height = plan.heightIn * INCH;
  const thickness = plan.thicknessIn * INCH;
  const group = new THREE.Group();
  group.userData = {
    auditDoor: true,
    auditDoorKind: plan.kind,
    // One door, front-on. No cabinet box and no bar pulls.
    auditHardware: false,
    finishHex: color,
    stainedWood: appearance.stainedWood,
    ...(options.role ? { auditFrontRole: options.role } : {}),
  };
  const copiesSample = input.copySamplePhotograph === true && Boolean(faceTexture) && options.role !== "panel";
  if (copiesSample && faceTexture) {
    // A Designer front (role door or drawer) of a drawer-over-door composite sample
    // shows only its own band of the photo, never the whole swatch. The single-door
    // compare pane (no role) keeps the whole photo so it reads like the sample.
    const compositeWindow = options.role === "door" || options.role === "drawer"
      ? prestonCompositeSwatchWindow(input.samplePhotoUrl, options.role)
      : null;
    let photo = faceTexture;
    if (compositeWindow) {
      photo = faceTexture.clone();
      photo.repeat.set(compositeWindow.repeatX, compositeWindow.repeatY);
      photo.offset.set(compositeWindow.offsetX, compositeWindow.offsetY);
      photo.userData = { ...photo.userData, compositeSwatchFace: options.role };
      photo.needsUpdate = true;
    }
    const material = new THREE.MeshBasicMaterial({ map: photo, color: "#ffffff" });
    material.toneMapped = false;
    material.userData = { samplePhotographFace: true };
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, height, thickness), material);
    slab.userData = { auditDoorSlab: true, samplePhotographFace: true };
    group.add(slab);
    group.userData = { ...group.userData, samplePhotographFace: true, auditDoorKind: "sample-photograph" };
    return group;
  }

  const slabMaterial = faceMaterial(color, faceTexture, profile.finishSheen, "slab", profile.grainDirection, input.styleId);

  if (plan.kind === "glass" && plan.framed && plan.railIn != null && plan.stileIn != null) {
    const rail = plan.railIn * INCH;
    const stile = plan.stileIn * INCH;
    const pane = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.04, width - stile * 2), Math.max(0.04, height - rail * 2), 0.012),
      new THREE.MeshPhysicalMaterial({
        color: "#b8d4dc",
        roughness: 0.07,
        metalness: 0,
        clearcoat: 0.32,
        clearcoatRoughness: 0.14,
        transmission: 0.48,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    pane.userData = { glassCenter: true };
    group.add(pane);
  } else {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(width, height, thickness), slabMaterial);
    slab.castShadow = false;
    slab.receiveShadow = false;
    slab.userData = { auditDoorSlab: true };
    group.add(slab);
  }

  const applyStyleGrain = () => {
    // One style id always samples the same board. A different style does not
    // reuse this crop. The sample image itself stays shared.
    const styleKey = input.styleId != null && Number.isFinite(Number(input.styleId))
      ? `style:${input.styleId}`
      : `sample:${input.samplePhotoUrl ?? "audit-door"}`;
    applyThreeDCabinetPieceGrain(group, {
      placementUid: styleKey,
      sampleUrl: input.samplePhotoUrl,
      grainDirection: profile.grainDirection,
      curated: /rustic_hickory_vertical_grain/i.test(input.samplePhotoUrl ?? "")
        || faceTexture?.userData?.stainedWoodGrain === true
        || faceTexture?.userData?.doorPanelGrainCrop === true
        || faceTexture?.userData?.curatedCabinetFinish === true,
      sourceTexture: faceTexture,
    });
    return group;
  };

  if (!plan.framed || plan.railIn == null || plan.stileIn == null) return applyStyleGrain();

  const rail = plan.railIn * INCH;
  const stile = plan.stileIn * INCH;
  // The shaker generic image keeps one rail depth for every shaker door.
  const railDepth = options.outline ? SHAKER_GENERIC_IMAGE_GEOMETRY.railDepth : 0.026;
  const frame = new THREE.Group();
  frame.position.z = thickness / 2 + railDepth / 2;
  frame.userData = {
    selectedStyleFace: plan.kind === "glass" ? "glass-door-frame" : plan.kind === "raised" ? "raised-panel" : "shaker",
    physicalRails: true,
    panelConstruction: plan.kind === "raised" ? "raised" : profile.panelConstruction ?? "flat",
  };
  const pieces = [
    [width, rail, 0, height / 2 - rail / 2, "rail"],
    [width, rail, 0, -height / 2 + rail / 2, "rail"],
    [stile, Math.max(0.02, height - rail * 2), -width / 2 + stile / 2, 0, "stile"],
    [stile, Math.max(0.02, height - rail * 2), width / 2 - stile / 2, 0, "stile"],
  ] as const;
  for (const [pieceWidth, pieceHeight, x, y, piece] of pieces) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(pieceWidth, pieceHeight, railDepth),
      faceMaterial(color, faceTexture, profile.finishSheen, piece, profile.grainDirection, input.styleId),
    );
    mesh.position.set(x, y, 0);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData = { physicalRail: true, grainPiece: piece };
    if (options.outline) mesh.add(outlineEdges(mesh.geometry, color));
    frame.add(mesh);
  }
  // Driftwood's recessed shaker needs a readable inner-edge shadow in the Designer.
  // Other score-10 styles keep the existing audit frame (outline off, no extra strips).
  const driftwoodInnerEdge = Number(input.styleId) === 600008 && plan.kind === "shaker";
  if ((options.outline || driftwoodInnerEdge) && plan.kind === "shaker") {
    frame.add(...shakerOpeningShadow(width - stile * 2, height - rail * 2, railDepth, driftwoodInnerEdge));
  }

  if (plan.kind === "raised" && plan.bevelWidthIn != null && plan.bevelDepthIn != null) {
    const bevelWidth = plan.bevelWidthIn * INCH;
    const bevelDepth = plan.bevelDepthIn * INCH;
    const bevelOuterWidth = Math.max(0.06, width - stile * 2);
    const bevelOuterHeight = Math.max(0.06, height - rail * 2);
    // Same sloped bevel, groove, and raised center the Designer draws, so the audit judges the real profile.
    attachSlopedRaisedPanel(frame, {
      outerWidth: bevelOuterWidth,
      outerHeight: bevelOuterHeight,
      bevelWidth,
      bevelDepth,
      faceColor: color,
      insideEdgeProfile: profile.insideEdgeProfile ?? "bevel",
      drawerFrontType: null,
      centerMaterial: faceMaterial(color, faceTexture, profile.finishSheen, "panel", profile.grainDirection, input.styleId),
      // The audit renders one door front, never a cabinet side or end.
      faceRole: "door",
    });
    if (/ogee|bead/i.test(profile.insideEdgeProfile ?? "")) {
      const sticking = new THREE.Mesh(
        new THREE.BoxGeometry(
          Math.max(0.05, bevelOuterWidth - bevelWidth * 0.7),
          Math.max(0.05, bevelOuterHeight - bevelWidth * 0.7),
          Math.max(0.012, bevelDepth * 0.45),
        ),
        faceMaterial(color, faceTexture, profile.finishSheen, "panel", profile.grainDirection, input.styleId),
      );
      sticking.position.z = bevelDepth * 0.72;
      sticking.userData = { profiledSticking: true, insideEdgeProfile: profile.insideEdgeProfile };
      frame.add(sticking);
    }
  }

  group.add(frame);
  return applyStyleGrain();
}

export function disposeObject(object: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    // Outline edges are line segments: free their geometry and material too.
    if (!mesh.isMesh && !(child as unknown as { isLine?: boolean }).isLine) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      const mapped = material as THREE.MeshStandardMaterial;
      if (mapped.map) textures.add(mapped.map);
      material.dispose();
    }
  });
  textures.forEach((texture) => texture.dispose());
}

/** Shown on a preview tile whose picture is a flat, near-white image. */
export const BLANK_PHOTO_MESSAGE = "This approved picture is a blank render; re-approve or make a Gemini picture.";

/**
 * True when RGBA pixels are one flat, near-white color: every channel averages 225 or more and the
 * brightness barely varies. A real door picture, even a white one, has shading and grain.
 */
export function isBlankPhotoReading(rgba: ArrayLike<number>): boolean {
  const count = Math.floor(rgba.length / 4);
  if (count === 0) return false;
  const sum = [0, 0, 0];
  let lumSum = 0;
  let lumSquares = 0;
  for (let i = 0; i < count; i += 1) {
    const r = rgba[i * 4]!;
    const g = rgba[i * 4 + 1]!;
    const b = rgba[i * 4 + 2]!;
    sum[0]! += r;
    sum[1]! += g;
    sum[2]! += b;
    const lum = (r + g + b) / 3;
    lumSum += lum;
    lumSquares += lum * lum;
  }
  const mean = lumSum / count;
  const deviation = Math.sqrt(Math.max(0, lumSquares / count - mean * mean));
  return sum.every((channel) => channel / count >= 225) && deviation < 1.5;
}

function textureLooksBlank(texture: THREE.Texture): boolean {
  const image = texture.image as CanvasImageSource & { width?: number; height?: number } | undefined;
  if (!image?.width || !image.height || typeof document === "undefined") return false;
  const probe = document.createElement("canvas");
  probe.width = 32;
  probe.height = 32;
  const context = probe.getContext("2d");
  if (!context) return false;
  context.drawImage(image, 0, 0, 32, 32);
  return isBlankPhotoReading(context.getImageData(0, 0, 32, 32).data);
}

export type LoadSampleTextureOptions = {
  /** Previews only: refuse a flat near-white picture with BLANK_PHOTO_MESSAGE. The Designer never sets this. */
  rejectBlank?: boolean;
  /**
   * Map the whole sample photograph. Preston door fronts use this so the
   * photographed rails, grain, and color stay intact.
   */
  fullPhotograph?: boolean;
};

/** One uncropped copy of a door photograph. Repeat stays at 1 so the frame is not reprinted. */
export function configureFullSamplePhotograph(texture: THREE.Texture): THREE.Texture {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(1, 1);
  texture.offset.set(0, 0);
  texture.anisotropy = texture.anisotropy || 8;
  texture.needsUpdate = true;
  texture.userData = {
    ...texture.userData,
    fullSamplePhotograph: true,
    materialOnlyNoDoorGeometry: false,
  };
  return texture;
}

export function loadSampleTexture(url: string, options: LoadSampleTextureOptions = {}): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    let settled = false;
    const finish = (error?: Error, texture?: THREE.Texture) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (error || !texture) reject(error ?? new Error("Could not load the sample photo for this door."));
      else resolve(texture);
    };
    const timer = window.setTimeout(() => {
      finish(new Error("The sample photo took too long to load for this door."));
    }, 15_000);
    loader.load(
      url,
      (texture) => {
        if (options.fullPhotograph) {
          const full = configureFullSamplePhotograph(texture);
          if (options.rejectBlank && textureLooksBlank(full)) {
            finish(new Error(BLANK_PHOTO_MESSAGE));
            return;
          }
          finish(undefined, full);
          return;
        }
        const cropped = cropAuditSampleToPanelGrain(configureDoorAuditSampleTexture(texture, url));
        if (options.rejectBlank && textureLooksBlank(cropped)) {
          cropped.dispose();
          finish(new Error(BLANK_PHOTO_MESSAGE));
          return;
        }
        finish(undefined, cropped);
      },
      undefined,
      () => finish(new Error("Could not load the sample photo for this door. The image may be blocking a canvas export.")),
    );
  });
}

/**
 * The four-tile preview paints a shaker's Original and Approved AI tiles as the shaker generic image
 * in ONE plain color taken from the photo, not as a cropped patch of the photo tiled over every rail
 * and stile (that tiling printed seams and stripes). Stained wood keeps its grain: Aspen Charcoal,
 * or any style that names a wood species without naming paint.
 */
export function shakerPhotoTileUsesPlainColor(input: Parameters<typeof resolveDoorStyleAppearance>[0] & { woodSpecies?: string | null; finish?: string | null }): boolean {
  const appearance = resolveDoorStyleAppearance(input);
  if (auditDoorKind(appearance.profile) !== "shaker" || appearance.stainedWood) return false;
  return !(input?.woodSpecies ?? "").trim() || isPaintedFinish(input);
}

/** The photo's own color: the average of the same center-panel patch the grain crop cuts, as #rrggbb. */
export function plainColorFromPhotoTexture(texture: THREE.Texture): string {
  const image = texture.image as HTMLCanvasElement | undefined;
  if (!image || typeof image.getContext !== "function") throw new Error("The sample photo color could not be read.");
  return hexFromCanvas(image);
}

export type DoorAuditCapture = {
  capture: (input: DoorAuditRenderInput) => Promise<{
    base64: string;
    width: number;
    height: number;
    /** What this render drew, saved with the run and copied onto the door on Approve. */
    renderConstruction: AuditRenderSnapshot;
  }>;
  dispose: () => void;
};

export function createDoorAuditCapture(): DoorAuditCapture {
  if (typeof document === "undefined") {
    throw new Error("Door renders are captured in the admin browser.");
  }
  const canvas = document.createElement("canvas");
  canvas.width = DOOR_AUDIT_CAPTURE.widthPx;
  canvas.height = DOOR_AUDIT_CAPTURE.heightPx;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  } catch {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true });
  }
  renderer.setPixelRatio(DOOR_AUDIT_CAPTURE.pixelRatio);
  renderer.setSize(DOOR_AUDIT_CAPTURE.widthPx, DOOR_AUDIT_CAPTURE.heightPx, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = DOOR_AUDIT_LIGHTS.exposure;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(DOOR_AUDIT_LIGHTS.background);
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = DOOR_AUDIT_LIGHTS.environment;

  const hemi = new THREE.HemisphereLight(
    DOOR_AUDIT_LIGHTS.hemisphere.sky,
    DOOR_AUDIT_LIGHTS.hemisphere.ground,
    DOOR_AUDIT_LIGHTS.hemisphere.intensity,
  );
  scene.add(hemi);
  const key = new THREE.DirectionalLight(DOOR_AUDIT_LIGHTS.key.color, DOOR_AUDIT_LIGHTS.key.intensity);
  key.position.set(...DOOR_AUDIT_LIGHTS.key.position);
  key.castShadow = false;
  scene.add(key);
  const fill = new THREE.DirectionalLight(DOOR_AUDIT_LIGHTS.fill.color, DOOR_AUDIT_LIGHTS.fill.intensity);
  fill.position.set(...DOOR_AUDIT_LIGHTS.fill.position);
  scene.add(fill);

  const applyLights = (lights: DoorLightRig) => {
    renderer.toneMappingExposure = lights.exposure;
    scene.background = new THREE.Color(lights.background);
    scene.environmentIntensity = lights.environment;
    hemi.color.set(lights.hemisphere.sky);
    hemi.groundColor.set(lights.hemisphere.ground);
    hemi.intensity = lights.hemisphere.intensity;
    key.color.set(lights.key.color);
    key.intensity = lights.key.intensity;
    key.position.set(lights.key.position[0], lights.key.position[1], lights.key.position[2]);
    fill.color.set(lights.fill.color);
    fill.intensity = lights.fill.intensity;
    fill.position.set(lights.fill.position[0], lights.fill.position[1], lights.fill.position[2]);
  };

  const bounds = auditDoorCameraBounds();
  const camera = new THREE.OrthographicCamera(bounds.left, bounds.right, bounds.top, bounds.bottom, bounds.near, bounds.far);
  camera.position.set(...bounds.position);
  camera.lookAt(...bounds.lookAt);

  let current: THREE.Object3D | null = null;

  return {
    async capture(input) {
      if (current) {
        scene.remove(current);
        disposeObject(current);
        current = null;
      }
      const appearance = resolveDoorStyleAppearance(input);
      const lights = doorLightsForFinish(appearance.finishHex, input.renderExposure ?? null);
      applyLights(lights);
      const measurePatch = async (hex: string) => {
        const material = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.02 });
        const patch = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), material);
        patch.position.z = 0.05;
        scene.add(patch);
        renderer.render(scene, camera);
        const measured = hexFromCanvas(renderer.domElement);
        scene.remove(patch);
        material.dispose();
        patch.geometry.dispose();
        return measured;
      };
      const gateInput = {
        baseHex: appearance.finishHex,
        renderHex: input.renderHex,
        threshold: input.colorDeltaEMax ?? null,
        measure: measurePatch,
      };
      // Best effort (previews): paint as close to the picked color as the lights allow, never refuse.
      const gate = input.bestEffortColor ? await runBestEffortColorGate(gateInput) : await runColorGate(gateInput);
      if (gate.status !== "pass" && !input.bestEffortColor) throw new ColorGateBlock(gate);
      const copySamplePhotograph = prestonDoorFrontCopiesSample({
        distributorName: input.distributorName,
        samplePhotoUrl: input.samplePhotoUrl,
      });
      const texture = input.samplePhotoUrl && !input.needsDoorOnlyPhoto
        ? await loadSampleTexture(input.samplePhotoUrl, { fullPhotograph: copySamplePhotograph })
        : null;
      const drawnInput = { ...input, renderHex: gate.hex, color: gate.hex };
      const door = buildAuditDoor(drawnInput, texture);
      const renderConstruction = auditRenderSnapshot(drawnInput, Boolean(texture));
      scene.add(door);
      current = door;
      renderer.render(scene, camera);
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL("image/png");
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      if (!base64 || base64.length < 32) {
        throw new Error("The door render produced an empty image.");
      }
      return {
        base64,
        width: DOOR_AUDIT_CAPTURE.widthPx,
        height: DOOR_AUDIT_CAPTURE.heightPx,
        renderConstruction,
      };
    },
    dispose() {
      if (current) {
        scene.remove(current);
        disposeObject(current);
        current = null;
      }
      environment.texture.dispose();
      environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

/**
 * The snapshot of one audit render: the resolved color, profile and construction
 * buildAuditDoor drew, the photo it textured with, and the parsed description.
 * Pure: the same input always gives the same snapshot.
 */
export function auditRenderSnapshot(
  input: Parameters<typeof buildAuditDoor>[0] & { profileDescription?: string | null },
  texturedWithPhoto: boolean,
): AuditRenderSnapshot {
  if (!input?.doorProfile) throw new Error("A door without a profile has no render snapshot.");
  const appearance = resolveDoorStyleAppearance(input);
  const plan = auditDoorConstruction(appearance.profile);
  const description = (input.profileDescription ?? "").trim();
  return {
    version: AUDIT_RENDER_SNAPSHOT_VERSION,
    styleId: input.styleId != null && Number.isFinite(Number(input.styleId)) ? Number(input.styleId) : null,
    finishHex: appearance.finishHex.toLowerCase(),
    stainedWood: appearance.stainedWood,
    samplePhotoUrl: texturedWithPhoto ? input.samplePhotoUrl ?? null : null,
    profile: auditSnapshotProfile(appearance.profile),
    construction: { ...plan },
    descriptionSpec: description ? parseDoorDescriptionSpec(description) : null,
  };
}

/** Draws one front of a qualifying Designer door with the audit builder. */
export function buildAuditFront(
  front: AuditBuilderFront,
  texture: THREE.Texture | null,
  options: { widthIn: number; heightIn: number; role: AuditDoorRole; glass?: boolean },
): THREE.Group {
  return buildAuditDoorFromAppearance({
    finishHex: front.finishHex,
    stainedWood: front.stainedWood,
    profile: front.profile,
    styleId: front.styleId,
    samplePhotoUrl: front.samplePhotoUrl,
    copySamplePhotograph: front.copySamplePhotograph === true,
  }, texture, {
    size: { widthIn: options.widthIn, heightIn: options.heightIn },
    role: options.role,
    kind: options.glass ? "glass" : front.kindOverride ?? undefined,
    frameIn: { rail: front.spec?.railWidthIn ?? null, stile: front.spec?.stileWidthIn ?? null },
  });
}

const auditSampleTextures = new Map<string, { texture: THREE.Texture | null; waiting: Array<(texture: THREE.Texture) => void>; failed: boolean }>();

/**
 * The audit's own sample texture (loadSampleTexture: center crop of the panel
 * grain), shared by every Designer front of one door. Returns it when loaded;
 * otherwise starts the load, returns null, and calls `onReady` once it arrives.
 */
export function cachedAuditSampleTexture(
  url: string | null,
  onReady?: (texture: THREE.Texture) => void,
  options: { fullPhotograph?: boolean } = {},
): THREE.Texture | null {
  if (!url || typeof window === "undefined" || typeof document === "undefined") return null;
  const key = options.fullPhotograph ? `${url}::full` : url;
  let entry = auditSampleTextures.get(key);
  if (entry?.texture) return entry.texture;
  if (entry?.failed) return null;
  if (!entry) {
    const created = { texture: null as THREE.Texture | null, waiting: [] as Array<(texture: THREE.Texture) => void>, failed: false };
    auditSampleTextures.set(key, created);
    loadSampleTexture(url, { fullPhotograph: options.fullPhotograph === true }).then((texture) => {
      created.texture = texture;
      const waiting = created.waiting.splice(0);
      for (const callback of waiting) callback(texture);
    }).catch(() => {
      created.failed = true;
      created.waiting.length = 0;
    });
    entry = created;
  }
  if (onReady) entry.waiting.push(onReady);
  return null;
}
