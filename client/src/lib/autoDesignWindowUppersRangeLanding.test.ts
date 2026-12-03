import { describe, expect, it } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import {
  cabinetWall, elevationBox, isFillerItem, isPanelItem, isRefrigerator, isSinkBaseCabinet, wallRunOffset, wallRunSpan,
  WALL_OPENING_CLEARANCE_IN, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening,
} from "./design";

// Tom, Dec 1 2026 (t1156u/t1157u, 8:17-8:18 PM CT): an L kitchen with a window on the
// sink wall. The uppers ran straight across the window, the sink sat off to one side of
// it, and on the return wall the range was jammed against the refrigerator with only a
// sliver between them. Same room shape here: sink + dishwasher + window on Wall 2,
// refrigerator at the far end of Wall 1 with the range beside it.
type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const PACK = (matrixCatalog as unknown as Record<string, Pack>)["510004"]!;
const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;
const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70)];
const ROOM = { width: 144, depth: 132, ceilingHeight: 96 } as RoomData;
const window = (offset: number, width = 36): WallOpening => ({ uid: "win", kind: "window", label: "Window", side: "right", offset, width, height: 36, sill: 42 } as WallOpening);

function build(openings: WallOpening[], wallCabinetHeightIn = 30) {
  let uid = 0;
  const input = {
    layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn,
    sink: { wallLabel: "Wall 2", centerOffsetIn: 48 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    dishwasher: { wallLabel: "Wall 2", centerOffsetIn: 84 }, dishwasherSide: "right", skipDishwasher: false,
    stove: { wallLabel: "Wall 1", centerOffsetIn: 56 },
    refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
    refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above",
    sinkWindowCenter: null,
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    intake: { ...emptyAutoDesignIntake(), construction: "new" },
  } as AutoDesignInputs;
  const run = runAutoDesignLayout({
    input, room: ROOM, openings, baseCatalog: PACK.base, wallCatalog: PACK.wall, fillers: PACK.accessory,
    appliancePalette: PALETTE, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(PACK.wall, PACK.surround?.deepAbove ?? []),
    refrigeratorEndPanels: PACK.surround?.endPanels ?? [], panelCatalog: [...PACK.accessory, ...(PACK.surround?.endPanels ?? [])],
    styleId: 510004, makeUid: () => `wr-${++uid}`,
  });
  if (!run.ok) throw new Error(run.message);
  return run;
}

const span = (item: PlacedCabinet, wall: string) => {
  const start = wallRunOffset(item, wall, ROOM);
  return { start, end: start + wallRunSpan(item, wall, ROOM) };
};

/** Every upper (wall cabinet, tall piece, raised appliance) that sits in a window or its 3 in clearance. */
function uppersInWindows(placed: readonly PlacedCabinet[], openings: readonly WallOpening[]): string[] {
  const hits: string[] = [];
  for (const opening of openings.filter((entry) => entry.kind === "window")) {
    for (const item of placed) {
      const upper = item.placement === "wall" || item.placement === "tall" || (item.placement === "appliance" && elevationBox(item, ROOM).bottom > 40);
      if (!upper || cabinetWall(item, ROOM) !== opening.side) continue;
      const { start, end } = span(item, opening.side);
      const box = elevationBox(item, ROOM);
      const across = start < opening.offset + opening.width + WALL_OPENING_CLEARANCE_IN - 0.02 && end > opening.offset - WALL_OPENING_CLEARANCE_IN + 0.02;
      const vertical = box.bottom < opening.sill + opening.height - 0.02 && box.bottom + box.height > opening.sill + 0.02;
      if (across && vertical) hits.push(`${item.masterCode}@${start.toFixed(2)}-${end.toFixed(2)}`);
    }
  }
  return hits;
}

describe("Tom's L kitchen: uppers break for the window, sink under it, range gets a landing base", () => {
  it("no upper runs across a window on the sink wall (30 and 42 in uppers, window anywhere from 60 to 90 in)", () => {
    for (const height of [30, 42]) {
      for (const offset of [60, 66, 72, 78, 84, 90]) {
        for (const width of [24, 30, 36]) {
          const openings = [window(offset, width)];
          const run = build(openings, height);
          expect({ height, offset, width, hits: uppersInWindows(run.placed, run.openings) }).toEqual({ height, offset, width, hits: [] });
        }
      }
    }
  });

  it("the sink centers under the window on its wall, with the dishwasher carried along, even without the check mark", () => {
    const run = build([window(60)]);
    const sink = run.placed.find((item) => item.placement === "base" && isSinkBaseCabinet(item))!;
    const { start, end } = span(sink, "right");
    expect((start + end) / 2).toBeCloseTo(78, 1);
    expect(run.notes.some((note) => /centered under the window on Wall 2/.test(note))).toBe(true);
    const dw = run.placed.find((item) => /^DW/.test(item.masterCode))!;
    expect(span(dw, "right").start).toBeGreaterThanOrEqual(end - 0.05);
  });

  it("a sink that would have to move more than 36 in stays put and the review list says why", () => {
    const run = build([window(72)]);
    const sink = run.placed.find((item) => item.placement === "base" && isSinkBaseCabinet(item))!;
    const { start, end } = span(sink, "right");
    expect((start + end) / 2).toBeCloseTo(48, 1);
    expect(run.reviewFindings.some((finding) => finding.code === "sink-not-centered-under-window")).toBe(true);
  });

  it("the range is not jammed against the refrigerator: a real 15 in base sits between them, no filler beside the range", () => {
    for (const openings of [[window(60)], [window(72)], [] as WallOpening[]]) {
      const run = build(openings);
      const top = run.placed.filter((item) => cabinetWall(item, ROOM) === "top" && item.placement !== "wall");
      const fridge = top.find((item) => isRefrigerator(item))!;
      const range = top.find((item) => /^RANGE/.test(item.masterCode))!;
      const fridgeEnd = Math.max(...top.filter((item) => item.uid === fridge.uid || item.refrigeratorAssemblyId === fridge.uid).map((item) => span(item, "top").end));
      const rangeSpan = span(range, "top");
      expect(rangeSpan.start - fridgeEnd).toBeGreaterThanOrEqual(15 - 0.05);
      const landing = top.filter((item) => item.placement === "base" && !isFillerItem(item) && !isPanelItem(item)
        && span(item, "top").start >= fridgeEnd - 0.05 && span(item, "top").end <= rangeSpan.start + 0.05);
      expect(landing.some((item) => Number(item.width) >= 15 - 0.05), JSON.stringify(top.map((item) => [item.masterCode, span(item, "top")]))).toBe(true);
      // HARD RULE (Tom, Dec 1 2026): never a filler between a range and a cabinet.
      const besideRange = top.filter((item) => isFillerItem(item) && (Math.abs(span(item, "top").end - rangeSpan.start) <= 0.05 || Math.abs(span(item, "top").start - rangeSpan.end) <= 0.05));
      expect(besideRange.map((item) => item.masterCode)).toEqual([]);
    }
  });
});
