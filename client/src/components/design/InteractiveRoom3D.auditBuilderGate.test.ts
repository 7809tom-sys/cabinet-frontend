// @vitest-environment jsdom
/**
 * Tom, Dec 2 2026 (4:08 / 4:11 AM CT): a door renders in the 3D Designer through
 * the Door Rendering Audit builder ONLY when its approved render scored 10 AND it
 * is approved, per door. Its profileDescription then drives the build (field by
 * field: description, record, rules), except that five-piece-flat drawer rails
 * stay SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN.
 * Non-qualifying byte-identity is in InteractiveRoom3D.auditBuilderGate.snapshot.test.ts.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, REGULAR_SHAKER_FRAME_IN } from "@shared/shakerFrameRule";
import { auditRenderSnapshot, buildAuditDoor, buildAuditFront } from "@/lib/doorAuditDoorRender";
import { parseAuditRenderSnapshot, usesAuditBuilder } from "@/lib/doorAuditSnapshot";
import { designerCatalogDoorProfile } from "@/lib/doorStyleAppearance";
import {
  CYBER_GREY, DRIFTWOOD, HAVEN_DUNE, PALERMO, PLAIN, VERSA, build, profileFor, serialize,
} from "./auditBuilderGate.testkit";

const INCH = 1 / 12;
const LEGACY_LAYERS = ["cabinetFaceFrame", "cabinetDrawerReveal", "cabinetFaceShadowGap", "dlShakerInnerEdge", "shakerNotch", "shakerFrameOutline", "dlcFrameDetail", "raisedPanelBlock"];

type Row = Record<string, unknown>;
const qualify = (style: Row, extra: Row = {}) => ({ ...style, approvedVersionId: style.approvedVersionId ?? 1, approvedOverallScore: 10, ...extra });

function auditFronts(root: THREE.Object3D) {
  const fronts: THREE.Object3D[] = [];
  root.traverse((node) => { if (node.userData?.auditBuilderFront) fronts.push(node); });
  return fronts;
}
function frameOf(front: THREE.Object3D) {
  return front.children.find((child) => child.userData?.physicalRails) ?? null;
}
function pieces(front: THREE.Object3D, piece: "rail" | "stile") {
  const frame = frameOf(front);
  return (frame?.children ?? []).filter((child) => (child as THREE.Mesh).isMesh && child.userData?.grainPiece === piece) as THREE.Mesh[];
}
function railHeightIn(front: THREE.Object3D) {
  const rail = pieces(front, "rail")[0];
  return rail ? (rail.geometry as THREE.BoxGeometry).parameters.height / INCH : null;
}
function stileWidthIn(front: THREE.Object3D) {
  const stile = pieces(front, "stile")[0];
  return stile ? (stile.geometry as THREE.BoxGeometry).parameters.width / INCH : null;
}
function slabOf(front: THREE.Object3D) {
  return front.children.find((child) => child.userData?.auditDoorSlab) as THREE.Mesh | undefined;
}
function legacyLayers(root: THREE.Object3D) {
  const found: string[] = [];
  root.traverse((node) => { for (const key of LEGACY_LAYERS) if (node.userData?.[key]) found.push(key); });
  return found;
}
function designerFrontBoxes(root: THREE.Object3D) {
  const boxes: THREE.Object3D[] = [];
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh && mesh.userData?.cabinetFront && mesh.geometry?.type === "BoxGeometry" && !mesh.userData?.auditDoorSlab && !mesh.parent?.userData?.auditBuilderFront) boxes.push(mesh);
  });
  return boxes;
}

/** Every piece of one audit front stays inside the front's own XY outline. */
function expectPiecesInBounds(front: THREE.Object3D) {
  const slab = slabOf(front) ?? (front.children.find((child) => child.userData?.glassCenter) as THREE.Mesh);
  const params = (slab.geometry as THREE.BoxGeometry).parameters;
  const frame = frameOf(front);
  const halfW = frame ? Math.max(params.width / 2, ...pieces(front, "rail").map((r) => (r.geometry as THREE.BoxGeometry).parameters.width / 2)) : params.width / 2;
  for (const mesh of frame?.children ?? []) {
    const m = mesh as THREE.Mesh;
    if (!m.isMesh) continue;
    const g = (m.geometry as THREE.BoxGeometry).parameters;
    expect(Math.abs(m.position.x) + g.width / 2).toBeLessThanOrEqual(halfW + 1e-9);
  }
}

