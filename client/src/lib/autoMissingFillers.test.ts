/**
 * "Add filler automatically" (Tom, Dec 24 2026): the More-menu filler button scans every wall and
 * seats the missing fillers the standing Auto Design filler rules call for.
 */
import { describe, expect, it } from "vitest";
import aero from "./__fixtures__/aeroSolsticeLive390019.json";
import realCatalog from "./__fixtures__/autoDesignRealCatalog.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  cabinetWall,
  isFillerItem,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import { addMissingFillersAutomatically, autoMissingFillersToast } from "./autoMissingFillers";
import { fillersOnExposedEnds } from "./autoDesignExposedFillerEnds";
import { deletedFillerRecords } from "./deletedFillerMemory";

const room = { width: 144, depth: 120, ceilingHeight: 96, openWallPath: false } as RoomData;
const aeroPack = aero as any;
const AERO_FILLERS = aeroPack.accessory as DesignCabinet[];

let uidCounter = 0;
const uid = () => "t-" + ++uidCounter;

type Wall = "top" | "right" | "bottom" | "left";
const base = (id: string, code: string, wall: Wall, along: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet => ({
  uid: id, cabinetId: 1, masterCode: code, description: code + " base cabinet", category: "Base", subCategory: "Base", placement: "base",
  ...wallPlacementAt(along, width, 24, wall, room), width, depth: 24, height: 34.5, styleId: 1, numberOfDoors: 1, ...extra,
} as PlacedCabinet);
const upper = (id: string, code: string, wall: Wall, along: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet => ({
  ...base(id, code, wall, along, width), placement: "wall", description: code + " wall cabinet", depth: 12, height: 30, mountBottom: 54,
  ...wallPlacementAt(along, width, 12, wall, room), ...extra,
} as PlacedCabinet);
const appliance = (id: string, code: string, description: string, wall: Wall, along: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet => ({
  ...base(id, code, wall, along, width), placement: "appliance", description, category: "Appliance", subCategory: "Appliance", ...extra,
} as PlacedCabinet);

const spanOf = (p: PlacedCabinet, wall: string, r: RoomData = room) => {
  const start = wallRunOffset(p, wall, r);
  return { start, end: start + wallRunSpan(p, wall, r) };
};
const run = (placed: PlacedCabinet[], fillers: readonly DesignCabinet[] = AERO_FILLERS, r: RoomData = room, openings: any[] = []) =>
  addMissingFillersAutomatically({ placed, room: r, openings, catalogFillers: fillers as any, styleId: 1, makeUid: uid });

function lLayout(prefs: string[]) {
  let n = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 2", centerOffsetIn: 60 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 1", centerOffsetIn: 66 },
      refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 21 }, refrigeratorWidthIn: 36,
      dishwasherSide: "right", skipDishwasher: false, tallCabinets: null, overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: prefs, islandOrPeninsula: "none" },
    } as never,
    room, openings: [],
    baseCatalog: aeroPack.base, wallCatalog: aeroPack.wall, fillers: aeroPack.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(aeroPack.wall, aeroPack.surround?.deepAbove ?? []),
    refrigeratorEndPanels: aeroPack.surround?.endPanels ?? [], tallCatalog: aeroPack.tall ?? [], panelCatalog: aeroPack.accessory,
    makeUid: () => "u-" + ++n,
  } as never) as any;
  return result.placed as PlacedCabinet[];
}

