import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { dlShakerDoorBox } from "@shared/doorBoxBlueprint";
import { addCabinet, resolvedThreeDDrawerRows, threeDCabinetFrontColumnLayout, threeDDrawerZoneHeight } from "./InteractiveRoom3D";

function renderBase(overrides: Partial<Parameters<typeof addCabinet>[1]>) {
  const root = new THREE.Group();
  addCabinet(root, {
    distributorSkuId: 1,
    cabinetId: 1,
    masterCode: "B42",
    description: '42" 2 Door 2 Drawer Base Cabinet with Adjustable Shelf',
    placementType: "base",
    width: 42,
    height: 34.5,
    depth: 24,
    numberOfDoors: 2,
    numberOfDrawers: 2,
    drawerLayout: null,
    ...overrides,
  }, null, {}, 144, 120, "#d1ba8f", "#ffffff", { doorStyle: "Shaker", doorPanelType: "shaker" });
  const drawers: THREE.Mesh[] = [];
  const doors: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.userData.cabinetFront) return;
    if (node.userData.cabinetDrawerFront) drawers.push(node);
    else doors.push(node);
  });
  return {
    doors: doors.sort((a, b) => a.position.x - b.position.x),
    drawers: drawers.sort((a, b) => a.position.x - b.position.x),
  };
}

function widths(meshes: THREE.Mesh[]) {
  return meshes.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.width);
}

describe("standard door base 3D fronts", () => {
  it("draws B33, B36, B39, and B42 as two doors under one row of two drawers when no layout is saved", () => {
    for (const [masterCode, width] of [["B33", 33], ["B36", 36], ["B39", 39], ["B42", 42]] as const) {
      const rows = resolvedThreeDDrawerRows({
        masterCode,
        drawerLayout: null,
        numberOfDoors: 1,
        numberOfDrawers: 1,
      }, 0.5, 1);
      expect(rows).toEqual([{ count: 2, height: 0.5 }]);
      const { doors, drawers } = renderBase({
        masterCode,
        width,
        description: `${width}" base`,
        numberOfDoors: 1,
        numberOfDrawers: 1,
        drawerLayout: null,
      });
      expect(doors).toHaveLength(2);
      expect(drawers).toHaveLength(2);
      expect(drawers[0]!.position.y).toBeCloseTo(drawers[1]!.position.y, 6);
      expect(Math.min(...drawers.map((drawer) => drawer.position.y))).toBeGreaterThan(Math.max(...doors.map((door) => door.position.y)));
      const columns = threeDCabinetFrontColumnLayout(width / 12, 2);
      expect(widths(drawers)).toEqual([
        expect.closeTo(columns.columnWidth, 6),
        expect.closeTo(columns.columnWidth, 6),
      ]);
      expect(widths(drawers)[0]).toBeLessThan(width / 12 / 2);
      expect((drawers[0]!.geometry as THREE.BoxGeometry).parameters.height).toBeCloseTo(0.5 - 0.025, 6);
    }
  });

  it("keeps B24, B27, and B30 as two doors under one full-width drawer even when numberOfDrawers is 2", () => {
    for (const [masterCode, width] of [["B24", 24], ["B27", 27], ["B30", 30]] as const) {
      const zone = threeDDrawerZoneHeight({
        availableHeight: 34.5 / 12 - 0.08,
        drawerCount: 2,
        doorCount: 2,
        hasConfiguredOpening: false,
        placement: "base",
        masterCode,
      });
      expect(zone).toBeCloseTo(0.5, 6);
      const { doors, drawers } = renderBase({
        masterCode,
        width,
        description: `${width}" base, 1 or 2 drawers`,
        numberOfDoors: 2,
        numberOfDrawers: 2,
        drawerLayout: null,
      });
      expect(doors).toHaveLength(2);
      expect(drawers).toHaveLength(1);
      expect(drawers[0]!.position.x).toBeCloseTo(0, 6);
      const columns = threeDCabinetFrontColumnLayout(width / 12, 1);
      expect(widths(drawers)[0]).toBeCloseTo(columns.columnWidth, 6);
    }
  });

  it("keeps B12, B15, B18, and B21 as one door and one full-width drawer when the stored door count is 2", () => {
    for (const [masterCode, width] of [["B12", 12], ["B15", 15], ["B18", 18], ["B21", 21]] as const) {
      const { doors, drawers } = renderBase({
        masterCode,
        width,
        description: "Base Cabinet",
        numberOfDoors: 2,
        numberOfDrawers: 2,
        drawerLayout: null,
      });
      expect(doors).toHaveLength(1);
      expect(drawers).toHaveLength(1);
      expect(drawers[0]!.position.x).toBeCloseTo(0, 6);
    }
  });

  it("lets a saved drawerLayout of one column override the B42 reference", () => {
    const rows = resolvedThreeDDrawerRows({
      masterCode: "B42",
      drawerLayout: JSON.stringify([{ count: 1 }]),
      numberOfDoors: 2,
      numberOfDrawers: 2,
    }, 0.5, 2);
    expect(rows).toEqual([{ count: 1, height: 0.5 }]);
    const { doors, drawers } = renderBase({
      drawerLayout: JSON.stringify([{ count: 1 }]),
      numberOfDrawers: 2,
    });
    expect(doors).toHaveLength(2);
    expect(drawers).toHaveLength(1);
    expect(widths(drawers)[0]).toBeGreaterThan(42 / 12 * 0.9);
  });

  it("still stacks a drawer-only base instead of using the door-base reference", () => {
    const rows = resolvedThreeDDrawerRows({
      masterCode: "3-DB30",
      numberOfDoors: 0,
      numberOfDrawers: 3,
      drawerLayout: null,
    }, 2, 3, true);
    expect(rows.map((row) => row.count)).toEqual([1, 1, 1]);
    expect(rows).toHaveLength(3);
  });
});

