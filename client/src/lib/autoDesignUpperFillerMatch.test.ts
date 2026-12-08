import { describe, expect, it } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import type { AutoDesignInputs } from "./autoDesignAutoBuild";
import { matchUpperFillersToBaseFillers } from "./autoDesignUpperFillerMatch";
import {
  cabinetWall, elevationBox, isFillerItem, isPanelItem, wallPlacementAt, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening,
} from "./design";

// Tom, Dec 8 2026, 4:54 PM ET (t1169u "yes"): in the base row a narrow filler sits between two base cabinets and the
// upper row directly above that seam has NO filler: open wall between two uppers, near a corner / angled upper.
// Rule: a base filler gets a matching wall filler on the same seam; with no wall filler SKU the neighboring upper is
// widened to close the gap (real widths only); if neither works the review names it.
type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround?: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const PACK = (matrixCatalog as unknown as Record<string, Pack>)["510004"]!;
const WALL_ROWS = PACK.wall;
const WF = { id: 9001, masterCode: "WF330", description: "3 x 30 Wall Filler", category: "Filler", subCategory: "Filler", width: "3", height: "30", depth: "0.75" } as DesignCabinet;
const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;

const row = (width: number) => WALL_ROWS.find((r) => r.placement === "wall" && Math.abs(Number(r.width) - width) < 0.01 && /^W-?\d/.test(r.masterCode) && Math.abs(Number(r.height) - 30) < 0.6 && Number(r.depth) === 12)!;
const base = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}) => ({
  uid, masterCode: code, description: code, category: "Base", placement: "base", width, depth: 24, height: 34.5, ...wallPlacementAt(start, width, 24, "top", room), ...extra,
}) as PlacedCabinet;
const baseFiller = (uid: string, start: number, width: number) => base(uid, `FILL-${width}`, start, width, { category: "Filler", subCategory: "Filler", description: `${width} in filler` });
const upper = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}) => ({
  uid, masterCode: code, description: code, category: "Wall", placement: "wall", width, depth: 12, height: 30, mountBottom: 54, ...wallPlacementAt(start, width, 12, "top", room), ...extra,
}) as PlacedCabinet;
const run = (placed: PlacedCabinet[], fillers: DesignCabinet[], openings: WallOpening[] = []) => {
  let uid = 0;
  return matchUpperFillersToBaseFillers({ placed, room, wallIds: ["top", "right"], openings, heightIn: 30, wallCatalog: WALL_ROWS, fillerCatalog: fillers as never, styleId: 1, makeUid: () => `m-${++uid}` });
};
const topUppers = (placed: readonly PlacedCabinet[]) => placed.filter((p) => p.placement === "wall" && cabinetWall(p, room) === "top")
  .map((p) => { const start = wallRunOffset(p, "top", room); return { code: p.masterCode, start, end: start + wallRunSpan(p, "top", room), item: p }; }).sort((a, b) => a.start - b.start);
const layout = (placed: readonly PlacedCabinet[]) => topUppers(placed).map(({ code, start, end }) => `${code}@${start}-${end}`);

