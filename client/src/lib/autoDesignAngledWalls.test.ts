/**
 * Issue 312: a 45Â° wall is a real run, and a corner cabinet is only for a true
 * 90Â° corner. Issue 313: ordinary fillers are not stacked; a run closes with
 * stock widths and at most one board per end. The angled miter pair stays.
 */
import { describe, expect, it } from "vitest";
import catalogFixture from "./__fixtures__/autoDesignMatrixCatalog.json";
import { runAutoDesignLayout } from "./autoDesignLayout";
import { autoDesignWallWidthRows } from "./autoDesignAutoBuild";
import {
  cabinetWall,
  isCornerCabinet,
  isFillerItem,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";

type StylePack = {
  base: DesignCabinet[];
  wall: DesignCabinet[];
  accessory: DesignCabinet[];
  surround: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] };
};

const catalog = catalogFixture as unknown as Record<string, StylePack>;
const STYLE = "330014";

function appliance(code: string, width: number, depth: number, height: number): DesignCabinet {
  return {
    id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance",
    width: String(width), depth: String(depth), height: String(height), placement: "appliance",
  } as DesignCabinet;
}

const PALETTE = [
  appliance("RANGE-30", 30, 25, 36),
  appliance("DW-24", 24, 24, 34.5),
  appliance("FRIDGE-36", 36, 30, 70),
];

/** Straight run meeting a 45Â° wall. No 90Â° corner anywhere in the kitchen. */
function angledRoom(): RoomData {
  return {
    width: 220,
    depth: 140,
    ceilingHeight: 96,
    openWallPath: true,
    vertices: [
      { id: "a", x: 0, y: 0 },
      { id: "b", x: 144, y: 0 },
      { id: "c", x: 204, y: 60 },
    ],
    customWalls: [
      { id: "straight", label: "Wall 1", startVertexId: "a", endVertexId: "b" },
      { id: "angled", label: "Wall 2", startVertexId: "b", endVertexId: "c", lockedAngle: 45 },
    ],
  } as RoomData;
}

const FILLER_STOCK = [
  { id: 9001, masterCode: "BF3", description: '3" Base Filler', category: "Filler", subCategory: "Filler", width: "3", height: "34.5", depth: "24", placement: "accessory" },
  { id: 9002, masterCode: "WF3", description: '3" Wall Filler', category: "Filler", subCategory: "Filler", width: "3", height: "30", depth: "12", placement: "accessory" },
] as unknown as DesignCabinet[];

function build(room: RoomData, layout: "l-shape" | "u-shape", sinkCenter: number, rangeCenter: number, rangeWall: "Wall 1" | "Wall 2" = "Wall 1") {
  const pack = catalog[STYLE]!;
  let uid = 0;
  return runAutoDesignLayout({
    input: {
      layoutType: layout, originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: sinkCenter }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: rangeWall, centerOffsetIn: rangeCenter },
      dishwasher: null, skipDishwasher: true,
      refrigerator: null,
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    },
    room, openings: [],
    baseCatalog: pack.base, wallCatalog: pack.wall,
    fillers: [...pack.accessory, ...FILLER_STOCK],
    appliancePalette: PALETTE,
    refrigeratorCaps: pack.surround.deepAbove ?? [],
    refrigeratorEndPanels: pack.surround.endPanels ?? [],
    styleId: Number(STYLE), makeUid: () => `angled-${++uid}`,
  });
}

function isCornerPiece(item: PlacedCabinet): boolean {
  return isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null);
}

function coveredBases(placed: readonly PlacedCabinet[], room: RoomData, wallId: string): number {
  return placed
    .filter((item) => item.placement === "base" && !isFillerItem(item) && !isCornerPiece(item) && cabinetWall(item, room) === wallId)
    .reduce((sum, item) => sum + item.width, 0);
}

