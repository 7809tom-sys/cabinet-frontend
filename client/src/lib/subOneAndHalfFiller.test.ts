import { describe, expect, it } from "vitest";
import { anchorWiggleLimitIn } from "./designerLayoutRules";
import { removeIllegalFillers } from "./fillerPlacementRule";
import { holdRefrigeratorPanelsOnWall } from "./autoDesignRefrigeratorBay";
import { fillGapsUnderOneAndAHalf } from "./subOneAndHalfFiller";
import { isFillerItem, wallPlacementAt, type PlacedCabinet, type RoomData } from "./design";
import { isSuppressedFiller, type DeletedFillerRecord } from "./deletedFillerMemory";

const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
const fillerStock = [{
  id: 3, masterCode: "BF3", description: '3" Base Filler', category: "Filler", subCategory: "Filler",
  width: "3", height: "34.5", depth: "24", catalogImageUrl: null,
}];

function box(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "width">, along: number, depth = 24): PlacedCabinet {
  const spot = wallPlacementAt(along, partial.width, depth, "top", room);
  return {
    cabinetId: 1, description: partial.masterCode, category: "Base", subCategory: "Base",
    placement: "base", height: 34.5, numberOfDoors: 1, numberOfDrawers: 0,
    ...partial, ...spot, depth, rotation: spot.rotation, wallId: spot.wallId, wallOffset: spot.wallOffset,
  } as PlacedCabinet;
}

describe("gaps under 1.5 inches", () => {
  it("does not slide the refrigerator to close a gap", () => {
    expect(anchorWiggleLimitIn("refrigerator")).toBe(0);
    expect(anchorWiggleLimitIn("sink")).toBeGreaterThan(0);
  });

  it("fills a gap under 1.5 inches between two cabinets and leaves a wider gap alone", () => {
    const placed = [
      box({ uid: "a", masterCode: "B24", width: 24 }, 0),
      box({ uid: "b", masterCode: "B24b", width: 24 }, 25),
      box({ uid: "c", masterCode: "B30", width: 30 }, 51),
    ];
    const result = fillGapsUnderOneAndAHalf({ placed, room, fillers: fillerStock, makeUid: () => "fill-1", styleId: 1 });
    const filler = result.placed.find((item) => item.uid === "fill-1");
    expect(filler?.width).toBeCloseTo(1, 2);
    expect(filler?.width).toBeLessThanOrEqual(3);
    expect(result.placed.find((item) => item.uid === "b")?.x).toBe(placed[1]!.x);
    expect(result.placed.some((item) => item.width === 2)).toBe(false);
  });

  it("fills a gap under 1.5 inches between a cabinet and a refrigerator panel without moving the refrigerator", () => {
    const cabinet = box({ uid: "cab", masterCode: "B24", width: 24 }, 0);
    const fridge = box({
      uid: "fridge", masterCode: "FRIDGE-36", width: 36, placement: "appliance", category: "Appliance",
    }, 25.75);
    const panel = box({
      uid: "panel", masterCode: "REP2496", width: 0.75, placement: "tall",
      refrigeratorAssemblyRole: "left-panel", refrigeratorAssemblyId: "fridge",
      customProfile: "refrigerator-end-panel",
    }, 25);
    const fridgeX = fridge.x;
    const result = fillGapsUnderOneAndAHalf({
      placed: [cabinet, panel, fridge], room, fillers: fillerStock, makeUid: () => "fill-panel", styleId: 1,
    });
    const filler = result.placed.find((item) => item.uid === "fill-panel");
    expect(filler?.width).toBeCloseTo(1, 2);
    expect(result.placed.find((item) => item.uid === "fridge")?.x).toBe(fridgeX);
    const kept = removeIllegalFillers({ placed: result.placed, room });
    expect(kept.placed.some((item) => item.uid === "fill-panel")).toBe(true);
  });

  it("holds a panel on the wall instead of sliding the refrigerator for a small overhang", () => {
    const spot = wallPlacementAt(143.5, 0.75, 24, "top", room);
    const panel = {
      uid: "panel", cabinetId: 1, masterCode: "REP2496", description: "panel", placement: "tall" as const,
      ...spot, width: 0.75, depth: 24, height: 96, rotation: spot.rotation,
      wallId: "top", wallOffset: 143.5, refrigeratorAssemblyRole: "right-panel" as const,
    } as PlacedCabinet;
    const held = holdRefrigeratorPanelsOnWall([panel], room);
    expect(held.additions[0]?.wallOffset).toBeCloseTo(143.25, 2);
    expect(held.note).toMatch(/not slid/i);
  });

  it("leaves a quarter-inch seam empty when that seam was declined", () => {
    const placed = [
      box({ uid: "a", masterCode: "ERB36", width: 36 }, 0, 36),
      box({ uid: "b", masterCode: "3DB18", width: 18 }, 36.25),
    ];
    const open = fillGapsUnderOneAndAHalf({
      placed, room, fillers: fillerStock, makeUid: () => "fill-1", styleId: 1, suppress: () => true,
    });
    expect(open.placed.some((item) => isFillerItem(item))).toBe(false);
    expect(open.placed).toHaveLength(placed.length);
  });

  it("does not put back a filler the person deleted from the same seam", () => {
    const placed = [
      box({ uid: "a", masterCode: "B24", width: 24 }, 0),
      box({ uid: "b", masterCode: "B18", width: 18 }, 24.25),
    ];
    const records: DeletedFillerRecord[] = [{ groupId: null, wallId: "top", layer: "base", start: 24, end: 24.25 }];
    const result = fillGapsUnderOneAndAHalf({
      placed,
      room,
      fillers: fillerStock,
      makeUid: () => "fill-back",
      styleId: 1,
      suppress: (draft) => isSuppressedFiller(draft, records, room),
    });
    expect(result.placed.some((item) => item.uid === "fill-back")).toBe(false);
  });

  it("uses the 24 inch run depth beside a 36 inch corner box", () => {
    const placed = [
      box({ uid: "a", masterCode: "ERB36", width: 36 }, 0, 36),
      box({ uid: "b", masterCode: "3DB18", width: 18 }, 36.75),
    ];
    const result = fillGapsUnderOneAndAHalf({ placed, room, fillers: fillerStock, makeUid: () => "fill-depth", styleId: 1 });
    const filler = result.placed.find((item) => item.uid === "fill-depth");
    expect(filler?.width).toBeCloseTo(0.75, 2);
    expect(filler?.depth).toBe(24);
    expect(filler?.depth).toBeLessThanOrEqual(24);
  });
});

