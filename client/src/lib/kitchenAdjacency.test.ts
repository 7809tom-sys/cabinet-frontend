import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM, wallPlacementAt, wallRunFrame, wallRunJoinAt, wallRunOffset, type DesignCabinet, type PlacedCabinet } from "./design";
import { planAutoDesignBaseSegment } from "./autoDesignSeamFillers";
import { applyAutoDesignWiggleRoom, type AutoDesignAnchorOrigin } from "./designerLayoutRules";
import {
  HEAVY_COOK_LANDING_IN,
  OPEN_QUESTION_TWENTY_FOUR_INCH_CABINET_BOTTOM_IN,
  SMALL_RANGE_NEIGHBOR_BELOW_IN,
  WALL_RUN_TOP_IN,
  measureWorkLegIn,
  rangeBridgeSpec,
  reviewAfterShift,
  reviewHeavyCookLandings,
  reviewKitchenAdjacency,
  separateRangeAndRefrigerator,
} from "./kitchenAdjacency";
import { KITCHEN_ADJACENCY_RULES } from "./kitchenAdjacencyRules";

function placed(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode" | "placement">): PlacedCabinet {
  const room = { ...DEFAULT_ROOM, width: 144 };
  const width = partial.width ?? 30;
  const spot = wallPlacementAt(partial.wallOffset ?? partial.x ?? 0, width, partial.depth ?? 24, "bottom", room);
  return {
    cabinetId: 1,
    description: partial.description ?? partial.masterCode,
    category: "Base",
    subCategory: null,
    x: spot.x,
    y: spot.y,
    width,
    depth: 24,
    height: 34.5,
    rotation: spot.rotation,
    wallId: spot.wallId,
    wallOffset: spot.wallOffset,
    numberOfDoors: 1,
    numberOfDrawers: 0,
    ...partial,
  } as PlacedCabinet;
}

describe("adjacency rule catalog", () => {
  it("lists all 49 rules with an id and a source", () => {
    expect(KITCHEN_ADJACENCY_RULES).toHaveLength(49);
    expect(new Set(KITCHEN_ADJACENCY_RULES.map((rule) => rule.number)).size).toBe(49);
    for (const rule of KITCHEN_ADJACENCY_RULES) {
      expect(rule.id.length).toBeGreaterThan(0);
      expect(rule.sources.length).toBeGreaterThan(0);
      expect(["auto", "suggest", "review", "skipped"]).toContain(rule.enforcement);
    }
  });
});

describe("range bridge vertical rules", () => {
  it("sizes the bridge so its top lands on the upper run beside it", () => {
    // 30" uppers finish at 84", so a bridge on the 72" microwave datum is 12" tall:
    // the owner's 12-inch wall cabinet above the range (W3012 for a 30" range).
    expect(rangeBridgeSpec({ rangeWidthIn: 30, hangsBelow: true, wallCabinetHeightIn: 30 }))
      .toMatchObject({ code: "W3012", heightIn: 12, bottomIn: 72, topIn: 84, depthIn: 12 });
    // 42" uppers finish at 96", so the same datum takes a 24" bridge.
    expect(rangeBridgeSpec({ rangeWidthIn: 30, hangsBelow: true, wallCabinetHeightIn: 42 }))
      .toMatchObject({ code: "W3024", heightIn: 24, bottomIn: 72, topIn: 96 });
    // A 36" range takes a 36" wide bridge, not a 30" one.
    expect(rangeBridgeSpec({ rangeWidthIn: 36, hangsBelow: true, wallCabinetHeightIn: 30 }))
      .toMatchObject({ code: "W3612", widthIn: 36, bottomIn: 72, topIn: 84 });
    // Nothing under the bridge: it hangs from 66" and still tops on the upper line.
    expect(rangeBridgeSpec({ rangeWidthIn: 33, hangsBelow: false, wallCabinetHeightIn: 30 }))
      .toMatchObject({ code: "W3318", heightIn: 18, bottomIn: 66, topIn: 84 });
    expect(OPEN_QUESTION_TWENTY_FOUR_INCH_CABINET_BOTTOM_IN).toBe(66);
    expect(OPEN_QUESTION_TWENTY_FOUR_INCH_CABINET_BOTTOM_IN + 24).toBe(90);
  });

  it("snaps to a bridge box the line actually sells", () => {
    // A frameless line sells its 30" class as 30¼" uppers (top 84¼") and stores the
    // 12" bridge as 12⅝". The spec returns the real catalog SKU, and its top is the
    // one closest to that run's top line.
    const frameless = [
      { placement: "wall" as const, masterCode: "W3030", description: "30 x 30 wall", subCategory: "Standard Wall", width: "30", height: "30.25" },
      { placement: "wall" as const, masterCode: "W3012", description: "30 x 12 wall", subCategory: "Standard Wall", width: "30", height: "12.63" },
      { placement: "wall" as const, masterCode: "W3018", description: "30 x 18 wall", subCategory: "Bridge / Stacker", width: "30", height: "17.63" },
    ];
    const spec = rangeBridgeSpec({ rangeWidthIn: 30, hangsBelow: true, wallCabinetHeightIn: 30, wallCatalog: frameless });
    expect(spec.code).toBe("W3012");
    expect(spec.heightIn).toBe(12.63);
    // The run's 84¼" top line rules out the 18" box; the 12" bridge wins.
    expect(spec.topIn).toBeCloseTo(84.63, 6);
  });
});

