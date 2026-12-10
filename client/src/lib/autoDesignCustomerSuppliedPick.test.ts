import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { SinkFixture } from "./design";
import { cartLinesForDesign, customerSuppliedSurfaceIdsFromSinks } from "./designCartReconciliation";
import { buildMaterialsListRows, CUSTOMER_SUPPLIED_NOTE } from "./designMaterialsList";
import { sinkWithPickBasinMark, sinkWithPickFaucetMark, type CustomerSuppliedPick } from "./autoDesignOpeningFixturePick";

const SINK_ID = 1083;
const FAUCET_ID = 8203;
const sinkPick = { id: SINK_ID, slug: "s", name: "PL-VS3018 18g", pelicanCode: "PL-VS3018 18g", category: "Sinks & Faucets", subCategory: "Sinks", size: null, imageUrl: null, sellPrice: 119.97 };
const faucetPick = { id: FAUCET_ID, slug: "f", name: "PL-8203 Faucet", pelicanCode: "PL-8203", category: "Sinks & Faucets", subCategory: "Faucets", size: null, imageUrl: null, sellPrice: 249 };
// The sink the build or the pop-up just placed, before the pick's choice is applied.
const placedSink = (): SinkFixture => ({ uid: "built", type: "single", faucet: true, pelicanProductId: SINK_ID, pelicanFaucetProductId: FAUCET_ID } as SinkFixture);

const built = (pick: CustomerSuppliedPick) => sinkWithPickFaucetMark(sinkWithPickBasinMark(placedSink(), pick), pick);
const cart = (sink: SinkFixture) => cartLinesForDesign({ selected: [sinkPick, faucetPick], tier: "homeowner", sinks: [sink] }).map((line) => [line.masterCode, line.qty]);

describe("Auto Design pick carries 'I'm buying my own' into the built sink", () => {
  it("a pre-build own pick builds a sink that bills $0 and reads Customer-supplied, $0", () => {
    const sink = built({ sinkId: SINK_ID, faucetId: FAUCET_ID, sinkCustomerSupplied: true, faucetCustomerSupplied: true });
    expect(sink.customerSupplied).toBe(true);
    expect(sink.faucetCustomerSupplied).toBe(true);
    // Still the same product and size, so 3D and the sink base do not change.
    expect(sink.pelicanProductId).toBe(SINK_ID);
    expect(cart(sink)).toEqual([]);
    const rows = buildMaterialsListRows({
      buildRows: [],
      pricingLines: [],
      selectedSurfaces: [sinkPick, faucetPick],
      customerSuppliedSurfaceIds: customerSuppliedSurfaceIdsFromSinks([sink]),
    });
    expect(rows.map((row) => [row.notes, row.lineTotal])).toEqual([[CUSTOMER_SUPPLIED_NOTE, 0], [CUSTOMER_SUPPLIED_NOTE, 0]]);
  });

  it("the default pick (no choice made) still bills the basin and the faucet", () => {
    const sink = built({ sinkId: SINK_ID, faucetId: FAUCET_ID });
    expect(sink.customerSupplied).toBeUndefined();
    expect(sink.faucetCustomerSupplied).toBeUndefined();
    expect(cart(sink)).toEqual([[`PEL-${SINK_ID}`, 1], [`PEL-${FAUCET_ID}`, 1]]);
  });

  it("the faucet choice is independent of the sink choice", () => {
    expect(cart(built({ sinkId: SINK_ID, faucetId: FAUCET_ID, sinkCustomerSupplied: true }))).toEqual([[`PEL-${FAUCET_ID}`, 1]]);
    expect(cart(built({ sinkId: SINK_ID, faucetId: FAUCET_ID, faucetCustomerSupplied: true }))).toEqual([[`PEL-${SINK_ID}`, 1]]);
  });

  it("a later 'Add to my order' pick clears an earlier own mark instead of leaving it stale", () => {
    const own = built({ sinkId: SINK_ID, faucetId: FAUCET_ID, sinkCustomerSupplied: true, faucetCustomerSupplied: true });
    const back = sinkWithPickFaucetMark(sinkWithPickBasinMark(own, { sinkId: SINK_ID, faucetId: FAUCET_ID }), { sinkId: SINK_ID, faucetId: FAUCET_ID });
    expect(cart(back).length).toBe(2);
  });
});

describe("DesignTool wiring for the Auto Design pop-ups", () => {
  const designTool = readFileSync(new URL("../pages/DesignTool.tsx", import.meta.url), "utf8");
  it("applies the pick's marks wherever the sink and faucet are placed, and passes the switch to both pop-ups", () => {
    expect(designTool).toContain("sinkWithPickBasinMark(sink, markPick)");
    expect(designTool).toContain("sinkWithPickFaucetMark(applyChosenAutoDesignFaucet(sink, product), fixturePickRef.current)");
    expect(designTool).toContain("sinkWithPickFaucetMark(applyChosenAutoDesignFaucet(result.sink, openingFaucet), fixturePickRef.current)");
    expect(designTool).toContain('onCustomerSuppliedChange={(next) => setPickCustomerSupplied("sink", next)}');
    expect(designTool).toContain('onCustomerSuppliedChange={(next) => setPickCustomerSupplied("faucet", next)}');
  });

  it("keeping the default basin or faucet clears the choice, and budget mode's own check is unchanged", () => {
    expect(designTool).toContain('setPickCustomerSupplied("sink", false);\n    const queuedUid');
    expect(designTool).toContain('setPickCustomerSupplied("faucet", false);\n    if (autoDesignOpen)');
    expect(designTool).toContain("if (budgetPickedSink && openingPick.sinkId == null)");
  });
});
