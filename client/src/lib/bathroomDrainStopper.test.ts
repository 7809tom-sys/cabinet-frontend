import { describe, expect, it } from "vitest";
import { PELICAN_VANITY_SINKS } from "@shared/pelicanBathroomFixtures";
import {
  BATHROOM_DRAIN_STOPPER_SKUS,
  UNKNOWN_OVERFLOW_FALLBACK_MODEL,
  VANITY_SINK_MODELS_WITHOUT_OVERFLOW,
  VANITY_SINK_MODELS_WITH_OVERFLOW,
  drainStopperCatalogRow,
  drainStopperForSink,
  drainStopperNote,
  drainStopperQuantities,
  drainStopperRowIdentity,
  reconcileDrainStopperSurfaces,
  vanitySinkOverflow,
} from "./bathroomDrainStopper";
import { cartLinesForDesign, fixtureQuantitiesFromPlacements } from "./designCartReconciliation";
import { normalizeSinkFixturesToBases, type SinkFixture } from "./design";
import { mergeVerifiedSurfacePriceRecords, refreshVerifiedSurfaceSelections } from "./surfaceSelection";

// Live catalog rows (Sinks & Faucets › Sink & Faucet Accessories, Dec 2 2026).
// The PL-44 names use the "ﬂ" (U+FB02) ligature exactly as the catalog stores them.
const row = (id: number, pelicanCode: string, sellPrice: number) => ({
  id, pelicanCode, slug: pelicanCode.toLowerCase().replace(/\s+/g, "-"), name: pelicanCode,
  category: "Sinks & Faucets", subCategory: "Sink & Faucet Accessories", sellPrice,
});
const CATALOG = [
  row(674, "PL-38 Pop Up Drain BG", 33.86),
  row(675, "PL-38 Pop Up Drain BN", 30.96),
  row(676, "PL-38 Pop Up Drain CHR", 26.12),
  row(677, "PL-38 Pop Up Drain MB", 33.86),
  row(678, "PL-44 Over\uFB02ow Pop Up Drain BG", 39.67),
  row(679, "PL-44 Over\uFB02ow Pop Up Drain BN", 30.96),
  row(680, "PL-44 Over\uFB02ow Pop Up Drain CHR", 26.12),
  row(681, "PL-44 Over\uFB02ow Pop Up Drain MB", 39.67),
];

const BASIN = { id: 560, pelicanCode: "PL-3099 White", name: "PL-3099 White", category: "Sinks & Faucets", subCategory: "Sinks", sellPrice: 72.56 };
const FAUCET = { id: 812, pelicanCode: "PL-8113 BN", name: "PL-8113 BN Bathroom Faucet", category: "Sinks & Faucets", subCategory: "Faucets", sellPrice: 120 };

function vanitySink(over: Partial<SinkFixture> = {}): SinkFixture {
  return {
    uid: "sink-1", type: "single", x: 10, y: 0, width: 21, depth: 16, faucet: true,
    bathroomVanitySink: true,
    pelicanProductId: BASIN.id, pelicanCode: BASIN.pelicanCode, pelicanProductName: BASIN.name,
    pelicanFaucetProductId: FAUCET.id, pelicanFaucetProductName: FAUCET.name,
    pelicanFaucetProfileId: "pelican-pl-8113-vanity-brushed-nickel", faucetFinish: "brushed-nickel",
    ...over,
  };
}

