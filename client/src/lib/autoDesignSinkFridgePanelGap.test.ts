/**
 * Tom, voice, Dec 21 2026 (Glace Cinder L): "There's about three inches gap between the sink and the
 * refrigerator. You gotta have like a filler sitting there or something. Like a, well first a panel."
 *
 * The filler between the sink base and the outside of the refrigerator panel stays (it used to be removed as
 * "outside an exposed panel" because the sink base cannot slide), and the upper run gets the matching filler.
 */
import { describe, expect, it } from "vitest";
import glace from "./__fixtures__/glaceCinderLive390022.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { fillersOutsideExposedPanels, removeFillersOutsideExposedPanels } from "./fillerOutsideExposedPanel";
import {
  DEFAULT_ROOM, cabinetWall, isFillerItem, wallPlacementAt, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData,
} from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall: DesignCabinet[]; surround: { deepAbove: DesignCabinet[]; endPanels: DesignCabinet[] } };
const PACK = glace as unknown as Pack;
const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as unknown as DesignCabinet;
const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70), appliance("HOOD-30", 30, 18, 18)];

function build(fridgeCenter: number, room: RoomData, window: boolean) {
  let uid = 0;
  const openings = window ? [{ id: "win1", kind: "window", side: "right", offset: 30, width: 30, sill: 44, height: 36 }] : [];
  const input = {
    layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 2", centerOffsetIn: 42 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    stove: { wallLabel: "Wall 1", centerOffsetIn: 60 }, dishwasher: null, dishwasherSide: "none", skipDishwasher: true,
    refrigerator: { wallLabel: "Wall 2", centerOffsetIn: fridgeCenter }, refrigeratorWidthIn: 36,
    refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above", sinkWindowCenter: null,
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    intake: { ...emptyAutoDesignIntake(), construction: "new" },
  };
  const run = runAutoDesignLayout({
    input, room, openings, baseCatalog: PACK.base, wallCatalog: PACK.wall, fillers: PACK.accessory,
    appliancePalette: PALETTE, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(PACK.wall, PACK.surround.deepAbove),
    refrigeratorEndPanels: PACK.surround.endPanels, panelCatalog: PACK.accessory, tallCatalog: PACK.tall,
    styleId: 390022, makeUid: () => `g-${++uid}`,
  } as unknown as Parameters<typeof runAutoDesignLayout>[0]);
  if (!run.ok) throw new Error(run.message);
  return run;
}

type Span = { item: PlacedCabinet; start: number; end: number };

/** Open stretch (inches) between two run positions on one layer, ignoring the pieces themselves. */
function openBetween(rows: Span[], from: number, to: number): number {
  let open = 0;
  let cursor = from;
  for (const row of rows.filter((r) => r.end > from + 0.01 && r.start < to - 0.01).sort((a, b) => a.start - b.start)) {
    if (row.start > cursor + 0.01) open += Math.min(row.start, to) - cursor;
    cursor = Math.max(cursor, row.end);
  }
  if (to > cursor + 0.01) open += to - cursor;
  return Math.round(open * 1000) / 1000;
}

describe("Glace Cinder L: no open gap between the sink base and the refrigerator panel (Tom, Dec 21 2026)", () => {
  for (const [w, d] of [[144, 120], [132, 120], [120, 144]] as const) {
    for (const fridgeCenter of [80, 82, 84]) {
      for (const window of [false, true]) {
        it(`${w}x${d}, fridge center ${fridgeCenter}"${window ? ", window over the sink" : ""}: base and upper rows closed beside the panel`, () => {
          const room = { width: w, depth: d, ceilingHeight: 96 } as RoomData;
          const run = build(fridgeCenter, room, window);
          const fridge = run.placed.find((item) => /^FRIDGE/.test(item.masterCode))!;
          expect(fridge).toBeTruthy();
          const wall = cabinetWall(fridge, room)!;
          const onWall: Span[] = run.placed
            .filter((item) => !item.islandFace && cabinetWall(item, room) === wall)
            .map((item) => { const start = wallRunOffset(item, wall, room); return { item, start, end: start + wallRunSpan(item, wall, room) }; });
          const panels = onWall.filter((entry) => /^REPV/.test(entry.item.masterCode) && !isFillerItem(entry.item)).sort((a, b) => a.start - b.start);
          const fridgeSpan = onWall.find((entry) => entry.item.uid === fridge.uid)!;
          const leftPanel = panels.filter((entry) => entry.end <= fridgeSpan.start + 0.01).pop()!;
          expect(leftPanel, "the refrigerator keeps its side panel").toBeTruthy();
          const sink = onWall.filter((entry) => /^SB\d/.test(entry.item.masterCode) && entry.item.placement === "base" && entry.end <= leftPanel.start + 0.01).pop()!;
          expect(sink, "sink base on the fridge wall").toBeTruthy();
          const baseRows = onWall.filter((entry) => entry.item.placement === "base" || entry.item.placement === "tall"
            || (entry.item.placement === "appliance" && (Number(entry.item.mountBottom) || 0) < 20));
          const upperRows = onWall.filter((entry) => entry.item.placement === "wall" || entry.item.placement === "tall");
          expect(openBetween(baseRows, sink.end, leftPanel.start), "base row between SB and the fridge panel").toBeLessThanOrEqual(0.13);
          expect(openBetween(upperRows, sink.end, leftPanel.start), "upper row beside the fridge panel").toBeLessThanOrEqual(0.13);
          // The 1/2" clearance between the panel and the refrigerator stays open.
          expect(fridgeSpan.start - leftPanel.end).toBeCloseTo(0.5, 1);
        });
      }
    }
  }
});

