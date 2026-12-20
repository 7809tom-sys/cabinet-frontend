import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ThreeDRendererHost } from "@/components/design/threeDRendererHost";
import { ThreeDStartNotice } from "@/components/design/ThreeDStartNotice";
import { useThreeDRendererRecovery } from "@/components/design/useThreeDRendererRecovery";
import type { StudioDesign, StudioKind, StudioWall } from "@/lib/vendorClosetStudio";
import { STUDIO_BASKET_FRAME_HEX, STUDIO_BASKET_LINER_PLACEHOLDER_HEX, STUDIO_CORNER_SHELF_THICKNESS_IN, STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG, studioBasketPlacementsForWall, studioBasketSurface, studioBayAlongWallRange, studioBayCut, studioBayDoorBottomIn, studioBayDoorHeightIn, studioBayFrame, studioBayMountOffsetIn, studioBayOpeningFixedBottom, studioBayOpeningFixedTop, studioBayShelfAlongSpan, studioBays, studioBridgeSeam, studioBridgedCompanionWalls, studioBridgedCorners, studioCanonicalAlongIn, studioCanonicalCornerShelf, studioCanonicalPoint, studioCanonicalTowerFootprint, studioCanonicalTowerOffset, studioCanonicalWallSpan, studioClosetTopIn, studioCompanionTowerTransform, studioCornerShelvesForWall, studioDrawnOmitEnds, studioHangRailAlongSpan, studioHangRailBottomAffIn, studioHardwareFinish, studioMountOffsetIn, studioOmitsCornerUpright, studioPanelHeight, studioPartitionAlongWallIn, studioPartitionDepthIn, studioPullStyle, studioSnapShelfHeight, studioUprightGeometry, studioWallAlongFromCanonicalIn, studioWallLength, studioWallPartitionCodes, studioWidth, type StudioPartitionCode } from "@/lib/vendorClosetStudio";
import { CLOZX_CLEAT_WIDTH_IN, CLOZX_TOE_KICK_DEPTH_IN, CLOZX_TOE_KICK_HEIGHT_IN, clozxFinishHex, clozxFinishSwatchSrc } from "@/lib/clozxCatalog";
import { studioDoorCountForWidth } from "@/lib/clozxStudioRules";
import { createClozxCatalogFront } from "./closetDoorFront";
import { clozxBridgeColorHex, clozxCamBridgeForFinish } from "@/lib/clozxCamBridge";
import { CLOSET_FRAME_PADDING, closetCabinetCorners, closetFitDistance, frameClosetStudioCamera, projectClosetPoint, type ClosetAabb, type ClosetCameraFrame, type ClosetCameraView } from "./closetStudioCamera";
import { STUDIO_DECOR_FABRIC_HEX, STUDIO_DECOR_SHOE_DEPTH_IN, STUDIO_DECOR_SHOE_HEX, studioDecorShoeRest, studioWallDecor, type DecorShoeStyle, type StudioDecorBay } from "@/lib/vendorClosetDecor";

const IN = 1 / 12;
const THICKNESS = 0.75;
const HALL_TREE_HOOK_AFF = (bayOffset: number) => 18 + 28 + bayOffset;
/** Feet. The wall slab's thickness and centre, which the scene has always used. */
export const CLOSET_WALL_SLAB_THICKNESS_FT = 0.14;
export const CLOSET_WALL_SLAB_CENTER_FT = -0.2;
/**
 * Feet. The z a tower's back edge must sit at on every wall. This is the back wall's own value, so
 * the invariant the bug broke is "no wall may float the tower further out than the back wall does".
 */
export const CLOSET_TOWER_BACK_FT = 0;
/** Feet. Tolerance for "against the wall": far under one board thickness. */
export const CLOSET_WALL_GAP_TOLERANCE_FT = 0.02;
function finishMaterials(finish: StudioDesign["finish"]) {
  const face = clozxFinishHex(finish);
  return { face, edge: face, grain: face };
}

function shoeSilhouette(style: DecorShoeStyle) {
  const shape = new THREE.Shape();
  if (style === "cowboy") {
    shape.moveTo(-3.6, 0); shape.lineTo(3.8, 0); shape.lineTo(4.1, 0.8); shape.lineTo(2.3, 1.3);
    shape.lineTo(1.7, 5.6); shape.quadraticCurveTo(0.2, 6.2, -1.4, 5.5); shape.lineTo(-1.7, 1.4);
    shape.lineTo(-3.4, 0.9); shape.closePath();
  } else if (style === "heel") {
    shape.moveTo(-2.6, 1.6); shape.lineTo(-2.2, 0); shape.lineTo(-1.5, 0); shape.lineTo(-1.3, 1.7);
    shape.lineTo(2.6, 0.45); shape.lineTo(3.5, 1.15); shape.lineTo(1.5, 1.9); shape.lineTo(-0.2, 3.3);
    shape.lineTo(-2.3, 2.8); shape.closePath();
  } else if (style === "slipper") {
    shape.moveTo(-3.3, 0); shape.quadraticCurveTo(-3.7, 1.6, -2.1, 2.3); shape.quadraticCurveTo(0.2, 3.1, 2.8, 2.0);
    shape.quadraticCurveTo(3.8, 1.2, 3.4, 0); shape.closePath();
  } else if (style === "dress") {
    shape.moveTo(-3.4, 0); shape.lineTo(3.6, 0); shape.lineTo(3.9, 0.7); shape.lineTo(2.5, 1.35);
    shape.lineTo(0.5, 2.3); shape.lineTo(-1.9, 2.5); shape.lineTo(-3.3, 1.3); shape.closePath();
  } else {
    shape.moveTo(-3.4, 0); shape.lineTo(3.6, 0); shape.lineTo(3.9, 0.85); shape.lineTo(2.6, 1.7);
    shape.lineTo(0.3, 2.6); shape.lineTo(-1.5, 3.1); shape.lineTo(-2.0, 2.2); shape.lineTo(-3.2, 1.3); shape.closePath();
  }
  return shape;
}

function createDecorShoePair(style: DecorShoeStyle, widthIn: number, _heightIn: number, _material: THREE.Material) {
  const group = new THREE.Group();
  const palette: Record<DecorShoeStyle, { upper: number; sole: number; accent: number }> = {
    cowboy: { upper: 0x6b3a22, sole: 0x2b1b12, accent: 0xc4a574 },
    slipper: { upper: 0xd9c7b0, sole: 0x8d7a66, accent: 0xf3ebe1 },
    sneaker: { upper: 0x2f4f78, sole: 0xf2f2f0, accent: 0xd94b3d },
    dress: { upper: 0x1c1c1c, sole: 0x3a2a22, accent: 0x4a4a4a },
    heel: { upper: 0x9b2d3a, sole: 0x2a1518, accent: 0xd4af37 },
  };
  const colors = palette[style];
  const upper = new THREE.MeshStandardMaterial({ color: colors.upper, roughness: 0.55, metalness: 0.04 });
  const sole = new THREE.MeshStandardMaterial({ color: colors.sole, roughness: 0.7, metalness: 0.02 });
  const accent = new THREE.MeshStandardMaterial({ color: colors.accent, roughness: 0.45, metalness: 0.08 });
  const upright = -STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG * Math.PI / 180;
  const addShoe = (side: -1 | 1) => {
    const shoe = new THREE.Group();
    const add = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
      mesh.position.set(x * IN, y * IN, z * IN);
      mesh.castShadow = false; mesh.receiveShadow = false;
      shoe.add(mesh);
    };
    if (style === "cowboy") {
      add(new THREE.Mesh(new THREE.BoxGeometry(3.4 * IN, 0.45 * IN, 1.5 * IN), sole), 0.2, 0.22, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(2.6 * IN, 1.3 * IN, 1.35 * IN), upper), 0.5, 1.05, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(1.5 * IN, 3.4 * IN, 1.3 * IN), upper), -0.7, 2.3, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(1.6 * IN, 0.25 * IN, 1.35 * IN), accent), -0.7, 4.05, 0);
    } else if (style === "heel") {
      add(new THREE.Mesh(new THREE.BoxGeometry(3.4 * IN, 0.28 * IN, 1.15 * IN), sole), 0.35, 1.15, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(2.5 * IN, 1.15 * IN, 1.1 * IN), upper), 0.55, 1.8, 0);
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.14 * IN, 0.2 * IN, 2.2 * IN, 8), accent), -1.25, 1.1, 0);
    } else if (style === "slipper") {
      add(new THREE.Mesh(new THREE.BoxGeometry(3.3 * IN, 0.35 * IN, 1.4 * IN), sole), 0, 0.18, 0);
      add(new THREE.Mesh(new THREE.SphereGeometry(1.15 * IN, 12, 10), upper), 0.15, 0.95, 0);
    } else if (style === "dress") {
      add(new THREE.Mesh(new THREE.BoxGeometry(3.6 * IN, 0.35 * IN, 1.25 * IN), sole), 0.15, 0.18, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(2.9 * IN, 1.35 * IN, 1.2 * IN), upper), 0.3, 1.05, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(0.85 * IN, 0.95 * IN, 1.15 * IN), upper), -1.3, 0.85, 0);
    } else {
      add(new THREE.Mesh(new THREE.BoxGeometry(3.6 * IN, 0.55 * IN, 1.45 * IN), sole), 0.1, 0.28, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(2.8 * IN, 1.55 * IN, 1.35 * IN), upper), 0.25, 1.3, 0);
      add(new THREE.Mesh(new THREE.BoxGeometry(1.0 * IN, 1.05 * IN, 1.2 * IN), accent), -1.2, 1.7, 0);
    }
    shoe.rotation.x = upright;
    shoe.position.set(side * Math.min(1.2, widthIn * 0.18) * IN, 0.15 * IN, 0);
    group.add(shoe);
  };
  addShoe(-1);
  addShoe(1);
  group.userData = { realisticShoePair: true, shoeStyle: style };
  return group;
}