describe("matchUpperFillersToBaseFillers", () => {
  // B21 84-105, 3 in base filler 105-108, then a lazy Susan base 108-144 under a diagonal corner upper at 108-132.
  const lazySusan = () => [
    base("b21", "3DB21", 84, 21), baseFiller("bf", 105, 3),
    base("ls", "LSB36", 108, 36, { description: "36 in Lazy Susan corner base", cornerType: "lazy-susan" } as Partial<PlacedCabinet>),
    upper("u21", row(21).masterCode, 84, 21),
    upper("dcw", "DCW2430", 108, 24, { description: "Diagonal corner wall cabinet", cornerType: "diagonal" } as Partial<PlacedCabinet>),
  ];

  it("corner / lazy Susan: a 3 in base filler beside the lazy Susan gets one wall filler on the same seam under the open gap", () => {
    const result = run(lazySusan(), [WF]);
    const fillers = topUppers(result.placed).filter((entry) => isFillerItem(entry.item));
    expect(fillers.map(({ code, start, end }) => [code, start, end])).toEqual([["WF330", 105, 108]]);
    expect(fillers[0]!.item.cabinetId).toBe(9001);
    expect(result.notes.join(" ")).toMatch(/same seam/);
    // nothing else moved
    expect(layout(result.placed).filter((entry) => !entry.startsWith("WF330"))).toEqual([`${row(21).masterCode}@84-105`, "DCW2430@108-132"]);
  });

  it("no wall filler SKU: the neighboring plain upper is widened to the stock width that closes the gap (the corner upper is never touched)", () => {
    const result = run(lazySusan(), []);
    const row24 = row(24);
    expect(layout(result.placed)).toEqual([`${row24.masterCode}@84-108`, "DCW2430@108-132"]);
    expect(result.notes.join(" ")).toMatch(/widened to/);
    expect(result.findings).toEqual([]);
  });

  it("no wall filler SKU and no width that closes the gap exactly: nothing moves and the design review names the bare wall", () => {
    const placed = [base("b", "3DB21", 84, 21), baseFiller("bf", 105, 1.75), base("b2", "B12", 106.75, 12),
      upper("u21", row(21).masterCode, 84, 21), upper("u12", row(12).masterCode, 106.75, 12)];
    placed.splice(0, placed.length, ...placed.map((p) => p));
    const result = run(placed, []);
    expect(layout(result.placed)).toEqual(layout(placed));
    expect(result.findings.map((finding) => finding.code)).toEqual(["upper-filler-missing"]);
  });

  it("does not double-fill: a wall filler (or any piece) already over the base filler leaves it alone", () => {
    const placed = [...lazySusan(), upper("wf", "WF330", 105, 3, { category: "Filler", subCategory: "Filler", description: "3 in filler" })];
    const result = run(placed, [WF]);
    expect(result.placed).toHaveLength(placed.length);
    expect(result.notes).toEqual([]);
  });

  it("skips a spot with no upper on one side, a window's 3 in clearance, and the range bridge group's own gap", () => {
    // no upper after the filler (an open wall run, e.g. a window or nothing hung there)
    const noRight = [base("b", "3DB21", 84, 21), baseFiller("bf", 105, 3), upper("u21", row(21).masterCode, 84, 21)];
    expect(run(noRight, [WF]).placed).toHaveLength(noRight.length);
    // window clearance over the seam (a window on the top wall at 100-140)
    const window = { uid: "w", kind: "window", label: "Window", side: "top", offset: 100, width: 40, height: 36, sill: 42 } as WallOpening;
    expect(run(lazySusan(), [WF], [window]).placed).toHaveLength(lazySusan().length);
    // a gap beside the over-range microwave bridge is widenUppersBesideBridge's job
    const bridge = [base("r", "RANGE-30", 54, 30, { placement: "appliance", depth: 25 }), baseFiller("bf", 84, 3), base("b", "3DB21", 87, 21),
      upper("mw", "MW-30", 54, 30, { placement: "appliance", depth: 15, height: 16 }), upper("br", "W3012", 54, 30, { height: 12, mountBottom: 72 }),
      upper("u21", row(21).masterCode, 87, 21)];
    expect(run(bridge, [WF]).placed).toHaveLength(bridge.length);
  });

  it("never covers over a tall cabinet or the refrigerator bay: their own upper is not a bare gap", () => {
    const tall = { uid: "tall", masterCode: "TALL", description: "tall", category: "Tall", placement: "tall", width: 24, depth: 24, height: 84, ...wallPlacementAt(104, 6, 24, "top", room) } as PlacedCabinet;
    const placed = [...lazySusan(), tall];
    expect(run(placed, [WF]).placed).toHaveLength(placed.length);
  });
});

