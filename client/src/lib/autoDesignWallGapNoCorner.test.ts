/**
 * Tom, Dec 20 2026 (white shaker L kitchen): "missing a wall cabinet" beside the
 * diagonal corner upper. The gap closer's wall branch did not exclude corner
 * cabinets, and DCW2430 sorts before W2430, so a straight 24" upper opening was
 * closed with a second DCW2430. That stray corner upper was later dropped for
 * having no wall behind it, leaving the 24" opening blank.
 */
import { describe, expect, it } from "vitest";
import matrixFixture from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { closeRemainingRunGaps } from "@/lib/autoDesignCloseRemainingGaps";
import {
  cabinetWall, dim, footprintDepth, isCornerCabinet, wallPlacementAt, wallRunOffset,
  type DesignCabinet, type PlacedCabinet, type RoomData, type WallSide,
} from "@/lib/design";

type Pack = { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[] };
const matrix = matrixFixture as unknown as Record<string, Pack>;

function seat(row: DesignCabinet, wall: WallSide, offset: number, room: RoomData): PlacedCabinet {
  const width = dim(row.width, 0);
  const depth = footprintDepth(row);
  return {
    uid: `${row.masterCode}@${wall}${offset}`,
    cabinetId: row.id,
    masterCode: row.masterCode,
    description: row.description,
    category: row.category,
    subCategory: row.subCategory,
    placement: "wall",
    ...wallPlacementAt(offset, width, depth, wall, room)!,
    width,
    depth,
    height: dim(row.height, 30),
    mountBottom: 54,
    styleId: null,
  } as PlacedCabinet;
}

const ROOM = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
const CORNER_CODE = /^(DCW|WDC|WER|WBC)/i;
const isCorner = (item: { masterCode: string; description?: string; cornerType?: string | null }) =>
  CORNER_CODE.test(item.masterCode) || isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null);

/** Straight wall cabinets on `wall`, with a `gap`-inch upper opening starting at 30". */
function closeOpening(style: string, wall: WallSide, gap: number) {
  const pack = matrix[style]!;
  const straight = pack.wall.find((row) => row.masterCode === "W3030") ?? pack.wall.find((row) => row.masterCode === "W2430")!;
  const placed = [seat(straight, wall, 0, ROOM), seat(straight, wall, 30 + gap, ROOM)];
  let n = 0;
  const result = closeRemainingRunGaps({
    placed, room: ROOM, wallIds: [wall], baseCatalog: [], wallCatalog: pack.wall, fillers: pack.accessory as never,
    styleId: Number(style), makeUid: () => `g-${++n}`, wallHeightIn: 30,
  });
  const added = result.placed.filter((item) => !placed.includes(item) && item.placement === "wall")
    .map((item) => ({ item, start: wallRunOffset(item, cabinetWall(item, ROOM)!, ROOM) }))
    .filter(({ item, start }) => start >= 30 - 0.05 && start + item.width <= 30 + gap + 0.05)
    .sort((a, b) => a.start - b.start);
  return { added, pack };
}

describe("the wall gap closer never fills a straight upper opening with a corner cabinet", () => {
  for (const style of ["510004", "330014", "330020", "330002"]) {
    for (const wall of ["top", "right"] as WallSide[]) {
      it(`${style} ${wall} wall: a 24" upper opening is closed with the straight W2430, not a second DCW2430`, () => {
        const { added, pack } = closeOpening(style, wall, 24);
        expect(pack.wall.some((row) => row.masterCode === "DCW2430")).toBe(true);
        expect(added.length).toBeGreaterThan(0);
        expect(added.filter(({ item }) => isCorner(item)).map(({ item }) => item.masterCode)).toEqual([]);
        expect(added.map(({ item }) => item.masterCode)).toEqual(["W2430"]);
        expect(added.reduce((sum, { item }) => sum + item.width, 0)).toBeCloseTo(24, 2);
      });
    }
  }

  it("straight wall cabinets are still used for other opening widths (27\" and 36\")", () => {
    for (const gap of [27, 36]) {
      const { added } = closeOpening("330014", "top", gap);
      expect(added.length).toBeGreaterThan(0);
      expect(added.some(({ item }) => isCorner(item))).toBe(false);
    }
  });
});