function addPantryProp(parent: THREE.Object3D, kind: "can" | "box" | "coffee" | "slowcooker", xIn: number, yIn: number, zIn: number) {
  const group = new THREE.Group();
  if (kind === "can") {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * IN, 1.3 * IN, 4.2 * IN, 16), new THREE.MeshStandardMaterial({ color: 0xc45c3e, roughness: 0.45, metalness: 0.2 }));
    can.position.y = 2.1 * IN;
    group.add(can);
  } else if (kind === "box") {
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.2 * IN, 5.4 * IN, 2.4 * IN), new THREE.MeshStandardMaterial({ color: 0xd8b15a, roughness: 0.7 }));
    box.position.y = 2.7 * IN;
    group.add(box);
  } else if (kind === "coffee") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.5 * IN, 8 * IN, 6 * IN), new THREE.MeshStandardMaterial({ color: 0x2c2c2c, roughness: 0.4 }));
    body.position.y = 4 * IN;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.8 * IN, 2 * IN, 3.2 * IN, 14), new THREE.MeshStandardMaterial({ color: 0x8aa0a8, roughness: 0.2, metalness: 0.3 }));
    pot.position.set(0, 2.2 * IN, 2.4 * IN);
    group.add(body, pot);
  } else {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(4.2 * IN, 4.4 * IN, 5.2 * IN, 18), new THREE.MeshStandardMaterial({ color: 0x4d5a52, roughness: 0.35, metalness: 0.15 }));
    pot.position.y = 2.6 * IN;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(4.3 * IN, 4.3 * IN, 0.5 * IN, 18), new THREE.MeshStandardMaterial({ color: 0x2f3833, roughness: 0.3 }));
    lid.position.y = 5.3 * IN;
    group.add(pot, lid);
  }
  group.position.set(xIn * IN, yIn * IN, zIn * IN);
  group.userData = { pantryProp: true, pantryKind: kind, decorOnly: true };
  parent.add(group);
  return group;
}

function woodTexture(finish: StudioDesign["finish"]) {
  const texture = new THREE.TextureLoader().load(clozxFinishSwatchSrc(finish));
  texture.colorSpace = THREE.SRGBColorSpace; texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4; return texture;
}

/** Scene units are feet (`IN = 1/12`). Quest H-channel Bridge is a slim ~1/4" cap over a 3/4" shelf seam. */
export const CLOSET_BRIDGE_INNER_HEIGHT_IN = 0.75;
export const CLOSET_BRIDGE_FLANGE_IN = 0.06;
export const CLOSET_BRIDGE_OUTER_HEIGHT_IN = CLOSET_BRIDGE_INNER_HEIGHT_IN + CLOSET_BRIDGE_FLANGE_IN * 2;
export const CLOSET_BRIDGE_LIP_IN = 0.25;
export const CLOSET_BRIDGE_WEB_IN = 0.08;
export const CLOSET_BRIDGE_WIDTH_IN = CLOSET_BRIDGE_LIP_IN * 2 + CLOSET_BRIDGE_WEB_IN;

/** Extruded H-channel: two 3/4" shelf pockets joined by a center web, length along +X. */
function createBridgeHChannelGeometry(lengthIn: number) {
  const shape = new THREE.Shape();
  const outer = (CLOSET_BRIDGE_WIDTH_IN / 2) * IN;
  const web = (CLOSET_BRIDGE_WEB_IN / 2) * IN;
  const pocket = (CLOSET_BRIDGE_INNER_HEIGHT_IN / 2) * IN;
  const flange = CLOSET_BRIDGE_FLANGE_IN * IN;
  shape.moveTo(-outer, -pocket - flange);
  shape.lineTo(outer, -pocket - flange);
  shape.lineTo(outer, -pocket);
  shape.lineTo(web, -pocket);
  shape.lineTo(web, pocket);
  shape.lineTo(outer, pocket);
  shape.lineTo(outer, pocket + flange);
  shape.lineTo(-outer, pocket + flange);
  shape.lineTo(-outer, pocket);
  shape.lineTo(-web, pocket);
  shape.lineTo(-web, -pocket);
  shape.lineTo(-outer, -pocket);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: lengthIn * IN, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, -lengthIn * IN / 2);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

/**
 * Writes where the cabinet actually lands in normalized device coordinates, straight from the live
 * camera and the cabinet box. Tests read these to prove the model stays centered in every wall view
 * without relying on brittle pixel comparisons of a WebGL canvas.
 */