describe("usesAuditBuilder: score 10 AND approved, nothing else", () => {
  it("needs both", () => {
    expect(usesAuditBuilder({ approvedVersionId: 780022, approvedOverallScore: 10 })).toBe(true);
    expect(usesAuditBuilder({ approvedVersionId: 780022, approvedOverallScore: "10" })).toBe(true);
    expect(usesAuditBuilder({ approvedVersionId: null, approvedOverallScore: 10 })).toBe(false);
    expect(usesAuditBuilder({ approvedVersionId: 630004, approvedOverallScore: 3 })).toBe(false); // Palermo PGW
    expect(usesAuditBuilder({ approvedVersionId: 780022 })).toBe(false); // approved, no score on the record
    expect(usesAuditBuilder({ approvedVersionId: 1, approvedOverallScore: 9 })).toBe(false);
    expect(usesAuditBuilder(null)).toBe(false);
  });
  it("puts auditBuilder only on the qualifying door's profile", () => {
    expect(profileFor(qualify(VERSA))).toHaveProperty("auditBuilder");
    for (const style of [VERSA, DRIFTWOOD, CYBER_GREY, { ...PALERMO, approvedOverallScore: 3 }, { ...VERSA, approvedVersionId: null, approvedOverallScore: 10 }]) {
      expect(profileFor(style)).not.toHaveProperty("auditBuilder");
    }
  });
});

