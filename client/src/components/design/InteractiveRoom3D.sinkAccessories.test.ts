import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { addSinkFixture, sinkFixtureTransform } from "./InteractiveRoom3D";
import type { SinkFixture } from "@/lib/design";

function placedSink(overrides: Partial<SinkFixture>): SinkFixture {
  return {
    uid: "sink-1",
    type: "farmhouse",
    x: 24,
    y: 48,
    width: 30,
    depth: 21,
    faucet: false,
    wallSide: "top",
    ...overrides,
  };
}

function nodes(root: THREE.Object3D, key: string) {
  const found: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (node.userData[key]) found.push(node);
  });
  return found;
}

describe("3D sink accessories", () => {
  it("draws a stainless bottom grid in the PL-HA118 bowl only while that grid is selected", () => {
    const sink = placedSink({
      pelicanCode: "PL-HA118 R15 16g",
      pelicanProfileId: "pelican-pl-ha118-r15-stainless-farmhouse",
      sourceWidth: 30,
      sourceDepth: 21,
      bowlWidth: 27,
      bowlDepth: 16,
      bowlHeight: 10,
      exteriorHeight: 10,
      apronFront: true,
    });
    const withGrid = new THREE.Group();
    addSinkFixture(withGrid, sink, undefined, { bottomGridSurfaceNames: ["PL-HA118 Bottom Grid"] });
    const grids = nodes(withGrid, "sinkBottomGrid").filter((node) => node.userData.gridWidthIn);
    expect(grids).toHaveLength(1);
    expect(grids[0]!.userData.gridInsetIn).toBe(0.75);
    expect(grids[0]!.userData.gridWidthIn).toBeLessThanOrEqual(25.5);
    expect(grids[0]!.userData.gridWidthIn).toBeGreaterThan(20);
    expect(grids[0]!.userData.gridDepthIn).toBeLessThanOrEqual(14.5);
    const parts = nodes(grids[0]!, "sinkBottomGridPart");
    expect(parts.filter((node) => node.userData.sinkBottomGridPart === "rod").length).toBeGreaterThanOrEqual(3);
    expect(parts.filter((node) => node.userData.sinkBottomGridPart === "foot")).toHaveLength(4);
    const countertopTop = sinkFixtureTransform(sink).countertopTop;
    expect(grids[0]!.position.y).toBeLessThan(countertopTop - 0.6);
    expect(grids[0]!.position.y).toBeGreaterThan(countertopTop - 1);

    const withoutGrid = new THREE.Group();
    addSinkFixture(withoutGrid, sink);
    expect(nodes(withoutGrid, "sinkBottomGrid").filter((node) => node.userData.gridWidthIn)).toHaveLength(0);
  });

  it("draws one grid in the larger bowl of a double-bowl sink", () => {
    const root = new THREE.Group();
    addSinkFixture(root, placedSink({
      type: "farmhouse",
      pelicanCode: "PL-HA139 R15 16g",
      pelicanProfileId: "pelican-pl-ha139-r15-stainless-asymmetric-double-bowl-farmhouse",
      width: 33,
      depth: 21,
      sourceWidth: 33,
      sourceDepth: 21,
      bowlWidth: 12,
      bowlDepth: 16,
      bowlHeight: 10,
      bowlCount: 2,
      bowlWidths: [12, 17],
      apronFront: true,
      exteriorHeight: 10,
    }), undefined, { bottomGridSurfaceNames: ["PL-HA139 Bottom Grid"] });
    const grids = nodes(root, "sinkBottomGrid").filter((node) => node.userData.gridWidthIn);
    expect(grids.map((node) => node.userData.sinkBowlIndex)).toEqual([2]);
  });

  it("draws one oblong deck plate on a 3-hole vanity deck with a single-hole faucet", () => {
    const sink = placedSink({
      type: "single",
      apronFront: false,
      bathroomVanitySink: true,
      pelicanCode: "PL-R4922W",
      width: 49,
      depth: 22,
      sourceWidth: 49,
      sourceDepth: 22,
      bowlWidth: 20.859,
      bowlDepth: 13.781,
      bowlHeight: 5.156,
      faucet: true,
      pelicanFaucetProfileId: "pelican-pl-8112-cascade-vanity-brushed-nickel",
      faucetOverallHeight: 12.4375,
      faucetSpoutLength: 3.9375,
      faucetSpoutHeight: 7.6875,
      faucetFinish: "brushed-nickel",
      faucetForm: "standard-arc",
    });
    const root = new THREE.Group();
    addSinkFixture(root, sink);
    root.updateMatrixWorld(true);
    const plates = nodes(root, "sinkDeckPlate");
    expect(plates).toHaveLength(1);
    const plate = plates[0] as THREE.Mesh;
    expect(plate.userData).toMatchObject({
      deckPlateFamily: "bathroom",
      deckPlateLengthIn: 6.25,
      deckPlateWidthIn: 2.5,
      deckPlateThicknessIn: 0.25,
      deckPlateSpreadIn: 8,
      deckPlateFinish: "brushed-nickel",
      deckPlateApproximateWidth: true,
      deckPlateCenterHole: true,
    });
    const bounds = new THREE.Box3().setFromObject(plate);
    expect((bounds.max.x - bounds.min.x) * 12).toBeCloseTo(6.25, 1);
    expect((bounds.max.z - bounds.min.z) * 12).toBeCloseTo(2.5, 1);
    const center = new THREE.Vector3();
    bounds.getCenter(center);
    const down = new THREE.Vector3(0, -1, 0);
    const throughHole = new THREE.Raycaster(center.clone().setY(center.y + 1), down);
    expect(throughHole.intersectObject(plate, false)).toHaveLength(0);
    const besideHole = new THREE.Raycaster(center.clone().setY(center.y + 1).setX(center.x + 1.5 / 12), down);
    expect(besideHole.intersectObject(plate, false).length).toBeGreaterThan(0);

    const filled = new THREE.Group();
    addSinkFixture(filled, {
      ...sink,
      pelicanFaucetProfileId: "pelican-pl-8312-vanity-brushed-nickel",
    });
    expect(nodes(filled, "sinkDeckPlate")).toHaveLength(0);
  });

  it("does not invent a deck plate for a kitchen sink with no published hole count", () => {
    const root = new THREE.Group();
    addSinkFixture(root, placedSink({
      pelicanCode: "PL-HA118 R15 16g",
      faucet: true,
      pelicanFaucetProfileId: "pelican-pl-8237-fountain-standard-arc-brushed-nickel",
      faucetOverallHeight: 12.8125,
      faucetSpoutLength: 7.0625,
      faucetSpoutHeight: 8.375,
      faucetFinish: "brushed-nickel",
      faucetForm: "standard-arc",
      bowlWidth: 27,
      bowlDepth: 16,
      bowlHeight: 10,
      apronFront: true,
      exteriorHeight: 10,
    }), undefined, { bottomGridSurfaceNames: ["PL-HA118 Bottom Grid"] });
    expect(nodes(root, "sinkDeckPlate")).toHaveLength(0);
    expect(nodes(root, "sinkBottomGrid").some((node) => node.userData.gridWidthIn)).toBe(true);
  });
});