describe("Auto-Design on a 45Â° wall (issues 312 and 313)", () => {
  it("fills the angled wall with straight cabinets and does not invent a corner cabinet", () => {
    const room = angledRoom();
    const result = build(room, "l-shape", 36, 78);
    expect(result.ok, result.ok ? "" : result.message).toBe(true);
    if (!result.ok) return;
    expect(result.seatedCorners).toEqual([]);
    expect(result.placed.filter(isCornerPiece).map((item) => item.masterCode)).toEqual([]);
    expect(result.cornerSlots).toEqual([]);
    // The diagonal run is cabineted, not left empty. The 11" hold at the join
    // stays clear for the angled filler.
    expect(coveredBases(result.placed, room, "angled")).toBeGreaterThan(36);
    // The range wall beside the angle is filled past the range, not left bare.
    expect(coveredBases(result.placed, room, "straight")).toBeGreaterThan(60);
    const miters = result.placed.filter((item) => item.fillerTransitionKind === "front-miter-pair");
    expect(miters.length).toBeGreaterThanOrEqual(2);
    expect(miters.every((item) => item.fillerMiterAngle === 22.5)).toBe(true);
  });

  it("does not stack ordinary fillers on the angled kitchen", () => {
    const room = angledRoom();
    const result = build(room, "l-shape", 36, 78);
    expect(result.ok, result.ok ? "" : result.message).toBe(true);
    if (!result.ok) return;
    const ordinary = result.placed.filter((item) => isFillerItem(item)
      && item.fillerTransitionKind == null
      && item.integratedWallBlindFiller !== true);
    const groups = new Map<string, PlacedCabinet[]>();
    for (const filler of ordinary) {
      const wall = cabinetWall(filler, room);
      const key = `${wall}/${filler.placement}`;
      groups.set(key, [...(groups.get(key) ?? []), filler]);
    }
    for (const [key, fillers] of groups) {
      expect(fillers.length, key).toBeLessThanOrEqual(2);
      const spans = fillers
        .map((item) => {
          const wall = cabinetWall(item, room);
          const start = wallRunOffset(item, wall, room);
          return { start, end: start + wallRunSpan(item, wall, room) };
        })
        .sort((left, right) => left.start - right.start);
      for (let index = 1; index < spans.length; index += 1) {
        expect(spans[index]!.start - spans[index - 1]!.end, key).toBeGreaterThan(1);
      }
    }
  });

  it("still seats a corner cabinet when the walls meet at 90 degrees", () => {
    const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
    // Range on the return wall, clear of the corner, so the 90Â° corner can take a cabinet.
    const result = build(room, "l-shape", 72, 60, "Wall 2");
    expect(result.ok, result.ok ? "" : result.message).toBe(true);
    if (!result.ok) return;
    expect(result.seatedCorners.length).toBeGreaterThan(0);
    expect(result.placed.some(isCornerPiece)).toBe(true);
    expect(result.placed.some((item) => item.fillerTransitionKind === "front-miter-pair")).toBe(false);
  });
});

describe("Auto-Design sees every wall of a closed 45-degree room", () => {
  /** The reported plan: a rectangle with the top-right corner cut at 45 degrees. */
  function cutCornerRoom(): RoomData {
    return {
      width: 144,
      depth: 166,
      ceilingHeight: 96,
      vertices: [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 108, y: 0 },
        { id: "c", x: 144, y: 36 },
        { id: "d", x: 144, y: 166 },
        { id: "e", x: 0, y: 166 },
      ],
      customWalls: [
        { id: "w-top", startVertexId: "a", endVertexId: "b" },
        { id: "w-cut", startVertexId: "b", endVertexId: "c", lockedAngle: 45 },
        { id: "w-right", startVertexId: "c", endVertexId: "d" },
        { id: "w-bottom", startVertexId: "d", endVertexId: "e" },
        { id: "w-left", startVertexId: "e", endVertexId: "a" },
      ],
    } as RoomData;
  }

  it("lists all five walls, including the 45 degree one, at their measured widths", () => {
    const rows = autoDesignWallWidthRows(cutCornerRoom(), "left", "right");
    expect(rows.map((row) => row.label)).toEqual(["Wall 1", "Wall 2", "Wall 3", "Wall 4", "Wall 5"]);
    expect(rows[0]!.widthIn).toBeCloseTo(108, 3);
    // The cut is 36 x 36, so the diagonal wall measures 36 * sqrt(2).
    expect(rows[1]!.widthIn).toBeCloseTo(36 * Math.SQRT2, 3);
    expect(rows[2]!.widthIn).toBeCloseTo(130, 3);
  });
});