describe("heavy-cooking landings", () => {
  const room = { ...DEFAULT_ROOM, width: 144 };

  it("treats bases under 15 inches, fillers, and tall units as small cabinets beside the range", () => {
    expect(SMALL_RANGE_NEIGHBOR_BELOW_IN).toBe(HEAVY_COOK_LANDING_IN);
    const range = placed({ uid: "range", masterCode: "RANGE-30", description: "30 inch range", placement: "appliance", width: 30, wallOffset: 40 });
    const spice = placed({ uid: "spice", masterCode: "B12", description: "12 inch base", placement: "base", width: 12, wallOffset: 28 });
    const findings = reviewHeavyCookLandings([range, spice], room);
    expect(findings.some((finding) => finding.ruleId === "heavy-cook-landing")).toBe(true);
    expect(findings.map((finding) => finding.description).join(" ")).toMatch(/under 15/);
  });

  it("does not place a 12 inch cabinet against the range for a heavy cook", () => {
    const catalog = [12, 9].map((width, index) => ({
      id: index + 1,
      masterCode: `B${width}`,
      description: `${width} inch base cabinet`,
      category: "Base",
      subCategory: "Base",
      width: String(width),
      height: "34.5",
      depth: "24",
      placement: "base",
      numberOfDoors: 1,
      numberOfDrawers: 0,
    })) as DesignCabinet[];
    const fill = planAutoDesignBaseSegment({
      length: 12,
      catalog,
      rangeAtStart: true,
      rangeAtEnd: false,
      heavyCookLanding: true,
    });
    expect(fill.items).toEqual([]);
    expect(fill.note).toMatch(/15/);
  });
});

