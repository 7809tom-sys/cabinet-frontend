/**
 * The floor plan runs the countertop over a base filler that continues a
 * counter-bearing run. The 3D view used to drop an open-side filler before it
 * built that slab, so the plan showed the top and 3D stopped at the cabinet.
 */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  DEFAULT_ROOM,
  bearsCountertop,
  countertopSurfaces,
  wallPlacementAt,
  type PlacedCabinet,
  type RoomData,
} from "@/lib/design";
import {
  addThreeDStandardCountertops,
  countertopSurfaceCoversCabinet,
  threeDRenderPlacements,
  threeDStandardCountertopSurfaces,
} from "./InteractiveRoom3D";

const ROOM = { ...DEFAULT_ROOM, width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
const INCH = 1 / 12;

function seat(
  partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "width">,
  start: number,
  wall: "top" | "right" = "right",
): PlacedCabinet {
  const placement = partial.placement ?? "base";
  const depth = Number(partial.depth) || (placement === "wall" ? 12 : 24);
  const spot = wallPlacementAt(start, partial.width, depth, wall, ROOM);
  return {
    cabinetId: 1,
    description: partial.description ?? partial.masterCode,
    category: "Base",
    subCategory: "Standard Base",
    placement,
    height: placement === "wall" ? 30 : placement === "tall" ? 84 : 34.5,
    numberOfDoors: 2,
    numberOfDrawers: 1,
    mountBottom: placement === "wall" ? 54 : 0,
    ...partial,
    width: partial.width,
    depth,
    ...spot,
  } as PlacedCabinet;
}

function filler(uid: string, start: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  return seat({
    uid,
    masterCode: "F342",
    description: 'Filler 3" stock, cut to 3"',
    category: "Filler",
    subCategory: "Filler",
    width: 3,
    numberOfDoors: 0,
    numberOfDrawers: 0,
    ...extra,
  }, start);
}

function planCovers(placed: PlacedCabinet[], piece: PlacedCabinet) {
  return countertopSurfaces(placed, ROOM).some((surface) => countertopSurfaceCoversCabinet(surface, piece));
}

function threeDCovers(placed: PlacedCabinet[], piece: PlacedCabinet) {
  const rendered = threeDRenderPlacements(placed, ROOM, []);
  const renderedPiece = rendered.find((item) => item.uid === piece.uid);
  if (!renderedPiece) return false;
  return threeDStandardCountertopSurfaces(ROOM, rendered).some((surface) => countertopSurfaceCoversCabinet(surface, renderedPiece));
}

function meshCovers(placed: PlacedCabinet[], piece: PlacedCabinet) {
  const rendered = threeDRenderPlacements(placed, ROOM, []);
  const root = new THREE.Group();
  addThreeDStandardCountertops(root, ROOM, rendered, "#d9d6cf");
  root.updateMatrixWorld(true);
  const cx = (piece.x + (piece.rotation === 90 || piece.rotation === 270 ? piece.depth : piece.width) / 2) * INCH;
  const cz = (piece.y + (piece.rotation === 90 || piece.rotation === 270 ? piece.width : piece.depth) / 2) * INCH;
  let covered = false;
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.userData?.selectedSurfaceRole !== "countertop" && !node.userData?.standardRunCountertop) return;
    const box = new THREE.Box3().setFromObject(node);
    if (cx >= box.min.x - 0.01 && cx <= box.max.x + 0.01 && cz >= box.min.z - 0.01 && cz <= box.max.z + 0.01) covered = true;
  });
  return covered;
}

function surfaceSpan(surfaces: { y: number; depth: number; x: number; width: number }[]) {
  return surfaces.map((surface) => ({ x: surface.x, y: surface.y, width: surface.width, depth: surface.depth }));
}

