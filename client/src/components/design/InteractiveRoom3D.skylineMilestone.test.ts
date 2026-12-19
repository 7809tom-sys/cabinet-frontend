import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import type { PlacedCabinet } from "@/lib/design";
import { addCabinet, existingCabinetSku, existingCabinetTransform } from "./InteractiveRoom3D";

// Live bug, Dec 12 2026: on the Skyline Milestone line (sold as "Preston",
// distributor 180001) every 3D door showed a drawer on top: wall cabinets,
// the oven cabinet's top doors and base doors. Its door "sample" is the
// supplier's base-cabinet swatch (a drawer front over a door, stored under
// door-samples/milestone/). The Preston path drew that whole photograph once on
// every generated door. Madison (U.S. Cabinet Depot, 210002) has separate door
// and drawer photos and was not affected.
//
// This drives the same path the live designer uses for a placed cabinet:
// PlacedCabinet -> existingCabinetSku -> addCabinet, with the live Preston
// door profile and the live Milestone sample URL.

const MILESTONE_UMBRA_OAK_DOOR = "/manus-storage/door-samples/milestone/390026_2f2fab1e.jpg";
const MILESTONE_UMBRA_OAK_DRAWER = "/manus-storage/media-library/1785526713318_oak_shade_drawer_6d62fb4d";
const PRESTON = { distributorId: 180001, doorStyle: "Slab", doorPanelType: null };
const MADISON_SLATE_CORE_DOOR = "/manus-storage/media-library/1785511957735_shaker_grey_door_6baf52ec";
const MADISON = { distributorId: 210002, doorStyle: "Shaker", doorPanelType: "shaker" };

function placed(input: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "placement" | "width" | "height" | "depth">): PlacedCabinet {
  return { cabinetId: 1, description: "", x: 0, y: 0, rotation: 0, ...input } as PlacedCabinet;
}

// The three cabinets placed in the live check, as the Preston catalog stores them.
const WALL = placed({ uid: "w3030", masterCode: "W3030", description: '30" x 30" x 12" Wall Cabinet — 2 Doors', placement: "wall", width: 30, height: 30, depth: 12, numberOfDoors: 2, numberOfDrawers: 0 } as never);
const BASE = placed({ uid: "b36", masterCode: "B36", description: '36" 2 Door 2 Drawer Base Cabinet with Adjustable Shelf', placement: "base", width: 36, height: 34.5, depth: 24, numberOfDoors: 2, numberOfDrawers: 2 } as never);
const OVEN = placed({ uid: "o339624", masterCode: "O339624", description: '33" × 96" × 24" Oven Cabinet — 2 Doors, 3 Drawers', placement: "tall", width: 33, height: 96, depth: 24, numberOfDoors: 2, numberOfDrawers: 3, ovenType: "single" } as never);

type Face = { mesh: THREE.Mesh; map: THREE.Texture | null; photo: boolean };

function render(cabinet: PlacedCabinet, profile: Record<string, unknown>, doorUrl: string, drawerUrl: string | null) {
  const root = new THREE.Group();
  addCabinet(
    root,
    existingCabinetSku(cabinet),
    null,
    {},
    144,
    120,
    "#5b4a3c",
    "#ffffff",
    profile as never,
    existingCabinetTransform(cabinet),
    doorUrl,
    undefined,
    { drawerSampleUrl: cabinet.placement === "wall" ? null : drawerUrl },
  );
  const face = (mesh: THREE.Mesh): Face => {
    const material = mesh.material as THREE.MeshStandardMaterial;
    return { mesh, map: material?.map ?? null, photo: Boolean(material?.userData?.samplePhotographFace) };
  };
  const doors: Face[] = [];
  const drawers: Face[] = [];
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || Array.isArray(node.material)) return;
    if (node.userData.ovenCabinetDoor) doors.push(face(node));
    else if (node.userData.ovenCabinetDrawer || node.userData.cabinetDrawerFront) drawers.push(face(node));
    else if (node.userData.cabinetFront && !node.userData.blindCornerFixedPanel && !node.userData.wallBlindCornerIntegratedFiller) doors.push(face(node));
  });
  return { doors, drawers };
}

/** Image rows (0 = top of the photo) a face actually shows, with three.js flipY. */
function photoRows(map: THREE.Texture) {
  return { top: 1 - (map.offset.y + map.repeat.y), bottom: 1 - map.offset.y };
}

/** Image columns (0 = left of the photo) a face actually shows. */
function photoCols(map: THREE.Texture) {
  return { left: map.offset.x, right: map.offset.x + map.repeat.x };
}