describe("a score-10 approved door renders through the audit builder", () => {
  it("Versa 600004 B24 with finished ends: audit doors, slab drawer, audit side panels, no Designer layers", () => {
    const root = build(qualify(VERSA), "B24E");
    const fronts = auditFronts(root);
    const doors = fronts.filter((f) => f.userData.auditFrontRole === "door");
    const drawers = fronts.filter((f) => f.userData.auditFrontRole === "drawer");
    const panels = fronts.filter((f) => f.userData.auditFrontRole === "panel");
    // Two finished ends, each with its floor stub: four flat slabs.
    expect([doors.length, drawers.length, panels.length]).toEqual([2, 1, 4]);
    expect(legacyLayers(root)).toEqual([]);
    expect(designerFrontBoxes(root)).toEqual([]);
    // Versa's record says slab drawer: no rails.
    expect(frameOf(drawers[0]!)).toBeNull();
    expect(drawers[0]!.userData.auditDoorKind).toBe("flat");
    for (const door of doors) {
      expect(door.userData.auditDoorKind).toBe("shaker");
      expect(pieces(door, "rail")).toHaveLength(2);
      expect(pieces(door, "stile")).toHaveLength(2);
      expect(railHeightIn(door)).toBeCloseTo(REGULAR_SHAKER_FRAME_IN, 6);
      expectPiecesInBounds(door);
      // The rails stand fully in front of the slab, as the audit door draws them.
      const slab = slabOf(door)!;
      const slabFront = slab.position.z + (slab.geometry as THREE.BoxGeometry).parameters.depth / 2;
      const frame = frameOf(door)!;
      const rail = pieces(door, "rail")[0]!;
      expect(frame.position.z + rail.position.z - (rail.geometry as THREE.BoxGeometry).parameters.depth / 2).toBeCloseTo(slabFront, 9);
    }
    for (const panel of panels) {
      expect(Math.abs(panel.rotation.y)).toBeCloseTo(Math.PI / 2, 9);
      // A finished end is one clean flat slab: no rail and stile boxes standing proud of it.
      expect(panel.userData.auditDoorKind).toBe("flat");
      expect(frameOf(panel)).toBeNull();
      expect(pieces(panel, "rail")).toHaveLength(0);
    }
    // Each end board meets its floor strip edge to edge: no gap (light seam), no overlap.
    const boxes = panels.map((panel) => new THREE.Box3().setFromObject(panel));
    const tall = boxes.filter((box) => box.max.y - box.min.y > 1);
    const strips = boxes.filter((box) => box.max.y - box.min.y <= 1);
    expect(tall).toHaveLength(2);
    expect(strips).toHaveLength(2);
    for (const end of tall) {
      const strip = strips.find((candidate) => Math.abs(candidate.min.x - end.min.x) < 0.5 && Math.sign(candidate.min.x) === Math.sign(end.min.x));
      expect(strip).toBeTruthy();
      expect(end.min.y).toBeCloseTo(strip!.max.y, 6);
    }
    // The strips stop flush with the toe kick's front face, not short of it.
    let kickFront = -Infinity;
    root.traverse((node) => {
      if (node.userData?.visibleToeKickFrontPlane) kickFront = Math.max(kickFront, new THREE.Box3().setFromObject(node).max.z);
    });
    expect(Number.isFinite(kickFront)).toBe(true);
    for (const strip of strips) expect(strip.max.z).toBeCloseTo(kickFront, 6);
    // Versa's approved color.
    expect(((slabOf(doors[0]!)!.material as THREE.MeshPhysicalMaterial).color.getHexString())).toBeTruthy();
    expect(doors[0]!.userData.finishHex).toBe("#e9d3ab");
  });

  it("is the audit builder's own output at each front's size", () => {
    const style = qualify(VERSA);
    const front = (profileFor(style) as { auditBuilder: never }).auditBuilder;
    const root = build(style, "B24");
    for (const node of auditFronts(root)) {
      const slab = slabOf(node)!;
      const p = (slab.geometry as THREE.BoxGeometry).parameters;
      const expected = buildAuditFront(front, null, { widthIn: p.width / INCH, heightIn: p.height / INCH, role: node.userData.auditFrontRole });
      // addCabinet stamps the placement identity on every mesh; drop it and the root pose.
      const IDENTITY = ["distributorSkuId", "label", "masterCode", "placedUid"];
      const strip = (list: unknown[]) => list.map((entry) => {
        const row = entry as Row;
        const userData = Object.fromEntries(Object.entries((row.userData ?? {}) as Row).filter(([key]) => !IDENTITY.includes(key)));
        return row.path === "0" ? { ...row, path: undefined, position: undefined, rotation: undefined, userData: undefined } : { ...row, path: undefined, userData };
      });
      expect(JSON.stringify(strip(serialize(node)))).toBe(JSON.stringify(strip(serialize(expected))));
    }
  });

  it("a 3-drawer base of Versa (slab drawers) has no rails at all", () => {
    const root = build(qualify(VERSA), "DB18");
    const fronts = auditFronts(root);
    expect(fronts.length).toBe(3);
    expect(fronts.every((f) => frameOf(f) === null)).toBe(true);
    expect(legacyLayers(root)).toEqual([]);
  });

  it("a glass SKU of a qualifying door is the audit builder's glass door", () => {
    const root = build(qualify(VERSA), "W3030G");
    const fronts = auditFronts(root);
    expect(fronts.length).toBe(2);
    expect(fronts.every((f) => f.userData.auditDoorKind === "glass" && f.children.some((c) => c.userData?.glassCenter))).toBe(true);
  });

  it("Cyber Grey 600011 (five-piece-flat) drawer rails are SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, stiles 2.75", () => {
    for (const sku of ["B24", "DB18"] as const) {
      const root = build(qualify(CYBER_GREY), sku);
      const drawers = auditFronts(root).filter((f) => f.userData.auditFrontRole === "drawer");
      expect(drawers.length).toBeGreaterThan(0);
      for (const drawer of drawers) {
        expect(railHeightIn(drawer)).toBeCloseTo(SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, 6);
        expect(stileWidthIn(drawer)).toBeCloseTo(REGULAR_SHAKER_FRAME_IN, 6);
        expectPiecesInBounds(drawer);
      }
      expect(legacyLayers(root)).toEqual([]);
    }
  });

  it("a non-shaker that qualifies (Palermo-like slab at 10) draws flat audit fronts", () => {
    const root = build(qualify(PALERMO, { approvedVersionId: 630004 }), "B24");
    const fronts = auditFronts(root);
    expect(fronts.length).toBe(3);
    expect(fronts.every((f) => frameOf(f) === null && f.userData.auditDoorKind === "flat")).toBe(true);
  });
});

