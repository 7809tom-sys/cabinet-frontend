import { describe, expect, it } from "vitest";
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import ovenRows from "./__fixtures__/ovenCabinetRows.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  countertopSurfaces,
  countertopSurfacePlanPolygon,
  measuredWallCountertopMiterSurfaces,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";

/**
 * Tom, Dec 20 2026: "counter top near dishwasher is missing". At the 45° corners where the
 * back-left angled wall and the back-right angled wall meet the back wall, the counter-bearing
 * cabinet ends about 14.3" from the corner because the real 45° angled filler beside it is about
 * 4.3" wide, past the 3" fitted-filler allowance. The countertop must still join and fill both
 * corners, but only when that angled filler continues the run toward the corner.
 */
const LIVE = live as unknown as { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall: DesignCabinet[]; surround: { deepAbove: DesignCabinet[]; endPanels: DesignCabinet[] } };
const TALL = [...LIVE.tall, ...(ovenRows as unknown as DesignCabinet[]).map((row, i) => ({ ...row, id: (row as { id?: number }).id ?? 900000 + i }))];
const OVEN = TALL.find((row) => row.masterCode === "O339624")!;

/** 144 x 144 three-wall kitchen, 36" back-left 45° cut, 24" back-right 45° cut. */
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

function build(room: RoomData): PlacedCabinet[] {
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "custom", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: 54 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: null, skipStove: true,
      refrigerator: { wallLabel: "Wall 5", centerOffsetIn: 96 }, refrigeratorWidthIn: 36,
      dishwasherSide: "right", skipDishwasher: false,
      tallCabinets: [{ cabinetId: OVEN.id, masterCode: OVEN.masterCode }], overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: ["dishwasher"], islandOrPeninsula: "island" },
    },
    room, openings: [],
    baseCatalog: LIVE.base, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
    refrigeratorEndPanels: LIVE.surround.endPanels, tallCatalog: TALL, panelCatalog: LIVE.accessory,
    styleId: 390019, makeUid: () => "ad59-" + (++uid),
  } as never) as { ok: boolean; placed: PlacedCabinet[]; message?: string };
  expect(result.ok, result.message).toBe(true);
  return result.placed;
}

function joinedVertices(placed: PlacedCabinet[], room: RoomData): string[] {
  return measuredWallCountertopMiterSurfaces(placed, room).map((m) => m.customWallMiterVertexId ?? "").sort();
}

function cornerInfillVertices(placed: PlacedCabinet[], room: RoomData): string[] {
  return countertopSurfaces(placed, room)
    .filter((s) => (s as { customWallCornerInfill?: boolean }).customWallCornerInfill)
    .map((s) => s.customWallMiterVertexId ?? "")
    .sort();
}

/** True when some countertop piece covers the plan point. */
function covered(placed: PlacedCabinet[], room: RoomData, point: { x: number; y: number }): boolean {
  return countertopSurfaces(placed, room).some((surface) => {
    const poly = countertopSurfacePlanPolygon(surface);
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
      const a = poly[i]!, b = poly[j]!;
      if ((a.y > point.y) !== (b.y > point.y) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  });
}

describe("45° corner countertop join continues through the angled filler (Tom, Dec 20 2026)", () => {
  it("reported room: the back-left angled wall's B24 and the back run end just past the 14 in reach, behind angled fillers", () => {
    const room = angledRoom();
    const placed = build(room);
    expect(placed.some((p) => p.masterCode === "DW-24")).toBe(true);
    const angL = placed.filter((p) => p.wallId === "angL" && p.placement === "base");
    const b24 = angL.find((p) => p.masterCode === "B24")!;
    expect(b24).toBeTruthy();
    const angLLength = 36 * Math.SQRT2;
    const b24End = wallRunOffset(b24, "angL", room) + wallRunSpan(b24, "angL", room);
    expect(angLLength - b24End).toBeGreaterThan(14);
    const angledFiller = angL.find((p) => p.fillerTransitionKind === "front-miter-pair" && Math.abs(wallRunOffset(p, "angL", room) - b24End) <= 0.06);
    expect(angledFiller, "angled filler continuing past B24 toward the back wall").toBeTruthy();
  });

  it("back-left/back corner behind the dishwasher and back/back-right corner both join and fill", () => {
    const room = angledRoom();
    const placed = build(room);
    const joined = joinedVertices(placed, room);
    expect(joined).toContain("v3");
    expect(joined).toContain("v4");
    const infill = cornerInfillVertices(placed, room);
    expect(infill).toContain("v3");
    expect(infill).toContain("v4");
    // The already-working outer corners stay joined.
    expect(joined).toContain("v2");
    expect(joined).toContain("v5");
  });

  it("no bare strip: the counter covers the corner pockets at both back 45° corners", () => {
    const room = angledRoom();
    const placed = build(room);
    // Points just inside the room off each back corner, between the two runs' slab ends.
    expect(covered(placed, room, { x: 37, y: 3 })).toBe(true);
    expect(covered(placed, room, { x: 40, y: 6 })).toBe(true);
    expect(covered(placed, room, { x: 119, y: 3 })).toBe(true);
    expect(covered(placed, room, { x: 116, y: 6 })).toBe(true);
  });

  it("negative: with the angled fillers removed, the open gap past the 14 in reach does not join", () => {
    const room = angledRoom();
    const placed = build(room).filter((p) => !(p.fillerTransitionKind === "front-miter-pair" && (p.wallId === "angL" || p.wallId === "back")));
    const joined = joinedVertices(placed, room);
    expect(joined).not.toContain("v3");
    expect(joined).not.toContain("v4");
    expect(cornerInfillVertices(placed, room)).not.toContain("v3");
    expect(cornerInfillVertices(placed, room)).not.toContain("v4");
  });

  it("negative: an angled filler that does not touch the run end does not make the corner join", () => {
    const room = angledRoom();
    const placed = build(room).map((p) => {
      if (p.fillerTransitionKind !== "front-miter-pair" || (p.wallId !== "angL" && p.wallId !== "back")) return p;
      const offset = wallRunOffset(p, p.wallId!, room);
      // Slide each angled filler on these walls 2 in away from the cabinet it continues.
      const towardCorner = p.wallId === "angL" ? 2 : (offset < 40 ? -2 : 2);
      return { ...p, wallOffset: offset + towardCorner };
    });
    const joined = joinedVertices(placed, room);
    expect(joined).not.toContain("v3");
    expect(joined).not.toContain("v4");
  });
});
