// @vitest-environment jsdom
/**
 * DL Cabinetry shakers must use the same frame depth, proud offset and outline
 * rule as a plain non-DL shaker. Non-DL shakers, including ones that adopted a
 * blueprint crop with solidColor, must not change at all.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addCabinet, withCatalogDoorStyleIdentity } from "./InteractiveRoom3D";
import { designerCatalogDoorProfile } from "@/lib/doorStyleAppearance";
import { designerFacePlan } from "@/lib/designerFacePlan";
import type { DlcFaceCrop } from "@shared/dlcFr26Textures";

const FIXTURE_DIR = dirname(fileURLToPath(import.meta.url));
const SNAPSHOT_PATH = join(FIXTURE_DIR, "__fixtures__", "non-dl-shaker-frames.main.json");
const WRITE_SNAPSHOTS = process.env.WRITE_SHAKER_FRAME_SNAPSHOTS === "1";

const SKU = {
  placementUid: "W1830",
  masterCode: "W1830",
  description: '18" Wall Cabinet',
  placementType: "wall",
  width: 18,
  depth: 12,
  height: 30,
  numberOfDoors: 1,
  numberOfDrawers: 0,
  category: "Wall",
  subCategory: "Standard Wall",
} as never;

const PLAIN_NON_DL = {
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

const PAINTED_NON_DL = {
  ...PLAIN_NON_DL,
  id: 330002,
  styleCode: "CC",
  ourName: "Classic Cream",
  color: "f9f7eb",
  finish: "Painted",
  renderHex: "#eae5d6",
};

const ADOPTED_CROP_NON_DL = {
  id: 330032,
  distributorId: 210001,
  distributorName: "Ashford",
  styleCode: "SEO",
  ourName: "Shaker Essence Oak",
  color: "#c4a574",
  finish: "Stain",
  doorStyle: "Shaker",
  panelConstruction: "flat",
  railWidth: 2.75,
};

const WOOD_PHOTO_NON_DL = {
  id: 330011,
  distributorId: 210001,
  distributorName: "Ashford",
  styleCode: "RH",
  ourName: "Rustic Hickory",
  color: "#7a5a3a",
  finish: "Stain",
  woodSpecies: "Hickory",
  doorStyle: "Shaker",
  panelConstruction: "flat",
  doorSampleImageUrl: "https://example.test/hickory-door.png",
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

const ADOPTED_CROP: DlcFaceCrop = {
  slug: "versa-shaker",
  doorSize: [12, 24],
  drawerSize: null,
  drawerSolidColor: null,
  solidColor: "#c4a574",
  grainUrl: null,
  grainSubstituted: true,
};

function profileFor(style: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return withCatalogDoorStyleIdentity(
    style as never,
    { ...designerCatalogDoorProfile(style as never), ...extra } as never,
  );
}

function build(style: Record<string, unknown>, options: {
  paintedFinish?: boolean;
  faceCrop?: DlcFaceCrop | null;
  doorUrl?: string | null;
  faceSourceKind?: string;
  useDesignerFacePlan?: boolean;
} = {}) {
  const profile = profileFor(style, options.paintedFinish != null ? { paintedFinish: options.paintedFinish } : {});
  const plan = options.useDesignerFacePlan ? designerFacePlan(style as never, "wall") : null;
  const root = new THREE.Group();
  addCabinet(
    root,
    SKU,
    "back",
    { back: 0 },
    144,
    120,
    "#e8e2d4",
    "#eeeeee",
    profile as never,
    { x: 0, z: 0, rotation: 0 },
    options.doorUrl ?? plan?.doorUrl ?? null,
    undefined,
    {
      selectedToeKick: true,
      faceSourceKind: (options.faceSourceKind ?? plan?.sourceKind) as never,
      faceCrop: options.faceCrop === undefined ? (plan?.dlcCrop ?? null) : options.faceCrop,
    },
  );
  return root;
}

function round(value: number) {
  return Math.round(value * 1e6) / 1e6;
}

function serializeFrames(root: THREE.Object3D) {
  const frames: Array<Record<string, unknown>> = [];
  root.traverse((node) => {
    if (!node.userData?.physicalRails) return;
    const rails = node.children
      .filter((child) => child.userData?.physicalRail)
      .map((child) => {
        const mesh = child as THREE.Mesh;
        const geo = mesh.geometry as THREE.BoxGeometry;
        return {
          kind: "rail" as const,
          piece: mesh.userData.grainPiece,
          width: round(geo.parameters.width),
          height: round(geo.parameters.height),
          depth: round(geo.parameters.depth),
          x: round(mesh.position.x),
          y: round(mesh.position.y),
          z: round(mesh.position.z),
        };
      })
      .sort((a, b) => a.piece.localeCompare(b.piece) || a.x - b.x || a.y - b.y);
    const notches = node.children
      .filter((child) => child.userData?.shakerNotch)
      .map((child) => {
        const mesh = child as THREE.Mesh;
        const geo = mesh.geometry as THREE.BoxGeometry;
        return {
          kind: "notch" as const,
          side: mesh.userData.shakerNotchSide,
          band: mesh.userData.shakerNotchBand,
          width: round(geo.parameters.width),
          height: round(geo.parameters.height),
          depth: round(geo.parameters.depth),
          x: round(mesh.position.x),
          y: round(mesh.position.y),
          z: round(mesh.position.z),
        };
      })
      .sort((a, b) => String(a.side).localeCompare(String(b.side)) || String(a.band).localeCompare(String(b.band)));
    const outlines = node.children.filter((child) => child.userData?.shakerFrameOutline).length;
    frames.push({
      faceRole: node.userData.faceRole,
      frameZ: round(node.position.z),
      outlineCount: outlines,
      rails,
      notches,
    });
  });
  return frames.sort((a, b) => String(a.faceRole).localeCompare(String(b.faceRole)));
}

function countUserData(root: THREE.Object3D, key: string) {
  let count = 0;
  root.traverse((node) => {
    if (node.userData?.[key]) count += 1;
  });
  return count;
}

function frameMetrics(frames: ReturnType<typeof serializeFrames>) {
  const door = frames.find((frame) => frame.faceRole === "door") ?? frames[0];
  const rails = (door?.rails ?? []) as Array<{ width: number; depth: number; z: number; piece: string }>;
  const rail = rails.find((piece) => piece.piece === "rail") ?? rails[0];
  return {
    railWidth: rail?.width ?? null,
    railDepth: rail?.depth ?? null,
    railLocalZ: rail?.z ?? null,
    frameZ: door?.frameZ ?? null,
    outlineCount: door?.outlineCount ?? 0,
    innerEdgeCount: door?.innerEdgeCount ?? 0,
    notchCount: (door?.notches as unknown[])?.length ?? 0,
    notchZs: ((door?.notches ?? []) as Array<{ z: number }>).map((notch) => notch.z),
  };
}

const CASES = {
  "plain-non-dl": () => build(PLAIN_NON_DL, { paintedFinish: false, faceCrop: null }),
  "adopted-crop-non-dl": () => build(ADOPTED_CROP_NON_DL, { faceCrop: ADOPTED_CROP }),
  "painted-non-dl": () => build(PAINTED_NON_DL, { paintedFinish: true, faceCrop: null }),
  "wood-photo-non-dl": () => build(WOOD_PHOTO_NON_DL, {
    paintedFinish: false,
    faceCrop: null,
    doorUrl: WOOD_PHOTO_NON_DL.doorSampleImageUrl,
    faceSourceKind: "legacy-door",
  }),
};

describe("DL shakers use the shared non-proud frame; non-DL shakers stay put", () => {
  const snapshots: Record<string, ReturnType<typeof serializeFrames>> = Object.fromEntries(
    Object.entries(CASES).map(([name, buildCase]) => [name, serializeFrames(buildCase())]),
  );

  if (WRITE_SNAPSHOTS) {
    writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshots, null, 2)}\n`);
  }

  const baseline = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8")) as typeof snapshots;

  it("keeps every non-DL shaker frame identical to the unmodified-main snapshot", () => {
    for (const name of Object.keys(CASES)) {
      expect(snapshots[name], name).toEqual(baseline[name]);
    }
  });

  it("gives the adopted-crop non-DL shaker the deeper proud frame it already had", () => {
    const adopted = frameMetrics(snapshots["adopted-crop-non-dl"]!);
    const plain = frameMetrics(snapshots["plain-non-dl"]!);
    expect(adopted.railDepth).toBeGreaterThan(plain.railDepth!);
    expect(adopted.railLocalZ).toBeGreaterThan(0);
    expect(adopted.outlineCount).toBeGreaterThan(0);
    expect(adopted.notchCount).toBeGreaterThan(0);
  });

  it("gives a plain non-DL shaker standard depth, no proud offset, and a notch", () => {
    const plain = frameMetrics(snapshots["plain-non-dl"]!);
    expect(plain.railDepth).toBeCloseTo(0.026, 6);
    expect(plain.railLocalZ).toBeCloseTo(0, 6);
    // On main, an unpainted shaker with no crop still sets woodDoorPhotograph and
    // therefore gets an outline. That is the path DL must match; do not strip it.
    expect(plain.outlineCount).toBeGreaterThan(0);
    expect(plain.notchCount).toBeGreaterThan(0);
  });

  it("outlines a painted and a wood-photo non-DL shaker without a proud offset", () => {
    const painted = frameMetrics(snapshots["painted-non-dl"]!);
    const photo = frameMetrics(snapshots["wood-photo-non-dl"]!);
    expect(painted.railDepth).toBeCloseTo(0.026, 6);
    expect(painted.railLocalZ).toBeCloseTo(0, 6);
    expect(painted.outlineCount).toBeGreaterThan(0);
    expect(photo.railDepth).toBeCloseTo(0.026, 6);
    expect(photo.railLocalZ).toBeCloseTo(0, 6);
    expect(photo.outlineCount).toBeGreaterThan(0);
  });

  it("makes Driftwood and Cyber Grey match the audit master: standard depth, no proud offset, no notch, no dashed outline, thin inner edge", () => {
    const plain = frameMetrics(snapshots["plain-non-dl"]!);
    const driftwoodRoot = build(DRIFTWOOD, { useDesignerFacePlan: true });
    const cyberRoot = build(CYBER_GREY, { useDesignerFacePlan: true });
    const driftwood = frameMetrics(serializeFrames(driftwoodRoot));
    const cyber = frameMetrics(serializeFrames(cyberRoot));
    for (const [name, found, root] of [
      ["Driftwood", driftwood, driftwoodRoot],
      ["Cyber Grey", cyber, cyberRoot],
    ] as const) {
      expect(found.railDepth, name).toBeCloseTo(plain.railDepth!, 6);
      expect(found.railLocalZ, name).toBeCloseTo(plain.railLocalZ!, 6);
      expect(found.notchCount, name).toBe(0);
      expect(found.outlineCount, name).toBe(0);
      expect(countUserData(root, "dlShakerInnerEdge"), name).toBeGreaterThan(0);
      expect(countUserData(root, "shakerNotch"), name).toBe(0);
      expect(countUserData(root, "shakerFrameOutline"), name).toBe(0);
    }
  });

  it("keeps a DL drawer five-piece even when the style record says slab", () => {
    const style = { ...DRIFTWOOD, drawerFrontType: "slab" };
    const root = new THREE.Group();
    const profile = profileFor(style);
    addCabinet(
      root,
      {
        ...SKU,
        placementUid: "DB24",
        masterCode: "DB24",
        description: '24" Base Cabinet',
        placementType: "base",
        width: 24,
        depth: 24,
        height: 34.5,
        numberOfDoors: 1,
        numberOfDrawers: 1,
        category: "Base",
        subCategory: "Standard Base",
      } as never,
      "back",
      { back: 0 },
      144,
      120,
      "#e8e2d4",
      "#eeeeee",
      profile as never,
      { x: 0, z: 0, rotation: 0 },
      null,
      undefined,
      { selectedToeKick: true, faceCrop: { ...ADOPTED_CROP, slug: "driftwood", solidColor: "#776e65", grainSubstituted: false } },
    );
    const drawerFrames: THREE.Object3D[] = [];
    root.traverse((node) => {
      if (node.userData?.physicalRails && node.userData?.faceRole === "drawer") drawerFrames.push(node);
    });
    expect(drawerFrames.length).toBeGreaterThan(0);
    const rails = drawerFrames[0]!.children.filter((child) => child.userData?.physicalRail && child.userData?.grainPiece === "rail");
    const stiles = drawerFrames[0]!.children.filter((child) => child.userData?.physicalRail && child.userData?.grainPiece === "stile");
    expect(rails.length).toBe(2);
    expect(stiles.length).toBe(2);
    const railH = Math.min(...rails.map((mesh) => (mesh as THREE.Mesh).geometry as THREE.BoxGeometry).map((geo) => geo.parameters.height));
    expect(railH * 12).toBeCloseTo(1.6, 5);
  });
});