describe("line-mates stay on the existing code", () => {
  it("Versa qualifying does not move Driftwood or Cyber Grey (same line, 450001)", () => {
    expect(auditFronts(build(qualify(VERSA), "B24")).length).toBe(3);
    for (const mate of [DRIFTWOOD, CYBER_GREY]) {
      const root = build(mate, "B24");
      expect(auditFronts(root)).toEqual([]);
      expect(legacyLayers(root).length).toBeGreaterThan(0); // the Designer's own face frame etc.
    }
  });
});

describe("the door description drives a qualifying door", () => {
  it("Driftwood 600008 description '3 inches' rails beat the record's 2.75; the 1.6 in drawer rule beats the description", () => {
    const root = build(qualify(DRIFTWOOD), "B24");
    const fronts = auditFronts(root);
    const door = fronts.find((f) => f.userData.auditFrontRole === "door")!;
    const drawer = fronts.find((f) => f.userData.auditFrontRole === "drawer")!;
    expect(railHeightIn(door)).toBeCloseTo(3, 6);
    expect(stileWidthIn(door)).toBeCloseTo(3, 6);
    expect(railHeightIn(drawer)).toBeCloseTo(SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, 6);
    expect(stileWidthIn(drawer)).toBeCloseTo(REGULAR_SHAKER_FRAME_IN, 6);
  });

  it("a stated drawer rail is noted and ignored", () => {
    const style = qualify(PLAIN, { profileDescription: "1) Style: shaker\n2) Frame: present\n3) Rail width and stile width: 2.5 inches\n4) Panel: recessed flat\n5) Drawer front: five-piece, 3 in rails" });
    const front = (profileFor(style) as { auditBuilder: { notes: string[]; profile: Row } }).auditBuilder;
    expect(front.profile.drawerFrontType).toBe("five-piece-flat");
    expect(front.notes.join(" ")).toMatch(/3 in drawer rails/);
    const drawer = auditFronts(build(style, "B24")).find((f) => f.userData.auditFrontRole === "drawer")!;
    expect(railHeightIn(drawer)).toBeCloseTo(SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, 6);
    const door = auditFronts(build(style, "B24")).find((f) => f.userData.auditFrontRole === "door")!;
    expect(railHeightIn(door)).toBeCloseTo(2.5, 6);
  });

  it("a description that says slab drawers turns a five-piece record into slab drawers; a raised panel is raised", () => {
    const style = qualify(CYBER_GREY, { profileDescription: "1) Style: shaker\n2) Frame: present\n3) Panel: raised\n4) Drawer front: slab\n5) Color: #334455\n6) Sheen: matte" });
    const front = (profileFor(style) as { auditBuilder: { profile: Row; finishHex: string; kindOverride: string } }).auditBuilder;
    expect(front.profile.drawerFrontType).toBe("slab");
    expect(front.profile.finishSheen).toBe("matte");
    expect(front.finishHex).toBe("#334455");
    expect(front.kindOverride).toBe("raised");
    const fronts = auditFronts(build(style, "B24"));
    expect(fronts.find((f) => f.userData.auditFrontRole === "drawer")!.children.some((c) => c.userData?.physicalRails)).toBe(false);
    expect(fronts.find((f) => f.userData.auditFrontRole === "door")!.userData.auditDoorKind).toBe("raised");
  });

  it("Haven Dune 330028 ('not visible' widths) falls through to the record's 2.75", () => {
    const front = (profileFor(qualify(HAVEN_DUNE)) as { auditBuilder: { profile: Row; spec: Row } }).auditBuilder;
    expect(front.spec.railWidthIn).toBeNull();
    expect(front.spec.panel).toBe("recessed-flat");
    const door = auditFronts(build(qualify(HAVEN_DUNE), "W1830"))[0]!;
    expect(railHeightIn(door)).toBeCloseTo(2.75, 6);
  });

  it("a qualifying door with no description (Versa) draws from its record", () => {
    const front = (profileFor(qualify(VERSA)) as { auditBuilder: { profile: Row; kindOverride: unknown } }).auditBuilder;
    expect(front.kindOverride).toBeNull();
    expect(front.profile.drawerFrontType).toBe("slab");
    expect(front.profile.panelConstruction).toBe("flat");
  });

  it("a non-qualifying door with a description draws nothing from it (byte-identity: the snapshot test's plain-shaker-desc-score10-unapproved)", () => {
    const withText = { ...PLAIN, approvedVersionId: 1, approvedOverallScore: 9, profileDescription: "1) Frame: absent\n2) Panel: slab" };
    const root = build(withText, "B24");
    expect(profileFor(withText)).not.toHaveProperty("auditBuilder");
    expect(auditFronts(root)).toEqual([]);
    // Still the Designer's own construction (face frame etc.), not the description's slab.
    expect(legacyLayers(root)).toContain("cabinetFaceFrame");
  });
});

