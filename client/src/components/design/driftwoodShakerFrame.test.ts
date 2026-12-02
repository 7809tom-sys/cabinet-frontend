import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  DL_DRIFTWOOD_STYLE_CODE,
  DL_DRIFTWOOD_STYLE_ID,
  DRIFTWOOD_SHAKER_EASE_IN,
  DRIFTWOOD_SHAKER_PANEL_THICKNESS_FT,
  DRIFTWOOD_SHAKER_RECESS_IN,
  DRIFTWOOD_SHAKER_THICKNESS_FT,
  DRIFTWOOD_SHAKER_THICKNESS_IN,
  applyDriftwoodPanelThickness,
  attachDriftwoodEasedOpening,
  driftwoodShakerFrameOrigin,
  driftwoodShakerFramePieces,
  isDlDriftwoodShaker,
  legacyShakerFramePieces,
} from "./driftwoodShakerFrame";

describe("isDlDriftwoodShaker", () => {
  it("matches catalog id 600008", () => {
    expect(isDlDriftwoodShaker({ styleId: DL_DRIFTWOOD_STYLE_ID })).toBe(true);
    expect(isDlDriftwoodShaker({ id: 600008 })).toBe(true);
  });

  it("matches style code DL-DW regardless of case or padding", () => {
    expect(isDlDriftwoodShaker({ styleCode: "DL-DW" })).toBe(true);
    expect(isDlDriftwoodShaker({ styleCode: " dl-dw " })).toBe(true);
  });

  it("does not treat the DL line, another DL shaker, or a White Oak shaker as Driftwood", () => {
    expect(isDlDriftwoodShaker({ distributorId: 450001 })).toBe(false);
    expect(isDlDriftwoodShaker({ styleId: 600001, styleCode: "DL-WS", distributorId: 450001 })).toBe(false);
    expect(isDlDriftwoodShaker({ styleId: 600009, styleCode: "DL-DG", distributorId: 450001 })).toBe(false);
    expect(isDlDriftwoodShaker({ styleId: 330032, styleCode: "SEO", distributorId: 210001 })).toBe(false);
    expect(isDlDriftwoodShaker({ styleId: 390020, styleCode: "SWO" })).toBe(false);
    expect(isDlDriftwoodShaker({ styleCode: "CC", styleId: 330002 })).toBe(false);
    expect(isDlDriftwoodShaker(null)).toBe(false);
    expect(isDlDriftwoodShaker({})).toBe(false);
  });
});

describe("Driftwood frame pieces and panel metrics", () => {
  it("runs stiles the full face height and parks rails between them", () => {
    const faceW = 24 / 12;
    const faceH = 30 / 12;
    const rail = 2.75 / 12;
    const stile = 2.75 / 12;
    const pieces = driftwoodShakerFramePieces(faceW, faceH, rail, stile);
    const stiles = pieces.filter((piece) => piece.piece === "stile");
    const rails = pieces.filter((piece) => piece.piece === "rail");
    expect(stiles).toHaveLength(2);
    expect(rails).toHaveLength(2);
    expect(stiles.every((piece) => Math.abs(piece.height - faceH) < 1e-9)).toBe(true);
    expect(rails.every((piece) => Math.abs(piece.width - (faceW - stile * 2)) < 1e-9)).toBe(true);
  });

  it("leaves the legacy joint (rails full width, stiles between rails) unchanged", () => {
    const faceW = 24 / 12;
    const faceH = 30 / 12;
    const rail = 2.75 / 12;
    const stile = 2.75 / 12;
    const pieces = legacyShakerFramePieces(faceW, faceH, rail, stile);
    const stiles = pieces.filter((piece) => piece.piece === "stile");
    const rails = pieces.filter((piece) => piece.piece === "rail");
    expect(rails.every((piece) => Math.abs(piece.width - faceW) < 1e-9)).toBe(true);
    expect(stiles.every((piece) => Math.abs(piece.height - (faceH - rail * 2)) < 1e-9)).toBe(true);
  });

  it("uses a 3/4 in door, 1/4 in recess, and 3/32 in ease", () => {
    expect(DRIFTWOOD_SHAKER_THICKNESS_IN).toBe(0.75);
    expect(DRIFTWOOD_SHAKER_RECESS_IN).toBe(0.25);
    expect(DRIFTWOOD_SHAKER_EASE_IN).toBe(0.09375);
    expect(DRIFTWOOD_SHAKER_PANEL_THICKNESS_FT).toBeCloseTo(0.5 / 12, 10);
  });

  it("keeps the panel back plane and thickens the slab to 1/2 in", () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.045));
    mesh.position.set(0, 0, 0);
    const back = mesh.position.z - 0.045 / 2;
    applyDriftwoodPanelThickness(mesh);
    const depth = (mesh.geometry as THREE.BoxGeometry).parameters.depth;
    expect(depth).toBeCloseTo(DRIFTWOOD_SHAKER_PANEL_THICKNESS_FT, 10);
    expect(mesh.position.z - depth / 2).toBeCloseTo(back, 10);
  });

  it("places the frame so overall thickness is 3/4 in and the recess is 1/4 in", () => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.045));
    panel.position.set(0.1, 0.2, 0);
    applyDriftwoodPanelThickness(panel);
    const origin = driftwoodShakerFrameOrigin({ x: 0.1, y: 0.2, z: 0.036, rotationY: 0 }, panel, DRIFTWOOD_SHAKER_THICKNESS_FT);
    const panelDepth = (panel.geometry as THREE.BoxGeometry).parameters.depth;
    const panelBack = panel.position.z - panelDepth / 2;
    const panelFront = panel.position.z + panelDepth / 2;
    const railFront = origin.z + DRIFTWOOD_SHAKER_THICKNESS_FT / 2;
    const railBack = origin.z - DRIFTWOOD_SHAKER_THICKNESS_FT / 2;
    expect((railFront - railBack) * 12).toBeCloseTo(0.75, 6);
    expect((railFront - panelFront) * 12).toBeCloseTo(0.25, 6);
    expect(railBack).toBeCloseTo(panelBack, 8);
  });

  it("attaches one eased-opening mesh and never a notch ring", () => {
    const group = new THREE.Group();
    const mesh = attachDriftwoodEasedOpening(group, {
      openingWidth: 1,
      openingHeight: 1.5,
      frameDepthFt: DRIFTWOOD_SHAKER_THICKNESS_FT,
      material: new THREE.MeshBasicMaterial(),
    });
    expect(mesh).not.toBeNull();
    expect(mesh?.userData.driftwoodEasedEdge).toBe(true);
    expect(mesh?.userData.shakerNotch).toBeUndefined();
    expect(group.children).toHaveLength(1);
  });
});
