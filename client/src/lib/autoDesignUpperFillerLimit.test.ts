/**
 * Tom, Dec 10 2026: no upper filler over 1 1/2 in because the vendor sells no wall cabinet at a
 * base's width (no W42 over a B42 left a W3636 and a 5 1/4 in upper filler). Auto Design picks a
 * different base/wall configuration from widths the line stocks in both, using real SKUs only;
 * with none, the plan is kept and the design review says so.
 */
import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import { enforceUpperFillerLimit, UPPER_FILLER_LIMIT_IN } from "./autoDesignUpperFillerLimit";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { autoDesignDefaultCenters } from "./autoDesignDefaultCenters";
import { appliancesForRoom, applianceAsDesignCabinet, cabinetWall, isFillerItem, wallPlacementAt, wallRunOffset, wallRunSpan, type DesignCabinet, type PlacedCabinet, type RoomData } from "./design";

const pack = aero as unknown as { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
// The test line: Aero Solstice without its 21 in wall cabinets, so a B42 on a 36 in program has no
// matching uppers (Rule 1 wants two 21s; the line sells no 42 wide upper either).
const wallNo21 = pack.wall.filter((row) => !/^W21\d\d$/.test(row.masterCode));

function piece(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "width">, along: number): PlacedCabinet {
  const wall = partial.placement === "wall";
  const depth = wall ? 12 : 24;
  const spot = wallPlacementAt(along, partial.width, depth, "top", room);
  return {
    cabinetId: 1, description: partial.masterCode, category: wall ? "Wall" : "Base", subCategory: wall ? "Wall" : "Base",
    placement: "base", height: 34.5, numberOfDoors: 2, numberOfDrawers: 0,
    ...partial, ...spot, depth, rotation: spot.rotation, wallId: spot.wallId, wallOffset: spot.wallOffset,
  } as PlacedCabinet;
}
const b42 = () => piece({ uid: "b42", masterCode: "B42", width: 42 }, 30);
const w3636 = () => piece({ uid: "w36", masterCode: "W3636", width: 36, placement: "wall", height: 36, mountBottom: 48 }, 30);
const upperFiller = () => piece({ uid: "f", masterCode: "F342", width: 5.25, placement: "wall", height: 36, mountBottom: 48, category: "Filler", subCategory: "Filler", numberOfDoors: 0 }, 66);

describe("enforceUpperFillerLimit", () => {
  let n = 0;
  const run = (placed: PlacedCabinet[], wallCatalog = wallNo21, baseCatalog = pack.base) => enforceUpperFillerLimit({
    placed, room, baseCatalog, wallCatalog, heightIn: 36, styleId: 390019, makeUid: () => `x-${++n}`,
  });
  const along = (item: PlacedCabinet) => wallRunOffset(item, "top", room);

  it("turns a B42 under a W3636 and a 5 1/4 in upper filler into B24 + B18 under W2436 + W1836", () => {
    const out = run([b42(), w3636(), upperFiller()]);
    const bases = out.placed.filter((item) => item.placement === "base").sort((a, b) => along(a) - along(b));
    const uppers = out.placed.filter((item) => item.placement === "wall").sort((a, b) => along(a) - along(b));
    expect(bases.map((item) => item.masterCode)).toEqual(["B24", "B18"]);
    expect(uppers.map((item) => item.masterCode)).toEqual(["W2436", "W1836"]);
    expect(bases.map(along)).toEqual([30, 54]);
    expect(uppers.map(along)).toEqual([30, 54]);
    expect(uppers.every((item) => item.mountBottom === 48)).toBe(true);
    // Real catalog rows only.
    for (const item of [...bases, ...uppers]) {
      const source = [...pack.base, ...pack.wall].find((row) => row.masterCode === item.masterCode);
      expect(source?.id).toBe(item.cabinetId);
    }
    expect(out.placed.some((item) => item.masterCode === "F342")).toBe(false);
    expect(out.findings).toEqual([]);
    expect(out.notes[0]).toMatch(/B42 became B24 \+ B18 under W2436 \+ W1836/);
  });

  it("leaves a base the line can match alone", () => {
    const placed = [b42(), w3636(), upperFiller()];
    const out = run(placed, pack.wall);
    expect(out.placed).toEqual(placed);
    expect(out.findings).toEqual([]);
  });

  it("keeps the plan and adds a design-review finding when no stocked configuration exists", () => {
    // Only 36 in wide uppers in this line: no pair of base widths has matching uppers.
    const only36 = wallNo21.filter((row) => !/^W\d\d36$/.test(row.masterCode) || row.masterCode === "W3636");
    const placed = [b42(), w3636(), upperFiller()];
    const out = run(placed, only36);
    expect(out.placed).toEqual(placed);
    expect(out.findings).toHaveLength(1);
    expect(out.findings[0]!.code).toBe("upper-filler-over-limit");
    expect(out.findings[0]!.severity).toBe("warning");
  });

  it("does nothing when the leftover over the base is 1 1/2 in or less", () => {
    const placed = [
      piece({ uid: "b", masterCode: "B42", width: 42 }, 30),
      piece({ uid: "w", masterCode: "W3636", width: 36, placement: "wall", height: 36, mountBottom: 48 }, 30),
      piece({ uid: "w2", masterCode: "W0936", width: 4.5, placement: "wall", height: 36, mountBottom: 48 }, 66),
    ];
    expect(run(placed).placed).toEqual(placed);
  });
});

function buildNo21(width: number) {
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
          layoutType: "single-wall", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 36,
          sink: centers.sink, sinkBaseWidthIn: 36, sinkBaseKind: "regular", stove: centers.stove!, dishwasherSide: "right",
          skipDishwasher: false, refrigerator: centers.refrigerator, refrigeratorWidthIn: 36, overRangeAnswer: "microwave-bridge",
          tallCabinets: [], kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
          intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: [], islandOrPeninsula: "none", canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true } },
        } as never,
        room: r, openings: [], baseCatalog: pack.base, wallCatalog: wallNo21, fillers: pack.accessory,
        appliancePalette: appliancesForRoom("kitchen").map(applianceAsDesignCabinet),
        refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
        refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: [],
        panelCatalog: [...pack.accessory, ...(pack.surround?.endPanels ?? [])], styleId: 390019, makeUid: () => `h-${++uid}`,
      });
  if (!result.ok) throw new Error("build failed");
  return { result, r };
}


