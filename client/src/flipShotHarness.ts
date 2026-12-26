/**
 * Blind-test pictures for Flip My Kitchen. Known kitchens go through the real Flip
 * handoff and are drawn by the real 3D engine from several cameras. Nothing in the
 * picture names a cabinet or gives a size; the answers are exposed separately on
 * `window.__flipShot` for the scorer. Not part of the app bundle.
 */
import * as THREE from "three";
import {
  addCabinet,
  addSinkFixture,
  addThreeDElectricalPlan,
  addThreeDStandardCountertops,
  addWallOpening,
  existingCabinetSku,
  existingCabinetTransform,
} from "@/components/design/InteractiveRoom3D";
import { makeSinkForCabinet, type PlacedCabinet } from "@/lib/design";
import { designerCatalogDoorProfile, doorStyleFinishColors } from "@/lib/doorStyleAppearance";
import { buildElectricalPlan } from "@/lib/electricalPlan";
import { resolveDeckFaucetPlacement } from "@/lib/faucetPlacement";
import { mapFlipHandoffToDesigner } from "@/lib/flipDesignerHandoff";
import { buildFlipDesignerHandoffPayload } from "@/lib/flipPhase3Quote";
import { FLIP_BLIND_KITCHENS } from "@/lib/flipBlindKitchens";
import { flipDesignerRoomSize } from "@shared/flipMyKitchen";

const INCH = 1 / 12;
const STYLES = [
  { styleCode: "SW", ourName: "Shaker White", color: "#e8e2d6" },
  { styleCode: "DN", ourName: "Designer Natural", color: "#d4b896" },
  { styleCode: "GR", ourName: "Shaker Gray", color: "#a9adb0" },
];
type Shot = { x: number; y: number; z: number; tx: number; ty: number; tz: number; fov: number };

function shots(w: number, d: number, straight: boolean): Record<string, Shot> {
  const back = straight ? w * 0.72 + 24 : Math.max(d + 40, w * 0.85);
  return {
    front: { x: w / 2, y: 58, z: back, tx: w / 2, ty: 46, tz: 0, fov: 60 },
    "from-left": { x: w * (straight ? 0.1 : 0.14), y: 62, z: straight ? w * 0.8 : d + 40, tx: w * 0.62, ty: 42, tz: d * 0.1, fov: 66 },
    "from-right": { x: w * (straight ? 0.9 : 0.86), y: 62, z: straight ? w * 0.8 : d + 40, tx: w * 0.38, ty: 42, tz: d * 0.1, fov: 66 },
    high: { x: w / 2, y: 92, z: back * 0.95, tx: w / 2, ty: 38, tz: d * 0.15, fov: 62 },
    phone: { x: w * 0.42, y: 60, z: back * 0.86, tx: w * 0.52, ty: 45, tz: 0, fov: 74 },
  };
}

