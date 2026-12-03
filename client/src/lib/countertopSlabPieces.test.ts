import { describe, expect, it } from "vitest";
import { MIN_SEAM_PART_IN, SINK_SEAM_CLEARANCE_IN, fitPiecesOnSlabs, type SlabSinkZone } from "@shared/countertopSlabBilling";
import { rect, run, sheet, tomsKitchen, tomsUKitchen } from "./__fixtures__/tomsSlabKitchen";
import { slabFitProblems } from "./__fixtures__/slabPackingCheck";
import { buildCountertopFabricationSheet } from "./countertopFabricationSheet";
import {
  countertopSinkBaseZones,
  countertopSlabLayout,
  countertopSlabPieces,
  countertopSlabPlan,
  fitCountertopSlabs,
  parseSlabSize,
  slabFitNote,
  withSlabSinkZones,
} from "./countertopSlabPieces";
import type { PlacedCabinet, RoomData } from "./design";

const STANDARD = '126" x 63"'; // Pelican Solstone standard slab
const SUPER_JUMBO = '138" x 79"'; // Pelican Solstone Super Jumbo slab

function segToPolyGap(a: { x: number; y: number }, b: { x: number; y: number }, poly: { x: number; y: number }[]): number {
  // Sampled distance, good to 0.05 in for these tests.
  let d = Infinity;
  for (let t = 0; t <= 1; t += 0.002) {
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    const xs = poly.map((q) => q.x);
    const ys = poly.map((q) => q.y);
    const inside = p.x >= Math.min(...xs) && p.x <= Math.max(...xs) && p.y >= Math.min(...ys) && p.y <= Math.max(...ys);
    if (inside) return 0;
    poly.forEach((q, i) => {
      const r = poly[(i + 1) % poly.length]!;
      const dx = r.x - q.x; const dy = r.y - q.y;
      const k = Math.max(0, Math.min(1, ((p.x - q.x) * dx + (p.y - q.y) * dy) / (dx * dx + dy * dy)));
      d = Math.min(d, Math.hypot(p.x - (q.x + k * dx), p.y - (q.y + k * dy)));
    });
  }
  return d;
}

describe("slab size", () => {
  it("reads the product's own size text, long side first", () => {
    expect(parseSlabSize(STANDARD)).toEqual({ lengthIn: 126, widthIn: 63 });
    expect(parseSlabSize('79" x 138"')).toEqual({ lengthIn: 138, widthIn: 79 });
    expect(parseSlabSize("3cm")).toBeNull();
  });
});

