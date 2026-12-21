import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM, type PlacedCabinet } from "./design";
import { DEMO_FAUCETS, DEMO_SINKS } from "./demoDistributor";
import { verifiedPelicanSinkProfileForProduct } from "./pelicanFixtureProfiles";
import {
  applyAttributeFaucet,
  applyAttributeSink,
  cabinetCanHostAttributeSink,
  faucetsForCabinetAttributes,
  noSinkFitsCabinetNote,
  removeAttributeFaucet,
  removeAttributeSinkCabinetPatch,
  sinksForCabinetAttributes,
} from "./attributeSinkFaucet";

function cabinet(partial: Partial<PlacedCabinet> & Pick<PlacedCabinet, "masterCode" | "width">): PlacedCabinet {
  return {
    uid: partial.uid ?? partial.masterCode.toLowerCase(),
    cabinetId: 1,
    description: partial.description ?? `${partial.width}" Base Cabinet`,
    category: partial.category ?? "Base",
    subCategory: partial.subCategory ?? "Base",
    placement: partial.placement ?? "base",
    x: 0,
    y: 0,
    depth: partial.depth ?? 24,
    height: partial.height ?? 34.5,
    rotation: 0,
    numberOfDoors: partial.width >= 24 ? 2 : 1,
    numberOfDrawers: partial.placement === "wall" || partial.placement === "tall" ? 0 : 1,
    ...partial,
  } as PlacedCabinet;
}

function minWidth(row: { pelicanCode?: string | null; name: string }): number {
  return verifiedPelicanSinkProfileForProduct(row)?.minimumCabinetWidthIn ?? 0;
}

function exteriorWidth(row: { pelicanCode?: string | null; name: string }): number {
  return verifiedPelicanSinkProfileForProduct(row)?.exteriorWidthIn ?? 0;
}

describe("cabinet Attributes sink and faucet hosting", () => {
  it("lets a regular B21 host a sink and keeps wall and tall cabinets out", () => {
    expect(cabinetCanHostAttributeSink(cabinet({ masterCode: "B21", width: 21, nominalWidth: 21 }))).toBe(true);
    expect(cabinetCanHostAttributeSink(cabinet({ masterCode: "B36", width: 36, nominalWidth: 36 }))).toBe(true);
    expect(cabinetCanHostAttributeSink(cabinet({
      masterCode: "W3030",
      width: 30,
      placement: "wall",
      category: "Wall",
      subCategory: "Wall",
      height: 30,
      depth: 12,
    }))).toBe(false);
    expect(cabinetCanHostAttributeSink(cabinet({
      masterCode: "U249024",
      width: 24,
      placement: "tall",
      category: "Tall",
      subCategory: "Pantry",
      height: 90,
    }))).toBe(false);
  });

  it("does not offer sink controls on a drawer base or a lazy Susan", () => {
    expect(cabinetCanHostAttributeSink(cabinet({
      masterCode: "DB24",
      width: 24,
      subCategory: "Drawer Base",
      description: '24" Drawer Base',
    }))).toBe(false);
    expect(cabinetCanHostAttributeSink(cabinet({
      masterCode: "LSB36",
      width: 36,
      subCategory: "Lazy Susan Base",
      description: '36" Lazy Susan Base',
    }))).toBe(false);
  });
});

