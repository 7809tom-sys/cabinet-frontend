import { describe, expect, it } from "vitest";
import type { CartItem } from "@/contexts/CartContext";
import type { SinkFixture } from "./design";
import { calculateCartSubtotal } from "./cartTotals";
import { checkoutHandoffFromCart } from "./checkoutHandoff";
import { buildMaterialsListRows } from "./designMaterialsList";
import {
  CUSTOMER_SUPPLIED_NOTE,
  annotateSinkFaucetLines,
  asCustomerSupplied,
  asOrdered,
  carryCustomerSuppliedChoice,
  syncSinkMarksFromCart,
} from "./customerSuppliedCartLine";

const SINK_ID = 1083;
const FAUCET_ID = 8203;

function line(id: number, price: number, extra: Partial<CartItem> = {}): CartItem {
  return {
    masterCode: `PEL-${id}`, name: `Pelican ${id}`, styleId: 0, styleLabel: "", distributorId: null,
    tier: "homeowner", unitPrice: price, qty: 1, category: "Sinks & Faucets", productKind: "surface", pelicanProductId: id, ...extra,
  } as CartItem;
}
const cabinet: CartItem = { masterCode: "SB-33", name: "Sink Base", styleId: 7, styleLabel: "Shaker", distributorId: 2, tier: "homeowner", unitPrice: 500, qty: 1 };
const sink = (extra: Partial<SinkFixture> = {}): SinkFixture => ({ uid: "s1", type: "single", faucet: true, pelicanProductId: SINK_ID, pelicanFaucetProductId: FAUCET_ID, ...extra }) as SinkFixture;
const designLines = (sinks: SinkFixture[]) => annotateSinkFaucetLines([cabinet, line(SINK_ID, 120), line(FAUCET_ID, 249)], sinks);