describe("Skyline Milestone (Preston) cabinet faces in the 3D designer", () => {
  let loaded: string[] = [];
  beforeEach(() => {
    loaded = [];
    vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(((url: string) => {
      loaded.push(url);
      const texture = new THREE.Texture();
      texture.name = url;
      return texture;
    }) as THREE.TextureLoader["load"]);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["wall W3030", WALL, 2, 0],
    ["base B36", BASE, 2, 2],
    ["oven O339624 (single)", OVEN, 2, 3],
  ] as const)("%s: the doors show only the door band of the sample, never its drawer", (_label, cabinet, doors, drawers) => {
    const face = render(cabinet, PRESTON, MILESTONE_UMBRA_OAK_DOOR, MILESTONE_UMBRA_OAK_DRAWER);
    expect(face.doors).toHaveLength(doors);
    expect(face.drawers).toHaveLength(drawers);
    const photographed = face.doors.filter((door) => door.photo && door.map?.name === MILESTONE_UMBRA_OAK_DOOR);
    expect(photographed).toHaveLength(doors);
    for (const door of photographed) {
      // The sample's drawer and reveal are the top 21–25% of the photo.
      expect(photoRows(door.map!).top).toBeGreaterThanOrEqual(0.28);
      expect(photoRows(door.map!).bottom).toBeCloseTo(1, 5);
    }
  });

  it("a wall cabinet never draws a drawer or loads a drawer photo", () => {
    const face = render(WALL, PRESTON, MILESTONE_UMBRA_OAK_DOOR, MILESTONE_UMBRA_OAK_DRAWER);
    expect(face.drawers).toHaveLength(0);
    expect(loaded).not.toContain(MILESTONE_UMBRA_OAK_DRAWER);
  });

  it("B36 drawers sit side by side above the doors", () => {
    const face = render(BASE, PRESTON, MILESTONE_UMBRA_OAK_DOOR, MILESTONE_UMBRA_OAK_DRAWER);
    const [left, right] = [...face.drawers].sort((a, b) => a.mesh.position.x - b.mesh.position.x);
    expect(left!.mesh.position.y).toBeCloseTo(right!.mesh.position.y, 5);
    expect(right!.mesh.position.x).toBeGreaterThan(left!.mesh.position.x);
    const lowestDrawer = Math.min(...face.drawers.map((d) => d.mesh.position.y));
    const highestDoor = Math.max(...face.doors.map((d) => d.mesh.position.y));
    expect(lowestDrawer).toBeGreaterThan(highestDoor);
  });

  it("without a drawer photo, Milestone drawers take only the sample's drawer band", () => {
    const face = render(BASE, PRESTON, MILESTONE_UMBRA_OAK_DOOR, null);
    expect(face.drawers).toHaveLength(2);
    for (const drawer of face.drawers) {
      expect(drawer.map?.name).toBe(MILESTONE_UMBRA_OAK_DOOR);
      expect(photoRows(drawer.map!).bottom).toBeLessThanOrEqual(0.2 + 1e-9);
    }
  });

  it("a single-door Preston photo (not a Milestone swatch) still shows the whole picture", () => {
    const stoneGray = "/manus-storage/media-library/1785436538723_shaker_gray_door_6180caf3";
    const face = render(WALL, PRESTON, stoneGray, null);
    const photographed = face.doors.filter((door) => door.photo);
    expect(photographed).toHaveLength(2);
    for (const door of photographed) expect(photoRows(door.map!)).toEqual({ top: 0, bottom: 1 });
  });

  it("Madison keeps generated doors with its door-style texture, never the photo-as-door path", () => {
    const face = render(WALL, MADISON, MADISON_SLATE_CORE_DOOR, null);
    expect(face.doors).toHaveLength(2);
    expect(face.drawers).toHaveLength(0);
    expect(face.doors.every((door) => !door.photo)).toBe(true);
  });
});

// Live bug, Dec 15 2026 (Tom): Treasure Chest / Aurum Vault (Preston 390009) is the
// same drawer-over-door swatch but stored under media-library/, so #722's Milestone
// crop missed it: a drawer on every wall door and a double drawer on every base.
describe("Treasure Chest / Aurum Vault (Preston) composite sample in the 3D designer", () => {
  const TREASURE_CHEST_DOOR = "/manus-storage/media-library/1785510786737_10279_c89fe895";
  const TREASURE_CHEST_DRAWER = "/manus-storage/media-library/1785772565744_treasure_chest_drawer_17f8b449";
  beforeEach(() => {
    vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(((url: string) => {
      const texture = new THREE.Texture();
      texture.name = url;
      return texture;
    }) as THREE.TextureLoader["load"]);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["wall W3030", WALL, 2],
    ["base B36", BASE, 2],
  ] as const)("%s: doors show only the door band, never the sample's drawer", (_label, cabinet, doors) => {
    const face = render(cabinet, PRESTON, TREASURE_CHEST_DOOR, TREASURE_CHEST_DRAWER);
    const photographed = face.doors.filter((door) => door.photo && door.map?.name === TREASURE_CHEST_DOOR);
    expect(photographed).toHaveLength(doors);
    for (const door of photographed) {
      expect(photoRows(door.map!).top).toBeGreaterThanOrEqual(0.28);
      expect(photoRows(door.map!).bottom).toBeCloseTo(1, 5);
    }
  });

  it("a wall cabinet still draws no drawer", () => {
    expect(render(WALL, PRESTON, TREASURE_CHEST_DOOR, TREASURE_CHEST_DRAWER).drawers).toHaveLength(0);
  });
});

