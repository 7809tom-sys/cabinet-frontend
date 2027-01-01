import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_ROOM, wallPlacementAt, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening } from "./design";
import { applyDishwasherRunEndRule } from "./autoDesignDishwasherRunEnd";
import {
  DISHWASHER_RUN_END_PANEL_REASON,
  resolveDishwasherPanelPrice,
  syncDishwasherPanels,
  type DishwasherPanelStock,
} from "./dishwasherPanelRule";
import { resetKitchenRuleParameters } from "./kitchenRuleParameters";

/**
 * Tom, Jan 1 2027: "this is new construction, why the opening by the dishwasher".
 * Auto Design placed the line's dishwasher panel BEP(DWR)3 at the open end, then the
 * Designer's panel sync removed it because the line prices it only under its approved
 * alias DWR3, which left a 3" opening. The sync now prices through the alias and never
 * takes away a placed panel unless a priced panel goes in the same spot.
 */

const BEP_DWR3_UNPRICED: DishwasherPanelStock = {
  id: 9390016,
  masterCode: "BEP(DWR)3",
  description: 'Dishwasher Return Panel - 3"W x 34-1/2"H x 24"D',
  category: "Panels",
  subCategory: "Dishwasher Return Panel",
  width: 3,
  height: 34.5,
  depth: 24,
  price: null,
};
// The line's priced row for the same panel, under its approved alias code (hidden from the palette).
const DWR3_PRICED: DishwasherPanelStock = {
  id: 15480031,
  masterCode: "DWR3",
  description: "Dishwasher return panel 3in",
  category: "Accessory",
  subCategory: "Dishwasher Return Panel",
  width: 3,
  height: 34.5,
  depth: 24,
  price: 63.2,
};
const ALIASES = [{ aliasCode: "DWR3", masterCode: "BEP(DWR)3" }];

afterEach(() => resetKitchenRuleParameters());

function piece(room: RoomData, uid: string, wallId: string, offset: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  const width = Number(extra.width ?? 24);
  const depth = Number(extra.depth ?? 24);
  const spot = wallPlacementAt(offset, width, depth, wallId as never, room, null, false);
  return {
    uid, cabinetId: 10, masterCode: "B24", description: '24" Base Cabinet', category: "Base", subCategory: "Standard Base",
    placement: "base", x: spot.x, y: spot.y, width, depth, height: 34.5, rotation: spot.rotation,
    wallId: spot.wallId ?? wallId, wallOffset: spot.wallOffset ?? offset, ...extra,
  } as PlacedCabinet;
}
const dishwasher = (room: RoomData, uid: string, wallId: string, offset: number) => piece(room, uid, wallId, offset, {
  masterCode: "DW-24", description: 'Dishwasher 24"', category: "Appliance", subCategory: null, placement: "appliance", mountBottom: 0,
});
const dwPanels = (placed: readonly PlacedCabinet[]) => placed.filter((item) => item.autoPlacedReason === DISHWASHER_RUN_END_PANEL_REASON);

/** A straight wall: base 0-24, DW-24 24-48, open wall end at 51 (3" left). */
function openEndWall() {
  const room = { ...DEFAULT_ROOM, width: 51 } as RoomData;
  const placed = [piece(room, "b1", "top", 0), dishwasher(room, "dw", "top", 24)];
  return { room, placed };
}

describe("resolveDishwasherPanelPrice", () => {
  it("uses the panel's own price when it has one", () => {
    expect(resolveDishwasherPanelPrice({ ...BEP_DWR3_UNPRICED, price: 41 }, [DWR3_PRICED], ALIASES)).toBe(41);
  });
  it("prices an unpriced panel through its approved alias", () => {
    expect(resolveDishwasherPanelPrice(BEP_DWR3_UNPRICED, [BEP_DWR3_UNPRICED, DWR3_PRICED], ALIASES)).toBeCloseTo(63.2, 2);
  });
  it("never borrows a price from a code that is not an approved alias", () => {
    expect(resolveDishwasherPanelPrice(BEP_DWR3_UNPRICED, [BEP_DWR3_UNPRICED, DWR3_PRICED], [])).toBeNull();
    expect(resolveDishwasherPanelPrice(BEP_DWR3_UNPRICED, [BEP_DWR3_UNPRICED, { ...DWR3_PRICED, masterCode: "BP3" }], ALIASES)).toBeNull();
    expect(resolveDishwasherPanelPrice(BEP_DWR3_UNPRICED, [BEP_DWR3_UNPRICED, { ...DWR3_PRICED, price: 0 }], ALIASES)).toBeNull();
  });
});

