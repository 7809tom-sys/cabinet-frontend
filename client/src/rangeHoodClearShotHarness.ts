/**
 * Screenshot harness: Auto Design kitchen with a decorative range hood.
 * Used only by e2e/no-bridge-above-range-hood.spec.ts.
 */
import * as THREE from "three";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import {
  mergeAutoDesignRefrigeratorCaps,
  runAutoDesignLayout,
  type AutoDesignLayoutSuccess,
} from "@/lib/autoDesignLayout";
import type { AutoDesignInputs } from "@/lib/autoDesignAutoBuild";
import {
  DEFAULT_ROOM,
  cabinetWall,
  isRangeOrOven,
  wallPlacementAt,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "@/lib/design";
import { existingOverRangeBridge, rangesInPlan } from "@/lib/overRangeFill";
import {
  addCabinet,
  existingCabinetSku,
  existingCabinetTransform,
} from "@/components/design/InteractiveRoom3D";
import { designerCatalogDoorProfile, doorStyleFinishColors } from "@/lib/doorStyleAppearance";

type StylePack = { name: string; base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[] };
const catalog = matrixCatalog as unknown as Record<string, StylePack>;
const STYLE_ID = "330002";

const APPLIANCE_PALETTE = [
  { id: 0, masterCode: "RANGE-30", description: '30" Range', category: "Appliance", subCategory: "Appliance", width: "30", depth: "25", height: "36", placement: "appliance" },
  { id: 4, masterCode: "HOOD-30", description: '30" Range Hood', category: "Appliance", subCategory: "Appliance", width: "30", depth: "18", height: "18", placement: "appliance" },
  { id: 5, masterCode: "MW-30", description: 'Over-Range Microwave 30"', category: "Appliance", subCategory: "Appliance", width: "30", depth: "15", height: "16", placement: "appliance" },
] as DesignCabinet[];

function inputs(answer: "hood" | "microwave-bridge"): AutoDesignInputs {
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
    overRangeAnswer: answer,
  } as AutoDesignInputs;
}

function buildKitchen(answer: "hood" | "microwave-bridge"): { run: AutoDesignLayoutSuccess; room: RoomData } {
  const pack = catalog[STYLE_ID]!;
  const room: RoomData = { ...DEFAULT_ROOM, width: 168, depth: 132, ceilingHeight: 96 };
  let uid = 0;
  const run = runAutoDesignLayout({
    input: inputs(answer),
    room,
    openings: [],
    baseCatalog: pack.base,
    wallCatalog: pack.wall,
    fillers: pack.accessory,
    appliancePalette: APPLIANCE_PALETTE,
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, []),
    refrigeratorEndPanels: [],
    styleId: Number(STYLE_ID),
    makeUid: () => `hood-shot-${++uid}`,
  } as never);
  if (!run.ok) throw new Error(run.message);
  return { run, room };
}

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

function wallCabinetsAboveHood(placed: readonly PlacedCabinet[], room: RoomData): PlacedCabinet[] {
  const hood = placed.find((item) => /^HOOD-/i.test(item.masterCode ?? ""));
  if (!hood) return [];
  const wall = cabinetWall(hood, room);
  return placed.filter((item) => {
    if (item.placement !== "wall") return false;
    if (cabinetWall(item, room) !== wall) return false;
    const hoodStart = hood.wallOffset ?? 0;
    const hoodEnd = hoodStart + (Number(hood.width) || 0);
    const start = item.wallOffset ?? 0;
    const end = start + (Number(item.width) || 0);
    return Math.min(hoodEnd, end) - Math.max(hoodStart, start) > 0.5;
  });
}

function mount(container: HTMLElement, placed: PlacedCabinet[], room: RoomData) {
  const width = container.clientWidth;
  const height = container.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  container.appendChild(renderer.domElement);
  renderer.domElement.style.width = `${width}px`;
  renderer.domElement.style.height = `${height}px`;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#eef1f4");
  const INCH = 1 / 12;
  const roomW = room.width * INCH;
  const roomD = room.depth * INCH;
  const ceiling = (room.ceilingHeight ?? 96) * INCH;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(roomW * 1.6, roomD * 1.8),
    new THREE.MeshStandardMaterial({ color: "#d9d3c7", roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(roomW / 2, 0, roomD / 2);
  scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: "#f6f4ef", roughness: 0.95 });
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, ceiling, 4 * INCH), wallMat);
  backWall.position.set(roomW / 2, ceiling / 2, -2 * INCH);
  scene.add(backWall);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(4 * INCH, ceiling, roomD), wallMat);
  leftWall.position.set(-2 * INCH, ceiling / 2, roomD / 2);
  scene.add(leftWall);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c7, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(roomW * 0.55, ceiling + 4, roomD * 0.35);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(-roomW * 0.6, ceiling * 0.8, roomD * 1.4);
  scene.add(fill);

  const { finish, profile } = stylePack();
  const root = new THREE.Group();
  scene.add(root);
  for (const cabinet of placed) {
    const sku = existingCabinetSku(cabinet, room);
    addCabinet(
      root,
      { ...sku, catalogImageUrl: null },
      cabinet.wallId ?? "top",
      { back: 0, left: 0, right: 0, front: 0 },
      room.width,
      room.depth,
      finish.face,
      "#eeeeee",
      profile as never,
      existingCabinetTransform(cabinet, room, placed),
      null,
      undefined,
      { countertop: null, selectedToeKick: false },
    );
  }

  const range = placed.find((item) => item.placement === "appliance" && isRangeOrOven(item.masterCode, item.description));
  const focusItem = range ?? placed[0]!;
  const w = Number(focusItem.width) || 30;
  const d = Number(focusItem.depth) || 24;
  const target = new THREE.Vector3(
    (Number(focusItem.x) + w / 2) * INCH,
    4.4,
    (Number(focusItem.y) + d / 2) * INCH,
  );
  const camera = new THREE.PerspectiveCamera(38, width / Math.max(height, 1), 0.1, 500);
  const distance = width < 500 ? 9.5 : width < 900 ? 8.4 : 7.6;
  camera.position.set(target.x - 0.4, target.y + 1.6, target.z + distance);
  camera.lookAt(target);
  renderer.render(scene, camera);
  return { renderer, scene, camera };
}

