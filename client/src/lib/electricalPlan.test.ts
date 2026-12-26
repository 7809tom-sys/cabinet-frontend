import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import {
  NEC_210_52_C,
  buildElectricalPlan,
  electricalPlanSummary,
  requiredReceptacleCount,
  type ElectricalPlan,
} from "./electricalPlan";
import {
  STD,
  applianceAsDesignCabinet,
  appliancesForRoom,
  wallPlacementAt,
  type IslandZone,
  type PlacedCabinet,
  type RoomData,
  type SinkFixture,
} from "./design";

function base(over: Partial<PlacedCabinet>): PlacedCabinet {
  const x = over.x ?? 0;
  return {
    uid: over.uid ?? `base-${x}`,
    cabinetId: 1,
    masterCode: "B36",
    description: "Base cabinet",
    placement: "base",
    x,
    y: 0,
    width: 36,
    depth: 24,
    height: STD.BASE_HEIGHT,
    rotation: 0,
    wallId: "top",
    wallOffset: x,
    ...over,
  } as PlacedCabinet;
}

function room(width = 144, depth = 120): RoomData {
  return { width, depth, ceilingHeight: 96 };
}

/** Largest distance from any wall-line point in [start, end] to its nearest outlet. */
function worstReach(plan: ElectricalPlan, wallId: string, start: number, end: number): number {
  const positions = plan.outlets
    .filter((outlet) => outlet.wallId === wallId)
    .map((outlet) => outlet.alongIn)
    .sort((left, right) => left - right);
  expect(positions.length).toBeGreaterThan(0);
  let worst = 0;
  for (let x = start; x <= end; x += 0.25) {
    worst = Math.max(worst, Math.min(...positions.map((position) => Math.abs(position - x))));
  }
  return worst;
}

