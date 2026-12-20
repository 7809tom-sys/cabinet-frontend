import { afterEach, describe, expect, it } from "vitest";
import live from "@/lib/__fixtures__/live390009.json";
import {
  ISLAND_BACK_TO_BACK_DEPTH_IN,
  ISLAND_BASE_DEPTH_IN,
  exactIslandFill,
  getAutoDesignIslandOptions,
  planAutoDesignIsland,
  seatAutoDesignIslandRun,
  setAutoDesignIslandOptions,
  type AutoDesignIslandPoolRow,
} from "./autoDesignIsland";
import {
  isKitchenIslandBaseRow,
  isVanityCabinetRow,
  pickIslandCooktopBase,
  pickKitchenIslandBase,
  withoutVanityRows,
} from "./kitchenBaseEligibility";
import { isThreeDrawerBaseCatalog } from "./kitchenUsage";
import { candidatesForMode } from "../../../shared/fillEngine";
import {
  emptyAutoDesignIntake,
  resolvedIslandCooktop,
  resolvedIslandOptions,
  tallPickIncludesOvenCabinet,
} from "./autoDesignFifteenRules";

type FixtureRow = Record<string, unknown> & { id: number; masterCode: string; placementType?: string | null };
const fixture = live as unknown as Record<string, FixtureRow[]>;
/** The Designer pool the frozen caller passes: every base row, vanities included, placement from the source. */
const pool: AutoDesignIslandPoolRow[] = (fixture.base ?? []).map((row) => ({
  ...(row as object),
  id: row.id,
  masterCode: row.masterCode,
  description: row.description as string,
  category: row.category as string,
  subCategory: row.subCategory as string,
  width: row.width as string,
  depth: row.depth as string,
  height: row.height as string,
  // DesignCabinet rows carry "base" for vanities that ship as base boxes.
  placement: row.placementType === "vanity" ? "base" : (row.placementType as string) ?? "base",
}));
const poolWidths = pool.flatMap((row) => (row.placement === "base" && Number(row.width) > 0 ? [Number(row.width)] : []));

let uid = 0;
const makeUid = () => "isl-" + (++uid);

function seatFor(roomWidthIn: number, roomDepthIn: number, extra: { cooktop?: boolean; bothSides?: boolean; rows?: AutoDesignIslandPoolRow[] } = {}) {
  const rows = extra.rows ?? pool;
  const plan = planAutoDesignIsland({
    roomWidthIn, roomDepthIn, perimeterDepthIn: 24,
    selectedRunWidthsIn: rows.flatMap((row) => (row.placement === "base" && Number(row.width) > 0 ? [Number(row.width)] : [])),
    cooktop: extra.cooktop, bothSides: extra.bothSides,
  });
  if (!plan.ok) throw new Error(plan.reason);
  return { plan, seat: seatAutoDesignIslandRun({ plan, pool: rows, makeUid }) };
}

const boxes = (cabinets: { placement?: string | null }[]) => cabinets.filter((cabinet) => cabinet.placement !== "appliance");
const faceSum = (cabinets: { islandFace?: string | null; width: number; placement?: string | null }[], face: string) =>
  boxes(cabinets).filter((cabinet) => cabinet.islandFace === face).reduce((sum, cabinet) => sum + Number(cabinet.width), 0);

afterEach(() => setAutoDesignIslandOptions(null));

