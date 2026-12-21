/**
 * Tom (Dec 20 2026): an island cooktop must never receive an over-range
 * microwave, hood, or bridge. The island COOKTOP was read as a wall range, so
 * the over-range pass hung MW-30 / HOOD-30 on a guessed wall, floating in mid-air.
 */
import { describe, expect, it } from "vitest";
import catalogFixture from "./__fixtures__/autoDesignRealCatalog.json";
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import ovenRows from "./__fixtures__/ovenCabinetRows.json";
import {
  APPLIANCES,
  DEFAULT_ROOM,
  applianceAsDesignCabinet,
  appliancesForRoom,
  wallPlacementAt,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { planAutoDesignIsland, seatAutoDesignIslandRun } from "./autoDesignIsland";
import {
  fillOverRangeAnswer,
  placeMandatoryOverRangeBridges,
  rangesInPlan,
} from "./overRangeFill";
import { planOverRangeCompanions } from "./overRangeCompanion";

type Fixture = Record<string, { base: unknown[]; wall: unknown[]; accessory: unknown[] }>;
const REAL = catalogFixture as unknown as Fixture;
const appliancePalette = APPLIANCES.map(applianceAsDesignCabinet);
const BRIDGE_CODE = /^W(\d{2})(12|15|18|21|24)$/;
const ANSWERS: unknown[] = ["microwave-bridge", "hood", undefined, "open"];

function norm(code: string | null | undefined) {
  return (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function isBridge(item: PlacedCabinet) {
  return item.placement === "wall" && BRIDGE_CODE.test(norm(item.masterCode));
}

function isOverRangePiece(item: PlacedCabinet): boolean {
  if (/^(MW|HOOD)\d/.test(norm(item.masterCode))) return true;
  return isBridge(item);
}

function range(start: number, width = 30, code = "RANGE-30", description = "30 inch range"): PlacedCabinet {
  const spot = wallPlacementAt(start, width, 26, "bottom", DEFAULT_ROOM);
  return {
    uid: "range-1",
    cabinetId: 0,
    masterCode: code,
    description,
    category: "Appliance",
    subCategory: "Appliance",
    placement: "appliance",
    ...spot,
    width,
    depth: 26,
    height: 36,
    numberOfDoors: 0,
    numberOfDrawers: 0,
  } as PlacedCabinet;
}

/** Run the same two passes the Designer runs: mandatory bridges, then the answer fill. */
function dress(placed: PlacedCabinet[], room: RoomData, answer: unknown, wallCatalog: DesignCabinet[], styleId: number) {
  let n = 0;
  const makeUid = () => "t-" + (++n);
  const mandatory = placeMandatoryOverRangeBridges({ placed, room, wallCatalog, wallCabinetHeightIn: 30, styleId, makeUid, answer });
  const fill = fillOverRangeAnswer({
    placed: mandatory.placed, room, answer, appliancePalette, wallCatalog, wallCabinetHeightIn: 30, styleId, makeUid,
  });
  const before = new Set(placed.map((item) => item.uid));
  return {
    placed: fill.placed,
    added: fill.placed.filter((item) => !before.has(item.uid)),
    findings: [...mandatory.findings, ...fill.findings],
  };
}

describe("wall ranges keep their mandatory bridge and microwave / hood", () => {
  const wallCatalog = REAL["330011"]!.wall as DesignCabinet[];

  for (const answer of ANSWERS) {
    it("30 in wall range, answer " + String(answer) + ": bridge placed exactly as before", () => {
      const result = dress([range(60)], DEFAULT_ROOM, answer, wallCatalog, 330011);
      const bridges = result.added.filter(isBridge);
      const codes = result.added.map((item) => item.masterCode);
      if (answer === "hood") {
        expect(bridges).toHaveLength(0);
        expect(codes).toContain("HOOD-30");
      } else {
        expect(bridges).toHaveLength(1);
        expect(Math.round(Number(bridges[0]!.width))).toBe(30);
      }
      if (answer === "microwave-bridge" || answer === undefined) expect(codes).toContain("MW-30");
      if (answer === "open") expect(codes.filter((code) => /^(MW|HOOD)-/.test(code ?? ""))).toEqual([]);
    });
  }

  it("a cooktop on a wall base (wall-mounted, no island face) is still a range", () => {
    const cooktop = { ...range(60, 30, "COOKTOP", "Cooktop"), wallId: "bottom" } as PlacedCabinet;
    expect(rangesInPlan([cooktop])).toHaveLength(1);
    const result = dress([cooktop], DEFAULT_ROOM, "microwave-bridge", wallCatalog, 330011);
    expect(result.added.some(isBridge)).toBe(true);
    expect(result.added.map((item) => item.masterCode)).toContain("MW-30");
  });
});

describe("island cooktop never gets a floating microwave, hood, or bridge (Tom, Dec 20 2026)", () => {
  const LIVE = live as unknown as {
    base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall: DesignCabinet[];
    surround: { deepAbove: DesignCabinet[]; endPanels: DesignCabinet[] };
  };
  const TALL = [...LIVE.tall, ...(ovenRows as unknown as DesignCabinet[]).map((row, i) => ({ ...row, id: (row as { id?: number }).id ?? 900000 + i }))];
  const OVEN = TALL.find((row) => row.masterCode === "O339624")!;

  /** 144 x 144 three-wall kitchen, 45 cuts of 36 in back-left and 24 in back-right, fridge + O339624 oven cabinet. */
  function angledRoom(): RoomData {
    const L = 144;
    return {
      width: L, depth: L, ceilingHeight: 96, openWallPath: true,
      vertices: [
        { id: "v1", x: 0, y: L }, { id: "v2", x: 0, y: 36 }, { id: "v3", x: 36, y: 0 },
        { id: "v4", x: L - 24, y: 0 }, { id: "v5", x: L, y: 24 }, { id: "v6", x: L, y: L },
      ],
      customWalls: [
        { id: "left", label: "Wall 1", startVertexId: "v1", endVertexId: "v2" },
        { id: "angL", label: "Wall 2", startVertexId: "v2", endVertexId: "v3", lockedAngle: 45 },
        { id: "back", label: "Wall 3", startVertexId: "v3", endVertexId: "v4" },
        { id: "angR", label: "Wall 4", startVertexId: "v4", endVertexId: "v5", lockedAngle: 45 },
        { id: "right", label: "Wall 5", startVertexId: "v5", endVertexId: "v6" },
      ],
    } as unknown as RoomData;
  }

  function kitchenWithIslandCooktop(): { room: RoomData; placed: PlacedCabinet[]; cooktop: PlacedCabinet } {
    const room = angledRoom();
    let uid = 0;
    const palette = appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet);
    const res = runAutoDesignLayout({
      input: {
        layoutType: "custom", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 1", centerOffsetIn: 78 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
        stove: null, skipStove: true,
        refrigerator: { wallLabel: "Wall 5", centerOffsetIn: 96 }, refrigeratorWidthIn: 36,
        dishwasherSide: "right", skipDishwasher: true,
        tallCabinets: [{ cabinetId: OVEN.id, masterCode: OVEN.masterCode }], overRangeAnswer: "microwave-bridge",
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "island" },
      },
      room, openings: [],
      baseCatalog: LIVE.base, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
      appliancePalette: palette,
      refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
      refrigeratorEndPanels: LIVE.surround.endPanels, tallCatalog: TALL, panelCatalog: LIVE.accessory,
      styleId: 390019, makeUid: () => "ad58-" + (++uid),
    } as never) as { ok: boolean; placed: PlacedCabinet[]; message?: string };
    expect(res.ok, res.message).toBe(true);
    const byId = new Map((room.vertices ?? []).map((v) => [v.id, v]));
    const segs = (room.customWalls ?? []).map((w) => {
      const a = byId.get(w.startVertexId)!; const b = byId.get(w.endVertexId)!;
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    });
    const widths = LIVE.base.flatMap((row) => { const w = Number(row.width); return row.placement === "base" && w > 0 ? [w] : []; });
    const plan = planAutoDesignIsland({ roomWidthIn: room.width, roomDepthIn: room.depth, perimeterDepthIn: 24, selectedRunWidthsIn: widths, wallSegmentsIn: segs, cooktop: true } as never);
    expect(plan.ok).toBe(true);
    const seat = seatAutoDesignIslandRun({ plan, pool: LIVE.base, makeUid: () => "isl-" + (++uid) } as never);
    const cooktop = seat.cabinets.find((item) => item.masterCode === "COOKTOP")!;
    expect(cooktop, "island cooktop").toBeTruthy();
    expect(cooktop.islandFace).toBeTruthy();
    return { room, placed: [...res.placed, ...seat.cabinets], cooktop };
  }

  for (const answer of ANSWERS) {
    it("oven cabinet + island cooktop, answer " + String(answer) + ": no MW-30, HOOD-30, or bridge is added", () => {
      const { room, placed, cooktop } = kitchenWithIslandCooktop();
      expect(rangesInPlan(placed).some((item) => item.uid === cooktop.uid)).toBe(false);
      const result = dress(placed, room, answer, LIVE.wall, 390019);
      expect(result.added.filter(isOverRangePiece).map((item) => item.masterCode)).toEqual([]);
      expect(result.added).toEqual([]);
      // No "COOKTOP is not on a room wall" bridge complaint either.
      expect(result.findings.filter((finding) => finding.cabinetCode === "COOKTOP" || /COOKTOP/.test(finding.detail))).toEqual([]);
    });
  }

  it("saved plan whose island cooktop lost its islandFace stamp: still no microwave", () => {
    const { room, placed, cooktop } = kitchenWithIslandCooktop();
    const stripped = placed.map((item) => (item.uid === cooktop.uid ? { ...item, islandFace: undefined } : item));
    const result = dress(stripped, room, "microwave-bridge", LIVE.wall, 390019);
    expect(result.added.filter(isOverRangePiece)).toEqual([]);
  });

  it("planOverRangeCompanions skips the island cooktop and plans over the wall range instead", () => {
    const { room, placed } = kitchenWithIslandCooktop();
    const islandOnly = planOverRangeCompanions({
      answer: "microwave-bridge", placed, room, appliancePalette, wallCatalog: LIVE.wall, wallCabinetHeightIn: 30,
    });
    expect(islandOnly.ok).toBe(false);
    if (!islandOnly.ok) expect(islandOnly.findings.map((finding) => finding.code)).toEqual(["no-range-for-microwave"]);

    const wallRange = { ...range(60), uid: "wall-range" } as PlacedCabinet;
    const both = planOverRangeCompanions({
      answer: "microwave-bridge", placed: [...placed, wallRange], room: DEFAULT_ROOM,
      appliancePalette, wallCatalog: REAL["330011"]!.wall as DesignCabinet[], wallCabinetHeightIn: 30,
    });
    expect(both.ok).toBe(true);
    if (both.ok) expect(both.plan.rangeUid).toBe("wall-range");
  });
});