describe("wall cabinets are doors only", () => {
  it("never draws a drawer front above a wall cabinet's doors, whatever the row says", () => {
    const { doors, drawers } = renderBase({
      placementType: "wall",
      masterCode: "W3030",
      description: '30" Wall Cabinet',
      width: 30,
      height: 30,
      numberOfDoors: 2,
      numberOfDrawers: 1,
      drawerLayout: null,
    });
    expect(drawers).toHaveLength(0);
    expect(doors).toHaveLength(2);
    // The doors own the whole usable face: no six-inch drawer band is carved out.
    const doorHeight = (doors[0]!.geometry as THREE.BoxGeometry).parameters.height;
    expect(doorHeight).toBeGreaterThan(27 / 12);
    expect(doors[0]!.position.y).toBeCloseTo(doors[1]!.position.y, 6);
  });

  it("keeps the WD18 countertop-drawer wall face, which really sells lower drawers", () => {
    const { doors, drawers } = renderBase({
      placementType: "wall",
      masterCode: "WD1848",
      description: '48" Wall Countertop Drawer Cabinet',
      width: 48,
      height: 24,
      numberOfDoors: 1,
      numberOfDrawers: 2,
      drawerLayout: null,
    });
    expect(drawers.length).toBeGreaterThan(0);
    expect(doors.length).toBeGreaterThan(0);
  });
});

