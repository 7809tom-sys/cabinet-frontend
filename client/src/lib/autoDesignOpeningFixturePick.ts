/**
 * Rule 1: the designer-open pop-up is the one chance to pick a sink and faucet.
 * If the shopper already chose one (or both) there, Auto Design must apply that
 * choice after the layout is built and must not ask again at the end.
 */

export type OpeningFixturePick = { sinkId: number | null; faucetId: number | null };

export type PostBuildFixturePrompts = {
  /** True when no sink was chosen at open, so the post-build sink question is still needed. */
  askSink: boolean;
  /** True when no faucet was chosen at open, so the post-build faucet question is still needed. */
  askFaucet: boolean;
};

export function postBuildFixturePrompts(pick: OpeningFixturePick | null | undefined): PostBuildFixturePrompts {
  return {
    askSink: pick?.sinkId == null,
    askFaucet: pick?.faucetId == null,
  };
}

export function productFromOpeningPick<T extends { id: number }>(
  products: readonly T[],
  productId: number | null | undefined,
): T | null {
  if (productId == null) return null;
  return products.find((product) => product.id === productId) ?? null;
}

/**
 * "I'm buying my own" travels with the pick (Tom, Dec 10 2026). When the build or a pop-up
 * places the sink or faucet, these set the marks on the new sink record. The default (no
 * mark on the pick) is "Add to my order", so the mark is cleared, never left stale.
 */
export type CustomerSuppliedPick = OpeningFixturePick & { sinkCustomerSupplied?: boolean; faucetCustomerSupplied?: boolean };

export function sinkWithPickBasinMark<T extends { customerSupplied?: boolean }>(sink: T, pick: CustomerSuppliedPick | null | undefined): T {
  return { ...sink, customerSupplied: pick?.sinkCustomerSupplied === true ? true : undefined };
}

export function sinkWithPickFaucetMark<T extends { faucetCustomerSupplied?: boolean }>(sink: T, pick: CustomerSuppliedPick | null | undefined): T {
  return { ...sink, faucetCustomerSupplied: pick?.faucetCustomerSupplied === true ? true : undefined };
}
