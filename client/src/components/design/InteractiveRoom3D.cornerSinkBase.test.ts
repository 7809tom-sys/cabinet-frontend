import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { DEFAULT_ROOM, makeSinkForCabinet, type PlacedCabinet } from "@/lib/design";
import {
  addCabinet,
  addSinkFixture,
  diagonalCornerToeKickVertices,
  existingCabinetSku,
  existingCabinetTransform,
  sinkFaucetTransform,
  sinkFaucetWorldForward,
  sinkFixtureTransform,
} from "./InteractiveRoom3D";
import { placePelicanFaucet } from "@/lib/pelicanFaucetMesh";

const room = { ...DEFAULT_ROOM, width: 144, depth: 120 };

const cornerSink = {
  uid: "csb36",
  cabinetId: 36,
  masterCode: "CSB36",
  description: '36" Corner Sink Base',
  placement: "base",
  x: 0,
  y: 0,
  width: 36,
  depth: 36,
  height: 34.5,
  rotation: 0,
  wallId: "top",
  numberOfDoors: 1,
  numberOfDrawers: 0,
  cornerType: "diagonal",
} as PlacedCabinet;

describe("corner sink base 3D platform and sink", () => {
  it("keeps the toe-kick platform inside the diagonal footprint", () => {
    const vertices = diagonalCornerToeKickVertices(3, 3, 0.25, 24 / 36);
    const rightReturn = vertices.filter((point) => point.x > 1.2);
    const leftReturn = vertices.filter((point) => point.z > 1.2);
    // Wall corner is at -1.5 ft. A 24" leg, recessed 3", ends near 0.25 ft.
    expect(Math.max(...rightReturn.map((point) => point.z))).toBeGreaterThan(0.15);
    expect(Math.max(...leftReturn.map((point) => point.x))).toBeGreaterThan(0.15);
    expect(vertices.some((point) => point.x > 1.3 && point.z > 1.3)).toBe(false);
  });

  it("draws a pentagon toe kick for CSB36 and a square kick for a straight sink base", () => {
    const root = new THREE.Group();
    addCabinet(
      root,
      existingCabinetSku(cornerSink, room),
      null,
      {},
      144,
      120,
      "#8a9a7b",
      "#f8f8f6",
      undefined,
      existingCabinetTransform(cornerSink, room),
      undefined,
      undefined,
      { selectedToeKick: true },
    );
    const kicks: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && (node.userData.diagonalCornerSinkToeKick || node.userData.baseToeKick)) kicks.push(node);
    });
    expect(kicks.some((kick) => kick.userData.diagonalCornerSinkToeKick)).toBe(true);
    expect(kicks.some((kick) => kick.userData.continuousRunOverlap)).toBe(false);
    const platform = kicks.find((kick) => kick.userData.diagonalCornerBottomPlatform)!;
    platform.geometry.computeBoundingBox();
    const box = platform.geometry.boundingBox!;
    // The recessed platform follows the 24" returns and stays inside the
    // clipped diagonal instead of filling the 36" square.
    expect(box.max.x).toBeLessThan(1.45);
    expect(box.max.z).toBeLessThan(1.45);
    const positions = platform.geometry.getAttribute("position");
    let returnZ = -Infinity;
    const point = new THREE.Vector3();
    for (let index = 0; index < positions.count; index += 1) {
      point.fromBufferAttribute(positions, index);
      if (point.x > 1.1) returnZ = Math.max(returnZ, point.z);
    }
    expect(returnZ).toBeGreaterThan(0.1);

    const straight = {
      ...cornerSink,
      uid: "sb36",
      masterCode: "SB36",
      description: '36" Sink Base',
      depth: 24,
      cornerType: null,
      x: 48,
    } as PlacedCabinet;
    const straightRoot = new THREE.Group();
    addCabinet(
      straightRoot,
      existingCabinetSku(straight, room),
      null,
      {},
      144,
      120,
      "#8a9a7b",
      "#f8f8f6",
      undefined,
      existingCabinetTransform(straight, room),
    );
    let squareKick = false;
    straightRoot.traverse((node) => {
      if (node instanceof THREE.Mesh && node.userData.continuousRunOverlap) squareKick = true;
      if (node instanceof THREE.Mesh && node.userData.diagonalCornerSinkToeKick) squareKick = false;
    });
    expect(squareKick).toBe(true);
  });

  it("rotates the sink assembly, including the faucet, with the diagonal front", () => {
    const sink = { ...makeSinkForCabinet("single", cornerSink, room), faucet: true, faucetOverallHeight: 8, faucetSpoutLength: 8, faucetSpoutHeight: 6, faucetForm: "pull-down" as const };
    const transform = sinkFixtureTransform(sink);
    expect(transform.rotation).toBeCloseTo(Math.PI / 4, 5);
    const root = new THREE.Group();
    addSinkFixture(root, sink);
    const fixture = root.children.find((child) => child.userData.sinkFixtureGroup);
    expect(fixture?.rotation.y).toBeCloseTo(transform.rotation, 5);
    let faucet: THREE.Object3D | undefined;
    fixture?.traverse((node) => {
      if (node.userData.sinkFaucetBase) faucet = node;
    });
    expect(faucet).toBeDefined();
    root.updateMatrixWorld(true);
    const faucetWorld = faucet!.getWorldPosition(new THREE.Vector3());
    const bowl = sinkFixtureTransform(sink);
    // The faucet stays on the basin's back edge, toward the room corner, rather
    // than square to the top wall.
    expect(faucetWorld.x).toBeLessThan(bowl.x);
    expect(faucetWorld.z).toBeLessThan(bowl.z);
    const unrotated = sinkFaucetTransform({ ...sink, planRotation: 0 });
    expect(Math.hypot(faucetWorld.x - bowl.x, faucetWorld.z - bowl.z)).toBeGreaterThan(0.05);
    expect(unrotated.x).toBeCloseTo(bowl.x, 5);
  });

  it.each([
    { name: "top-left", x: 0, y: 0, rotation: 0, wallId: "top" },
    { name: "top-right", x: 108, y: 0, rotation: 90, wallId: "top" },
    { name: "bottom-right", x: 108, y: 84, rotation: 180, wallId: "bottom" },
    { name: "bottom-left", x: 0, y: 84, rotation: 270, wallId: "left" },
  ])("points the $name corner faucet spout over the basin", ({ x, y, rotation, wallId }) => {
    const cabinet = { ...cornerSink, x, y, rotation, wallId };
    const sink = { ...makeSinkForCabinet("single", cabinet, room), faucet: true };
    const bowl = sinkFixtureTransform(sink);
    const forward = sinkFaucetWorldForward(sink);
    const root = new THREE.Group();
    addSinkFixture(root, { ...sink, faucetOverallHeight: 16, faucetSpoutLength: 9, faucetSpoutHeight: 6, faucetForm: "articulated-swing" });
    root.updateMatrixWorld(true);
    let base: THREE.Object3D | undefined;
    root.traverse((node) => {
      if (node.userData.sinkFaucetBase) base = node;
    });
    const mount = base!.getWorldPosition(new THREE.Vector3());
    const towardBowl = { x: bowl.x - mount.x, z: bowl.z - mount.z };
    const towardLength = Math.hypot(towardBowl.x, towardBowl.z) || 1;
    expect(forward.x).toBeCloseTo(towardBowl.x / towardLength, 5);
    expect(forward.z).toBeCloseTo(towardBowl.z / towardLength, 5);

    // PL-8206's mesh points its spout along local -X. After the fixture turn,
    // that spout tip must land on the basin side of the deck mount.
    const template = new THREE.Group();
    const tip = new THREE.Object3D();
    tip.position.set(-0.4, 0.2, 0);
    tip.name = "spout-tip";
    template.add(tip);
    const yaw = sinkFixtureTransform(sink).rotation;
    const pivot = placePelicanFaucet(template, forward.x, forward.z, "-x", yaw);
    const fixture = new THREE.Group();
    fixture.position.set(bowl.x, 0, bowl.z);
    fixture.rotation.y = yaw;
    const holder = new THREE.Group();
    const unrotatedMount = sinkFaucetTransform(sink);
    holder.position.set(unrotatedMount.x - bowl.x, 0, unrotatedMount.z - bowl.z);
    holder.add(pivot);
    fixture.add(holder);
    fixture.updateMatrixWorld(true);
    let clonedTip: THREE.Object3D | undefined;
    pivot.traverse((node) => {
      if (node.name === "spout-tip") clonedTip = node;
    });
    const tipWorld = clonedTip!.getWorldPosition(new THREE.Vector3());
    const tipFromMount = { x: tipWorld.x - mount.x, z: tipWorld.z - mount.z };
    expect(tipFromMount.x * forward.x + tipFromMount.z * forward.z).toBeGreaterThan(0.2);
    expect(Math.hypot(tipWorld.x - bowl.x, tipWorld.z - bowl.z)).toBeLessThan(Math.hypot(mount.x - bowl.x, mount.z - bowl.z));
  });

  it.each([
    { name: "CSB36", masterCode: "CSB36", description: '36" Corner Sink Base' },
    { name: "DCSB36", masterCode: "DCSB36", description: '36" Diagonal Corner Sink Base' },
  ])("brings each $name leg 24 inches out from its wall", ({ masterCode, description }) => {
    const cabinet = { ...cornerSink, masterCode, description, depth: 24 };
    const root = new THREE.Group();
    addCabinet(
      root,
      existingCabinetSku(cabinet, room),
      null,
      {},
      144,
      120,
      "#8a9a7b",
      "#f8f8f6",
      undefined,
      existingCabinetTransform(cabinet, room),
    );
    let wedge: THREE.Mesh | undefined;
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && node.userData.diagonalCornerWedge) wedge = node;
    });
    expect(wedge).toBeDefined();
    const position = wedge!.geometry.getAttribute("position");
    let maxX = -Infinity;
    let maxZ = -Infinity;
    const vertex = new THREE.Vector3();
    for (let index = 0; index < position.count; index += 1) {
      vertex.fromBufferAttribute(position, index);
      maxX = Math.max(maxX, vertex.x);
      maxZ = Math.max(maxZ, vertex.z);
    }
    // Local wall corner is at -1.5 ft. A 24" return ends at +0.5 ft.
    expect(maxX).toBeCloseTo(1.5, 5);
    expect(maxZ).toBeCloseTo(1.5, 5);
    let returnDepth = 0;
    for (let index = 0; index < position.count; index += 1) {
      vertex.fromBufferAttribute(position, index);
      if (Math.abs(vertex.x - 1.5) < 1e-4) returnDepth = Math.max(returnDepth, vertex.z - (-1.5));
    }
    expect(returnDepth * 12).toBeCloseTo(24, 4);
  });

  it("keeps the corner faucet on the back deck, closer to the room corner than the basin", () => {
    const sink = { ...makeSinkForCabinet("single", cornerSink, room), faucet: true };
    const bowl = sinkFixtureTransform(sink);
    const root = new THREE.Group();
    addSinkFixture(root, { ...sink, faucetOverallHeight: 12.8, faucetSpoutLength: 7.06, faucetSpoutHeight: 8.4, faucetForm: "standard-arc" });
    root.updateMatrixWorld(true);
    let base: THREE.Object3D | undefined;
    root.traverse((node) => {
      if (node.userData.sinkFaucetBase) base = node;
    });
    const mount = base!.getWorldPosition(new THREE.Vector3());
    const corner = { x: 0, z: 0 };
    expect(Math.hypot(mount.x - corner.x, mount.z - corner.z)).toBeLessThan(Math.hypot(bowl.x - corner.x, bowl.z - corner.z));
    const forward = sinkFaucetWorldForward(sink);
    expect(forward.x).toBeGreaterThan(0.5);
    expect(forward.z).toBeGreaterThan(0.5);
  });

  it("keeps a straight sink-base faucet aimed from the back deck into the basin", () => {
    const straight = {
      ...cornerSink,
      uid: "sb36",
      masterCode: "SB36",
      description: '36" Sink Base',
      depth: 24,
      cornerType: null,
      x: 48,
      wallId: "top",
      rotation: 0,
    };
    const sink = { ...makeSinkForCabinet("single", straight, room), faucet: true };
    expect(sink.planRotation ?? 0).toBe(0);
    const forward = sinkFaucetWorldForward(sink);
    expect(forward.x).toBeCloseTo(0, 5);
    expect(forward.z).toBeCloseTo(1, 5);
  });
});