// Live bug, Dec 18 2026: Aspen Charcoal / Carbon Frost (Preston 390012) is a
// raised-panel Milestone composite, but the accepted 3D face is stored as
// aspen-charcoal-ac-door-reference. The Milestone crop missed that copy, so
// every wall door showed the sample's drawer across the top.
describe("Aspen Charcoal (Preston) accepted composite sample in the 3D designer", () => {
  const ASPEN_CHARCOAL_ACCEPTED = "/manus-storage/aspen-charcoal-ac-door-reference_c039c830.jpg";
  const ASPEN_CHARCOAL_PROFILE = { distributorId: 180001, doorStyle: "Raised Panel", doorPanelType: "Raised Panel", panelConstruction: "raised" };
  beforeEach(() => {
    vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(((url: string) => {
      const texture = new THREE.Texture();
      texture.name = url;
      return texture;
    }) as THREE.TextureLoader["load"]);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["wall W3030", WALL, 2],
    ["base B36", BASE, 2],
  ] as const)("%s: doors show only the door band, never the sample's drawer", (_label, cabinet, doors) => {
    const face = render(cabinet, ASPEN_CHARCOAL_PROFILE, ASPEN_CHARCOAL_ACCEPTED, null);
    const photographed = face.doors.filter((door) => door.photo && door.map?.name === ASPEN_CHARCOAL_ACCEPTED);
    expect(photographed).toHaveLength(doors);
    for (const door of photographed) {
      expect(photoRows(door.map!).top).toBeGreaterThanOrEqual(0.28);
      expect(photoRows(door.map!).bottom).toBeCloseTo(1, 5);
    }
  });

  it("a wall cabinet still draws no drawer", () => {
    expect(render(WALL, ASPEN_CHARCOAL_PROFILE, ASPEN_CHARCOAL_ACCEPTED, null).drawers).toHaveLength(0);
  });

  it("without a drawer photo, base drawers take only the sample's drawer band", () => {
    const face = render(BASE, ASPEN_CHARCOAL_PROFILE, ASPEN_CHARCOAL_ACCEPTED, null);
    expect(face.drawers).toHaveLength(2);
    for (const drawer of face.drawers) {
      expect(drawer.map?.name).toBe(ASPEN_CHARCOAL_ACCEPTED);
      expect(photoRows(drawer.map!).bottom).toBeLessThanOrEqual(0.2 + 1e-9);
    }
  });

  it("Crystal Glass and Midnight Glass stay whole doors, even though the files sit in the Milestone folder", () => {
    for (const glass of [
      "/manus-storage/door-samples/milestone/390027_9618dba7.jpg",
      "/manus-storage/door-samples/milestone/390028_e37a50e3.jpg",
    ]) {
      const face = render(WALL, { distributorId: 180001, doorStyle: "Glass", doorPanelType: null }, glass, null);
      const photographed = face.doors.filter((door) => door.photo && door.map?.name === glass);
      expect(photographed.length).toBeGreaterThan(0);
      for (const door of photographed) expect(photoRows(door.map!)).toEqual({ top: 0, bottom: 1 });
    }
  });


  it("when the combined sample is also the drawer picture, drawers still show only the drawer band", () => {
    const face = render(BASE, ASPEN_CHARCOAL_PROFILE, ASPEN_CHARCOAL_ACCEPTED, ASPEN_CHARCOAL_ACCEPTED);
    expect(face.drawers).toHaveLength(2);
    for (const drawer of face.drawers) {
      expect(photoRows(drawer.map!).bottom).toBeLessThanOrEqual(0.2 + 1e-9);
    }
    for (const door of face.doors.filter((item) => item.photo)) {
      expect(photoRows(door.map!).top).toBeGreaterThanOrEqual(0.28);
    }
  });
});