describe("bathroom drain stopper: SKU and finish", () => {
  it("classifies every documented Pelican vanity sink model for overflow", () => {
    const models = Array.from(new Set(PELICAN_VANITY_SINKS.map((sink) => sink.model)));
    for (const model of models) {
      expect([...VANITY_SINK_MODELS_WITH_OVERFLOW, ...VANITY_SINK_MODELS_WITHOUT_OVERFLOW]).toContain(model);
    }
    expect(VANITY_SINK_MODELS_WITH_OVERFLOW.filter((model) => VANITY_SINK_MODELS_WITHOUT_OVERFLOW.includes(model))).toEqual([]);
  });

  it("reads overflow from the exact sink SKU", () => {
    expect(vanitySinkOverflow("PL-3099 White")).toBe("overflow");
    expect(vanitySinkOverflow("PL-5053-1")).toBe("overflow");
    expect(vanitySinkOverflow('PL-1011 Spread 8"')).toBe("overflow");
    expect(vanitySinkOverflow("PL-R2519W")).toBe("overflow");
    expect(vanitySinkOverflow("PL-3001")).toBe("no-overflow");
    expect(vanitySinkOverflow("PL-3081")).toBe("no-overflow");
    expect(vanitySinkOverflow(null)).toBe("unknown");
    expect(vanitySinkOverflow("PL-9999")).toBe("unknown");
  });

  it("picks PL-44 for an overflow sink and PL-38 for a sink without one", () => {
    expect(drainStopperForSink(vanitySink())).toMatchObject({ status: "on", model: "PL-44", finish: "BN", overflowFallback: false });
    expect(drainStopperForSink(vanitySink({ pelicanCode: "PL-3014" }))).toMatchObject({ status: "on", model: "PL-38", finish: "BN" });
  });

  it("uses the documented PL-44 fallback, flagged, when overflow is unknown", () => {
    const pick = drainStopperForSink(vanitySink({ pelicanCode: undefined, pelicanProductId: undefined }));
    expect(pick).toMatchObject({ status: "on", model: UNKNOWN_OVERFLOW_FALLBACK_MODEL, overflow: "unknown", overflowFallback: true });
    expect(drainStopperNote(pick)).toMatch(/does not say whether it has an overflow/);
  });

  it("matches the faucet finish: BN, CHR, MB, BG", () => {
    expect(drainStopperForSink(vanitySink({ faucetFinish: "chrome" })).finish).toBe("CHR");
    expect(drainStopperForSink(vanitySink({ faucetFinish: "matte-black" })).finish).toBe("MB");
    expect(drainStopperForSink(vanitySink({ faucetFinish: "brushed-gold" })).finish).toBe("BG");
    // No stored finish: read it from the faucet profile id, then from the SKU suffix.
    expect(drainStopperForSink(vanitySink({ faucetFinish: undefined, pelicanFaucetProfileId: "pelican-pl-8113-vanity-matte-black" })).finish).toBe("MB");
    expect(drainStopperForSink(vanitySink({ faucetFinish: undefined, pelicanFaucetProfileId: undefined, pelicanFaucetProductName: "PL-8142 BG Bathroom Faucet" })).finish).toBe("BG");
  });

  it("adds no drain, and says so, when the finish has no Pelican drain (ORB)", () => {
    const pick = drainStopperForSink(vanitySink({ faucetFinish: "oil-rubbed-bronze" }));
    expect(pick.status).toBe("no-finish-match");
    expect(drainStopperCatalogRow(pick, CATALOG)).toBeNull();
    expect(drainStopperNote(pick)).toMatch(/oil-rubbed bronze/);
  });

  it("resolves the exact catalog row, ligature and all, and nothing off the allow-list", () => {
    expect(drainStopperCatalogRow({ model: "PL-44", finish: "BN" }, CATALOG)?.id).toBe(679);
    expect(drainStopperCatalogRow({ model: "PL-38", finish: "MB" }, CATALOG)?.id).toBe(677);
    expect(drainStopperRowIdentity({ pelicanCode: "PL-36 Tub Drain BN" })).toBeNull();
    expect(drainStopperRowIdentity({ pelicanCode: "Deck Plate Kitchen BN" })).toBeNull();
    expect(BATHROOM_DRAIN_STOPPER_SKUS).toHaveLength(8);
  });

  it("is not locked for a multi-hole sink (that rule is for deck plates)", () => {
    expect(drainStopperForSink(vanitySink({ pelicanCode: 'PL-1011 Spread 4"' })).status).toBe("on");
    expect(drainStopperForSink(vanitySink({ pelicanCode: "PL-R3122W" })).status).toBe("on");
  });

  it("works with the live catalog faucet name, which carries no SKU", () => {
    const live = vanitySink({ pelicanFaucetProductName: "StoneCreek Harbor Single Hole Bathroom Faucet — Brushed Nickel" });
    expect(drainStopperForSink(live)).toMatchObject({ status: "on", model: "PL-44", finish: "BN" });
  });

  it("never attaches to a kitchen sink, a kitchen faucet, or a filled-in faucet", () => {
    expect(drainStopperForSink(vanitySink({ bathroomVanitySink: undefined, pelicanCode: "PL-SU3018S" })).status).toBe("not-eligible");
    expect(drainStopperForSink(vanitySink({ pelicanFaucetProfileId: "pelican-pl-8237-pull-down-brushed-nickel", pelicanFaucetProductName: "PL-8237 BN Kitchen Faucet" })).status).toBe("not-eligible");
    expect(drainStopperForSink(vanitySink({ faucetAutoFilled: true })).status).toBe("not-eligible");
    expect(drainStopperForSink(vanitySink({ defaultFaucet: true })).status).toBe("not-eligible");
    expect(drainStopperForSink(vanitySink({ faucet: false })).status).toBe("not-eligible");
  });
});