describe("no sliver fillers under 1/2 inch (Tom, Dec 24 2026: why 1/4 filler)", () => {
  it("does not drop a 1/4 inch filler into a tiny seam between two base cabinets", () => {
    const placed = [
      box({ uid: "a", masterCode: "B21", width: 21 }, 0),
      box({ uid: "b", masterCode: "B24", width: 24 }, 21.25),
    ];
    const result = fillGapsUnderOneAndAHalf({ placed, room, fillers: fillerStock, makeUid: () => "sliver", styleId: 1 });
    expect(result.placed.some((item) => isFillerItem(item))).toBe(false);
    expect(result.placed).toHaveLength(2);
  });

  it("still fills a 1/2 inch seam and a 3/4 inch seam", () => {
    for (const gap of [0.5, 0.75]) {
      let n = 0;
      const placed = [
        box({ uid: "a", masterCode: "B21", width: 21 }, 0),
        box({ uid: "b", masterCode: "B24", width: 24 }, 21 + gap),
      ];
      const result = fillGapsUnderOneAndAHalf({ placed, room, fillers: fillerStock, makeUid: () => `seam-${gap}-${++n}`, styleId: 1 });
      const filler = result.placed.find((item) => isFillerItem(item));
      expect(filler?.width).toBeCloseTo(gap, 2);
    }
  });
});

