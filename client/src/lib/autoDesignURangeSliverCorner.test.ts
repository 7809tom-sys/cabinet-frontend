import { describe, expect, it } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import { moveRangeSliversToCorner } from "./autoDesignRangeSliverToCorner";
import {
  cabinetFrontOffsetIn, cabinetWall, elevationBox, isFillerItem, isPanelItem, isRefrigerator, wallPlacementAt, wallRunOffset, wallRunSpan,
  WALL_OPENING_CLEARANCE_IN, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening,
} from "./design";

// Tom, Dec 2 2026, 12:02 AM CT (t1166u, "PLEASE FIX"): a U kitchen, 3D. Back wall from the left: the
// refrigerator with its cap, one base, the range with the OTR microwave, then the run to the lazy Susan
// corner; sink under the window on the right wall with the dishwasher. An open floor gap sat between the
// range and the base run to the corner. Same room shape here (Wall 1 = back, Wall 2 = right). The range-first
// landing slide (#623) opens the 15 in landing and leaves 2 1/4 in that no stock base fills; the corner slide
// packed the far run against the corner, so the open sliver sat beside the range.
type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const PACK = (matrixCatalog as unknown as Record<string, Pack>)["510004"]!;
const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;
const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70), appliance("MW-30", 30, 15, 16)];
const ROOM = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
const WINDOW = { uid: "win", kind: "window", label: "Window", side: "right", offset: 48, width: 36, height: 36, sill: 42 } as WallOpening;

function build(rangeCenterIn: number) {
  let uid = 0;
  const input = {
    layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 2", centerOffsetIn: 66 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    dishwasher: { wallLabel: "Wall 2", centerOffsetIn: 96 }, dishwasherSide: "right", skipDishwasher: false,
    stove: { wallLabel: "Wall 1", centerOffsetIn: rangeCenterIn }, overRangeAnswer: "microwave-bridge",
    refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
    refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above", sinkWindowCenter: null,
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    intake: { ...emptyAutoDesignIntake(), construction: "new" },
  } as unknown as AutoDesignInputs;
  const run = runAutoDesignLayout({
    input, room: ROOM, openings: [WINDOW], baseCatalog: PACK.base, wallCatalog: PACK.wall, fillers: PACK.accessory,
    appliancePalette: PALETTE, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(PACK.wall, PACK.surround?.deepAbove ?? []),
    refrigeratorEndPanels: PACK.surround?.endPanels ?? [], panelCatalog: [...PACK.accessory, ...(PACK.surround?.endPanels ?? [])],
    styleId: 510004, makeUid: () => `ur-${++uid}`,
  });
  if (!run.ok) throw new Error(run.message);
  return run;
}

const span = (item: PlacedCabinet, wall = "top") => {
  const start = wallRunOffset(item, wall, ROOM);
  return { code: item.masterCode, start, end: start + wallRunSpan(item, wall, ROOM) };
};
const isUpper = (item: PlacedCabinet) => item.placement === "wall" || (item.placement === "appliance" && elevationBox(item, ROOM).bottom > 40);
const floorOnTop = (placed: readonly PlacedCabinet[]) => placed.filter((item) => cabinetWall(item, ROOM) === "top" && !isUpper(item));