describe("bathroom drain stopper: default on, remove, add back", () => {
  it("is on by default as soon as a bathroom faucet is on the sink", () => {
    const sinks = [vanitySink()];
    const selected = reconcileDrainStopperSurfaces([BASIN, FAUCET], sinks, CATALOG);
    expect(selected.map((surface) => surface.id)).toEqual([560, 812, 679]);
    const lines = cartLinesForDesign({ selected, tier: "homeowner", sinks });
    const drain = lines.find((line) => line.name?.includes("PL-44"));
    expect(drain).toBeTruthy();
    expect(drain!.qty).toBe(1);
    // Catalog sell price, unchanged: no markup is applied here.
    expect(drain!.unitPrice).toBe(30.96);
    expect(lines).toHaveLength(3);
  });

  it("one click removes the line and one click adds it back", () => {
    const on = [vanitySink()];
    const withDrain = reconcileDrainStopperSurfaces([BASIN, FAUCET], on, CATALOG);
    const removed = [vanitySink({ drainStopperRemoved: true })];
    expect(drainStopperForSink(removed[0]!).status).toBe("removed");
    const afterRemove = reconcileDrainStopperSurfaces(withDrain, removed, CATALOG);
    expect(afterRemove.map((surface) => surface.id)).toEqual([560, 812]);
    // Even a stale drain row in the selection cannot bill once removed.
    expect(fixtureQuantitiesFromPlacements({ selected: withDrain, sinks: removed }).get(679)).toBe(0);
    const back = [vanitySink({ drainStopperRemoved: undefined })];
    expect(reconcileDrainStopperSurfaces(afterRemove, back, CATALOG).map((surface) => surface.id)).toEqual([560, 812, 679]);
  });

  it("follows a faucet finish change and drops the line when the faucet goes", () => {
    const withDrain = reconcileDrainStopperSurfaces([BASIN, FAUCET], [vanitySink()], CATALOG);
    const chrome = reconcileDrainStopperSurfaces(withDrain, [vanitySink({ faucetFinish: "chrome", pelicanFaucetProfileId: "pelican-pl-8113-vanity-chrome" })], CATALOG);
    expect(chrome.map((surface) => surface.id)).toEqual([560, 812, 680]);
    const noFaucet = reconcileDrainStopperSurfaces(chrome, [vanitySink({ faucet: false, pelicanFaucetProductId: undefined })], CATALOG);
    expect(noFaucet.map((surface) => surface.id)).toEqual([560, 812]);
  });

  it("bills one drain per sink that has one", () => {
    const sinks = [vanitySink(), vanitySink({ uid: "sink-2" }), vanitySink({ uid: "sink-3", drainStopperRemoved: true })];
    const selected = reconcileDrainStopperSurfaces([BASIN, FAUCET], sinks, CATALOG);
    expect(drainStopperQuantities(selected, sinks).get(679)).toBe(2);
  });

  it("returns the same array when nothing changes", () => {
    const sinks = [vanitySink()];
    const selected = reconcileDrainStopperSurfaces([BASIN, FAUCET], sinks, CATALOG);
    expect(reconcileDrainStopperSurfaces(selected, sinks, CATALOG)).toBe(selected);
  });
});

describe("bathroom drain stopper: save and reload", () => {
  it("keeps the remove choice through a JSON save, reload and sink normalization", () => {
    const saved = JSON.parse(JSON.stringify({ sinks: [vanitySink({ drainStopperRemoved: true, x: 999 })] })) as { sinks: SinkFixture[] };
    const vanity = { uid: "vanity-1", cabinetId: 1, masterCode: "VSB30", category: "Vanity", subCategory: "Vanity Sink Base", description: "30 in Vanity Sink Base", placement: "base", x: 0, y: 0, width: 30, depth: 21, height: 34.5, rotation: 0 } as never;
    saved.sinks[0]!.cabinetUid = "vanity-1";
    const room = { width: 120, depth: 96, ceilingHeight: 96, walls: [] } as never;
    const normalized = normalizeSinkFixturesToBases(saved.sinks, [vanity], room);
    expect(normalized[0]!.drainStopperRemoved).toBe(true);
    expect(drainStopperForSink(normalized[0]!).status).toBe("removed");
  });

  it("keeps a drain that was on, with its catalog price, through the reload price refresh", () => {
    const sinks = [vanitySink()];
    const saved = JSON.parse(JSON.stringify(reconcileDrainStopperSurfaces([BASIN, FAUCET], sinks, CATALOG))) as typeof CATALOG;
    // designSelectionByIds leaves out rows with showInDesigner=false; the
    // catalog byIds read still returns the active, catalog-visible drain row.
    const drawable = [{ ...BASIN, isActive: true, showInCatalog: true }, { ...FAUCET, isActive: true, showInCatalog: true }];
    const catalog = [...drawable, { ...CATALOG[5]!, isActive: true, showInCatalog: true }];
    const refreshed = refreshVerifiedSurfaceSelections(saved, mergeVerifiedSurfacePriceRecords(drawable, catalog));
    const drain = refreshed.find((surface) => surface.id === 679);
    expect(drain?.sellPrice).toBe(30.96);
    expect(cartLinesForDesign({ selected: refreshed, tier: "homeowner", sinks }).some((line) => line.name?.includes("PL-44"))).toBe(true);
  });
});
