import { describe, expect, it } from "vitest";
import { rect, run, sheet, tomsKitchen } from "./__fixtures__/tomsSlabKitchen";
import { buildCountertopFabricationSheet } from "./countertopFabricationSheet";
import {
  countertopSlabLayout,
  countertopSlabPieces,
  countertopSlabPlan,
  fitCountertopSlabs,
  parseSlabSize,
  slabFitNote,
} from "./countertopSlabPieces";
import type { PlacedCabinet, RoomData } from "./design";

const STANDARD = '126" x 63"'; // Pelican Solstone standard slab
const SUPER_JUMBO = '138" x 79"'; // Pelican Solstone Super Jumbo slab

describe("slab size", () => {
  it("reads the product's own size text, long side first", () => {
    expect(parseSlabSize(STANDARD)).toEqual({ lengthIn: 126, widthIn: 63 });
    expect(parseSlabSize('79" x 138"')).toEqual({ lengthIn: 138, widthIn: 79 });
    expect(parseSlabSize("3cm")).toBeNull();
  });
});

describe("Tom's 45 degree kitchen (Nov 30 2026)", () => {
  it("measures two break-to-break pieces: 115 x 50 and 118 x 35.5", () => {
    const pieces = countertopSlabPieces(tomsKitchen());
    expect(pieces.map((p) => [p.lengthIn, p.depthIn])).toEqual([[115, 50], [118, 35.5]]);
  });

  it("needs 2 slabs with no seams, on a standard 126 x 63 slab and on a Super Jumbo", () => {
    expect(countertopSlabPlan(tomsKitchen(), STANDARD)!.noSeams.slabCount).toBe(2);
    expect(countertopSlabPlan(tomsKitchen(), SUPER_JUMBO)!.noSeams.slabCount).toBe(2);
  });

  it("seams never cut along the depth: every part keeps its piece's depth and is at least 12 in long", () => {
    for (const size of [STANDARD, SUPER_JUMBO]) {
      const plan = countertopSlabPlan(tomsKitchen(), size)!;
      for (const part of plan.seams.parts) {
        const piece = plan.pieces.find((p) => p.id === part.pieceId)!;
        expect(part.depthIn).toBe(piece.depthIn);
        expect(part.lengthIn).toBeGreaterThanOrEqual(12);
      }
      for (const piece of plan.pieces) {
        const total = plan.seams.parts.filter((p) => p.pieceId === piece.id).reduce((sum, p) => sum + p.lengthIn, 0);
        expect(total).toBeCloseTo(piece.lengthIn, 0);
      }
    }
  });

  it("seams: 2 standard slabs, but 1 Super Jumbo with one straight cut across each piece", () => {
    const standard = countertopSlabPlan(tomsKitchen(), STANDARD)!;
    const jumbo = countertopSlabPlan(tomsKitchen(), SUPER_JUMBO)!;
    expect(standard.seams.slabCount).toBe(2);
    expect(standard.seams.seamsCut).toBe(false);
    expect(jumbo.seams.slabCount).toBe(1);
    expect(jumbo.seams.parts.map((p) => `${p.lengthIn}x${p.depthIn}`)).toEqual(["36x50", "79x50", "30x35.5", "88x35.5"]);
    expect(jumbo.seams.seamsByPiece).toEqual({ "piece-1": [36], "piece-2": [30] });
    expect(jumbo.seams.seamLines).toHaveLength(2);
    // Every placement stays inside the 138 x 79 slab and nothing overlaps.
    const placed = jumbo.seams.slabs[0]!;
    for (const a of placed) {
      expect(a.x + a.w).toBeLessThanOrEqual(138 + 1e-6);
      expect(a.y + a.h).toBeLessThanOrEqual(79 + 1e-6);
      for (const b of placed) {
        if (a === b) continue;
        const overlap = a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;
        expect(overlap).toBe(false);
      }
    }
  });

  it("writes the cart note from the same fit", () => {
    const plan = countertopSlabPlan(tomsKitchen(), STANDARD)!;
    expect(slabFitNote(plan.noSeams, plan.slab)).toBe("No seams: 2 pieces (115×50, 118×35.5) on 126×63 slabs = 2 slabs");
  });

  it("gives the quote the layout the invoice needs: pieces, slab size, seam choice", () => {
    expect(countertopSlabLayout(tomsKitchen(), STANDARD, "seams")).toEqual({
      pieces: [{ id: "piece-1", label: "Piece 1", lengthIn: 115, depthIn: 50 }, { id: "piece-2", label: "Piece 2", lengthIn: 118, depthIn: 35.5 }],
      slabSize: { lengthIn: 126, widthIn: 63 },
      seamMode: "seams",
    });
  });
});

