/**
 * Tom, Dec 20 2026 (chat): "still has a filler missing next to the corner cabinet" / "i requested a blind
 * corner base, FILLER MUST PUT IN THE GAP".
 *
 * 144 x 120 L kitchen, fridge and range on Wall 1, sink + dishwasher on Wall 2, lazy Susan ERB36 in the
 * corner. The ERB36 is 36 x 36, so its face on Wall 1 sits 36 in from the corner. The range flank left
 * 1.75 in between 3DB24 (ends 106.25) and that face (108), and the exposed-end check only knew a
 * 24 + 3.5 = 27.5 in corner square, so it called the corner end "open" and dropped the filler.
 */
import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import l9 from "./__fixtures__/live390009.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { CORNER_GAP_FILLER_REASON_PREFIX, fillersOnExposedEnds, runSideIsLegalEnd } from "./autoDesignExposedFillerEnds";
import { fillersTouchingRangeAssembly } from "./autoDesignRangeRunGuard";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  cabinetWall,
  countertopSurfaces,
  isFillerItem,
  normalizeInstalledFillersToAdjacentCabinets,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; tall?: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };

function build(packIn: Pack, prefs: string[], stoveC: number) {
  const pack = structuredClone(packIn);
  const room = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 1", centerOffsetIn: stoveC },
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 21 }, refrigeratorWidthIn: 36,
      dishwasherSide: "right", skipDishwasher: false, tallCabinets: null, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: prefs, islandOrPeninsula: "none" },
    } as never,
    room, openings: [],
    baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: pack.surround?.endPanels ?? [], tallCatalog: pack.tall ?? [], panelCatalog: pack.accessory,
    makeUid: () => "u-" + ++uid,
  } as never) as any;
  if (!result.ok) throw new Error(result.message);
  return { result, room, placed: normalizeInstalledFillersToAdjacentCabinets(result.placed, room) as PlacedCabinet[] };
}

const span = (item: PlacedCabinet, wall: string, room: RoomData) => {
  const start = wallRunOffset(item, wall, room);
  return { start, end: start + wallRunSpan(item, wall, room) };
};

/** Along-wall coverage of the counter on the top wall (top wall runs along x). */
function topCoverage(placed: readonly PlacedCabinet[], room: RoomData): Array<[number, number]> {
  return countertopSurfaces(placed as PlacedCabinet[], room)
    .filter((s: any) => s.y <= 0.5 && s.width > s.depth - 0.01)
    .map((s: any) => [s.x, s.x + s.width] as [number, number])
    .sort((a, b) => a[0] - b[0]);
}

describe("Auto Design: filler in the gap beside a 36 in lazy Susan corner (Tom, Dec 20 2026)", () => {
  for (const [label, pack] of [["Aero", aero], ["l9", l9]] as const) {
    for (const stoveC of [66, 72]) {
      it(label + ", range center " + stoveC + ": the gap between the drawer base and ERB36 gets its filler", () => {
        const { room, placed, result } = build(pack as unknown as Pack, ["lazy-susan"], stoveC);
        const corner = placed.find((p) => p.masterCode === "ERB36");
        expect(corner, "ERB36 seated").toBeTruthy();
        const face = span(corner!, "top", room).start; // 108: the ERB36 reaches 36 in along Wall 1
        const bases = placed.filter((p) => !p.islandFace && cabinetWall(p, room) === "top" && p.placement === "base")
          .map((p) => ({ p, ...span(p, "top", room) }))
          .filter((b) => b.end <= face + 0.05)
          .sort((a, b) => a.start - b.start);
        const last = bases[bases.length - 1]!;
        expect(isFillerItem(last.p), "last base piece before the ERB36 face is the filler, got " + last.p.masterCode).toBe(true);
        expect(Math.abs(last.end - face)).toBeLessThanOrEqual(0.1);
        const before = bases[bases.length - 2]!;
        expect(Math.abs(before.end - last.start)).toBeLessThanOrEqual(0.1);
        expect(last.start - before.start).toBeGreaterThan(0); // sanity
        // No filler beside the range, and no filler on an exposed end.
        expect(fillersTouchingRangeAssembly(placed, room).filter((f) => f.placement === "base")).toEqual([]);
        expect(fillersOnExposedEnds(placed, room, result.openings)).toEqual([]);
      });
    }

    it(label + ": the countertop over the drawer base, the corner filler and ERB36 is continuous", () => {
      const { room, placed } = build(pack as unknown as Pack, ["lazy-susan"], 66);
      const corner = placed.find((p) => p.masterCode === "ERB36")!;
      const face = span(corner, "top", room).start;
      const drawer = placed.find((p) => p.masterCode === "3DB24" && cabinetWall(p, room) === "top")!;
      const drawerSpan = span(drawer, "top", room);
      expect(face - drawerSpan.end).toBeGreaterThan(0.5); // there was a gap to close
      const cover = topCoverage(placed, room);
      // One counter piece runs from the drawer base across the filler to the ERB36 face, and the corner
      // counter starts at that face.
      expect(cover.some(([a, b]) => a <= drawerSpan.start + 0.05 && b >= face - 0.05), JSON.stringify(cover)).toBe(true);
      const cornerTop = countertopSurfaces(placed as PlacedCabinet[], room).some((s: any) => Math.abs(s.x - face) <= 0.05 && s.y <= 0.5);
      expect(cornerTop).toBe(true);
    });
  }

  it("a requested blind corner still seats BBC36 (preference reaches the layout engine)", () => {
    const { placed } = build(aero as unknown as Pack, ["blind-corner"], 66);
    expect(placed.some((p) => p.masterCode === "BBC36")).toBe(true);
    expect(placed.some((p) => p.masterCode === "ERB36")).toBe(false);
  });
});

