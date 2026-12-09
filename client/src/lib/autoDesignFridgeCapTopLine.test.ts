/**
 * Tom, Dec 9 2026, 9:21 AM ET: "The wall cabinet over the fridge must come down to match the run's top line... its fridge
 * end panels must follow the new height so they're cut to match. Keep the fridge cap's depth and width. If a matching-height
 * SKU doesn't exist, flag it in the design review rather than swapping in a different cabinet."
 */
import { describe, expect, it } from "vitest";
import catalogFixture from "./__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { buildMandatoryAutoDesignRefrigeratorBay } from "./autoDesignRefrigeratorBay";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import type { DesignCabinet, PlacedCabinet, RoomData } from "./design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } };
const PACKS = catalogFixture as unknown as Record<string, Pack>;
const ap = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as unknown as DesignCabinet;
const top = (p: PlacedCabinet) => (Number(p.mountBottom) || 0) + (Number(p.height) || 0);

function build(styleId: string, opts: { extraCap?: DesignCabinet; budget?: boolean } = {}) {
  const pack = PACKS[styleId]!;
  const room = { width: 132, depth: 108, ceilingHeight: 96 } as RoomData;
  let uid = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "galley", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 3", centerOffsetIn: 66 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular", sinkWindowCenter: true,
      stove: { wallLabel: "Wall 1", centerOffsetIn: 66 }, dishwasher: null, dishwasherSide: "right",
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 24 }, refrigeratorWidthIn: 36, refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: opts.budget ? ["budget-friendly"] : [] },
    } as never,
    room, openings: [], baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
    appliancePalette: [ap("RANGE-30", 30, 25, 36), ap("DW-24", 24, 24, 34.5), ap("FRIDGE-36", 36, 30, 70), ap("HOOD-30", 30, 18, 18)],
    refrigeratorCaps: [...mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround.deepAbove ?? []), ...(opts.extraCap ? [opts.extraCap] : [])],
    refrigeratorEndPanels: pack.surround.endPanels ?? [], styleId: Number(styleId), makeUid: () => `fc-${++uid}`,
  } as never);
  if (!result.ok) throw new Error(result.message);
  const cap = result.placed.find((p) => p.refrigeratorAssemblyRole === "bridge")!;
  const panels = result.placed.filter((p) => p.refrigeratorAssemblyRole === "left-panel" || p.refrigeratorAssemblyRole === "right-panel");
  const uppers = result.placed.filter((p) => p.placement === "wall" && !p.refrigeratorAssemblyRole && Math.abs(Number(p.height) - 30) < 0.3 && /^W\d/.test(p.masterCode));
  return { result, cap, panels, uppers };
}

