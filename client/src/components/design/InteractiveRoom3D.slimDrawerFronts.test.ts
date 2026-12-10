// @vitest-environment jsdom
/**
 * Slim shaker drawer fronts use the door's slim frame, including the short
 * top drawer of a base, a sink base's false fronts, and every drawer in a
 * drawer base. A catalog drawerFrontType of "slab" stays flat. A slab door
 * stays a slab.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { addCabinet } from "./InteractiveRoom3D";

const SLIM = {
  doorStyle: "Slim Shaker",
  doorPanelType: "Slim Shaker",
  panelConstruction: "flat" as const,
  railWidth: 1,
  stileWidth: 1,
  paintedFinish: true,
};

function render(sku: Record<string, unknown>, profile: Record<string, unknown> = SLIM) {
  const root = new THREE.Group();
  addCabinet(root, sku as never, null, {}, 144, 120, "#f7f6f3", "#ffffff", profile as never);
  const rails: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.userData.physicalRail) return;
    if (node.parent?.userData.faceRole === "drawer") rails.push(node);
  });
  const doorRails: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || !node.userData.physicalRail) return;
    if (node.parent?.userData.faceRole === "door") doorRails.push(node);
  });
  return { rails, doorRails };
}

function heights(meshes: THREE.Mesh[], piece: "rail" | "stile") {
  return meshes
    .filter((mesh) => mesh.userData.grainPiece === piece)
    .map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height * 12);
}

const base = {
  distributorSkuId: 1,
  cabinetId: 1,
  placementType: "base" as const,
  height: 34.5,
  depth: 24,
  drawerLayout: null,
};

describe("slim shaker drawer fronts match the door profile", () => {
  it("frames the short top drawer of a base and leaves the doors on the slim frame", () => {
    const { rails, doorRails } = render({
      ...base,
      masterCode: "B30",
      description: '30" Base',
      width: 30,
      numberOfDoors: 2,
      numberOfDrawers: 1,
    });
    expect(rails.filter((mesh) => mesh.userData.grainPiece === "rail")).toHaveLength(2);
    expect(heights(rails, "rail").every((height) => Math.abs(height - 1) < 0.05)).toBe(true);
    expect(doorRails.length).toBeGreaterThan(0);
    expect(doorRails.every((mesh) => {
      const size = (mesh.geometry as THREE.BoxGeometry).parameters;
      return Math.abs(size.height * 12 - 1) < 0.05 || Math.abs(size.width * 12 - 1) < 0.05;
    })).toBe(true);
  });

  it("frames both sink-base false fronts", () => {
    const { rails } = render({
      ...base,
      masterCode: "SB36",
      description: '36" Sink Base',
      width: 36,
      numberOfDoors: 2,
      numberOfDrawers: 1,
    });
    expect(rails.filter((mesh) => mesh.userData.grainPiece === "rail")).toHaveLength(4);
    expect(heights(rails, "rail").every((height) => Math.abs(height - 1) < 0.05)).toBe(true);
  });

  it("frames every drawer of a three-drawer base, including the 6 in top", () => {
    const { rails } = render({
      ...base,
      masterCode: "3DB30",
      description: '30" Three Drawer Base',
      width: 30,
      numberOfDoors: 0,
      numberOfDrawers: 3,
    });
    const railMeshes = rails.filter((mesh) => mesh.userData.grainPiece === "rail");
    expect(railMeshes).toHaveLength(6);
    expect(heights(rails, "rail").every((height) => Math.abs(height - 1) < 0.05)).toBe(true);
  });

  it("frames a vanity combo's 6 in long drawer and its side drawers", () => {
    const { rails } = render({
      ...base,
      masterCode: "VDDB48",
      description: '48" Vanity Combo',
      width: 48,
      numberOfDoors: 2,
      numberOfDrawers: 7,
    });
    expect(rails.filter((mesh) => mesh.userData.grainPiece === "rail").length).toBeGreaterThanOrEqual(8);
    expect(heights(rails, "rail").every((height) => height > 0.4 && height <= 1.05)).toBe(true);
  });

  it("keeps a catalog slab drawer flat while the slim door stays framed", () => {
    const { rails, doorRails } = render({
      ...base,
      masterCode: "B24",
      description: '24" Base',
      width: 24,
      numberOfDoors: 1,
      numberOfDrawers: 1,
    }, { ...SLIM, drawerFrontType: "slab" });
    expect(rails).toHaveLength(0);
    expect(doorRails.length).toBeGreaterThan(0);
  });

  it("keeps a slab door style's drawers flat", () => {
    const { rails, doorRails } = render({
      ...base,
      masterCode: "B24",
      description: '24" Base',
      width: 24,
      numberOfDoors: 1,
      numberOfDrawers: 1,
    }, { doorStyle: "Slab", panelConstruction: "slab", drawerFrontType: "slab", paintedFinish: true });
    expect(rails).toHaveLength(0);
    expect(doorRails).toHaveLength(0);
  });
});