describe("3D countertop follows the floor plan over a base filler", () => {
  it("runs the 3D top over an open-side filler beside a base, matching the plan", () => {
    const board = filler("f", 24, {
      fillerPieceGroupId: "attached-filler-b24-right",
      fillerPlacementMode: "right",
      fillerForCabinetUid: "b24",
      fillerTotalWidth: 3,
    });
    const base = seat({ uid: "b24", masterCode: "B24", width: 24 }, 0);
    const placed = [base, board];

    expect(planCovers(placed, board)).toBe(true);
    expect(threeDRenderPlacements(placed, ROOM, []).some((item) => item.uid === "f")).toBe(true);
    expect(threeDCovers(placed, board)).toBe(true);
    expect(meshCovers(placed, board)).toBe(true);
    expect(surfaceSpan(threeDStandardCountertopSurfaces(ROOM, threeDRenderPlacements(placed, ROOM, [])))).toEqual(
      surfaceSpan(countertopSurfaces(placed, ROOM)),
    );
  });

  it("runs the 3D top over an open-side filler beside a three-drawer base and the next base", () => {
    const board = filler("f", 69, {
      fillerPieceGroupId: "filler-group-f",
      fillerPlacementMode: "left",
      fillerForCabinetUid: "db",
      fillerTotalWidth: 3,
    });
    const drawer = seat({
      uid: "db",
      masterCode: "3DB12",
      description: '12" 3 Drawer Base Cabinet',
      subCategory: "Drawer Base",
      width: 12,
      numberOfDoors: 0,
      numberOfDrawers: 3,
    }, 72);
    const wide = seat({ uid: "b24", masterCode: "B24", width: 24 }, 84);
    const placed = [board, drawer, wide];

    expect(planCovers(placed, board)).toBe(true);
    expect(planCovers(placed, drawer)).toBe(true);
    expect(threeDCovers(placed, board)).toBe(true);
    expect(threeDCovers(placed, drawer)).toBe(true);
    expect(meshCovers(placed, board)).toBe(true);
    expect(surfaceSpan(threeDStandardCountertopSurfaces(ROOM, threeDRenderPlacements(placed, ROOM, [])))).toEqual(
      surfaceSpan(countertopSurfaces(placed, ROOM)),
    );
  });

  it("keeps a seam filler between two bases covered in both views", () => {
    const left = seat({ uid: "b12", masterCode: "B12", width: 12 }, 36);
    const board = filler("f", 48);
    const right = seat({ uid: "b24", masterCode: "B24", width: 24 }, 51);
    const placed = [left, board, right];

    expect(planCovers(placed, board)).toBe(true);
    expect(threeDCovers(placed, board)).toBe(true);
    expect(meshCovers(placed, board)).toBe(true);
  });

  it("leaves an ordinary base run on the same shared slab", () => {
    const left = seat({ uid: "b24a", masterCode: "B24", width: 24 }, 36);
    const right = seat({ uid: "b24b", masterCode: "B24", width: 24 }, 60);
    const placed = [left, right];
    const plan = countertopSurfaces(placed, ROOM);
    const three = threeDStandardCountertopSurfaces(ROOM, threeDRenderPlacements(placed, ROOM, []));

    expect(surfaceSpan(three)).toEqual(surfaceSpan(plan));
    expect(three).toHaveLength(1);
    expect(threeDCovers(placed, left)).toBe(true);
    expect(threeDCovers(placed, right)).toBe(true);
  });

  it("does not add a 3D countertop where the plan has none", () => {
    const fridge = seat({
      uid: "fridge",
      masterCode: "FRIDGE-36",
      description: "36 inch Refrigerator",
      category: "Appliance",
      placement: "appliance",
      width: 36,
      height: 70,
    }, 8);
    const besideFridge = filler("fridge-filler", 5);
    const panel = seat({
      uid: "panel",
      masterCode: "BEP24",
      description: "Base end panel",
      category: "Panel",
      subCategory: "Panel",
      width: 0.75,
      depth: 0.75,
      height: 34.5,
    }, 4);
    const tall = filler("tall-filler", 24, { placement: "tall", height: 84, depth: 24 });
    const tallBase = seat({ uid: "tall-base", masterCode: "B24", width: 24 }, 27);
    const wallBoard = filler("wall-filler", 24, { placement: "wall", height: 30, depth: 12, mountBottom: 54 });
    const wallCab = seat({ uid: "wall-cab", masterCode: "W2430", description: "Wall cabinet", placement: "wall", width: 24, height: 30, depth: 12, mountBottom: 54 }, 27);

    const fridgeRun = [besideFridge, fridge];
    const panelOnly = filler("panel-only-filler", 4.75);
    const panelRun = [panel, panelOnly];
    const tallRun = [tall, tallBase];
    const wallRun = [wallBoard, wallCab];

    expect(planCovers(fridgeRun, besideFridge)).toBe(false);
    expect(threeDCovers(fridgeRun, besideFridge)).toBe(false);
    expect(planCovers(tallRun, tall)).toBe(false);
    expect(threeDCovers(tallRun, tall)).toBe(false);
    expect(planCovers(wallRun, wallBoard)).toBe(false);
    expect(threeDCovers(wallRun, wallBoard)).toBe(false);
    expect(planCovers(panelRun, panelOnly)).toBe(false);
    expect(threeDCovers(panelRun, panelOnly)).toBe(false);
    expect(bearsCountertop(panel)).toBe(false);
  });

  it("still drops a saved filler that runs across a refrigerator end panel", () => {
    const leftPanel = seat({
      uid: "left-panel",
      masterCode: "S2496",
      description: "Tall End Panel for Refrigerator",
      placement: "tall",
      width: 0.75,
      height: 84,
      category: "Panel",
    }, 4.25, "top");
    const refrigerator = seat({
      uid: "fridge",
      masterCode: "FRIDGE-36",
      description: "36 inch Refrigerator",
      placement: "appliance",
      width: 36,
      height: 70,
      category: "Appliance",
    }, 5.5, "top");
    const rightPanel = seat({
      uid: "right-panel",
      masterCode: "S2496",
      description: "Tall End Panel for Refrigerator",
      placement: "tall",
      width: 0.75,
      height: 84,
      category: "Panel",
    }, 41.5, "top");
    const bridge = seat({
      uid: "bridge",
      masterCode: "W361224",
      description: '36" Refrigerator Wall Cabinet',
      placement: "wall",
      width: 36,
      height: 12,
      mountBottom: 72,
      depth: 24,
    }, 5.5, "top");
    const side = {
      ...seat({
        uid: "legacy-side-filler",
        masterCode: "FOL630",
        description: 'Filler 6" stock, cut to 4.25"',
        placement: "wall",
        width: 4.25,
        height: 12,
        mountBottom: 72,
        category: "Filler",
        subCategory: "Filler",
        depth: 24,
      }, 0, "top"),
      fillerPieceGroupId: "filler-group-legacy",
      fillerPlacementMode: "right",
      fillerForCabinetUid: "bridge",
    } as PlacedCabinet;

    const rendered = threeDRenderPlacements([leftPanel, refrigerator, rightPanel, bridge, side], ROOM, []);
    expect(rendered.some((item) => item.uid === "legacy-side-filler")).toBe(false);
  });

  it("runs the 3D top over a base wall filler that Add filler seats beside a door cabinet", () => {
    const drawer = seat({
      uid: "db",
      masterCode: "3DB12",
      description: '12" 3 Drawer Base Cabinet',
      subCategory: "Drawer Base",
      width: 12,
      numberOfDoors: 0,
      numberOfDrawers: 3,
    }, 3);
    const wide = seat({ uid: "b27", masterCode: "B27", width: 27, numberOfDoors: 2 }, 15);
    const wallFiller = filler("wall-fill", 0, {
      fillerPieceGroupId: "wall-clearance-filler-door-db-base",
      fillerForCabinetUid: "db",
      fillerTotalWidth: 3,
      autoPlacedReason: 'Added by Add filler automatically: 3" between the wall and 3DB12.',
    });
    const placed = [wallFiller, drawer, wide];
    const rendered = threeDRenderPlacements(placed, ROOM, []);
    const renderedFiller = rendered.find((item) => item.uid === "wall-fill");

    expect(planCovers(placed, wallFiller)).toBe(true);
    expect(planCovers(placed, drawer)).toBe(true);
    expect(renderedFiller?.placement).toBe("base");
    expect(Number(renderedFiller?.height)).toBe(34.5);
    expect(threeDCovers(placed, wallFiller)).toBe(true);
    expect(meshCovers(placed, wallFiller)).toBe(true);
    expect(surfaceSpan(threeDStandardCountertopSurfaces(ROOM, rendered))).toEqual(
      surfaceSpan(countertopSurfaces(placed, ROOM)),
    );
  });

  it("keeps a refrigerator wall filler full height and leaves that board without a countertop", () => {
    const fridgeFiller = filler("fridge-wall", 0, {
      placement: "tall",
      height: 84,
      fillerPieceGroupId: "wall-clearance-filler-fridge-fridge",
      fillerContinuousVertical: true,
      fillerForCabinetUid: "fridge",
    });
    const fridge = seat({
      uid: "fridge",
      masterCode: "FRIDGE-36",
      description: "36 inch Refrigerator",
      category: "Appliance",
      placement: "appliance",
      width: 36,
      height: 70,
    }, 3);
    const placed = [fridgeFiller, fridge];
    const rendered = threeDRenderPlacements(placed, ROOM, []);
    const renderedFiller = rendered.find((item) => item.uid === "fridge-wall");

    expect(planCovers(placed, fridgeFiller)).toBe(false);
    expect(renderedFiller?.placement).toBe("tall");
    expect(Number(renderedFiller?.height)).toBeGreaterThanOrEqual(84);
    expect(threeDCovers(placed, fridgeFiller)).toBe(false);
  });
});