describe("Tom rule: islands never use vanities (Dec 16 2026)", () => {
  it("the live 390009 pool really offers vanities, and VSD48 is its only 48 in base", () => {
    expect(pool.some((row) => row.masterCode === "VSD48")).toBe(true);
    expect(poolWidths.filter((width) => width === 48)).toHaveLength(1);
  });

  for (const [w, d] of [[144, 160], [160, 144], [200, 200], [240, 200]] as const) {
    it(w + " x " + d + ": every island cabinet is a kitchen base, and each face fills exactly", () => {
      const { seat } = seatFor(w, d);
      expect(seat.cabinets.length).toBeGreaterThan(0);
      for (const cabinet of boxes(seat.cabinets)) {
        expect(isVanityCabinetRow(cabinet), cabinet.masterCode).toBe(false);
        expect(cabinet.masterCode).not.toMatch(/^(?:VSD|VS|V\d|3VDB|VKD)/);
        expect(Number(cabinet.depth)).toBe(24);
      }
      // No blank spot and no filler: the cabinet face is exactly the island length.
      // Single-sided islands put their cabinets on the back face (Tom, Dec 19 2026).
      const cabinetFace = seat.cabinets.some((cabinet) => cabinet.islandFace === "back") && !seat.cabinets.some((cabinet) => cabinet.islandFace === "front") ? "back" : "front";
      expect(faceSum(seat.cabinets, cabinetFace)).toBeCloseTo(seat.zone.width, 3);
      expect(seat.cabinets.some((cabinet) => /filler/i.test(cabinet.masterCode + " " + cabinet.description))).toBe(false);
      expect(seat.refusedVanityCodes).toContain("VSD48");
    });
  }

  it("a width only a vanity sells is rebuilt from kitchen widths (no 48 in box)", () => {
    const { plan, seat } = seatFor(200, 200);
    expect(plan.runWidthsIn).toContain(48); // the unfiltered caller still plans 48
    expect(boxes(seat.cabinets).some((cabinet) => Number(cabinet.width) === 48)).toBe(false);
  });

  it("a pool with only vanity rows seats no island cabinets and says why", () => {
    const vanities = pool.filter((row) => isVanityCabinetRow(row));
    expect(vanities.length).toBeGreaterThan(5);
    const { seat } = seatFor(200, 200, { rows: vanities });
    expect(seat.cabinets).toHaveLength(0);
    expect(seat.notes.join(" ")).toMatch(/Vanities are never used/);
  });

  it("picks by kitchen ranking, not pool order: B36 over 2DB36 or a sink base", () => {
    const rows = pool.filter((row) => Number(row.width) === 36);
    const pick = pickKitchenIslandBase([...rows].reverse(), 36);
    expect(pick?.masterCode).toBe("B36");
  });

  it("the predicate flags every Vanity row in the fixture and no kitchen B or 3DB row", () => {
    for (const row of pool) {
      if ((row.category ?? "") === "Vanity") expect(isVanityCabinetRow(row), row.masterCode ?? "").toBe(true);
      if (/^(?:B|3DB)\d+$/.test(row.masterCode ?? "")) expect(isVanityCabinetRow(row), row.masterCode ?? "").toBe(false);
    }
    expect(isVanityCabinetRow({ masterCode: "VSD48" })).toBe(true); // uncategorised row, by code
    expect(isVanityCabinetRow({ masterCode: "B30" })).toBe(false);
    expect(isKitchenIslandBaseRow({ masterCode: "VKD36", category: "Vanity", width: 36, depth: 21, height: 7, placement: "base" })).toBe(false);
  });

  it("peninsula, drawer-base, and kitchen fill pickers drop vanities too", () => {
    expect(withoutVanityRows(pool).some((row) => isVanityCabinetRow(row))).toBe(false);
    const vdb = pool.find((row) => row.masterCode === "3VDB24");
    if (vdb) expect(isThreeDrawerBaseCatalog(vdb as never)).toBe(false);
    const db = pool.find((row) => row.masterCode === "3DB24");
    if (db) expect(isThreeDrawerBaseCatalog(db as never)).toBe(true);
    const kitchen = candidatesForMode("kitchen", pool as never);
    expect(kitchen.some((row) => /^(?:VSD|VS\d|V\d|3VDB|VKD)/.test(String(row.masterCode)))).toBe(false);
    expect(kitchen.length).toBeGreaterThan(5);
  });
});

describe("Tom rule: cabinets on both sides of the island when there is room (Dec 16 2026)", () => {
  it("144 x 160 has room for two base depths: kitchen bases back to back, same length on both faces", () => {
    const { plan, seat } = seatFor(144, 160);
    expect(plan.faces).toEqual(["front", "back"]);
    expect(seat.zone.depth).toBe(ISLAND_BACK_TO_BACK_DEPTH_IN);
    expect(faceSum(seat.cabinets, "back")).toBeCloseTo(faceSum(seat.cabinets, "front"), 3);
    expect(faceSum(seat.cabinets, "back")).toBeCloseTo(seat.zone.width, 3);
    const backs = boxes(seat.cabinets).filter((cabinet) => cabinet.islandFace === "back");
    expect(backs.every((cabinet) => cabinet.rotation === 180)).toBe(true);
  });

  it("160 x 144 has room for one base depth only: back face, seating on the open front (Dec 19 2026)", () => {
    const { plan, seat } = seatFor(160, 144);
    expect(plan.faces).toEqual(["front"]);
    expect(seat.zone.depth).toBe(ISLAND_BASE_DEPTH_IN);
    expect(boxes(seat.cabinets).every((cabinet) => cabinet.islandFace === "back")).toBe(true);
  });

  it("the customer can ask for one side only", () => {
    const { plan } = seatFor(144, 160, { bothSides: false });
    expect(plan.faces).toEqual(["front"]);
  });

  it("back-to-back still keeps the 42 in aisle on the far side", () => {
    const { seat } = seatFor(144, 160);
    expect(160 - (seat.zone.y + seat.zone.depth + 1.5)).toBeGreaterThanOrEqual(42);
  });
});

