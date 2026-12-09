/**
 * Tom, Dec 8 2026, 8:06 PM ET (t1174u): "the height of the wall cabinet is irrelevant, should match the heights of the
 * wall cabinets, also the bridge cabinets should follow this rule." Width first, then the run's height and top line.
 */
import { describe, expect, it } from "vitest";
import catalogFixture from "./__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "./autoDesignLayout";
import { alignBridgeTopLines } from "./autoDesignUpperTopLine";
import { offHeightUppersAtWidth } from "./autoDesignWallCabinets";
import { widenUppersBesideBridge } from "./autoDesignUpperBesideBridge";
import { cabinetWall, isFillerItem, isPanelItem, wallPlacementAt, type DesignCabinet, type PlacedCabinet, type RoomData } from "./design";

const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
const piece = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet => ({
  uid, masterCode: code, description: code, category: "Wall", placement: "wall", width, depth: 12, height: 30.25, mountBottom: 54,
  ...wallPlacementAt(start, width, 12, "top", room), ...extra,
}) as PlacedCabinet;
const top = (p: PlacedCabinet) => (Number(p.mountBottom) || 0) + (Number(p.height) || 0);
const wallRow = (width: number, height: number, id: number): DesignCabinet => ({
  id, masterCode: `W${String(width).padStart(2, "0")}${height}`, description: "Wall cabinet", category: "Wall", subCategory: "Wall",
  placement: "wall", width: String(width), depth: "12", height: String(height), numberOfDoors: width >= 24 ? 2 : 1, numberOfDrawers: 0,
} as unknown as DesignCabinet);

