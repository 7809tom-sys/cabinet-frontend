import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { PlacedCabinet } from "@/lib/design";
import { addCabinet, existingCabinetSku, resolvedOvenCabinetType, resolvedThreeDOvenLayout } from "./InteractiveRoom3D";

// Owner rules, Dec 12 2026:
// - Wall cabinets are one door or two doors only. Never a drawer.
// - A base cabinet is one door + one drawer, or two doors + two drawers side by
//   side on top, as its description says. No extra drawers.
// - An oven cabinet is two doors on top, the oven opening in the middle, and
//   drawers at the bottom (three for a single, one for a double).

type Sku = Parameters<typeof addCabinet>[1];

function render(sku: Partial<Sku>) {
  const root = new THREE.Group();
  addCabinet(root, {
    distributorSkuId: 1,
    cabinetId: 1,
    masterCode: "B30",
    description: "",
    placementType: "base",
    width: 30,
    height: 34.5,
    depth: 24,
    numberOfDoors: null,
    numberOfDrawers: null,
    drawerLayout: null,
    ...sku,
  } as Sku, null, {}, 144, 120, "#d1ba8f", "#ffffff", { doorStyle: "Shaker", doorPanelType: "shaker" });
  const drawers: THREE.Mesh[] = [];
  const ovenDoors: THREE.Mesh[] = [];
  const ovenDrawers: THREE.Mesh[] = [];
  const doors: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.userData.ovenCabinetDoor) ovenDoors.push(node);
    else if (node.userData.ovenCabinetDrawer) ovenDrawers.push(node);
    else if (node.userData.cabinetDrawerFront) drawers.push(node);
    else if (node.userData.cabinetFront && !node.userData.blindCornerFixedPanel && !node.userData.wallBlindCornerIntegratedFiller) doors.push(node);
  });
  return { root, doors, drawers, ovenDoors, ovenDrawers };
}

const O339624 = {
  masterCode: "O339624",
  description: 'Oven Pantry - 33"W X 96"H X 24"D - Opening 24"W X 24-3/8"H. Two Door, One Large Open Shelf, Three Bottom Drawers. Note: Drawers May Be Removed To Accommodate Double Ovens.',
  placementType: "tall",
  width: 33,
  height: 96,
  depth: 24,
  numberOfDoors: 0,
  numberOfDrawers: 0,
};

describe("oven cabinet face (OC 33 96 24)", () => {
  it("a missing oven type is a single, and 'accommodate double ovens' does not make it a double", () => {
    expect(resolvedOvenCabinetType({ ovenType: null, description: O339624.description })).toBe("single");
    expect(resolvedOvenCabinetType({ ovenType: null, description: '30" Tall Double Oven Cabinet with One Drawer' })).toBe("double");
    expect(resolvedOvenCabinetType({ ovenType: "double", description: O339624.description })).toBe("double");
  });

  it.each([
    ["single", 3, 1],
    ["double", 1, 2],
    [null, 3, 1],
  ] as const)("ovenType %s: two top doors, %i drawers, %i oven(s), even with 0/0 stored counts", (ovenType, drawers, ovens) => {
    const layout = resolvedThreeDOvenLayout({ ...O339624, ovenType });
    expect(layout.doorCount).toBe(2);
    expect(layout.drawerRows).toHaveLength(drawers);
    expect(layout.ovenCount).toBe(ovens);

    const face = render({ ...O339624, ovenType });
    expect(face.ovenDoors).toHaveLength(2);
    expect(face.ovenDrawers).toHaveLength(drawers);
    // Doors on top, drawers at the bottom.
    const lowestDoor = Math.min(...face.ovenDoors.map((m) => m.position.y));
    const highestDrawer = Math.max(...face.ovenDrawers.map((m) => m.position.y));
    expect(lowestDoor).toBeGreaterThan(highestDrawer);
  });

  it("keeps the order doors / oven / drawers even when openingType says top", () => {
    const face = render({ ...O339624, ovenType: "double", openingType: "top" });
    const lowestDoor = Math.min(...face.ovenDoors.map((m) => m.position.y));
    const highestDrawer = Math.max(...face.ovenDrawers.map((m) => m.position.y));
    expect(face.ovenDoors).toHaveLength(2);
    expect(lowestDoor).toBeGreaterThan(highestDrawer);
  });

  it("an OC-coded tall oven cabinet whose description only says 'oven' stays a cabinet, not an appliance", () => {
    const placed = {
      uid: "oc", cabinetId: 9, masterCode: "OC339624", description: '33" x 96" Tall Double Oven 24" Deep',
      placement: "tall", width: 33, height: 96, depth: 24, x: 0, y: 0, rotation: 0,
    } as unknown as PlacedCabinet;
    expect(existingCabinetSku(placed).placementType).toBe("tall");
  });
});