describe("Tom's 2-run 45 degree kitchen (Nov 30 2026)", () => {
  it("measures two break-to-break pieces: 115 x 50 and 118 x 35.5, each an L (a straight run plus a 45 degree run)", () => {
    const pieces = countertopSlabPieces(tomsKitchen());
    expect(pieces.map((p) => [p.lengthIn, p.depthIn])).toEqual([[115, 50], [118, 35.5]]);
    const fit = countertopSlabPlan(tomsKitchen(), STANDARD)!.noSeams;
    expect(fit.parts.map((p) => p.shape)).toEqual(["L", "L"]);
  });

  it("standard 126 x 63: no seams 2 slabs; seams 1 slab with one straight cut across piece 1's 45 degree run", () => {
    const plan = countertopSlabPlan(tomsKitchen(), STANDARD)!;
    expect(plan.noSeams.slabCount).toBe(2);
    expect(plan.noSeams.seamsCut).toBe(false);
    expect(plan.seams.slabCount).toBe(1);
    expect(plan.seams.cutLines).toHaveLength(1);
    expect(plan.seams.cutLines[0]).toMatchObject({ pieceId: "piece-1", kind: "seam" });
    // Straight across the 25.5 in deep run.
    const c = plan.seams.cutLines[0]!;
    expect(Math.hypot(c.to.x - c.from.x, c.to.y - c.from.y)).toBeCloseTo(25.5, 0);
    expect(plan.seams.parts.every((p) => p.lengthIn >= MIN_SEAM_PART_IN)).toBe(true);
    for (const fit of [plan.noSeams, plan.seams]) expect(slabFitProblems(fit, plan.slab)).toEqual([]);
  });

  it("Super Jumbo 138 x 79: both L pieces nest whole on 1 slab, so no seams is 1 and seams cut nothing", () => {
    const plan = countertopSlabPlan(tomsKitchen(), SUPER_JUMBO)!;
    expect(plan.noSeams.slabCount).toBe(1);
    expect(plan.noSeams.seamLines).toHaveLength(0);
    expect(plan.seams.slabCount).toBe(1);
    expect(plan.seams.seamsCut).toBe(false);
    expect(slabFitProblems(plan.noSeams, plan.slab)).toEqual([]);
  });

  it("writes the cart note from the same fit", () => {
    const plan = countertopSlabPlan(tomsKitchen(), STANDARD)!;
    expect(slabFitNote(plan.noSeams, plan.slab)).toBe("No seams: 2 pieces (L 115×50, L 118×35.5) on 126×63 slabs = 2 slabs");
  });

  it("says when no sink was found", () => {
    expect(countertopSlabPlan(tomsKitchen(), STANDARD)!.sinkFound).toBe(false);
  });

  it("gives the quote the layout the invoice needs: pieces with run outlines, slab size, seam choice", () => {
    const layout = countertopSlabLayout(tomsKitchen(), STANDARD, "seams")!;
    expect(layout.slabSize).toEqual({ lengthIn: 126, widthIn: 63 });
    expect(layout.seamMode).toBe("seams");
    expect(layout.pieces.map((p) => [p.id, p.lengthIn, p.depthIn, p.runs?.length])).toEqual([["piece-1", 115, 50, 2], ["piece-2", 118, 35.5, 2]]);
    // The shared fitter gets the same answer from the layout alone (what the backend sees).
    expect(fitPiecesOnSlabs(layout.pieces, layout.slabSize as { lengthIn: number; widthIn: number }, "seams").slabCount).toBe(1);
  });
});

describe("Tom's U kitchen (144 x 120, 45 degree corners in both back corners)", () => {
  const counts = (size: string) => {
    const plan = countertopSlabPlan(tomsUKitchen(), size)!;
    return { plan, noSeams: plan.noSeams.slabCount, seams: plan.seams.slabCount };
  };

  it("is one U piece (144 x 84.5) plus the 25.5 x 12 B312 top", () => {
    const pieces = countertopSlabPieces(tomsUKitchen());
    expect(pieces.map((p) => [p.lengthIn, p.depthIn])).toEqual([[144, 84.5], [25.5, 12]]);
  });

  it("is cut once at a corner (the U is wider than either slab) and fits on 1 slab, standard or Super Jumbo", () => {
    for (const size of [STANDARD, SUPER_JUMBO]) {
      const { plan, noSeams, seams } = counts(size);
      expect(noSeams).toBe(1);
      expect(seams).toBe(1);
      expect(plan.noSeams.oversize).toEqual(["Piece 1"]);
      expect(plan.noSeams.cutLines.map((c) => c.kind)).toEqual(["corner"]);
      expect(plan.noSeams.parts.map((p) => p.shape).sort()).toEqual(["L", "L", "straight"]);
      // The forced corner cut is drawn even with No seams.
      expect(plan.noSeams.seamLines).toHaveLength(1);
      for (const fit of [plan.noSeams, plan.seams]) expect(slabFitProblems(fit, plan.slab)).toEqual([]);
    }
  });

  it("keeps every cut at least 4 in from the sink (no sink-center cut: it saves nothing here)", () => {
    const { plan } = counts(SUPER_JUMBO);
    expect(plan.sinkFound).toBe(true);
    const sink = plan.pieces[0]!.sinks[0]!;
    for (const fit of [plan.noSeams, plan.seams]) {
      expect(fit.sinksChecked).toBeGreaterThan(0);
      for (const c of fit.cutLines) expect(segToPolyGap(c.from, c.to, sink.outline)).toBeGreaterThanOrEqual(SINK_SEAM_CLEARANCE_IN - 0.05);
      expect(fit.sinkCenterCuts).toBe(0);
    }
  });
});

