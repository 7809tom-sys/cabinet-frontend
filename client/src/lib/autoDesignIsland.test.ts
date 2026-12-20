import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  ISLAND_BASE_DEPTH_IN,
  ISLAND_DEPTH_IN,
  ISLAND_MAX_LENGTH_IN,
  ISLAND_MIN_AISLE_IN,
  islandClearanceToWalls,
  fillIslandRun,
  planAutoDesignIsland,
} from "./autoDesignIsland";

describe("Auto-Design island plan", () => {
  const baseWidths = [18, 24, 27, 30, 33, 36];

  it("centres a standard island on the floor with a real aisle to the perimeter", () => {
    const plan = planAutoDesignIsland({
      roomWidthIn: 144,
      roomDepthIn: 166,
      perimeterDepthIn: 24,
      perimeterRunLengthIn: 138,
      selectedRunWidthsIn: baseWidths,
      // One-sided island; back-to-back islands are covered in autoDesignIslandRules.test.ts.
      bothSides: false,
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.zone.width).toBe(60);
    expect(plan.zone.width).toBeLessThanOrEqual(ISLAND_MAX_LENGTH_IN);
    expect(plan.zone.depth).toBe(ISLAND_BASE_DEPTH_IN);
    expect(plan.zone.x).toBeCloseTo((144 - 60) / 2, 6);
    expect(plan.zone.y).toBeCloseTo(24 + ISLAND_MIN_AISLE_IN, 6);
    expect(plan.aisleIn).toBe(ISLAND_MIN_AISLE_IN);
    // The run is source-priced widths that add up to the island length.
    expect(plan.runWidthsIn.reduce((sum, width) => sum + width, 0)).toBe(60);
    expect(plan.runWidthsIn.every((width) => baseWidths.includes(width))).toBe(true);
  });

  it("refuses a room that has no floor left for the aisle", () => {
    const plan = planAutoDesignIsland({
      roomWidthIn: 120,
      roomDepthIn: 166,
      perimeterDepthIn: 24,
      selectedRunWidthsIn: baseWidths,
    });
    expect(plan.ok).toBe(false);
    if (plan.ok) return;
    expect(plan.reason).toContain(String(ISLAND_MIN_AISLE_IN));
  });

  it("keeps the requested length when the room allows it", () => {
    const plan = planAutoDesignIsland({
      roomWidthIn: 200,
      roomDepthIn: 180,
      perimeterDepthIn: 24,
      selectedRunWidthsIn: baseWidths,
      requestedLengthIn: 60,
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.zone.width).toBe(60);
    expect(plan.zone.width).toBeLessThanOrEqual(ISLAND_MAX_LENGTH_IN);
    expect(plan.runWidthsIn.reduce((sum, width) => sum + width, 0)).toBeLessThanOrEqual(60);
  });
});

describe("island run fill", () => {
  it("fills largest-first and returns the boxes left to right", () => {
    expect(fillIslandRun(96, [24, 30, 36, 18])).toEqual([24, 36, 36]);
    expect(fillIslandRun(60, [18, 24, 30, 36])).toEqual([24, 36]);
  });

  it("never invents a width the line does not sell", () => {
    expect(fillIslandRun(40, [18, 24, 30, 36])).toEqual([36]);
    expect(fillIslandRun(20, [24, 30])).toEqual([]);
  });
});




describe("seating the planned island run", () => {
  it("puts every planned box on the island's front face, left to right", async () => {
    const { planAutoDesignIsland, seatAutoDesignIslandRun } = await import("./autoDesignIsland");
    const plan = planAutoDesignIsland({
      roomWidthIn: 200,
      roomDepthIn: 180,
      perimeterDepthIn: 24,
      selectedRunWidthsIn: [24, 30, 36],
      requestedLengthIn: 60,
      // Front face only; both faces are covered in autoDesignIslandRules.test.ts.
      bothSides: false,
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    let uid = 0;
    const seated = seatAutoDesignIslandRun({
      plan,
      pool: [
        { id: 1, masterCode: "B24", description: "24 base", width: 24, depth: 24, height: 34.5, placement: "base" },
        { id: 2, masterCode: "B30", description: "30 base", width: 30, depth: 24, height: 34.5, placement: "base" },
        { id: 3, masterCode: "B36", description: "36 base", width: 36, depth: 24, height: 34.5, placement: "base" },
      ],
      makeUid: () => `island-${++uid}`,
    });
    expect(seated.cabinets).toHaveLength(plan.runWidthsIn.length);
    expect(new Set(seated.cabinets.map((cabinet) => cabinet.uid)).size).toBe(seated.cabinets.length);
    // Every box sits inside the island's own footprint, not on the perimeter.
    for (const cabinet of seated.cabinets) {
      expect(cabinet.x).toBeGreaterThanOrEqual(seated.zone.x - 0.01);
      expect(cabinet.x).toBeLessThanOrEqual(seated.zone.x + seated.zone.width + 0.01);
      expect(cabinet.y).toBeGreaterThanOrEqual(seated.zone.y - 0.01);
      expect(cabinet.y).toBeLessThanOrEqual(seated.zone.y + seated.zone.depth + 0.01);
    }
    // Left to right in the same order the plan filled them.
    const lefts = seated.cabinets.map((cabinet) => cabinet.x).sort((a, b) => a - b);
    expect(lefts[0]).toBeLessThan(lefts[lefts.length - 1]!);
  });
});

describe("island aisle measured to a real 45 degree wall", () => {
  it("measures straight to a diagonal wall, not to the room box", () => {
    const clearance = islandClearanceToWalls(
      { x: 0, y: 0, width: 10, depth: 10 },
      [{ x1: 20, y1: 0, x2: 20, y2: 10 }],
    );
    expect(clearance).toBeCloseTo(10, 5);
    // A 45 degree line running past the corner: nearest point is the corner offset.
    const diagonal = islandClearanceToWalls(
      { x: 0, y: 0, width: 10, depth: 10 },
      [{ x1: 12, y1: 12, x2: 30, y2: 30 }],
    );
    expect(diagonal).toBeLessThan(5);
    expect(diagonal).toBeGreaterThan(0);
  });

  it("moves the island clear when a diagonal wall cuts inside the aisle (shift/shorten, Dec 19 2026)", () => {
    const plan = planAutoDesignIsland({
      roomWidthIn: 144,
      roomDepthIn: 166,
      perimeterDepthIn: 24,
      selectedRunWidthsIn: [24, 30, 36],
      wallSegmentsIn: [{ x1: 100, y1: 110, x2: 140, y2: 150 }],
    });
    // Used to refuse; now the island is shifted to keep the 42 in aisle.
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const diagonal = [{ x1: 100, y1: 110, x2: 140, y2: 150 }];
    expect(islandClearanceToWalls({ ...plan.zone, depth: plan.zone.depth + 1.5 }, diagonal)).toBeGreaterThanOrEqual(42);
  });

  it("keeps the island when the 45 degree wall is far enough away", () => {
    const plan = planAutoDesignIsland({
      roomWidthIn: 144,
      roomDepthIn: 166,
      perimeterDepthIn: 24,
      selectedRunWidthsIn: [24, 30, 36],
      wallSegmentsIn: [{ x1: 0, y1: 0, x2: 144, y2: 0 }],
    });
    expect(plan.ok).toBe(true);
  });
});



describe("the Auto-Design island gets a real countertop", () => {
  it("produces one island slab once the planned run is seated", async () => {
    const { planAutoDesignIsland, seatAutoDesignIslandRun } = await import("./autoDesignIsland");
    const { islandCountertopRects } = await import("./islandScene");
    const plan = planAutoDesignIsland({
      roomWidthIn: 200,
      roomDepthIn: 180,
      perimeterDepthIn: 24,
      selectedRunWidthsIn: [24, 36],
      requestedLengthIn: 96,
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    let uid = 0;
    const seated = seatAutoDesignIslandRun({
      plan,
      pool: [
        { id: 1, masterCode: "B24", description: "24 base", width: 24, depth: 24, height: 34.5, placement: "base" },
        { id: 2, masterCode: "B36", description: "36 base", width: 36, depth: 24, height: 34.5, placement: "base" },
      ],
      makeUid: () => `island-slab-${++uid}`,
    });
    const rects = islandCountertopRects(seated.zone, seated.cabinets);
    expect(rects).toHaveLength(1);
    // The slab covers the island's own run plus its overhang, not the perimeter.
    expect(rects[0]!.width).toBeGreaterThanOrEqual(seated.zone.width);
    expect(rects[0]!.depth).toBeGreaterThanOrEqual(seated.zone.depth - 0.01);
  });
});


describe("the Designer wires the island into the measured build", () => {
  it("plans, seats and sets the island zone from buildAutoDesignLayout", () => {
    // Source-level guard in the same style as the rest of the Auto-Design suite:
    // if the wiring is removed, the island stops being built and this fails.
    const source = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");
    const start = source.indexOf("const buildAutoDesignLayout");
    const end = source.indexOf("const completeAutoDesignLayout", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const build = source.slice(start, end);
    expect(build).toContain("input.intake?.islandOrPeninsula !== \"peninsula\"");
    expect(build).toContain("planAutoDesignIsland({");
    expect(build).toContain("seatAutoDesignIslandRun({ plan: islandPlan, pool, makeUid })");
    expect(build).toContain("setIsland(islandSeat.zone)");
    expect(build).toContain("wallSegmentsIn:");
  });
});