describe("range and refrigerator spacing", () => {
  it("shifts them at most 3 inches so a 15 inch cabinet can sit between them", () => {
    const room = { ...DEFAULT_ROOM, width: 144 };
    const range = placed({ uid: "range", masterCode: "RANGE-30", description: "30 inch range", placement: "appliance", width: 30, wallOffset: 20 });
    const fridge = placed({ uid: "fridge", masterCode: "FRIDGE-36", description: "36 inch refrigerator", placement: "appliance", width: 36, wallOffset: 62 });
    const before = wallRunOffset(fridge, "bottom", room) - (wallRunOffset(range, "bottom", room) + 30);
    expect(before).toBeCloseTo(12, 1);
    const result = separateRangeAndRefrigerator({
      placed: [range, fridge],
      room,
      origins: [
        { uid: "range", originalStart: wallRunOffset(range, "bottom", room) },
        { uid: "fridge", originalStart: wallRunOffset(fridge, "bottom", room) },
      ],
    });
    const movedRange = result.placed.find((item) => item.uid === "range")!;
    const movedFridge = result.placed.find((item) => item.uid === "fridge")!;
    const gap = wallRunOffset(movedFridge, "bottom", room) - (wallRunOffset(movedRange, "bottom", room) + 30);
    expect(gap).toBeGreaterThanOrEqual(15 - 0.05);
    for (const item of [movedRange, movedFridge]) {
      const origin = item.uid === "range" ? wallRunOffset(range, "bottom", room) : wallRunOffset(fridge, "bottom", room);
      expect(Math.abs(wallRunOffset(item, "bottom", room) - origin)).toBeLessThanOrEqual(3.05);
    }
    expect(result.flags).toEqual([]);
  });

  it("honours the Setup Step 2 lock: a range the designer said cannot move stays put", () => {
    // Tom, Nov 14 2026: the Yes/No check marks in Setup Step 2 exist so the build
    // follows them. "No" on the range hookup locks the range, so the refrigerator
    // has to take the jog instead of the range moving anyway.
    const room = { ...DEFAULT_ROOM, width: 144 };
    const range = placed({ uid: "range", masterCode: "RANGE-30", description: "30 inch range", placement: "appliance", width: 30, wallOffset: 20 });
    const fridge = placed({ uid: "fridge", masterCode: "FRIDGE-36", description: "36 inch refrigerator", placement: "appliance", width: 36, wallOffset: 62 });
    const result = separateRangeAndRefrigerator({
      placed: [range, fridge],
      room,
      origins: [
        { uid: "range", originalStart: wallRunOffset(range, "bottom", room) },
        { uid: "fridge", originalStart: wallRunOffset(fridge, "bottom", room) },
      ],
      fixedUids: ["range"],
    });
    const movedRange = result.placed.find((item) => item.uid === "range")!;
    const movedFridge = result.placed.find((item) => item.uid === "fridge")!;
    // The locked range keeps its measured spot exactly.
    expect(wallRunOffset(movedRange, "bottom", room)).toBeCloseTo(wallRunOffset(range, "bottom", room), 5);
    // The refrigerator moves instead, inside its own 3 inch cap.
    const fridgeShift = Math.abs(wallRunOffset(movedFridge, "bottom", room) - wallRunOffset(fridge, "bottom", room));
    expect(fridgeShift).toBeGreaterThan(0);
    expect(fridgeShift).toBeLessThanOrEqual(3.05);
  });

  it("never slides a refrigerator the person already placed when opening the range gap", () => {
    const room = { ...DEFAULT_ROOM, width: 144 };
    const range = placed({ uid: "range", masterCode: "RANGE-30", description: "30 inch range", placement: "appliance", width: 30, wallOffset: 20 });
    const fridge = placed({ uid: "fridge", masterCode: "FRIDGE-36", description: "36 inch refrigerator", placement: "appliance", width: 36, wallOffset: 62 });
    const result = separateRangeAndRefrigerator({
      placed: [range, fridge],
      room,
      origins: [
        { uid: "range", originalStart: wallRunOffset(range, "bottom", room) },
        { uid: "fridge", originalStart: wallRunOffset(fridge, "bottom", room) },
      ],
      fixedRefrigeratorUids: ["fridge"],
    });
    const movedFridge = result.placed.find((item) => item.uid === "fridge")!;
    // The fixed anchor keeps its exact along-wall position...
    expect(wallRunOffset(movedFridge, "bottom", room)).toBeCloseTo(wallRunOffset(fridge, "bottom", room), 5);
    expect(movedFridge.x).toBe(fridge.x);
    // ...and the range takes the whole jog instead, still inside its own cap.
    const movedRange = result.placed.find((item) => item.uid === "range")!;
    const rangeShift = Math.abs(wallRunOffset(movedRange, "bottom", room) - wallRunOffset(range, "bottom", room));
    expect(rangeShift).toBeGreaterThan(0);
    expect(rangeShift).toBeLessThanOrEqual(3.05);
  });

  it("flags a manual layout whose fillers are the only thing between the range and refrigerator", () => {
    const room = { ...DEFAULT_ROOM, width: 180 };
    const range = placed({ uid: "range", masterCode: "RANGE-30", description: "30 inch range", placement: "appliance", width: 30, wallOffset: 0 });
    const filler = placed({ uid: "fill", masterCode: "BF3", description: "3 inch filler", placement: "base", width: 18, wallOffset: 30 });
    const fridge = placed({ uid: "fridge", masterCode: "FRIDGE-36", description: "36 inch refrigerator", placement: "appliance", width: 36, wallOffset: 48 });
    const report = reviewKitchenAdjacency({ room, placed: [range, filler, fridge], openings: [], island: null, usage: { uses: [], skipped: true } });
    expect(report.findings.some((finding) => finding.id.startsWith("adjacency:range-fridge-gap"))).toBe(true);
  });
});