describe("seams off the sink", () => {
  it("moves a forced seam off a sink in the middle of a 150 in run", () => {
    const zone: SlabSinkZone = { label: "Sink", outline: rect(75 - 16.5, 1.5, 33, 22) };
    const withSink = { ...sheet([run("long", rect(0, 0, 150, 25.5))]), slabSinkZones: [zone] };
    const plan = countertopSlabPlan(withSink, STANDARD)!;
    expect(plan.sinkFound).toBe(true);
    const fit = plan.noSeams;
    expect(fit.cutLines).toHaveLength(1);
    const x = fit.cutLines[0]!.from.x;
    // Not at the sink's center (75 saves no slab here): at least 4 in clear of the 58.5-91.5 cutout.
    expect(SINK_SEAM_CLEARANCE_IN).toBe(4);
    expect(x <= 58.5 - 4 + 1e-6 || x >= 91.5 + 4 - 1e-6).toBe(true);
    expect(fit.sinkCenterCuts).toBe(0);
    expect(slabFitProblems(fit, plan.slab)).toEqual([]);
    // Without the sink the cut goes in the middle.
    expect(countertopSlabPlan(sheet([run("long", rect(0, 0, 150, 25.5))]), STANDARD)!.noSeams.cutLines[0]!.from.x).toBeCloseTo(75, 1);
  });

  it("reads sink cabinets from the design (sink base by description)", () => {
    const sinkBase = { uid: "s", cabinetId: 1, masterCode: "SB36", description: "Sink Base 36", width: 36, depth: 24, height: 34.5, x: 54, y: 0, rotation: 0, placement: "base" } as unknown as PlacedCabinet;
    const zones = countertopSinkBaseZones([sinkBase]);
    expect(zones).toHaveLength(1);
    const xs = zones[0]!.outline.map((p) => p.x);
    // The cutout is taken 1.5 in in from each side wall: 33 in, centered on the cabinet.
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([55.5, 88.5]);
    const sheetWithZones = withSlabSinkZones(sheet([run("back", rect(0, 0, 150, 25.5))]), [sinkBase]);
    expect(countertopSlabPlan(sheetWithZones, STANDARD)!.sinkFound).toBe(true);
  });
});

describe("dishwashers and islands (Tom, 6:37 and 6:44 PM ET)", () => {
  it("reads dishwashers from the design and never cuts over one", () => {
    const dw = { uid: "d", cabinetId: 2, masterCode: "DW24", description: "Dishwasher 24", category: "Appliances", width: 24, depth: 24, height: 34.5, x: 63, y: 0, rotation: 0, placement: "appliance" } as unknown as PlacedCabinet;
    const withDw = withSlabSinkZones(sheet([run("back", rect(0, 0, 150, 25.5))]), [dw]);
    const plan = countertopSlabPlan(withDw, STANDARD)!;
    expect(plan.pieces[0]!.dishwashers).toHaveLength(1);
    for (const fit of [plan.noSeams, plan.seams]) {
      expect(fit.dishwashersChecked).toBe(1);
      for (const c of fit.cutLines) expect(c.from.x <= 62 + 1e-6 || c.from.x >= 88 - 1e-6).toBe(true);
    }
  });

  it("an island stays whole when it fits, else gets one centered seam", () => {
    const small = countertopSlabPlan(sheet([run("isl", rect(0, 0, 96, 42), "island")]), STANDARD)!;
    expect(small.pieces[0]!.scope).toBe("island");
    expect(small.noSeams.cutLines).toHaveLength(0);
    expect(small.seams.cutLines).toHaveLength(0);
    const long = countertopSlabPlan(sheet([run("isl", rect(0, 0, 150, 42), "island")]), STANDARD)!;
    for (const fit of [long.noSeams, long.seams]) {
      expect(fit.cutLines.map((c) => c.from.x)).toEqual([75]);
      expect(fit.flagged).toEqual([]);
      expect(slabFitProblems(fit, long.slab)).toEqual([]);
    }
    expect(countertopSlabLayout(sheet([run("isl", rect(0, 0, 150, 42), "island")]), STANDARD, "no-seams")!.pieces[0]!.island).toBe(true);
  });
});