async function run() {
  const caption = document.getElementById("caption")!;
  const banner = document.getElementById("banner")!;
  const root = document.getElementById("root")!;
  const params = new URLSearchParams(window.location.search);
  const scene = params.get("scene") ?? "hood";
  try {
    if (scene === "otr") {
      const { run: built, room } = buildKitchen("microwave-bridge");
      const range = rangesInPlan(built.placed)[0]!;
      const bridge = existingOverRangeBridge(built.placed, range, room);
      const microwave = built.placed.find((item) => /^MW-/.test(item.masterCode ?? ""));
      if (!bridge) throw new Error("OTR kitchen lost its bridge");
      if (!microwave) throw new Error("OTR kitchen lost its microwave");
      const view = mount(root, built.placed, room);
      caption.innerHTML = `
        <strong>Auto Design · microwave and bridge</strong><br />
        Bridge <strong>${bridge.masterCode}</strong> above <strong>${microwave.masterCode}</strong>
        <span class="ok">kept</span><br />
        <span class="dim">Bridge cabinets still belong over an over-the-range microwave.</span>
      `;
      (window as unknown as { __hoodShot?: string }).__hoodShot = "ok";
      let frames = 0;
      const tick = () => {
        view.renderer.render(view.scene, view.camera);
        frames += 1;
        if (frames < 30) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return;
    }

    const { run: built, room } = buildKitchen("hood");
    const range = rangesInPlan(built.placed)[0]!;
    const hood = built.placed.find((item) => /^HOOD-/i.test(item.masterCode ?? ""));
    if (!hood) throw new Error("Auto Design did not place a range hood");
    const above = wallCabinetsAboveHood(built.placed, room);
    const bridge = existingOverRangeBridge(built.placed, range, room);

    let placed = built.placed;
    if (scene === "block") {
      const pack = catalog[STYLE_ID]!;
      const bridgeRow = pack.wall.find((row) => /^W3012$/i.test(row.masterCode.replace(/[^A-Z0-9]/gi, "")));
      if (bridgeRow && hood.wallOffset != null) {
        const spot = wallPlacementAt(hood.wallOffset, 30, 12, cabinetWall(hood, room), room);
        placed = [...built.placed, {
          uid: "manual-bridge-attempt",
          cabinetId: bridgeRow.id,
          masterCode: bridgeRow.masterCode,
          description: bridgeRow.description,
          placement: "wall",
          ...spot,
          width: 30,
          depth: 12,
          height: 12,
          mountBottom: 72,
          overRangeMicrowaveBridge: true,
        } as PlacedCabinet];
      }
      banner.style.display = "block";
      banner.textContent = "A cabinet cannot go above a range hood. Leave the wall above the hood open so the chimney can run up to the ceiling.";
    }

    const view = mount(root, placed, room);
    const open = above.length === 0 && !bridge;
    caption.innerHTML = `
      <strong>Auto Design · decorative range hood</strong><br />
      Hood <strong>${hood.masterCode}</strong> above <strong>${range.masterCode}</strong><br />
      ${open
        ? `<span class="ok">Wall above the hood is open</span>`
        : `<span class="bad">Cabinet above the hood: ${(bridge ?? above[0])?.masterCode ?? "wall cabinet"}</span>`}<br />
      <span class="dim">${scene === "block" ? "Manual placement of a bridge above the hood is blocked." : "No bridge or wall cabinet in the hood’s vertical span."}</span>
    `;
    (window as unknown as { __hoodShot?: string; __hoodShotMeta?: unknown }).__hoodShot = "ok";
    (window as unknown as { __hoodShotMeta?: unknown }).__hoodShotMeta = {
      hood: hood.masterCode,
      cabinetsAbove: above.map((item) => item.masterCode),
      bridge: bridge?.masterCode ?? null,
      scene,
    };
    let frames = 0;
    const tick = () => {
      view.renderer.render(view.scene, view.camera);
      frames += 1;
      if (frames < 30) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  } catch (error) {
    caption.textContent = `Render failed: ${(error as Error).message}`;
    (window as unknown as { __hoodShot?: string }).__hoodShot = `error: ${(error as Error).message}`;
  }
}

void run();
