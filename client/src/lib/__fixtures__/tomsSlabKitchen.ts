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