describe("refrigerator landing", () => {
  it("flags a cabinet flush against the refrigerator (zero landing)", () => {
    // Tom's guide: "plan for at least 15 inches of counter beside the refrigerator".
    // A sink base butted to the fridge is landing 0, and the old check ignored
    // anything at or below half an inch, so this shipped unreported.
    const room = { ...DEFAULT_ROOM, width: 180 };
    const fridge = placed({ uid: "fridge", masterCode: "FRIDGE-36", description: "36 inch refrigerator", placement: "appliance", width: 36, wallOffset: 0 });
    const sink = placed({ uid: "sink", masterCode: "SB36", description: "Sink Base 36", placement: "base", width: 36, wallOffset: 36 });
    const report = reviewKitchenAdjacency({ room, placed: [fridge, sink], openings: [], island: null, usage: { uses: [], skipped: true } });
    const hit = report.findings.find((entry) => entry.id.includes("fridge-landing"));
    expect(hit).toBeTruthy();
    expect(hit!.detail).toMatch(/flush/i);
  });

  it("stays quiet when the landing meets the rule", () => {
    const room = { ...DEFAULT_ROOM, width: 220 };
    const fridge = placed({ uid: "fridge", masterCode: "FRIDGE-36", description: "36 inch refrigerator", placement: "appliance", width: 36, wallOffset: 0 });
    const landing = placed({ uid: "landing", masterCode: "B15", description: "15 inch base", placement: "base", width: 15, wallOffset: 36 });
    const report = reviewKitchenAdjacency({ room, placed: [fridge, landing], openings: [], island: null, usage: { uses: [], skipped: true } });
    expect(report.findings.some((entry) => entry.id.includes("fridge-landing"))).toBe(false);
  });
});

describe("post-shift checks", () => {
  it("lets a sink slide up to the 2 inch anchor cap and then suggests recentering it on the window", () => {
    // 122 wide: a half inch slide lets the run close exactly, which is inside the
    // owner's 2 inch anchor cap and still leaves the sink off its window.
    const room = { ...DEFAULT_ROOM, width: 122 };
    const spot = wallPlacementAt(45, 36, 24, "bottom", room);
    const sink = {
      uid: "sink-1",
      cabinetId: 4,
      masterCode: "SB36",
      description: "Sink Base 36",
      placement: "base",
      ...spot,
      width: 36,
      depth: 24,
      height: 34.5,
      rotation: spot.rotation,
      wallId: spot.wallId,
      wallOffset: spot.wallOffset,
      numberOfDoors: 2,
      numberOfDrawers: 0,
    } as PlacedCabinet;
    const catalog = [36, 30, 24, 18, 12].map((width, index) => ({
      id: index + 1,
      masterCode: `B${width}`,
      description: `${width} inch base cabinet`,
      category: "Base",
      width: String(width),
      height: "34.5",
      depth: "24",
      placement: "base",
      numberOfDoors: 1,
      numberOfDrawers: 0,
    })) as DesignCabinet[];
    const origin: AutoDesignAnchorOrigin = { uid: sink.uid, kind: "sink", wallId: "bottom", originalStart: 45 };
    const shifted = applyAutoDesignWiggleRoom({
      placed: [sink],
      room,
      openings: [{ uid: "window-1", kind: "window", label: "Sink window", side: "bottom", offset: 45, width: 36, height: 36, sill: 42 }],
      catalog,
      origins: [origin],
    });
    const start = wallRunOffset(shifted.placed[0]!, "bottom", room);
    // The owner's 2 inch anchor cap: a measured sink never leaves its window by more.
    expect(Math.abs(start - 45)).toBeLessThanOrEqual(2 + 1e-6);
    for (const move of shifted.moves) expect(move.kind).toBe("sink");
    const review = reviewAfterShift({
      placed: shifted.placed,
      room,
      openings: [{ uid: "window-1", kind: "window", label: "Sink window", side: "bottom", offset: 45, width: 36, height: 36, sill: 42 }],
      usage: { uses: [], skipped: true },
    });
    expect(review.findings.some((finding) => finding.ruleId === "sink-on-window" && finding.severity === "suggestion")).toBe(true);
  });
});

