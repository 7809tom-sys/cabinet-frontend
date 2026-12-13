/**
 * Dev-only before/after for the raised DLC door construction.
 *
 * Renders the same B18 cabinet twice through the real `addCabinet` pipeline, at
 * a product-studio angle. Both panes get one neutral wood finish so the image
 * compares door construction only:
 *
 * - before: the old single sloped bevel, center panel proud of the frame, and
 *   the catalog row's flat slab drawer;
 * - after: the stepped cove/ogee molding, the recessed raised center, and the
 *   five-piece raised drawer the catalog photo actually shows.
 */
import * as THREE from "three";
import { addCabinet, createThreeDDesignerRoomEnvironment } from "@/components/design/InteractiveRoom3D";
import { designerCatalogDoorProfile, doorStyleFinishColors } from "@/lib/doorStyleAppearance";
import { designerFacePlan } from "@/lib/designerFacePlan";

const STYLE = {
  id: 600010,
  distributorId: 450001,
  styleCode: "DL-DC",
  ourName: "Dark Caramel",
  color: "Dark Caramel",
  woodSpecies: "maple",
  doorStyle: "Raised Panel",
  panelConstruction: "raised",
  // The catalog photo's proportions: ~2.5 in frame on the sample door.
  railWidth: "2.50",
  stileWidth: "2.50",
  bevelWidth: "0.50",
  insideEdgeProfile: "cove",
  drawerFrontType: "slab",
  grainDirection: "none",
  finishSheen: "satin",
  doorSampleImageUrl: "",
} as const;

const INCH = 1 / 12;
const SKU = {
  placementUid: "door-style-b18",
  masterCode: "B18",
  description: '18" Base Cabinet',
  placementType: "base",
  width: 18,
  depth: 24,
  height: 34.5,
  numberOfDoors: 1,
  numberOfDrawers: 1,
  category: "Base",
  subCategory: "Standard Base",
};

type Mode = "before" | "after";

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** One finish on every cabinet part, so only the construction differs. */
function applyStudioFinish(root: THREE.Object3D) {
  const material = new THREE.MeshStandardMaterial({
    color: "#6a4631",
    roughness: 0.5,
    metalness: 0.02,
  });
  root.traverse((node) => {
    const mesh = node as THREE.Mesh & { userData: Record<string, unknown> };
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const source = mesh.material as THREE.MeshStandardMaterial;
    if (source?.transparent) return;
    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

async function renderPane(pane: HTMLElement, mode: Mode) {
  const width = pane.clientWidth;
  const height = pane.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  pane.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#6f6a64");
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const environment = createThreeDDesignerRoomEnvironment();
  const environmentTarget = pmrem.fromScene(environment.scene, 0.04);
  environment.dispose();
  scene.environment = environmentTarget.texture;
  scene.environmentIntensity = 0.55;

  scene.add(new THREE.HemisphereLight("#ffffff", "#8c8378", 0.7));
  const key = new THREE.DirectionalLight("#fff6ea", 2.3);
  key.position.set(4, 6, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 20;
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -1;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.01;
  scene.add(key);
  const fill = new THREE.DirectionalLight("#e8eef7", 0.8);
  fill.position.set(-5, 3, 5);
  scene.add(fill);
  const rim = new THREE.DirectionalLight("#fff2df", 1.0);
  rim.position.set(-2, 5, -6);
  scene.add(rim);

  const baseProfile = designerCatalogDoorProfile(STYLE as never)!;
  const profile = mode === "before"
    // The old renderer ignored the cove field (single bevel) and honored the
    // row's slab drawer.
    ? { ...baseProfile, insideEdgeProfile: "bevel", drawerFrontType: "slab" as const }
    : baseProfile;
  const face = designerFacePlan(STYLE as never, "base")!;
  const root = new THREE.Group();
  scene.add(root);
  addCabinet(
    root,
    SKU as never,
    null,
    {},
    144,
    120,
    doorStyleFinishColors(STYLE as never).face,
    "#f2efe9",
    profile,
    { x: 2.2, z: 0.55, rotation: 0 },
    face.doorUrl,
    undefined,
    {
      drawerSampleUrl: face.drawerUrl,
      faceSourceKind: face.sourceKind,
      faceCrop: face.dlcCrop as never,
      selectedToeKick: true,
      hardwareStyleId: "none",
    },
  );

  // Let the real DLC materials finish loading, then put both panes on the same
  // neutral wood so the comparison is construction, not color.
  await wait(1200);
  applyStudioFinish(root);

  const cabinetBounds = new THREE.Box3().setFromObject(root);
  const cabinetCenter = cabinetBounds.getCenter(new THREE.Vector3());
  const frontZ = cabinetBounds.max.z;
  const targetY = cabinetBounds.min.y + (cabinetBounds.max.y - cabinetBounds.min.y) * 0.62;
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.05, 100);
  const target = new THREE.Vector3(cabinetCenter.x, targetY, frontZ - 0.5);
  camera.position.set(cabinetCenter.x + 0.38, targetY + 0.2, frontZ + 3.7);
  camera.lookAt(target);
  renderer.render(scene, camera);
  requestAnimationFrame(() => renderer.render(scene, camera));

  const roles: Record<string, string> = {};
  root.traverse((node) => {
    const mesh = node as THREE.Mesh & { userData: Record<string, unknown> };
    if (!mesh.isMesh) return;
    const role = mesh.userData.steppedMolding ? "steppedMolding"
      : mesh.userData.raisedPanelBevel ? "bevel"
      : mesh.userData.raisedCenterPanel ? "center"
      : mesh.userData.cabinetDrawerFront ? "drawer"
      : null;
    if (role && !roles[role]) roles[role] = "present";
  });
  console.log(mode, roles);
}

async function run() {
  const reference = document.getElementById("ref") as HTMLImageElement;
  reference.src = "/dev/doorstyle-reference.png";
  await Promise.all([
    renderPane(document.getElementById("pane-before")!, "before"),
    renderPane(document.getElementById("pane-after")!, "after"),
  ]);
  (window as unknown as { __beforeAfterReady?: boolean }).__beforeAfterReady = true;
}

void run();