describe("filler height beside a refrigerator end panel (Tom, Dec 10 2026: base filler only 34.5 in tall)", () => {
  const panelAt = (along: number, height = 84) => box({
    uid: "panel", masterCode: "REPV2496", width: 0.75, placement: "tall", height,
    refrigeratorAssemblyRole: "left-panel", refrigeratorAssemblyId: "fridge",
    customProfile: "refrigerator-end-panel",
  }, along);

  it("cuts a base filler between a base cabinet and the REPV panel to 34.5 in, not the panel height", () => {
    const cabinet = box({ uid: "cab", masterCode: "B12", width: 12 }, 0);
    const panel = panelAt(12.5);
    const fridge = box({ uid: "fridge", masterCode: "FRIDGE-36", width: 36, placement: "appliance", category: "Appliance", height: 70 }, 13.75);
    const result = fillGapsUnderOneAndAHalf({ placed: [cabinet, panel, fridge], room, fillers: fillerStock, makeUid: () => "fill-h", styleId: 1 });
    const filler = result.placed.find((item) => item.uid === "fill-h");
    expect(filler?.placement).toBe("base");
    expect(filler?.height).toBe(34.5);
    expect(filler?.mountBottom ?? 0).toBe(0);
    expect(result.skipped).toHaveLength(0);
  });

  // Tom, Dec 16 2026 (9:23 PM CT): the base row's 1/2" between the panel and the refrigerator is the refrigerator clearance and
  // stays OPEN, so the plan commit (default) leaves it. The measured build's mid-build passes still pass fillFridgeClearance.
  it("leaves the 1/2 in between the panel and the refrigerator open on the base row (the refrigerator clearance)", () => {
    const panel = panelAt(0);
    const fridge = box({ uid: "fridge", masterCode: "FRIDGE-36", width: 36, placement: "appliance", category: "Appliance", height: 70 }, 1.25);
    const result = fillGapsUnderOneAndAHalf({ placed: [panel, fridge], room, fillers: fillerStock, makeUid: () => "fill-seam", styleId: 1 });
    expect(result.placed.find((item) => item.uid === "fill-seam")).toBeUndefined();
    expect(result.skipped).toHaveLength(0);
  });

  it("mid-build (fillFridgeClearance) still cuts that 1/2 in board to 34.5 in; the build lifts it out as its last step", () => {
    const panel = panelAt(0);
    const fridge = box({ uid: "fridge", masterCode: "FRIDGE-36", width: 36, placement: "appliance", category: "Appliance", height: 70 }, 1.25);
    const boardSpot = wallPlacementAt(0.75, 0.5, 24, "top", room);
    const bridgeBoard = {
      uid: "board", cabinetId: 9, masterCode: "F342", description: "bridge board", category: "Filler", subCategory: "Filler",
      placement: "wall", ...boardSpot, width: 0.5, depth: 24, height: 24, mountBottom: 72, rotation: boardSpot.rotation,
      refrigeratorAssemblyRole: "bridge-left-filler", refrigeratorAssemblyId: "fridge",
    } as PlacedCabinet;
    const result = fillGapsUnderOneAndAHalf({ placed: [panel, fridge, bridgeBoard], room, fillers: fillerStock, makeUid: () => "fill-seam", styleId: 1, fillFridgeClearance: true });
    const filler = result.placed.find((item) => item.uid === "fill-seam");
    expect(filler).toBeTruthy();
    expect(filler?.height).toBe(34.5);
    expect(result.skipped).toHaveLength(0);
  });

  it("names a seam it cannot close instead of dropping it silently", () => {
    const cabinet = box({ uid: "cab", masterCode: "B12", width: 12 }, 0);
    const panel = panelAt(12.5);
    // Something already stands in the base slot (a stray box from the floor to 20 in).
    const blocker = box({ uid: "block", masterCode: "BLOCK", width: 0.5, placement: "wall", height: 20, mountBottom: 0 }, 12, 24);
    const result = fillGapsUnderOneAndAHalf({ placed: [cabinet, panel, blocker], room, fillers: fillerStock, makeUid: () => "fill-x", styleId: 1 });
    expect(result.placed.some((item) => item.uid === "fill-x")).toBe(false);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0]!.note).toMatch(/left open/);
    expect(result.notes.join(" ")).toMatch(/B12 and REPV2496/);
  });
});
