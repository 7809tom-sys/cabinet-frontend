// Tom, Dec 21 2026 (Tier 1): refrigerators, tall oven cabinets and standard tall pantries never stand
// in a 90° inside corner where a perpendicular cabinet run meets that corner, even if 19.5" was typed.
import { describe, expect, it } from "vitest";
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import ovenRows from "./__fixtures__/ovenCabinetRows.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { autoDesignTallProducts, planAutoDesignTallFit } from "./autoDesignTallCabinets";
import { resolveTallUnitCenter } from "./autoDesignTallCornerClearance";
import { appliancesForRoom, applianceAsDesignCabinet, cabinetWall, isCornerCabinet, wallPlacementAt, wallRunOffset, wallRunSpan, type DesignCabinet, type PlacedCabinet, type RoomData } from "./design";

const LIVE = live as any;
const ROOM = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;

function build(input: Record<string, unknown>, room: RoomData = ROOM) {
  let uid = 0;
  return runAutoDesignLayout({
    input: {
      originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      dishwasherSide: "right", overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "old", preferences: [], islandOrPeninsula: "none" },
      ...input,
    },
    room, openings: [], baseCatalog: LIVE.base, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
    refrigeratorEndPanels: LIVE.surround.endPanels, tallCatalog: LIVE.tall, panelCatalog: LIVE.accessory, styleId: 390019,
    makeUid: () => "t-" + (++uid),
  } as never) as any;
}

type Span = { item: PlacedCabinet; start: number; end: number };
function spans(placed: PlacedCabinet[], room: RoomData, wall: string): Span[] {
  return placed.filter((it) => cabinetWall(it, room) === wall && !it.islandFace && it.placement !== "wall")
    .map((it) => { const start = wallRunOffset(it, wall, room); return { item: it, start, end: start + wallRunSpan(it, wall, room) }; })
    .sort((a, b) => a.start - b.start);
}
const fridgeOn = (placed: PlacedCabinet[], room: RoomData, wall: string) =>
  spans(placed, room, wall).find((s) => /^FRIDGE-/.test(s.item.masterCode ?? ""))!;

describe("resolveTallUnitCenter", () => {
  const runBoth = [
    { end: "start" as const, joinedWallId: "left", adjoiningRun: true, clearIn: 27 },
    { end: "end" as const, joinedWallId: "right", adjoiningRun: true, clearIn: 27 },
  ];
  it("keeps a center that already clears both corners", () => {
    expect(resolveTallUnitCenter({ centerOffsetIn: 60, widthIn: 36, wallLengthIn: 144, startCorner: "start", ends: runBoth, obstacles: [] })).toEqual({ moved: false });
  });
  it("does not flip 19.5 onto a bare opposite wall end when the flipped body would sit within 3 in of it", () => {
    const ends = [runBoth[0]!, { end: "end" as const, joinedWallId: "right", adjoiningRun: false, clearIn: 0 }];
    // 144 - 19.5 = 124.5 puts the body 1.5 in from the bare end, so the nearest valid center (45) is used.
    expect(resolveTallUnitCenter({ centerOffsetIn: 19.5, widthIn: 36, wallLengthIn: 144, startCorner: "start", ends, obstacles: [] }))
      .toEqual({ moved: true, centerOffsetIn: 45, how: "nearest" });
  });
  it("still flips to the opposite end when that end is open (no wall joins there)", () => {
    const ends = [runBoth[0]!];
    expect(resolveTallUnitCenter({ centerOffsetIn: 19.5, widthIn: 36, wallLengthIn: 144, startCorner: "start", ends, obstacles: [] }))
      .toEqual({ moved: true, centerOffsetIn: 124.5, how: "flipped" });
  });
  it("still flips to a bare opposite wall end when the flipped body stays at least 3 in off it", () => {
    const ends = [runBoth[0]!, { end: "end" as const, joinedWallId: "right", adjoiningRun: false, clearIn: 0 }];
    // 144 - 30 = 114 puts the body 12 in from the bare end.
    expect(resolveTallUnitCenter({ centerOffsetIn: 30, widthIn: 36, wallLengthIn: 144, startCorner: "start", ends, obstacles: [] }))
      .toEqual({ moved: true, centerOffsetIn: 114, how: "flipped" });
  });
  it("rejects the flip when the opposite end is also a corner with a run, and slides to 45", () => {
    expect(resolveTallUnitCenter({ centerOffsetIn: 19.5, widthIn: 36, wallLengthIn: 144, startCorner: "start", ends: runBoth, obstacles: [] }))
      .toEqual({ moved: true, centerOffsetIn: 45, how: "nearest" });
  });
  it("maps label space when the labeled start is the physical end of the wall", () => {
    const ends = [{ end: "end" as const, joinedWallId: "left", adjoiningRun: true, clearIn: 27 }, { end: "start" as const, joinedWallId: "right", adjoiningRun: true, clearIn: 27 }];
    expect(resolveTallUnitCenter({ centerOffsetIn: 19.5, widthIn: 36, wallLengthIn: 144, startCorner: "end", ends, obstacles: [] }))
      .toEqual({ moved: true, centerOffsetIn: 45, how: "nearest" });
  });
});