describe("Tom's U kitchen (Dec 2 2026): no open gap between the range and the corner run", () => {
  it("the range butts the bases on both sides; the leftover sits at the lazy Susan corner, never beside the range", () => {
    for (const center of [54, 60, 66]) {
      const run = build(center);
      const floor = floorOnTop(run.placed).map((item) => ({ item, ...span(item) })).sort((a, b) => a.start - b.start);
      const range = floor.find((entry) => /^RANGE/.test(entry.code))!;
      const before = floor.filter((entry) => entry.end <= range.start + 0.05).sort((a, b) => b.end - a.end)[0]!;
      const after = floor.filter((entry) => entry.start >= range.end - 0.05).sort((a, b) => a.start - b.start)[0]!;
      const layout = JSON.stringify(floor.map(({ code, start, end }) => [code, start, end]));
      expect({ center, before: Math.round((range.start - before.end) * 100) / 100, after: Math.round((after.start - range.end) * 100) / 100 }, layout)
        .toEqual({ center, before: 0, after: 0 });
      // HARD RULE (Tom, Dec 1 2026): never a filler between a range and a cabinet.
      expect([before, after].filter((entry) => isFillerItem(entry.item)).map((entry) => entry.code), layout).toEqual([]);
      // The 15 in landing base between the refrigerator bay and the range is still there.
      const fridgeEnd = Math.max(...floor.filter((entry) => isRefrigerator(entry.item) || entry.item.refrigeratorAssemblyId).map((entry) => entry.end));
      expect(floor.some((entry) => entry.item.placement === "base" && !isFillerItem(entry.item) && !isPanelItem(entry.item)
        && entry.start >= fridgeEnd - 0.05 && entry.end <= range.start + 0.05 && entry.end - entry.start >= 15 - 0.05), layout).toBe(true);
    }
  });

  it("range at 60: 3DB24 slides 2 1/4 in to the range and the 2 1/4 in goes to the corner (named, since the line sells no filler for it)", () => {
    const run = build(60);
    const floor = floorOnTop(run.placed).map((item) => span(item));
    const range = floor.find((entry) => /^RANGE/.test(entry.code))!;
    const drawer = floor.find((entry) => entry.code === "3DB24")!;
    expect(drawer.start).toBeCloseTo(range.end, 2);
    expect(drawer.end).toBeCloseTo(108 - 2.25, 2);
    expect(run.notes.some((note) => /^Range sliver on Wall 1: the 2¼″ beside RANGE-30 moved to the corner/.test(note))).toBe(true);
    expect(run.reviewFindings.some((finding) => finding.code === "corner-sliver-no-filler")).toBe(true);
    // Uppers follow the bases: the W2430 slid with the 3DB24 as far as the 3/4 in bridge board allows.
    const upper = run.placed.filter((item) => item.placement === "wall" && cabinetWall(item, ROOM) === "top").map((item) => span(item)).find((entry) => entry.code === "W2430")!;
    expect(upper.start - drawer.start).toBeGreaterThanOrEqual(-0.05);
    expect(upper.start - drawer.start).toBeLessThanOrEqual(0.75 + 0.05);
  });

  it("every floor piece sits on its wall, the microwave stays centered on the range, and no upper crosses the window", () => {
    for (const center of [54, 60, 66]) {
      const run = build(center);
      const off = run.placed.filter((item) => !isUpper(item) && !isPanelItem(item))
        .map((item) => ({ code: item.masterCode, off: cabinetFrontOffsetIn(item, cabinetWall(item, ROOM)!, ROOM) }))
        .filter((entry) => entry.off > 0.125);
      expect({ center, off }).toEqual({ center, off: [] });
      const range = run.placed.find((item) => /^RANGE/.test(item.masterCode))!;
      const mw = run.placed.find((item) => /^MW/.test(item.masterCode))!;
      const r = span(range);
      const m = span(mw);
      expect((m.start + m.end) / 2).toBeCloseTo((r.start + r.end) / 2, 2);
      const inWindow = run.placed.filter((item) => isUpper(item) && cabinetWall(item, ROOM) === "right").filter((item) => {
        const s = span(item, "right");
        return s.start < WINDOW.offset + WINDOW.width + WALL_OPENING_CLEARANCE_IN - 0.02 && s.end > WINDOW.offset - WALL_OPENING_CLEARANCE_IN + 0.02;
      });
      expect(inWindow.map((item) => item.masterCode)).toEqual([]);
    }
  });
});

describe("moveRangeSliversToCorner", () => {
  const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
  const at = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet => ({
    uid, masterCode: code, description: code, category: "Base", placement: "base", width, depth: 24, height: 34.5,
    ...wallPlacementAt(start, width, 24, "top", room), ...extra,
  } as PlacedCabinet);
  const filler = { id: 7, masterCode: "F342", description: "3 x 42 Filler", category: "Filler", subCategory: "Filler", width: "3", height: "42", depth: "0.75" } as DesignCabinet;
  const onTop = (placed: readonly PlacedCabinet[]) => placed.filter((item) => item.placement !== "wall").map((item) => span(item)).sort((a, b) => a.start - b.start)
    .map(({ code, start, end }) => `${code}@${start}-${end}`);

  it("held side (refrigerator bay): the range and the bases past it slide into the sliver; the board goes to the corner", () => {
    const placed = [
      at("fr", "FRIDGE-36", 0, 36, { placement: "appliance", depth: 30 }),
      at("land", "B18", 36, 18),
      at("range", "RANGE-30", 56.25, 30, { placement: "appliance", depth: 25 }),
      at("db", "3DB21", 86.25, 21),
      at("ls", "LSB36", 107.25, 36, { description: "36 in Lazy Susan corner base", cornerType: "lazy-susan" } as Partial<PlacedCabinet>),
    ];
    let uid = 0;
    const result = moveRangeSliversToCorner({ placed, room, wallIds: ["top", "right"], fillerCatalog: [filler], styleId: 1, makeUid: () => `n-${++uid}` });
    expect(onTop(result.placed)).toEqual(["FRIDGE-36@0-36", "B18@36-54", "RANGE-30@54-84", "3DB21@84-105", "F342@105-107.25", "LSB36@107.25-143.25"]);
    expect(result.moves.find((move) => move.uid === "range")?.deltaAlongIn).toBeCloseTo(-2.25, 3);
  });

  it("does nothing when the sliver is over the cap, and names it", () => {
    const placed = [
      at("land", "B18", 36, 18),
      at("range", "RANGE-30", 58, 30, { placement: "appliance", depth: 25 }),
      at("db", "3DB21", 88, 20),
    ];
    const result = moveRangeSliversToCorner({ placed, room, wallIds: ["top", "right"], fillerCatalog: [filler], styleId: 1, makeUid: () => "n" });
    expect(onTop(result.placed)).toEqual(onTop(placed));
    expect(result.findings.map((finding) => finding.code)).toContain("range-side-gap-over-cap");
  });
});
