/**
 * Parse the amount an affiliate or admin typed for a payment link.
 *
 * The field starts at the full amount due and may be lowered for a partial
 * payment. The server enforces the same 1 cent..amount-due range; this only
 * gives an immediate, readable message.
 */
export type ParsedPaymentLinkAmount =
  | { ok: true; cents: number }
  | { ok: false; message: string };

export function parsePaymentLinkAmount(raw: string, amountDue: number): ParsedPaymentLinkAmount {
  const cleaned = raw.trim().replace(/[$,\s]/g, "");
  if (!cleaned) return { ok: false, message: "Enter an amount." };
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return { ok: false, message: "Enter dollars and cents, like 500.00." };
  }
  const cents = Math.round(Number(cleaned) * 100);
  if (!Number.isFinite(cents) || cents <= 0) {
    return { ok: false, message: "Enter an amount greater than $0.00." };
  }
  const dueCents = Math.round(amountDue * 100);
  if (!Number.isFinite(dueCents) || dueCents <= 0) {
    return { ok: false, message: "This order has no payable total." };
  }
  if (cents > dueCents) {
    return { ok: false, message: "The amount cannot be more than the amount due." };
  }
  return { ok: true, cents };
}
