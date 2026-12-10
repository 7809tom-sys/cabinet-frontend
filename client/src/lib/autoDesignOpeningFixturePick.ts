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
 * A sink or faucet picked in the Auto-Design dialog before Build is only saved
 * (Tom, Dec 9 2026): nothing is placed on the plan, and the build applies it
 * through the same opening pick, so the post-build questions are skipped.
 */
export function withPreBuildSink(pick: OpeningFixturePick | null | undefined, sinkId: number): OpeningFixturePick {
  return { sinkId, faucetId: pick?.faucetId ?? null };
}

export function withPreBuildFaucet(pick: OpeningFixturePick | null | undefined, faucetId: number): OpeningFixturePick {
  return { sinkId: pick?.sinkId ?? null, faucetId };
}

/** The sink named in the Auto-Design dialog: the saved pick first, else the last sink placed. */
export function savedSinkLabel<T extends { id: number; name: string }>(
  products: readonly T[],
  pick: OpeningFixturePick | null | undefined,
  fallback: string | null,
): string | null {
  return productFromOpeningPick(products, pick?.sinkId)?.name ?? fallback;
}
