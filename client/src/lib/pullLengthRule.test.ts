import { describe, expect, it } from "vitest";
import {
  MAX_PULL_LENGTH_BY_CABINET_WIDTH_IN,
  PULL_LENGTH_RULE_MAX_WIDTH_IN,
  PULL_LENGTH_RULE_MIN_WIDTH_IN,
  attemptPlacePull,
  formatPullInches,
  maxPullLengthInForCabinetWidth,
  parsePullLengthIn,
  pullPlacementForCabinet,
} from "./pullLengthRule";

const FIFTEEN_INCH_BAR_PULL = 15;
const NAPLES_FIFTEEN_BAR_PULL = 15 + 11 / 16;

describe("pull length brackets, 12 through 42 inches", () => {
  it("lists every inch from 12 through 42 exactly once", () => {
    const widths = MAX_PULL_LENGTH_BY_CABINET_WIDTH_IN.map((row) => row.widthIn);
    expect(widths[0]).toBe(PULL_LENGTH_RULE_MIN_WIDTH_IN);
    expect(widths[widths.length - 1]).toBe(PULL_LENGTH_RULE_MAX_WIDTH_IN);
    expect(widths).toEqual(Array.from({ length: 31 }, (_, index) => 12 + index));
    expect(new Set(widths).size).toBe(widths.length);
  });

  it("keeps the maximum about two fifths of the width and under the one-third-plus clearance cap", () => {
    const expected: Record<number, number> = {
      12: 4.875,
      15: 6,
      18: 7.25,
      24: 9.625,
      30: 12,
      36: 14.5,
      42: 16.875,
    };
    for (const [width, max] of Object.entries(expected)) {
      expect(maxPullLengthInForCabinetWidth(Number(width)), `${width} in`).toBe(max);
    }
    expect(maxPullLengthInForCabinetWidth(9)).toBe(expected[12]);
    expect(maxPullLengthInForCabinetWidth(48)).toBe(expected[42]);
    expect(maxPullLengthInForCabinetWidth(16.5)).toBe(maxPullLengthInForCabinetWidth(16));
  });
});

describe("a 15-inch bar pull", () => {
  const tall = (widthIn: number) => ({ width: widthIn, height: 34.5, masterCode: `B${widthIn}` });

  it.each([12, 15, 18, 24, 30, 36])("is blocked on a %i-inch cabinet", (widthIn) => {
    const decision = attemptPlacePull({ pullLengthIn: FIFTEEN_INCH_BAR_PULL, cabinet: tall(widthIn) });
    expect(decision.placed).toBe(false);
    expect(decision.reason).toContain(`${widthIn}″ cabinet`);
    expect(decision.reason).toContain("15″ pull is too long");
  });

  it("may be placed on a 42-inch cabinet that is not a short front", () => {
    const decision = attemptPlacePull({ pullLengthIn: FIFTEEN_INCH_BAR_PULL, cabinet: tall(42) });
    expect(decision.placed).toBe(true);
    expect(decision.reason).toBeNull();
    expect(decision.maxPullLengthIn).toBe(16.875);
  });

  it("is blocked on a wide bridge because the short front governs, not the width", () => {
    const bridge = {
      uid: "bridge",
      masterCode: "WR4212",
      width: 42,
      height: 12,
      overRangeMicrowaveBridge: true,
      placement: "wall",
    };
    const blocked = attemptPlacePull({ pullLengthIn: FIFTEEN_INCH_BAR_PULL, cabinet: bridge });
    expect(blocked.placed).toBe(false);
    expect(blocked.bridge).toBe(true);
    expect(blocked.governingSizeIn).toBe(12);
    expect(blocked.reason).toContain("bridge cabinet");
    // The same 42-inch width without the bridge flag and at full height is allowed.
    expect(pullPlacementForCabinet({ pullLengthIn: FIFTEEN_INCH_BAR_PULL, cabinet: tall(42) }).placed).toBe(true);
  });

  it("blocks the catalog 15-11/16 inch Naples bar pull on a narrow cabinet and on a 30-inch-tall bridge", () => {
    expect(parsePullLengthIn('399 mm (15-11/16") Overall Length 7/16" Diameter Steel Cabinet Bar Pull')).toBeCloseTo(NAPLES_FIFTEEN_BAR_PULL, 5);
    const narrow = attemptPlacePull({
      pullLengthIn: NAPLES_FIFTEEN_BAR_PULL,
      cabinet: { width: 15, height: 34.5, masterCode: "B15" },
    });
    expect(narrow.placed).toBe(false);
    expect(narrow.reason).toContain("15-11/16″ pull is too long");
    const bridge = attemptPlacePull({
      pullLengthIn: NAPLES_FIFTEEN_BAR_PULL,
      cabinet: { width: 42, height: 30, refrigeratorAssemblyRole: "bridge", masterCode: "WR4230" },
    });
    expect(bridge.placed).toBe(false);
    expect(bridge.reason).toContain("bridge cabinet");
    expect(bridge.maxPullLengthIn).toBe(12);
  });

  it("reads overall length and ignores center-to-center and knob diameters", () => {
    expect(parsePullLengthIn("14-1/8 inch Bar Pull")).toBeCloseTo(14.125, 5);
    expect(parsePullLengthIn('15 inch Bar Pull')).toBe(15);
    expect(parsePullLengthIn('329mm Overall Length Square Cabinet Bar Pull')).toBeCloseTo(329 / 25.4, 5);
    expect(parsePullLengthIn('1-1/4" Diameter Rope Trim Cabinet Knob')).toBeNull();
    expect(formatPullInches(15 + 11 / 16)).toBe("15-11/16");
  });

  it("does not block a pull when the cabinet width is unknown", () => {
    expect(attemptPlacePull({ pullLengthIn: 15, cabinet: { masterCode: "B" } }).placed).toBe(true);
  });
});