describe("Auto Design end to end (Tom, Dec 8 2026): a base filler never has bare wall above it without a review finding", () => {
  const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;
  const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70), appliance("MW-30", 30, 15, 16)];
  const WINDOW = { uid: "win", kind: "window", label: "Window", side: "right", offset: 48, width: 36, height: 36, sill: 42 } as WallOpening;
  function build(width: number, fillers: DesignCabinet[]) {
    const r = { width, depth: 120, ceilingHeight: 96 } as RoomData;
    let uid = 0;
    const input = {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 2", centerOffsetIn: 66 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      dishwasher: { wallLabel: "Wall 2", centerOffsetIn: 96 }, dishwasherSide: "right", skipDishwasher: false,
      stove: { wallLabel: "Wall 1", centerOffsetIn: 60 }, overRangeAnswer: "microwave-bridge",
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 }, refrigeratorWidthIn: 36,
      refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above", sinkWindowCenter: null,
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new" },
    } as unknown as AutoDesignInputs;
    const result = runAutoDesignLayout({
      input, room: r, openings: [WINDOW], baseCatalog: PACK.base, wallCatalog: PACK.wall, fillers: [...PACK.accessory, ...fillers],
      appliancePalette: PALETTE, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(PACK.wall, PACK.surround?.deepAbove ?? []),
      refrigeratorEndPanels: PACK.surround?.endPanels ?? [], panelCatalog: [...PACK.accessory, ...(PACK.surround?.endPanels ?? [])],
      styleId: 510004, makeUid: () => `uf-${++uid}`,
    });
    if (!result.ok) throw new Error(result.message);
    return { result, r };
  }
  const bareOverBaseFillers = (placed: readonly PlacedCabinet[], r: RoomData) => {
    const out: string[] = [];
    for (const wall of ["top", "right"]) {
      const on = placed.filter((p) => cabinetWall(p, r) === wall).map((p) => ({ p, s: wallRunOffset(p, wall, r), e: wallRunOffset(p, wall, r) + wallRunSpan(p, wall, r) }));
      const hangs = (p: PlacedCabinet) => p.placement === "wall" || p.placement === "tall" || (p.placement === "appliance" && elevationBox(p, r).bottom > 40) || (isPanelItem(p) && Number(p.height) > 40);
      const ups = on.filter((x) => hangs(x.p));
      for (const f of on.filter((x) => x.p.placement === "base" && isFillerItem(x.p) && !isPanelItem(x.p))) {
        const mid = (f.s + f.e) / 2;
        if (ups.some((u) => u.s <= mid && u.e >= mid)) continue;
        const left = ups.filter((u) => u.e <= mid).sort((a, b) => b.e - a.e)[0];
        const right = ups.filter((u) => u.s >= mid).sort((a, b) => a.s - b.s)[0];
        if (left && right && right.s - left.e <= 6) out.push(`${wall} ${f.p.masterCode}@${f.s}-${f.e} bare ${left.e}-${right.s}`);
      }
    }
    return out;
  };

  it("168 in back wall, a line with no wall filler SKU: the 1 3/4 in base filler beside the corner run is named in the review (nothing invented)", () => {
    const { result, r } = build(168, []);
    const bare = bareOverBaseFillers(result.placed, r);
    expect(bare.length, bare.join("; ")).toBeGreaterThan(0); // 1.75 in cannot be covered by any stock width: it stays open ...
    expect(result.reviewFindings.some((finding) => finding.code === "upper-filler-missing"), JSON.stringify(result.reviewFindings.map((f) => f.code))).toBe(true); // ... but never silently
    expect(result.placed.filter((p) => p.placement === "wall" && isFillerItem(p) && Number(p.cabinetId) === 0 && !/^FILL-/.test(p.masterCode))).toEqual([]);
  });

  it("with a wall filler SKU in the line, no base filler is left with bare wall above it on the back or side wall", () => {
    for (const width of [132, 144, 156, 168]) {
      const { result, r } = build(width, [WF]);
      expect(bareOverBaseFillers(result.placed, r), `width ${width}`).toEqual([]);
    }
  });
});
