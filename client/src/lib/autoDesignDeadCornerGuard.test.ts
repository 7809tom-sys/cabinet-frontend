/**
 * AD-86 (Tom, Dec 24 2026): an inside 90° corner with no corner base keeps its 24″ square empty.
 * Both legs stop 27″ from the corner with the line's own 3″ base filler, so doors never collide.
 * Tier 1: no cabinet that does not belong in a corner is ever left inside the corner square,
 * even with bad or tight user measurements.
 */
import { describe, expect, it } from "vitest";
import realCatalog from "./__fixtures__/autoDesignRealCatalog.json";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { runAutoDesignLayout } from "./autoDesignLayout";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import {
  cabinetWall, isCornerCabinet, isFillerItem, wallRunFrame, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData,
} from "./design";

type Pack = { base: unknown[]; wall: unknown[]; accessory: unknown[] };
const REAL = realCatalog as unknown as Record<string, Pack>;
const STYLE = "330011";
const BASES = REAL[STYLE]!.base as DesignCabinet[];
const WALLS = REAL[STYLE]!.wall as DesignCabinet[];
const ACCESSORIES = REAL[STYLE]!.accessory as DesignCabinet[];
const FILLERS = ACCESSORIES.filter((row) => /filler/i.test(`${row.masterCode} ${row.description}`));

function appliance(code: string, width: number, depth: number, height: number): DesignCabinet {
  return { id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(width), depth: String(depth), height: String(height), placement: "appliance" } as DesignCabinet;
}

type Opts = { fridgeCenter?: number | null; peninsula?: boolean; sinkCenter?: number; stoveCenter?: number; fridgeWall?: string; budget?: boolean };

function run(room: RoomData, opts: Opts = {}) {
  let uid = 0;
  const intake: any = {
    ...emptyAutoDesignIntake(), construction: "new",
    islandOrPeninsula: opts.peninsula ? "peninsula" : "none", peninsulaSide: opts.peninsula ? "right" : null,
    ...(opts.budget ? { preferences: [...((emptyAutoDesignIntake() as any).preferences ?? []), "budget-friendly"] } : {}),
  };
  return runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: opts.sinkCenter ?? Math.round(room.width / 2) }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 3", centerOffsetIn: opts.stoveCenter ?? Math.round(room.width / 2) },
      refrigerator: opts.fridgeCenter == null ? null : { wallLabel: opts.fridgeWall ?? "Wall 2", centerOffsetIn: opts.fridgeCenter },
      refrigeratorWidthIn: 36,
      dishwasherSide: "right", dishwasher: null, tallCabinets: null,
      intake,
    } as AutoDesignInputs,
    room, openings: [],
    baseCatalog: BASES, wallCatalog: WALLS, fillers: FILLERS,
    appliancePalette: [appliance("RANGE-30", 30, 25, 36), appliance("FRIDGE-36", 36, 30, 70), appliance("DW-24", 24, 24, 34.5), appliance("MW-30", 30, 15, 16)],
    refrigeratorCaps: WALLS.filter((row) => Number(row.width) === 36 && Number(row.depth) >= 20),
    refrigeratorEndPanels: ACCESSORIES.filter((row) => /REPV|refrigerator end panel/i.test(`${row.masterCode} ${row.description}`)),
    panelCatalog: ACCESSORIES.filter((row) => /end panel|DWR|WEP|BEP/i.test(`${row.masterCode} ${row.description}`)),
    styleId: Number(STYLE), makeUid: () => `p-${++uid}`,
  }) as any;
}

type Leg = { wallId: string; atStart: boolean };

function floorOn(placed: PlacedCabinet[], wallId: string, room: RoomData) {
  return placed
    .filter((p) => p.placement !== "wall" && cabinetWall(p, room) === wallId)
    .map((p) => { const start = wallRunOffset(p, wallId, room); return { item: p, start, end: start + wallRunSpan(p, wallId, room) }; });
}

function fromCorner(leg: Leg, room: RoomData, s: { start: number; end: number }) {
  const frame = wallRunFrame(leg.wallId, room)!;
  return leg.atStart ? { near: s.start - frame.runStart, far: s.end - frame.runStart } : { near: frame.runEnd - s.end, far: frame.runEnd - s.start };
}