// Dec 19 2026 catalog audit: Classic Cream (Ashford) and Slim Shaker Ebony
// (Line DL) map a drawer-over-door photograph onto the 3D face. The crop is
// keyed by the photograph, so those lines get the same door band and drawer
// band as Preston. Door-only photos on those lines stay whole.
describe("drawer-over-door samples on Ashford and Line DL", () => {
  const CLASSIC_CREAM = "/manus-storage/media-library/1786710006445_11201_93d61e10";
  const SLIM_EBONY = "https://static.wixstatic.com/media/036bd4_b67e74ffa0364c189b61c66decede0d8~mv2.png";
  const HICKORY_DOOR = "/manus-storage/media-library/1785261615471_hickory_shaker_door_6297a4ee";
  beforeEach(() => {
    vi.spyOn(THREE.TextureLoader.prototype, "load").mockImplementation(((url: string) => {
      const texture = new THREE.Texture();
      texture.name = url;
      return texture;
    }) as THREE.TextureLoader["load"]);
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["Ashford Classic Cream", { distributorId: 210001, doorStyle: "Shaker", doorPanelType: "shaker" }, CLASSIC_CREAM],
    ["Line DL Slim Shaker Ebony", { distributorId: 450001, doorStyle: "Slim Shaker", doorPanelType: null }, SLIM_EBONY],
    ["Line DL Driftwood", { distributorId: 450001, doorStyle: "Shaker", doorPanelType: "shaker" }, "https://static.wixstatic.com/media/036bd4_5f4c6789cab54564b781feac9d7ab224~mv2.png"],
    ["Frameless Syncron SSJ", { distributorId: 270001, doorStyle: "Slab", doorPanelType: null }, "/manus-storage/aef-syncron-ssj-clean-swatch_912f2be6.png"],
    ["Frameless Syncron SCZ", { distributorId: 270001, doorStyle: "Slim Cava", doorPanelType: null }, "/manus-storage/aef-syncron-scz-clean-swatch_2c89c79e.png"],
    ["Madison Haven Harbor thumbnail", { distributorId: 210002, doorStyle: "Shaker", doorPanelType: "shaker" }, "/manus-storage/media-library/1789888557746_harbor_door_0d168e09"],
  ] as const)("%s wall and base doors show only the door band", (_label, profile, url) => {
    for (const cabinet of [WALL, BASE]) {
      const face = render(cabinet, profile, url, url);
      const photographed = face.doors.filter((door) => door.map?.name === url);
      expect(photographed.length).toBeGreaterThan(0);
      for (const door of photographed) {
        expect(photoRows(door.map!).top).toBeGreaterThanOrEqual(0.28);
        expect(photoRows(door.map!).bottom).toBeCloseTo(1, 5);
        // SCZ's photograph also contains a second door on the right. The face
        // must stop before that strip; every other audited composite is full width.
        if (url.includes("aef-syncron-scz-clean-swatch")) {
          expect(photoCols(door.map!).left).toBeCloseTo(0, 5);
          expect(photoCols(door.map!).right).toBeCloseTo(0.79, 5);
        } else {
          expect(photoCols(door.map!).left).toBeCloseTo(0, 5);
          expect(photoCols(door.map!).right).toBeCloseTo(1, 5);
        }
      }
      if (cabinet.placement !== "wall") {
        expect(face.drawers.length).toBeGreaterThan(0);
        for (const drawer of face.drawers) {
          if (drawer.map?.name !== url) continue;
          expect(photoRows(drawer.map!).bottom).toBeLessThanOrEqual(0.2 + 1e-9);
          if (url.includes("aef-syncron-scz-clean-swatch")) {
            expect(photoCols(drawer.map!).right).toBeCloseTo(0.79, 5);
          }
        }
      }
    }
  });

  it.each([
    ["Ashford Hickory Shaker", { distributorId: 210001, doorStyle: "Shaker", doorPanelType: "shaker" }, HICKORY_DOOR],
    ["Preston Shaker Gray", { distributorId: 180001, doorStyle: "Shaker", doorPanelType: "shaker" }, "/manus-storage/media-library/1785436538723_shaker_gray_door_6180caf3"],
    ["Madison Slim Dove White door", { distributorId: 210002, doorStyle: "Slim Shaker", doorPanelType: null }, "/manus-storage/media-library/1785528407210_slim_dove_white_door_b0df5275"],
    ["Frameless SCM door", { distributorId: 270001, doorStyle: "Slim Cava", doorPanelType: null }, "/manus-storage/media-library/1793294266094_scm_door_9bd97803"],
    ["Madison Harbor door-only", { distributorId: 210002, doorStyle: "Shaker", doorPanelType: "shaker" }, "/manus-storage/media-library/1789888514808_harbor_door_only_77628bcf"],
  ] as const)("%s door photo stays whole", (_label, profile, url) => {
    const face = render(WALL, profile, url, null);
    const photographed = face.doors.filter((item) => item.map?.name === url);
    expect(photographed.length).toBeGreaterThan(0);
    for (const door of photographed) {
      // Door-only photos keep the normal wood center window, not a composite crop.
      expect(door.map!.userData?.compositeSwatchFace).toBeUndefined();
      expect(photoRows(door.map!).top).toBeLessThan(0.28);
    }
  });
});