describe("Auto-Design runs a real layout on the 45-degree wall of a closed room", () => {
  function cutCornerRoom(): RoomData {
    return {
      width: 144,
      depth: 166,
      ceilingHeight: 96,
      vertices: [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 108, y: 0 },
        { id: "c", x: 144, y: 36 },
        { id: "d", x: 144, y: 166 },
        { id: "e", x: 0, y: 166 },
      ],
      customWalls: [
        { id: "w-top", startVertexId: "a", endVertexId: "b" },
        { id: "w-cut", startVertexId: "b", endVertexId: "c", lockedAngle: 45 },
        { id: "w-right", startVertexId: "c", endVertexId: "d" },
        { id: "w-bottom", startVertexId: "d", endVertexId: "e" },
        { id: "w-left", startVertexId: "e", endVertexId: "a" },
      ],
    } as RoomData;
  }

  it("seats cabinets on the diagonal wall, not only on the straight wall", () => {
    const room = cutCornerRoom();
    const result = build(room, "l-shape", 40, 80);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const onDiagonal = coveredBases(result.placed, room, "w-cut");
    const onStraight = coveredBases(result.placed, room, "w-top");
    expect(onStraight).toBeGreaterThan(0);
    // The L leg that turns onto the 45 degree cut must be a real run.
    expect(onDiagonal).toBeGreaterThan(0);
  });
});

describe("Auto-Design gives the 45-degree run a countertop turned to the wall", () => {
  it("emits a slab on the diagonal wall with that wall's own angle", async () => {
    const { countertopSurfaces } = await import("./design");
    const room = {
      width: 144,
      depth: 166,
      ceilingHeight: 96,
      vertices: [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 108, y: 0 },
        { id: "c", x: 144, y: 36 },
        { id: "d", x: 144, y: 166 },
        { id: "e", x: 0, y: 166 },
      ],
      customWalls: [
        { id: "w-top", startVertexId: "a", endVertexId: "b" },
        { id: "w-cut", startVertexId: "b", endVertexId: "c", lockedAngle: 45 },
        { id: "w-right", startVertexId: "c", endVertexId: "d" },
        { id: "w-bottom", startVertexId: "d", endVertexId: "e" },
        { id: "w-left", startVertexId: "e", endVertexId: "a" },
      ],
    } as RoomData;
    const result = build(room, "l-shape", 40, 80);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const surfaces = countertopSurfaces(result.placed, room, null);
    const diagonal = surfaces.filter((surface) => (surface as { customWallId?: string }).customWallId === "w-cut");
    expect(diagonal.length).toBeGreaterThan(0);
    // The slab carries the wall's own angle, not a straight-wall 0/90.
    expect(Math.abs(diagonal[0]!.rotation ?? 0)).toBeCloseTo(45, 3);
  });
});

describe("collision and the straight-wall baseline", () => {
  it("never runs base cabinets past the end of the 45 degree wall", () => {
    const room = {
      width: 144,
      depth: 166,
      ceilingHeight: 96,
      vertices: [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 108, y: 0 },
        { id: "c", x: 144, y: 36 },
        { id: "d", x: 144, y: 166 },
        { id: "e", x: 0, y: 166 },
      ],
      customWalls: [
        { id: "w-top", startVertexId: "a", endVertexId: "b" },
        { id: "w-cut", startVertexId: "b", endVertexId: "c", lockedAngle: 45 },
        { id: "w-right", startVertexId: "c", endVertexId: "d" },
        { id: "w-bottom", startVertexId: "d", endVertexId: "e" },
        { id: "w-left", startVertexId: "e", endVertexId: "a" },
      ],
    } as RoomData;
    const result = build(room, "l-shape", 40, 80);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // 36 x 36 corner cut => the diagonal is 36 * sqrt(2) long.
    const diagonalLength = 36 * Math.SQRT2;
    expect(coveredBases(result.placed, room, "w-cut")).toBeLessThanOrEqual(diagonalLength + 0.01);
  });

  it("keeps a plain rectangle on cardinal rotations, exactly as today", () => {
    const room = { width: 144, depth: 166, ceilingHeight: 96, preserveCardinalWalls: true } as RoomData;
    const result = build(room, "l-shape", 40, 80);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.placed.length).toBeGreaterThan(0);
    for (const item of result.placed) {
      const rotation = Math.abs(Number(item.rotation) || 0) % 180;
      expect([0, 90, 180].includes(rotation) || rotation === 0).toBe(true);
    }
  });
});

