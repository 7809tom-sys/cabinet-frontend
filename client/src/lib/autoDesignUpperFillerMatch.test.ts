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

  // Tom, Dec 8 2026, 7:50 PM ET (t1170u): "the cabinet line is irrelevant": with no wall filler SKU the upper still mirrors
  // the base filler, with the base row's unpriced FILL-x placeholder (same width, same seam), not a widened neighbor.
  it("no wall filler SKU: an unpriced FILL-3 placeholder mirrors the base filler on the same seam (the corner upper is never touched)", () => {
    const result = run(lazySusan(), []);
    expect(layout(result.placed)).toEqual([`${row(21).masterCode}@84-105`, "FILL-3@105-108", "DCW2430@108-132"]);
    const placeholder = topUppers(result.placed).find((entry) => entry.code === "FILL-3")!.item;
    expect(placeholder.cabinetId).toBe(0);
    expect(isFillerItem(placeholder)).toBe(true);
    expect(placeholder.description).toMatch(/unpriced placeholder/);
    expect(result.findings.map((finding) => finding.code)).toEqual(["filler-sku-missing"]);
  });

  it("no wall filler SKU and no stock width that closes the gap: a FILL-1.75 placeholder, never bare wall", () => {
    const placed = [base("b", "3DB21", 84, 21), baseFiller("bf", 105, 1.75), base("b2", "B12", 106.75, 12),
      upper("u21", row(21).masterCode, 84, 21), upper("u12", row(12).masterCode, 106.75, 12)];
    const result = run(placed, []);
    expect(layout(result.placed)).toEqual([`${row(21).masterCode}@84-105`, "FILL-1.75@105-106.75", `${row(12).masterCode}@106.75-118.75`]);
    expect(result.findings.map((finding) => finding.code)).toEqual(["filler-sku-missing"]);
    expect(result.findings.map((finding) => finding.code)).not.toContain("upper-filler-missing");
  });

  it("does not double-fill: a wall filler (or any piece) already over the base filler leaves it alone", () => {
    const placed = [...lazySusan(), upper("wf", "WF330", 105, 3, { category: "Filler", subCategory: "Filler", description: "3 in filler" })];
    const result = run(placed, [WF]);
    expect(result.placed).toHaveLength(placed.length);
    expect(result.notes).toEqual([]);
  });

  it("never mirrors a base filler onto the refrigerator end panel side (Rich, Nov 19: no board on the panel side)", () => {
    const panel = upper("pnl", "TEP3096", 54, 0.75, { placement: "tall", category: "Panel", subCategory: "Refrigerator End Panel", description: "refrigerator end panel", customProfile: "refrigerator-end-panel", height: 84, depth: 24, mountBottom: 0 });
    const placed = [base("b1", "B24", 27, 24), upper("w", "W2430", 27, 24), baseFiller("bf", 51, 3), base("b2", "B15", 54, 15), panel];
    const result = run(placed, [WF]);
    expect(result.placed).toHaveLength(placed.length);
    expect(result.findings).toEqual([]);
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

describe("Auto Design end to end (Tom, Dec 8 2026): a base filler never has bare wall above it, on any line", () => {
  const appliance = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as DesignCabinet;
  const PALETTE = [appliance("RANGE-30", 30, 25, 36), appliance("DW-24", 24, 24, 34.5), appliance("FRIDGE-36", 36, 30, 70), appliance("MW-30", 30, 15, 16)];
  const WINDOW = { uid: "win", kind: "window", label: "Window", side: "right", offset: 48, width: 36, height: 36, sill: 42 } as WallOpening;
  function build(width: number, fillers: DesignCabinet[], budget = false) {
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
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: budget ? ["budget-friendly"] : [] },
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
        // Beside the range bridge group (bridge, MW, 3/4 in board) there is never a filler (Tom, Dec 8 2026, t1173u):
        // that wall is closed by a wider box or named by widenUppersBesideBridge, not here.
        const bridgeGroup = (p: PlacedCabinet) => p.placement === "appliance" || /^W\d+12$/.test(p.masterCode) || (isPanelItem(p) && Number(p.width) <= 1.01 && p.placement === "wall");
        if (left && right && (bridgeGroup(left.p) || bridgeGroup(right.p))) continue;
        if (left && right && right.s - left.e <= 6) out.push(`${wall} ${f.p.masterCode}@${f.s}-${f.e} bare ${left.e}-${right.s}`);
      }
    }
    return out;
  };

  it("168 in back wall, a line with no wall filler SKU: the 1 3/4 in base filler gets a matching FILL-1.75 placeholder above it, no bare wall", () => {
    const { result, r } = build(168, []);
    expect(bareOverBaseFillers(result.placed, r)).toEqual([]);
    const top = result.placed.filter((p) => cabinetWall(p, r) === "top").map((p) => ({ p, s: wallRunOffset(p, "top", r), e: wallRunOffset(p, "top", r) + wallRunSpan(p, "top", r) }));
    const baseFill = top.find((x) => x.p.placement === "base" && /^FILL-1\.75$/.test(x.p.masterCode))!;
    expect(baseFill, "the base row still has its FILL-1.75").toBeTruthy();
    const above = top.find((x) => x.p.placement === "wall" && isFillerItem(x.p) && Math.abs(x.s - baseFill.s) < 0.05 && Math.abs(x.e - baseFill.e) < 0.05);
    expect(above?.p.masterCode, "same width, same seam").toBe("FILL-1.75");
    expect(above?.p.cabinetId).toBe(0);
    expect(result.reviewFindings.some((finding) => finding.code === "upper-filler-missing")).toBe(false);
    // nothing invented: every unpriced wall piece is a FILL-x placeholder
    expect(result.placed.filter((p) => p.placement === "wall" && isFillerItem(p) && Number(p.cabinetId) === 0 && !/^FILL-/.test(p.masterCode))).toEqual([]);
  });

  it("with a wall filler SKU in the line, no base filler is left with bare wall above it on the back or side wall", () => {
    for (const width of [132, 144, 156, 168]) {
      const { result, r } = build(width, [WF]);
      expect(bareOverBaseFillers(result.placed, r), `width ${width}`).toEqual([]);
    }
  });

  // Tom, Dec 9 2026, 9:21 AM ET: "Budget mode should also get the matching upper filler." Same order as standard mode.
  describe("budget mode (Tom, Dec 9 2026)", () => {
    const sweep = (fillers: DesignCabinet[]) => [132, 144, 156, 168].map((width) => ({ width, ...build(width, fillers, true) }));

    it("a budget build leaves no base filler with bare wall above it, with or without a wall filler SKU in the line", () => {
      for (const fillers of [[WF], []]) {
        for (const { width, result, r } of sweep(fillers)) expect(bareOverBaseFillers(result.placed, r), `width ${width}, ${fillers.length ? "SKU" : "no SKU"}`).toEqual([]);
      }
    });

    it("budget mode still has no 1/2 in bridge board (Rich, Nov 19) and keeps no filler beside the range bridge", () => {
      for (const { width, result, r } of sweep([WF])) {
        expect(result.placed.filter((p) => p.fillerForCabinetUid != null && Number(p.width) <= 0.51 && p.placement === "wall"), `width ${width}`).toEqual([]);
        const bridge = result.placed.find((p) => p.placement === "wall" && /^W\d+12$/.test(p.masterCode) && cabinetWall(p, r) === "top");
        if (!bridge) continue;
        const s = wallRunOffset(bridge, "top", r);
        const e = s + wallRunSpan(bridge, "top", r);
        const beside = result.placed.filter((p) => p.placement === "wall" && isFillerItem(p) && cabinetWall(p, r) === "top"
          && (Math.abs(wallRunOffset(p, "top", r) + wallRunSpan(p, "top", r) - s) < 0.05 || Math.abs(wallRunOffset(p, "top", r) - e) < 0.05));
        expect(beside.map((p) => p.masterCode), `width ${width}`).toEqual([]);
      }
    });
  });
});
