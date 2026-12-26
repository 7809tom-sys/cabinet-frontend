// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { addThreeDElectricalPlan, threeDDollhouseHidesWithWall } from "./InteractiveRoom3D";
import type { ElectricalPlan } from "@/lib/electricalPlan";
import type { RoomData } from "@/lib/design";

const INCH = 1 / 12;

describe("3D electrical planning layer", () => {
  it("mounts a wall plate at the wall face, floor height, and along-wall position", () => {
    const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
    const plan: ElectricalPlan = {
      code: "NEC 210.52(C) (2023)",
      outlets: [{
        id: "outlet-top",
        kind: "countertop-receptacle",
        wallId: "top",
        alongIn: 24,
        centerHeightIn: 46,
        countertopHeightIn: 36,
        spaceId: "space-top",
      }],
      provisions: [{
        id: "provision-island",
        kind: "future-receptacle-provision",
        ownerKind: "island",
        ownerId: "island",
        x: 48,
        y: 60,
        countertopHeightIn: 36,
      }],
      spaces: [],
      warnings: [],
    };
    const root = new THREE.Group();
    addThreeDElectricalPlan(root, plan, room);

    expect(root.children).toHaveLength(2);
    const outlet = root.children[0]!;
    expect(outlet.userData.electricalOutlet).toBe(true);
    expect(outlet.userData.electricalOutletId).toBe("outlet-top");
    expect(outlet.position.x).toBeCloseTo(24 * INCH, 6);
    expect(outlet.position.y).toBeCloseTo(46 * INCH, 6);
    expect(outlet.position.z).toBeCloseTo(0.06 * INCH, 6);
    expect(outlet.rotation.y).toBeCloseTo(0, 6);
    expect(threeDDollhouseHidesWithWall(outlet)).toBe(true);

    const provision = root.children[1]!;
    expect(provision.userData.electricalProvision).toBe(true);
    expect(provision.position.x).toBeCloseTo(48 * INCH, 6);
    expect(provision.position.y).toBeCloseTo(36 * INCH + 0.015 * INCH, 6);
    expect(provision.position.z).toBeCloseTo(60 * INCH, 6);
    expect(threeDDollhouseHidesWithWall(provision)).toBe(false);
  });

  it("can omit wall plates while keeping island/peninsula provisions", () => {
    const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
    const plan: ElectricalPlan = {
      code: "NEC 210.52(C) (2023)",
      outlets: [{
        id: "outlet-top",
        kind: "countertop-receptacle",
        wallId: "top",
        alongIn: 24,
        centerHeightIn: 46,
        countertopHeightIn: 36,
        spaceId: "space-top",
      }],
      provisions: [{
        id: "provision-island",
        kind: "future-receptacle-provision",
        ownerKind: "island",
        ownerId: "island",
        x: 48,
        y: 60,
        countertopHeightIn: 36,
      }],
      spaces: [],
      warnings: [],
    };
    const root = new THREE.Group();
    addThreeDElectricalPlan(root, plan, room, { includeWallOutlets: false });
    expect(root.children).toHaveLength(1);
    expect(root.children[0]!.userData.electricalProvision).toBe(true);
  });
});
