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
  sinkFixtureTransform,
} from "./InteractiveRoom3D";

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
    const vertices = diagonalCornerToeKickVertices(3, 3, 0.25);
    const maxX = Math.max(...vertices.map((point) => point.x));
    const maxZ = Math.max(...vertices.map((point) => point.z));
    // The square envelope reaches 1.5. The clipped platform stops short of the
    // cut-away room corner and stays inside the recessed diagonal.
    expect(maxX).toBeLessThan(1.4);
    expect(maxZ).toBeLessThan(1.4);
    expect(vertices.some((point) => point.x > 1.2 && point.z > 1.2)).toBe(false);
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
    expect(box.max.x).toBeLessThan(1.45);
    expect(box.max.z).toBeLessThan(1.45);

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
});