describe("the DL shaker door box is the 3D shaker front", () => {
  /** Frame pieces are the rails/stiles; the door plate is the recessed center panel. */
  function renderFront(overrides: Partial<Parameters<typeof addCabinet>[1]>) {
    const root = new THREE.Group();
    addCabinet(root, {
      distributorSkuId: 1,
      cabinetId: 1,
      masterCode: "W-15-30",
      description: '15" Wall Cabinet',
      placementType: "wall",
      width: 15,
      height: 30,
      depth: 12,
      numberOfDoors: 1,
      numberOfDrawers: 0,
      drawerLayout: null,
      ...overrides,
    }, null, {}, 144, 120, "#d1ba8f", "#ffffff", { doorStyle: "Shaker", doorPanelType: "Shaker" });
    const rails: THREE.Mesh[] = [];
    const doors: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.userData.physicalRail) rails.push(node);
      else if (node.userData.cabinetFront && !node.userData.cabinetDrawerFront) doors.push(node);
    });
    return { rails, doors };
  }

  it("cuts the five pieces with the blueprint's own rail width", () => {
    const box = dlShakerDoorBox(15, 30, 2.75);
    expect(box.kind).toBe("dl-shaker");
    const { rails, doors } = renderFront({});
    // Two rails and two stiles, and the door plate as the recessed center panel.
    expect(rails).toHaveLength(4);
    expect(doors).toHaveLength(1);
    const sizes = rails.map((rail) => (rail.geometry as THREE.BoxGeometry).parameters);
    // The stiles between the rails are the blueprint's own 2.75 in. The outer rails
    // can still be grown to the cabinet edge on a wood photo front, which is the
    // door-gap fill, so their span is not asserted here.
    expect(sizes.filter((size) => Math.abs(size.width - box.frameIn / 12) < 1e-6)).toHaveLength(2);
    // The center panel is the door plate, set behind the frame the blueprint draws.
    expect((doors[0]!.geometry as THREE.BoxGeometry).parameters.width).toBeCloseTo(15 / 12, 2);
    expect(doors[0]!.position.z).toBeCloseTo(0, 6);
    expect(rails[0]!.parent!.position.z).toBeGreaterThan(doors[0]!.position.z);
  });

  it("keeps the blueprint's plain slab for a front under 7 inches", () => {
    const box = dlShakerDoorBox(6, 30, 2.75);
    expect(box.smallFrontSlab).toBe(true);
    const { rails, doors } = renderFront({ masterCode: "W0630", description: '6" Wall Cabinet', width: 6 });
    expect(rails).toHaveLength(0);
    expect(doors).toHaveLength(1);
    expect((doors[0]!.geometry as THREE.BoxGeometry).parameters.width).toBeCloseTo(6 / 12, 6);
  });

  it("cuts a shaker drawer with 1.6 in rails and 2.75 in stiles, and leaves the door at 2.75", () => {
    const root = new THREE.Group();
    addCabinet(root, {
      distributorSkuId: 1,
      cabinetId: 1,
      masterCode: "B24",
      description: '24" Base Cabinet',
      placementType: "base",
      width: 24,
      height: 34.5,
      depth: 24,
      numberOfDoors: 1,
      numberOfDrawers: 1,
      drawerLayout: null,
    }, null, {}, 144, 120, "#f4f1ea", "#ffffff", { doorStyle: "Shaker", doorPanelType: "Shaker", railWidth: 3, paintedFinish: true });
    const drawerPieces: THREE.Mesh[] = [];
    const doorPieces: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.userData.physicalRail) return;
      if (node.parent?.userData.faceRole === "drawer") drawerPieces.push(node);
      if (node.parent?.userData.faceRole === "door") doorPieces.push(node);
    });
    const inch = 1 / 12;
    const size = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters;
    const drawerSizes = drawerPieces.map(size);
    expect(drawerSizes.filter((piece) => Math.abs(piece.width - 2.75 * inch) < 1e-6)).toHaveLength(2);
    expect(drawerSizes.filter((piece) => Math.abs(piece.height - 1.6 * inch) < 1e-6 && piece.width > 2.75 * inch)).toHaveLength(2);
    const doorSizes = doorPieces.map(size);
    expect(doorSizes.length).toBeGreaterThan(0);
    expect(doorSizes.every((piece) => Math.abs(piece.height - 2.75 * inch) < 1e-6 || Math.abs(piece.width - 2.75 * inch) < 1e-6)).toBe(true);
  });
});