describe("the cabinet over the fridge meets the run's top line (Tom, Dec 9 2026)", () => {
  it("frameless 540029: no 36x24 box tops out on the line, so nothing is swapped and the design review says so; panels still match the cap", () => {
    const { result, cap, panels, uppers } = build("540029");
    const line = top(uppers[0]!);
    expect(line).toBeCloseTo(84.25, 2);
    expect(cap.masterCode).toBe("W361224");
    expect(cap.width).toBe(36);
    expect(cap.depth).toBe(24);
    const finding = result.reviewFindings.find((f) => f.code === "fridge-cap-top-off");
    expect(finding, "flagged for the design review").toBeTruthy();
    expect(finding!.cabinetCode).toBe("W361224");
    expect(finding!.cabinetUid).toBe(cap.uid);
    expect(panels).toHaveLength(2);
    for (const panel of panels) expect(top(panel), "the end panels are cut to the cap's top").toBeCloseTo(top(cap), 2);
  });

  it("when the line sells a 36x24 box whose top lands on the run's line, it is used, the panels follow it, width and depth are kept", () => {
    const stock = PACKS["540029"]!.wall.find((row) => row.masterCode === "W361224")!;
    const exact = { ...stock, id: 9360199, masterCode: "W361224-T", height: "12.25" } as DesignCabinet;
    const { result, cap, panels, uppers } = build("540029", { extraCap: exact });
    expect(cap.masterCode).toBe("W361224-T");
    expect(cap.height).toBeCloseTo(12.25, 3);
    expect(cap.width).toBe(36);
    expect(cap.depth).toBe(24);
    expect(top(cap)).toBeCloseTo(top(uppers[0]!), 2);
    expect(panels).toHaveLength(2);
    for (const panel of panels) expect(top(panel)).toBeCloseTo(84.25, 2);
    expect(result.reviewFindings.some((f) => f.code === "fridge-cap-top-off")).toBe(false);
  });

  it("a box of another width or depth is never swapped in", () => {
    const stock = PACKS["540029"]!.wall.find((row) => row.masterCode === "W361224")!;
    const narrower = { ...stock, id: 9360198, masterCode: "W331224-T", width: "33", height: "12.25" } as DesignCabinet;
    const shallower = { ...stock, id: 9360197, masterCode: "W361212-T", depth: "12", height: "12.25" } as DesignCabinet;
    const { result, cap } = build("540029", { extraCap: narrower });
    expect(cap.masterCode).toBe("W361224");
    expect(result.reviewFindings.some((f) => f.code === "fridge-cap-top-off")).toBe(true);
    expect(build("540029", { extraCap: shallower }).cap.masterCode).toBe("W361224");
  });

  it("a line whose cap already lands on the run's line (330014: 12 in box on 72 = 84) is left alone with no finding", () => {
    const { result, cap, uppers } = build("330014");
    expect(top(cap)).toBeCloseTo(top(uppers[0]!) , 1);
    expect(result.reviewFindings.some((f) => f.code === "fridge-cap-top-off")).toBe(false);
  });

  it("budget mode too: the cap either lands on the run's line or the review names it", () => {
    for (const styleId of ["540029", "330014"]) {
      const { result, cap } = build(styleId, { budget: true });
      const line = styleId === "540029" ? 84.25 : 84;
      const flagged = result.reviewFindings.some((f) => f.code === "fridge-cap-top-off");
      expect(flagged || Math.abs(top(cap) - line) <= 0.06, `${styleId} cap top ${top(cap)}`).toBe(true);
    }
  });

  describe("the bay swaps to a same-footprint box when the picked one tops out above the line (frameless 40 in class)", () => {
    const pack = PACKS["540029"]!;
    const room = { width: 132, depth: 108, ceilingHeight: 120 } as RoomData;
    const fridge = { uid: "f", cabinetId: 0, masterCode: "FRIDGE-36", description: "f", category: "Appliance", placement: "appliance", width: 36, depth: 30, height: 70, x: 6, y: 0, rotation: 0, mountBottom: 0 } as unknown as PlacedCabinet;
    const box = (id: number, code: string, height: number, extra: Partial<DesignCabinet> = {}) => ({ ...pack.wall.find((r) => r.masterCode === "W361224")!, id, masterCode: code, height: String(height), ...extra }) as DesignCabinet;
    const bay = (caps: DesignCabinet[]) => {
      const result = buildMandatoryAutoDesignRefrigeratorBay({
        refrigerator: fridge, room, caps, endPanels: pack.surround.endPanels ?? [], styleId: 540029, makeUid: () => "u",
        wallCabinetHeightIn: 40.25, framelessLine: true,
      });
      if (!result.ok) throw new Error(result.message);
      return result;
    };
    const capOf = (result: ReturnType<typeof bay>) => result.additions.find((p) => p.refrigeratorAssemblyRole === "bridge")!;

    it("the book's 22 5/8 box tops out 3/8 in above the 94 1/4 line: a real 22 1/4 box of the same width and depth replaces it, the panels follow", () => {
      const result = bay([box(1, "W362324", 22.625), box(2, "W362324-T", 22.25)]);
      const cap = capOf(result);
      expect(cap.masterCode).toBe("W362324-T");
      expect(top(cap)).toBeCloseTo(94.25, 2);
      expect(cap.width).toBe(36);
      expect(cap.depth).toBe(24);
      for (const panel of result.additions.filter((p) => p.refrigeratorAssemblyRole !== "bridge")) expect(top(panel)).toBeCloseTo(94.25, 2);
      expect(result.findings).toEqual([]);
      expect(String(cap.fieldModificationNote)).toMatch(/W362324-T.*instead of W362324/);
    });

    it("no matching-height box: nothing is swapped, the finding names the cap, the panels follow the cap", () => {
      const result = bay([box(1, "W362324", 22.625)]);
      const cap = capOf(result);
      expect(cap.masterCode).toBe("W362324");
      expect(top(cap)).toBeCloseTo(94.625, 2);
      expect(result.findings.map((f) => f.code)).toEqual(["fridge-cap-top-off"]);
      expect(result.findings[0]!.cabinetUid).toBe(cap.uid);
      for (const panel of result.additions.filter((p) => p.refrigeratorAssemblyRole !== "bridge")) expect(top(panel)).toBeCloseTo(94.625, 2);
    });

    it("a box of another width, another depth, or more than 1 in short of the clearance datum is never swapped in", () => {
      const wrong = [box(3, "W332324-T", 22.25, { width: "33" }), box(4, "W362312-T", 22.25, { depth: "12" }), box(5, "W361524-T", 17.25)];
      const result = bay([box(1, "W362324", 22.625), ...wrong]);
      expect(capOf(result).masterCode).toBe("W362324");
      expect(result.findings.map((f) => f.code)).toEqual(["fridge-cap-top-off"]);
    });
  });
});