describe("nothing is placed unless it fits the slab (Kitchen's catch, Nov 30 2026)", () => {
  it("a part bigger than the slab both ways is split or flagged, never placed", () => {
    const slab = parseSlabSize(STANDARD)!;
    // 130 x 130: too deep to split across its length, so it is flagged.
    const square = fitPiecesOnSlabs([{ id: "big", label: "Big", lengthIn: 130, depthIn: 130 }], slab, "no-seams");
    expect(square.unplaced).toEqual(["Big"]);
    expect(square.slabs.flat()).toHaveLength(0);
    expect(square.slabCount).toBe(0);
    // 150 x 70: 70 is deeper than 63 but fits along the 126, so it is cut into parts that fit turned.
    const deep = fitPiecesOnSlabs([{ id: "deep", label: "Deep", lengthIn: 150, depthIn: 70 }], slab, "no-seams");
    expect(deep.unplaced).toEqual([]);
    expect(deep.parts.every((p) => p.lengthIn <= 63 + 1e-6 || p.depthIn <= 63 + 1e-6)).toBe(true);
    expect(slabFitProblems(deep, slab)).toEqual([]);
    // 84.5 deep parts only ever sit on a 138 x 79 with the 84.5 along the 138.
    const jumbo = parseSlabSize(SUPER_JUMBO)!;
    const u = fitPiecesOnSlabs([{ id: "u", label: "U", lengthIn: 144, depthIn: 84.5 }], jumbo, "no-seams");
    for (const pl of u.slabs.flat()) {
      expect(pl.w).toBeLessThanOrEqual(138);
      expect(pl.h).toBeLessThanOrEqual(79);
    }
    expect(slabFitProblems(u, jumbo)).toEqual([]);
  });

  it("flags a drawn top too deep for the slab both ways, instead of placing it", () => {
    for (const size of [STANDARD, SUPER_JUMBO]) {
      const plan = countertopSlabPlan(sheet([run("huge", rect(0, 0, 140, 140)), run("small", rect(300, 0, 40, 25.5))]), size)!;
      for (const fit of [plan.noSeams, plan.seams]) {
        expect(fit.unplaced).toEqual(["Piece 1"]);
        expect(fit.slabs.flat().map((p) => p.label)).toEqual(["Piece 2"]);
        expect(slabFitProblems(fit, plan.slab)).toEqual([]);
      }
    }
  });

  it("an oversize corner top on its own is cut straight across so both parts fit", () => {
    const big = [{ x: 0, y: 0 }, { x: 90, y: 0 }, { x: 90, y: 25 }, { x: 25, y: 90 }, { x: 0, y: 90 }];
    const plan = countertopSlabPlan(sheet([run("corner", big)]), STANDARD)!;
    expect(plan.noSeams.unplaced).toEqual([]);
    expect(plan.noSeams.cutLines).toHaveLength(1);
    expect(slabFitProblems(plan.noSeams, plan.slab)).toEqual([]);
  });
});

