import type { PricingTier } from "@shared/pricingTier";

/**
 * Price Shop display and cart mapping.
 *
 * The shopper picked one door style. A missing layout cabinet may come back as
 * a same-style substitute. This module never chooses a substitute and never
 * presents another door style as a match: the row keeps the layout code, and
 * a substitute stays labeled "Suggested alternative" on screen and in the cart.
 *
 * Fields and `priceShop.cartForStyle` are optional until that backend ships.
 * Missing fields keep today's "Unavailable" price, and a missing query is a
 * message instead of a broken page.
 */

export const SUGGESTED_ALTERNATIVE_LABEL = "Suggested alternative";

const ALTERNATIVE_LABEL_PATTERN = /suggested alternative/i;

export type PriceShopMoneyField = "unitPrice" | "lineTotal";
export type PriceShopMoneyFormat = "locale" | "fixed";
export type PriceShopLayoutKey = "19L" | "10x10";

export type PriceShopCartLine = {
  masterCode: string;
  name: string;
  styleId: number;
  distributorId: number | null;
  unitPrice: number;
  qty: number;
  catalogImageUrl: string | null;
  category: string | null;
  isAlternative: boolean;
};

export type PriceShopCartKitchen = {
  styleId: number;
  styleLabel: string | null;
  hasAlternative: boolean;
  completeness: number;
  totalPrice: string | null;
  missingLabels: string[];
  lines: PriceShopCartLine[];
};

export type PriceShopCartAddInput = {
  masterCode: string;
  name: string;
  styleId: number;
  styleLabel: string;
  distributorId: number | null;
  tier: PricingTier;
  unitPrice: number;
  qty: number;
  priceLocked: true;
  catalogImageUrl: string | null;
  category: string | null;
};

export class PriceShopCartUnavailableError extends Error {
  constructor() {
    super(
      "Adding a whole kitchen is not available yet. You can still compare prices on this page.",
    );
    this.name = "PriceShopCartUnavailableError";
  }
}

export function styleOffersAlternative(style: object | null | undefined): boolean {
  if (!style || !("hasAlternative" in style)) return false;
  return (style as { hasAlternative?: unknown }).hasAlternative === true;
}

export function lineIsAlternative(line: object | null | undefined): boolean {
  if (!line) return false;
  if ("isAlternative" in line && (line as { isAlternative?: unknown }).isAlternative === true) return true;
  const name = "name" in line ? (line as { name?: unknown }).name : undefined;
  return typeof name === "string" && ALTERNATIVE_LABEL_PATTERN.test(name);
}

/** Layout rows with no price stay "Unavailable". A priced substitute shows its price. */
export function lineShowsPrice(line: object, field: PriceShopMoneyField): boolean {
  const row = line as { available?: unknown; unitPrice?: unknown; lineTotal?: unknown };
  if (row.available === false) return false;
  const value = row[field];
  if (value == null || value === "") return false;
  return Number.isFinite(Number(value));
}

export function lineIsDimmed(line: object): boolean {
  return (line as { available?: unknown }).available === false;
}

export function lineMoneyLabel(
  line: object,
  field: PriceShopMoneyField,
  format: PriceShopMoneyFormat,
): string {
  if (!lineShowsPrice(line, field)) return "Unavailable";
  const amount = Number((line as Record<string, unknown>)[field]);
  if (format === "fixed") return `$${amount.toFixed(2)}`;
  return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}

/**
 * The substitute explanation, already labeled. The layout label stays on the
 * row; this text is additional and never replaces the door style.
 */
export function alternativeDetail(line: object | null | undefined): string | null {
  if (!line || !lineIsAlternative(line)) return null;
  const row = line as { alternativeReason?: unknown; alternativeMasterCode?: unknown };
  if (typeof row.alternativeReason === "string" && row.alternativeReason.trim()) {
    const reason = row.alternativeReason.trim();
    return ALTERNATIVE_LABEL_PATTERN.test(reason) ? reason : `${SUGGESTED_ALTERNATIVE_LABEL}: ${reason}`;
  }
  if (typeof row.alternativeMasterCode === "string" && row.alternativeMasterCode.trim()) {
    return `${SUGGESTED_ALTERNATIVE_LABEL}: ${row.alternativeMasterCode.trim()}`;
  }
  return null;
}

export function labeledCartName(name: string, isAlternative: boolean): string {
  const trimmed = name.trim();
  if (!isAlternative) return trimmed;
  if (ALTERNATIVE_LABEL_PATTERN.test(trimmed)) return trimmed;
  return trimmed ? `${trimmed} — ${SUGGESTED_ALTERNATIVE_LABEL}` : SUGGESTED_ALTERNATIVE_LABEL;
}

export function missingKitchenNotice(labels: readonly string[]): string {
  const list = labels.map((label) => label.trim()).filter(Boolean);
  if (list.length === 0) return "";
  return `Not included: ${list.join(", ")}. These cabinets are not in this door style, so they will not be added.`;
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function readCartLine(raw: unknown, requestedStyleId: number): PriceShopCartLine | "other-style" | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const lineStyleId = finiteNumber(row.styleId);
  if (lineStyleId != null && lineStyleId !== requestedStyleId) return "other-style";
  const masterCode = typeof row.masterCode === "string" ? row.masterCode.trim() : "";
  const name = typeof row.name === "string" ? row.name.trim() : "";
  const unitPrice = finiteNumber(row.unitPrice);
  const qty = finiteNumber(row.qty);
  if (!masterCode || !name || unitPrice == null || qty == null || qty <= 0) return null;
  const namedAlternative = ALTERNATIVE_LABEL_PATTERN.test(name);
  return {
    masterCode,
    name,
    styleId: requestedStyleId,
    distributorId: finiteNumber(row.distributorId),
    unitPrice,
    qty,
    catalogImageUrl: typeof row.catalogImageUrl === "string" && row.catalogImageUrl.trim() ? row.catalogImageUrl : null,
    category: typeof row.category === "string" && row.category.trim() ? row.category : null,
    isAlternative: row.isAlternative === true || namedAlternative,
  };
}