describe("Auto Design: a plain base the line cannot match never hides an upper filler over 1 1/2 in", () => {
  for (const width of [156, 160, 166]) {
    it(`single wall ${width} in, 36 in uppers, no 21 in uppers in the line`, () => {
      const { result, r } = buildNo21(width);
      for (const base of result.placed.filter((item) => item.placement === "base" && /^B-?\d+$/.test(item.masterCode))) {
        const wall = cabinetWall(base, r);
        const s = wallRunOffset(base, wall, r);
        const e = s + wallRunSpan(base, wall, r);
        const matched = wallNo21.some((row) => /^W\d/.test(row.masterCode) && Math.abs(Number(row.width) - (e - s)) < 0.05 && Math.abs(Number(row.height) - 36) < 0.5);
        if (matched) continue;
        const uppers = result.placed.filter((item) => item.placement === "wall" && !isFillerItem(item) && cabinetWall(item, r) === wall
          && wallRunOffset(item, wall, r) < e - 0.05 && wallRunOffset(item, wall, r) + wallRunSpan(item, wall, r) > s + 0.05);
        if (!uppers.length) continue;
        const cover = uppers.reduce((sum, item) => sum + Math.max(0, Math.min(e, wallRunOffset(item, wall, r) + wallRunSpan(item, wall, r)) - Math.max(s, wallRunOffset(item, wall, r))), 0);
        if (e - s - cover <= UPPER_FILLER_LIMIT_IN + 0.05) continue;
        // Kept only with a named design-review finding on that base.
        expect(result.reviewFindings.some((finding) => finding.code === "upper-filler-over-limit" && finding.cabinetUid === base.uid), `${base.masterCode} at ${s}`).toBe(true);
      }
    });
  }
});
