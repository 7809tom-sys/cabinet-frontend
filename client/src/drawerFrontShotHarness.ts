/**
 * Dev-only capture of Slim Dove White (Preston slim shaker, style 390016) as
 * the 3D Designer builds it: a base with a top drawer, a sink base with false
 * fronts, and a drawer base beside a range.
 *
 * Loaded from /dev/drawer-front-shot.html. Imported by nothing in the app.
 */
import * as THREE from "three";
import { addCabinet } from "@/components/design/InteractiveRoom3D";
import { designerCatalogDoorProfile, doorStyleFinishColors } from "@/lib/doorStyleAppearance";

const SLIM_DOVE_WHITE = {
  id: 390016,
  distributorId: 180001,
  distributorName: "Preston",
  styleCode: "SDW",
  ourName: "Slim Dove White",
  aliasName: "Aero Blanc (Preston)",
  color: "#f7f6f3",
  finish: "Painted",
  doorStyle: "Slim Shaker",
  doorPanelType: "Slim Shaker",
  panelConstruction: "flat",
  railWidth: 1,
  stileWidth: 1,
} as const;

type ShotSku = {
  placementUid: string;
  masterCode: string;
  description: string;
  placementType: "base" | "appliance";
  width: number;
  height: number;
  depth: number;
  numberOfDoors: number;
  numberOfDrawers: number;
  x: number;
};

const RUN: ShotSku[] = [
  {
    placementUid: "base",
    masterCode: "B30",
    description: '30" Base Cabinet',
    placementType: "base",
    width: 30,
    height: 34.5,
    depth: 24,
    numberOfDoors: 2,
    numberOfDrawers: 1,
    x: 15,
  },
  {
    placementUid: "sink",
    masterCode: "SB36",
    description: '36" Sink Base',
    placementType: "base",
    width: 36,
    height: 34.5,
    depth: 24,
    numberOfDoors: 2,
    numberOfDrawers: 1,
    x: 48,
  },
  {
    placementUid: "range",
    masterCode: "RANGE-30",
    description: '30" Range',
    placementType: "appliance",
    width: 30,
    height: 36,
    depth: 25,
    numberOfDoors: 0,
    numberOfDrawers: 0,
    x: 81,
  },
  {
    placementUid: "drawers",
    masterCode: "3DB30",
    description: '30" Three Drawer Base',
    placementType: "base",
    width: 30,
    height: 34.5,
    depth: 24,
    numberOfDoors: 0,
    numberOfDrawers: 3,
    x: 111,
  },
];

function railCount(root: THREE.Object3D, masterCode: string, role: "door" | "drawer") {
  let count = 0;
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.userData.physicalRail) return;
    if (node.parent?.userData.faceRole !== role) return;
    let current: THREE.Object3D | null = node;
    let code = "";
    while (current) {
      if (typeof current.userData.masterCode === "string") {
        code = current.userData.masterCode;
        break;
      }
      current = current.parent;
    }
    if (code === masterCode) count += 1;
  });
  return count;
}

function build() {
  const style = SLIM_DOVE_WHITE as never;
  const finish = doorStyleFinishColors(style);
  const profile = designerCatalogDoorProfile(style);
  const root = new THREE.Group();
  for (const sku of RUN) {
    addCabinet(
      root,
      sku as never,
      null,
      {},
      144,
      120,
      finish.face,
      "#e4e0d8",
      profile as never,
      { x: sku.x, z: 12, rotation: 0 },
    );
  }
  return { root, finish, profile };
}

function frameScene(root: THREE.Group) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#d7d3cb");
  scene.add(new THREE.HemisphereLight("#fff8ee", "#8d8680", 0.85));
  const key = new THREE.DirectionalLight("#fff4e4", 1.35);
  key.position.set(2.2, 4.5, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight("#d5e2ef", 0.45);
  fill.position.set(-3, 2, 4);
  scene.add(fill);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 8),
    new THREE.MeshStandardMaterial({ color: "#cfc8be", roughness: 0.9 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(5.2, 0, 1.2);
  scene.add(floor);
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(14, 8, 0.08),
    new THREE.MeshStandardMaterial({ color: "#efece6", roughness: 0.92 }),
  );
  wall.position.set(5.2, 4, -0.15);
  scene.add(wall);
  scene.add(root);

  const camera = new THREE.PerspectiveCamera(32, 1280 / 720, 0.05, 80);
  const bounds = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  bounds.getCenter(center);
  camera.position.set(center.x + 1.15, center.y + 0.55, bounds.max.z + 4.6);
  camera.lookAt(center.x, center.y + 0.05, center.z);
  return { scene, camera };
}

function run() {
  const host = document.getElementById("pane")!;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(1280, 720, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  host.appendChild(renderer.domElement);

  const built = build();
  const { scene, camera } = frameScene(built.root);
  renderer.render(scene, camera);

  const fronts = RUN.filter((sku) => sku.placementType === "base").map((sku) => ({
    masterCode: sku.masterCode,
    doorRails: railCount(built.root, sku.masterCode, "door"),
    drawerRails: railCount(built.root, sku.masterCode, "drawer"),
  }));
  (window as unknown as { __drawerFrontShot?: unknown }).__drawerFrontShot = {
    style: "Slim Dove White",
    doorStyle: built.profile?.doorStyle ?? null,
    railWidth: built.profile?.railWidth ?? null,
    drawerFrontType: built.profile?.drawerFrontType ?? null,
    fronts,
  };
}

run();