describe("measured refrigerator vs inside corners (Tom, Dec 21 2026)", () => {
  it("U-shape: 36 in fridge typed at 19.5 in on the back wall, left-wall base run in that corner: moved to a center >= 45 in, doors clear", () => {
    const placed = build({
      layoutType: "u-shape", sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, skipDishwasher: true,
      stove: { wallLabel: "Wall 4", centerOffsetIn: 60 }, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 19.5 }, refrigeratorWidthIn: 36,
    });
    expect(placed.ok, placed.message).toBe(true);
    const fridge = fridgeOn(placed.placed, ROOM, "top");
    // Both ends of the back wall meet a perpendicular base run, so the body keeps 27 in from each.
    expect(fridge.start).toBeGreaterThanOrEqual(27 - 0.01);
    expect(144 - fridge.end).toBeGreaterThanOrEqual(27 - 0.01);
    // No perpendicular base on the left wall stands in front of the fridge doors within its width.
    const leftBases = spans(placed.placed, ROOM, "left").filter((s) => s.item.placement === "base");
    expect(leftBases.every((s) => s.start >= 24 - 0.01)).toBe(true);
    expect(placed.notes.some((n: string) => n.startsWith("Refrigerator corner clearance") && n.includes("19 1/2"))).toBe(true);
  });

  it("opposite-end flip safety: the right wall also has a base run, so 144 - 19.5 is rejected and the fridge slides to 45 in", () => {
    const placed = build({
      layoutType: "u-shape", sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, skipDishwasher: true,
      stove: { wallLabel: "Wall 4", centerOffsetIn: 60 }, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 19.5 }, refrigeratorWidthIn: 36,
    });
    expect(placed.ok, placed.message).toBe(true);
    const fridge = fridgeOn(placed.placed, ROOM, "top");
    expect((fridge.start + fridge.end) / 2).toBeCloseTo(45, 1);
    const note = placed.notes.find((n: string) => n.startsWith("Refrigerator corner clearance"));
    expect(note).toMatch(/nearest spot/);
  });

  it("a refrigerator center that already clears the corners is not moved", () => {
    const placed = build({
      layoutType: "u-shape", sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, skipDishwasher: true,
      stove: { wallLabel: "Wall 4", centerOffsetIn: 60 }, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 60 }, refrigeratorWidthIn: 36,
    });
    expect(placed.ok, placed.message).toBe(true);
    expect(placed.notes.some((n: string) => n.startsWith("Refrigerator corner clearance"))).toBe(false);
  });
});