describe("base cabinet drawers sit side by side above the doors", () => {
  it("a non-standard 2-door 2-drawer base draws one row of two drawers, not two stacked strips", () => {
    const face = render({ masterCode: "B36-2D2DR", description: '36" Base, 2 Doors 2 Drawers', width: 36, numberOfDoors: 2, numberOfDrawers: 2 });
    expect(face.doors).toHaveLength(2);
    expect(face.drawers).toHaveLength(2);
    const [a, b] = face.drawers;
    expect(a.position.y).toBeCloseTo(b.position.y, 5);
    expect(a.position.x).not.toBeCloseTo(b.position.x, 2);
  });

  it("a 1-door 1-drawer base draws exactly one drawer", () => {
    const face = render({ masterCode: "B18-1D1DR", description: '18" Base, 1 Door 1 Drawer', width: 18, numberOfDoors: 1, numberOfDrawers: 1 });
    expect(face.doors).toHaveLength(1);
    expect(face.drawers).toHaveLength(1);
  });

  it("B24-B30 keep two doors over one full-width drawer", () => {
    const face = render({ masterCode: "B30", description: '30" Base Cabinet', width: 30, numberOfDoors: 2, numberOfDrawers: 1 });
    expect(face.doors).toHaveLength(2);
    expect(face.drawers).toHaveLength(1);
  });

  it("a two-door sink base gets one false front per door, in one row, even when its row under-counts them", () => {
    for (const numberOfDrawers of [0, 1, 2]) {
      const face = render({ masterCode: "SB36", description: '36" Sink Base', width: 36, numberOfDoors: 2, numberOfDrawers });
      expect(face.doors).toHaveLength(2);
      expect(face.drawers).toHaveLength(2);
      expect(face.drawers[0].position.y).toBeCloseTo(face.drawers[1].position.y, 5);
    }
  });

  it("a one-door sink base is one door and one false front, not forced to two", () => {
    const face = render({ masterCode: "SB18", description: '18" Sink Base 1 Door 1 False Drawer', width: 18, numberOfDoors: 1, numberOfDrawers: 1 });
    expect(face.doors).toHaveLength(1);
    expect(face.drawers).toHaveLength(1);
  });
});

describe("wall cabinets never draw a drawer", () => {
  it.each([
    ["W3030", "Wall Cabinet", 2, 1],
    ["W1530", "Wall Cabinet", 0, 1],
    ["WBC2430", "Wall Blind Corner", 0, 1],
    ["WBC2430", "Wall Blind Corner", 1, 1],
  ])("%s (%s) stored as %i doors / %i drawers", (masterCode, description, numberOfDoors, numberOfDrawers) => {
    const face = render({ masterCode, description, placementType: "wall", width: Number(masterCode.match(/\d{2}/)![0]), height: 30, depth: 12, numberOfDoors, numberOfDrawers });
    expect(face.drawers).toHaveLength(0);
    expect(face.doors.length).toBeGreaterThanOrEqual(1);
    expect(face.doors.length).toBeLessThanOrEqual(2);
  });

  it("a stacked wall top and a saved drawer layout never put drawer fronts on the wall run", () => {
    const layout = JSON.stringify([{ count: 2, height: 5 }]);
    for (const sku of [
      { masterCode: "W3030", width: 30, height: 30, numberOfDoors: 2, numberOfDrawers: 0, drawerLayout: layout },
      { masterCode: "W3015", width: 30, height: 15, numberOfDoors: 0, numberOfDrawers: 2, drawerLayout: layout },
      { masterCode: "W3012", width: 30, height: 12, numberOfDoors: 1, numberOfDrawers: 1, drawerLayout: layout },
    ]) {
      const face = render({ ...sku, description: "Wall Cabinet", placementType: "wall", depth: 12 });
      expect(face.drawers, sku.masterCode).toHaveLength(0);
      expect(face.doors.length, sku.masterCode).toBeGreaterThanOrEqual(1);
    }
  });

  it("a wall SKU with no placement still draws doors, not a drawer row", () => {
    const face = render({
      masterCode: "W3030",
      description: "Wall Cabinet",
      placementType: null,
      width: 30,
      height: 30,
      depth: 12,
      numberOfDoors: 2,
      numberOfDrawers: 1,
    });
    expect(face.drawers).toHaveLength(0);
    expect(face.doors.length).toBeGreaterThanOrEqual(1);
  });

  it("a base whose doors were stacked and labeled drawers draws one drawer row over doors", () => {
    const face = render({
      masterCode: "B36",
      description: "Base Cabinet",
      placementType: "base",
      width: 36,
      height: 34.5,
      depth: 24,
      numberOfDoors: 0,
      numberOfDrawers: 2,
      doorOrientation: "stacked",
      drawerLayout: JSON.stringify([{ count: 1, height: 15 }, { count: 1, height: 15 }]),
    });
    expect(face.doors.length).toBeGreaterThanOrEqual(1);
    expect(face.drawers.length).toBeGreaterThanOrEqual(1);
    const doorTop = Math.max(...face.doors.map((mesh) => mesh.position.y));
    const drawerBottom = Math.min(...face.drawers.map((mesh) => mesh.position.y));
    expect(drawerBottom).toBeGreaterThan(doorTop);
    const drawerYs = face.drawers.map((mesh) => mesh.position.y);
    expect(Math.max(...drawerYs) - Math.min(...drawerYs)).toBeLessThan(0.05);
  });

  it("a microwave wall cabinet loses its drawer but gets no door over the opening", () => {
    const face = render({ masterCode: "WMC-24", description: "Microwave Wall Cabinet", placementType: "wall", width: 24, height: 30, depth: 12, numberOfDoors: 0, numberOfDrawers: 1, openingType: "top", openingWidth: 22, openingHeight: 14 });
    expect(face.drawers).toHaveLength(0);
    let openings = 0;
    face.root.traverse((node) => { if (node.userData.configuredOpening) openings++; });
    expect(openings).toBe(1);
  });
});