describe("NEC 210.52(C) wall countertop receptacles", () => {
  it("requires no outlet for a countertop space narrower than 12 inches", () => {
    const plan = buildElectricalPlan({
      room: room(),
      placed: [base({ x: 0, width: 11 })],
    });
    expect(plan.outlets).toHaveLength(0);
    expect(plan.spaces).toHaveLength(0);
  });

  it("puts one outlet in each 12-inch wall space and centers it", () => {
    const plan = buildElectricalPlan({
      room: room(),
      placed: [base({ x: 0, width: 12 })],
    });
    expect(plan.spaces).toHaveLength(1);
    expect(plan.outlets).toHaveLength(1);
    expect(plan.outlets[0]!.alongIn).toBeCloseTo(6, 6);
    expect(plan.outlets[0]!.countertopHeightIn).toBe(STD.COUNTERTOP_HEIGHT);
    expect(plan.outlets[0]!.centerHeightIn).toBe(STD.COUNTERTOP_HEIGHT + NEC_210_52_C.standardHeightAboveCountertopIn);
    expect(worstReach(plan, "top", 0, 12)).toBeLessThanOrEqual(24);
  });

  it("covers a 48-inch space with one outlet and a 49-inch space with two", () => {
    const fortyEight = buildElectricalPlan({
      room: room(),
      placed: [base({ x: 0, width: 48 })],
    });
    expect(fortyEight.outlets).toHaveLength(1);
    expect(worstReach(fortyEight, "top", 0, 48)).toBeLessThanOrEqual(24);

    const fortyNine = buildElectricalPlan({
      room: room(),
      placed: [base({ x: 0, width: 49 })],
    });
    expect(fortyNine.outlets).toHaveLength(2);
    expect(worstReach(fortyNine, "top", 0, 49)).toBeLessThanOrEqual(24);
    const positions = fortyNine.outlets.map((outlet) => outlet.alongIn).sort((left, right) => left - right);
    expect(positions[1]! - positions[0]!).toBeLessThanOrEqual(48);
  });

  it("uses 4-foot maximum receptacle spacing on long runs", () => {
    for (const width of [96, 100, 120, 144, 180]) {
      const plan = buildElectricalPlan({
        room: room(Math.max(144, width)),
        placed: [base({ x: 0, width })],
      });
      expect(plan.outlets).toHaveLength(requiredReceptacleCount(width));
      expect(worstReach(plan, "top", 0, width)).toBeLessThanOrEqual(24);
      const positions = plan.outlets.map((outlet) => outlet.alongIn).sort((left, right) => left - right);
      for (let index = 1; index < positions.length; index += 1) {
        expect(positions[index]! - positions[index - 1]!).toBeLessThanOrEqual(48);
      }
    }
  });

  it("does not put an outlet behind the sink basin", () => {
    const sink: SinkFixture = {
      uid: "sink",
      type: "double",
      x: 45,
      y: 4,
      width: 30,
      depth: 20,
      faucet: true,
      wallSide: "top",
      cabinetUid: "sink",
      planRotation: 0,
    };
    const plan = buildElectricalPlan({
      room: room(),
      placed: [
        base({ uid: "left", x: 0, width: 42, y: 0 }),
        base({ uid: "sink", x: 42, width: 36, y: 0, masterCode: "SB36", description: "Sink Base 36" }),
        base({ uid: "right", x: 78, width: 42, y: 0 }),
      ],
      sinks: [sink],
    });
    expect(plan.outlets).toHaveLength(2);
    expect(plan.outlets.every((outlet) => outlet.alongIn < 45 || outlet.alongIn > 75)).toBe(true);
    expect(worstReach(plan, "top", 0, 45)).toBeLessThanOrEqual(24);
    expect(worstReach(plan, "top", 75, 120)).toBeLessThanOrEqual(24);
  });

  it("keeps the counter shoulder beside a sink when that space exceeds 48 inches", () => {
    const sink: SinkFixture = {
      uid: "sink",
      type: "double",
      x: 51,
      y: 4,
      width: 30,
      depth: 20,
      faucet: true,
      wallSide: "top",
      cabinetUid: "sink",
      planRotation: 0,
    };
    const plan = buildElectricalPlan({
      room: room(),
      placed: [
        base({ uid: "left", x: 0, width: 48, y: 0 }),
        base({ uid: "sink", x: 48, width: 36, y: 0, masterCode: "SB36", description: "Sink Base 36" }),
      ],
      sinks: [sink],
    });
    // 0–51 in is one counter space (2 outlets); the 3-in sliver on the other
    // side of the basin is under 12 in and needs no receptacle.
    expect(plan.outlets).toHaveLength(2);
    expect(plan.outlets.every((outlet) => outlet.alongIn < 51)).toBe(true);
    expect(worstReach(plan, "top", 0, 51)).toBeLessThanOrEqual(24);
  });

  it("drops a wall outlet below a window sill instead of covering the window", () => {
    const plan = buildElectricalPlan({
      room: room(),
      placed: [base({ x: 0, width: 48 })],
      openings: [
        { uid: "window", kind: "window", label: "Window", side: "top", offset: 6, width: 36, height: 36, sill: 42 },
      ],
    });
    expect(plan.outlets).toHaveLength(1);
    const outlet = plan.outlets[0]!;
    expect(outlet.centerHeightIn).toBeLessThan(42);
    expect(outlet.centerHeightIn + NEC_210_52_C.plateHeightIn / 2).toBeLessThanOrEqual(42);
    expect(outlet.centerHeightIn).toBeGreaterThan(STD.COUNTERTOP_HEIGHT);
    expect(outlet.centerHeightIn - STD.COUNTERTOP_HEIGHT).toBeLessThanOrEqual(20);
  });

  it("leaves an island without an installed outlet and reserves one future provision", () => {
    const island: IslandZone = { x: 24, y: 24, width: 84, depth: 60 };
    const plan = buildElectricalPlan({
      room: room(156, 132),
      placed: [base({ x: 36, y: 36, width: 48, wallId: null, wallOffset: null })],
      island,
    });
    expect(plan.outlets).toHaveLength(0);
    expect(plan.provisions).toHaveLength(1);
    expect(plan.provisions[0]!.kind).toBe("future-receptacle-provision");
    expect(plan.provisions[0]!.ownerKind).toBe("island");
    expect(plan.code).toContain("2023");
  });

  it("reserves one future provision for a peninsula countertop", () => {
    const peninsulaRoom: RoomData = {
      ...room(),
      peninsulaRuns: [{
        id: "pen-1",
        parentWall: "top",
        startOffset: 24,
        turn: 90,
        direction: "right",
        length: 72,
        height: 36,
        cabinetSide: "left",
      }],
    };
    const spot = wallPlacementAt(0, 30, 24, "pen-1", peninsulaRoom);
    const peninsulaBase = base({
      x: spot.x,
      y: spot.y,
      width: 30,
      rotation: spot.rotation,
      wallId: "pen-1",
      wallOffset: 0,
      peninsulaSide: "left",
    });
    const plan = buildElectricalPlan({
      room: peninsulaRoom,
      placed: [peninsulaBase],
    });
    expect(plan.outlets).toHaveLength(0);
    expect(plan.provisions).toHaveLength(1);
    expect(plan.provisions[0]!.ownerKind).toBe("peninsula");
  });

  it("reports the simplified electrical plan for the Auto Design review list", () => {
    const plan = buildElectricalPlan({
      room: room(),
      placed: [base({ x: 0, width: 96 })],
    });
    const summary = electricalPlanSummary(plan);
    expect(summary).toContain("2 wall-counter receptacles");
    expect(summary).toContain("NEC 210.52(C)");
    expect(summary).toContain("GFCI");
    expect(summary).toContain("24″");
  });
});

