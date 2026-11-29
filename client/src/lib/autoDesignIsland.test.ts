import { describe, expect, it } from "vitest";
import {
  ISLAND_DEPTH_IN,
  ISLAND_MAX_LENGTH_IN,
  ISLAND_MIN_AISLE_IN,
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
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.zone.width).toBe(60);
    expect(plan.zone.width).toBeLessThanOrEqual(ISLAND_MAX_LENGTH_IN);
    expect(plan.zone.depth).toBe(ISLAND_DEPTH_IN);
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



