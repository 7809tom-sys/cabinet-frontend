import type { CartItem } from "@/contexts/CartContext";
import type { SinkFixture } from "@/lib/design";

/**
 * "I'm buying my own" for a sink or faucet, as a choice made on the cart line.
 *
 * The line is always in the cart at its normal price. Choosing "I'm buying my own"
 * keeps the line visible but prices it at $0 and labels it, so it drops out of the
 * subtotal, shipping and what checkout charges. The list price is kept on the line
 * (`listUnitPrice`) so choosing "Add to my order" again puts the price back.
 *
 * The choice is mirrored on the design's sink record (`customerSupplied` for the
 * basin, `faucetCustomerSupplied` for the faucet) so the drawing keeps the item, the
 * materials list shows it as customer-supplied, and the next Add to Cart from the
 * designer rebuilds the line with the same choice.
 */
export const CUSTOMER_SUPPLIED_NOTE = "Customer-supplied, $0";

export function isCustomerSuppliedLine(item: Pick<CartItem, "customerSupplied">): boolean {
  return item.customerSupplied === true;
}

/** The two kinds of cart line that can be customer-supplied. */
export function canBeCustomerSupplied(item: Pick<CartItem, "fixtureKind">): boolean {
  return item.fixtureKind === "sink" || item.fixtureKind === "faucet";
}

/** The line as "I'm buying my own": $0, labelled, list price remembered. Idempotent. */
export function asCustomerSupplied(item: CartItem): CartItem {
  if (!canBeCustomerSupplied(item)) return item;
  if (item.customerSupplied === true) return item;
  return {
    ...item,
    customerSupplied: true,
    listUnitPrice: item.unitPrice,
    unitPrice: 0,
    qtyNote: CUSTOMER_SUPPLIED_NOTE,
  };
}

/** The line as "Add to my order": the list price back, the label gone. Idempotent. */
export function asOrdered(item: CartItem): CartItem {
  if (item.customerSupplied !== true) return item;
  const { customerSupplied: _c, listUnitPrice, qtyNote, ...rest } = item;
  return {
    ...rest,
    unitPrice: listUnitPrice ?? item.unitPrice,
    ...(qtyNote && qtyNote !== CUSTOMER_SUPPLIED_NOTE ? { qtyNote } : {}),
  };
}

export function withCustomerSupplied(item: CartItem, supplied: boolean): CartItem {
  return supplied ? asCustomerSupplied(item) : asOrdered(item);
}

/**
 * Tags the sink and faucet lines of a design and applies the choice kept on the
 * design's sink records. A product that any sink still orders stays ordered, so
 * two sinks of one model never produce two lines with different prices.
 */
export function annotateSinkFaucetLines<T extends CartItem>(
  lines: readonly T[],
  sinks: readonly Pick<SinkFixture, "pelicanProductId" | "pelicanFaucetProductId" | "customerSupplied" | "faucetCustomerSupplied" | "faucet" | "faucetRemoved">[],
): CartItem[] {
  const kinds = new Map<number, "sink" | "faucet">();
  const supplied = new Set<number>();
  const ordered = new Set<number>();
  for (const sink of sinks) {
    if (sink.pelicanProductId != null) {
      kinds.set(sink.pelicanProductId, "sink");
      (sink.customerSupplied === true ? supplied : ordered).add(sink.pelicanProductId);
    }
    if (sink.pelicanFaucetProductId != null && sink.faucet !== false && !sink.faucetRemoved) {
      if (!kinds.has(sink.pelicanFaucetProductId)) kinds.set(sink.pelicanFaucetProductId, "faucet");
      (sink.faucetCustomerSupplied === true ? supplied : ordered).add(sink.pelicanFaucetProductId);
    }
  }
  if (kinds.size === 0) return [...lines];
  return lines.map((line) => {
    const id = line.pelicanProductId;
    if (line.productKind !== "surface" || id == null) return line;
    const kind = kinds.get(id);
    if (!kind) return line;
    const tagged: CartItem = { ...line, fixtureKind: kind };
    return supplied.has(id) && !ordered.has(id) ? asCustomerSupplied(tagged) : tagged;
  });
}

/**
 * Carries the shopper's cart choice over when the design replaces the cart's lines
 * (Add to Cart, Synchronize, or the saved-design reconcile), so rebuilding the cart
 * from the design never re-bills something the shopper marked as their own.
 */
export function carryCustomerSuppliedChoice(
  incoming: readonly CartItem[],
  existing: readonly CartItem[],
): CartItem[] {
  const choice = new Map<number, boolean>();
  for (const item of existing) {
    if (canBeCustomerSupplied(item) && item.pelicanProductId != null) choice.set(item.pelicanProductId, item.customerSupplied === true);
  }
  if (choice.size === 0) return [...incoming];
  return incoming.map((line) => {
    if (!canBeCustomerSupplied(line) || line.pelicanProductId == null) return line;
    const supplied = choice.get(line.pelicanProductId);
    return supplied == null ? line : withCustomerSupplied(line, supplied);
  });
}

/**
 * Copies the cart's choice onto the design's sink records. Returns the same array
 * when nothing changes, so it can run in an effect without looping.
 */
export function syncSinkMarksFromCart<T extends Pick<SinkFixture, "pelicanProductId" | "pelicanFaucetProductId" | "customerSupplied" | "faucetCustomerSupplied" | "faucet" | "faucetRemoved">>(
  sinks: readonly T[],
  cartItems: readonly CartItem[],
): readonly T[] {
  const choice = new Map<string, boolean>();
  for (const item of cartItems) {
    if (!canBeCustomerSupplied(item) || item.pelicanProductId == null) continue;
    choice.set(`${item.fixtureKind}:${item.pelicanProductId}`, item.customerSupplied === true);
  }
  if (choice.size === 0) return sinks;
  let changed = false;
  const next = sinks.map((sink) => {
    let out = sink;
    const basin = sink.pelicanProductId != null ? choice.get(`sink:${sink.pelicanProductId}`) : undefined;
    if (basin != null && (sink.customerSupplied === true) !== basin) {
      out = { ...out, customerSupplied: basin ? true : undefined };
    }
    const faucet = sink.pelicanFaucetProductId != null && sink.faucet !== false && !sink.faucetRemoved
      ? choice.get(`faucet:${sink.pelicanFaucetProductId}`)
      : undefined;
    if (faucet != null && (sink.faucetCustomerSupplied === true) !== faucet) {
      out = { ...out, faucetCustomerSupplied: faucet ? true : undefined };
    }
    if (out !== sink) changed = true;
    return out;
  });
  return changed ? next : sinks;
}