const uRoom = { width: 132, depth: 120, ceilingHeight: 96 } as RoomData;
function uLayout() {
  const real = realCatalog as any;
  const style = "330011";
  const bases = real[style].base as DesignCabinet[];
  const walls = real[style].wall as DesignCabinet[];
  const accessories = real[style].accessory as DesignCabinet[];
  const fillers = accessories.filter((row) => /filler/i.test(row.masterCode + " " + row.description));
  const app = (code: string, width: number, depth: number, height: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(width), depth: String(depth), height: String(height), placement: "appliance" }) as DesignCabinet;
  let n = 0;
  const result = runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: 66 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 3", centerOffsetIn: 60 }, refrigerator: null, refrigeratorWidthIn: 36,
      dishwasherSide: "right", dishwasher: null, tallCabinets: null,
      intake: { ...emptyAutoDesignIntake(), construction: "new", islandOrPeninsula: "none", peninsulaSide: null },
    } as never,
    room: uRoom, openings: [],
    baseCatalog: bases, wallCatalog: walls, fillers,
    appliancePalette: [app("RANGE-30", 30, 25, 36), app("FRIDGE-36", 36, 30, 70), app("DW-24", 24, 24, 34.5), app("MW-30", 30, 15, 16)],
    refrigeratorCaps: walls.filter((row) => Number(row.width) === 36 && Number(row.depth) >= 20),
    refrigeratorEndPanels: accessories.filter((row) => /REPV|refrigerator end panel/i.test(row.masterCode + " " + row.description)),
    panelCatalog: accessories.filter((row) => /end panel|DWR|WEP|BEP/i.test(row.masterCode + " " + row.description)),
    styleId: Number(style), makeUid: () => "p-" + ++n,
  } as never) as any;
  return { placed: result.placed as PlacedCabinet[], fillers };
}

const without = (placed: PlacedCabinet[], predicate: (p: PlacedCabinet) => boolean) => placed.filter((p) => !predicate(p));
const near = (a: number, b: number) => Math.abs(a - b) <= 0.06;

describe("Add filler automatically: corner-cabinet gaps", () => {
  it("restores the narrow 1.75\" gap filler beside the ERB36 lazy Susan on the top wall", () => {
    const placed = lLayout(["lazy-susan"]);
    const gapFiller = placed.find((p) => isFillerItem(p) && p.placement === "base" && cabinetWall(p, room) === "top" && near(spanOf(p, "top").start, 106.25));
    expect(gapFiller, "Auto Design seated the corner gap filler").toBeTruthy();
    const result = run(without(placed, (p) => p.uid === gapFiller!.uid));
    const restored = result.added.find((p) => cabinetWall(p, room) === "top" && p.placement === "base");
    expect(restored).toBeTruthy();
    const span = spanOf(restored!, "top");
    expect(near(span.start, 106.25) && near(span.end, 108)).toBe(true);
    expect(Number(restored!.width)).toBeCloseTo(1.75, 2);
    expect(restored!.cabinetId).toBeGreaterThan(0); // catalog SKU, priced
  });

  it("restores the 6\" filler beside the ERB36 on the right wall with width along the wall", () => {
    const placed = lLayout(["lazy-susan"]);
    const filler = placed.find((p) => isFillerItem(p) && p.placement === "base" && cabinetWall(p, room) === "right" && near(spanOf(p, "right").start, 36));
    expect(filler).toBeTruthy();
    const result = run(without(placed, (p) => p.uid === filler!.uid));
    const restored = result.added.find((p) => cabinetWall(p, room) === "right" && p.placement === "base");
    expect(restored).toBeTruthy();
    const span = spanOf(restored!, "right");
    expect(near(span.start, 36) && near(span.end, 42)).toBe(true);
    expect(Number(restored!.width)).toBeCloseTo(6, 2);
    expect(Number(restored!.depth)).toBeCloseTo(24, 2);
  });

  it("restores the 3\" filler on the adjoining leg of a BBC36 blind corner (right wall) and the 1.75\" gap beside it", () => {
    const placed = lLayout(["blind-corner"]);
    const legFiller = placed.find((p) => isFillerItem(p) && p.placement === "base" && cabinetWall(p, room) === "right" && near(spanOf(p, "right").start, 24));
    expect(legFiller).toBeTruthy();
    const legResult = run(without(placed, (p) => p.uid === legFiller!.uid));
    const leg = legResult.added.find((p) => cabinetWall(p, room) === "right");
    expect(leg).toBeTruthy();
    expect(near(spanOf(leg!, "right").start, 24) && near(spanOf(leg!, "right").end, 27)).toBe(true);
    expect(Number(leg!.width)).toBeCloseTo(3, 2);

    const sideFiller = placed.find((p) => isFillerItem(p) && p.placement === "base" && cabinetWall(p, room) === "top" && near(spanOf(p, "top").start, 100.25));
    expect(sideFiller).toBeTruthy();
    const sideResult = run(without(placed, (p) => p.uid === sideFiller!.uid));
    const side = sideResult.added.find((p) => cabinetWall(p, room) === "top" && p.placement === "base");
    expect(side).toBeTruthy();
    expect(Number(side!.width)).toBeCloseTo(1.75, 2);
  });

  it("leaves a finished Auto Design plan alone (nothing missing, nothing duplicated)", () => {
    for (const prefs of [["lazy-susan"], ["blind-corner"]]) {
      expect(run(lLayout(prefs)).added).toEqual([]);
    }
  });
});

