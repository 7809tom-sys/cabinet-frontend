/**
 * Test fixture: Tom's 45 degree kitchen (Nov 30 2026) as fabrication-sheet runs.
 * Used by the slab fitting, cart and picture tests so they share one geometry.
 */
import type { CountertopFabricationSheet, FabricationPoint, FabricationRun } from "../countertopFabricationSheet";

export function run(id: string, planOutline: FabricationPoint[], kind: FabricationRun["kind"] = "wall"): FabricationRun {
  return { id, label: id, kind, lengthIn: 0, depthIn: 0, hasPolygon: planOutline.length !== 4, outline: [], planOutline, edges: [], edgeSummary: null, finishedEdgeLengthIn: 0, topHeightIn: null, cutouts: [], supportNotes: [], areaSqFt: 1 };
}
export function sheet(runs: FabricationRun[]): CountertopFabricationSheet {
  return { runs, empty: runs.length === 0 } as unknown as CountertopFabricationSheet;
}
export const rect = (x: number, y: number, w: number, d: number): FabricationPoint[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + d }, { x, y: y + d }];

/**
 * Tom's kitchen (Nov 30 2026), modelled: piece 1 runs along the wall from the
 * fridge, then turns 45 degrees up to the stove (115 x 50 overall); piece 2
 * runs from the stove's right side along the 45 degree wall and turns back
 * straight to the end of the run (118 x 35.5 overall). The stove keeps them apart.
 */
export function tomsKitchen(): CountertopFabricationSheet {
  const k = Math.SQRT1_2;
  const D = 25.5;
  // Piece 1: straight leg s long, 45 degree leg t, overall 115 x 50.
  const t = 50 - D * k;
  const s = 115 - t;
  const inner1 = s - (D * Math.SQRT2 - D);
  const straight1 = [{ x: 0, y: 0 }, { x: s, y: 0 }, { x: inner1, y: D }, { x: 0, y: D }];
  const angled1 = [{ x: s, y: 0 }, { x: s + t, y: t }, { x: s + t - D * k, y: t + D * k }, { x: inner1, y: D }];
  // Piece 2 (placed well to the right, past the stove): 45 degree leg rising 10, then straight.
  const ox = 200;
  const u = 35.5 - D;
  const innerX = ox + u + D - D * Math.SQRT2;
  const w = 118 - (u + D * k);
  const angled2 = [{ x: ox, y: 0 }, { x: ox + u, y: u }, { x: innerX, y: u + D }, { x: ox - D * k, y: D * k }];
  const straight2 = [{ x: ox + u, y: u }, { x: ox + u + w, y: u }, { x: ox + u + w, y: u + D }, { x: innerX, y: u + D }];
  return sheet([run("run-1", straight1), run("run-2", angled1), run("run-3", angled2), run("run-4", straight2)]);
}

/**
 * Tom's U kitchen (Nov 30 2026, 5:31 PM ET), modelled from the text description
 * of his screenshot. Room 144 wide x 120 deep, back wall at y = 0. Assumptions:
 * countertop depth 25.5; 45 degree corner bases with 36 in legs in both back
 * corners; the counter runs unbroken along the back wall, with the sink centred
 * on it (a 33 x 22 cutout at x = 72); left wall: corner, base 36-54, range
 * 54-84 (breaks the counter), B312 84-96, tall cabinet 96-120 (ends it); right
 * wall: corner, 3DB18 36-54, B30FH 54-84, 1/2 in filler to 84.5, then the
 * fridge bay (ends it).
 */
export function tomsUKitchen(options: { sink?: boolean } = {}): CountertopFabricationSheet {
  const D = 25.5;
  const W = 144;
  const leftCorner = [{ x: 0, y: 0 }, { x: 36, y: 0 }, { x: 36, y: D }, { x: D, y: 36 }, { x: 0, y: 36 }];
  const rightCorner = leftCorner.map((p) => ({ x: W - p.x, y: p.y })).reverse();
  const back = run("back", rect(36, 0, W - 72, D));
  if (options.sink !== false) {
    back.cutouts = [{
      kind: "sink", label: "Single-bowl sink", alongIn: 33, acrossIn: 22, centerFromStartIn: 36, centerFromFrontIn: 12.75,
      sizeSource: "design-footprint", notes: [], planCenter: { x: 72, y: 12.75 },
    }];
  }
  return sheet([
    run("left-corner", leftCorner),
    back,
    run("right-corner", rightCorner),
    run("left-a", rect(0, 36, D, 18)),
    run("left-b", rect(0, 84, D, 12)),
    run("right-a", rect(W - D, 36, D, 48.5)),
  ]);
}
