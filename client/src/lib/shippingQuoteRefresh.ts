/**
 * Checkout sends two signed shipping quotes on Submit: the cabinet freight
 * quote (freight.estimate) and the hardware quote (hardware.quote). When the
 * server says a quote no longer matches the order or has expired, BOTH must be
 * fetched again before the customer submits again. Refreshing only the cabinet
 * quote left a stale hardware token in place, and Submit looped.
 */

export const SHIPPING_QUOTE_REFRESHING_TITLE = "Refreshing your verified shipping quote";
export const SHIPPING_QUOTE_REFRESHING_DESCRIPTION =
  "Shipping or pricing details changed. Submit again when the refreshed quote appears.";
export const SHIPPING_QUOTE_REFRESHED_TITLE = "Your verified shipping quote is up to date";
export const SHIPPING_QUOTE_REFRESHED_DESCRIPTION = "Press Submit again to continue to secure checkout.";
export const SHIPPING_QUOTE_REFRESH_FAILED =
  "We could not refresh your verified shipping quote. Check the delivery address, then try again.";

/**
 * Server texts (cabinet-backend orders.createRequest / freightQuoteToken):
 * - "The shipping quote no longer matches this order. Request a new quote."
 * - "The Hardware Resources shipping quote no longer matches this order. Request a new quote."
 * - "Freight quote has expired. Request a new live shipping quote." (either quote)
 * - "Request the current consolidated Hardware Resources shipping quote before
 *   submitting this order." (no hardware token was sent; fetching it again is
 *   the fix, and if it still has none the customer sees the retry message)
 */
export function isStaleShippingQuoteError(message: string | null | undefined): boolean {
  return /shipping quote no longer matches|freight quote has expired|request the current consolidated hardware resources shipping quote/i
    .test(message ?? "");
}

type RefetchResult = {
  data?: { quoteToken?: string | null } | null;
  isError?: boolean;
};

export type RefreshableQuote = {
  /** False when this order does not send that quote (pickup, no hardware lines, …). */
  needed: boolean;
  refetch: () => Promise<RefetchResult> | RefetchResult | void;
};

/**
 * Fetch every quote this order sends, together. Succeeds only when each one
 * came back without an error and with a fresh signed token.
 */
export async function refreshShippingQuotes(quotes: readonly RefreshableQuote[]): Promise<{ ok: boolean }> {
  const needed = quotes.filter((quote) => quote.needed);
  const results = await Promise.allSettled(needed.map(async (quote) => quote.refetch()));
  const ok = results.every((result) => (
    result.status === "fulfilled"
    && result.value != null
    && !result.value.isError
    && Boolean(result.value.data?.quoteToken)
  ));
  return { ok };
}