describe("seams across the length", () => {
  it("three 100 x 25.5 runs need 2 standard slabs whole (only two 25.5 rows fit in 63)", () => {
    const runs = [run("a", rect(0, 0, 100, 25.5)), run("b", rect(200, 0, 100, 25.5)), run("c", rect(400, 0, 100, 25.5))];
    const pieces = countertopSlabPieces(sheet(runs));
    const slab = parseSlabSize(STANDARD)!;
    expect(fitCountertopSlabs(pieces, slab, "no-seams").slabCount).toBe(2);
  });

  it("a piece longer than the slab is split across its length even with no seams, and flagged", () => {
    const pieces = countertopSlabPieces(sheet([run("long", rect(0, 0, 150, 25.5))]));
    const fit = fitCountertopSlabs(pieces, parseSlabSize(STANDARD)!, "no-seams");
    expect(fit.oversize).toEqual(["Piece 1"]);
    expect(fit.parts.map((p) => [p.lengthIn, p.depthIn])).toEqual([[75, 25.5], [75, 25.5]]);
    expect(fit.seamLines).toHaveLength(1);
    // The seam is straight across the 25.5 in depth.
    const seam = fit.seamLines[0]!;
    expect(Math.hypot(seam.to.x - seam.from.x, seam.to.y - seam.from.y)).toBeCloseTo(25.5, 1);
  });

  it("two 100 x 40 pieces on a 126 x 63 slab: 8,000 sq in is more than one slab, so seams change nothing", () => {
    const pieces = countertopSlabPieces(sheet([run("a", rect(0, 0, 100, 40)), run("b", rect(200, 0, 100, 40))]));
    const slab = parseSlabSize(STANDARD)!;
    const noSeams = fitCountertopSlabs(pieces, slab, "no-seams");
    const seams = fitCountertopSlabs(pieces, slab, "seams");
    expect(noSeams.slabCount).toBe(2);
    // Area 8000 > one slab 7938, so seams can't get it to 1: the count stays 2 with no cut.
    expect(seams.slabCount).toBe(2);
    expect(seams.seamsCut).toBe(false);
  });

  it("a 110 x 40 and a 50 x 40 on a 126 x 63: no seams 2 slabs, seams 1 (one cut across the 110)", () => {
    const pieces = countertopSlabPieces(sheet([run("a", rect(0, 0, 110, 40)), run("b", rect(300, 0, 50, 40))]));
    const slab = parseSlabSize(STANDARD)!;
    expect(fitCountertopSlabs(pieces, slab, "no-seams").slabCount).toBe(2);
    const seams = fitCountertopSlabs(pieces, slab, "seams");
    expect(seams.slabCount).toBe(1);
    expect(seams.parts.every((p) => p.depthIn === 40 && p.lengthIn >= 12)).toBe(true);
  });
});

describe("fabricator references (Tom's images, Nov 30 2026)", () => {
  it("keeps separate pieces apart: an L of 56 x 76 at 25 deep and an 83.5 x 25 sink run", () => {
    const pieces = countertopSlabPieces(sheet([run("leg-a", rect(0, 0, 56, 25)), run("leg-b", rect(0, 25, 25, 51)), run("sink", rect(150, 0, 83.5, 25))]));
    expect(pieces.map((p) => [p.lengthIn, p.depthIn])).toEqual([[76, 56], [83.5, 25]]);
    const slab = parseSlabSize(STANDARD)!;
    expect(fitCountertopSlabs(pieces, slab, "no-seams").slabCount).toBe(2);
    expect(fitCountertopSlabs(pieces, slab, "seams").slabCount).toBeLessThanOrEqual(2);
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