describe("Tom rule: oven cabinet means a cooktop in the island (Dec 16 2026)", () => {
  it("centres a cooktop base with a cooktop in the counter and real cabinets on both sides, no filler", () => {
    const { seat } = seatFor(200, 200, { cooktop: true, bothSides: false });
    const top = seat.cabinets.find((cabinet) => cabinet.uid.endsWith(":cooktop"));
    expect(top).toBeTruthy();
    expect(top!.applianceRole).toBe("countertop-opening");
    expect(top!.applianceCatalogCode ?? null).toBeNull(); // never a cart line
    const base = seat.cabinets.find((cabinet) => cabinet.uid + ":cooktop" === top!.uid)!;
    expect(base.x).toBe(top!.x);
    expect(base.width).toBe(top!.width);
    const front = boxes(seat.cabinets).filter((cabinet) => cabinet.islandFace === "back").sort((a, b) => a.x - b.x);
    const at = front.findIndex((cabinet) => cabinet.uid === base.uid);
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(front.length - 1);
    for (const neighbour of [front[at - 1]!, front[at + 1]!]) {
      expect(neighbour.masterCode).not.toMatch(/filler|^F\d|^BF\d/i);
      expect(Number(neighbour.width)).toBeGreaterThanOrEqual(9);
    }
    expect(faceSum(seat.cabinets, "back")).toBeCloseTo(seat.zone.width, 3);
    // 390009 sells no cooktop base: a plain B30 is used and the shop is told.
    expect(base.masterCode).toBe("B30");
    expect(base.fieldModificationNote).toMatch(/cooktop base/);
  });

  it("uses a dedicated range-top base when the line sells one", () => {
    const rows: AutoDesignIslandPoolRow[] = [
      ...pool,
      { id: 999001, masterCode: "RB2DB30", description: "30 in two drawer base for a range top", category: "Base", width: 30, depth: 24, height: 34.5, placement: "base" },
    ];
    expect(pickIslandCooktopBase(rows)?.row.masterCode).toBe("RB2DB30");
    const { seat } = seatFor(200, 200, { cooktop: true, rows });
    expect(seat.cabinets.some((cabinet) => cabinet.masterCode === "RB2DB30")).toBe(true);
    expect(seat.cabinets.filter((cabinet) => cabinet.masterCode === "RB2DB30")).toHaveLength(1);
  });

  it("the recorded setup answer drives the plan, and an explicit argument wins", () => {
    setAutoDesignIslandOptions({ cooktop: true, bothSides: false });
    expect(getAutoDesignIslandOptions()).toEqual({ cooktop: true, bothSides: false });
    const recorded = planAutoDesignIsland({ roomWidthIn: 144, roomDepthIn: 160, perimeterDepthIn: 24, selectedRunWidthsIn: poolWidths });
    expect(recorded.ok && recorded.cooktop).toBe(true);
    expect(recorded.ok && recorded.faces).toEqual(["front"]);
    const explicit = planAutoDesignIsland({ roomWidthIn: 144, roomDepthIn: 160, perimeterDepthIn: 24, selectedRunWidthsIn: poolWidths, cooktop: false, bothSides: true });
    expect(explicit.ok && explicit.cooktop).toBe(false);
    setAutoDesignIslandOptions(null);
    expect(getAutoDesignIslandOptions()).toEqual({ cooktop: false, bothSides: true });
  });

  it("setup question: an oven cabinet preselects yes, the customer's answer wins, only islands get it", () => {
    expect(tallPickIncludesOvenCabinet("O339624 — placed automatically in a free span.")).toBe(true);
    expect(tallPickIncludesOvenCabinet("UOC3390(O339024), U188424 — placed automatically in a free span.")).toBe(true);
    expect(tallPickIncludesOvenCabinet("U188424 — placed automatically in a free span.")).toBe(false);
    expect(tallPickIncludesOvenCabinet(null)).toBe(false);
    const island = { ...emptyAutoDesignIntake(), islandOrPeninsula: "island" as const };
    expect(resolvedIslandCooktop(island, true)).toBe(true);
    expect(resolvedIslandCooktop(island, false)).toBe(false);
    expect(resolvedIslandCooktop({ ...island, islandCooktop: false }, true)).toBe(false);
    expect(resolvedIslandCooktop({ ...island, islandCooktop: true }, false)).toBe(true);
    expect(resolvedIslandCooktop({ ...emptyAutoDesignIntake(), islandCooktop: true }, true)).toBe(false);
    expect(resolvedIslandOptions(island, true)).toEqual({ cooktop: true, bothSides: true });
    expect(resolvedIslandOptions({ ...island, islandBothSides: false }, false)).toEqual({ cooktop: false, bothSides: false });
    expect(resolvedIslandOptions(emptyAutoDesignIntake(), true)).toBeNull();
  });
});

describe("exact island fill", () => {
  it("fills exactly or refuses, never leaving a leftover", () => {
    expect(exactIslandFill(60, [24, 36]).sort((a, b) => a - b)).toEqual([24, 36]);
    expect(exactIslandFill(50, [24, 36])).toBeNull();
    expect(exactIslandFill(0, [24])).toEqual([]);
    expect(exactIslandFill(13.5, [4.5, 9]).reduce((s, w) => s + w, 0)).toBe(13.5);
  });
});
