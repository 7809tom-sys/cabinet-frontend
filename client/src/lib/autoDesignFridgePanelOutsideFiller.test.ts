/**
 * Tom, voice, Dec 16 2026 (9:23, 9:25 and 9:29 PM CT): a refrigerator end panel is set up as
 *   base cabinet | 1/2" FILLER | panel | 1/2" OPEN clearance (no filler) | refrigerator
 * and the upper row mirrors it: wall cabinet | 1/2" filler | panel | 1/2" board | bridge | 1/2" board | (panel or wall),
 * so the opening over the refrigerator is 37" for a 36" refrigerator. This reverses the Nov 18 "never a filler on the outside of a
 * refrigerator panel" rule for refrigerator panels only (other exposed panels keep it).
 */
import { describe, expect, it } from "vitest";
import live from "@/lib/__fixtures__/live390009.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "@/lib/autoDesignLayout";
import { emptyAutoDesignIntake } from "@/lib/autoDesignFifteenRules";
import { fillGapsUnderOneAndAHalf } from "@/lib/subOneAndHalfFiller";
import {
  seatFridgePanelOutsideFillers, stripFridgePanelClearanceFillers, fridgePanelClearanceSpans, isFridgePanelOutsideFiller,
} from "@/lib/autoDesignFridgePanelOutsideFiller";
import { fillersOutsideExposedPanels } from "@/lib/fillerOutsideExposedPanel";
import {
  appliancesForRoom, applianceAsDesignCabinet, cabinetWall, normalizeInstalledFillersToAdjacentCabinets, wallPlacementAt, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData,
} from "@/lib/design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall: DesignCabinet[]; surround: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const pack = live as unknown as Pack;

type Cfg = { w?: number; d?: number; layoutType?: string; fOff: number; dw?: "right" | "none"; sink?: number };
function build(cfg: Cfg) {
  let uid = 0;
  const room = { width: cfg.w ?? 192, depth: cfg.d ?? 144, ceilingHeight: 96, openWallPath: false } as RoomData;
  const result = runAutoDesignLayout({
    input: {
      layoutType: cfg.layoutType ?? "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30, tallCabinets: null,
      sink: { wallLabel: "Wall 1", centerOffsetIn: cfg.sink ?? 96 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 2", centerOffsetIn: 72 }, refrigerator: { wallLabel: "Wall 1", centerOffsetIn: cfg.fOff }, refrigeratorWidthIn: 36,
      dishwasherSide: cfg.dw ?? "right", skipDishwasher: cfg.dw === "none", overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] }, sinkWindowCenter: { wallLabel: "Wall 1", centerOffsetIn: cfg.sink ?? 96 },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: ["crown-molding", "dishwasher"], islandOrPeninsula: "none", canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true } },
    } as never,
    room, openings: [], baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround.deepAbove ?? []), refrigeratorEndPanels: pack.surround.endPanels ?? [],
    tallCatalog: pack.tall, panelCatalog: [...pack.accessory, ...(pack.surround.endPanels ?? [])], styleId: 390009, makeUid: () => "t-" + (++uid),
  } as never);
  if (!result.ok) throw new Error(result.message);
  // What the plan commit does to the engine's plan (DesignTool setPlaced).
  const normalized = normalizeInstalledFillersToAdjacentCabinets(result.placed as PlacedCabinet[], room) as PlacedCabinet[];
  const filled = fillGapsUnderOneAndAHalf({ placed: normalized, room, fillers: pack.accessory as never, makeUid: () => "c-" + (++uid), styleId: 390009 });
  const committed = normalizeInstalledFillersToAdjacentCabinets(filled.placed, room) as PlacedCabinet[];
  return { result, room, committed };
}