describe("width-aware sink filtering in cabinet Attributes", () => {
  const b21 = cabinet({ masterCode: "B21", width: 21, nominalWidth: 21 });
  const b30 = cabinet({ masterCode: "B30", width: 30, nominalWidth: 30 });
  const b36 = cabinet({ masterCode: "B36", width: 36, nominalWidth: 36 });
  const wall = cabinet({
    masterCode: "W3030",
    width: 30,
    placement: "wall",
    category: "Wall",
    subCategory: "Wall",
    height: 30,
    depth: 12,
  });
  const tall = cabinet({
    masterCode: "U249024",
    width: 24,
    placement: "tall",
    category: "Tall",
    subCategory: "Pantry",
    height: 90,
  });

  it("never shows a 36, 30, or 24 inch sink on a B21", () => {
    const fitting = sinksForCabinetAttributes(DEMO_SINKS, b21, "kitchen");
    expect(fitting.length).toBeGreaterThan(0);
    expect(fitting.every((row) => minWidth(row) <= 21)).toBe(true);
    expect(fitting.some((row) => minWidth(row) >= 36 || exteriorWidth(row) >= 36)).toBe(false);
    expect(fitting.some((row) => minWidth(row) >= 30 || exteriorWidth(row) >= 30)).toBe(false);
    expect(fitting.some((row) => minWidth(row) >= 24 || exteriorWidth(row) >= 24)).toBe(false);
    expect(DEMO_SINKS.some((row) => minWidth(row) >= 36)).toBe(true);
    expect(sinksForCabinetAttributes(DEMO_SINKS, b21, "kitchen").map((row) => row.pelicanCode))
      .not.toEqual(expect.arrayContaining(
        DEMO_SINKS.filter((row) => minWidth(row) >= 24).map((row) => row.pelicanCode),
      ));
  });

  it("shows wider sinks on B30 and B36 that still fit those cabinets", () => {
    const on30 = sinksForCabinetAttributes(DEMO_SINKS, b30, "kitchen");
    const on36 = sinksForCabinetAttributes(DEMO_SINKS, b36, "kitchen");
    const on21 = sinksForCabinetAttributes(DEMO_SINKS, b21, "kitchen");
    expect(on30.length).toBeGreaterThan(on21.length);
    expect(on36.length).toBeGreaterThan(on30.length);
    expect(on30.some((row) => minWidth(row) >= 24 && minWidth(row) <= 30)).toBe(true);
    expect(on36.some((row) => minWidth(row) >= 30 && minWidth(row) <= 36)).toBe(true);
    expect(on30.every((row) => minWidth(row) <= 30)).toBe(true);
    expect(on36.every((row) => minWidth(row) <= 36)).toBe(true);
    expect(on36.some((row) => minWidth(row) >= 36 || exteriorWidth(row) >= 35)).toBe(true);
  });

  it("returns no sinks for wall or tall cabinets", () => {
    expect(sinksForCabinetAttributes(DEMO_SINKS, wall, "kitchen")).toEqual([]);
    expect(sinksForCabinetAttributes(DEMO_SINKS, tall, "kitchen")).toEqual([]);
    expect(faucetsForCabinetAttributes(DEMO_FAUCETS, wall, "kitchen")).toEqual([]);
    expect(faucetsForCabinetAttributes(DEMO_FAUCETS, tall, "kitchen")).toEqual([]);
  });

  it("explains when a very narrow base cannot take any catalog sink", () => {
    const narrow = cabinet({ masterCode: "B12", width: 12, nominalWidth: 12, description: '12" Base Cabinet' });
    expect(cabinetCanHostAttributeSink(narrow)).toBe(true);
    expect(sinksForCabinetAttributes(DEMO_SINKS, narrow, "kitchen")).toEqual([]);
    expect(noSinkFitsCabinetNote(narrow)).toBe('No catalog sink fits this 12" cabinet.');
  });
});

describe("sink and faucet add/remove state", () => {
  const b21 = cabinet({ masterCode: "B21", width: 21, nominalWidth: 21, uid: "b21" });
  const fitting = sinksForCabinetAttributes(DEMO_SINKS, b21, "kitchen");
  const faucet = faucetsForCabinetAttributes(DEMO_FAUCETS, b21, "kitchen")[0]!;

  it("places a fitting sink on a B21 and records the cabinet as a sink top", () => {
    const product = fitting[0]!;
    const placed = applyAttributeSink({
      cabinet: b21,
      room: DEFAULT_ROOM,
      roomType: "kitchen",
      product,
      faucet: null,
    });
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    expect(placed.sink.cabinetUid).toBe("b21");
    expect(placed.sink.pelicanProductId).toBe(product.id);
    expect(placed.cabinetPatch.sinkTopType).toBe("sink");
    expect(placed.cabinetPatch.sinkTopProductId).toBe(product.id);
  });

  it("refuses a 36 inch sink on a B21", () => {
    const wide = DEMO_SINKS.find((row) => minWidth(row) >= 36);
    expect(wide).toBeTruthy();
    const refused = applyAttributeSink({
      cabinet: b21,
      room: DEFAULT_ROOM,
      roomType: "kitchen",
      product: wide!,
    });
    expect(refused.ok).toBe(false);
  });

  it("adds and clears a faucet without dropping the sink", () => {
    const product = fitting[0]!;
    const placed = applyAttributeSink({
      cabinet: b21,
      room: DEFAULT_ROOM,
      roomType: "kitchen",
      product,
    });
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    const withFaucet = applyAttributeFaucet({ sink: placed.sink, faucet });
    expect(withFaucet.ok).toBe(true);
    if (!withFaucet.ok) return;
    expect(withFaucet.sink.pelicanFaucetProductId).toBe(faucet.id);
    expect(withFaucet.sink.faucet).toBe(true);
    const cleared = removeAttributeFaucet(withFaucet.sink);
    expect(cleared.sink.faucet).toBe(false);
    expect(cleared.sink.faucetRemoved).toBe(true);
    expect(cleared.sink.pelicanProductId).toBe(product.id);
    expect(cleared.cabinetPatch.faucetProductId).toBeNull();
  });

  it("clears sink and faucet cabinet fields when the sink is removed", () => {
    expect(removeAttributeSinkCabinetPatch()).toEqual({
      sinkTopType: null,
      sinkTopProductId: null,
      sinkImageUrl: null,
      faucetProductId: null,
      faucetImageUrl: null,
    });
  });
});
