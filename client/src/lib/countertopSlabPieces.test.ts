import { describe, expect, it } from "vitest";
import { rect, run, sheet, tomsKitchen } from "./__fixtures__/tomsSlabKitchen";
import { buildCountertopFabricationSheet } from "./countertopFabricationSheet";
import {
  countertopSlabPieces,
  countertopSlabPlan,
  fitCountertopSlabs,
  fitCutsOnSlabs,
  parseSlabSize,
  slabFitNote,
  type SlabCut,
} from "./countertopSlabPieces";
import type { PlacedCabinet, RoomData } from "./design";

const STANDARD = '126" x 63"'; // Pelican Solstone standard slab
const SUPER_JUMBO = '138" x 79"'; // Pelican Solstone Super Jumbo slab

const cut = (id: string, lengthIn: number, depthIn: number): SlabCut => ({ id, label: id, scope: "perimeter", lengthIn, depthIn, planOutline: [] });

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
    // Each piece has one seam, where its straight and 45 degree runs meet.
    expect(pieces.map((p) => p.seams.length)).toEqual([1, 1]);
  });

  it("needs 2 slabs with no seams, on a standard 126 x 63 slab and on a Super Jumbo", () => {
    expect(countertopSlabPlan(tomsKitchen(), STANDARD)!.noSeams.slabCount).toBe(2);
    expect(countertopSlabPlan(tomsKitchen(), SUPER_JUMBO)!.noSeams.slabCount).toBe(2);
  });

  it("can drop to 1 Super Jumbo when the customer approves the seams; a standard slab still needs 2", () => {
    const jumbo = countertopSlabPlan(tomsKitchen(), SUPER_JUMBO)!;
    expect(jumbo.seams.cuts.map((c) => `${c.lengthIn}x${c.depthIn}`).sort()).toEqual(["100.5x25.5", "25.5x24.7", "45.2x25.5", "83x25.5"].sort());
    expect(jumbo.seams.slabCount).toBe(1);
    expect(countertopSlabPlan(tomsKitchen(), STANDARD)!.seams.slabCount).toBe(2);
  });

  it("writes the cart note from the same fit", () => {
    const plan = countertopSlabPlan(tomsKitchen(), STANDARD)!;
    expect(slabFitNote(plan.noSeams, plan.slab)).toBe("No seams: 2 pieces (115×50, 118×35.5) on 126×63 slabs = 2 slabs");
  });
});

describe("fitting rectangles onto slabs", () => {
  it("never joins scraps from two pieces that can't share a slab", () => {
    expect(fitCutsOnSlabs([cut("a", 115, 50), cut("b", 118, 35.5)], { lengthIn: 126, widthIn: 63 }).slabs).toHaveLength(2);
  });
  it("puts two pieces on one slab when they really fit side by side", () => {
    expect(fitCutsOnSlabs([cut("a", 60, 25.5), cut("b", 60, 25.5)], { lengthIn: 126, widthIn: 63 }).slabs).toHaveLength(1);
  });
});

describe("fabricator references (Tom's images, Nov 30 2026)", () => {
  it("keeps separate pieces apart: an L of 56 x 76 at 25 deep and an 83.5 x 25 sink run", () => {
    const l = [run("leg-a", rect(0, 0, 56, 25)), run("leg-b", rect(0, 25, 25, 51))];
    const sinkRun = run("sink", rect(150, 0, 83.5, 25));
    const pieces = countertopSlabPieces(sheet([...l, sinkRun]));
    expect(pieces.map((p) => [p.lengthIn, p.depthIn])).toEqual([[76, 56], [83.5, 25]]);
    const slab = parseSlabSize(STANDARD)!;
    const noSeams = fitCountertopSlabs(pieces, slab, "no-seams");
    const seams = fitCountertopSlabs(pieces, slab, "seams");
    expect(noSeams.slabCount).toBe(2);
    expect(seams.slabCount).toBeLessThanOrEqual(noSeams.slabCount);
  });

  it("a one-piece L bigger than a slab is flagged and split at its seam", () => {
    const big = [run("top", rect(0, 0, 130, 25.5)), run("leg", rect(0, 25.5, 25.5, 70))];
    const pieces = countertopSlabPieces(sheet(big), parseSlabSize(STANDARD));
    const fit = fitCountertopSlabs(pieces, parseSlabSize(STANDARD)!, "no-seams");
    expect(fit.oversize).toEqual(["Piece 1"]);
    expect(fit.slabCount).toBeGreaterThan(0);
    expect(slabFitNote(fit, parseSlabSize(STANDARD)!)).toContain("needs a seam");
  });
});

describe("from a real design", () => {
  it("splits at the range and joins an inside corner, on the fabrication sheet's own runs", () => {
    const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
    const base = (uid: string, x: number, width: number, extra: Partial<PlacedCabinet> = {}) => ({
      uid, cabinetId: 1, masterCode: `B${width}`, description: `Base ${width}`, width, depth: 24, height: 34.5,
      x, y: 0, rotation: 0, placement: "base", ...extra,
    }) as unknown as PlacedCabinet;
    const placed = [
      base("b1", 0, 36),
      { ...base("r", 36, 30), masterCode: "RANGE-30", description: "Range", placement: "appliance" } as PlacedCabinet,
      base("b2", 66, 36),
    ];
    const fab = buildCountertopFabricationSheet({ room, placed });
    const pieces = countertopSlabPieces(fab);
    expect(pieces).toHaveLength(2);
    expect(pieces.every((p) => p.seams.length === 0)).toBe(true);
  });
});