describe("Add filler automatically: dead 90-degree corner", () => {
  it("seats the 3\" dead-corner filler on the leg that stands back to 27\" and is idempotent", () => {
    const { placed, fillers } = uLayout();
    const dead = placed.find((p) => isFillerItem(p) && p.placement === "base" && cabinetWall(p, uRoom) === "right" && near(spanOf(p, "right", uRoom).start, 24));
    expect(dead, "Auto Design seated the dead-corner filler").toBeTruthy();
    const result = run(without(placed, (p) => p.uid === dead!.uid), fillers, uRoom);
    const restored = result.added.find((p) => cabinetWall(p, uRoom) === "right");
    expect(restored).toBeTruthy();
    const span = spanOf(restored!, "right", uRoom);
    expect(near(span.start, 24) && near(span.end, 27)).toBe(true);
    expect(result.kinds).toContain("dead-corner");
    expect(run(result.placed, fillers, uRoom).added).toEqual([]);
  });
});

describe("Add filler automatically: seams, walls and orientation", () => {
  for (const wall of ["top", "right", "bottom", "left"] as Wall[]) {
    it("closes a 2\" seam between two base cabinets on the " + wall + " wall, width along the wall", () => {
      const result = run([base("a", "B24", wall, 30, 24), base("b", "B18", wall, 56, 18)]);
      expect(result.added).toHaveLength(1);
      const filler = result.added[0]!;
      expect(cabinetWall(filler, room)).toBe(wall);
      const span = spanOf(filler, wall);
      expect(near(span.start, 54) && near(span.end, 56)).toBe(true);
      expect(Number(filler.width)).toBeCloseTo(2, 2);
      expect(Number(filler.depth)).toBeCloseTo(24, 2);
      expect(run(result.placed).added).toEqual([]);
    });
  }

  it("closes a 2\" seam between two upper cabinets", () => {
    const result = run([upper("u", "W1830", "top", 30, 18), upper("v", "W2430", "top", 50, 24)]);
    expect(result.added).toHaveLength(1);
    expect(result.added[0]!.placement).toBe("wall");
    expect(Number(result.added[0]!.width)).toBeCloseTo(2, 2);
  });

  it("seats the 3\" filler between a refrigerator and the square wall it stands off, full height", () => {
    const fridge = appliance("f", "FRIDGE-36", "Refrigerator", "right", 3, 36, { depth: 30 });
    const result = run([fridge, base("b", "B18", "right", 39, 18)]);
    expect(result.added).toHaveLength(1);
    const filler = result.added[0]!;
    const span = spanOf(filler, "right");
    expect(near(span.start, 0) && near(span.end, 3)).toBe(true);
    expect(filler.placement).toBe("tall");
    expect(Number(filler.width)).toBeCloseTo(3, 2);
  });

  it("adds nothing when the refrigerator is flush against the wall (it never moves cabinets)", () => {
    const fridge = appliance("f", "FRIDGE-36", "Refrigerator", "right", 0, 36, { depth: 30 });
    expect(run([fridge, base("b", "B18", "right", 36, 18)]).added).toEqual([]);
  });

  it("seats a hinged-door base wall filler and the matching upper above it", () => {
    const result = run([
      base("b", "B18", "left", 2, 18),
      base("c", "B24", "left", 20, 24),
      upper("u", "W1830", "left", 2, 18),
    ]);
    const baseFiller = result.added.find((p) => p.placement === "base");
    const upperFiller = result.added.find((p) => p.placement === "wall");
    expect(baseFiller).toBeTruthy();
    expect(upperFiller).toBeTruthy();
    expect(near(spanOf(baseFiller!, "left").start, 0) && near(spanOf(baseFiller!, "left").end, 2)).toBe(true);
    expect(near(spanOf(upperFiller!, "left").start, 0) && near(spanOf(upperFiller!, "left").end, 2)).toBe(true);
  });

  it("seats a tall pantry wall-side filler", () => {
    const pantry = { ...base("p", "U1890", "bottom", 1, 18), placement: "tall", description: "Tall pantry", height: 90 } as PlacedCabinet;
    const result = run([pantry, base("c", "B24", "bottom", 19, 24)]);
    expect(result.added).toHaveLength(1);
    expect(near(spanOf(result.added[0]!, "bottom").end, 1)).toBe(true);
  });
});