describe("seams across the length", () => {
  it("three 100 x 25.5 runs need 2 standard slabs whole (only two 25.5 rows fit in 63)", () => {
    const runs = [run("a", rect(0, 0, 100, 25.5)), run("b", rect(200, 0, 100, 25.5)), run("c", rect(400, 0, 100, 25.5))];
    const fit = fitCountertopSlabs(countertopSlabPieces(sheet(runs)), parseSlabSize(STANDARD)!, "no-seams");
    expect(fit.slabCount).toBe(2);
  });

  it("a piece longer than the slab is split across its length even with no seams, and flagged", () => {
    const pieces = countertopSlabPieces(sheet([run("long", rect(0, 0, 150, 25.5))]));
    const fit = fitCountertopSlabs(pieces, parseSlabSize(STANDARD)!, "no-seams");
    expect(fit.oversize).toEqual(["Piece 1"]);
    expect(fit.parts.map((p) => [p.lengthIn, p.depthIn])).toEqual([[75, 25.5], [75, 25.5]]);
    expect(fit.seamLines).toHaveLength(1);
    const seam = fit.seamLines[0]!;
    expect(Math.hypot(seam.to.x - seam.from.x, seam.to.y - seam.from.y)).toBeCloseTo(25.5, 1);
  });

  it("two 100 x 40 pieces on a 126 x 63 slab: more area than one slab, so seams change nothing", () => {
    const pieces = countertopSlabPieces(sheet([run("a", rect(0, 0, 100, 40)), run("b", rect(200, 0, 100, 40))]));
    const slab = parseSlabSize(STANDARD)!;
    expect(fitCountertopSlabs(pieces, slab, "no-seams").slabCount).toBe(2);
    const seams = fitCountertopSlabs(pieces, slab, "seams");
    expect(seams.slabCount).toBe(2);
    expect(seams.seamsCut).toBe(false);
  });

  it("a 110 x 40 and a 50 x 40 on a 126 x 63: no seams 2 slabs, seams 1 (one cut across the 110)", () => {
    const pieces = countertopSlabPieces(sheet([run("a", rect(0, 0, 110, 40)), run("b", rect(300, 0, 50, 40))]));
    const slab = parseSlabSize(STANDARD)!;
    expect(fitCountertopSlabs(pieces, slab, "no-seams").slabCount).toBe(2);
    const seams = fitCountertopSlabs(pieces, slab, "seams");
    expect(seams.slabCount).toBe(1);
    // Every part keeps the 40 in depth and is at least 12 in long.
    expect(seams.parts.every((p) => (p.depthIn === 40 || p.lengthIn === 40) && Math.min(p.lengthIn, p.depthIn) >= 12)).toBe(true);
    expect(slabFitProblems(seams, slab)).toEqual([]);
  });
});

describe("fabricator references (Tom's images, Nov 30 2026)", () => {
  it("an L of 56 x 76 at 25 deep and an 83.5 x 25 sink run: separate pieces, and the sink run nests in the L's corner", () => {
    const pieces = countertopSlabPieces(sheet([run("leg-a", rect(0, 0, 56, 25)), run("leg-b", rect(0, 25, 25, 51)), run("sink", rect(150, 0, 83.5, 25))]));
    expect(pieces.map((p) => [p.lengthIn, p.depthIn])).toEqual([[76, 56], [83.5, 25]]);
    const slab = parseSlabSize(STANDARD)!;
    const fit = fitCountertopSlabs(pieces, slab, "no-seams");
    expect(fit.slabCount).toBe(1);
    expect(fit.parts.map((p) => p.shape)).toEqual(["L", "straight"]);
    expect(slabFitProblems(fit, slab)).toEqual([]);
  });
});

describe("from a real design", () => {
  it("splits at the range, on the fabrication sheet's own runs", () => {
    const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
    const base = (uid: string, x: number, width: number) => ({
      uid, cabinetId: 1, masterCode: `B${width}`, description: `Base ${width}`, width, depth: 24, height: 34.5, x, y: 0, rotation: 0, placement: "base",
    }) as unknown as PlacedCabinet;
    const placed = [base("b1", 0, 36), { ...base("r", 36, 30), masterCode: "RANGE-30", description: "Range", placement: "appliance" } as PlacedCabinet, base("b2", 66, 36)];
    const pieces = countertopSlabPieces(buildCountertopFabricationSheet({ room, placed }));
    expect(pieces).toHaveLength(2);
    expect(pieces.map((p) => p.lengthIn)).toEqual([36, 36]);
  });
});