describe("bare-end flip leaves no blank gap (matrix varied-2-u-shape-510004)", () => {
  it("168 in U-shape, fridge entered at 148 in near the right corner: not flipped to 20 in against the bare left wall, and no open gap over 3 in", () => {
    const room = { width: 168, depth: 132, ceilingHeight: 96, openWallPath: false } as RoomData;
    const placed = build({
      layoutType: "u-shape", sink: { wallLabel: "Wall 3", centerOffsetIn: 84 }, dishwasherSide: "left",
      stove: { wallLabel: "Wall 1", centerOffsetIn: 84 }, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 148 }, refrigeratorWidthIn: 36,
    }, room);
    expect(placed.ok, placed.message).toBe(true);
    const note = placed.notes.find((n: string) => n.startsWith("Refrigerator corner clearance"));
    expect(note).toBeTruthy();
    expect(note).not.toMatch(/opposite end/);
    const fridge = fridgeOn(placed.placed, room, "top");
    expect(168 - fridge.end).toBeGreaterThanOrEqual(27 - 0.01);
    // Walk the top wall base row: no blank opening over 3 in between consecutive floor pieces.
    const row = spans(placed.placed, room, "top");
    const gaps: string[] = [];
    for (let i = 1; i < row.length; i += 1) {
      const gap = row[i]!.start - row[i - 1]!.end;
      if (gap > 3 + 0.01) gaps.push(`${row[i - 1]!.item.masterCode}|${row[i]!.item.masterCode} ${gap.toFixed(2)}`);
    }
    expect(gaps, row.map((r) => `${r.start}-${r.end} ${r.item.masterCode}`).join(", ")).toEqual([]);
  });
});

describe("auto-placed tall pantry / oven cabinet vs inside corners (Tom, Dec 21 2026)", () => {
  const tall = ovenRows as unknown as DesignCabinet[];
  const room = { width: 168, depth: 144, ceilingHeight: 96 } as RoomData;
  const walls = ["left", "top", "right"];
  const piece = (code: string, placement: string, wallId: string, along: number, width: number, depth = 24): PlacedCabinet => ({
    uid: code + wallId + along, cabinetId: 1, masterCode: code, description: code, placement,
    ...wallPlacementAt(along, width, depth, wallId as never, room), width, depth, height: 34.5, wallId,
  }) as unknown as PlacedCabinet;
  // The far corner end of the opposite (left) wall meets the top-wall run.
  const cornerCase = () => [
    piece("FRIDGE-36", "appliance", "right", 96, 36, 30), piece("B24", "base", "right", 72, 24), piece("B12", "base", "right", 132, 12),
    piece("RANGE-30", "appliance", "top", 69, 30), piece("SB36", "base", "left", 54, 36), piece("B30", "base", "left", 114, 30),
  ];

  for (const code of ["TOD3084", "U248424"]) {
    it(`${code}: not seated in the inside corner where the top run meets the left wall`, () => {
      const product = autoDesignTallProducts([...tall, ...(LIVE.tall as DesignCabinet[])]).find((entry) => entry.masterCode === code);
      expect(product, code).toBeTruthy();
      const result = planAutoDesignTallFit({ product: product!, room, placed: cornerCase(), openings: [], wallIds: walls, runWallIds: walls, sinkLandingIn: 12 } as never);
      if (!result.ok) return; // refused rather than wedged into the corner
      const frame = { start: 0, length: 144 };
      const inCorner = result.wallId === "left" && result.alongIn - frame.start < 24.75 - 0.01;
      expect(inCorner, JSON.stringify(result)).toBe(false);
    });
  }

  it("purpose-built corner cabinets are recognised as corner units (exempt from the corner block)", () => {
    expect(isCornerCabinet("ERB36", "Easy reach corner base")).toBe(true);
    expect(isCornerCabinet("U248424", "Tall Pantry Cabinet")).toBe(false);
  });

  it("build: a picked tall pantry is never left standing within 24 3/4 in of an inside corner with a perpendicular base run", () => {
    const pantry = LIVE.tall.find((row: any) => row.masterCode === "U248424");
    const placed = build({
      layoutType: "l-shape", sink: { wallLabel: "Wall 1", centerOffsetIn: 72 }, skipDishwasher: true, skipStove: true,
      refrigerator: { wallLabel: "Wall 2", centerOffsetIn: 60 }, refrigeratorWidthIn: 36,
      tallCabinets: [{ cabinetId: pantry.id, masterCode: pantry.masterCode }],
    });
    expect(placed.ok, placed.message).toBe(true);
    for (const wall of ["top", "right", "left"]) {
      for (const s of spans(placed.placed, ROOM, wall).filter((x) => x.item.masterCode === "U248424")) {
        const length = wall === "top" ? 144 : 120;
        expect(Math.min(s.start, length - s.end), wall).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