describe("dishwasher panel priced through its approved alias", () => {
  it("places the panel and keeps it on the next sync", () => {
    const { room, placed } = openEndWall();
    const catalog = [BEP_DWR3_UNPRICED, DWR3_PRICED];
    const first = syncDishwasherPanels({ placed, room, catalog, aliasLinks: ALIASES });
    expect(first.warnings).toEqual([]);
    const panels = dwPanels(first.placed);
    expect(panels).toHaveLength(1);
    expect(panels[0]).toMatchObject({ masterCode: "BEP(DWR)3", autoPlacedSide: "end", wallOffset: 48, width: 3 });
    const second = syncDishwasherPanels({ placed: first.placed, room, catalog, aliasLinks: ALIASES });
    expect(second.placed).toBe(first.placed);
    expect(second.warnings).toEqual([]);
  });

  it("keeps the aliased panel Auto Design already placed", () => {
    const { room, placed } = openEndWall();
    const built = syncDishwasherPanels({ placed, room, catalog: [{ ...BEP_DWR3_UNPRICED, price: 41 }] }).placed;
    const synced = syncDishwasherPanels({ placed: built, room, catalog: [BEP_DWR3_UNPRICED, DWR3_PRICED], aliasLinks: ALIASES });
    expect(synced.placed).toBe(built);
    expect(synced.warnings).toEqual([]);
  });
});

describe("safety net: a placed dishwasher panel is never removed without a priced replacement", () => {
  it("keeps an unpriced placed panel in the same spot, so no opening is left", () => {
    const { room, placed } = openEndWall();
    const built = syncDishwasherPanels({ placed, room, catalog: [{ ...BEP_DWR3_UNPRICED, price: 41 }] }).placed;
    for (const catalog of [[BEP_DWR3_UNPRICED], []] as DishwasherPanelStock[][]) {
      const synced = syncDishwasherPanels({ placed: built, room, catalog });
      expect(synced.placed).toBe(built);
      const panel = dwPanels(synced.placed)[0]!;
      expect(panel.masterCode).toBe("BEP(DWR)3");
      // DW ends at 48, the panel closes 48-51, the wall ends at 51: no gap.
      expect(panel.wallOffset).toBeCloseTo(48, 3);
      expect(Number(panel.wallOffset) + Number(panel.width)).toBeCloseTo(51, 3);
      expect(synced.warnings.map((warning) => warning.id)).toEqual(["missing-price:dw-panel:dw:end"]);
      expect(synced.warnings[0]!.message).toMatch(/keeps its BEP\(DWR\)3 dishwasher panel/);
      expect(synced.warnings[0]!.message).toMatch(/\$0/);
    }
  });

  it("still adds nothing at $0 when no panel was placed and nothing is priced", () => {
    const { room, placed } = openEndWall();
    const synced = syncDishwasherPanels({ placed, room, catalog: [BEP_DWR3_UNPRICED] });
    expect(dwPanels(synced.placed)).toHaveLength(0);
    expect(synced.warnings.map((warning) => warning.id)).toEqual(["missing-price:dw-panel:dw:end"]);
  });

  it("still removes a placed panel once the dishwasher side is closed", () => {
    const room = { ...DEFAULT_ROOM, width: 180 } as RoomData;
    const built = syncDishwasherPanels({
      placed: [piece(room, "b1", "top", 0), dishwasher(room, "dw", "top", 24)], room, catalog: [{ ...BEP_DWR3_UNPRICED, price: 41 }],
    }).placed;
    expect(dwPanels(built)).toHaveLength(1);
    const closed = syncDishwasherPanels({ placed: [...built, piece(room, "b2", "top", 48)], room, catalog: [BEP_DWR3_UNPRICED] });
    expect(dwPanels(closed.placed)).toHaveLength(0);
  });

  it("replaces the placed panel with a priced one in the same spot", () => {
    const { room, placed } = openEndWall();
    const built = syncDishwasherPanels({ placed, room, catalog: [{ ...BEP_DWR3_UNPRICED, price: 41 }] }).placed;
    const priced = syncDishwasherPanels({ placed: built, room, catalog: [{ ...BEP_DWR3_UNPRICED, price: 55 }] });
    expect(priced.warnings).toEqual([]);
    expect(dwPanels(priced.placed)).toHaveLength(1);
    expect(dwPanels(priced.placed)[0]).toMatchObject({ masterCode: "BEP(DWR)3", wallOffset: 48 });
  });
});

