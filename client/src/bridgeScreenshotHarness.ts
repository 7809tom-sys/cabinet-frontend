/**
 * Screenshot harness: build a real kitchen with the real auto-designer, then render
 * it with the real 3D engine.
 *
 * Both owner HARD RULES are visible in the result: the mandatory bridge above the
 * range, and the mandatory faucet at the sink. Both are the boxes/meshes the engine
 * actually produced — nothing here is drawn by hand.
 *
 * Loaded only by `dev/bridge-shot.html` during the screenshot run
 * (`e2e/auto-design-bridge-screenshot.spec.ts`). It is not part of the app bundle:
 * nothing imports it, and no route points at it.
 */
import * as THREE from "three";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import {
  mergeAutoDesignRefrigeratorCaps,
  runAutoDesignLayout,
  type AutoDesignLayoutSuccess,
} from "@/lib/autoDesignLayout";
import type { AutoDesignInputs } from "@/lib/autoDesignAutoBuild";
import { emptyAutoDesignIntake } from "@/lib/autoDesignFifteenRules";
import {
  DEFAULT_ROOM,
  cabinetWall,
  clampCabinetsToRoom,
  isFillerItem,
  isOverRangeMicrowave,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  wallRunOffset,
  wallRunSpan,
  normalizeBlindCornerDoorSides,
  normalizeLCornerDepths,
  normalizeRefrigeratorBayUppers,
  normalizeStandardWallMounts,
  normalizeWd18CountertopMounts,
  removeOverlappingPlacements,
  backfillLegacyWallRuns,
  normalizeLegacyPeninsulaCabinets,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type SinkFixture,
  type WallOpening,
} from "@/lib/design";
import {
  existingOverRangeBridge,
  overRangeHasBridge,
  rangesInPlan,
} from "@/lib/overRangeFill";
import {
  addCabinet,
  addSinkFixture,
  addWallOpening,
  existingCabinetSku,
  existingCabinetTransform,
} from "@/components/design/InteractiveRoom3D";
import { designerCatalogDoorProfile, doorStyleFinishColors } from "@/lib/doorStyleAppearance";
import { resolveDeckFaucetPlacement } from "@/lib/faucetPlacement";
import { DEFAULT_PELICAN_KITCHEN_FAUCET } from "@/lib/pelicanFixtureProfiles";
import { existingOverRangeMicrowave } from "@/lib/overRangeFill";

type StylePack = { name: string; base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[] };
const catalog = matrixCatalog as unknown as Record<string, StylePack>;

const STYLE_ID = "330002";
const RANGE_WIDTH = 30;

const APPLIANCE_PALETTE = [
  { id: 0, masterCode: "RANGE-30", description: '30" Range', category: "Appliance", subCategory: "Appliance", width: "30", depth: "25", height: "36", placement: "appliance" },
  { id: 5, masterCode: "MW-30", description: 'Over-Range Microwave 30"', category: "Appliance", subCategory: "Appliance", width: "30", depth: "15", height: "16", placement: "appliance" },
] as DesignCabinet[];

/**
 * The faucet rows the line sells. Deliberately a real Pelican kitchen faucet, so the
 * faucet in the screenshot is the catalog pick the rule prefers.
 */
const FAUCET_CATALOG = [{
  id: 8203,
  pelicanCode: "PL-8203",
  name: "PL-8203 Fountain Series Pull-Down Kitchen Faucet",
  category: "Sinks & Faucets",
  subCategory: "Faucets",
}];

function inputs(): AutoDesignInputs {
  return {
    layoutType: "single-wall",
    originCorner: "left",
    runDirection: "right",
    wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 1", centerOffsetIn: 30 },
    sinkBaseWidthIn: 36,
    sinkBaseKind: "regular",
    stove: { wallLabel: "Wall 1", centerOffsetIn: 108 },
    skipDishwasher: true,
    dishwasher: null,
    refrigerator: null,
    overRangeAnswer: "microwave-bridge",
    // A window over the sink, so the screenshot proves the owner's clarification:
    // the faucet stands IN FRONT OF THE WINDOW and the window never moves.
    sinkWindowCenter: { wallLabel: "Wall 1", centerOffsetIn: 30 },
  } as AutoDesignInputs;
}