describe("landing measurements that cross a joined corner", () => {
  const ROOM = { ...DEFAULT_ROOM, width: 144, depth: 120 };
  const place = (
    wall: "top" | "bottom" | "left" | "right",
    offset: number,
    partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "uid" | "masterCode">,
  ): PlacedCabinet => {
    const width = Number(partial.width ?? 30);
    const spot = wallPlacementAt(offset, width, Number(partial.depth ?? 24), wall, ROOM);
    return {
      cabinetId: 1,
      description: partial.masterCode,
      category: "Base",
      subCategory: null,
      placement: "base",
      width,
      depth: 24,
      height: 34.5,
      numberOfDoors: 1,
      numberOfDrawers: 0,
      ...partial,
      x: spot.x,
      y: spot.y,
      rotation: spot.rotation,
      wallId: spot.wallId,
      wallOffset: spot.wallOffset,
    } as PlacedCabinet;
  };
  /** The joined run at the end of the bottom wall, and the offset where its cabinets reach the corner. */
  const cornerAtBottomEnd = () => {
    const frame = wallRunFrame("bottom", ROOM)!;
    const join = wallRunJoinAt(frame, "end", ROOM)!;
    const startsAtCorner = Math.hypot(join.frame.start.x - frame.end.x, join.frame.start.y - frame.end.y) <= 0.02;
    return { wall: join.frame.id as "top" | "bottom" | "left" | "right", startsAtCorner, length: join.frame.length };
  };

  it("counts the joined run on the other wall as sink landing instead of reading 0", () => {
    const corner = cornerAtBottomEnd();
    const sink = place("bottom", 108, { uid: "sink", masterCode: "SB36", width: 36, description: '36" Sink Base Cabinet' });
    const left = place("bottom", 84, { uid: "left", masterCode: "B24", width: 24 });
    const across = place(corner.wall, corner.startsAtCorner ? 0 : corner.length - 18, { uid: "across", masterCode: "B18", width: 18 });
    const report = reviewKitchenAdjacency({
      placed: [sink, left, across], room: ROOM, openings: [], island: null, usage: { uses: [], skipped: true },
    });
    const gate = report.findings.filter((entry) => entry.ruleId === "sink-landing");
    expect(gate, gate.map((entry) => entry.description).join(" ")).toEqual([]);
  });

  it("counts the joined run on the other wall as range landing instead of reading 0", () => {
    const corner = cornerAtBottomEnd();
    const range = place("bottom", 114, { uid: "range", masterCode: "RANGE-30", description: '30" Range', width: 30, placement: "appliance" });
    const left = place("bottom", 99, { uid: "left", masterCode: "B15", width: 15 });
    const across = place(corner.wall, corner.startsAtCorner ? 0 : corner.length - 15, { uid: "across", masterCode: "B15", width: 15 });
    const report = reviewKitchenAdjacency({
      placed: [range, left, across], room: ROOM, openings: [], island: null, usage: { uses: [], skipped: true },
    });
    const gate = report.findings.filter((entry) => entry.ruleId === "range-landing");
    expect(gate, gate.map((entry) => entry.description).join(" ")).toEqual([]);
  });

  it("accepts a nearby island as refrigerator landing when the run itself gives none", () => {
    const fridge = place("bottom", 0, {
      uid: "fridge", masterCode: "FRIDGE-36", description: '36" Refrigerator', width: 36, depth: 30,
      category: "Appliance", placement: "appliance",
    });
    const pantry = place("bottom", 36, { uid: "pantry", masterCode: "UOC3690", description: '36" Oven Pantry', width: 36, height: 90, placement: "tall" });
    const island = { x: 60, y: 60, width: 60, depth: 36 };
    const report = reviewKitchenAdjacency({
      placed: [fridge, pantry], room: ROOM, openings: [], island, usage: { uses: [], skipped: true },
    });
    const gate = report.findings.filter((entry) => entry.ruleId === "fridge-landing");
    expect(gate, gate.map((entry) => entry.description).join(" ")).toEqual([]);
  });

  it("exempts an over-the-range microwave from the 54 inch check", () => {
    const range = place("bottom", 60, { uid: "range", masterCode: "RANGE-30", description: '30" Range', width: 30, placement: "appliance" });
    const otr = place("bottom", 60, { uid: "mw", masterCode: "MW-30", description: '30" Over-Range Microwave', width: 30, depth: 15, height: 17, placement: "appliance", mountBottom: 60 });
    const report = reviewKitchenAdjacency({
      placed: [range, otr], room: ROOM, openings: [], island: null, usage: { uses: [], skipped: true },
    });
    expect(report.findings.some((entry) => entry.ruleId === "microwave-location")).toBe(false);

    const away = place("bottom", 0, { uid: "mw-away", masterCode: "MW-30", description: '30" Microwave', width: 30, depth: 15, height: 17, placement: "appliance", mountBottom: 60 });
    const other = reviewKitchenAdjacency({
      placed: [range, away], room: ROOM, openings: [], island: null, usage: { uses: [], skipped: true },
    });
    expect(other.findings.some((entry) => entry.ruleId === "microwave-location")).toBe(true);
  });

  it("never reports the same finding twice", () => {
    const sink = place("bottom", 60, { uid: "sink", masterCode: "SB36", width: 36, description: '36" Sink Base Cabinet' });
    const report = reviewKitchenAdjacency({
      placed: [sink], room: ROOM, openings: [], island: null, usage: { uses: [], skipped: true },
    });
    const ids = report.findings.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("work triangle and island aisle", () => {
  const ROOM = { ...DEFAULT_ROOM, width: 144, depth: 120 };

  it("measures a straight leg when nothing blocks it", () => {
    expect(measureWorkLegIn({ x: 0, y: 0 }, { x: 120, y: 0 }, [])).toBe(120);
  });

  it("walks around an island instead of through it", () => {
    const direct = measureWorkLegIn({ x: 0, y: 0 }, { x: 120, y: 0 }, []);
    const around = measureWorkLegIn({ x: 0, y: 0 }, { x: 120, y: 0 }, [{ minX: 50, minY: -18, width: 20, depth: 36 }]);
    expect(around).toBeGreaterThan(direct);
    // The padded corner route, not a straight line: 60 + 6 pad one way, then back.
    expect(around).toBeGreaterThan(130);
  });

  it("reports a work aisle under 42 inches beside an island", () => {
    const top = {
      uid: "top-base", cabinetId: 1, masterCode: "B24", description: "24 base", category: "Base", subCategory: null,
      placement: "base", ...wallPlacementAt(30, 24, 24, "top", ROOM), width: 24, depth: 24, height: 34.5, numberOfDoors: 1, numberOfDrawers: 0,
    } as PlacedCabinet;
    const bottom = {
      uid: "bottom-base", cabinetId: 1, masterCode: "B24", description: "24 base", category: "Base", subCategory: null,
      placement: "base", ...wallPlacementAt(30, 24, 24, "bottom", ROOM), width: 24, depth: 24, height: 34.5, numberOfDoors: 1, numberOfDrawers: 0,
    } as PlacedCabinet;
    const report = reviewKitchenAdjacency({
      placed: [top, bottom], room: ROOM, openings: [],
      island: { x: 40, y: 30, width: 60, depth: 36 }, usage: { uses: [], skipped: true },
    });
    const aisle = report.findings.find((entry) => entry.ruleId === "aisles" && entry.id.endsWith(":island"));
    expect(aisle).toBeTruthy();
    expect(aisle!.description).toMatch(/6"/);
  });
});
