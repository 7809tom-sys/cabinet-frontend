import { describe, expect, it } from "vitest";
import type { SinkFixture } from "./design";
import { cartLinesForDesign, customerSuppliedSurfaceIdsFromSinks, fixtureQuantitiesFromPlacements } from "./designCartReconciliation";
import { buildMaterialsListRows, CUSTOMER_SUPPLIED_NOTE } from "./designMaterialsList";
import { faucetCartQuantities } from "./sinkBaseSelection";

const SINK_ID = 1083;
const FAUCET_ID = 8203;
const sinkPick = { id: SINK_ID, slug: "s", name: "PL-VS3018 18g", pelicanCode: "PL-VS3018 18g", category: "Sinks & Faucets", subCategory: "Sinks", size: null, imageUrl: null, sellPrice: 119.97 };
const faucetPick = { id: FAUCET_ID, slug: "f", name: "PL-8203 Faucet", pelicanCode: "PL-8203", category: "Sinks & Faucets", subCategory: "Faucets", size: null, imageUrl: null, sellPrice: 249 };

function sink(extra: Partial<SinkFixture> = {}): SinkFixture {
  return {
    uid: "sink-1",
    type: "single",
    faucet: true,
    pelicanProductId: SINK_ID,
    pelicanFaucetProductId: FAUCET_ID,
    ...extra,
  } as SinkFixture;
}

const lines = (sinks: SinkFixture[]) =>
  cartLinesForDesign({ selected: [sinkPick, faucetPick], tier: "homeowner", sinks }).map((line) => [line.masterCode, line.qty]);

describe("sink and faucet 'I'm buying my own' billing", () => {
  it("defaults to Add to my order: a sink with no marks bills the basin and the chosen faucet", () => {
    expect(lines([sink()])).toEqual([[`PEL-${SINK_ID}`, 1], [`PEL-${FAUCET_ID}`, 1]]);
  });

  it("an older saved design without the marks loads as Add to my order", () => {
    const older = JSON.parse(JSON.stringify(sink())) as SinkFixture;
    expect("customerSupplied" in older).toBe(false);
    expect(lines([older]).length).toBe(2);
  });

  it("a customer-supplied basin and faucet leave the cart, quote and total, but stay selected", () => {
    expect(lines([sink({ customerSupplied: true, faucetCustomerSupplied: true })])).toEqual([]);
    const quantities = fixtureQuantitiesFromPlacements({ selected: [sinkPick, faucetPick], sinks: [sink({ customerSupplied: true, faucetCustomerSupplied: true })] });
    expect(quantities.get(SINK_ID)).toBe(0);
    expect(quantities.get(FAUCET_ID)).toBe(0);
  });

  it("the faucet stays orderable on a customer-supplied sink, and the other way round", () => {
    expect(lines([sink({ customerSupplied: true })])).toEqual([[`PEL-${FAUCET_ID}`, 1]]);
    expect(lines([sink({ faucetCustomerSupplied: true })])).toEqual([[`PEL-${SINK_ID}`, 1]]);
  });

  it("a model another sink still orders keeps billing for that sink only", () => {
    const supplied = sink({ uid: "a", customerSupplied: true, faucetCustomerSupplied: true });
    const ordered = sink({ uid: "b" });
    expect(lines([supplied, ordered])).toEqual([[`PEL-${SINK_ID}`, 1], [`PEL-${FAUCET_ID}`, 1]]);
    expect(lines([ordered, supplied])).toEqual([[`PEL-${SINK_ID}`, 1], [`PEL-${FAUCET_ID}`, 1]]);
  });

  it("faucetCartQuantities counts a customer-supplied faucet as zero", () => {
    expect(faucetCartQuantities([sink({ faucetCustomerSupplied: true })]).get(FAUCET_ID)).toBe(0);
    expect(faucetCartQuantities([sink()]).get(FAUCET_ID)).toBe(1);
  });

  it("names the supplied product ids for the materials list", () => {
    expect([...customerSuppliedSurfaceIdsFromSinks([sink({ customerSupplied: true, faucetCustomerSupplied: true })])].sort()).toEqual([SINK_ID, FAUCET_ID].sort());
    expect(customerSuppliedSurfaceIdsFromSinks([sink()]).size).toBe(0);
    expect(customerSuppliedSurfaceIdsFromSinks([sink({ uid: "a", customerSupplied: true }), sink({ uid: "b" })]).has(SINK_ID)).toBe(false);
  });
});

describe("materials list row for a customer-supplied sink or faucet", () => {
  const base = { buildRows: [], pricingLines: [], selectedSurfaces: [sinkPick, faucetPick] };

  it("reads Customer-supplied, $0 instead of Quote required", () => {
    const rows = buildMaterialsListRows({ ...base, customerSuppliedSurfaceIds: new Set([SINK_ID, FAUCET_ID]) });
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.notes).toBe(CUSTOMER_SUPPLIED_NOTE);
      expect(row.unitPrice).toBe(0);
      expect(row.lineTotal).toBe(0);
      expect(row.priceStatus).toBe("priced");
      expect(row.supplier).toBe("Customer-supplied");
    }
  });

  it("without the marks the rows keep reading Quote required", () => {
    const rows = buildMaterialsListRows(base);
    expect(rows.map((row) => row.notes)).toEqual(["Quote required", "Quote required"]);
    expect(rows.every((row) => row.priceStatus === "quote_required")).toBe(true);
  });
});