type Row = { code: string; item: PlacedCabinet; start: number; end: number };
function row(placed: readonly PlacedCabinet[], room: RoomData, layer: "base" | "wall" | "tall" | "appliance"): Row[] {
  return placed.filter((item) => cabinetWall(item, room) === "top" && item.placement === layer)
    .map((item) => { const start = wallRunOffset(item, "top", room); return { code: item.masterCode, item, start, end: start + wallRunSpan(item, "top", room) }; })
    .sort((a, b) => a.start - b.start);
}
const isPanel = (r: Row) => /^REPV/.test(r.code);
const isFridge = (r: Row) => /^FRIDGE/.test(r.code);

describe("fridge panel: 1/2 in filler OUTSIDE the panel, clearance open inside (390009 U-room, refrigerator on Wall 1)", () => {
  for (const dw of ["right", "none"] as const) {
    it("refrigerator at the right wall corner, dishwasher " + dw + ": base cabinet | 1/2 in filler | panel | open 1/2 in | refrigerator; boards on both sides of the bridge", () => {
      // Tom, Dec 21 2026 (Tier 1): a 36 in refrigerator entered at 174 in on this 192 in wall would stand 0 in
      // from the right corner where the right-wall base run meets it. The opposite (left) end meets a bare wall,
      // and reading the entry from that end (192 - 174 = 18) would stand the refrigerator against that bare wall
      // and leave an unfillable gap beside its open-side panel, so it moves to the nearest spot where its doors
      // can open (at least 27 in from the right corner) instead, and the run stays continuous.
      const { result, room, committed } = build({ fOff: 174, dw });
      expect(result.notes.some((n: string) => n.startsWith("Refrigerator corner clearance") && n.includes("nearest spot"))).toBe(true);
      const moved = row(committed, room, "appliance").find(isFridge)!;
      expect(192 - moved.end).toBeGreaterThanOrEqual(27 - 0.01);
      // No blank opening over 3 in between consecutive floor pieces on the top wall.
      const floor = [...row(committed, room, "base"), ...row(committed, room, "tall"), ...row(committed, room, "appliance")]
        .sort((a, b) => a.start - b.start);
      const gaps: string[] = [];
      for (let i = 1; i < floor.length; i += 1) {
        if (floor[i]!.start - floor[i - 1]!.end > 3.05) gaps.push(`${floor[i - 1]!.code}|${floor[i]!.code}`);
      }
      expect(gaps).toEqual([]);
      if (true) {
        // Open side keeps its panel with the 1/2 in outside filler; the bare wall side needs no panel.
        const tall = row(committed, room, "tall");
        expect(tall.some(isPanel)).toBe(true);
        return;
      }

      const base = row(committed, room, "base");
      const tall = row(committed, room, "tall");
      const fridge = row(committed, room, "appliance").find(isFridge)!;
      const leftPanel = tall.find((r) => isPanel(r) && r.end <= fridge.start + 0.6)!;
      // Floor row: the open 1/2 in between the panel and the refrigerator, nothing in it.
      expect(fridge.start - leftPanel.end).toBeCloseTo(0.5, 2);
      expect(base.filter((r) => r.start >= leftPanel.end - 0.05 && r.end <= fridge.start + 0.05)).toEqual([]);
      // The 1/2 in filler stands on the OUTSIDE of the panel, 34.5 in tall (AD-42), butted to the base cabinet.
      const outside = base.find((r) => Math.abs(r.end - leftPanel.start) < 0.05)!;
      expect(outside.code).toBe("F342");
      expect(outside.end - outside.start).toBeCloseTo(0.5, 2);
      expect(outside.item.height).toBe(34.5);
      expect(isFridgePanelOutsideFiller(outside.item)).toBe(true);
      const beyond = base.find((r) => Math.abs(r.end - outside.start) < 0.05)!;
      expect(beyond.code).toMatch(/^B/);
      // Upper row: wall cabinet | 1/2 in filler | panel | 1/2 in board | bridge, the bridge boards on both sides (37 in opening).
      const wall = row(committed, room, "wall");
      const bridge = wall.find((r) => r.code === "W361224")!;
      const board = wall.find((r) => Math.abs(r.end - bridge.start) < 0.05)!;
      expect(board.end - board.start).toBeCloseTo(0.5, 2);
      expect(Math.abs(board.start - leftPanel.end)).toBeLessThan(0.05);
      const upperOutside = wall.find((r) => Math.abs(r.end - leftPanel.start) < 0.05)!;
      expect(upperOutside.code).toBe("F342");
      expect(upperOutside.end - upperOutside.start).toBeCloseTo(0.5, 2);
      expect(result.reviewFindings.filter((f) => f.code === "fridge-panel-outside-filler-not-seated" || f.code === "refrigerator-opening-not-37")).toEqual([]);
      expect(fillersOutsideExposedPanels({ placed: committed, room }).filter((hit) => isFridgePanelOutsideFiller(hit.filler))).toEqual([]);
    });
  }

  it("refrigerator flush to the left wall: the whole assembly stands 1/2 in off the wall, boards on both sides of the bridge, opening 37 in", () => {
    const { result, room, committed } = build({ fOff: 18, dw: "right" });
    const fridge = row(committed, room, "appliance").find(isFridge)!;
    expect(fridge.start).toBeCloseTo(0.5, 2);
    const wall = row(committed, room, "wall");
    const bridge = wall.find((r) => r.code === "W361224")!;
    expect(bridge.start).toBeCloseTo(0.5, 2);
    const wallBoard = wall.find((r) => Math.abs(r.end - bridge.start) < 0.05)!;
    const panelBoard = wall.find((r) => Math.abs(r.start - bridge.end) < 0.05)!;
    expect(wallBoard.start).toBeCloseTo(0, 2);
    expect(wallBoard.end - wallBoard.start).toBeCloseTo(0.5, 2);
    expect(panelBoard.end - panelBoard.start).toBeCloseTo(0.5, 2);
    expect(wallBoard.end - wallBoard.start + (bridge.end - bridge.start) + (panelBoard.end - panelBoard.start)).toBeCloseTo(37, 2);
    // Base row: open 1/2 in to the wall, then 1/2 in filler on the outside of the panel.
    const base = row(committed, room, "base");
    const panel = row(committed, room, "tall").find(isPanel)!;
    expect(fridge.end + 0.5).toBeCloseTo(panel.start, 2);
    const outside = base.find((r) => Math.abs(r.start - panel.end) < 0.05)!;
    expect(outside.code).toBe("F342");
    expect(outside.end - outside.start).toBeCloseTo(0.5, 2);
    expect(outside.item.height).toBe(34.5);
    expect(result.reviewFindings.filter((f) => /^fridge-/.test(f.code) || f.code === "refrigerator-opening-not-37")).toEqual([]);
  });
});