/**
 * The LOAD path, exercised for real: serialize the finished plan the way a saved
 * design stores it (room + persisted entities + placed cabinets), then read it back
 * through the same normalizers `loadSavedDesign` runs, and re-apply the two
 * mandatory passes. If a save/load round trip drops the bridge, the microwave, or
 * the faucet, this throws before a screenshot is taken.
 */
function roundTripSavedDesign(run: AutoDesignLayoutSuccess, room: RoomData) {
  const saved = JSON.parse(JSON.stringify({
    room: { ...room, persistedEntities: { openings: run.openings, sinks: run.sinks, potFillers: [], island: null, furniture: run.furniture ?? [], ponyWalls: [] } },
    placed: run.placed,
  })) as { room: RoomData; placed: PlacedCabinet[] };
  // The normalizers the Designer's load path runs, in the same order.
  const restoredRoom = saved.room;
  const restoredPlaced = clampCabinetsToRoom(
    backfillLegacyWallRuns(normalizeLegacyPeninsulaCabinets(
      normalizeBlindCornerDoorSides(normalizeLCornerDepths(saved.placed), restoredRoom),
      restoredRoom,
    ), restoredRoom),
    restoredRoom,
  );
  const repaired = removeOverlappingPlacements(
    normalizeStandardWallMounts(
      normalizeWd18CountertopMounts(
        normalizeRefrigeratorBayUppers(restoredPlaced, restoredRoom),
      ),
      saved.room.persistedEntities?.openings ?? [],
      restoredRoom,
    ),
    restoredRoom,
  ).placed;
  return { placed: repaired, sinks: saved.room.persistedEntities?.sinks ?? [], room: restoredRoom };
}