/** Accepts the new cart payload and ignores a shape this page cannot add. */
export function readPriceShopCart(data: unknown, requestedStyleId: number): PriceShopCartKitchen | null {
  if (!data || typeof data !== "object" || !Number.isInteger(requestedStyleId) || requestedStyleId <= 0) return null;
  const row = data as Record<string, unknown>;
  if (!Array.isArray(row.lines)) return null;
  const lines: PriceShopCartLine[] = [];
  let rejectedOtherStyle = false;
  for (const raw of row.lines) {
    const line = readCartLine(raw, requestedStyleId);
    if (line === "other-style") {
      rejectedOtherStyle = true;
      continue;
    }
    if (line) lines.push(line);
  }
  const missingLabels = Array.isArray(row.missingLabels)
    ? row.missingLabels.filter((label): label is string => typeof label === "string" && label.trim().length > 0)
    : [];
  if (rejectedOtherStyle) missingLabels.push("A cabinet from another door style");
  const payloadStyleId = finiteNumber(row.styleId);
  if (payloadStyleId != null && payloadStyleId !== requestedStyleId) return null;
  return {
    styleId: requestedStyleId,
    styleLabel: typeof row.styleLabel === "string" && row.styleLabel.trim() ? row.styleLabel.trim() : null,
    hasAlternative: row.hasAlternative === true || lines.some((line) => line.isAlternative),
    completeness: typeof row.completeness === "number" && Number.isFinite(row.completeness) ? row.completeness : 0,
    totalPrice: typeof row.totalPrice === "string" ? row.totalPrice : null,
    missingLabels,
    lines,
  };
}

export function cartItemsForKitchen(
  kitchen: PriceShopCartKitchen,
  tier: PricingTier,
  fallbackStyleLabel: string,
): PriceShopCartAddInput[] {
  const styleLabel = kitchen.styleLabel?.trim() || fallbackStyleLabel.trim();
  return kitchen.lines.map((line) => ({
    masterCode: line.masterCode,
    name: labeledCartName(line.name, line.isAlternative),
    styleId: kitchen.styleId,
    styleLabel,
    distributorId: line.distributorId,
    tier,
    unitPrice: line.unitPrice,
    qty: line.qty,
    priceLocked: true,
    catalogImageUrl: line.catalogImageUrl,
    category: line.category,
  }));
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  return "";
}

function errorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const data = (error as { data?: { code?: unknown } }).data;
  if (typeof data?.code === "string") return data.code;
  const shape = (error as { shape?: { data?: { code?: unknown } } }).shape;
  if (typeof shape?.data?.code === "string") return shape.data.code;
  return null;
}

/** True when this frontend is running against a backend that has no cart query yet. */
export function isPriceShopCartUnavailable(error: unknown): boolean {
  if (error instanceof PriceShopCartUnavailableError) return true;
  const code = errorCode(error);
  const message = errorText(error);
  if (code === "NOT_FOUND" && /procedure|cartForStyle/i.test(message)) return true;
  if (/no procedure found/i.test(message)) return true;
  if (/cartForStyle/i.test(message) && /not found|not implemented|does not exist/i.test(message)) return true;
  return false;
}

export function priceShopCartErrorMessage(error: unknown): string {
  if (isPriceShopCartUnavailable(error)) return new PriceShopCartUnavailableError().message;
  return "This kitchen could not be added. Please try again.";
}

type CartQuery = (input: { layout: PriceShopLayoutKey; styleId: number }) => Promise<unknown>;

function isCallableRecord(value: unknown): value is object {
  // tRPC's utils proxy is a function, so typeof is "function", not "object".
  return (typeof value === "function" || typeof value === "object") && value !== null;
}

export function priceShopCartFetcher(utils: object): CartQuery | null {
  // Property access, not `in`: the tRPC utils object is a proxy whose target
  // does not own these keys, so `in` would hide a query that does exist.
  const priceShop = (utils as { priceShop?: unknown }).priceShop;
  if (!isCallableRecord(priceShop)) return null;
  const procedure = (priceShop as { cartForStyle?: unknown }).cartForStyle;
  if (!isCallableRecord(procedure)) return null;
  const fetchCart = (procedure as { fetch?: unknown }).fetch;
  if (typeof fetchCart !== "function") return null;
  return (input) => (fetchCart as CartQuery).call(procedure, input);
}

export async function loadPriceShopCart(
  utils: unknown,
  input: { layout: PriceShopLayoutKey; styleId: number },
): Promise<PriceShopCartKitchen> {
  if (!isCallableRecord(utils)) throw new PriceShopCartUnavailableError();
  const fetchCart = priceShopCartFetcher(utils);
  if (!fetchCart) throw new PriceShopCartUnavailableError();
  let data: unknown;
  try {
    data = await fetchCart(input);
  } catch (error) {
    if (isPriceShopCartUnavailable(error)) throw new PriceShopCartUnavailableError();
    throw error;
  }
  const kitchen = readPriceShopCart(data, input.styleId);
  if (!kitchen) throw new Error("Price Shop did not return a kitchen for this door style.");
  return kitchen;
}
