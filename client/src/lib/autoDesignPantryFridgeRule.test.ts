import { describe, expect, it } from "vitest";
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import ovenRows from "./__fixtures__/ovenCabinetRows.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { autoDesignTallProducts, planAutoDesignTallFit } from "./autoDesignTallCabinets";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  isPanelItem,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";

/**
 * Tom, Dec 19 2026: "rule is put on opposite ends or next to each other".
 * With a refrigerator in the kitchen, Auto Design puts the tall pantry either
 * right beside the refrigerator or at the opposite end of the kitchen, never
 * mid-run (e.g. beside the range on the middle wall).
 */
const LIVE = live as unknown as {
  base: DesignCabinet[];
  wall: DesignCabinet[];
  accessory: DesignCabinet[];
  tall: DesignCabinet[];
  surround: { deepAbove: DesignCabinet[]; endPanels: DesignCabinet[] };
};
const PANTRY = LIVE.tall.find((row) => row.masterCode === "U248424")!;

function spanOf(item: PlacedCabinet, wallId: string, room: RoomData) {
  const start = wallRunOffset(item, wallId, room);
  return { start, end: start + wallRunSpan(item, wallId, room) };
}

function buildLayout(room: RoomData, input: Record<string, unknown>, openings: unknown[] = []) {
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      originCorner: "left",
      runDirection: "right",
      wallCabinetHeightIn: 30,
      sinkBaseWidthIn: 36,
      sinkBaseKind: "regular",
      dishwasherSide: "right",
      tallCabinets: [{ cabinetId: PANTRY.id, masterCode: PANTRY.masterCode }],
      overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none" },
      ...input,
    },
    room,
    openings,
    baseCatalog: LIVE.base,
    wallCatalog: LIVE.wall,
    fillers: LIVE.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
    refrigeratorEndPanels: LIVE.surround.endPanels,
    tallCatalog: LIVE.tall,
    panelCatalog: LIVE.accessory,
    styleId: 390019,
    makeUid: () => "pantry-rule-" + (++uid),
  } as never) as { ok: boolean; placed: PlacedCabinet[]; message?: string };
  expect(result.ok, result.message).toBe(true);
  return result.placed;
}

function pantryOf(placed: PlacedCabinet[]) {
  return placed.find((item) => item.placement === "tall" && !isPanelItem(item) && item.masterCode === "U248424");
}

function fridgeOf(placed: PlacedCabinet[]) {
  return placed.find((item) => /^FRIDGE-/.test(item.masterCode ?? ""));
}

/** Gap between the pantry and the refrigerator assembly (panels included) on one wall. */
function gapToFridgeAssembly(placed: PlacedCabinet[], room: RoomData, wallId: string) {
  const pantry = pantryOf(placed)!;
  const p = spanOf(pantry, wallId, room);
  const assembly = placed
    .filter((item) => item.wallId === wallId && item.uid !== pantry.uid
      && (/^FRIDGE-/.test(item.masterCode ?? "") || item.refrigeratorAssemblyId != null || /refrigerator end panel|REPV/i.test(item.masterCode ?? "")))
    .map((item) => spanOf(item, wallId, room));
  const start = Math.min(...assembly.map((s) => s.start));
  const end = Math.max(...assembly.map((s) => s.end));
  if (p.end <= start) return start - p.end;
  if (p.start >= end) return p.start - end;
  return 0;
}

