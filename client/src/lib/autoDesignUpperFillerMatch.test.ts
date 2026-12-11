/**
 * Tom, Dec 10 2026: when Auto Design adds a base filler (beside the refrigerator bay or anywhere),
 * the run's uppers get the matching upper filler above it, so the wall cabinets line up with the
 * bases. The bridge and the refrigerator cap keep their own 1/2" boards; no board is added there.
 */
import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { autoDesignDefaultCenters } from "./autoDesignDefaultCenters";
import { matchUpperFillersToBaseFillers, isMatchableBaseFiller } from "./autoDesignUpperFillerMatch";
import { applyDesignerLayoutRules } from "./designerLayoutRules";
import {
  appliancesForRoom, applianceAsDesignCabinet, cabinetWall, isFillerItem, wallPlacementAt, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData,
} from "./design";
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";

const pack = aero as unknown as { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };

function piece(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "width">, along: number): PlacedCabinet {
  const depth = partial.placement === "wall" ? 12 : 24;
  const spot = wallPlacementAt(along, partial.width, depth, "top", room);
  return {
    cabinetId: 1, description: partial.masterCode, category: "Base", subCategory: "Base",
    placement: "base", height: 34.5, numberOfDoors: 1, numberOfDrawers: 0,
    ...partial, ...spot, depth, rotation: spot.rotation, wallId: spot.wallId, wallOffset: spot.wallOffset,
  } as PlacedCabinet;
}
const upper = (uid: string, code: string, along: number, width: number, extra: Partial<PlacedCabinet> = {}) =>
  piece({ uid, masterCode: code, width, placement: "wall", category: "Wall", subCategory: "Wall", height: 30, mountBottom: 54, ...extra }, along);
const baseFiller = (uid: string, along: number, width: number) =>
  piece({ uid, masterCode: "F342", width, category: "Filler", subCategory: "Filler", height: 34.5 }, along);

describe("matchUpperFillersToBaseFillers", () => {
  let n = 0;
  const run = (placed: PlacedCabinet[]) => matchUpperFillersToBaseFillers({ placed, room, fillers: pack.accessory, makeUid: () => `u-${++n}`, styleId: 390019 });

  it("adds a 3 in wall filler over a 3 in base filler between two uppers", () => {
    const placed = [
      piece({ uid: "b1", masterCode: "B30", width: 30 }, 0), baseFiller("f", 30, 3), piece({ uid: "b2", masterCode: "B30", width: 30 }, 33),
      upper("w1", "W3030", 0, 30), upper("w2", "W3030", 33, 30),
    ];
    const out = run(placed);
    expect(out.added).toHaveLength(1);
    const board = out.added[0]!;
    expect(board.placement).toBe("wall");
    expect(board.width).toBeCloseTo(3, 3);
    expect(wallRunOffset(board, "top", room)).toBeCloseTo(30, 3);
    expect(board.height).toBe(30);
    expect(board.mountBottom).toBe(54);
    expect(String(board.masterCode)).toMatch(/^F/);
  });

  it("takes the height and hang of the taller upper beside it", () => {
    const placed = [baseFiller("f", 36, 3), upper("w1", "W3612", 0, 36, { height: 12, mountBottom: 72 }), upper("w2", "W2430", 39, 24)];
    const board = run(placed).added[0]!;
    expect(board.height).toBe(30);
    expect(board.mountBottom).toBe(54);
  });

  it("does nothing when the strip is already closed or there are no uppers", () => {
    expect(run([baseFiller("f", 30, 3), upper("w1", "W3330", 0, 33)]).added).toHaveLength(0);
    expect(run([piece({ uid: "b1", masterCode: "B30", width: 30 }, 0), baseFiller("f", 30, 3)]).added).toHaveLength(0);
  });

  it("does not add a board where the bridge or refrigerator cap covers the strip", () => {
    const cap = upper("cap", "W361224", 30, 36, { height: 12, mountBottom: 72, refrigeratorAssemblyRole: "bridge", refrigeratorAssemblyId: "fr" });
    const out = run([baseFiller("f", 30, 3), upper("w1", "W3030", 0, 30), cap]);
    expect(out.added).toHaveLength(0);
  });

  it("does not add a board when the open upper strip is wider than the base filler", () => {
    const out = run([baseFiller("f", 30, 3), upper("w1", "W3030", 0, 30), upper("w2", "W3030", 36, 30)]);
    expect(out.added).toHaveLength(0);
  });
});

