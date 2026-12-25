import { describe, expect, it } from "vitest";
import realCatalog from "./__fixtures__/autoDesignRealCatalog.json";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { runAutoDesignLayout } from "./autoDesignLayout";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import { cabinetWall, wallRunOffset, wallRunSpan, type DesignCabinet, type PlacedCabinet, type RoomData } from "./design";
import { fillGapsUnderOneAndAHalf } from "./subOneAndHalfFiller";
const REAL = realCatalog as any;
const STYLE = "330011";
const BASES = REAL[STYLE].base as DesignCabinet[];
const WALLS = REAL[STYLE].wall as DesignCabinet[];
const ACCESSORIES = REAL[STYLE].accessory as DesignCabinet[];
const FILLERS = ACCESSORIES.filter((row) => /filler/i.test(`${row.masterCode} ${row.description}`));
function appliance(code: string, width: number, depth: number, height: number): DesignCabinet {
  return { id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(width), depth: String(depth), height: String(height), placement: "appliance" } as DesignCabinet;
}

type Row = { code: string; start: number; end: number; placement: string };
function design(w: number, d: number, fc: number | null, openings: any[] = []) {
  const room = { width: w, depth: d, ceilingHeight: 96 } as RoomData;
  let uid = 0;
  const intake: any = { ...emptyAutoDesignIntake(), construction: "new", islandOrPeninsula: "none" };
  const res: any = runAutoDesignLayout({
    input: { layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: Math.round(w / 2) }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 3", centerOffsetIn: Math.round(w / 2) },
      refrigerator: fc == null ? null : { wallLabel: "Wall 2", centerOffsetIn: fc }, refrigeratorWidthIn: 36,
      dishwasherSide: "right", dishwasher: null, tallCabinets: null, intake } as AutoDesignInputs,
    room, openings, baseCatalog: BASES, wallCatalog: WALLS, fillers: FILLERS,
    appliancePalette: [appliance("RANGE-30", 30, 25, 36), appliance("FRIDGE-36", 36, 30, 70), appliance("DW-24", 24, 24, 34.5), appliance("MW-30", 30, 15, 16)],
    refrigeratorCaps: WALLS.filter((row) => Number(row.width) === 36 && Number(row.depth) >= 20),
    refrigeratorEndPanels: ACCESSORIES.filter((row) => /REPV|refrigerator end panel/i.test(`${row.masterCode} ${row.description}`)),
    panelCatalog: ACCESSORIES.filter((row) => /end panel|DWR|WEP|BEP/i.test(`${row.masterCode} ${row.description}`)),
    styleId: Number(STYLE), makeUid: () => `p-${++uid}`,
  });
  expect(res.ok).toBe(true);
  let c = 0;
  const placed: PlacedCabinet[] = fillGapsUnderOneAndAHalf({ placed: res.placed, room, fillers: FILLERS, makeUid: () => `commit-${++c}`, styleId: Number(STYLE) }).placed;
  const row = (wall: string, layers: string[]): Row[] => placed
    .filter((item) => layers.includes(item.placement) && cabinetWall(item, room) === wall)
    .map((item) => { const start = wallRunOffset(item, wall, room); return { code: item.masterCode, start, end: start + wallRunSpan(item, wall, room), placement: item.placement }; })
    .sort((a, b) => a.start - b.start);
  return { placed, room, row };
}
const isFiller = (code: string) => /^F\d|^BF|^WF/.test(code);

describe("AD-89: uppers match the bases, no mid-run filler, no 1/4 inch sliver (Tom, Dec 24 2026)", () => {
  it("a B42 pulled back from a dead 90° corner gets two W2130 uppers", () => {
    const { row } = design(120, 132, null);
    const b42 = row("right", ["base"]).find((r) => r.code === "B42");
    expect(b42).toBeTruthy();
    const over = row("right", ["wall"]).filter((r) => !isFiller(r.code) && r.start >= b42!.start - 0.3 && r.end <= b42!.end + 0.3);
    expect(over.map((r) => r.code)).toEqual(["W2130", "W2130"]);
    expect(over[0]!.start).toBeCloseTo(b42!.start, 1);
  });

  it("a B42 beside an AW flank and a B42 beside a blind corner leg both get two W2130 uppers", () => {
    const { row } = design(144, 120, null);
    for (const wall of ["top", "right"]) {
      const b42 = row(wall, ["base"]).find((r) => r.code === "B42");
      expect(b42, wall).toBeTruthy();
      const over = row(wall, ["wall"]).filter((r) => /^W21/.test(r.code) && r.start >= b42!.start - 0.3 && r.end <= b42!.end + 0.3);
      expect(over.map((r) => r.code), wall).toEqual(["W2130", "W2130"]);
    }
  });

  it("keeps the 3 inch window clearance beside a window instead of forcing two W21s", () => {
    // Window on the sink wall (top), starting 1" past where the plain plan's B42 ends.
    const plain = design(144, 120, null);
    const b42 = plain.row("top", ["base"]).find((r) => r.code === "B42")!;
    const winStart = b42.end + 1;
    const openings = [{ uid: "win", side: "top", kind: "window", offset: winStart, width: 30, sill: 42, height: 36 }];
    const withWindow = design(144, 120, null, openings);
    const uppers = withWindow.row("top", ["wall"]);
    for (const upper of uppers) {
      const hits = upper.end > winStart - 3 + 0.05 && upper.start < winStart + 30 + 3 - 0.05;
      expect(hits, upper.code + "@" + upper.start + "-" + upper.end + " enters the window clearance").toBe(false);
    }
    // A 42" base whose upper slot the clearance clips does not get two full W21s.
    for (const base of withWindow.row("top", ["base"]).filter((r) => r.code === "B42")) {
      const clipped = base.end > winStart - 3 + 0.05 && base.start < winStart + 33 - 0.05;
      if (!clipped) continue;
      const over = uppers.filter((r) => /^W21/.test(r.code) && r.start >= base.start - 0.3 && r.end <= base.end + 0.3);
      expect(over.length).toBeLessThan(2);
    }
  });

  it("leaves no filler mid-run between two standard base cabinets", () => {
    const { row } = design(120, 180, 90);
    const base = row("right", ["base", "appliance", "tall"]);
    for (let i = 1; i < base.length - 1; i += 1) {
      if (!isFiller(base[i]!.code)) continue;
      const plain = (r: Row) => /^(B|3DB)\d/.test(r.code);
      expect(plain(base[i - 1]!) && plain(base[i + 1]!), `${base[i - 1]!.code} | ${base[i]!.code} | ${base[i + 1]!.code}`).toBe(false);
    }
    const codes = base.map((r) => r.code);
    expect(codes.join(" ")).toContain("B30 B12");
  });

  it("the committed plan has no filler narrower than 1/2 inch", () => {
    for (const [w, d, fc] of [[120, 180, 90], [120, 120, 60], [138, 156, 78], [120, 132, null]] as const) {
      const { placed } = design(w, d, fc);
      for (const item of placed) {
        if (!isFiller(item.masterCode)) continue;
        expect(Number(item.width), `${item.masterCode} ${item.width} in ${w}x${d}`).toBeGreaterThanOrEqual(0.5 - 1e-6);
      }
    }
  });
});