describe("pantry beside the refrigerator or at the opposite end (Tom, Dec 19 2026)", () => {
  it("angled 3-wall kitchen with fridge, range, sink and DW: pantry goes beside the fridge, not beside the range on the middle wall", () => {
    const L = 168;
    const C = 36;
    const room = {
      width: L, depth: L, ceilingHeight: 96, openWallPath: true,
      vertices: [
        { id: "v1", x: 0, y: L }, { id: "v2", x: 0, y: C }, { id: "v3", x: C, y: 0 },
        { id: "v4", x: L - C, y: 0 }, { id: "v5", x: L, y: C }, { id: "v6", x: L, y: L },
      ],
      customWalls: [
        { id: "left", label: "Wall 1", startVertexId: "v1", endVertexId: "v2" },
        { id: "angL", label: "Wall 2", startVertexId: "v2", endVertexId: "v3", lockedAngle: 45 },
        { id: "back", label: "Wall 3", startVertexId: "v3", endVertexId: "v4" },
        { id: "angR", label: "Wall 4", startVertexId: "v4", endVertexId: "v5", lockedAngle: 45 },
        { id: "right", label: "Wall 5", startVertexId: "v5", endVertexId: "v6" },
      ],
    } as unknown as RoomData;
    const placed = buildLayout(room, {
      layoutType: "custom",
      sink: { wallLabel: "Wall 1", centerOffsetIn: 78 },
      stove: { wallLabel: "Wall 3", centerOffsetIn: 60 },
      refrigerator: { wallLabel: "Wall 5", centerOffsetIn: L - C - 24 },
      refrigeratorWidthIn: 36,
      skipDishwasher: false,
    }, [{ uid: "w", kind: "window", label: "Window 36\"", side: "left", offset: 40, width: 36, height: 42, sill: 42 }]);
    const pantry = pantryOf(placed);
    expect(pantry, "the pantry is placed").toBeTruthy();
    expect(pantry!.wallId).toBe("right");
    // Right beside the refrigerator's end panel (a filler strip at most).
    expect(gapToFridgeAssembly(placed, room, "right")).toBeLessThanOrEqual(4);
  });

  for (const layout of [
    { layoutType: "l-shape", fridgeWallLabel: "Wall 2", fridgeWall: "right", W: 144, D: 120 },
    { layoutType: "u-shape", fridgeWallLabel: "Wall 3", fridgeWall: "bottom", W: 168, D: 144 },
  ]) {
    it("standard " + layout.layoutType + " with room on the fridge wall: pantry goes right beside the fridge", () => {
      const room = { width: layout.W, depth: layout.D, ceilingHeight: 96, openWallPath: false } as RoomData;
      const placed = buildLayout(room, {
        layoutType: layout.layoutType,
        sink: { wallLabel: "Wall 1", centerOffsetIn: Math.round(layout.W / 2) },
        stove: layout.layoutType === "u-shape" ? { wallLabel: "Wall 2", centerOffsetIn: Math.round(layout.D / 2) } : null,
        skipStove: layout.layoutType !== "u-shape",
        refrigerator: { wallLabel: layout.fridgeWallLabel, centerOffsetIn: layout.layoutType === "l-shape" ? layout.D - 30 : layout.W - 30 },
        refrigeratorWidthIn: 36,
        skipDishwasher: true,
      });
      const pantry = pantryOf(placed);
      expect(pantry, "the pantry is placed").toBeTruthy();
      expect(fridgeOf(placed)).toBeTruthy();
      expect(pantry!.wallId).toBe(layout.fridgeWall);
      expect(gapToFridgeAssembly(placed, room, layout.fridgeWall)).toBeLessThanOrEqual(4);
    });
  }
});

describe("planAutoDesignTallFit: fridge rule on a U kitchen", () => {
  const tall = ovenRows as unknown as DesignCabinet[];
  const product = autoDesignTallProducts(tall).find((entry) => entry.masterCode === "TOD3084")!;
  const room = { width: 168, depth: 144, ceilingHeight: 96 } as RoomData;
  const walls = ["left", "top", "right"];

  function piece(code: string, placement: string, wallId: string, along: number, width: number, depth = 24): PlacedCabinet {
    const spot = wallPlacementAt(along, width, depth, wallId as never, room);
    return {
      uid: code + "-" + wallId + "-" + along, cabinetId: 1, masterCode: code, description: code, placement,
      ...spot, width, depth, height: placement === "appliance" ? 70 : 34.5, wallId,
    } as unknown as PlacedCabinet;
  }
  const fridge = () => piece("FRIDGE-36", "appliance", "right", 96, 36, 30);
  const range = () => piece("RANGE-30", "appliance", "top", 69, 30, 25);
  const sink = () => piece("SB36", "base", "left", 54, 36);
  const fit = (placed: PlacedCabinet[]) => planAutoDesignTallFit({
    product, room, placed, openings: [], wallIds: walls, runWallIds: walls, sinkLandingIn: 12,
  });

  it("puts the tall box beside the fridge when the fridge wall has room", () => {
    const result = fit([fridge(), range(), sink()]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.wallId).toBe("right");
    expect(result.alongIn + product.widthIn).toBeCloseTo(96, 1);
  });

  it("fridge wall has no room beside the fridge: tall box goes to the opposite open end, not mid-run", () => {
    const result = fit([
      fridge(), piece("B24", "base", "right", 72, 24), piece("B12", "base", "right", 132, 12), range(), sink(),
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.wallId).toBe("left");
    // The open (front) end of the left wall, across the kitchen from the fridge.
    expect(result.alongIn + product.widthIn).toBeCloseTo(144, 1);
  });

  it("opposite open end blocked too: tall box goes to the far corner end of the opposite wall", () => {
    const result = fit([
      fridge(), piece("B24", "base", "right", 72, 24), piece("B12", "base", "right", 132, 12), range(), sink(),
      piece("B30", "base", "left", 114, 30),
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Tom, Dec 21 2026 (Tier 1): along 0 on the left wall is the inside corner where the top-wall run
    // meets it, so the tall box no longer stands there; it takes another seat clear of that corner.
    const inCorner = result.wallId === "left" && result.alongIn < 24.75 - 0.01;
    expect(inCorner).toBe(false);
  });

  it("no refrigerator: keeps the existing run-end behavior", () => {
    const result = fit([range(), sink()]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.wallId).toBe("left");
    expect(result.seat).toBe("end");
    expect(result.alongIn + product.widthIn).toBeCloseTo(144, 1);
  });
});
