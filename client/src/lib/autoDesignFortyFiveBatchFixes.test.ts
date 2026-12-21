import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout } from "./autoDesignLayout";
import { syncDishwasherPanels } from "./dishwasherPanelRule";
import { repairMissingAngledWallFillers } from "./angledWallFiller";
import { fillerRuleViolation, removeIllegalFillers } from "./fillerPlacementRule";
import { fillersTouchingRangeAssembly } from "./autoDesignRangeRunGuard";
import { CORNER_GAP_FILLER_REASON_PREFIX } from "./autoDesignExposedFillerEnds";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import {
  cabinetWall,
  measuredWallCountertopMiterSurfaces,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";

const pack = aero as unknown as {
  base: DesignCabinet[];
  wall: DesignCabinet[];
  tall?: DesignCabinet[];
  accessory: DesignCabinet[];
  surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] };
};

const BASES = pack.base;
const WALLS = pack.wall;
const CAPS = pack.surround?.deepAbove ?? [];
const END_PANELS = pack.surround?.endPanels ?? [];
const ACCESSORIES = pack.accessory;
const PANELS = [...END_PANELS, ...ACCESSORIES.filter((r) => /panel|repv|bep|wsv|fpv/i.test(r.masterCode + " " + (r.description ?? "")))]
  .map((r) => ({ ...r, price: Number((r as { price?: number }).price ?? 150) || 150 }));
const FILLERS = ACCESSORIES.filter((r) => /filler/i.test(r.masterCode + " " + (r.description ?? "")));
const TALLS = [...(pack.tall ?? []), ...BASES.filter((r) => r.placement === "tall")];

function app(code: string, width: number, depth: number, height: number): DesignCabinet {
  return {
    id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance",
    width: String(width), depth: String(depth), height: String(height), placement: "appliance",
  } as DesignCabinet;
}

const APPLIANCES = [
  app("RANGE-30", 30, 26, 36),
  app("FRIDGE-36", 36, 30, 70),
  app("DW-24", 24, 24, 34.5),
  app("MW-30", 30, 16, 17),
  app("HOOD-30", 30, 18, 12),
];

function chainRoom(defs: { id: string; len: number; angleDeg: number }[]): RoomData {
  const vertices: { id: string; x: number; y: number }[] = [];
  const customWalls: NonNullable<RoomData["customWalls"]> = [];
  let x = 0, y = 0, vid = 0, wnum = 0;
  let prev = { id: "v" + (++vid), x, y };
  vertices.push(prev);
  for (const def of defs) {
    const rad = (def.angleDeg * Math.PI) / 180;
    x = Math.round((x + Math.cos(rad) * def.len) * 1000) / 1000;
    y = Math.round((y + Math.sin(rad) * def.len) * 1000) / 1000;
    const next = { id: "v" + (++vid), x, y };
    vertices.push(next);
    customWalls.push({
      id: def.id, label: "Wall " + (++wnum), startVertexId: prev.id, endVertexId: next.id,
      ...(Math.abs(def.angleDeg % 90) === 45 ? { lockedAngle: 45 } : {}),
    });
    prev = next;
  }
  const minX = Math.min(...vertices.map((v) => v.x));
  const minY = Math.min(...vertices.map((v) => v.y));
  for (const v of vertices) { v.x = Math.round((v.x - minX) * 1000) / 1000; v.y = Math.round((v.y - minY) * 1000) / 1000; }
  return {
    width: Math.ceil(Math.max(...vertices.map((v) => v.x)) + 48),
    depth: Math.ceil(Math.max(...vertices.map((v) => v.y)) + 48),
    ceilingHeight: 96, openWallPath: true, vertices, customWalls,
  } as RoomData;
}

function runTwoCleanupPasses(placed: PlacedCabinet[], room: RoomData, makeUid: () => string) {
  let cur = [...placed];
  const removedMiter: PlacedCabinet[] = [];
  for (let pass = 0; pass < 2; pass++) {
    cur = syncDishwasherPanels({ placed: cur, room, catalog: [...BASES, ...PANELS] as never }).placed;
    cur = repairMissingAngledWallFillers(cur, room, FILLERS, makeUid, 390019).placed;
    const rem = removeIllegalFillers({ placed: cur, room, openings: [] });
    for (const r of rem.removed) {
      if (r.filler.fillerTransitionKind === "front-miter-pair") removedMiter.push(r.filler);
    }
    cur = rem.placed;
    cur = syncDishwasherPanels({ placed: cur, room, catalog: [...BASES, ...PANELS] as never }).placed;
  }
  return { placed: cur, removedMiter };
}

