import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildAuditDoorFromAppearance } from "./doorAuditDoorRender";

// Score-10 Designer fronts (InteractiveRoom3D replaceFrontsWithAuditBuilder) draw the
// Preston sample photo as the face. A drawer-over-door composite must show only the
// band for that front; the single-door compare pane (no role) keeps the whole photo.
const PROFILE = {
  doorStyle: "Shaker", doorPanelType: null, railWidth: 3, stileWidth: 3, panelConstruction: "flat" as const,
  bevelWidth: null, bevelDepth: null, insideEdgeProfile: "square", drawerFrontType: "five-piece-flat" as const,
  grainDirection: "vertical-stiles-horizontal-rails" as const, finishSheen: "satin" as const,
};
const TREASURE_CHEST = "/manus-storage/media-library/1785510786737_10279_c89fe895";
const ASPEN_CHARCOAL_ACCEPTED = "/manus-storage/aspen-charcoal-ac-door-reference_c039c830.jpg";
const SHAKER_GRAY = "/manus-storage/media-library/1785436538723_shaker_gray_door_6180caf3";

function faceMap(url: string, role?: "door" | "drawer") {
  const texture = new THREE.Texture();
  const group = buildAuditDoorFromAppearance(
    { finishHex: "#bf9663", stainedWood: true, profile: PROFILE, styleId: 390009, samplePhotoUrl: url, copySamplePhotograph: true },
    texture,
    { size: { widthIn: 18, heightIn: role === "drawer" ? 6 : 30 }, ...(role ? { role } : {}) },
  );
  let map: THREE.Texture | null = null;
  group.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh && mesh.userData?.samplePhotographFace) map = (mesh.material as THREE.MeshBasicMaterial).map;
  });
  return { map: map as THREE.Texture | null, source: texture };
}
const rows = (map: THREE.Texture) => ({ top: 1 - (map.offset.y + map.repeat.y), bottom: 1 - map.offset.y });

describe("audit fronts of a Preston composite sample", () => {
  it("a door front shows only the door band of Treasure Chest", () => {
    const { map, source } = faceMap(TREASURE_CHEST, "door");
    expect(map).not.toBe(source);
    expect(rows(map!).top).toBeCloseTo(0.255, 6);
    expect(rows(map!).bottom).toBeCloseTo(1, 6);
  });
  it("a drawer front shows only the drawer band", () => {
    const { map } = faceMap(TREASURE_CHEST, "drawer");
    expect(rows(map!).bottom).toBeLessThanOrEqual(0.2 + 1e-9);
  });
  it("the compare pane (no role) and door-only photos keep the whole picture", () => {
    expect(faceMap(TREASURE_CHEST).map!.repeat.toArray()).toEqual([1, 1]);
    const gray = faceMap(SHAKER_GRAY, "door");
    expect(gray.map).toBe(gray.source);
  });
  it("an Aspen Charcoal door front shows only the door band of the accepted composite", () => {
    const { map, source } = faceMap(ASPEN_CHARCOAL_ACCEPTED, "door");
    expect(map).not.toBe(source);
    expect(rows(map!).top).toBeCloseTo(0.255, 6);
    expect(rows(map!).bottom).toBeCloseTo(1, 6);
  });
});