function publishModelBounds(canvas: HTMLCanvasElement, box: ClosetAabb, frame: ClosetCameraFrame, aspect: number) {
  const projected = closetCabinetCorners(box).map((corner) => projectClosetPoint(corner, frame, aspect));
  const xs = projected.map((point) => point.x);
  const ys = projected.map((point) => point.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const round = (value: number) => Math.round(value * 1000) / 1000;
  canvas.dataset.modelCenterX = String(round((minX + maxX) / 2));
  canvas.dataset.modelCenterY = String(round((minY + maxY) / 2));
  canvas.dataset.modelWidth = String(round(maxX - minX));
  canvas.dataset.modelHeight = String(round(maxY - minY));
  canvas.dataset.modelMarginLeft = String(round(minX + 1));
  canvas.dataset.modelMarginRight = String(round(1 - maxX));
  canvas.dataset.cameraDistance = String(round(frame.distance));
}

/** This scene is completely independent of InteractiveRoom3D and kitchen/Wall Builder geometry. */
export function VendorClosetScene({ design, selectedBay, selectedPartition = null, selectedCornerId = null, partToPlace, basketToPlace = null, cameraView = "angle", fitToken = 0, decor = true, onSelectBay, onSelectPartition, onPlace, onPlaceBasket, onMoveShelf, onMovePartition, onSplitBay, onDropPartition, onError }: {
  design: StudioDesign;
  selectedBay: number;
  selectedPartition?: number | null;
  selectedCornerId?: string | null;
  partToPlace: StudioKind | null;
  basketToPlace?: string | null;
  cameraView?: ClosetCameraView;
  /** Presentation-only clothes and shoes; never parts, so never in the material reference. */
  decor?: boolean;
  /** Bump to refit the tower after a view change or a Fit click. */
  fitToken?: number;
  onSelectBay: (bayIndex: number) => void;
  onSelectPartition?: (partitionIndex: number | null) => void;
  onPlace: (bayIndex: number, bottomIn: number, kind: StudioKind) => void;
  onPlaceBasket?: (bayIndex: number, bottomIn: number, sku: string) => void;
  /** Dragging a shelf in the drawing reports its new ¼-in height. */
  onMoveShelf?: (bayIndex: number, itemId: string, bottomIn: number) => void;
  onMovePartition?: (partitionIndex: number, alongWallIn: number, stepIn: 1 | 3) => void;
  onSplitBay?: (bayIndex: number, alongBayIn: number, stepIn: 1 | 3) => void;
  onDropPartition?: (alongWallIn: number, stepIn: 1 | 3, partitionCode?: StudioPartitionCode) => void;
  onError: (message: string) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onSelectBay, onSelectPartition, onPlace, onPlaceBasket, onMoveShelf, onMovePartition, onSplitBay, onDropPartition, onError, partToPlace, basketToPlace });
  handlers.current = { onSelectBay, onSelectPartition, onPlace, onPlaceBasket, onMoveShelf, onMovePartition, onSplitBay, onDropPartition, onError, partToPlace, basketToPlace };
  const viewRef = useRef(cameraView);
  viewRef.current = cameraView;
  /** Decor visibility is a live ref so the toggle never re-runs the scene effect (no rebuild). */
  const decorRef = useRef(decor);
  decorRef.current = decor;
  const decorGroupsRef = useRef<THREE.Group[]>([]);
  const decorVisible = decorRef.current;
  const reframeRef = useRef<() => void>(() => {});
  const readoutRef = useRef<HTMLDivElement>(null);
  /** One renderer for the life of the closet view; design edits rebuild only the scene. */
  const rendererHostRef = useRef<ThreeDRendererHost | null>(null);
  const closetStart = useThreeDRendererRecovery(rendererHostRef, { surface: "closet" });
  const startRunning = closetStart.status === "running";
  useEffect(() => {
    const host = mount.current;
    if (!host || !startRunning) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#e9e5db");
    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 130);
    const visibleCornerShelves = studioCornerShelvesForWall(design);
    const bridgedCorners = studioBridgedCorners(design).filter((corner) => corner.wallIds.includes(design.wall));
    const companionWalls = studioBridgedCompanionWalls(design, design.wall);
    const hasCornerPlanning = visibleCornerShelves.length > 0 || bridgedCorners.length > 0;
    const towerWidth = studioWidth(design) * IN;
    const w = hasCornerPlanning ? design.wallWidthIn * IN : towerWidth;
    const roomDepth = hasCornerPlanning ? design.roomDepthIn * IN : Math.max(4, 14 * IN + 3);
    rendererHostRef.current ??= new ThreeDRendererHost();
    const renderer = rendererHostRef.current.ensureMounted(host);
    if (!renderer) {
      closetStart.startFailed();
      return;
    }
    closetStart.started();
    const detachContextRecovery = closetStart.attach(renderer);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.6;
    renderer.domElement.dataset.testid = "vendor-closet-canvas";
    // setSize(..., false) leaves CSS sizing to us; without this the canvas lays out at pixelRatio-scaled size and shows only a zoomed top-left corner on HiDPI screens.
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    renderer.domElement.setAttribute("aria-label", "Interactive vendor closet scene: drag a part into a tower, or choose a part and tap a tower");
    renderer.domElement.tabIndex = 0;
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.zoomToCursor = false;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = 0.35;
    controls.minDistance = 1.4;
    controls.maxDistance = 40;
    controls.target.set(w / 2, 3.6, 0.6);

    scene.add(new THREE.HemisphereLight(0xfff6e8, 0xa9a2a0, 2.1));
    const windowLight = new THREE.DirectionalLight(0xfff5df, 3.9);
    windowLight.position.set(w / 2 + 1, 9, 7);
    windowLight.castShadow = false;
    scene.add(windowLight);
    const fill = new THREE.DirectionalLight(0xfff6e8, 1.15);
    fill.position.set(-2, 4, -5); scene.add(fill);
    const room = new THREE.Group(); scene.add(room);
    const oak = new THREE.MeshStandardMaterial({ color: 0xb69a77, roughness: 0.78 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(Math.max(6, w + 2), 0.13, Math.max(5, roomDepth)), oak);
    floor.position.set(w / 2, -0.1, 1.6); floor.receiveShadow = false; room.add(floor);
    const seamMaterial = new THREE.LineBasicMaterial({ color: 0x967d62, transparent: true, opacity: 0.35 });
    for (let z = -0.4; z <= 4.4; z += 0.44) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1, -0.033, z), new THREE.Vector3(w + 1, -0.033, z)]), seamMaterial); room.add(line);
    }
    const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xe7e0d4, roughness: 0.95, transparent: true, opacity: 1 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(Math.max(4, w + 2), Math.max(6, studioPanelHeight(design) * IN + 1.1), CLOSET_WALL_SLAB_THICKNESS_FT), wallMaterial);
    wall.position.set(w / 2, (studioPanelHeight(design) * IN + 1.1) / 2, CLOSET_WALL_SLAB_CENTER_FT); wall.receiveShadow = false; room.add(wall);
    const baseboard = new THREE.Mesh(new THREE.BoxGeometry(Math.max(4, w + 2), 0.23, 0.11), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }));
    baseboard.position.set(w / 2, 0.12, -0.08); baseboard.receiveShadow = false; room.add(baseboard);
    const palette = finishMaterials(design.finish);
    const texture = woodTexture(design.finish);
    const boardMat = new THREE.MeshPhysicalMaterial({ color: palette.face, map: texture, roughness: 0.65, metalness: 0.02, clearcoat: 0.09, clearcoatRoughness: 0.65 });
    const edgeMat = new THREE.MeshStandardMaterial({ color: palette.edge, roughness: 0.75 });
    const hardwareFinish = studioHardwareFinish(design);
    const metalLook = hardwareFinish === "Polished Chrome"
      ? { color: 0xf4f6f8, metalness: 1, roughness: 0.06 }
      : hardwareFinish === "Matte Black"
        ? { color: 0x1a1a1a, metalness: 0.72, roughness: 0.46 }
        : { color: 0xc4bfb6, metalness: 0.88, roughness: 0.34 };
    const metalMat = new THREE.MeshStandardMaterial({ ...metalLook });
    metalMat.userData = { hardwareFinish, closetHardwareMetal: true };
    const shoeMat = new THREE.MeshPhysicalMaterial({ color: palette.face, map: texture, roughness: 0.72 });
    const shakerMaterials: THREE.Material[] = [];
    const brass = new THREE.MeshStandardMaterial({ color: 0xb9a37b, metalness: 0.7, roughness: 0.33 });
    const basketLinerMat = new THREE.MeshStandardMaterial({ color: STUDIO_BASKET_LINER_PLACEHOLDER_HEX, roughness: 0.9, metalness: 0, transparent: false, opacity: 1, depthWrite: true });
    const basketFrameMat = new THREE.MeshStandardMaterial({ color: STUDIO_BASKET_FRAME_HEX, roughness: 0.42, metalness: 0.55, transparent: false, opacity: 1, depthWrite: true });
    const hintMat = new THREE.MeshBasicMaterial({ color: 0xb19056, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const parts = new THREE.Group(); scene.add(parts);
    // Every wall is built in the same canonical frame: the run lies along +X with its board face
    // toward the camera. `activeTowerParts` is the active wall; `companion` holds the neighbouring
    // wall towers that a bridged 90° corner brings into view.
    const activeTowerParts = new THREE.Group(); parts.add(activeTowerParts);
    const companion = new THREE.Group(); parts.add(companion);
    const bridgeGroup = new THREE.Group(); parts.add(bridgeGroup);
    const bridgeColors = clozxCamBridgeForFinish(design.finish);
    const bridgeMat = new THREE.MeshStandardMaterial({ color: clozxBridgeColorHex(bridgeColors.bridgeColor), roughness: 0.28, metalness: 0.48 });
    bridgeMat.userData = { clozxBridgeFinish: true, bridgeColor: bridgeColors.bridgeColor, camColor: bridgeColors.camColor };
    const targets: THREE.Mesh[] = [];
    const box = (width: number, height: number, depth: number, x: number, y: number, z: number, mat: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width * IN, height * IN, depth * IN), mat);
      mesh.position.set(x * IN, y * IN, z * IN);
      mesh.castShadow = false; mesh.receiveShadow = false; activeTowerParts.add(mesh); return mesh;
    };
    const panelHeight = studioPanelHeight(design);
    const depth = studioPartitionDepthIn(design);
    const pantryMode = design.mode === "pantry";
    const wallCodes = studioWallPartitionCodes(design, design.wall);
    const decorVisibleNow = decorVisible && !pantryMode;
    // Decoration is built from a handful of shared geometries and materials, created once per scene
    // render, so adding clothes never allocates a material per garment and never rebuilds the scene.
    const decorFabric = STUDIO_DECOR_FABRIC_HEX.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.94, metalness: 0 }));
    const decorShoe = ["#6b3f2a", "#d8cfc3", "#2c4a6e", "#1c1c1c", "#8d3030", "#c4a574"].map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0.05 }));
    /**
     * One silhouette per garment type, built once per scene and reused by every hanger. The outline
     * includes sleeve bumps and a tapered body, which reads as clothing from the front and from an
     * angle, unlike a plain box. Because the geometry is shared, thirty garments cost four shapes.
     */
    const garmentGeometry = (kind: "shirt" | "dress" | "coat" | "trouser") => {
      const shape = new THREE.Shape();
      if (kind === "trouser") {
        // Waistband plus two legs with a gap; one unit tall, one unit wide.
        shape.moveTo(-0.42, 1); shape.lineTo(0.42, 1); shape.lineTo(0.42, 0.93);
        shape.lineTo(0.15, 0.93); shape.lineTo(0.11, 0); shape.lineTo(-0.11, 0);
        shape.lineTo(-0.15, 0.93); shape.lineTo(-0.42, 0.93); shape.lineTo(-0.42, 1);
        return new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false, curveSegments: 4 });
      }
      // Shoulder line, a sleeve bump out to each side, then a body that flares for a dress/coat.
      const flare = kind === "shirt" ? 0.42 : 0.5;
      shape.moveTo(-0.26, 1);
      shape.lineTo(0.26, 1);          // neckline / shoulders
      shape.lineTo(0.5, 0.9);         // right shoulder point
      shape.lineTo(0.72, 0.62);       // right sleeve
      shape.lineTo(0.56, 0.56);
      shape.lineTo(flare, 0.8);       // body under the arm
      shape.lineTo(flare, 0);         // hem
      shape.lineTo(-flare, 0);
      shape.lineTo(-flare, 0.8);
      shape.lineTo(-0.56, 0.56);
      shape.lineTo(-0.72, 0.62);      // left sleeve
      shape.lineTo(-0.5, 0.9);
      shape.lineTo(-0.26, 1);
      return new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false, curveSegments: 4 });
    };
    const garmentGeometries: Record<"shirt" | "dress" | "coat" | "trouser", THREE.BufferGeometry> = {
      shirt: garmentGeometry("shirt"), dress: garmentGeometry("dress"), coat: garmentGeometry("coat"), trouser: garmentGeometry("trouser"),
    };
    const hangerBarGeometry = new THREE.BoxGeometry(1, 1, 1);
    const hangerHookGeometry = new THREE.CylinderGeometry(0.012, 0.012, 1, 6);
    const decorMaterialList = [...decorFabric, ...decorShoe];
    /**
     * The shoe-shelf group built for each bay, keyed by bay id, in bay order. Decor shoes are added
     * *inside* the matching group so they inherit that shelf's elevation, mount offset and pitch.
     */
    const shoeShelfGroups = new Map<string, { bottomIn: number; group: THREE.Group; decorGroup?: THREE.Group }[]>();
    /** Clothes, folded stacks and shoes for one bay: presentation only, never a part or a price. */
    const renderBayDecor = (bayId: string, bayIndex: number, bayLeftIn: number, bayWidthIn: number) => {
      const decorBay: StudioDecorBay | undefined = decorByBay.get(bayId);
      if (!decorBay || design.mode === "pantry") return;
      const group = new THREE.Group();
      group.userData = { decorOnly: true, notInMaterialReference: true, bayId };
      group.visible = decorVisible;
      const bayHangOffsetIn = studioBayMountOffsetIn(design, bayIndex, design.wall);
      decorBay.hangers.forEach((hanger, hangerIndex) => {
        const dropIn = hanger.kind === "dress" ? 50 : hanger.kind === "coat" ? 44 : hanger.kind === "trouser" ? 34 : 28;
        // Hanging clothes overlap on the rod, exactly like a real closet, so each garment is drawn
        // wider than its pitch. That is what turns a row of ribbons into a rail of clothes. A small
        // deterministic hem variation stops neighbouring pieces merging into one block.
        const bodyWidth = hanger.kind === "dress" || hanger.kind === "coat" ? 10 : hanger.kind === "trouser" ? 6 : 8;
        const hemVarianceIn = ((hangerIndex * 7) % 5) - 2;
        const body = new THREE.Mesh(garmentGeometries[hanger.kind], decorFabric[(bayIndex + hanger.kind.length) % decorFabric.length]);
        body.scale.set(bodyWidth * IN, (dropIn + hemVarianceIn) * IN, 1);
        body.position.set((bayLeftIn + hanger.leftIn + hanger.widthIn / 2) * IN, (hanger.rodBottomIn + bayHangOffsetIn - dropIn) * IN, depth * 0.58 * IN - (hangerIndex % 3) * 0.02);
        body.castShadow = false; body.receiveShadow = false;
        body.userData = { decorKind: "hanger", hangerKind: hanger.kind, silhouette: true };
        group.add(body);
        // Hanger bar and hook, so the garment reads as hanging rather than floating.
        const bar = new THREE.Mesh(hangerBarGeometry, metalMat);
        bar.scale.set(Math.min(bodyWidth, 12) * IN, 0.05, 0.05);
        bar.position.set((bayLeftIn + hanger.leftIn + hanger.widthIn / 2) * IN, (hanger.rodBottomIn + bayHangOffsetIn - 0.15) * IN, depth * 0.58 * IN);
        group.add(bar);
        const hook = new THREE.Mesh(hangerHookGeometry, metalMat);
        hook.scale.set(1, 1.1 * IN, 1);
        hook.position.set((bayLeftIn + hanger.leftIn + hanger.widthIn / 2) * IN, (hanger.rodBottomIn + bayHangOffsetIn + 0.45) * IN, depth * 0.58 * IN);
        group.add(hook);
      });
      for (const stack of decorBay.folded) {
        for (let layer = 0; layer < stack.stackIn; layer += 1) {
          const piece = new THREE.Mesh(hangerBarGeometry, decorFabric[(stack.hueIndex + layer) % decorFabric.length]);
          piece.scale.set(stack.widthIn * IN, 1.1 * IN, 9 * IN);
          piece.position.set((bayLeftIn + stack.leftIn + stack.widthIn / 2) * IN, (stack.shelfBottomIn + 0.75 + 1.1 * (layer + 0.5) + layer * 0.12 + bayHangOffsetIn) * IN, 7.6 * IN);
          piece.castShadow = false; piece.receiveShadow = false;
          piece.userData = { decorKind: "folded" };
          group.add(piece);
        }
      }
      for (const shoe of decorBay.shoes) {
        // Shoes ride the shelf that was built for them: the shelf group already sits at the
        // organizer's own elevation, is pitched to the illustrative board angle, and carries the
        // hanging-mount offset. Parenting here means the pair follows the shelf for any position,
        // and inherits the board's tilt, instead of floating at a height of its own.
        const shelf = shoeShelfGroups.get(bayId)?.find((candidate) => Math.abs(candidate.bottomIn - shoe.shelfBottomIn) < 0.001);
        if (!shelf) continue;
        if (!shelf.decorGroup) {
          const decorGroup = new THREE.Group();
          decorGroup.userData = { decorOnly: true, notInMaterialReference: true, bayId, decorKind: "shoe" };
          decorGroup.visible = decorVisible;
          shelf.group.add(decorGroup);
          shelf.decorGroup = decorGroup;
          decorGroups.push(decorGroup);
        }
        for (const pair of [0, 1]) {
          const rest = studioDecorShoeRest(shoe, bayWidthIn, pair);
          const piece = createDecorShoePair(shoe.style ?? "sneaker", shoe.widthIn, shoe.heightIn, decorShoe[shoe.hueIndex % decorShoe.length]);
          piece.position.set(rest.offsetFromBayCenterIn * IN, rest.aboveShelfBottomIn * IN, -rest.behindFrontEdgeIn * IN);
          piece.userData = { ...piece.userData, decorKind: "shoe", decorOnly: true, shelfBottomIn: shoe.shelfBottomIn, illustrativePitchDeg: rest.pitchDeg, restsOnShoeShelf: true, shoeStyle: shoe.style };
          shelf.decorGroup.add(piece);
        }
      }
      activeTowerParts.add(group);
      decorGroups.push(group);
    };
    const decorByBay = new Map<string, StudioDecorBay>(studioWallDecor(design, design.wall).map((bay) => [bay.bayId, bay]));
    /** Decor groups this scene built; the toggle effect below only flips their visibility. */
    const decorGroups: THREE.Group[] = [];
    decorGroupsRef.current = decorGroups;
    let cursor = 0;
    const runOffsetX = studioCanonicalTowerOffset(design, design.wall).x;
    const localAlong = (alongIn: number) => studioCanonicalAlongIn(design, design.wall, alongIn) - runOffsetX;
    const omitWallStart = studioOmitsCornerUpright(design, design.wall, "start");
    const omitWallEnd = studioOmitsCornerUpright(design, design.wall, "end");
    const { omitFirst: omitStartUpright, omitLast: omitEndUpright } = studioDrawnOmitEnds(design, design.wall);
    const panelY = panelHeight / 2 + studioMountOffsetIn(design);
    for (let index = 0; index < design.bays.length; index++) {
      const bay = design.bays[index];
      const range = studioBayAlongWallRange(design, design.wall, index);
      const bayLeftAlong = range?.startIn ?? 0;
      const bayRightAlong = range?.endIn ?? bay.widthIn;
      const bayLeftIn = Math.min(localAlong(bayLeftAlong), localAlong(bayRightAlong));
      const cx = (localAlong(bayLeftAlong) + localAlong(bayRightAlong)) / 2;
      const shelfSpan = studioBayShelfAlongSpan(design, design.wall, index);
      const shelfStartLocal = localAlong(shelfSpan?.startIn ?? bayLeftAlong);
      const shelfEndLocal = localAlong(shelfSpan?.endIn ?? bayRightAlong);
      const shelfWidth = shelfSpan?.widthIn ?? bay.widthIn;
      const shelfMid = (shelfStartLocal + shelfEndLocal) / 2;
      const bayFrame = studioBayFrame(design, index, design.wall);
      const bayOffset = studioBayMountOffsetIn(design, index, design.wall);
      const bayFixedBottom = studioBayOpeningFixedBottom(design, index, design.wall);
      const bayFixedTop = studioBayOpeningFixedTop(design, index, design.wall);
      if (!(index === 0 && omitWallStart)) {
        const startAlong = studioPartitionAlongWallIn(design, design.wall, index) ?? bayLeftAlong - 0.75;
        const upright = studioUprightGeometry(design, index, design.wall);
        box(0.75, upright.heightIn, depth, localAlong(startAlong + 0.375), upright.bottomAffIn + upright.heightIn / 2, depth / 2, boardMat);
      }
      box(shelfWidth, 0.75, depth, shelfMid, bayFixedBottom + 0.375 + bayOffset, depth / 2, boardMat);
      box(shelfWidth, 0.75, depth, shelfMid, bayFixedTop + 0.375 + bayOffset, depth / 2, boardMat);
      // Field-cut authority covers straight fixed/adjustable shelves only; no shortened cleat is implied.
      if (!studioBayCut(bay)) {
        const cleat = box(bay.widthIn, 5.5, 0.75, cx, bayFrame.heightIn - 3 + bayOffset, -0.14, edgeMat);
        cleat.userData = { realSkuReference: true, hardwareShapeIllustrative: true };
      }
      for (const item of bay.items) {
        const bottom = item.bottomIn + bayOffset;
        if (item.kind === "shelf") box(shelfWidth, 0.75, depth, shelfMid, bottom + 0.375, depth / 2, boardMat);
        else if (item.kind === "shoe") {
          // The front low edge stays at the selected elevation. This owner-approved pitch is illustrative, not a supplier fit/attachment claim.
          const shoeDepth = depth * 0.94;
          const shoePitchRad = STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG * Math.PI / 180;
          const shoeGroup = new THREE.Group();
          shoeGroup.position.set(cx * IN, bottom * IN, depth * IN);
          shoeGroup.rotation.x = shoePitchRad;
          shoeGroup.userData = { illustrativePitchDeg: STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG, sourcedShelfThicknessIn: 0.75, supplierFitToVerify: true };

          const shoeWidthIn = Math.max(1, bay.widthIn - 0.4);
          const shoeBoard = new THREE.Mesh(new THREE.BoxGeometry(shoeWidthIn * IN, 0.75 * IN, shoeDepth * IN), shoeMat);
          shoeBoard.position.set(0, 0.375 * IN, -shoeDepth / 2 * IN);
          shoeBoard.castShadow = false; shoeBoard.receiveShadow = false;
          shoeBoard.userData = { illustrativePitchDeg: STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG, sourcedShelfThicknessIn: 0.75, visualGeometryIllustrative: true };
          shoeGroup.add(shoeBoard);

          const shoeFence = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.6, shoeWidthIn - 0.4) * IN, 0.16 * IN, 0.16 * IN), metalMat);
          shoeFence.position.set(0, (0.75 + 0.08) * IN, -0.5 * IN);
          shoeFence.castShadow = false; shoeFence.receiveShadow = false;
          shoeFence.userData = { illustrativePitchDeg: STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG, fenceGeometryIllustrative: true };
          shoeGroup.add(shoeFence);
          activeTowerParts.add(shoeGroup);
          // Registered so this bay's decor shoes can ride the very shelf they belong to.
          const shelves = shoeShelfGroups.get(bay.id) ?? [];
          shelves.push({ bottomIn: item.bottomIn, group: shoeGroup });
          shoeShelfGroups.set(bay.id, shelves);
        } else if (item.kind === "drawer") {
          const faceWidth = bay.widthIn - 0.3;
          const faceHeight = 5;
          const front = createClozxCatalogFront(faceWidth, faceHeight, palette.face, design.doorStyle, "drawer");
          front.position.set(cx * IN, (bottom + faceHeight / 2) * IN, (depth - 0.25) * IN);
          front.userData = { ...front.userData, sourcedStyle: "Small Slab Drawer Front", exactFaceMeasurementsIllustrative: true, closetGrain: "horizontal" };
          front.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              const materials = Array.isArray(child.material) ? child.material : [child.material];
              for (const material of materials) if (!shakerMaterials.includes(material)) shakerMaterials.push(material);
            }
          });
          activeTowerParts.add(front);
          if (studioPullStyle(design) !== "handleless") {
            const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, Math.min(4.2, faceWidth * 0.42) * IN, 12), metalMat);
            pull.rotation.z = Math.PI / 2;
            pull.position.set(cx * IN, (bottom + faceHeight / 2) * IN, (depth + 0.15) * IN);
            pull.userData = { closetPull: true, hardwareFinish, illustrativePull: true };
            activeTowerParts.add(pull);
          }
        } else {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, bay.widthIn * IN, 18), metalMat);
          rod.rotation.z = Math.PI / 2; rod.position.set(cx * IN, bottom * IN, depth * 0.58 * IN);
          rod.userData = { illustrativeDiameter: true, hardwareFinish, closetRod: true }; activeTowerParts.add(rod);
          for (const side of [-1, 1] as const) {
            const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 14), metalMat);
            bracket.rotation.z = Math.PI / 2;
            bracket.position.set((cx + side * (bay.widthIn / 2 - 0.2)) * IN, bottom * IN, depth * 0.58 * IN);
            bracket.userData = { closetRodBracket: true, hardwareFinish };
            activeTowerParts.add(bracket);
          }
        }
      }
      if (!bay.doors) renderBayDecor(bay.id, index, bayLeftIn, bay.widthIn);
      for (const placement of studioBasketPlacementsForWall(design).filter((basket) => basket.bayId === bay.id)) {
        // Solid fabric liner. The catalog has no liner photo or color (Chrome is the frame finish only). This box is still the conservative visual envelope, not sourced rail, slide, travel, door, or mounting geometry.
        const surface = studioBasketSurface(placement.sku);
        const basketMesh = new THREE.Mesh(new THREE.BoxGeometry(placement.nominalWidthIn * IN, placement.nominalHeightIn * IN, placement.nominalDepthIn * IN), basketLinerMat);
        basketMesh.position.set(cx * IN, (placement.bottomIn + placement.nominalHeightIn / 2) * IN, (placement.nominalDepthIn / 2) * IN);
        basketMesh.castShadow = false; basketMesh.receiveShadow = false;
        const lip = new THREE.Mesh(new THREE.BoxGeometry(placement.nominalWidthIn * IN, 0.15 * IN, placement.nominalDepthIn * IN), basketFrameMat);
        lip.position.y = (placement.nominalHeightIn / 2 - 0.075) * IN;
        basketMesh.add(lip);
        basketMesh.userData = { basketVisualPlanningEnvelope: true, opaqueLiner: true, linerPlaceholder: true, linerColor: surface.fabricHex, frameColor: surface.frameHex, sku: placement.sku, wallId: placement.wallId, bayId: placement.bayId, nominalWidthIn: placement.nominalWidthIn, nominalHeightIn: placement.nominalHeightIn, nominalDepthIn: placement.nominalDepthIn, supplierRailAndClearanceToVerify: true };
        activeTowerParts.add(basketMesh);
      }
      if (bay.doors) {
        const doorCount = studioDoorCountForWidth(bay.widthIn);
        const doorHeight = Math.max(8, studioBayDoorHeightIn(design, bay, index) - 0.2);
        const doorBottom = studioBayDoorBottomIn(design, bay, index);
        const gap = doorCount === 2 ? 0.35 : 0.12;
        const doorWidth = (bay.widthIn - 0.2 - gap * (doorCount - 1)) / doorCount;
        for (let doorIndex = 0; doorIndex < doorCount; doorIndex++) {
          const door = createClozxCatalogFront(doorWidth, doorHeight, palette.face, design.doorStyle, "door");
          const doorX = bayLeftIn + doorWidth / 2 + doorIndex * (doorWidth + gap);
          door.position.set(doorX * IN, (doorBottom + doorHeight / 2 + bayOffset) * IN, (depth + 0.4) * IN);
          door.userData = { ...door.userData, closetDoor: true, doorCount, hinge: doorCount === 1 ? (bay.doorHinge ?? "left") : (doorIndex === 0 ? "left" : "right"), closetGrain: "vertical", doorHeightIn: doorHeight, doorBottomIn: doorBottom };
          activeTowerParts.add(door);
          if (studioPullStyle(design) !== "handleless") {
            const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, Math.min(5.6, Math.max(3.6, doorHeight * 0.18)) * IN, 14), metalMat);
            const pullX = doorCount === 1
              ? doorX + ((bay.doorHinge ?? "left") === "left" ? doorWidth * 0.32 : -doorWidth * 0.32)
              : doorX + (doorIndex === 0 ? doorWidth * 0.28 : -doorWidth * 0.28);
            pull.position.set(pullX * IN, (doorBottom + doorHeight / 2 + bayOffset) * IN, (depth + 0.9) * IN);
            pull.userData = { closetPull: true, closetDoorPull: true, hardwareFinish };
            activeTowerParts.add(pull);
            for (const post of [-1.5, 1.5] as const) {
              const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6 * IN, 10), metalMat);
              stem.rotation.x = Math.PI / 2;
              stem.position.set(pullX * IN, (doorBottom + doorHeight / 2 + bayOffset + post) * IN, (depth + 0.64) * IN);
              stem.userData = { closetDoorPull: true };
              activeTowerParts.add(stem);
            }
          }
        }
      }
      if (bay.layoutRole === "hallTree") {
        const hook = new THREE.Mesh(new THREE.TorusGeometry(1.15 * IN, 0.14 * IN, 10, 18, Math.PI), metalMat);
        hook.position.set(cx * IN, (HALL_TREE_HOOK_AFF(bayOffset)) * IN, 1.1 * IN);
        hook.rotation.x = Math.PI / 2;
        hook.userData = { hallTreeHook: true, noHangingRod: true };
        activeTowerParts.add(hook);
      }
      if (pantryMode) {
        const shelfItems = bay.items.filter((item) => item.kind === "shelf");
        shelfItems.slice(0, 3).forEach((item, propIndex) => {
          const kinds = ["can", "box", "coffee", "slowcooker"] as const;
          addPantryProp(activeTowerParts, kinds[(index + propIndex) % kinds.length], cx + (propIndex - 1) * 3, item.bottomIn + 0.75 + bayOffset, depth * 0.45);
        });
        if (!shelfItems.length) addPantryProp(activeTowerParts, index % 2 ? "coffee" : "slowcooker", cx, bayFixedBottom + 1 + bayOffset, depth * 0.45);
      }
      if (index === selectedBay) {
        const trim = box(bay.widthIn + 1.2, 0.18, 0.18, cx, 0.05, depth + 1, brass);
        trim.userData = { selectionMarker: true };
        box(bay.widthIn, bayFrame.heightIn - 5, 0.1, cx, bayOffset + bayFrame.heightIn / 2, depth + 0.4, hintMat);
      }
      const hit = new THREE.Mesh(new THREE.BoxGeometry(bay.widthIn * IN, Math.max(8, bayFrame.heightIn - 7) * IN, 0.05), hitMat);
      hit.position.set(cx * IN, (bayOffset + bayFrame.heightIn / 2) * IN, (depth + 0.7) * IN);
      hit.userData.bayIndex = index;
      targets.push(hit); activeTowerParts.add(hit);
      cursor += bay.widthIn + 0.75;
    }
    if (design.bays.length && !omitWallEnd) {
      const endAlong = studioPartitionAlongWallIn(design, design.wall, design.bays.length) ?? 0;
      const upright = studioUprightGeometry(design, design.bays.length, design.wall);
      box(0.75, upright.heightIn, depth, localAlong(endAlong + 0.375), upright.bottomAffIn + upright.heightIn / 2, depth / 2, boardMat);
    }
    for (let partitionIndex = 0; design.bays.length && partitionIndex <= design.bays.length; partitionIndex++) {
      if (partitionIndex === 0 && omitWallStart) continue;
      if (partitionIndex === design.bays.length && omitWallEnd) continue;
      const along = studioPartitionAlongWallIn(design, design.wall, partitionIndex);
      if (along == null) continue;
      const px = localAlong(along + 0.375);
      const upright = studioUprightGeometry(design, partitionIndex, design.wall);
      const uprightY = upright.bottomAffIn + upright.heightIn / 2;
      if (selectedPartition === partitionIndex) {
        const highlight = box(0.95, upright.heightIn + 0.4, depth + 0.2, px, uprightY, depth / 2, brass);
        highlight.userData = { selectedPartition: partitionIndex, partitionCode: upright.code };
      }
      const partitionHit = new THREE.Mesh(new THREE.BoxGeometry(3.4 * IN, upright.heightIn * IN, 0.7 * IN), hitMat);
      partitionHit.position.set(px * IN, uprightY * IN, (depth + 0.95) * IN);
      partitionHit.userData = { partitionIndex };
      targets.push(partitionHit); activeTowerParts.add(partitionHit);
    }
    const coverCapMat = new THREE.MeshStandardMaterial({ color: 0xd9dde0, metalness: 0.42, roughness: 0.32 });
    const railBottomAff = studioHangRailBottomAffIn(design);
    const addHangRail = (parent: THREE.Group, widthIn: number, xIn: number, wallId: StudioWall) => {
      if (design.mount === "cleat" || widthIn <= 0) return;
      const railBottom = railBottomAff;
      const railSpan = studioHangRailAlongSpan(design, wallId);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(widthIn * IN, 1.7 * IN, 0.95 * IN), metalMat);
      rail.position.set(xIn * IN, (railBottom + 0.7) * IN, -0.08 * IN);
      rail.userData = { clozxWallTrack: true, railBottomIn: railBottom, hangRailBelowTopIn: 3.875, endGapMinIn: 1, endGapMaxIn: 2, railStartIn: railSpan.startIn, railEndIn: railSpan.endIn, wallLengthIn: studioWallLength(design, wallId) };
      parent.add(rail);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(widthIn * IN, 0.55 * IN, 1.1 * IN), coverCapMat);
      cap.position.set(xIn * IN, (railBottom + 1.55) * IN, -0.02 * IN);
      cap.userData = { clozxCoverCap: true };
      parent.add(cap);
    };
    const hangRailLocal = (wallId: StudioWall, offsetX: number) => {
      const railSpan = studioHangRailAlongSpan(design, wallId);
      const x1 = studioCanonicalAlongIn(design, wallId, railSpan.startIn) - offsetX;
      const x2 = studioCanonicalAlongIn(design, wallId, railSpan.endIn) - offsetX;
      return { widthIn: Math.abs(x2 - x1), xIn: (x1 + x2) / 2 };
    };
    const addPanelHangers = (parent: THREE.Group, xIn: number) => {
      if (design.mount === "cleat") return;
      const railBottom = railBottomAff;
      for (const side of [-0.22, 0.22] as const) {
        const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.28 * IN, 1.35 * IN, 0.55 * IN), metalMat);
        hanger.position.set((xIn + side) * IN, (railBottom + 0.55) * IN, 0.12 * IN);
        hanger.userData = { clozxPanelHanger: true, side: side < 0 ? "left" : "right", railBottomIn: railBottom };
        parent.add(hanger);
      }
    };
    if (design.bays.length) {
      const rail = hangRailLocal(design.wall, runOffsetX);
      addHangRail(activeTowerParts, rail.widthIn, rail.xIn, design.wall);
      for (let partitionIndex = 0; partitionIndex <= design.bays.length; partitionIndex++) {
        if (partitionIndex === 0 && omitWallStart) continue;
        if (partitionIndex === design.bays.length && omitWallEnd) continue;
        const along = studioPartitionAlongWallIn(design, design.wall, partitionIndex);
        if (along == null) continue;
        addPanelHangers(activeTowerParts, localAlong(along + 0.375));
      }
    }
    if (design.bays.length && wallCodes.some((code) => code === "P_96") && design.mount !== "hanging") {
      const first = studioBayAlongWallRange(design, design.wall, 0);
      const last = studioBayAlongWallRange(design, design.wall, design.bays.length - 1);
      const toeLeft = Math.min(localAlong(first?.startIn ?? 0), localAlong(last?.endIn ?? cursor));
      const toeRight = Math.max(localAlong(first?.startIn ?? 0), localAlong(last?.endIn ?? cursor));
      const toe = box(Math.max(toeRight - toeLeft, 12), CLOZX_TOE_KICK_HEIGHT_IN, CLOZX_TOE_KICK_DEPTH_IN, (toeLeft + toeRight) / 2, CLOZX_TOE_KICK_HEIGHT_IN / 2, depth - CLOZX_TOE_KICK_DEPTH_IN / 2, edgeMat);
      toe.userData = { clozxToeKick: true, heightIn: CLOZX_TOE_KICK_HEIGHT_IN, depthIn: CLOZX_TOE_KICK_DEPTH_IN };
    }
    if (design.bays.length && design.mount === "cleat") {
      const cleat = box(Math.max(cursor, 12), CLOZX_CLEAT_WIDTH_IN, 0.75, cursor / 2, panelHeight - CLOZX_CLEAT_WIDTH_IN / 2, -0.2, edgeMat);
      cleat.userData = { clozxWallCleat: true, widthIn: CLOZX_CLEAT_WIDTH_IN, rtaCams: 2 };
    }
    const renderCompanionTower = (wallId: StudioWall) => {
      const bays = studioBays(design, wallId);
      if (!bays.length) return;
      const run = studioCanonicalTowerFootprint(design, wallId);
      // The neighbour's boards are built in its own canonical frame, already in room coordinates, so
      // this only brings that frame into the active wall's view. Rotating it with `studioWallFrame`
      // again would transform it twice and lift it off the wall.
      const group = new THREE.Group();
      const transform = studioCompanionTowerTransform(design, wallId, design.wall);
      group.position.set(transform.x * IN, 0, transform.z * IN);
      group.rotation.y = transform.rotationY;
      const add = (width: number, height: number, depthIn: number, x: number, y: number, z: number) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width * IN, height * IN, depthIn * IN), boardMat);
        mesh.position.set(x * IN, y * IN, z * IN);
        mesh.castShadow = false; mesh.receiveShadow = false; group.add(mesh); return mesh;
      };
      const companionOffsetX = studioCanonicalTowerOffset(design, wallId).x;
      const companionLocal = (alongIn: number) => studioCanonicalAlongIn(design, wallId, alongIn) - companionOffsetX;
      const omitStart = studioOmitsCornerUpright(design, wallId, "start");
      const omitEnd = studioOmitsCornerUpright(design, wallId, "end");
      if (!omitStart) {
        const startAlong = studioPartitionAlongWallIn(design, wallId, 0) ?? 0;
        const upright = studioUprightGeometry(design, 0, wallId);
        add(0.75, upright.heightIn, depth, companionLocal(startAlong + 0.375), upright.bottomAffIn + upright.heightIn / 2, depth / 2);
      }
      bays.forEach((bay, index) => {
        const range = studioBayAlongWallRange(design, wallId, index);
        const shelfSpan = studioBayShelfAlongSpan(design, wallId, index);
        const mid = shelfSpan ? (companionLocal(shelfSpan.startIn) + companionLocal(shelfSpan.endIn)) / 2 : (range ? (companionLocal(range.startIn) + companionLocal(range.endIn)) / 2 : run.xMin + bay.widthIn / 2);
        const shelfWidth = shelfSpan?.widthIn ?? bay.widthIn;
        const bayOffset = studioBayMountOffsetIn(design, index, wallId);
        const shelfY = (value: number) => value + 0.375 + bayOffset;
        add(shelfWidth, 0.75, depth, mid, shelfY(studioBayOpeningFixedBottom(design, index, wallId)), depth / 2);
        add(shelfWidth, 0.75, depth, mid, shelfY(studioBayOpeningFixedTop(design, index, wallId)), depth / 2);
        for (const item of bay.items) if (item.kind === "shelf") add(shelfWidth, 0.75, depth, mid, shelfY(item.bottomIn), depth / 2);
        if (index < bays.length - 1) {
          const along = studioPartitionAlongWallIn(design, wallId, index + 1);
          const upright = studioUprightGeometry(design, index + 1, wallId);
          if (along != null) add(0.75, upright.heightIn, depth, companionLocal(along + 0.375), upright.bottomAffIn + upright.heightIn / 2, depth / 2);
        }
      });
      if (!omitEnd) {
        const endAlong = studioPartitionAlongWallIn(design, wallId, bays.length) ?? 0;
        const upright = studioUprightGeometry(design, bays.length, wallId);
        add(0.75, upright.heightIn, depth, companionLocal(endAlong + 0.375), upright.bottomAffIn + upright.heightIn / 2, depth / 2);
      }
      const companionWall = studioCanonicalWallSpan(design, wallId);
      const wallMesh = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(companionWall.xMax - companionWall.xMin, 12) * IN, Math.max(6, (design.roomHeightIn ?? 96) * IN), CLOSET_WALL_SLAB_THICKNESS_FT),
        wallMaterial,
      );
      wallMesh.position.set(((companionWall.xMin + companionWall.xMax) / 2 - companionOffsetX) * IN, Math.max(6, (design.roomHeightIn ?? 96) * IN) / 2, CLOSET_WALL_SLAB_CENTER_FT);
      wallMesh.userData = { closetWallSurface: true, companionWall: wallId };
      group.add(wallMesh);
      if (design.mount !== "cleat") {
        const railBottom = railBottomAff;
        const rail = hangRailLocal(wallId, companionOffsetX);
        const railMesh = new THREE.Mesh(new THREE.BoxGeometry(rail.widthIn * IN, 1.7 * IN, 0.95 * IN), metalMat);
        railMesh.position.set(rail.xIn * IN, (railBottom + 0.7) * IN, -0.08 * IN);
        railMesh.userData = { clozxWallTrack: true, companionRail: true, railBottomIn: railBottom };
        group.add(railMesh);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(rail.widthIn * IN, 0.55 * IN, 1.1 * IN), coverCapMat);
        cap.position.set(rail.xIn * IN, (railBottom + 1.55) * IN, -0.02 * IN);
        cap.userData = { clozxCoverCap: true, companionRail: true };
        group.add(cap);
      }
      companion.add(group);
    };
    // The active run is drawn in the canonical frame for every wall, so it is never rotated into the
    // room here: `studioCanonicalTowerFootprint` already places it in room coordinates. Only offset
    // to where the run starts, which keeps the tower back against the wall slab.
    const activeRun = studioCanonicalTowerFootprint(design, design.wall);
    const activeOffset = studioCanonicalTowerOffset(design, design.wall);
    activeTowerParts.position.set(activeOffset.x * IN, 0, activeOffset.z * IN);
    // Corner units are not rendered: Quest has not published a price for them.
    for (const wallId of companionWalls) renderCompanionTower(wallId);
    for (const corner of bridgedCorners) {
      const seam = studioBridgeSeam(design, corner);
      if (!seam) continue;
      const start = studioCanonicalPoint(design, { x: seam.x1, z: seam.z1 }, design.wall);
      const end = studioCanonicalPoint(design, { x: seam.x2, z: seam.z2 }, design.wall);
      const dx = end.x - start.x;
      const dz = end.z - start.z;
      const lengthIn = Math.hypot(dx, dz) || corner.depthIn;
      for (const elevationIn of corner.elevationsIn) {
        const geometry = createBridgeHChannelGeometry(Math.min(lengthIn, corner.depthIn));
        const mesh = new THREE.Mesh(geometry, bridgeMat);
        mesh.position.set(((start.x + end.x) / 2) * IN, (elevationIn + 0.375) * IN, ((start.z + end.z) / 2) * IN);
        mesh.rotation.y = Math.atan2(dz, dx);
        mesh.castShadow = false; mesh.receiveShadow = false;
        mesh.userData = {
          clozxBridgeConnector: true, seatedOnShelf: true, cornerId: corner.cornerId, elevationIn,
          bridgeColor: corner.bridgeColor, camColor: corner.camColor, lengthIn: Math.min(lengthIn, corner.depthIn), depthIn: corner.depthIn,
        };
        bridgeGroup.add(mesh);
      }
    }
    parts.updateMatrixWorld(true);
    const cabinetBounds = new THREE.Box3().setFromObject(activeTowerParts);
    if (cabinetBounds.isEmpty() || !Number.isFinite(cabinetBounds.min.x)) {
      const height = studioPanelHeight(design) * IN;
      cabinetBounds.set(new THREE.Vector3(activeRun.xMin, 0, activeRun.zMin), new THREE.Vector3(Math.max(activeRun.xMax, activeRun.xMin + 2), height, activeRun.zMax));
    }
    /**
     * Where the active run and the companion actually land, in feet. The wall slab's inner face is the
     * back wall's own value, so a run back edge of 0 means "against the wall" on every wall. Tests read
     * this instead of comparing WebGL pixels, exactly like the camera bounds readout.
     */
    const companionBounds = new THREE.Box3().setFromObject(companion);
    const hasCompanion = !companionBounds.isEmpty();
    if (hasCompanion) cabinetBounds.union(companionBounds);
    const bridgeBounds = new THREE.Box3().setFromObject(bridgeGroup);
    if (!bridgeBounds.isEmpty()) cabinetBounds.union(bridgeBounds);
    const round = (value: number) => Math.round(value * 1000) / 1000;
    const dataset = renderer.domElement.dataset;
    dataset.designWall = design.wall;
    dataset.runBackFt = String(round(activeRun.zMin * IN));
    dataset.runDepthFt = String(round((activeRun.zMax - activeRun.zMin) * IN));
    dataset.activeTowerRotation = String(round(activeTowerParts.rotation.y));
    dataset.activeBoxBackFt = String(round(cabinetBounds.min.z));
    /** How far the frontmost board edge reaches into the room; a rotated tower would shrink this. */
    dataset.activeBoxDepthFt = String(round(cabinetBounds.max.z - cabinetBounds.min.z));
    dataset.hasCompanion = String(hasCompanion);
    dataset.companionRotation = String(round(companion.rotation.y));
    dataset.bridgeCount = String(bridgeGroup.children.length);
    dataset.bridgeColor = bridgeColors.bridgeColor;
    dataset.camColor = bridgeColors.camColor;
    let bridgeMaxHeightIn = 0, bridgeMaxWidthIn = 0, bridgeMaxLengthIn = 0;
    for (const child of bridgeGroup.children) {
      const bounds = new THREE.Box3().setFromObject(child);
      if (bounds.isEmpty()) continue;
      const sizeX = (bounds.max.x - bounds.min.x) / IN;
      const sizeY = (bounds.max.y - bounds.min.y) / IN;
      const sizeZ = (bounds.max.z - bounds.min.z) / IN;
      bridgeMaxHeightIn = Math.max(bridgeMaxHeightIn, sizeY);
      bridgeMaxWidthIn = Math.max(bridgeMaxWidthIn, Math.min(sizeX, sizeZ));
      bridgeMaxLengthIn = Math.max(bridgeMaxLengthIn, Math.max(sizeX, sizeZ));
    }
    dataset.bridgeMaxHeightIn = String(round(bridgeMaxHeightIn));
    dataset.bridgeMaxWidthIn = String(round(bridgeMaxWidthIn));
    dataset.bridgeMaxLengthIn = String(round(bridgeMaxLengthIn));
    dataset.hangRailCount = String(activeTowerParts.children.filter((child) => child.userData.clozxWallTrack).length + companion.children.reduce((sum, group) => sum + group.children.filter((child) => child.userData.clozxWallTrack).length, 0));
    dataset.hangRailBottomIn = String(railBottomAff);
    dataset.closetTopIn = String(studioClosetTopIn(design));
    const activeRailSpan = studioHangRailAlongSpan(design, design.wall);
    dataset.hangRailStartIn = String(activeRailSpan.startIn);
    dataset.hangRailEndIn = String(activeRailSpan.endIn);
    dataset.hangRailOverhangIn = String(Math.max(0, -activeRailSpan.startIn, activeRailSpan.endIn - studioWallLength(design, design.wall)));
    dataset.wallSurface = "true";
    dataset.selectedPartition = selectedPartition == null ? "" : String(selectedPartition);
    dataset.panelHangerCount = String(activeTowerParts.children.filter((child) => child.userData.clozxPanelHanger).length);
    dataset.omitFirstUpright = String(omitStartUpright);
    dataset.omitLastUpright = String(omitEndUpright);
    if (hasCompanion) {
      dataset.companionBackFt = String(round(companionBounds.min.z));
      dataset.companionFrontFt = String(round(companionBounds.max.z));
    }
    const wallSpan = studioCanonicalWallSpan(design, design.wall);
    const wallMinX = Math.min(cabinetBounds.min.x, wallSpan.xMin * IN);
    const wallMaxX = Math.max(cabinetBounds.max.x, wallSpan.xMax * IN);
    const centerX = (wallMinX + wallMaxX) / 2;
    const cabinetW = Math.max(wallMaxX - wallMinX, 2);
    const cabinetH = Math.max(cabinetBounds.max.y - Math.min(cabinetBounds.min.y, 0), 4);
    const wallW = cabinetW + 0.4;
    const wallH = Math.max(cabinetH + 1.05, (design.roomHeightIn ?? 96) * IN);
    wall.geometry.dispose();
    wall.geometry = new THREE.BoxGeometry(wallW, wallH, CLOSET_WALL_SLAB_THICKNESS_FT);
    wall.position.set(centerX, wallH / 2, CLOSET_WALL_SLAB_CENTER_FT);
    wall.userData = { closetWallSurface: true, activeWall: design.wall };
    baseboard.geometry.dispose();
    baseboard.geometry = new THREE.BoxGeometry(wallW, 0.23, 0.11);
    baseboard.position.set(centerX, 0.12, -0.08);
    floor.geometry.dispose();
    floor.geometry = new THREE.BoxGeometry(wallW + 1.2, 0.13, 5.4);
    floor.position.set(centerX, -0.1, 1.5);
    dataset.wallWidthFt = String(round(wallW));
    dataset.wallCenterXFt = String(round(centerX));
    const cabinetAabb: ClosetAabb = {
      minX: cabinetBounds.min.x, minY: Math.min(cabinetBounds.min.y, 0), minZ: cabinetBounds.min.z,
      maxX: cabinetBounds.max.x, maxY: cabinetBounds.max.y, maxZ: cabinetBounds.max.z,
    };
    let userAimed = false;
    let enforcingFit = false;
    const applyFrame = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      const frame = frameClosetStudioCamera(cabinetAabb, width / height, { view: viewRef.current });
      camera.position.set(frame.position.x, frame.position.y, frame.position.z);
      camera.near = frame.near;
      camera.far = frame.far;
      camera.lookAt(frame.target.x, frame.target.y, frame.target.z);
      controls.target.set(frame.target.x, frame.target.y, frame.target.z);
      controls.minDistance = frame.minDistance;
      controls.maxDistance = frame.maxDistance;
      // Every wall view keeps the same tilt and zoom range, so switching walls never changes the format.
      controls.minPolarAngle = Math.min(0.35, frame.polarAngle);
      controls.maxPolarAngle = Math.max(Math.PI * 0.48, frame.polarAngle);
      controls.update();
      publishModelBounds(renderer.domElement, cabinetAabb, frame, width / height);
    };
    const keepTowerInFrame = () => {
      if (enforcingFit) return;
      enforcingFit = true;
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      const offset = camera.position.clone().sub(controls.target);
      const needed = closetFitDistance(cabinetAabb, width / height, { x: offset.x, y: offset.y, z: offset.z }, { padding: CLOSET_FRAME_PADDING, fovDeg: camera.fov });
      controls.minDistance = needed;
      if (offset.length() < needed - 0.02) {
        offset.setLength(needed);
        camera.position.copy(controls.target).add(offset);
      }
      enforcingFit = false;
    };
    controls.addEventListener("start", () => { userAimed = true; });
    controls.addEventListener("change", () => { if (userAimed) keepTowerInFrame(); });
    reframeRef.current = () => { userAimed = false; applyFrame(); camera.updateProjectionMatrix(); };
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector2();
    const pick = (clientX: number, clientY: number) => {
      const r = renderer.domElement.getBoundingClientRect();
      point.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(point, camera);
      const hit = ray.intersectObjects(targets, false).find((entry) => entry.object.userData.bayIndex != null);
      return hit ? { index: hit.object.userData.bayIndex as number, height: hit.point.y / IN - studioBayMountOffsetIn(design, hit.object.userData.bayIndex as number) } : null;
    };
    let partitionGesture = false;
    const pickPartition = (clientX: number, clientY: number) => {
      const r = renderer.domElement.getBoundingClientRect();
      point.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(point, camera);
      const hit = ray.intersectObjects(targets, false).find((entry) => entry.object.userData.partitionIndex != null);
      return hit ? hit.object.userData.partitionIndex as number : null;
    };
    const onClick = (event: MouseEvent) => {
      // A drag ends with a click event; it must not also drop a new part.
      if (draggedShelf || partitionGesture) { draggedShelf = null; partitionGesture = false; return; }
      const partitionIndex = pickPartition(event.clientX, event.clientY);
      if (partitionIndex != null) {
        handlers.current.onSelectPartition?.(partitionIndex);
        return;
      }
      const hit = pick(event.clientX, event.clientY);
      if (!hit) return;
      handlers.current.onSelectBay(hit.index);
      handlers.current.onSelectPartition?.(null);
      if (handlers.current.basketToPlace && handlers.current.onPlaceBasket) {
        handlers.current.onPlaceBasket(hit.index, hit.height, handlers.current.basketToPlace);
        return;
      }
      if (handlers.current.partToPlace) handlers.current.onPlace(hit.index, hit.height, handlers.current.partToPlace);
    };
    /**
     * Precise shelf dragging with a live inch readout. The pointer is resolved onto the active wall
     * plane, snapped to ¼ in, and the readout follows the shelf so the user can place it exactly.
     */
    let draggedShelf: { index: number; id: string } | null = null;
    let draggedPartition: { index: number } | null = null;
    let pendingPartition: { index: number; x: number; y: number } | null = null;
    /** Where the pointer lands on the active wall plane, snapped to a placeable ¼ in. */
    const shelfAt = (clientX: number, clientY: number) => {
      const hit = pick(clientX, clientY);
      if (!hit) return null;
      const r = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector3(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1, 0).unproject(camera);
      const direction = ndc.sub(camera.position).normalize();
      // The tower sits in the canonical frame, so its board face is always at +Z.
      const planeZ = depth * 0.58 * IN;
      const travel = (planeZ - camera.position.z) / (direction.z || 1e-6);
      if (!Number.isFinite(travel) || travel <= 0) return null;
      const worldY = camera.position.y + direction.y * travel;
      const rawIn = worldY / IN - studioBayMountOffsetIn(design, hit.index) - THICKNESS;
      return { index: hit.index, bottomIn: studioSnapShelfHeight(design, rawIn) };
    };
    const partitionAlong = (clientX: number, clientY: number) => {
      const r = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector3(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1, 0).unproject(camera);
      const direction = ndc.sub(camera.position).normalize();
      const planeZ = depth * 0.58 * IN;
      const travel = (planeZ - camera.position.z) / (direction.z || 1e-6);
      if (!Number.isFinite(travel) || travel <= 0) return null;
      const worldX = camera.position.x + direction.x * travel;
      return studioWallAlongFromCanonicalIn(design, design.wall, worldX / IN);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const partitionIndex = pickPartition(event.clientX, event.clientY);
      if (partitionIndex != null) {
        pendingPartition = { index: partitionIndex, x: event.clientX, y: event.clientY };
        partitionGesture = true;
        controls.enabled = false;
        renderer.domElement.setPointerCapture(event.pointerId);
        return;
      }
      const hit = pick(event.clientX, event.clientY);
      if (!hit) return;
      const item = design.bays[hit.index]?.items.find((candidate) => candidate.kind === "shelf" && Math.abs(candidate.bottomIn + 0.375 - hit.height) <= 1.2);
      if (!item) return;
      draggedShelf = { index: hit.index, id: item.id };
      controls.enabled = false;
      renderer.domElement.setPointerCapture(event.pointerId);
      showShelfReadout(item.bottomIn, event);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (pendingPartition && Math.hypot(event.clientX - pendingPartition.x, event.clientY - pendingPartition.y) > 4) {
        draggedPartition = { index: pendingPartition.index };
        pendingPartition = null;
      }
      if (draggedPartition) return;
      if (!draggedShelf) return;
      const at = shelfAt(event.clientX, event.clientY);
      if (!at) return;
      showShelfReadout(at.bottomIn, event);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (pendingPartition) {
        const target = pendingPartition;
        pendingPartition = null;
        controls.enabled = true;
        if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
        handlers.current.onSelectPartition?.(target.index);
        return;
      }
      if (draggedPartition) {
        const along = partitionAlong(event.clientX, event.clientY);
        const target = draggedPartition;
        draggedPartition = null;
        controls.enabled = true;
        if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
        if (along != null) handlers.current.onMovePartition?.(target.index, along, event.shiftKey ? 1 : 3);
        handlers.current.onSelectPartition?.(target.index);
        return;
      }
      if (!draggedShelf) return;
      const at = shelfAt(event.clientX, event.clientY);
      const target = draggedShelf;
      draggedShelf = null;
      controls.enabled = true;
      if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
      hideShelfReadout();
      if (at) handlers.current.onMoveShelf?.(target.index, target.id, at.bottomIn);
    };
    const showShelfReadout = (bottomIn: number, event: PointerEvent) => {
      const readout = readoutRef.current;
      if (!readout) return;
      const hostRect = host.getBoundingClientRect();
      readout.textContent = `${bottomIn} in`;
      readout.style.left = `${Math.round(event.clientX - hostRect.left)}px`;
      readout.style.top = `${Math.round(event.clientY - hostRect.top)}px`;
      readout.style.opacity = "1";
    };
    const hideShelfReadout = () => { if (readoutRef.current) readoutRef.current.style.opacity = "0"; };
    const onDragOver = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("application/x-vendor-closet-part")) return;
      event.preventDefault(); event.dataTransfer.dropEffect = pick(event.clientX, event.clientY) ? "copy" : "none";
    };
    const onDrop = (event: DragEvent) => {
      const value = event.dataTransfer?.getData("application/x-vendor-closet-part");
      const basketSku = value?.startsWith("basket:") ? value.slice("basket:".length) : "";
      const partitionDrop = value === "partition" || Boolean(value?.startsWith("partition:"));
      if (!basketSku && !partitionDrop && !["shelf", "rod", "drawer", "shoe"].includes(value ?? "")) return;
      event.preventDefault();
      if (partitionDrop) {
        const along = partitionAlong(event.clientX, event.clientY);
        if (along == null) { handlers.current.onError("Drop the partition inside an existing bay so the span splits in place."); return; }
        const code = value?.startsWith("partition:") ? value.slice("partition:".length) as StudioPartitionCode : undefined;
        handlers.current.onDropPartition?.(along, event.shiftKey ? 1 : 3, code);
        return;
      }
      const hit = pick(event.clientX, event.clientY);
      if (!hit) { handlers.current.onError("Drop inside an actual tower bay, not on an upright or the floor."); return; }
      handlers.current.onSelectBay(hit.index);
      if (basketSku && handlers.current.onPlaceBasket) handlers.current.onPlaceBasket(hit.index, hit.height, basketSku);
      else if (value) handlers.current.onPlace(hit.index, hit.height, value as StudioKind);
    };
    renderer.domElement.addEventListener("click", onClick);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointercancel", onPointerUp);
    renderer.domElement.addEventListener("dragover", onDragOver);
    renderer.domElement.addEventListener("drop", onDrop);
    const resize = () => {
      const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1);
      camera.aspect = width / height;
      // Every design change rebuilds the scene, so the frame is always recomputed from the new
      // cabinet box; that is what keeps the model centered after adding towers or switching walls.
      applyFrame();
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize); observer.observe(host); resize();
    let running = true, frame = 0;
    const tick = () => {
      if (!running) return;
      const blocking = camera.position.z < wall.position.z + 0.05;
      wallMaterial.opacity = blocking ? 0.14 : 1;
      wallMaterial.depthWrite = !blocking;
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      detachContextRecovery();
      running = false; cancelAnimationFrame(frame); observer.disconnect(); controls.dispose();
      renderer.domElement.removeEventListener("click", onClick);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("dragover", onDragOver);
      renderer.domElement.removeEventListener("drop", onDrop);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) object.geometry.dispose();
        // The renderer outlives this scene, so a light's shadow render target
        // (windowLight's is 2048x2048) stays on the GPU unless freed here.
        const lightShadow = (object as { shadow?: THREE.LightShadow }).shadow;
        if (lightShadow?.map) {
          lightShadow.map.depthTexture?.dispose();
          lightShadow.dispose();
          lightShadow.map = null;
        }
      });
      for (const material of [oak, seamMaterial, wall.material, baseboard.material, boardMat, edgeMat, metalMat, shoeMat, brass, basketLinerMat, basketFrameMat, hintMat, hitMat, bridgeMat, coverCapMat, ...decorMaterialList, ...shakerMaterials]) {
        if (Array.isArray(material)) material.forEach((mat) => mat.dispose()); else material.dispose();
      }
      texture.dispose(); renderer.renderLists.dispose();
    };
  }, [design, selectedBay, selectedPartition, selectedCornerId, startRunning, closetStart.generation]);
  // Declared after the scene effect so, on unmount, the scene tears down before
  // the renderer is parked for the next 3D view.
  useEffect(() => () => {
    rendererHostRef.current?.release();
    rendererHostRef.current = null;
  }, []);
  useEffect(() => {
    // Presentation toggle only: flip visibility of the decor groups already in the scene. Rebuilding
    // here would leak the whole WebGL scene on every toggle click.
    for (const group of decorGroupsRef.current) group.visible = decor;
  }, [decor]);
  useEffect(() => { reframeRef.current(); }, [cameraView, fitToken]);
  return <div className="relative h-full min-h-0 w-full touch-none">
    <div ref={mount} className="h-full min-h-0 w-full touch-none" role="group" aria-label="Vendor closet 3D design canvas" data-testid="vendor-closet-3d" />
    <ThreeDStartNotice recovery={closetStart} testIdPrefix="vendor-closet" className="bg-[#e9e5db]/90 text-stone-700" />
    {/* Live inch readout while a shelf is dragged; the value it reports is the exact height that will be applied. */}
    <div ref={readoutRef} data-testid="vendor-shelf-drag-readout" aria-live="polite" className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full rounded-md bg-[#244338] px-2 py-1 text-[11px] font-bold tabular-nums text-white opacity-0 shadow-md transition-opacity">0 in</div>
  </div>;
}