describe("bridge cabinets are checked against the run's top line (t1174u)", () => {
  // Range bay 54-84: hood 54-72 flush under the W3012 bridge (top 84); the run's 30.25 in uppers top out at 84.25.
  const fixture = (bridgeBottom = 72) => [
    piece("left", "W2430", 30, 24),
    piece("hood", "HOOD-30", 54, 30, { placement: "appliance", height: 18, mountBottom: bridgeBottom - 18 }),
    piece("bridge", "W3012", 54, 30, { height: 12, mountBottom: bridgeBottom }),
    piece("right", "W2430", 84, 24),
  ];
  it("a bridge flush on the hood stays on the 72 in datum within 1/2 in of the line, and the conflict is noted for Tom", () => {
    const placed = fixture();
    const result = alignBridgeTopLines({ placed, room, wallIds: ["top"], heightIn: 30.25 });
    expect(result.placed).toEqual(placed);
    expect(result.findings).toEqual([]);
    expect(result.notes.join(" ")).toMatch(/72" bridge datum flush over the appliance/);
  });
  it("a bridge over the range with nothing flush under it still keeps the 72 in datum (noted, not moved)", () => {
    const placed = fixture().filter((p) => p.uid !== "hood");
    placed.push(piece("range", "RANGE-30", 54, 30, { placement: "appliance", height: 36, mountBottom: 0, depth: 25 }));
    const result = alignBridgeTopLines({ placed, room, wallIds: ["top"], heightIn: 30.25 });
    expect(result.placed).toEqual(placed);
    expect(result.notes.join(" ")).toMatch(/72" bridge datum/);
  });
  it("a bridge flush on the hood more than 1/2 in off the line is not guessed at: left as built and named", () => {
    const placed = fixture(66);
    const result = alignBridgeTopLines({ placed, room, wallIds: ["top"], heightIn: 30.25 });
    expect(result.placed.find((p) => p.uid === "bridge")!.mountBottom).toBe(66);
    expect(result.findings.map((f) => f.code)).toEqual(["bridge-top-line-off"]);
  });
});

describe("a widened upper takes the run's height, never its old height (t1174u)", () => {
  it("names the width the line sells only at another height", () => {
    const rows = [wallRow(9, 30, 1), wallRow(12, 36, 2), wallRow(15, 30, 3)];
    expect(offHeightUppersAtWidth(rows, 30, 12, 12).map((r) => r.masterCode)).toEqual(["W1236"]);
    expect(offHeightUppersAtWidth(rows, 30, 15, 12)).toEqual([]);
  });
  it("widenUppersBesideBridge never uses an off-height box and reports the missing size", () => {
    const placed = [
      piece("range", "RANGE-30", 54, 30, { placement: "appliance", height: 36, mountBottom: 0, depth: 25 }),
      piece("mw", "MW-30", 54, 30, { placement: "appliance", height: 16, mountBottom: 54, depth: 15 }),
      piece("bridge", "W3012", 54, 30, { height: 12, mountBottom: 72 }),
      piece("narrow", "W0930", 84, 9, { height: 30 }),
      { uid: "tall", masterCode: "TALL", description: "tall", category: "Tall", placement: "tall", width: 24, depth: 24, height: 84, ...wallPlacementAt(96, 24, 24, "top", room) } as PlacedCabinet,
    ];
    const rows = [wallRow(9, 30, 1), wallRow(12, 36, 2)];
    let uid = 0;
    const result = widenUppersBesideBridge({ placed, room, wallIds: ["top"], heightIn: 30, wallCatalog: rows, fillerCatalog: [], styleId: 1, makeUid: () => `n-${++uid}` });
    expect(result.placed.some((p) => p.masterCode === "W1236")).toBe(false);
    expect(result.findings.map((f) => f.code)).toContain("upper-width-not-at-run-height");
    for (const p of result.placed.filter((p) => p.placement === "wall" && !/^W\d+12$/.test(p.masterCode))) expect(p.height, p.masterCode).toBe(30);
  });
});

describe("a real galley build: every upper and the range bridge share one top line (t1174u)", () => {
  it("galley 540029", () => {
    const pack = (catalogFixture as unknown as Record<string, { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[]; surround: { deepAbove?: DesignCabinet[]; endPanels?: DesignCabinet[] } }>)["540029"]!;
    const ap = (code: string, w: number, d: number, h: number) => ({ id: 0, masterCode: code, description: code, category: "Appliance", subCategory: "Appliance", width: String(w), depth: String(d), height: String(h), placement: "appliance" }) as unknown as DesignCabinet;
    const r = { width: 132, depth: 108, ceilingHeight: 96 } as RoomData;
    let uid = 0;
    const result = runAutoDesignLayout({
      input: {
        layoutType: "galley", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
        sink: { wallLabel: "Wall 3", centerOffsetIn: 66 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular", sinkWindowCenter: true,
        stove: { wallLabel: "Wall 1", centerOffsetIn: 66 }, dishwasher: null, dishwasherSide: "right",
        refrigerator: { wallLabel: "Wall 1", centerOffsetIn: 24 }, refrigeratorWidthIn: 36, refrigeratorPanels: "both", refrigeratorEnclosure: "cabinet-above",
        kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      } as never,
      room: r, openings: [], baseCatalog: pack.base, wallCatalog: pack.wall, fillers: pack.accessory,
      appliancePalette: [ap("RANGE-30", 30, 25, 36), ap("DW-24", 24, 24, 34.5), ap("FRIDGE-36", 36, 30, 70), ap("HOOD-30", 30, 18, 18)],
      refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(pack.wall, pack.surround.deepAbove ?? []), refrigeratorEndPanels: pack.surround.endPanels ?? [],
      styleId: 540029, makeUid: () => `g-${++uid}`,
    } as never) as { ok: boolean; placed: PlacedCabinet[] };
    expect(result.ok).toBe(true);
    const uppers = result.placed.filter((p) => cabinetWall(p, r) === "top" && p.placement === "wall" && !isPanelItem(p) && !isFillerItem(p)
      && !p.refrigeratorAssemblyId && !p.refrigeratorAssemblyRole && !/^W36\d{2}24$/.test(p.masterCode));
    expect(uppers.some((p) => p.masterCode === "W3012")).toBe(true);
    // Every ordinary upper (widened ones too) is on one top line; the W3012 bridge stays on the 72 in datum within 1/2 in of it.
    const line = top(uppers.find((p) => p.masterCode === "W2130")!);
    for (const p of uppers) {
      if (p.masterCode === "W3012") expect(Math.abs(top(p) - line), p.masterCode).toBeLessThanOrEqual(0.5);
      else expect(top(p), p.masterCode).toBeCloseTo(line, 2);
    }
  });
});
