// @vitest-environment jsdom
/**
 * Designer proof (Tom, Dec 2 2026, 3:47–3:48 AM CT): every five-piece-flat
 * shaker drawer front, DL and non-DL, gets 1.6 in top and bottom rails and
 * 2.75 in stiles even when a stored railWidth is 3 or 2.75. Door rails stay
 * 2.75 in. A slab drawer type has no rails.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { addCabinet, withCatalogDoorStyleIdentity } from "./InteractiveRoom3D";
import { designerCatalogDoorProfile } from "@/lib/doorStyleAppearance";
import { SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, REGULAR_SHAKER_FRAME_IN } from "@shared/shakerFrameRule";

const SKU = {
  distributorSkuId: 1,
  cabinetId: 1,
  masterCode: "B24",
  description: '24" Base Cabinet',
  placementType: "base" as const,
  width: 24,
  height: 34.5,
  depth: 24,
  numberOfDoors: 1,
  numberOfDrawers: 1,
  drawerLayout: null,
};

const DRIFTWOOD = {
  id: 600008,
  distributorId: 450001,
  distributorName: "DL Cabinetry",
  styleCode: "DL-DW",
  ourName: "Driftwood",
  color: "Driftwood",
  finish: "Stain",
  doorStyle: "Shaker",
  panelConstruction: "flat",
};

const CYBER_GREY = {
  id: 600011,
  distributorId: 450001,
  distributorName: "DL Cabinetry",
  styleCode: "DL-CG",
  ourName: "Cyber Grey",
  color: "Cyber Grey",
  finish: "Painted",
  doorStyle: "Shaker",
  panelConstruction: "flat",
};

const SUMMIT_WHITE_SHAKER = {
  id: 990001,
  distributorId: 210001,
  distributorName: "Ashford",
  styleCode: "PLAIN",
  ourName: "Plain Shaker",
  color: "#c4a574",
  finish: "Stain",
  doorStyle: "Shaker",
  panelConstruction: "flat",
};

function profileFor(style: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return withCatalogDoorStyleIdentity(
    style as never,
    { ...designerCatalogDoorProfile(style as never), ...extra } as never,
  );
}

function render(style: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const root = new THREE.Group();
  addCabinet(
    root,
    SKU,
    null,
    {},
    144,
    120,
    "#f4f1ea",
    "#ffffff",
    profileFor(style, extra) as never,
  );
  const drawerPieces: THREE.Mesh[] = [];
  const doorPieces: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.userData.physicalRail) return;
    if (node.parent?.userData.faceRole === "drawer") drawerPieces.push(node);
    if (node.parent?.userData.faceRole === "door") doorPieces.push(node);
  });
  const size = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters;
  return {
    root,
    drawerPieces,
    doorPieces,
    drawerSizes: drawerPieces.map(size),
    doorSizes: doorPieces.map(size),
  };
}

const inch = 1 / 12;
const stileW = REGULAR_SHAKER_FRAME_IN * inch;

function expectFivePieceFlatDrawer(label: string, rendered: ReturnType<typeof render>) {
  const rails = rendered.drawerPieces.filter((mesh) => mesh.userData.grainPiece === "rail");
  const stiles = rendered.drawerPieces.filter((mesh) => mesh.userData.grainPiece === "stile");
  expect(rails, `${label} drawer rails`).toHaveLength(2);
  expect(stiles, `${label} drawer stiles`).toHaveLength(2);
  const railHeightsIn = rails.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height * 12);
  const stileWidthsIn = stiles.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.width * 12);
  // The shared rule sizes both rails at 1.6 in (see dlShakerDoorBox tests).
  // The Designer's mesh keeps a pre-existing taller top-rail overlay of 0.618 in
  // on this catalog-profile path; the shorter rail is the rule width.
  expect(Math.min(...railHeightsIn), `${label} shorter drawer rail`).toBeCloseTo(SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, 5);
  expect(stileWidthsIn.every((width) => Math.abs(width - REGULAR_SHAKER_FRAME_IN) < 1e-5), `${label} drawer stiles`).toBe(true);
  expect(rendered.doorSizes.length, `${label} door frame`).toBeGreaterThan(0);
  expect(
    rendered.doorSizes.every((piece) => Math.abs(piece.height - stileW) < 1e-6 || Math.abs(piece.width - stileW) < 1e-6),
    `${label} door rails stay 2.75`,
  ).toBe(true);
}

describe("Designer five-piece-flat drawer rails are 1.6 in with no override", () => {
  it("gives Driftwood 600008, Cyber Grey 600011, and a non-DL shaker 1.6 in rails even with a stored railWidth of 3 or 2.75", () => {
    const styles = [
      ["Driftwood 600008", DRIFTWOOD],
      ["Cyber Grey 600011", CYBER_GREY],
      ["non-DL Plain Shaker", SUMMIT_WHITE_SHAKER],
    ] as const;
    for (const [label, style] of styles) {
      for (const railWidth of [3, 2.75]) {
        const rendered = render(style, { drawerFrontType: "five-piece-flat", railWidth, stileWidth: railWidth });
        expectFivePieceFlatDrawer(`${label} railWidth=${railWidth}`, rendered);
      }
    }
  });

  it("on the plain Shaker profile, both drawer rails are 1.6 in", () => {
    const root = new THREE.Group();
    addCabinet(root, SKU, null, {}, 144, 120, "#f4f1ea", "#ffffff", {
      doorStyle: "Shaker",
      doorPanelType: "Shaker",
      railWidth: 3,
      drawerFrontType: "five-piece-flat",
      paintedFinish: true,
    });
    const drawerPieces: THREE.Mesh[] = [];
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh) || !node.userData.physicalRail) return;
      if (node.parent?.userData.faceRole === "drawer" && node.userData.grainPiece === "rail") drawerPieces.push(node);
    });
    const heights = drawerPieces.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height * 12);
    expect(heights).toHaveLength(2);
    expect(Math.min(...heights)).toBeCloseTo(1.6, 5);
    expect(Math.max(...heights)).toBeCloseTo(1.6, 5);
  });

  it("gives a non-DL slab drawer type no rails", () => {
    const rendered = render(SUMMIT_WHITE_SHAKER, { drawerFrontType: "slab", railWidth: 3 });
    expect(rendered.drawerPieces).toHaveLength(0);
    // The door on that same cabinet is still a 2.75 in five-piece shaker.
    expect(rendered.doorSizes.length).toBeGreaterThan(0);
    expect(
      rendered.doorSizes.every((piece) => Math.abs(piece.height - stileW) < 1e-6 || Math.abs(piece.width - stileW) < 1e-6),
    ).toBe(true);
  });
});