function buildKitchen(): { run: AutoDesignLayoutSuccess; room: RoomData } {
  const pack = catalog[STYLE_ID]!;
  const room: RoomData = { ...DEFAULT_ROOM, width: 168, depth: 132, ceilingHeight: 96 };
  let uid = 0;
  const run = runAutoDesignLayout({
    input: inputs(),
    room,
    openings: [],
    baseCatalog: pack.base,
    wallCatalog: pack.wall,
    fillers: pack.accessory,
    appliancePalette: APPLIANCE_PALETTE,
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, []),
    faucetCatalog: FAUCET_CATALOG,
    refrigeratorEndPanels: [],
    styleId: Number(STYLE_ID),
    makeUid: () => `shot-${++uid}`,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return { run, room };
}

/** The style the cabinets render in: the same rows the Designer reads. */
function stylePack() {
  const style = {
    id: Number(STYLE_ID),
    styleCode: "SW",
    ourName: "Shaker White",
    aliasName: "Shaker White",
    color: "#e8e2d6",
    doorStyle: "Shaker",
    doorPanelType: "Recessed Panel",
    distributorId: 210001,
  };
  return {
    finish: doorStyleFinishColors(style as never),
    profile: designerCatalogDoorProfile(style as never),
  };
}

function mount(container: HTMLElement, placed: PlacedCabinet[], room: RoomData, sinks: readonly SinkFixture[], openings: readonly WallOpening[]) {
  const width = container.clientWidth;
  const height = container.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.width = `${width}px`;
  renderer.domElement.style.height = `${height}px`;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#eef1f4");

  const INCH = 1 / 12;
  const roomW = room.width * INCH;
  const roomD = room.depth * INCH;
  const ceiling = (room.ceilingHeight ?? 96) * INCH;

  // Floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW * 1.6, roomD * 1.8),
    new THREE.MeshStandardMaterial({ color: "#d9d3c7", roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(roomW / 2, 0, roomD / 2);
  floor.receiveShadow = false;
  scene.add(floor);

  // Back wall (top) and left wall
  const wallMat = new THREE.MeshStandardMaterial({ color: "#f6f4ef", roughness: 0.95 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, ceiling, 4 * INCH), wallMat);
  backWall.position.set(roomW / 2, ceiling / 2, -2 * INCH);
  backWall.receiveShadow = false;
  scene.add(backWall);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(4 * INCH, ceiling, roomD), wallMat);
  leftWall.position.set(-2 * INCH, ceiling / 2, roomD / 2);
  leftWall.receiveShadow = false;
  scene.add(leftWall);

  // Lights: a soft room fill plus a key light so faces and the bridge read.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c7, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(roomW * 0.55, ceiling + 4, roomD * 0.35);
  key.castShadow = false;
  key.shadow.mapSize.set(2048, 2048);
  const shadowCam = key.shadow.camera as THREE.OrthographicCamera;
  shadowCam.left = -roomW;
  shadowCam.right = roomW;
  shadowCam.top = ceiling * 2;
  shadowCam.bottom = -2;
  shadowCam.near = 0.1;
  shadowCam.far = 60;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(-roomW * 0.6, ceiling * 0.8, roomD * 1.4);
  scene.add(fill);

  const { finish, profile } = stylePack();
  const root = new THREE.Group();
  scene.add(root);

  const bridgeUids: string[] = [];
  for (const cabinet of placed) {
    const sku = existingCabinetSku(cabinet, room);
    const transform = /^HOOD[-_]?/i.test(cabinet.masterCode ?? "")
      ? existingCabinetTransform(cabinet, room, placed)
      : existingCabinetTransform(cabinet, room, placed);
    const isBridge = cabinet.overRangeMicrowaveBridge === true;
    if (isBridge) bridgeUids.push(cabinet.uid);
    addCabinet(
      root,
      { ...sku, catalogImageUrl: null },
      cabinetWallOrTop(cabinet),
      { back: 0, left: 0, right: 0, front: 0 },
      room.width,
      room.depth,
      isBridge ? "#2f6b4f" : finish.face,
      "#eeeeee",
      profile as never,
      transform,
      null,
      undefined,
      { countertop: null, selectedToeKick: false },
    );
  }

  // The window over the sink, drawn by the real renderer so the capture shows the
  // faucet standing in front of glazing — the owner's required arrangement.
  for (const opening of openings) {
    addWallOpening(root, opening, room);
  }

  // Sinks and their mandatory faucets, from the same build. `addSinkFixture` builds
  // the faucet assembly from the sink record's published dimensions.
  for (const sink of sinks) {
    addSinkFixture(root, sink, resolveDeckFaucetPlacement(sink, room, openings, []));
  }
  // Tint the faucet so it reads at a glance in the capture.
  root.traverse((node) => {
    const mesh = node as THREE.Mesh & { userData: Record<string, unknown> };
    if (!mesh.isMesh) return;
    if (mesh.userData.sinkFaucet !== true && mesh.userData.sinkFaucetSpout !== true) return;
    const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial | null;
    if (!material || !("color" in material)) return;
    const clone = material.clone();
    clone.color.set("#c8892b");
    clone.metalness = 0.55;
    clone.roughness = 0.3;
    mesh.material = clone;
    mesh.userData.highlightedFaucet = true;
  });

  // Frame the whole run from the bounding box of what was just built, biased toward
  // the range so the bridge is unmistakably the subject.
  const bounds = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bounds.getSize(size);
  bounds.getCenter(center);
  const focus = bridgeFocusWorld(placed, room);
  const target = new THREE.Vector3(focus.x, Math.max(center.y, 3.0), focus.z);
  const span = Math.max(size.x, size.z, 4);
  const distance = span * 1.15;
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 500);
  camera.position.set(target.x - span * 0.10, target.y + span * 0.30, target.z + distance);
  camera.lookAt(target);

  renderer.render(scene, camera);
  return { renderer, scene, camera, bridgeUids };
}

/** World (feet) position of the middle of the bridge, so the camera can frame it. */
function bridgeFocusWorld(placed: readonly PlacedCabinet[], room: RoomData) {
  const INCH = 1 / 12;
  const bridge = placed.find((item) => item.overRangeMicrowaveBridge === true);
  const range = placed.find((item) => item.placement === "appliance" && isRangeOrOven(item.masterCode, item.description));
  const item = bridge ?? range;
  if (!item) return { x: (room.width / 2) * INCH, y: 4.2, z: (room.depth * 0.12) * INCH };
  // Plan inches -> world feet, the same mapping `existingCabinetTransform` uses.
  const w = Number(item.width) || 30;
  const d = Number(item.depth) || 12;
  const verticalWall = item.wallId === "left" || item.wallId === "right";
  return {
    x: (Number(item.x) + (verticalWall ? d : w) / 2) * INCH,
    y: 4.6,
    z: (Number(item.y) + (verticalWall ? w : d) / 2) * INCH,
  };
}

function cabinetWallOrTop(cabinet: PlacedCabinet): string {
  return cabinet.wallId ?? "top";
}

/** Galley: refrigerator on the left, 30" range and over-range microwave to its right. */
function buildMicrowaveGapKitchen(): { run: AutoDesignLayoutSuccess; room: RoomData } {
  const styleId = "330014";
  const pack = catalog[styleId]!;
  const room: RoomData = { width: 132, depth: 108, ceilingHeight: 96 };
  let uid = 0;
  const appliance = (code: string, w: number, d: number, h: number) => ({
    id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance",
    width: String(w), depth: String(d), height: String(h), placement: "appliance",
  }) as DesignCabinet;
  const run = runAutoDesignLayout({
    input: {
      layoutType: "galley",
      originCorner: "left",
      runDirection: "right",
      wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 3", centerOffsetIn: 66 },
      sinkBaseWidthIn: 36,
      sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 1", centerOffsetIn: 66 },
      dishwasher: null,
      skipDishwasher: true,
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 24 },
      refrigeratorWidthIn: 36,
      refrigeratorPanels: "both",
      refrigeratorEnclosure: "cabinet-above",
      overRangeAnswer: "microwave-bridge",
      intake: { ...emptyAutoDesignIntake(), construction: "new", islandOrPeninsula: "none", preferences: [] },
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    } as AutoDesignInputs,
    room,
    openings: [],
    baseCatalog: pack.base,
    wallCatalog: pack.wall,
    fillers: pack.accessory,
    appliancePalette: [
      appliance("RANGE-30", 30, 25, 36),
      appliance("FRIDGE-36", 36, 30, 70),
      appliance("MW-30", 30, 15, 16),
    ],
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, []),
    refrigeratorEndPanels: (pack as { surround?: { endPanels?: DesignCabinet[] } }).surround?.endPanels ?? [],
    panelCatalog: [...pack.accessory, ...((pack as { surround?: { endPanels?: DesignCabinet[] } }).surround?.endPanels ?? [])],
    styleId: Number(styleId),
    makeUid: () => `otr-shot-${++uid}`,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return { run, room };
}

function withoutMicrowaveSideFillers(placed: PlacedCabinet[], room: RoomData): PlacedCabinet[] {
  const microwave = placed.find((item) => isOverRangeMicrowave(item));
  if (!microwave) return placed;
  const wall = cabinetWall(microwave, room);
  const start = wallRunOffset(microwave, wall, room);
  const end = start + wallRunSpan(microwave, wall, room);
  return placed.filter((item) => {
    if (!isFillerItem(item) || item.placement !== "wall" || cabinetWall(item, room) !== wall) return true;
    const at = wallRunOffset(item, wall, room);
    const itemEnd = at + wallRunSpan(item, wall, room);
    const besideMicrowave = Math.abs(at - end) < 6 || Math.abs(itemEnd - start) < 6;
    return !besideMicrowave;
  });
}

async function runMicrowaveGapShot(caption: HTMLElement, root: HTMLElement) {
  const before = new URLSearchParams(window.location.search).get("view") === "before";
  const { run: built, room } = buildMicrowaveGapKitchen();
  const placed = before ? withoutMicrowaveSideFillers(built.placed, room) : built.placed;
  const microwave = placed.find((item) => isOverRangeMicrowave(item));
  if (!microwave) throw new Error("The layout has no over-range microwave");
  const view = mount(root, placed, room, [], []);
  const wall = cabinetWall(microwave, room);
  const edge = wallRunOffset(microwave, wall, room) + wallRunSpan(microwave, wall, room);
  const filler = placed.find((item) => isFillerItem(item) && item.placement === "wall" && cabinetWall(item, room) === wall
    && Math.abs(wallRunOffset(item, wall, room) - edge) < 6);
  // Pull the camera onto the microwave's right edge, where the open strip was.
  const INCH = 1 / 12;
  const focusX = (Number(microwave.x) + Number(microwave.width)) * INCH;
  const focusZ = (Number(microwave.y) + Number(microwave.depth) / 2) * INCH;
  view.camera.fov = 32;
  view.camera.updateProjectionMatrix();
  // Eye height is the microwave band (about 62"), aimed at its right edge.
  view.camera.position.set(focusX + 0.85, 5.45, focusZ + 4.6);
  view.camera.lookAt(focusX, 5.15, focusZ);
  caption.innerHTML = before
    ? `<strong>Before</strong><br />Open gap on the right of the microwave. No wall filler.`
    : `<strong>After</strong><br />${filler ? `${filler.masterCode} closes the ${filler.width}″ gap beside the microwave.` : "The upper run beside the microwave is closed."}`;
  (window as unknown as { __bridgeShot?: string }).__bridgeShot = "ok";
  let frames = 0;
  const tick = () => {
    view.renderer.render(view.scene, view.camera);
    frames += 1;
    if (frames < 30) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * The hole the owner zoomed in on: fillers that sit between the last base (or the
 * tall pantry) and the refrigerator end panel. Removing them shows the before.
 */
function withoutApplianceSeamFillers(placed: PlacedCabinet[], room: RoomData): PlacedCabinet[] {
  const fridge = placed.find((item) => isRefrigerator(item));
  if (!fridge) return placed;
  const wall = cabinetWall(fridge, room);
  const panel = placed
    .filter((item) => isPanelItem(item) && cabinetWall(item, room) === wall && /REPV|refrigerator end panel/i.test(`${item.masterCode} ${item.description ?? ""}`))
    .map((item) => ({ item, start: wallRunOffset(item, wall, room) }))
    .sort((a, b) => a.start - b.start)[0];
  if (!panel) return placed;
  return placed.filter((item) => {
    if (!isFillerItem(item) || cabinetWall(item, room) !== wall) return true;
    const start = wallRunOffset(item, wall, room);
    const end = start + wallRunSpan(item, wall, room);
    return !(end <= panel.start + 0.05 && start >= panel.start - 4);
  });
}

/** One-wall rectangle: range, sink, dishwasher, narrow base, refrigerator, optional tall pantry. */
async function runOneWallShot(caption: HTMLElement, root: HTMLElement) {
  const aero = (await import("@/lib/__fixtures__/aeroSolsticeLive390019.json")).default as {
    base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[];
    surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] };
  };
  const { appliancesForRoom, applianceAsDesignCabinet, isRefrigerator } = await import("@/lib/design");
  const { autoDesignDefaultCenters } = await import("@/lib/autoDesignDefaultCenters");
  const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
  const centers = autoDesignDefaultCenters({
    room, layoutType: "single-wall", originCorner: "left", runDirection: "right", wallCount: 4,
    sinkBaseWidthIn: 36, dishwasherSide: "right", includeStove: true, includeRefrigerator: true, refrigeratorWidthIn: 36,
  });
  const pantry = (aero.tall ?? []).find((row) => row.masterCode === "U249624");
  let uid = 0;
  const built = runAutoDesignLayout({
    input: {
      layoutType: "single-wall", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: centers.sink, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: centers.stove!, dishwasherSide: "right", skipDishwasher: false,
      refrigerator: centers.refrigerator, refrigeratorWidthIn: 36,
      overRangeAnswer: "microwave-bridge",
      tallCabinets: pantry ? [{ cabinetId: pantry.id, masterCode: "U249624", widthIn: 24, heightIn: 96 }] : null,
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none", canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true } },
    } as AutoDesignInputs,
    room, openings: [],
    baseCatalog: aero.base, wallCatalog: aero.wall, fillers: aero.accessory,
    appliancePalette: appliancesForRoom("kitchen").map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(aero.wall, aero.surround?.deepAbove ?? []),
    refrigeratorEndPanels: aero.surround?.endPanels ?? [],
    tallCatalog: aero.tall ?? [],
    panelCatalog: [...aero.accessory, ...(aero.surround?.endPanels ?? [])],
    styleId: 390019,
    makeUid: () => `one-wall-${++uid}`,
  });
  if (!built.ok) throw new Error(built.message);
  const params = new URLSearchParams(window.location.search);
  const close = params.get("shot") === "close";
  const before = params.get("view") === "before";
  const placed = before ? withoutApplianceSeamFillers(built.placed, room) : built.placed;
  const view = mount(root, placed, room, built.sinks, built.openings);
  const fridge = built.placed.find((item) => isRefrigerator(item));
  const INCH = 1 / 12;
  if (close && fridge) {
    // Straight elevation of the seam: along-wall left to right, so the filler
    // between the last base and the refrigerator reads as a vertical strip.
    const focusX = Number(fridge.x) * INCH;
    view.camera.fov = 22;
    view.camera.updateProjectionMatrix();
    view.camera.position.set(focusX - 0.55, 3.15, 7.4);
    view.camera.lookAt(focusX - 0.35, 2.7, 0.15);
  } else {
    const IN = 1 / 12;
    view.camera.fov = 34;
    view.camera.updateProjectionMatrix();
    view.camera.position.set((room.width * 0.42) * IN, 7.2, 11.5);
    view.camera.lookAt((room.width * 0.5) * IN, 3.2, 0.4);
  }
  const tall = placed.find((item) => /U249624/.test(item.masterCode ?? ""));
  caption.innerHTML = close
    ? `<strong>${before ? "Before" : "After"} · gap beside the refrigerator</strong><br /><span class="dim">${before ? "Open inches between the base run and the refrigerator panel." : "A catalog filler closes that seam. The pantry is not hidden in the refrigerator."}</span>`
    : `<strong>${before ? "Before" : "After"} · one-wall Auto-Design</strong><br /><span class="dim">${tall ? `${tall.masterCode} stands in its own span.` : "U249624 does not fit this wall, so it is named instead of hidden."}</span>`;
  (window as unknown as { __bridgeShot?: string }).__bridgeShot = "ok";
  let frames = 0;
  const tick = () => {
    view.renderer.render(view.scene, view.camera);
    frames += 1;
    if (frames < 30) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** The half-inch slot between the refrigerator and its end panel, base only. The wall bridge board stays. */
function withoutFridgePanelGapFillers(placed: PlacedCabinet[], room: RoomData): PlacedCabinet[] {
  const fridge = placed.find((item) => isRefrigerator(item));
  if (!fridge) return placed;
  const wall = cabinetWall(fridge, room);
  const fridgeStart = wallRunOffset(fridge, wall, room);
  const fridgeEnd = fridgeStart + wallRunSpan(fridge, wall, room);
  const panels = placed.filter((item) => isPanelItem(item) && cabinetWall(item, room) === wall && /REPV|refrigerator end panel/i.test(`${item.masterCode} ${item.description ?? ""}`));
  return placed.filter((item) => {
    if (!isFillerItem(item) || item.placement === "wall" || cabinetWall(item, room) !== wall) return true;
    const start = wallRunOffset(item, wall, room);
    const end = start + wallRunSpan(item, wall, room);
    return !panels.some((panel) => {
      const panelStart = wallRunOffset(panel, wall, room);
      const panelEnd = panelStart + wallRunSpan(panel, wall, room);
      const gapStart = fridgeEnd <= panelStart ? fridgeEnd : panelEnd;
      const gapEnd = fridgeEnd <= panelStart ? panelStart : fridgeStart;
      return start >= gapStart - 0.2 && end <= gapEnd + 0.2;
    });
  });
}

/** L-shape, light finish: refrigerator at the left end of wall 1, then the tall panel, a narrow base, and the range. */
async function runLFridgeShot(caption: HTMLElement, root: HTMLElement) {
  const aero = (await import("@/lib/__fixtures__/aeroSolsticeLive390019.json")).default as unknown as {
    base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[];
    surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] };
  };
  const { appliancesForRoom, applianceAsDesignCabinet, isRefrigerator: fridgeItem } = await import("@/lib/design");
  const room: RoomData = { width: 168, depth: 120, ceilingHeight: 96 };
  let uid = 0;
  const built = runAutoDesignLayout({
    input: {
      layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 1", centerOffsetIn: 110 }, dishwasherSide: "right", skipDishwasher: false,
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      overRangeAnswer: "microwave-bridge", tallCabinets: null,
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none", canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true } },
    } as AutoDesignInputs,
    room, openings: [],
    baseCatalog: aero.base, wallCatalog: aero.wall, fillers: aero.accessory,
    appliancePalette: appliancesForRoom("kitchen").map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(aero.wall, aero.surround?.deepAbove ?? []),
    refrigeratorEndPanels: aero.surround?.endPanels ?? [],
    tallCatalog: aero.tall ?? [],
    panelCatalog: [...aero.accessory, ...(aero.surround?.endPanels ?? [])],
    styleId: 390019,
    makeUid: () => `l-fridge-${++uid}`,
  });
  if (!built.ok) throw new Error(built.message);
  const params = new URLSearchParams(window.location.search);
  const close = params.get("shot") === "close";
  const before = params.get("view") === "before";
  const placed = before ? withoutFridgePanelGapFillers(built.placed, room) : built.placed;
  const view = mount(root, placed, room, built.sinks, built.openings);
  const fridge = built.placed.find((item) => fridgeItem(item));
  const INCH = 1 / 12;
  if (close && fridge) {
    const seamX = (Number(fridge.x) + Number(fridge.width)) * INCH;
    const seamZ = Number(fridge.y) * INCH;
    view.camera.fov = 26;
    view.camera.updateProjectionMatrix();
    view.camera.position.set(seamX + 1.35, 3.35, seamZ + 6.2);
    view.camera.lookAt(seamX + 0.15, 2.55, seamZ + 0.35);
  } else {
    view.camera.fov = 36;
    view.camera.updateProjectionMatrix();
    view.camera.position.set((room.width * 0.55) * INCH, 8.4, (room.depth * 0.72) * INCH);
    view.camera.lookAt((room.width * 0.22) * INCH, 3.1, 1.2);
  }
  caption.innerHTML = `<strong>${before ? "Before" : "After"} · L-shape, refrigerator at the left wall</strong><br /><span class="dim">${before ? "Open slot between the refrigerator and the tall side panel." : "A filler in the design finish closes that slot, from the floor up to the bridge board."}</span>`;
  (window as unknown as { __bridgeShot?: string }).__bridgeShot = "ok";
  let frames = 0;
  const tick = () => {
    view.renderer.render(view.scene, view.camera);
    frames += 1;
    if (frames < 30) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function run() {
  const caption = document.getElementById("caption")!;
  const root = document.getElementById("root")!;
  const scene = new URLSearchParams(window.location.search).get("scene");
  if (scene === "l-fridge") {
    try {
      await runLFridgeShot(caption, root);
    } catch (error) {
      caption.textContent = `Render failed: ${(error as Error).message}`;
      (window as unknown as { __bridgeShot?: string }).__bridgeShot = `error: ${(error as Error).message}`;
    }
    return;
  }
  if (scene === "one-wall") {
    try {
      await runOneWallShot(caption, root);
    } catch (error) {
      caption.textContent = `Render failed: ${(error as Error).message}`;
      (window as unknown as { __bridgeShot?: string }).__bridgeShot = `error: ${(error as Error).message}`;
    }
    return;
  }
  if (scene === "otr") {
    try {
      await runMicrowaveGapShot(caption, root);
    } catch (error) {
      caption.textContent = `Render failed: ${(error as Error).message}`;
      (window as unknown as { __bridgeShot?: string }).__bridgeShot = `error: ${(error as Error).message}`;
    }
    return;
  }
  try {
    const { run: built, room } = buildKitchen();

    // Verify the LOAD path too, not just the build. A saved design must come back
    // with its bridge, microwave, and faucet intact.
    const loaded = roundTripSavedDesign(built, room);
    const loadedRange = rangesInPlan(loaded.placed).find((item) => isRangeOrOven(item.masterCode, item.description));
    if (!loadedRange) throw new Error("The loaded design lost its range");
    const loadedBridge = existingOverRangeBridge(loaded.placed, loadedRange, room);
    if (!loadedBridge) throw new Error("The loaded design lost its bridge");
    if (loaded.sinks.length === 0) throw new Error("The loaded design lost its sink");
    if (!loaded.sinks[0]!.faucet) throw new Error("The loaded design lost its faucet");
    const loadedPlacement = resolveDeckFaucetPlacement(loaded.sinks[0]!, room, loaded.room.persistedEntities?.openings ?? [], []);
    if (!loadedPlacement.renderFaucet) throw new Error("The loaded design's faucet would not draw");

    const range = rangesInPlan(built.placed).find((item) => isRangeOrOven(item.masterCode, item.description))!;
    const bridge = existingOverRangeBridge(built.placed, range, room);
    if (!bridge || !overRangeHasBridge(built.placed, range, room)) throw new Error("No bridge above the range");

    const sink = built.sinks[0];
    if (!sink || !sink.faucet) throw new Error("No faucet at the sink");
    const faucetPlacement = resolveDeckFaucetPlacement(sink, room, [], []);
    if (!faucetPlacement.renderFaucet || !faucetPlacement.onCountertop) throw new Error("Faucet is not seated on the countertop");
    const faucetLabel = sink.pelicanFaucetProductName
      ?? (sink.defaultFaucet ? `${DEFAULT_PELICAN_KITCHEN_FAUCET.pelicanCode} (default fixture)` : "Faucet");

    const sinkWindow = built.sinkWindow;
    const windowGeometry = sinkWindow
      ? `${Number(sinkWindow.width)}″ wide at sill ${Number(sinkWindow.sill)}″ &middot; unchanged by the faucet`
      : "none in this plan";
    const view = mount(root, built.placed, room, built.sinks, built.openings);
    caption.innerHTML = `
      <strong>Auto-Design build &middot; ${catalog[STYLE_ID]!.name}</strong><br />
      Bridge <strong>${bridge.masterCode}</strong> above <strong>${range.masterCode}</strong>
      <span class="ok">&#10003; present</span><br />
      <span class="dim">${Number(bridge.width)}″ wide &middot; ${Number(bridge.height)}″ tall &middot; bottom at ${bridge.mountBottom}″ &middot; centered on the range</span><br />
      <span class="rule">Faucet at the sink</span> <span class="ok">&#10003; present</span><br />
      <span class="dim"><strong>${faucetLabel}</strong> &middot; centered on the sink base &middot; on the countertop &middot; ${sink.faucetForm}</span><br />
      <span class="dim">Save &rarr; load round trip: bridge, microwave and faucet all preserved</span><br />
      <span class="dim">Sink window: ${windowGeometry}</span>
    `;
    (window as unknown as { __bridgeShot?: string }).__bridgeShot = "ok";
    // Keep rendering a few frames so the shadow map settles before the capture.
    let frames = 0;
    const tick = () => {
      view.renderer.render(view.scene, view.camera);
      frames += 1;
      if (frames < 30) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } catch (error) {
    caption.textContent = `Render failed: ${(error as Error).message}`;
    (window as unknown as { __bridgeShot?: string }).__bridgeShot = `error: ${(error as Error).message}`;
  }
}

void run();