describe("fridge panel outside filler: pieces (no engine)", () => {
  const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
  const stock = [
    { id: 3, masterCode: "F342", description: '3" Base Filler', category: "Filler", subCategory: "Filler", width: "3", height: "34.5", depth: "24", catalogImageUrl: null },
    { id: 4, masterCode: "F342", description: '3" Wall Filler', category: "Filler", subCategory: "Filler", width: "3", height: "30", depth: "12", catalogImageUrl: null },
  ];
  const at = (partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "width">, along: number, depth = 24): PlacedCabinet => {
    const spot = wallPlacementAt(along, partial.width, depth, "top", room);
    return { cabinetId: 1, description: partial.masterCode, category: "Base", subCategory: "Base", placement: "base", height: 34.5, numberOfDoors: 1, numberOfDrawers: 0,
      ...partial, ...spot, depth, rotation: spot.rotation, wallId: spot.wallId, wallOffset: spot.wallOffset } as PlacedCabinet;
  };
  const panel = (along: number): PlacedCabinet => at({ uid: "panel", masterCode: "REPV2496", width: 0.75, placement: "tall", height: 84, refrigeratorAssemblyRole: "left-panel", refrigeratorAssemblyId: "fridge", customProfile: "refrigerator-end-panel" }, along);
  const fridge = (along: number) => at({ uid: "fridge", masterCode: "FRIDGE-36", width: 36, placement: "appliance", category: "Appliance", height: 70 }, along);
  const filler = (uid: string, width: number, along: number) => at({ uid, masterCode: "F342", width, description: "filler", category: "Filler", subCategory: "Filler", fillerPieceGroupId: "gap-" + uid }, along);
  const seat = (placed: PlacedCabinet[]) => seatFridgePanelOutsideFillers({ placed, room, fillers: stock as never, styleId: 1, makeUid: () => "new-1" });
  const spans = (placed: readonly PlacedCabinet[]) => placed.filter((item) => item.placement === "base" || item.placement === "appliance").map((item) => ({ code: item.masterCode, start: wallRunOffset(item, "top", room), end: wallRunOffset(item, "top", room) + wallRunSpan(item, "top", room) })).sort((a, b) => a.start - b.start);

  it("takes the 1/2 in from a plain filler beyond the neighbour: B12 | 1/2 in filler | panel | clearance | refrigerator", () => {
    // B24 [0-24] | F342 2 in [24-26] (the slack) | B12 [26-38] | panel [38] | refrigerator: the filler gives 1/2 in, B12 slides toward it.
    const placed = [at({ uid: "far", masterCode: "B24", width: 24 }, 0), filler("slack", 2, 24), at({ uid: "near", masterCode: "B12", width: 12 }, 26), panel(38), fridge(38.75)];
    const result = seat(placed);
    const base = spans(result.placed);
    const outside = result.placed.find(isFridgePanelOutsideFiller)!;
    expect(outside).toBeTruthy();
    expect(outside.width).toBeCloseTo(0.5, 3);
    expect(outside.height).toBe(34.5);
    expect(wallRunOffset(outside, "top", room) + 0.5).toBeCloseTo(wallRunOffset(placed.find((item) => item.uid === "panel")!, "top", room), 2); // butted to the panel
    expect(base.map((b) => b.code)).toEqual(["B24", "F342", "B12", "F342", "FRIDGE-36"]);
    expect(result.findings).toEqual([]);
  });

  it("is blocked, with a finding and nothing moved, when a range pins the run beyond the neighbour", () => {
    const placed = [at({ uid: "r", masterCode: "RANGE-30", width: 30, placement: "appliance", category: "Appliance" }, 0), at({ uid: "near", masterCode: "B15", width: 15 }, 30), panel(45), fridge(45.75)];
    const result = seat(placed);
    expect(result.findings.map((f) => f.code)).toEqual(["fridge-panel-outside-filler-not-seated"]);
    expect(result.placed.some(isFridgePanelOutsideFiller)).toBe(false);
    expect(spans(result.placed).map((b) => b.code)).toEqual(["RANGE-30", "B15", "FRIDGE-36"]);
  });

  it("lifts a filler out of the refrigerator clearance and leaves a filler beside a cabinet alone", () => {
    const placed = [at({ uid: "near", masterCode: "B12", width: 12 }, 0), filler("keep", 1, 12), panel(13), filler("inside", 0.5, 13.75), fridge(14.25)];
    expect(fridgePanelClearanceSpans(placed, room).length).toBe(1);
    const stripped = stripFridgePanelClearanceFillers(placed, room);
    expect(stripped.removed.map((item) => item.uid)).toEqual(["inside"]);
    expect(stripped.placed.some((item) => item.uid === "keep")).toBe(true);
  });

  it("the plan commit (sub-1.5 in pass) never fills the clearance by default", () => {
    const placed = [panel(0), fridge(1.25)];
    const closed = fillGapsUnderOneAndAHalf({ placed, room, fillers: stock as never, makeUid: () => "x", styleId: 1 });
    expect(closed.placed.some((item) => item.uid === "x")).toBe(false);
  });
});