describe("cabinets seated on a 45 degree wall carry that wall as their wallId", () => {
  it("records the custom wall id, not a fallback", () => {
    const room = {
      width: 144,
      depth: 166,
      ceilingHeight: 96,
      vertices: [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 108, y: 0 },
        { id: "c", x: 144, y: 36 },
        { id: "d", x: 144, y: 166 },
        { id: "e", x: 0, y: 166 },
      ],
      customWalls: [
        { id: "w-top", startVertexId: "a", endVertexId: "b" },
        { id: "w-cut", startVertexId: "b", endVertexId: "c", lockedAngle: 45 },
        { id: "w-right", startVertexId: "c", endVertexId: "d" },
        { id: "w-bottom", startVertexId: "d", endVertexId: "e" },
        { id: "w-left", startVertexId: "e", endVertexId: "a" },
      ],
    } as RoomData;
    const result = build(room, "l-shape", 40, 80);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const onDiagonal = result.placed.filter((item) => cabinetWall(item, room) === "w-cut" && !isFillerItem(item));
    expect(onDiagonal.length).toBeGreaterThan(0);
    for (const item of onDiagonal) expect(item.wallId).toBe("w-cut");
  });
});

describe("cabinets on the 45 degree wall do not collide within a layer", () => {
  it("orders base runs and wall runs separately on the wall frame", async () => {
    const { wallRunOffset, wallRunSpan } = await import("./design");
    const room = {
      width: 144,
      depth: 166,
      ceilingHeight: 96,
      vertices: [
        { id: "a", x: 0, y: 0 },
        { id: "b", x: 108, y: 0 },
        { id: "c", x: 144, y: 36 },
        { id: "d", x: 144, y: 166 },
        { id: "e", x: 0, y: 166 },
      ],
      customWalls: [
        { id: "w-top", startVertexId: "a", endVertexId: "b" },
        { id: "w-cut", startVertexId: "b", endVertexId: "c", lockedAngle: 45 },
        { id: "w-right", startVertexId: "c", endVertexId: "d" },
        { id: "w-bottom", startVertexId: "d", endVertexId: "e" },
        { id: "w-left", startVertexId: "e", endVertexId: "a" },
      ],
    } as RoomData;
    const result = build(room, "l-shape", 40, 80);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // A base and an upper legitimately share the same along-wall offsets: they are
    // stacked. Collision is per layer, exactly like the straight walls.
    for (const layer of ["base", "wall"] as const) {
      const rows = result.placed
        .filter((item) => cabinetWall(item, room) === "w-cut" && item.placement === layer && !isFillerItem(item))
        .map((item) => ({ start: wallRunOffset(item, "w-cut", room), span: wallRunSpan(item, "w-cut", room) }))
        .sort((a, b) => a.start - b.start);
      for (let index = 1; index < rows.length; index += 1) {
        expect(rows[index]!.start + 0.01).toBeGreaterThanOrEqual(rows[index - 1]!.start + rows[index - 1]!.span - 0.01);
      }
    }
  });
});

describe("Full room layout", () => {
  it("runs cabinets on all four walls of a closed rectangle", () => {
    const room = { width: 144, depth: 166, ceilingHeight: 96, preserveCardinalWalls: true } as RoomData;
    const pack = catalog[STYLE]!;
    let uid = 0;
    const result = runAutoDesignLayout({
      input: {
        layoutType: "full-room", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 1", centerOffsetIn: 40 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        stove: { wallLabel: "Wall 3", centerOffsetIn: 60 },
        dishwasher: null, skipDishwasher: true,
        refrigerator: null,
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      },
      room, openings: [],
      baseCatalog: pack.base, wallCatalog: pack.wall,
      fillers: [...pack.accessory, ...FILLER_STOCK],
      appliancePalette: PALETTE,
      refrigeratorCaps: pack.surround.deepAbove ?? [],
      refrigeratorEndPanels: pack.surround.endPanels ?? [],
      styleId: Number(STYLE), makeUid: () => `fullroom-${++uid}`,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const wall of ["top", "right", "bottom", "left"]) {
      expect(coveredBases(result.placed, room, wall), wall).toBeGreaterThan(0);
    }
  });
});
