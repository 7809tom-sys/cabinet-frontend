import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { addCabinet, existingCabinetSku, existingCabinetTransform, threeDBlindCornerFrontLayout } from "./InteractiveRoom3D";
import { blindCornerDoorSide, blindCornerPullPlacement, type PlacedCabinet, type RoomData } from "@/lib/design";

const ROOM: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };

function bbc(swing: "left" | "right"): PlacedCabinet {
  const base = {
    uid: `bbc-${swing}`,
    cabinetId: 9390015,
    masterCode: "BBC-36",
    description: '36" Blind Corner Base Cabinet',
    category: "Base",
    subCategory: "Blind Corner Base",
    placement: "base" as const,
    x: 108,
    y: 0,
    width: 36,
    depth: 24,
    height: 34.5,
    rotation: 0,
    cornerType: "blind-corner" as const,
    swing,
    numberOfDoors: 1,
    numberOfDrawers: 1,
    openingWidth: 11,
  };
  return base as PlacedCabinet;
}

function nodesFor(swing: "left" | "right") {
  const cabinet = bbc(swing);
  const root = new THREE.Group();
  addCabinet(root, existingCabinetSku(cabinet), null, {}, ROOM.width, ROOM.depth, "#7e8d72", "#f8f8f6", undefined, existingCabinetTransform(cabinet, ROOM));
  const nodes: THREE.Object3D[] = [];
  root.traverse((node) => nodes.push(node));
  return nodes;
}