describe("requiredReceptacleCount", () => {
  it("implements the 24-inch reach / 4-foot spacing geometry", () => {
    expect(requiredReceptacleCount(11.99)).toBe(0);
    expect(requiredReceptacleCount(12)).toBe(1);
    expect(requiredReceptacleCount(48)).toBe(1);
    expect(requiredReceptacleCount(48.1)).toBe(2);
    expect(requiredReceptacleCount(96)).toBe(2);
    expect(requiredReceptacleCount(96.1)).toBe(3);
    expect(requiredReceptacleCount(144)).toBe(3);
  });
});

describe("Auto Design integration", () => {
  it("produces a valid wall receptacle plan from a real Instant Design kitchen", () => {
    const kitchenRoom = room(120, 120);
    let uid = 0;
    const run = runAutoDesignLayout({
      input: {
        layoutType: "l-shape",
        originCorner: "left",
        runDirection: "right",
        wallCabinetHeightIn: 30,
        tallCabinets: null,
        refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 18 },
        refrigeratorWidthIn: 36,
        stove: { wallLabel: "Wall 1", centerOffsetIn: 60 },
        sink: { wallLabel: "Wall 2", centerOffsetIn: 54 },
        sinkBaseWidthIn: 36,
        sinkBaseKind: "regular",
        dishwasherSide: "right",
        skipDishwasher: false,
        overRangeAnswer: "microwave-bridge",
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
        intake: {
          ...emptyAutoDesignIntake(),
          construction: "new",
          preferences: ["budget-friendly", "lazy-susan"],
          islandOrPeninsula: "none",
          canMove: { electrical: true, plumbing: true, rangeHookup: true, sinkBase: true },
        },
      } as never,
      room: kitchenRoom,
      openings: [],
      baseCatalog: (aero as any).base,
      wallCatalog: (aero as any).wall,
      fillers: (aero as any).accessory,
      appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
      refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(
        (aero as any).wall,
        (aero as any).surround?.deepAbove ?? [],
      ),
      refrigeratorEndPanels: (aero as any).surround?.endPanels ?? [],
      tallCatalog: (aero as any).tall ?? [],
      panelCatalog: [...(aero as any).accessory, ...((aero as any).surround?.endPanels ?? [])],
      styleId: 390019,
      makeUid: () => `electrical-${++uid}`,
    } as never) as any;
    expect(run.ok, run.message).toBe(true);
    const plan = buildElectricalPlan({
      room: kitchenRoom,
      placed: run.placed,
      openings: run.openings,
      sinks: run.sinks,
    });
    expect(plan.outlets.length).toBeGreaterThan(0);
    expect(plan.spaces.length).toBeGreaterThan(0);
    for (const outlet of plan.outlets) {
      expect(outlet.centerHeightIn).toBeGreaterThan(STD.COUNTERTOP_HEIGHT);
      expect(outlet.centerHeightIn).toBeLessThanOrEqual(STD.COUNTERTOP_HEIGHT + NEC_210_52_C.maxHeightAboveCountertopIn);
    }
    for (const space of plan.spaces) {
      const roomOutlets = plan.outlets.filter((outlet) => outlet.spaceId === space.id);
      expect(roomOutlets).toHaveLength(space.outletCount);
      expect(space.outletCount).toBeGreaterThan(0);
    }
  });
});
