// @vitest-environment jsdom
/**
 * DL Driftwood (600008 / DL-DW) is the only style that receives the new
 * stiles-through frame, eased opening, 1/4 in recess and 3/4 in thickness.
 * Every other shaker — including other DL shakers and a White Oak line — must
 * keep today's geometry.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { addCabinet, withCatalogDoorStyleIdentity } from "./InteractiveRoom3D";
import { designerCatalogDoorProfile, doorStyleFinishColors } from "@/lib/doorStyleAppearance";
import { designerFacePlan } from "@/lib/designerFacePlan";
import { DL_DRIFTWOOD_STYLE_CODE, DL_DRIFTWOOD_STYLE_ID } from "./driftwoodShakerFrame";

const SKU = (code: string, doors: number, drawers: number) => ({
  placementUid: code,
  masterCode: code,
  description: `${code} base`,
  placementType: "base",
  width: 24,
  depth: 24,
  height: 34.5,
  numberOfDoors: doors,
  numberOfDrawers: drawers,
  category: "Base",
  subCategory: "Standard Base",
}) as never;

const DRIFTWOOD = {
  id: DL_DRIFTWOOD_STYLE_ID,
  distributorId: 450001,
  distributorName: "DL Cabinetry",
  styleCode: DL_DRIFTWOOD_STYLE_CODE,
  ourName: "Driftwood",
  color: "Driftwood",
  finish: "Stain",
  doorStyle: "Shaker",
  panelConstruction: "flat",
  drawerFrontType: "five-piece-flat",
  finishSheen: "satin",
  renderHex: "#756c63",
};

const CREAM = {
  id: 330002,
  distributorId: 210001,
  distributorName: "Ashford",
  styleCode: "CC",
  ourName: "Classic Cream",
  color: "f9f7eb",
  finish: "Painted",
  doorStyle: "Shaker",
  renderHex: "#eae5d6",
};

const WHITE_SHAKER = {
  id: 600001,
  distributorId: 450001,
  distributorName: "DL Cabinetry",
  styleCode: "DL-WS",
  ourName: "White Shaker",
  color: "White",
  finish: "Painted",
  doorStyle: "Shaker",
  panelConstruction: "flat",
  renderHex: "#f5f2ea",
};

const ESSENCE_OAK = {
  id: 330032,
  distributorId: 210001,
  distributorName: "Ashford",
  styleCode: "SEO",
  ourName: "Shaker Essence Oak",
  color: "Oak",
  finish: "Stain",
  doorStyle: "Shaker",
  panelConstruction: "flat",
};

function build(style: Record<string, unknown>, sku = SKU("DB24", 1, 1)) {
  const finish = doorStyleFinishColors(style as never);
  const profile = withCatalogDoorStyleIdentity(style as never, designerCatalogDoorProfile(style as never));
  const plan: any = designerFacePlan(style as never, "base");
  const root = new THREE.Group();
  addCabinet(
    root,
    sku,
    "back",
    { back: 0 },
    144,
    120,
    finish.face,
    "#eeeeee",
    profile as never,
    { x: 0, z: 0, rotation: 0 },
    plan?.doorUrl ?? null,
    undefined,
    {
      selectedToeKick: true,
      drawerSampleUrl: plan?.drawerUrl ?? null,
      faceSourceKind: plan?.sourceKind,
      faceCrop: plan?.dlcCrop,
    },
  );
  return root;
}

function meshFrontZ(mesh: THREE.Mesh) {
  const depth = (mesh.geometry as THREE.BoxGeometry).parameters.depth / 2;
  const point = new THREE.Vector3(0, 0, depth);
  mesh.updateWorldMatrix(true, false);
  mesh.localToWorld(point);
  return point.z;
}

function meshBackZ(mesh: THREE.Mesh) {
  const depth = (mesh.geometry as THREE.BoxGeometry).parameters.depth / 2;
  const point = new THREE.Vector3(0, 0, -depth);
  mesh.updateWorldMatrix(true, false);
  mesh.localToWorld(point);
  return point.z;
}

function collect(root: THREE.Group) {
  const frames: THREE.Object3D[] = [];
  const outlines: THREE.Object3D[] = [];
  const notches: THREE.Object3D[] = [];
  const eases: THREE.Object3D[] = [];
  const rails: THREE.Mesh[] = [];
  const stiles: THREE.Mesh[] = [];
  const doorPanels: THREE.Mesh[] = [];
  root.traverse((node) => {
    if (node.userData?.physicalRails) frames.push(node);
    if (node.userData?.shakerFrameOutline) outlines.push(node);
    if (node.userData?.shakerNotch) notches.push(node);
    if (node.userData?.driftwoodEasedEdge) eases.push(node);
    if (node instanceof THREE.Mesh && node.userData?.physicalRail && node.userData?.grainPiece === "rail") rails.push(node);
    if (node instanceof THREE.Mesh && node.userData?.physicalRail && node.userData?.grainPiece === "stile") stiles.push(node);
    if (
      node instanceof THREE.Mesh
      && node.userData?.cabinetFront
      && !node.userData?.physicalRail
      && !node.userData?.shakerNotch
      && !node.userData?.cabinetDrawerFront
    ) {
      doorPanels.push(node);
    }
  });
  return { frames, outlines, notches, eases, rails, stiles, doorPanels };
}

function inches(ft: number) {
  return ft * 12;
}

describe("Driftwood-only shaker 3D geometry", () => {
  it("gives Driftwood the new joint, no outline, no notch rings, a small eased edge, 1/4 in recess and ~3/4 in thickness", () => {
    const root = build(DRIFTWOOD, SKU("B24", 1, 0));
    const found = collect(root);
    expect(found.frames.length).toBeGreaterThan(0);
    expect(found.frames.every((frame) => frame.userData.driftwoodShaker === true)).toBe(true);
    expect(found.outlines).toHaveLength(0);
    expect(found.notches).toHaveLength(0);
    expect(found.eases.length).toBe(found.frames.length);
    expect(found.stiles.length).toBeGreaterThan(0);
    expect(found.rails.length).toBeGreaterThan(0);

    const doorFrame = found.frames.find((frame) => frame.userData.faceRole === "door")!;
    const doorStiles = found.stiles.filter((mesh) => mesh.parent === doorFrame);
    const doorRails = found.rails.filter((mesh) => mesh.parent === doorFrame);
    const panel = found.doorPanels.reduce((best, mesh) => (
      Math.hypot(mesh.position.x - doorFrame.position.x, mesh.position.y - doorFrame.position.y)
        < Math.hypot(best.position.x - doorFrame.position.x, best.position.y - doorFrame.position.y) ? mesh : best
    ));
    const panelW = (panel.geometry as THREE.BoxGeometry).parameters.width;
    const panelH = (panel.geometry as THREE.BoxGeometry).parameters.height;
    const stileHeight = Math.max(...doorStiles.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height));
    const railWidth = Math.max(...doorRails.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.width));
    const stileWidth = (doorStiles[0]!.geometry as THREE.BoxGeometry).parameters.width;
    expect(stileHeight).toBeCloseTo(panelH, 5);
    expect(railWidth).toBeCloseTo(panelW - stileWidth * 2, 5);
    expect(inches(stileWidth)).toBeCloseTo(2.75, 5);

    const rail = doorRails[0]!;
    expect(inches(meshFrontZ(rail) - meshFrontZ(panel))).toBeCloseTo(0.25, 2);
    expect(inches(meshFrontZ(rail) - meshBackZ(panel))).toBeCloseTo(0.75, 2);
    expect(inches((rail.geometry as THREE.BoxGeometry).parameters.depth)).toBeCloseTo(0.75, 5);
  });

  it("matches Driftwood by style code alone when the id is omitted", () => {
    const { id: _id, ...codeOnly } = DRIFTWOOD;
    const found = collect(build(codeOnly, SKU("B24", 1, 0)));
    expect(found.eases.length).toBeGreaterThan(0);
    expect(found.notches).toHaveLength(0);
    expect(found.outlines).toHaveLength(0);
  });

  it("leaves Classic Cream (another line) on today's rails-through joint, notch rings and outlines", () => {
    const found = collect(build(CREAM, SKU("B24", 1, 0)));
    expect(found.frames.length).toBeGreaterThan(0);
    expect(found.frames.every((frame) => !frame.userData.driftwoodShaker)).toBe(true);
    expect(found.outlines.length).toBe(found.frames.length);
    expect(found.notches.length).toBeGreaterThan(0);
    expect(found.eases).toHaveLength(0);
    const doorFrame = found.frames.find((frame) => frame.userData.faceRole === "door")!;
    const doorRails = found.rails.filter((mesh) => mesh.parent === doorFrame);
    const doorStiles = found.stiles.filter((mesh) => mesh.parent === doorFrame);
    const panel = found.doorPanels.reduce((best, mesh) => (
      Math.hypot(mesh.position.x - doorFrame.position.x, mesh.position.y - doorFrame.position.y)
        < Math.hypot(best.position.x - doorFrame.position.x, best.position.y - doorFrame.position.y) ? mesh : best
    ));
    const panelW = (panel.geometry as THREE.BoxGeometry).parameters.width;
    const panelH = (panel.geometry as THREE.BoxGeometry).parameters.height;
    const railWidth = Math.max(...doorRails.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.width));
    const stileHeight = Math.max(...doorStiles.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height));
    const railHeight = (doorRails[0]!.geometry as THREE.BoxGeometry).parameters.height;
    expect(railWidth).toBeCloseTo(panelW, 5);
    expect(stileHeight).toBeCloseTo(panelH - railHeight * 2, 5);
    const recessIn = inches(meshFrontZ(doorRails[0]!) - meshFrontZ(panel));
    const thicknessIn = inches(meshFrontZ(doorRails[0]!) - meshBackZ(panel));
    expect(recessIn).toBeGreaterThan(0.3);
    expect(thicknessIn).toBeGreaterThan(0.85);
  });

  it("leaves DL White Shaker and Essence Oak (White Oak line) unchanged", () => {
    for (const style of [WHITE_SHAKER, ESSENCE_OAK]) {
      const found = collect(build(style, SKU("B24", 1, 0)));
      expect(found.eases, style.ourName).toHaveLength(0);
      expect(found.frames.every((frame) => !frame.userData.driftwoodShaker), style.ourName).toBe(true);
      const doorFrame = found.frames.find((frame) => frame.userData.faceRole === "door")!;
      const doorRails = found.rails.filter((mesh) => mesh.parent === doorFrame);
      const doorStiles = found.stiles.filter((mesh) => mesh.parent === doorFrame);
      const panel = found.doorPanels.reduce((best, mesh) => (
        Math.hypot(mesh.position.x - doorFrame.position.x, mesh.position.y - doorFrame.position.y)
          < Math.hypot(best.position.x - doorFrame.position.x, best.position.y - doorFrame.position.y) ? mesh : best
      ));
      const panelW = (panel.geometry as THREE.BoxGeometry).parameters.width;
      const railWidth = Math.max(...doorRails.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.width));
      const stileHeight = Math.max(...doorStiles.map((mesh) => (mesh.geometry as THREE.BoxGeometry).parameters.height));
      expect(railWidth, style.ourName).toBeCloseTo(panelW, 5);
      expect(stileHeight, style.ourName).toBeLessThan((panel.geometry as THREE.BoxGeometry).parameters.height);
      expect((doorRails[0]!.geometry as THREE.BoxGeometry).parameters.depth, style.ourName).not.toBeCloseTo(0.75 / 12, 3);
    }
  });
});
