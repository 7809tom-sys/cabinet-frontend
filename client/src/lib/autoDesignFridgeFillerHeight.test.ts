/**
 * Tom, Dec 10 2026, 9:59 PM ET: "is this a tall filler? the base filler should only be 34.5 inch tall".
 * A base filler beside the refrigerator, its end panel or a tall piece is a 34.5 in board from the
 * floor, in the stored plan and in what the 3D view and elevation draw from it
 * (normalizeInstalledFillersToAdjacentCabinets).
 */
import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { autoDesignDefaultCenters } from "./autoDesignDefaultCenters";
import {
  appliancesForRoom, applianceAsDesignCabinet, cabinetWall, isFillerItem, isRefrigerator, isRefrigeratorEndPanel,
  normalizeInstalledFillersToAdjacentCabinets, wallPlacementAt, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData,
} from "./design";
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";

const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };

function piece(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "width">, along: number, depth = 24): PlacedCabinet {
  const spot = wallPlacementAt(along, partial.width, depth, "top", room);
  return {
    cabinetId: 1, description: partial.masterCode, category: "Base", subCategory: "Base",
    placement: "base", height: 34.5, numberOfDoors: 1, numberOfDrawers: 0,
    ...partial, ...spot, depth, rotation: spot.rotation, wallId: spot.wallId, wallOffset: spot.wallOffset,
  } as PlacedCabinet;
}

describe("a floor filler beside the refrigerator is drawn 34.5 in tall", () => {
  const base = piece({ uid: "b12", masterCode: "B12", width: 12 }, 93);
  const panel = piece({
    uid: "panel", masterCode: "REPV2496", width: 0.75, placement: "tall", height: 84,
    refrigeratorAssemblyRole: "left-panel", refrigeratorAssemblyId: "fridge", customProfile: "refrigerator-end-panel",
  }, 106.75);
  const fridge = piece({ uid: "fridge", masterCode: "FRIDGE-36", width: 36, placement: "appliance", category: "Appliance", height: 70 }, 108);
  const filler = (uid: string, along: number, width: number) => piece({
    uid, masterCode: "F342", width, category: "Filler", subCategory: "Filler", height: 34.5,
  }, along);

  it("keeps the 1 3/4 in filler between B12 and the panel at the B12 height, not the refrigerator's 70 in", () => {
    const out = normalizeInstalledFillersToAdjacentCabinets([base, filler("f1", 105, 1.75), panel, fridge], room);
    const board = out.find((item) => item.uid === "f1")!;
    expect(board.placement).toBe("base");
    expect(board.height).toBe(34.5);
    expect(board.mountBottom ?? 0).toBe(0);
    expect(board.fillerMatchesFullOwnerEnvelope).toBeFalsy();
  });

  it("keeps the 1/2 in board between the panel and the refrigerator at 34.5 in", () => {
    const out = normalizeInstalledFillersToAdjacentCabinets([base, panel, filler("f2", 107.5, 0.5), fridge], room);
    const board = out.find((item) => item.uid === "f2")!;
    expect(board.height).toBe(34.5);
    expect(board.placement).toBe("base");
  });

  it("repairs a saved full-height strip beside the refrigerator back to 34.5 in", () => {
    const tall = { ...filler("f3", 107.5, 0.5), height: 70, placement: "tall" as const, fillerMatchesFullOwnerEnvelope: true };
    const out = normalizeInstalledFillersToAdjacentCabinets([base, panel, tall, fridge], room);
    expect(out.find((item) => item.uid === "f3")!.height).toBe(34.5);
    // Idempotent.
    expect(normalizeInstalledFillersToAdjacentCabinets(out, room)).toBe(out);
  });
});

describe("Auto Design: no base filler beside the refrigerator bay is taller than 34.5 in", () => {
  const pack = aero as unknown as { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
  for (const [width, fridgeAt] of [[144, null], [150, null], [147, 20]] as const) {
    it(`single wall ${width} in, refrigerator ${fridgeAt == null ? "at the default spot" : "at the left wall"}`, () => {
      const r: RoomData = { width, depth: 120, ceilingHeight: 96 };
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
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const fridge = result.placed.find(isRefrigerator)!;
      const wall = cabinetWall(fridge, r);
      const fridgeStart = wallRunOffset(fridge, wall, r);
      const fridgeEnd = fridgeStart + wallRunSpan(fridge, wall, r);
      const nearBay = result.placed.filter((item) => isFillerItem(item) && !isBridgeAreaFiller(item) && item.placement !== "wall"
        && cabinetWall(item, r) === wall && (() => {
          const s = wallRunOffset(item, wall, r);
          return s < fridgeEnd + 3 && s + wallRunSpan(item, wall, r) > fridgeStart - 3;
        })());
      // Tom, Dec 16 2026: the 1/2" inside the panel is now open clearance, so a board near the bay is the 1/2" outside the panel. Where a range
      // pins the run beyond the panel (the 147 in left-wall case) no board can be seated and the build names it, so none is required there.
      if (fridgeAt == null) expect(nearBay.length).toBeGreaterThan(0);
      for (const board of nearBay) expect(board.height, `${board.masterCode} at ${wallRunOffset(board, wall, r)}`).toBeLessThanOrEqual(34.5);
      // The 3D view draws from the same normalizer: still 34.5 there.
      for (const board of normalizeInstalledFillersToAdjacentCabinets(nearBay.length ? result.placed : [], r).filter((item) => nearBay.some((n) => n.uid === item.uid))) {
        expect(board.height).toBeLessThanOrEqual(34.5);
      }
    });
  }
});