describe("the approve snapshot", () => {
  const input = {
    ...VERSA,
    styleId: 600004,
    name: "Versa Shaker",
    code: "DL-VS",
    distributorName: null,
    color: "#e9d3ab",
    renderHex: "#e9d3ab",
    samplePhotoUrl: VERSA.doorSampleImageUrl as string,
    profileDescription: "1) Style: shaker\n2) Frame: present\n3) Rail width and stile width: 2.75 inches",
    doorProfile: designerCatalogDoorProfile(VERSA as never) as never,
  };
  it("round-trips through JSON and the stored column", () => {
    const snapshot = auditRenderSnapshot(input as never, true);
    expect(snapshot.samplePhotoUrl).toBe(VERSA.doorSampleImageUrl);
    expect(snapshot.descriptionSpec?.railWidthIn).toBe(2.75);
    expect(parseAuditRenderSnapshot(JSON.stringify(snapshot))).toEqual(snapshot);
    expect(parseAuditRenderSnapshot(snapshot)).toEqual(snapshot);
    expect(parseAuditRenderSnapshot({ ...snapshot, version: 2 })).toBeNull();
    expect(parseAuditRenderSnapshot("not json")).toBeNull();
  });
  it("a qualifying door with a snapshot draws exactly what the audit drew at 18 x 30 in", () => {
    const snapshot = auditRenderSnapshot({ ...input, profileDescription: null } as never, false);
    const style = qualify(VERSA, { approvedRenderConstruction: JSON.parse(JSON.stringify(snapshot)) });
    const front = (profileFor(style) as { auditBuilder: never & { source: string } }).auditBuilder;
    expect((front as { source: string }).source).toBe("snapshot");
    const fromSnapshot = buildAuditFront(front, null, { widthIn: 18, heightIn: 30, role: "door" });
    const audit = buildAuditDoor(input as never, null);
    const root = (list: unknown[]) => list.map((entry) => ((entry as Row).path === "0" ? { ...(entry as Row), userData: undefined } : entry));
    expect(JSON.stringify(root(serialize(fromSnapshot)))).toBe(JSON.stringify(root(serialize(audit))));
  });
});