function build(width: number) {
  const r: RoomData = { width, depth: 120, ceilingHeight: 96 };
  const fridgeAt = null as number | null;
      const centers = autoDesignDefaultCenters({
        room: r, layoutType: "single-wall", originCorner: "left", runDirection: "right", wallCount: 4,
        sinkBaseWidthIn: 36, dishwasherSide: "right", includeStove: true, includeRefrigerator: true, refrigeratorWidthIn: 36,
        fixed: fridgeAt == null ? undefined : { refrigerator: { wallLabel: "Wall 1", centerOffsetIn: fridgeAt } },
      });
      let uid = 0;
      const result = runAutoDesignLayout({
        input: {
          layoutType: "single-wall", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
          sink: centers.sink, sinkBaseWidthIn: 36, sinkBaseKind: "regular", stove: centers.stove!, dishwasherSide: "right",
          skipDishwasher: false, refrigerator: centers.refrigerator, refrigeratorWidthIn: 36, overRangeAnswer: "microwave-bridge",
          tallCabinets: [], kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
          intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none", canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true } },
        } as never,
        room: r, openings: [], baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
        appliancePalette: appliancesForRoom("kitchen").map(applianceAsDesignCabinet),
        refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
        refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: [],
        panelCatalog: [...pack.accessory, ...(pack.surround?.endPanels ?? [])], styleId: 390019, makeUid: () => `h-${++uid}`,
      });
  if (!result.ok) throw new Error("build failed");
  return { result, r };
}

function openUpperStripsOverBaseFillers(placed: PlacedCabinet[], r: RoomData): string[] {
  const misses: string[] = [];
  for (const filler of placed.filter((item) => isMatchableBaseFiller(item))) {
    const wall = cabinetWall(filler, r);
    const start = wallRunOffset(filler, wall, r);
    const end = start + wallRunSpan(filler, wall, r);
    const onWall = placed.filter((item) => item.uid !== filler.uid && cabinetWall(item, r) === wall);
    const span = (item: PlacedCabinet) => { const s = wallRunOffset(item, wall, r); return [s, s + wallRunSpan(item, wall, r)] as const; };
    const uppers = onWall.filter((item) => item.placement === "wall" && !isFillerItem(item) && !item.refrigeratorAssemblyRole);
    const besideUpper = uppers.some((item) => { const [s, e] = span(item); return Math.abs(e - start) < 0.05 || Math.abs(s - end) < 0.05; });
    if (!besideUpper) continue;
    const covered = onWall.some((item) => {
      if (item.placement !== "wall" && item.placement !== "tall" && !item.fillerContinuousVertical) return false;
      const [s, e] = span(item);
      return s < end - 0.05 && e > start + 0.05;
    });
    if (!covered) misses.push(`${filler.masterCode} ${start.toFixed(2)}-${end.toFixed(2)}`);
  }
  return misses;
}

describe("Auto Design: every base filler beside the uppers gets its matching upper filler", () => {
  for (const width of [138, 140, 150, 156]) {
    it(`single wall ${width} in`, () => {
      const { result, r } = build(width);
      expect(result.placed.some((item) => isMatchableBaseFiller(item))).toBe(true);
      expect(openUpperStripsOverBaseFillers(result.placed, r)).toEqual([]);
      expect(result.placed.some((item) => String(item.fillerPieceGroupId ?? "").startsWith("upper-match-"))).toBe(true);
      // The bridge boards stay the bridge's own; no matching board lands on them.
      for (const board of result.placed.filter((item) => String(item.fillerPieceGroupId ?? "").startsWith("upper-match-"))) {
        const wall = cabinetWall(board, r);
        const s = wallRunOffset(board, wall, r);
        const e = s + wallRunSpan(board, wall, r);
        expect(result.placed.some((item) => isBridgeAreaFiller(item) && cabinetWall(item, r) === wall
          && wallRunOffset(item, wall, r) < e - 0.05 && wallRunOffset(item, wall, r) + wallRunSpan(item, wall, r) > s + 0.05)).toBe(false);
      }
      // Survives the shared designer pipeline the plan commit runs.
      let uid = 9000;
      const after = (applyDesignerLayoutRules({ placed: result.placed, room: r, openings: [], fillers: pack.accessory, makeUid: () => `d-${++uid}`, styleId: 390019 } as never) as unknown as { placed: PlacedCabinet[] }).placed;
      expect(openUpperStripsOverBaseFillers(after, r)).toEqual([]);
    });
  }
});