describe("45-degree corner batch fixes", () => {
  it("1 & 4: double-45 bay closes all 4 base corners, 4 countertop miters, and leaves zero 3-inch upper gaps", () => {
    const room = chainRoom([
      { id: "left", len: 108, angleDeg: -90 },
      { id: "angL", len: 48, angleDeg: -45 },
      { id: "back", len: 96, angleDeg: 0 },
      { id: "angR", len: 48, angleDeg: 45 },
      { id: "right", len: 108, angleDeg: 90 },
    ]);
    let u = 0;
    const makeUid = () => "f45-" + (++u);
    const res = runAutoDesignLayout({
      room, openings: [], baseCatalog: BASES, wallCatalog: WALLS, tallCatalog: TALLS,
      fillers: FILLERS, panelCatalog: PANELS, appliancePalette: APPLIANCES,
      refrigeratorCaps: CAPS, refrigeratorEndPanels: END_PANELS, styleId: 390019, makeUid,
      input: {
        layoutType: "full-room", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 3", centerOffsetIn: 40 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        dishwasher: { wallLabel: "Wall 3", centerOffsetIn: 70 }, dishwasherSide: "right", skipDishwasher: false,
        stove: { wallLabel: "Wall 1", centerOffsetIn: 54 },
        refrigerator: { wallLabel: "Wall 5", centerOffsetIn: 80 },
        overRangeAnswer: "microwave-bridge", tallCabinets: null,
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: { ...emptyAutoDesignIntake(), construction: "new" },
      } as unknown as AutoDesignInputs,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const { placed, removedMiter } = runTwoCleanupPasses(res.placed, room, makeUid);
    expect(removedMiter).toHaveLength(0);
    expect(measuredWallCountertopMiterSurfaces(placed, room)).toHaveLength(4);
    // BEP(DWR)3 persists alongside its 45° miter pair across repeated cleanup passes
    expect(placed.some((p) => /BEP\(DWR\)3/i.test(p.masterCode) && p.wallId === "back")).toBe(true);
    // No 3" upper gap beside any 45° upper front-miter-pair filler
    for (const f of placed.filter((p) => p.placement === "wall" && p.fillerTransitionKind === "front-miter-pair" && p.wallId)) {
      const fs = wallRunOffset(f, f.wallId!, room);
      const fe = fs + wallRunSpan(f, f.wallId!, room);
      const touchesUpper = placed.some((other) => other.uid !== f.uid && other.placement === "wall" && !other.fillerPieceGroupId && other.wallId === f.wallId && (() => {
        const os = wallRunOffset(other, f.wallId!, room);
        const oe = os + wallRunSpan(other, f.wallId!, room);
        return Math.abs(fe - os) <= 0.25 || Math.abs(fs - oe) <= 0.25;
      })());
      expect(touchesUpper).toBe(true);
    }
  });

  it("2: dishwasher return panel BEP(DWR)3 and 45-degree front-miter-pair coexist across repeated cleanup passes", () => {
    const room = chainRoom([
      { id: "left", len: 120, angleDeg: -90 },
      { id: "ang", len: 60, angleDeg: -45 },
      { id: "top", len: 120, angleDeg: 0 },
    ]);
    let u = 0;
    const makeUid = () => "dw45-" + (++u);
    const res = runAutoDesignLayout({
      room, openings: [], baseCatalog: BASES, wallCatalog: WALLS, tallCatalog: TALLS,
      fillers: FILLERS, panelCatalog: PANELS, appliancePalette: APPLIANCES,
      refrigeratorCaps: CAPS, refrigeratorEndPanels: END_PANELS, styleId: 390019, makeUid,
      input: {
        layoutType: "full-room", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 1", centerOffsetIn: 60 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        dishwasher: { wallLabel: "Wall 1", centerOffsetIn: 91 }, dishwasherSide: "right", skipDishwasher: false,
        stove: { wallLabel: "Wall 3", centerOffsetIn: 50 },
        refrigerator: { wallLabel: "Wall 3", centerOffsetIn: 102 },
        overRangeAnswer: "microwave-bridge", tallCabinets: null,
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: { ...emptyAutoDesignIntake(), construction: "new" },
      } as unknown as AutoDesignInputs,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const { placed, removedMiter } = runTwoCleanupPasses(res.placed, room, makeUid);
    expect(removedMiter).toHaveLength(0);
    expect(placed.some((p) => /BEP\(DWR\)3/i.test(p.masterCode) && p.wallId === "left")).toBe(true);
    expect(placed.some((p) => p.placement === "base" && p.fillerTransitionKind === "front-miter-pair" && p.wallId === "left")).toBe(true);
    expect(measuredWallCountertopMiterSurfaces(placed, room)).toHaveLength(2);
  });

  it("3a: tight 30-inch 45-degree wall seats SPB6 with angled fillers and both countertop miters", () => {
    const room = chainRoom([
      { id: "left", len: 108, angleDeg: -90 },
      { id: "ang", len: 30, angleDeg: -45 },
      { id: "top", len: 108, angleDeg: 0 },
    ]);
    let u = 0;
    const makeUid = () => "spb-" + (++u);
    const res = runAutoDesignLayout({
      room, openings: [], baseCatalog: BASES, wallCatalog: WALLS, tallCatalog: TALLS,
      fillers: FILLERS, panelCatalog: PANELS, appliancePalette: APPLIANCES,
      refrigeratorCaps: CAPS, refrigeratorEndPanels: END_PANELS, styleId: 390019, makeUid,
      input: {
        layoutType: "full-room", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 1", centerOffsetIn: 53.5 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        dishwasher: { wallLabel: "Wall 1", centerOffsetIn: 83.5 }, dishwasherSide: "right", skipDishwasher: false,
        stove: { wallLabel: "Wall 3", centerOffsetIn: 39 },
        refrigerator: { wallLabel: "Wall 3", centerOffsetIn: 90 },
        overRangeAnswer: "microwave-bridge", tallCabinets: null,
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: { ...emptyAutoDesignIntake(), construction: "new" },
      } as unknown as AutoDesignInputs,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const { placed } = runTwoCleanupPasses(res.placed, room, makeUid);
    expect(placed.some((p) => p.masterCode === "SPB6" && cabinetWall(p, room) === "ang")).toBe(true);
    expect(placed.filter((p) => p.placement === "base" && p.fillerTransitionKind === "front-miter-pair")).toHaveLength(4);
    expect(measuredWallCountertopMiterSurfaces(placed, room)).toHaveLength(2);
  });

  it("3b: 45-degree wall holding a range gets upper + base angled fillers, both countertop miters, and is not flagged by range filler guard", () => {
    const room = chainRoom([
      { id: "left", len: 108, angleDeg: -90 },
      { id: "ang", len: 60, angleDeg: -45 },
      { id: "top", len: 108, angleDeg: 0 },
    ]);
    let u = 0;
    const makeUid = () => "rng45-" + (++u);
    const res = runAutoDesignLayout({
      room, openings: [], baseCatalog: BASES, wallCatalog: WALLS, tallCatalog: TALLS,
      fillers: FILLERS, panelCatalog: PANELS, appliancePalette: APPLIANCES,
      refrigeratorCaps: CAPS, refrigeratorEndPanels: END_PANELS, styleId: 390019, makeUid,
      input: {
        layoutType: "full-room", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 1", centerOffsetIn: 54 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        dishwasher: { wallLabel: "Wall 1", centerOffsetIn: 84.88 }, dishwasherSide: "right", skipDishwasher: false,
        stove: { wallLabel: "Wall 2", centerOffsetIn: 30 },
        refrigerator: { wallLabel: "Wall 3", centerOffsetIn: 90 },
        overRangeAnswer: "hood", tallCabinets: null,
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: { ...emptyAutoDesignIntake(), construction: "new" },
      } as unknown as AutoDesignInputs,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const { placed } = runTwoCleanupPasses(res.placed, room, makeUid);
    expect(placed.filter((p) => p.placement === "wall" && p.fillerTransitionKind === "front-miter-pair")).toHaveLength(4);
    expect(measuredWallCountertopMiterSurfaces(placed, room)).toHaveLength(2);
    expect(fillersTouchingRangeAssembly(placed, room)).toHaveLength(0);
  });

  it("5: open custom-wall end filler is flagged on-open-side-face while AD-69 perpendicular corner gap filler is preserved", () => {
    const room = chainRoom([{ id: "standalone", len: 80, angleDeg: 0 }]);
    const cabSpot = wallPlacementAt(3, 18, 24, "standalone" as WallSide, room);
    const fillerSpot = wallPlacementAt(0, 3, 0.75, "standalone" as WallSide, room);
    const cab: PlacedCabinet = {
      uid: "c1", cabinetId: 1, masterCode: "B18", description: "B18", category: "Base", subCategory: "Base",
      placement: "base", ...cabSpot, width: 18, depth: 24, height: 34.5, mountBottom: 0, styleId: 390019,
      numberOfDoors: 1, numberOfDrawers: 1,
    } as PlacedCabinet;
    const exposedFiller: PlacedCabinet = {
      uid: "f1", cabinetId: 2, masterCode: "F342", description: "3\" Filler", category: "Accessory", subCategory: "Filler",
      placement: "base", ...fillerSpot, width: 3, depth: 0.75, height: 34.5, mountBottom: 0, styleId: 390019,
      numberOfDoors: 0, numberOfDrawers: 0,
    } as PlacedCabinet;
    const violation = fillerRuleViolation({ filler: exposedFiller, placed: [cab, exposedFiller], room, openings: [] });
    expect(violation?.code).toBe("on-open-side-face");

    const ad69Filler: PlacedCabinet = {
      ...exposedFiller, uid: "f2", autoPlacedReason: CORNER_GAP_FILLER_REASON_PREFIX + ")",
    };
    expect(fillerRuleViolation({ filler: ad69Filler, placed: [cab, ad69Filler], room, openings: [] })).toBeNull();
  });
});