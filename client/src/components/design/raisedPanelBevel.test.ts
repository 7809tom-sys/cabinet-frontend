import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  RAISED_PANEL_READABLE_BEVEL_DEPTH_IN,
  attachSlopedRaisedPanel,
  createSlopedRaisedPanelBevelGeometry,
  effectiveRaisedBevelDepthIn,
  threeDFaceUsesRaisedPanelBevel,
} from "./raisedPanelBevel";

describe("raised panel bevel", () => {
  it("keys the slope on the resolved profile, including a non-Lumina raised style", () => {
    expect(threeDFaceUsesRaisedPanelBevel({
      profileKind: "shaker",
      panelConstruction: "raised",
      drawerFrontType: "five-piece-raised",
      faceRole: "door",
    })).toBe(true);
    expect(threeDFaceUsesRaisedPanelBevel({
      profileKind: "raised",
      panelConstruction: "flat",
      faceRole: "door",
    })).toBe(true);
    expect(threeDFaceUsesRaisedPanelBevel({
      profileKind: "shaker",
      panelConstruction: "flat",
      drawerFrontType: "five-piece-raised",
      faceRole: "drawer",
    })).toBe(true);
    expect(threeDFaceUsesRaisedPanelBevel({
      profileKind: "shaker",
      panelConstruction: "flat",
      drawerFrontType: "five-piece-raised",
      faceRole: "door",
    })).toBe(false);
    expect(threeDFaceUsesRaisedPanelBevel({
      profileKind: "raised",
      panelConstruction: "raised",
      drawerFrontType: "slab",
      faceRole: "drawer",
    })).toBe(false);
    expect(threeDFaceUsesRaisedPanelBevel({
      profileKind: "shaker",
      panelConstruction: "flat",
      drawerFrontType: "slab",
      faceRole: "door",
    })).toBe(false);
    expect(threeDFaceUsesRaisedPanelBevel({
      profileKind: "raised",
      panelConstruction: "raised",
      faceRole: "door",
      forceGlassFrame: true,
    })).toBe(false);
  });

  it("keeps the raised profile on door and drawer fronts and off every other cabinet surface", () => {
    for (const faceRole of ["side", "left", "right", "top", "bottom", "back", "end-panel", "end-skin", "carcass", "face-frame", "toe-kick", "shelf", "interior"]) {
      expect(threeDFaceUsesRaisedPanelBevel({
        profileKind: "raised",
        panelConstruction: "raised",
        drawerFrontType: "five-piece-raised",
        faceRole,
      }), faceRole).toBe(false);
    }
    for (const faceRole of ["door", "drawer"] as const) {
      expect(threeDFaceUsesRaisedPanelBevel({
        profileKind: "raised",
        panelConstruction: "raised",
        faceRole,
      }), faceRole).toBe(true);
    }
  });

  it("builds sloped trapezoid faces with a shaded top slope and a darker bottom slope", () => {
    const geometry = createSlopedRaisedPanelBevelGeometry(0.8, 1.4, 0.06, RAISED_PANEL_READABLE_BEVEL_DEPTH_IN / 12);
    const normals = geometry.getAttribute("normal");
    const colors = geometry.getAttribute("color");
    expect(geometry.type).not.toBe("BoxGeometry");
    expect(geometry.userData.sharedRaisedPanelBevel).toBe(true);
    let slopesUp = false;
    let slopesDown = false;
    let slopesLeft = false;
    let slopesRight = false;
    let light = 0;
    let lightCount = 0;
    let dark = 0;
    let darkCount = 0;
    for (let index = 0; index < normals.count; index++) {
      const nx = normals.getX(index);
      const ny = normals.getY(index);
      const nz = normals.getZ(index);
      expect(nz).toBeGreaterThan(0.15);
      if (ny > 0.2) slopesUp = true;
      if (ny < -0.2) slopesDown = true;
      if (nx < -0.2) slopesLeft = true;
      if (nx > 0.2) slopesRight = true;
      if (ny > 0.2) {
        light += colors.getX(index);
        lightCount += 1;
      }
      if (ny < -0.2) {
        dark += colors.getX(index);
        darkCount += 1;
      }
    }
    expect(slopesUp && slopesDown && slopesLeft && slopesRight).toBe(true);
    // Top slope faces the key light; shade it so the panel reads recessed.
    // The top is no longer a bright strip. Side and bottom tones are unchanged.
    expect(light / lightCount).toBeLessThan(0.4);
    expect(dark / darkCount).toBeLessThan(0.5);
    expect(light / lightCount).toBeLessThan(0.8);

    const again = createSlopedRaisedPanelBevelGeometry(0.8, 1.4, 0.06, RAISED_PANEL_READABLE_BEVEL_DEPTH_IN / 12);
    expect(again).toBe(geometry);
    expect(effectiveRaisedBevelDepthIn(0.28)).toBe(RAISED_PANEL_READABLE_BEVEL_DEPTH_IN);
    expect(effectiveRaisedBevelDepthIn(0.5)).toBe(0.5);
  });

  it("marks the attached bevel sloped and keeps a dark recess groove", () => {
    const parent = new THREE.Group();
    const center = new THREE.MeshStandardMaterial({ color: "#f4f1ea" });
    attachSlopedRaisedPanel(parent, {
      outerWidth: 0.7,
      outerHeight: 1.2,
      bevelWidth: 0.06,
      bevelDepth: 0.45 / 12,
      faceColor: "#f7f4ef",
      insideEdgeProfile: "bevel",
      drawerFrontType: "five-piece-raised",
      centerMaterial: center,
      faceRole: "door",
    });
    const bevels: THREE.Object3D[] = [];
    const grooves: THREE.Object3D[] = [];
    parent.traverse((node) => {
      if (node.userData.raisedPanelBevel) bevels.push(node);
      if (node.userData.raisedPanelGroove) grooves.push(node);
    });
    expect(bevels).toHaveLength(1);
    expect(bevels[0]?.userData.sloped).toBe(true);
    expect(grooves).toHaveLength(1);
    const grooveMaterial = (grooves[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
    // A white door gets a soft gray groove, not a black box (the 0.5 branch in
    // sharedRecessMaterial). The exact hex follows three's working color space,
    // so assert the contrast rather than a version-specific value.
    const grooveLuma = grooveMaterial.color.getHSL({ h: 0, s: 0, l: 0 }).l;
    const faceLuma = new THREE.Color("#f7f4ef").getHSL({ h: 0, s: 0, l: 0 }).l;
    expect(grooveLuma).toBeLessThan(faceLuma);
    expect(grooveLuma).toBeGreaterThan(0.16);
    expect(grooveMaterial.opacity).toBeGreaterThan(0.9);
    center.dispose();
  });

  it("follows the door face's tone-map policy on the bevel and its groove", () => {
    const center = new THREE.MeshStandardMaterial({ color: "#f4f1ea" });
    const build = (toneMapped: boolean) => {
      const parent = new THREE.Group();
      attachSlopedRaisedPanel(parent, {
        outerWidth: 0.7,
        outerHeight: 1.2,
        bevelWidth: 0.06,
        bevelDepth: 0.45 / 12,
        faceColor: "#6a4631",
        insideEdgeProfile: "bevel",
        centerMaterial: center,
        faceRole: "door",
        toneMapped,
      });
      const bevel = parent.children.find((node) => node.userData.raisedPanelBevel === true) as THREE.Mesh;
      const groove = parent.children.find((node) => node.userData.raisedPanelGroove === true) as THREE.Mesh;
      return {
        bevelMaterial: bevel.material as THREE.MeshStandardMaterial,
        grooveMaterial: groove.material as THREE.MeshStandardMaterial,
      };
    };

    const raw = build(false);
    // A photo / DLC front writes its colour without ACES. Its bevel and groove
    // must do the same or the raised center reads as a recessed panel.
    expect(raw.bevelMaterial.toneMapped).toBe(false);
    expect(raw.grooveMaterial.toneMapped).toBe(false);
    expect(raw.bevelMaterial.color.getHexString()).toBe("6a4631");

    const toneMapped = build(true);
    expect(toneMapped.bevelMaterial.toneMapped).toBe(true);
    expect(toneMapped.grooveMaterial.toneMapped).toBe(true);
    // The two policies never share a cached material.
    expect(toneMapped.bevelMaterial).not.toBe(raw.bevelMaterial);
    expect(toneMapped.grooveMaterial).not.toBe(raw.grooveMaterial);
    center.dispose();
  });

  it("attaches nothing when the surface is a cabinet side, top, bottom, or end skin", () => {
    const center = new THREE.MeshStandardMaterial({ color: "#f4f1ea" });
    for (const faceRole of ["side", "top", "bottom", "end-panel", "carcass", "face-frame"]) {
      const parent = new THREE.Group();
      attachSlopedRaisedPanel(parent, {
        outerWidth: 0.7,
        outerHeight: 1.2,
        bevelWidth: 0.06,
        bevelDepth: 0.45 / 12,
        faceColor: "#f7f4ef",
        insideEdgeProfile: "bevel",
        centerMaterial: center,
        faceRole,
      });
      expect(parent.children, faceRole).toHaveLength(0);
    }
    // The same call on a door front still builds the full raised treatment.
    const door = new THREE.Group();
    attachSlopedRaisedPanel(door, {
      outerWidth: 0.7,
      outerHeight: 1.2,
      bevelWidth: 0.06,
      bevelDepth: 0.45 / 12,
      faceColor: "#f7f4ef",
      insideEdgeProfile: "bevel",
      centerMaterial: center,
      faceRole: "door",
    });
    expect(door.children.length).toBeGreaterThan(0);
    expect(door.children.some((node) => node.userData.raisedPanelBevel === true)).toBe(true);
    expect(door.children.some((node) => node.userData.raisedCenterPanel === true)).toBe(true);
    expect(door.children.some((node) => node.userData.raisedPanelTopShadow === true)).toBe(true);
    center.dispose();
  });

  it("builds stepped cove molding with a top shadow on a light painted face", () => {
    const parent = new THREE.Group();
    const center = new THREE.MeshStandardMaterial({ color: "#d7d2d2" });
    attachSlopedRaisedPanel(parent, {
      outerWidth: 0.7,
      outerHeight: 1.2,
      bevelWidth: 0.06,
      bevelDepth: 0.45 / 12,
      faceColor: "#d7d2d2",
      insideEdgeProfile: "cove",
      drawerFrontType: "five-piece-raised",
      centerMaterial: center,
      faceRole: "door",
    });
    const molding = parent.children.find((node) => node.userData.steppedMolding === true);
    expect(molding).toBeTruthy();
    expect(parent.children.some((node) => node.userData.raisedPanelTopShadow === true)).toBe(true);
    expect(parent.children.some((node) => node.userData.raisedCenterPanel === true)).toBe(true);
    center.dispose();
  });
});