function isCorner(p: PlacedCabinet) {
  return isCornerCabinet(p.masterCode, p.description ?? undefined, p.cornerType);
}

/** Every floor piece that is not a corner cabinet stays out of the 24″ square of each inside corner of the U. */
function nonCornerIntrusions(result: any, room: RoomData): string[] {
  const legs: Leg[] = [
    { wallId: "top", atStart: false }, { wallId: "right", atStart: true },
    { wallId: "bottom", atStart: false }, { wallId: "right", atStart: false },
  ];
  const out: string[] = [];
  for (const leg of legs) {
    for (const s of floorOn(result.placed, leg.wallId, room)) {
      if (isCorner(s.item)) continue;
      // A corner cabinet on the perpendicular leg projects onto this wall; skip pieces that are corner cabinets anywhere.
      const d = fromCorner(leg, room, s);
      if (d.near < 24 - 0.06 && d.far > 0.06) out.push(`${leg.wallId} ${s.item.masterCode}@${s.start}-${s.end}`);
    }
  }
  return out;
}

const room132 = { width: 132, depth: 120, ceilingHeight: 96 } as RoomData;

describe("AD-86 dead 90° corner guard", () => {
  it("U-shape top-right corner with no corner base (DCW2430 above): the right leg is pulled back to 27″ and gets a 3″ filler", () => {
    const res = run(room132, { fridgeCenter: null });
    expect(res.ok).toBe(true);
    const right = floorOn(res.placed, "right", room132);
    const bases = right.filter((s) => s.item.placement === "base" && !isFillerItem(s.item));
    expect(bases.length).toBeGreaterThan(0);
    for (const b of bases) expect(b.start).toBeGreaterThanOrEqual(27 - 0.06);
    const filler = right.find((s) => isFillerItem(s.item) && Math.abs(s.start - 24) <= 0.06 && Math.abs(s.end - 27) <= 0.06);
    expect(filler, JSON.stringify(right.map((s) => `${s.item.masterCode}@${s.start}-${s.end}`))).toBeTruthy();
    expect(Number(filler!.item.width)).toBeCloseTo(3, 2);
    expect(nonCornerIntrusions(res, room132)).toEqual([]);
  });

  it("when the dishwasher sits 24″ from that corner and cannot move, the review says so in plain language", () => {
    const res = run(room132, { fridgeCenter: null });
    const top = floorOn(res.placed, "top", room132);
    const dw = top.find((s) => /DW/.test(s.item.masterCode) && s.item.placement === "appliance");
    expect(dw).toBeTruthy();
    // The dishwasher ends at the 24″ square edge: it is not inside the square, but the 3″ filler cannot fit beside it.
    expect(132 - dw!.end).toBeGreaterThanOrEqual(24 - 0.06);
    const text = [...(res.warnings ?? []), ...(res.reviewFindings ?? []).map((f: any) => f.title)].join("\n");
    expect(text).toMatch(/Cannot put dishwasher in a corner — my suggestion is/);
  });

  it("Tier 1: bad or tight user measurements never leave a non-corner cabinet inside a 90° corner square", () => {
    const cases: Array<[RoomData, Opts]> = [
      [room132, { fridgeCenter: null, sinkCenter: 118 }],
      [room132, { fridgeCenter: null, sinkCenter: 14 }],
      [{ width: 132, depth: 132, ceilingHeight: 96 } as RoomData, { fridgeCenter: 66, peninsula: true }],
      [{ width: 120, depth: 120, ceilingHeight: 96 } as RoomData, { fridgeCenter: 60, sinkCenter: 100 }],
      [{ width: 144, depth: 126, ceilingHeight: 96 } as RoomData, { fridgeCenter: 30, stoveCenter: 130 }],
      [{ width: 150, depth: 120, ceilingHeight: 96 } as RoomData, { fridgeCenter: 120, peninsula: true, sinkCenter: 130 }],
    ];
    for (const [room, opts] of cases) {
      const res = run(room, opts);
      if (!res.ok) continue;
      expect(nonCornerIntrusions(res, room), `${room.width}x${room.depth} ${JSON.stringify(opts)}`).toEqual([]);
    }
  });
});