describe("I'm buying my own on a cart line", () => {
  it("by default the sink and faucet are priced lines, tagged so the cart can offer the choice", () => {
    const lines = designLines([sink()]);
    expect(lines.map((l) => [l.masterCode, l.unitPrice, l.fixtureKind, l.customerSupplied])).toEqual([
      ["SB-33", 500, undefined, undefined], [`PEL-${SINK_ID}`, 120, "sink", undefined], [`PEL-${FAUCET_ID}`, 249, "faucet", undefined],
    ]);
    expect(calculateCartSubtotal(lines)).toBe(869);
  });

  it("choosing 'I'm buying my own' keeps the line, prices it $0, labels it, and takes it out of the total", () => {
    const [, basin, faucet] = designLines([sink()]);
    const own = asCustomerSupplied(basin!);
    expect(own).toMatchObject({ customerSupplied: true, unitPrice: 0, listUnitPrice: 120, qtyNote: CUSTOMER_SUPPLIED_NOTE, qty: 1 });
    expect(calculateCartSubtotal([cabinet, own, faucet!])).toBe(749);
  });

  it("switching back restores the price and drops the label", () => {
    const [, basin] = designLines([sink()]);
    const back = asOrdered(asCustomerSupplied(basin!));
    expect(back.unitPrice).toBe(120);
    expect(back.customerSupplied).toBeUndefined();
    expect(back.qtyNote).toBeUndefined();
    expect(back.listUnitPrice).toBeUndefined();
  });

  it("only sink and faucet lines can be customer-supplied", () => {
    expect(asCustomerSupplied(cabinet)).toBe(cabinet);
    expect(asCustomerSupplied(line(99, 10))).toMatchObject({ unitPrice: 10 });
  });

  it("a design that kept the choice rebuilds the line at $0, so adding to cart again does not bill it", () => {
    const lines = designLines([sink({ customerSupplied: true, faucetCustomerSupplied: true })]);
    expect(lines.filter((l) => l.customerSupplied).map((l) => [l.masterCode, l.unitPrice, l.qty])).toEqual([[`PEL-${SINK_ID}`, 0, 1], [`PEL-${FAUCET_ID}`, 0, 1]]);
    expect(calculateCartSubtotal(lines)).toBe(500);
  });

  it("one sink that still orders a model keeps its line priced even if another sink of that model is marked", () => {
    const lines = designLines([sink({ uid: "a", customerSupplied: true }), sink({ uid: "b" })]);
    expect(lines.find((l) => l.pelicanProductId === SINK_ID)).toMatchObject({ unitPrice: 120 });
  });

  it("checkout is handed only what is ordered: the customer-supplied line is not sent", () => {
    const [, basin, faucet] = designLines([sink()]);
    const own = asCustomerSupplied(basin!);
    const handoff = checkoutHandoffFromCart({ items: [cabinet, own, faucet!] });
    expect(handoff?.items.map((i) => i.code)).toEqual(["SB-33", `PEL-${FAUCET_ID}`]);
    expect(handoff?.items.reduce((sum, i) => sum + (i.unitPrice ?? 0) * i.qty, 0)).toBe(749);
    expect(checkoutHandoffFromCart({ items: [own] })).toBeNull();
  });

  it("an older cart line with none of the new fields behaves exactly as before", () => {
    const old = line(SINK_ID, 120);
    expect(old.fixtureKind).toBeUndefined();
    expect(carryCustomerSuppliedChoice([old], [old])).toEqual([old]);
    expect(checkoutHandoffFromCart({ items: [old] })?.items).toHaveLength(1);
    expect(annotateSinkFaucetLines([old], [])).toEqual([old]);
  });

  it("re-adding from the designer keeps the cart choice; a product the cart never had is the design's own", () => {
    const [, basin, faucet] = designLines([sink()]);
    const cart = [asCustomerSupplied(basin!), faucet!];
    const rebuilt = carryCustomerSuppliedChoice(designLines([sink()]), cart);
    expect(rebuilt.find((l) => l.pelicanProductId === SINK_ID)).toMatchObject({ customerSupplied: true, unitPrice: 0 });
    expect(rebuilt.find((l) => l.pelicanProductId === FAUCET_ID)).toMatchObject({ unitPrice: 249 });
    expect(carryCustomerSuppliedChoice(designLines([sink()]), [cabinet]).every((l) => !l.customerSupplied)).toBe(true);
  });

  it("the cart's choice is mirrored onto the design's sink, and back, without touching anything else", () => {
    const [, basin, faucet] = designLines([sink()]);
    const sinks = [sink()];
    const next = syncSinkMarksFromCart(sinks, [asCustomerSupplied(basin!), faucet!]);
    expect(next[0]).toMatchObject({ customerSupplied: true });
    expect(next[0]!.faucetCustomerSupplied).toBeUndefined();
    expect(syncSinkMarksFromCart(next, [asCustomerSupplied(basin!), faucet!])).toBe(next);
    const back = syncSinkMarksFromCart(next, [basin!, faucet!]);
    expect(back[0]!.customerSupplied).toBeUndefined();
    expect(syncSinkMarksFromCart(sinks, [cabinet])).toBe(sinks);
  });

  it("the materials list shows the customer-supplied line at $0 with the label", () => {
    const lines = designLines([sink({ customerSupplied: true })]);
    const rows = buildMaterialsListRows({
      buildRows: [], pricingLines: lines,
      selectedSurfaces: [{ id: SINK_ID, name: "Pelican 1083", pelicanCode: `PEL-${SINK_ID}`, category: "Sinks & Faucets", sellPrice: 120 } as never],
      supplements: [], distributorNames: new Map(), defaultDistributorId: null, defaultDistributorName: null, defaultStyleName: "",
    } as never);
    const row = rows.find((r) => r.code === `PEL-${SINK_ID}`);
    expect(row).toMatchObject({ unitPrice: 0, lineTotal: 0 });
    expect(row?.notes).toContain(CUSTOMER_SUPPLIED_NOTE);
  });
});