describe("Auto Design: truly exposed ends still get no filler", () => {
  const ROOM = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
  const base = (uid: string, code: string, wall: "top" | "right", along: number, width: number, depth = 24, filler = false): PlacedCabinet => ({
    uid, masterCode: code, description: filler ? "Filler" : code + " base cabinet", category: filler ? "Filler" : "Base", subCategory: filler ? "Filler" : "Base",
    placement: "base", ...wallPlacementAt(along, width, depth, wall, ROOM), width, depth, height: 34.5, styleId: 1,
  } as PlacedCabinet);

  it("filler at a run end that stops short of the ERB36 face (open strip before the corner) is exposed", () => {
    const erb = { ...base("erb", "ERB36", "right", 0, 36, 36), description: "36\" Easy Reach Base Cabinet with Lazy Susan" } as PlacedCabinet;
    // ERB36 face on the top wall is at 108. A run that ends at 100 leaves 8 in of open floor before it.
    const cab = base("b", "3DB24", "top", 74.5, 24);
    const filler = base("f", "F342", "top", 98.5, 1.5, 24, true);
    const placed = [erb, cab, filler];
    expect(runSideIsLegalEnd(filler, "end", placed, ROOM, [])).toBe(false);
    expect(fillersOnExposedEnds(placed, ROOM, []).map((h) => h.filler.uid)).toContain("f");
  });

  it("filler at a run end that stops short of the wall with no corner cabinet is exposed", () => {
    const cab = base("b", "B24", "top", 100, 24);
    const filler = base("f", "F342", "top", 124, 3, 24, true);
    const next = base("n", "B18", "right", 30, 18);
    const placed = [cab, filler, next];
    expect(runSideIsLegalEnd(filler, "end", placed, ROOM, [])).toBe(false);
  });

  it("the filler seated in the gap against the ERB36 face is not reported as an exposed-end filler", () => {
    const erb = { ...base("erb", "ERB36", "right", 0, 36, 36), description: "36 in Easy Reach Base Cabinet with Lazy Susan" } as PlacedCabinet;
    const cab = base("b", "3DB24", "top", 82.25, 24);
    const filler = { ...base("f", "F342", "top", 106.25, 1.75, 24, true), autoPlacedReason: CORNER_GAP_FILLER_REASON_PREFIX + ": FILLER MUST PUT IN THE GAP): the 1.75 in between 3DB24 and ERB36." } as PlacedCabinet;
    expect(fillersOnExposedEnds([erb, cab, filler], ROOM, [])).toEqual([]);
    // The same board without that seat is still judged: it is reported.
    const plain = base("f", "F342", "top", 106.25, 1.75, 24, true);
    expect(fillersOnExposedEnds([erb, cab, plain], ROOM, []).map((h) => h.filler.uid)).toContain("f");
  });
});