describe("3D blind corner face: door and drawer only on the open half", () => {
  it.each(["left", "right"] as const)("%s-hand: exposed door + drawer on the open half, blank panel on the buried half", (swing) => {
    const layout = threeDBlindCornerFrontLayout(36 / 12, swing, 11.5);
    expect(layout.doorSide).toBe(swing);
    expect(layout.blindSide).toBe(swing === "left" ? "right" : "left");
    expect(layout.doorWidth).toBeCloseTo(11.5 / 12, 6);
    const nodes = nodesFor(swing);
    const doors = nodes.filter((node) => node.userData.blindCornerExposedDoor);
    const drawers = nodes.filter((node) => node.userData.blindCornerExposedDrawer);
    const blanks = nodes.filter((node) => node.userData.blindCornerFixedPanel);
    expect(doors).toHaveLength(1);
    expect(drawers).toHaveLength(1);
    expect(blanks).toHaveLength(1);
    expect(doors[0]!.userData.blindCornerDoorSide).toBe(swing);
    expect(drawers[0]!.userData.blindCornerDoorSide).toBe(swing);
    expect(blanks[0]!.userData.blindCornerBlindSide).toBe(layout.blindSide);
    const doorMat = (doors[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const blankMat = (blanks[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    expect(blankMat.color.getHexString()).toBe(doorMat.color.getHexString());
    // Nothing on the buried half is tagged as a door or drawer.
    expect(doors.some((node) => node.userData.blindCornerDoorSide === layout.blindSide)).toBe(false);
    expect(drawers.some((node) => node.userData.blindCornerDoorSide === layout.blindSide)).toBe(false);
  });
});

describe("3D blind corner face: door stays on the open side in every room corner", () => {
  const corners: Array<{ name: string; seed: Partial<PlacedCabinet>; corner: { x: number; z: number } }> = [
    { name: "back-left", seed: { x: 0, y: 0, rotation: 0, wallId: "top" }, corner: { x: 0, z: 0 } },
    { name: "back-right", seed: { x: 108, y: 0, rotation: 0, wallId: "top" }, corner: { x: 12, z: 0 } },
    { name: "front-left", seed: { x: 0, y: 96, rotation: 180, wallId: "bottom" }, corner: { x: 0, z: 10 } },
    { name: "front-right", seed: { x: 108, y: 96, rotation: 180, wallId: "bottom" }, corner: { x: 12, z: 10 } },
    { name: "left-back", seed: { x: 0, y: 0, rotation: 90, wallId: "left" }, corner: { x: 0, z: 0 } },
    { name: "left-front", seed: { x: 0, y: 84, rotation: 90, wallId: "left" }, corner: { x: 0, z: 10 } },
    { name: "right-back", seed: { x: 120, y: 0, rotation: 90, wallId: "right" }, corner: { x: 12, z: 0 } },
    { name: "right-front", seed: { x: 120, y: 84, rotation: 90, wallId: "right" }, corner: { x: 12, z: 10 } },
  ];

  it.each(corners)("$name: unhanded BBC42 door is farther from the corner than the blind panel", ({ seed, corner }) => {
    const raw = {
      ...bbc("right"),
      ...seed,
      uid: "bbc42",
      masterCode: "BBC42",
      description: '42" Blind Corner Base Cabinet',
      width: 42,
      openingWidth: 11.5,
      swing: undefined,
    } as PlacedCabinet;
    const pulled = blindCornerPullPlacement(raw, ROOM, 6);
    const placed = { ...raw, ...(pulled ?? {}) } as PlacedCabinet;
    expect(blindCornerDoorSide(placed, ROOM)).toBeTruthy();
    const root = new THREE.Group();
    addCabinet(root, existingCabinetSku(placed, ROOM), null, {}, ROOM.width, ROOM.depth, "#7e8d72", "#f8f8f6", undefined, existingCabinetTransform(placed, ROOM));
    root.updateMatrixWorld(true);
    const nodes: THREE.Object3D[] = [];
    root.traverse((node) => nodes.push(node));
    const door = nodes.find((node) => node.userData.blindCornerExposedDoor)!;
    const blank = nodes.find((node) => node.userData.blindCornerFixedPanel)!;
    const doorPos = new THREE.Vector3();
    const blankPos = new THREE.Vector3();
    door.getWorldPosition(doorPos);
    blank.getWorldPosition(blankPos);
    const doorDist = Math.hypot(doorPos.x - corner.x, doorPos.z - corner.z);
    const blankDist = Math.hypot(blankPos.x - corner.x, blankPos.z - corner.z);
    expect(doorDist).toBeGreaterThan(blankDist);
    const doorWidthIn = ((door as THREE.Mesh).geometry as THREE.BoxGeometry).parameters.width / (1 / 12);
    expect(doorWidthIn).toBeGreaterThan(16);
    expect(doorWidthIn).toBeLessThan(18);
  });

  it("moves the door to the open side when a stale automatic swing still says the other side", () => {
    const placed = {
      ...bbc("right"),
      uid: "bbc-moved",
      x: 120,
      y: 81,
      rotation: 90,
      wallId: "right",
      wallOffset: 81,
      swing: "right",
    } as PlacedCabinet;
    const root = new THREE.Group();
    addCabinet(root, existingCabinetSku(placed, ROOM), null, {}, ROOM.width, ROOM.depth, "#7e8d72", "#f8f8f6", undefined, existingCabinetTransform(placed, ROOM));
    root.updateMatrixWorld(true);
    const nodes: THREE.Object3D[] = [];
    root.traverse((node) => nodes.push(node));
    const door = nodes.find((node) => node.userData.blindCornerExposedDoor)!;
    const blank = nodes.find((node) => node.userData.blindCornerFixedPanel)!;
    const doorPos = new THREE.Vector3();
    const blankPos = new THREE.Vector3();
    door.getWorldPosition(doorPos);
    blank.getWorldPosition(blankPos);
    // Front-right corner is z = 10 ft. The door belongs toward the open run.
    expect(Math.hypot(doorPos.x - 12, doorPos.z - 10)).toBeGreaterThan(Math.hypot(blankPos.x - 12, blankPos.z - 10));
  });

  it("puts an unhanded wall blind door on the open side of a left-wall corner", () => {
    const raw = {
      uid: "wbc",
      cabinetId: 2,
      masterCode: "WBC2730",
      description: '27" Wall Blind Corner Cabinet',
      placement: "wall",
      x: 0,
      y: 0,
      width: 27,
      depth: 12,
      height: 30,
      rotation: 90,
      wallId: "left",
      mountBottom: 54,
      numberOfDoors: 1,
      numberOfDrawers: 0,
    } as PlacedCabinet;
    const root = new THREE.Group();
    addCabinet(root, existingCabinetSku(raw, ROOM), null, {}, ROOM.width, ROOM.depth, "#7e8d72", "#f8f8f6", undefined, existingCabinetTransform(raw, ROOM));
    root.updateMatrixWorld(true);
    const nodes: THREE.Object3D[] = [];
    root.traverse((node) => nodes.push(node));
    const door = nodes.find((node) => node.userData.blindCornerExposedDoor)!;
    const blank = nodes.find((node) => node.userData.blindCornerFixedPanel)!;
    const doorPos = new THREE.Vector3();
    const blankPos = new THREE.Vector3();
    door.getWorldPosition(doorPos);
    blank.getWorldPosition(blankPos);
    // Back-left corner is z = 0. The door belongs farther into the room.
    expect(doorPos.z).toBeGreaterThan(blankPos.z);
    const doorMat = (door as THREE.Mesh).material as THREE.MeshStandardMaterial;
    const blankMat = (blank as THREE.Mesh).material as THREE.MeshStandardMaterial;
    expect(blankMat.color.getHexString()).toBe(doorMat.color.getHexString());
  });
});