describe("Add filler automatically: strict bans", () => {
  it("never places a filler beside a range or cooktop", () => {
    const result = run([base("a", "B24", "top", 30, 24), appliance("r", "RANGE-30", "Range", "top", 57, 30)]);
    expect(result.added).toEqual([]);
    const cooktop = run([base("a", "B24", "top", 30, 24), appliance("r", "COOKTOP-30", "Cooktop", "top", 57, 30)]);
    expect(cooktop.added).toEqual([]);
  });

  it("never places a filler beside an over-range microwave or hood upper", () => {
    const mw = run([upper("u", "W1830", "top", 30, 18), appliance("m", "MW-30", "Over-range microwave", "top", 51, 30, { mountBottom: 54, depth: 15 })]);
    expect(mw.added).toEqual([]);
    const hood = run([upper("u", "W1830", "top", 30, 18), appliance("h", "HOOD-30", "Range hood", "top", 51, 30, { mountBottom: 60 })]);
    expect(hood.added).toEqual([]);
  });

  it("never places a filler on an exposed open end of a run", () => {
    for (const wall of ["top", "right", "bottom", "left"] as Wall[]) {
      const result = run([base("a", "B24", wall, 40, 24), base("b", "B18", wall, 64, 18)]);
      expect(result.added, wall).toEqual([]);
    }
  });

  it("never adds a 1/4\" or 1/2\" sliver filler", () => {
    expect(run([base("a", "B24", "top", 30, 24), base("b", "B18", "top", 54.25, 18)]).added).toEqual([]);
    expect(run([base("a", "B24", "top", 30, 24), base("b", "B18", "top", 54.5, 18)]).added).toEqual([]);
  });

  it("never fills a gap wider than 6\"", () => {
    expect(run([base("a", "B24", "top", 30, 24), base("b", "B18", "top", 61, 18)]).added).toEqual([]);
  });

  it("does not rebuild a filler the person deleted", () => {
    const placed = [base("a", "B24", "top", 30, 24), base("b", "B18", "top", 56, 18)];
    const first = run(placed);
    expect(first.added).toHaveLength(1);
    const records = deletedFillerRecords(first.added, room);
    expect(records).toHaveLength(1);
    const again = addMissingFillersAutomatically({ placed, room, catalogFillers: AERO_FILLERS as any, styleId: 1, makeUid: uid, deletedFillers: records });
    expect(again.added).toEqual([]);
  });

  it("adds nothing on a second click and never overlaps an existing piece", () => {
    const placed = lLayout(["lazy-susan"]);
    const stripped = placed.filter((p) => !isFillerItem(p));
    const first = run(stripped);
    expect(first.added.length).toBeGreaterThan(0);
    expect(run(first.placed).added).toEqual([]);
    expect(fillersOnExposedEnds(first.placed, room, []).filter((hit) => first.added.some((a) => a.uid === hit.filler.uid))).toEqual([]);
  });
});

describe("Add filler automatically: toast", () => {
  it("is honest about what was added", () => {
    expect(autoMissingFillersToast(0)).toBe("No missing fillers found.");
    expect(autoMissingFillersToast(1)).toBe("Added 1 missing filler.");
    expect(autoMissingFillersToast(3)).toBe("Added 3 missing fillers.");
  });
});