async function run() {
  const params = new URLSearchParams(location.search);
  const index = Number(params.get("kitchen") ?? 0);
  const name = params.get("shot") ?? "front";
  const kitchen = FLIP_BLIND_KITCHENS[index]!;
  const size = flipDesignerRoomSize(kitchen.walls as never);
  const payload = buildFlipDesignerHandoffPayload({
    walls: kitchen.walls, widthIn: size.width, depthIn: size.depth, ceilingHeightIn: 96, isAda: false, mode: "reface", roomType: "kitchen",
  });
  const { room, placed, openings } = mapFlipHandoffToDesigner(payload);
  const container = document.getElementById("root")!;
  const width = container.clientWidth;
  const height = container.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, stencil: true });
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#e9ebec");
  const w = room.width * INCH;
  const d = room.depth * INCH;
  const h = 8;
  const plane = (pw: number, ph: number, color: string) => new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
  const floor = plane(w, d + 12, "#b89778");
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(w / 2, 0, (d + 12) / 2);
  const rear = plane(w, h, "#efece6");
  rear.position.set(w / 2, h / 2, 0);
  scene.add(floor, rear);
  const sides = new Set(placed.map((item) => item.wallId));
  for (const side of ["left", "right"] as const) {
    if (!sides.has(side) && kitchen.walls.length > 1 && !openings.some((opening) => opening.side === side)) continue;
    if (kitchen.walls.length === 1) continue;
    const wall = plane(d, h, "#e6e2da");
    wall.rotation.y = side === "left" ? Math.PI / 2 : -Math.PI / 2;
    wall.position.set(side === "left" ? 0 : w, h / 2, d / 2);
    scene.add(wall);
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c7, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(w * 0.7, 11, d * 1.3);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6);
  fill.position.set(-w * 0.5, 7, d * 1.4);
  scene.add(key, fill);

  const base = STYLES[index % STYLES.length]!;
  const style = { id: 330002, aliasName: base.ourName, doorStyle: "Shaker", doorPanelType: "Recessed Panel", distributorId: 210001, ...base } as never;
  const finish = doorStyleFinishColors(style);
  const profile = designerCatalogDoorProfile(style);
  const root = new THREE.Group();
  scene.add(root);
  const isSink = (item: PlacedCabinet) => item.placement === "base" && /sink/i.test(item.description ?? "");
  const groups = new Map<string, THREE.Object3D[]>();
  for (const cabinet of placed) {
    const before = root.children.length;
    addCabinet(root, { ...existingCabinetSku(cabinet, room), catalogImageUrl: null } as never, cabinet.wallId ?? "top", { back: 0, left: 0, right: 0, front: 0 }, room.width, room.depth, finish.face, "#e9e7e2", profile as never, existingCabinetTransform(cabinet, room, placed), null, undefined, { countertop: null, suppressCountertop: true });
    groups.set(cabinet.uid, root.children.slice(before));
  }
  const sinks = placed.filter(isSink).map((item) => makeSinkForCabinet("single", item, room));
  addThreeDStandardCountertops(root, room, placed, "#d8d6d0", null, null, [], sinks);
  for (const opening of openings) addWallOpening(root, opening, room);
  for (const sink of sinks) addSinkFixture(root, sink, resolveDeckFaucetPlacement(sink, room, openings, []));
  const electrical = buildElectricalPlan({ room, placed, openings, sinks } as never);
  addThreeDElectricalPlan(root, electrical, room);

  const shot = shots(room.width, room.depth, kitchen.walls.length === 1)[name]!;
  const camera = new THREE.PerspectiveCamera(shot.fov, width / height, 0.1, 300);
  camera.position.set(shot.x * INCH, shot.y * INCH, shot.z * INCH);
  camera.lookAt(shot.tx * INCH, shot.ty * INCH, shot.tz * INCH);
  camera.updateMatrixWorld(true);
  scene.updateMatrixWorld(true);
  renderer.render(scene, camera);
  await new Promise((resolve) => setTimeout(resolve, 250));
  renderer.render(scene, camera);

  // Answer key: a cabinet counts only when its whole face is inside the picture.
  const answers = placed.map((item) => {
    const box = new THREE.Box3();
    for (const object of groups.get(item.uid) ?? []) box.expandByObject(object);
    const xs: number[] = [];
    const ys: number[] = [];
    for (const px of [box.min.x, box.max.x]) for (const py of [box.min.y, box.max.y]) for (const pz of [box.min.z, box.max.z]) {
      const point = new THREE.Vector3(px, py, pz).project(camera);
      xs.push((point.x + 1) / 2);
      ys.push((1 - point.y) / 2);
    }
    const inFrame = !box.isEmpty() && Math.min(...xs) >= 0 && Math.max(...xs) <= 1 && Math.min(...ys) >= 0 && Math.max(...ys) <= 1;
    // Sample the item's area of the picture; most of it must really be this item.
    const own = new Set((groups.get(item.uid) ?? []).flatMap((object) => { const list: THREE.Object3D[] = []; object.traverse((node) => list.push(node)); return list; }));
    let seen = 0;
    if (inFrame) for (let a = 1; a <= 6; a += 1) for (let b = 1; b <= 6; b += 1) {
      const sx = Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * a) / 7;
      const sy = Math.min(...ys) + ((Math.max(...ys) - Math.min(...ys)) * b) / 7;
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(sx * 2 - 1, 1 - sy * 2), camera);
      const hit = ray.intersectObject(root, true).find((entry) => (entry.object as THREE.Mesh).isMesh);
      if (hit && own.has(hit.object)) seen += 1;
    }
    return { code: item.masterCode, wall: item.wallId, offset: item.wallOffset, width: item.width, height: item.height, bottom: item.mountBottom ?? 0, visible: seen >= 16 };
  });
  (window as unknown as { __flipShot: unknown }).__flipShot = {
    kitchen: kitchen.name, shot: name, room, outlets: electrical.outlets.length,
    walls: kitchen.walls.map((wall) => ({ kind: wall.kind, lengthIn: wall.lengthIn })), answers,
  };
}

run().catch((error) => { (window as unknown as { __flipShot: unknown }).__flipShot = { error: String(error?.stack ?? error) }; });