describe("priced panels behave as before", () => {
  it("a priced panel is placed at the open end and the sync is idempotent", () => {
    const { room, placed } = openEndWall();
    const catalog = [{ ...BEP_DWR3_UNPRICED, price: 41 }];
    const first = syncDishwasherPanels({ placed, room, catalog });
    expect(first.warnings).toEqual([]);
    expect(dwPanels(first.placed)).toHaveLength(1);
    expect(syncDishwasherPanels({ placed: first.placed, room, catalog }).placed).toBe(first.placed);
  });
});

describe("Tom's new-construction 144 x 144 L kitchen (Jan 1 2027)", () => {
  const room = { ...DEFAULT_ROOM, width: 144, depth: 144, ceilingHeight: 96 } as RoomData;
  const window: WallOpening = { uid: "win", kind: "window", label: "Window", side: "top", offset: 81, width: 36, height: 48, sillHeight: 42 } as WallOpening;
  const panelRow = {
    id: 9390016, masterCode: "BEP(DWR)3", description: 'Dishwasher Return Panel - 3"W x 34-1/2"H x 24"D',
    category: "Panels", subCategory: "Dishwasher Return Panel", width: 3, height: 34.5, depth: 24,
  } as unknown as DesignCabinet;
  // Back wall as the build leaves it before the run-end rule: the 3" at 141-144 is a base filler.
  const backWall = (): PlacedCabinet[] => [
    piece(room, "ls", "top", 0, { masterCode: "LS3612", width: 36, subCategory: "Lazy Susan", category: "Base" }),
    piece(room, "db33", "top", 36, { masterCode: "3DB33", width: 33, numberOfDrawers: 3 }),
    piece(room, "db12", "top", 69, { masterCode: "3DB12", width: 12, numberOfDrawers: 3 }),
    piece(room, "sink", "top", 81, { masterCode: "FSB36", width: 36, subCategory: "Sink Base" }),
    dishwasher(room, "dw", "top", 117),
    piece(room, "bf3", "top", 141, { masterCode: "BF3", description: '3" Base Filler', category: "Filler", subCategory: "Filler", width: 3 }),
  ];
  const backRow = (placed: readonly PlacedCabinet[]) => placed
    .filter((item) => item.wallId === "top" && item.placement !== "wall")
    .sort((a, b) => Number(a.wallOffset) - Number(b.wallOffset))
    .map((item) => `${item.masterCode} ${item.wallOffset}-${Number(item.wallOffset) + Number(item.width)}`);

  it("Auto Design's BEP(DWR)3 survives the Designer sync at 141-144, priced only under DWR3", () => {
    const built = applyDishwasherRunEndRule({ placed: backWall(), room, openings: [window], panelCatalog: [panelRow], budgetFriendly: false });
    expect(backRow(built.placed).at(-1)).toBe("BEP(DWR)3 141-144");
    // Style 600010: BEP(DWR)3 has no price of its own yet; DWR3 carries $63.20.
    for (const input of [
      { catalog: [BEP_DWR3_UNPRICED] },
      { catalog: [BEP_DWR3_UNPRICED, DWR3_PRICED], aliasLinks: ALIASES },
    ]) {
      const synced = syncDishwasherPanels({ placed: built.placed, room, ...input });
      expect(backRow(synced.placed)).toEqual([
        "LS3612 0-36", "3DB33 36-69", "3DB12 69-81", "FSB36 81-117", "DW-24 117-141", "BEP(DWR)3 141-144",
      ]);
      expect(synced.warnings.length).toBe(input.aliasLinks ? 0 : 1);
    }
  });
});
