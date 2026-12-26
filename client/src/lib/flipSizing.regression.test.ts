import { describe, expect, it } from "vitest";
import { flipInchFieldError } from "@/components/flip/FlipLayoutItemCard";
import { normalizeStandardWallMounts, removeOverlappingPlacements } from "@/lib/design";
import { mapFlipHandoffToDesigner } from "@/lib/flipDesignerHandoff";
import { buildFlipPhase3Comparison, flipNewCabinetSizeFactor } from "@/lib/flipPhase3Quote";

const base = (label: string, leftIn: number, widthIn: number) => ({
  kind: "base_cabinet", label, leftIn, widthIn, heightIn: 34.5, bottomIn: 0, needsInput: false, fronts: [],
});
const hutch = (label: string, leftIn: number, widthIn: number, heightIn = 42) => ({
  kind: "wall_cabinet", label, leftIn, widthIn, heightIn, bottomIn: 36, needsInput: false, fronts: [],
});

/** Layout from live test project 60014, whose last base vanished in the designer. */
const items = [
  base("base_1", 11.75, 36), base("base_2", 47.75, 24), base("base_3", 71.75, 24),
  base("base_4", 95.72, 44.6), base("base_5", 140.25, 27),
  hutch("hutch_left", 11.75, 36), hutch("hutch_right", 134.62, 36),
];

const handoff = () => mapFlipHandoffToDesigner({
  version: 1, source: "flip-my-kitchen", projectId: 60014, isAda: false, mode: "new_construction", roomType: "kitchen",
  adaNotice: null, baseHeightIn: 34.5, counterHeightIn: 36, layoutPresetId: "flip-my-kitchen",
  room: { width: 180, depth: 120, ceilingHeight: 96 },
  walls: [{ id: 1, kind: "back", label: "Back Wall", lengthIn: 180, items }],
} as never);

describe("Flip to designer", () => {
  it("keeps all seven cabinets and leaves hutches on the counter", () => {
    const { placed, room } = handoff();
    // The same clean-up the designer runs on open; it used to delete base_5 silently.
    const opened = removeOverlappingPlacements(
      normalizeStandardWallMounts(placed.map(({ autoPlacedReason: _reason, ...item }) => item) as never, [], room),
      room,
    );
    expect(opened.rejected).toHaveLength(0);
    expect(opened.placed).toHaveLength(7);
    expect(opened.placed.filter((item) => item.placement === "wall").map((item) => item.mountBottom)).toEqual([36, 36]);
  });
});

describe("New Kitchen price follows cabinet size", () => {
  const quote = (widthIn: number) => buildFlipPhase3Comparison([base("b", 0, widthIn)]).newKitchen;
  it("leaves a 30 in base at its old price and moves with width", () => {
    expect(quote(30).cabinetCostUsd).toBe(280);
    expect(quote(12).cabinetCostUsd).toBeLessThan(200);
    expect(quote(42).cabinetCostUsd).toBeGreaterThan(330);
    expect(quote(42).totalUsd).toBeGreaterThan(quote(30).totalUsd);
  });
  it("tracks the Blanc Core price list within 10%", () => {
    const list: Array<[number, number]> = [[12, 201.29], [21, 263.23], [24, 294.75], [27, 324.06], [30, 376.59], [36, 419.17], [42, 457.88]];
    const scale = list.reduce((sum, [, usd]) => sum + usd, 0)
      / list.reduce((sum, [widthIn]) => sum + flipNewCabinetSizeFactor({ kind: "base_cabinet", widthIn, heightIn: 34.5 }), 0);
    for (const [widthIn, usd] of list) {
      const estimate = scale * flipNewCabinetSizeFactor({ kind: "base_cabinet", widthIn, heightIn: 34.5 });
      expect(Math.abs(estimate - usd) / usd).toBeLessThan(0.1);
    }
  });
  it("prices a short wall box below a full one, and lines add up to the total", () => {
    const short = flipNewCabinetSizeFactor({ kind: "wall_cabinet", widthIn: 30, heightIn: 12 });
    expect(short).toBeGreaterThan(0.5);
    expect(short).toBeLessThan(0.65);
    const side = buildFlipPhase3Comparison(items as never).newKitchen;
    expect(side.lines.reduce((sum, entry) => sum + entry.amountUsd, 0) + side.freightUsd).toBeCloseTo(side.totalUsd, 2);
  });
});

describe("Size fields", () => {
  it("shows an error for sizes that cannot be saved", () => {
    expect(flipInchFieldError("Width", "42 3/8")).toBeNull();
    expect(flipInchFieldError("Left", "0")).toBeNull();
    expect(flipInchFieldError("Width", "")).toBeNull();
    expect(flipInchFieldError("Width", "-42")).toBeTruthy();
    expect(flipInchFieldError("Width", "0")).toBeTruthy();
    expect(flipInchFieldError("Width", "wide")).toBeTruthy();
  });
});