describe("a filler on the exposed open side of a refrigerator panel is still removed", () => {
  const UNIT_ROOM = { ...DEFAULT_ROOM, width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
  const seat = (p: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "width">, start: number): PlacedCabinet => {
    const placement = p.placement ?? "base";
    const depth = placement === "wall" ? 12 : 24;
    const spot = wallPlacementAt(start, p.width, depth, "top" as never, UNIT_ROOM);
    return {
      cabinetId: 1, masterCode: "B", description: "", category: "Base", subCategory: "Standard Base",
      height: placement === "wall" ? 30 : placement === "tall" ? 96 : 34.5, numberOfDoors: 2, numberOfDrawers: 0,
      mountBottom: placement === "wall" ? 54 : 0, ...p, placement, depth, ...spot,
    } as PlacedCabinet;
  };
  const fridge = (start: number) => seat({ uid: "fr", width: 36, masterCode: "FRIDGE-36", description: "Refrigerator", category: "Appliance", subCategory: "Appliance", placement: "appliance", height: 70 }, start);
  const fpanel = (uid: string, start: number) => seat({ uid, width: 0.75, masterCode: "REPV2496", description: "Refrigerator end panel", category: "Panels", subCategory: "Refrigerator End Panel", placement: "tall", height: 96, numberOfDoors: 0 }, start);
  const filler = (uid: string, width: number, start: number) => seat({ uid, width, masterCode: "BF3", description: "Base Filler", category: "Filler", subCategory: "Filler", numberOfDoors: 0 }, start);

  it("removes a filler between the wall and the outside of a fridge panel", () => {
    const out = removeFillersOutsideExposedPanels({ placed: [filler("f", 2.75, 0), fpanel("p", 2.75), fridge(4)], room: UNIT_ROOM });
    expect(out.placed.map((i) => i.uid)).toEqual(["p", "fr"]);
    expect(out.removed.map((h) => h.filler.uid)).toEqual(["f"]);
    expect(out.kept).toEqual([]);
  });

  it("removes a filler past a fridge panel at an open run end", () => {
    const out = removeFillersOutsideExposedPanels({ placed: [fridge(30), fpanel("p", 66), filler("f", 3, 66.75)], room: UNIT_ROOM });
    expect(out.placed.map((i) => i.uid)).toEqual(["fr", "p"]);
    expect(out.removed.map((h) => h.filler.uid)).toEqual(["f"]);
    expect(out.kept).toEqual([]);
  });

  it("keeps the filler between a sink base and the outside of a fridge panel (the sink base cannot slide)", () => {
    const sink = seat({ uid: "sb", width: 36, masterCode: "SB36", description: "Sink Base", category: "Base", subCategory: "Sink Base" }, 20);
    const out = removeFillersOutsideExposedPanels({ placed: [sink, filler("f", 3.75, 56), fpanel("p", 59.75), fridge(61)], room: UNIT_ROOM });
    expect(out.placed.map((i) => i.uid).sort()).toEqual(["f", "fr", "p", "sb"]);
    expect(out.removed).toEqual([]);
    expect(out.kept.map((h) => h.filler.uid)).toEqual(["f"]);
  });

  it("plan-level detector still reports nothing outside an exposed panel on the Glace Cinder plans", () => {
    const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
    const run = build(80, room, false);
    const hits = fillersOutsideExposedPanels({ placed: run.placed, room, openings: run.openings });
    expect(hits.filter((hit) => hit.farSide !== "cabinet")).toEqual([]);
  });
});
