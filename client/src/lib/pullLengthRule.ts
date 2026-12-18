// Cabinet pull length must fit the cabinet it lands on.
//
// Tom (Old Guys Cabinetry) asked for one place to tune this. Edit the table below.
// Callers only ask `pullPlacementForCabinet` / `pullOfferDecision`. They do
// not repeat the brackets.
//
// How the numbers were chosen (common cabinet-hardware practice):
//   A pull's overall length should be about one third of the door or drawer
//   it sits on, and it should leave about 2 inches of front on each end.
//   The allowed maximum for a width is 40% of that width, rounded up to the
//   next 1/8 inch, and never more than width − 4 inches. Every inch from 12
//   through 42 has its own row so a single width can be changed without
//   touching the others.
//
// A width under 12 inches uses the 12-inch maximum. A width over 42 inches
// uses the 42-inch maximum. A width between two rows uses the narrower row,
// so a 16.5-inch box cannot take a longer pull than a 16-inch box.
//
// Bridge cabinets are the short wide uppers over a fridge, range, or microwave.
// Any front 24 inches tall or shorter (the stock bridge heights, and other
// short uppers) is measured on its shorter side. A 15-inch bar pull is therefore
// excluded from a 42-inch-wide bridge, even though a 42-inch-wide full-height
// cabinet may still take it. A missing width is not guessed into a block.
//
// This file does not price anything, rename a SKU, or change a markup.

export const PULL_LENGTH_RULE_MIN_WIDTH_IN = 12;
export const PULL_LENGTH_RULE_MAX_WIDTH_IN = 42;

/**
 * Fronts this tall or shorter are governed by their shorter side. 24 inches is
 * the tallest stock bridge (the upper that joins 42-inch wall cabinets).
 */
export const SHORT_FRONT_MAX_HEIGHT_IN = 24;

/** Height assumed for a flagged bridge whose saved record has no height. */
export const BRIDGE_UNKNOWN_HEIGHT_IN = 24;

export type PullLengthBracket = {
  /** Cabinet width in inches. */
  widthIn: number;
  /** Longest overall pull length, in inches, allowed on that width. */
  maxPullLengthIn: number;
};

/**
 * Allowed maximum overall pull length for cabinet widths 12 through 42.
 * Change a row to retune that width. Do not derive a second table elsewhere.
 */
export const MAX_PULL_LENGTH_BY_CABINET_WIDTH_IN: readonly PullLengthBracket[] = [
  { widthIn: 12, maxPullLengthIn: 4.875 },
  { widthIn: 13, maxPullLengthIn: 5.25 },
  { widthIn: 14, maxPullLengthIn: 5.625 },
  { widthIn: 15, maxPullLengthIn: 6 },
  { widthIn: 16, maxPullLengthIn: 6.5 },
  { widthIn: 17, maxPullLengthIn: 6.875 },
  { widthIn: 18, maxPullLengthIn: 7.25 },
  { widthIn: 19, maxPullLengthIn: 7.625 },
  { widthIn: 20, maxPullLengthIn: 8 },
  { widthIn: 21, maxPullLengthIn: 8.5 },
  { widthIn: 22, maxPullLengthIn: 8.875 },
  { widthIn: 23, maxPullLengthIn: 9.25 },
  { widthIn: 24, maxPullLengthIn: 9.625 },
  { widthIn: 25, maxPullLengthIn: 10 },
  { widthIn: 26, maxPullLengthIn: 10.5 },
  { widthIn: 27, maxPullLengthIn: 10.875 },
  { widthIn: 28, maxPullLengthIn: 11.25 },
  { widthIn: 29, maxPullLengthIn: 11.625 },
  { widthIn: 30, maxPullLengthIn: 12 },
  { widthIn: 31, maxPullLengthIn: 12.5 },
  { widthIn: 32, maxPullLengthIn: 12.875 },
  { widthIn: 33, maxPullLengthIn: 13.25 },
  { widthIn: 34, maxPullLengthIn: 13.625 },
  { widthIn: 35, maxPullLengthIn: 14 },
  { widthIn: 36, maxPullLengthIn: 14.5 },
  { widthIn: 37, maxPullLengthIn: 14.875 },
  { widthIn: 38, maxPullLengthIn: 15.25 },
  { widthIn: 39, maxPullLengthIn: 15.625 },
  { widthIn: 40, maxPullLengthIn: 16 },
  { widthIn: 41, maxPullLengthIn: 16.5 },
  { widthIn: 42, maxPullLengthIn: 16.875 },
];

export type PullCabinetSizeInput = {
  uid?: string | null;
  masterCode?: string | null;
  width?: number | null;
  nominalWidth?: number | null;
  height?: number | null;
  nominalHeight?: number | null;
  overRangeMicrowaveBridge?: boolean | null;
  refrigeratorAssemblyRole?: string | null;
  turnedSideways?: boolean | null;
};

export type CabinetPullSize = {
  widthIn: number;
  heightIn: number | null;
  bridge: boolean;
  shortFront: boolean;
  /** Width, or the shorter side of a bridge / short front. 0 when the width is unknown. */
  governingSizeIn: number;
};

export type PullPlacementDecision = {
  /** False when a measured pull must not be drawn, counted, or newly chosen for this cabinet. */
  placed: boolean;
  eligible: boolean;
  pullLengthIn: number | null;
  maxPullLengthIn: number;
  governingSizeIn: number;
  bridge: boolean;
  shortFront: boolean;
  /** Short customer-facing reason. Null when the pull may be placed. */
  reason: string | null;
};

export type PullLengthConflict = {
  uid: string | null;
  masterCode: string | null;
  reason: string;
  maxPullLengthIn: number;
  governingSizeIn: number;
};

const LENGTH_LIMITED_PRODUCT_TYPES = new Set(["pull", "bar pull", "tab pull", "cup pull"]);

function positiveInches(value: number | null | undefined): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Mixed number to the nearest 1/16, for reasons such as `15-11/16`. */
export function formatPullInches(value: number): string {
  if (!Number.isFinite(value)) return "";
  const sixteenths = Math.round(value * 16);
  const whole = Math.floor(Math.abs(sixteenths) / 16);
  const remainder = Math.abs(sixteenths) % 16;
  const sign = sixteenths < 0 ? "-" : "";
  if (remainder === 0) return `${sign}${whole}`;
  const divisor = gcd(remainder, 16);
  const fraction = `${remainder / divisor}/${16 / divisor}`;
  return whole > 0 ? `${sign}${whole}-${fraction}` : `${sign}${fraction}`;
}

function parseMixedInches(token: string): number | null {
  const mixed = token.trim().match(/^(\d+)(?:-(\d+)\/(\d+))?$/);
  if (mixed) {
    const whole = Number(mixed[1]);
    if (!mixed[2]) return whole;
    const denominator = Number(mixed[3]);
    if (!denominator) return null;
    return whole + Number(mixed[2]) / denominator;
  }
  const fraction = token.trim().match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (!denominator) return null;
    return Number(fraction[1]) / denominator;
  }
  const number = Number(token);
  return Number.isFinite(number) ? number : null;
}

/**
 * Overall length in inches from a Hardware Resources configuration label.
 * Center-to-center hole spacing is not the pull length. Knobs and labels
 * with no overall length return null and are not length-limited.
 */
export function parsePullLengthIn(label: string | null | undefined): number | null {
  const text = (label ?? "").replace(/″/g, "\"").trim();
  if (!text) return null;
  const parenthetical = text.match(/\(\s*(\d+(?:-\d+\/\d+)?(?:\.\d+)?)\s*"?\s*\)\s*Overall Length/i);
  if (parenthetical) return parseMixedInches(parenthetical[1]);
  const leading = text.match(/(\d+(?:-\d+\/\d+)?(?:\.\d+)?)\s*"?\s*Overall Length/i);
  if (leading) return parseMixedInches(leading[1]);
  const millimeters = text.match(/(\d+(?:\.\d+)?)\s*mm\s*Overall Length/i);
  if (millimeters) return Number(millimeters[1]) / 25.4;
  const named = text.match(/(\d+(?:-\d+\/\d+)?(?:\.\d+)?)\s*(?:"|inch(?:es)?)\s+(?:bar\s+|cabinet\s+|tab\s+|cup\s+)?pull/i);
  if (named) return parseMixedInches(named[1]);
  return null;
}

/** Pulls, bar pulls, tab pulls, and cup pulls. Knobs and T-knobs are not. */
export function isLengthLimitedHardwareProduct(productType: string | null | undefined): boolean {
  return LENGTH_LIMITED_PRODUCT_TYPES.has((productType ?? "").trim().toLowerCase());
}

/** Fridge, range, microwave, and turned range bridges. */
export function isDesignerBridgeCabinet(cabinet: PullCabinetSizeInput): boolean {
  return cabinet.overRangeMicrowaveBridge === true
    || cabinet.refrigeratorAssemblyRole === "bridge"
    || cabinet.turnedSideways === true;
}

export function cabinetPullSize(cabinet: PullCabinetSizeInput): CabinetPullSize {
  const widthIn = positiveInches(cabinet.width) ?? positiveInches(cabinet.nominalWidth) ?? 0;
  const measuredHeight = positiveInches(cabinet.height) ?? positiveInches(cabinet.nominalHeight);
  const bridge = isDesignerBridgeCabinet(cabinet);
  const heightIn = measuredHeight ?? (bridge ? BRIDGE_UNKNOWN_HEIGHT_IN : null);
  const shortFront = heightIn != null && heightIn <= SHORT_FRONT_MAX_HEIGHT_IN;
  const governingSizeIn = widthIn <= 0
    ? 0
    : bridge || shortFront
      ? Math.min(widthIn, heightIn ?? widthIn)
      : widthIn;
  return { widthIn, heightIn, bridge, shortFront, governingSizeIn };
}

/** Maximum overall pull length for a cabinet width. Reads the table only. */
export function maxPullLengthInForCabinetWidth(widthIn: number): number {
  const first = MAX_PULL_LENGTH_BY_CABINET_WIDTH_IN[0]!;
  if (!Number.isFinite(widthIn) || widthIn <= first.widthIn) return first.maxPullLengthIn;
  let chosen = first;
  for (const row of MAX_PULL_LENGTH_BY_CABINET_WIDTH_IN) {
    if (row.widthIn <= widthIn + 1e-6) chosen = row;
    else break;
  }
  return chosen.maxPullLengthIn;
}

function tooLongReason(input: {
  pullLengthIn: number;
  maxPullLengthIn: number;
  size: CabinetPullSize;
}): string {
  const pull = formatPullInches(input.pullLengthIn);
  const max = formatPullInches(input.maxPullLengthIn);
  if (input.size.bridge) {
    return `${pull}″ pull is too long for this bridge cabinet (max ${max}″).`;
  }
  if (input.size.shortFront && input.size.heightIn != null && input.size.heightIn + 1e-6 < input.size.widthIn) {
    return `${pull}″ pull is too long for a ${formatPullInches(input.size.heightIn)}″ tall cabinet (max ${max}″).`;
  }
  return `${pull}″ pull is too long for a ${formatPullInches(input.size.widthIn)}″ cabinet (max ${max}″).`;
}

/**
 * Decide whether a measured pull may be offered and placed on one cabinet.
 * A null length (a knob, or a generic style with no catalog length) is placed;
 * there is no oversized pull to reject.
 */
export function pullPlacementForCabinet(input: {
  pullLengthIn: number | null | undefined;
  cabinet: PullCabinetSizeInput;
}): PullPlacementDecision {
  const size = cabinetPullSize(input.cabinet);
  const pullLengthIn = positiveInches(input.pullLengthIn);
  const maxPullLengthIn = size.governingSizeIn > 0
    ? maxPullLengthInForCabinetWidth(size.governingSizeIn)
    : maxPullLengthInForCabinetWidth(PULL_LENGTH_RULE_MIN_WIDTH_IN);
  const base = {
    pullLengthIn,
    maxPullLengthIn,
    governingSizeIn: size.governingSizeIn,
    bridge: size.bridge,
    shortFront: size.shortFront,
  };
  if (pullLengthIn == null || size.governingSizeIn <= 0) {
    return { ...base, placed: true, eligible: true, reason: null };
  }
  if (pullLengthIn <= maxPullLengthIn + 1 / 64) {
    return { ...base, placed: true, eligible: true, reason: null };
  }
  return {
    ...base,
    placed: false,
    eligible: false,
    reason: tooLongReason({ pullLengthIn, maxPullLengthIn, size }),
  };
}

/** The placement attempt the Designer, Auto Design, and the materials list share. */
export function attemptPlacePull(input: {
  pullLengthIn: number;
  cabinet: PullCabinetSizeInput;
}): PullPlacementDecision {
  return pullPlacementForCabinet(input);
}

export function catalogPullIsBlocked(
  pullLengthIn: number | null | undefined,
  cabinet: PullCabinetSizeInput,
): boolean {
  return !pullPlacementForCabinet({ pullLengthIn, cabinet }).placed;
}

export function pullLengthConflicts(
  cabinets: readonly PullCabinetSizeInput[],
  pullLengthIn: number | null | undefined,
): PullLengthConflict[] {
  if (positiveInches(pullLengthIn) == null) return [];
  const conflicts: PullLengthConflict[] = [];
  for (const cabinet of cabinets) {
    const decision = pullPlacementForCabinet({ pullLengthIn, cabinet });
    if (decision.placed || !decision.reason) continue;
    conflicts.push({
      uid: cabinet.uid ?? null,
      masterCode: cabinet.masterCode ?? null,
      reason: decision.reason,
      maxPullLengthIn: decision.maxPullLengthIn,
      governingSizeIn: decision.governingSizeIn,
    });
  }
  return conflicts.sort((a, b) => a.maxPullLengthIn - b.maxPullLengthIn || a.governingSizeIn - b.governingSizeIn);
}

/**
 * Picker result. Ineligible pulls are disabled, with the tightest cabinet's
 * reason. Knobs and pulls whose label has no overall length stay available.
 * An empty cabinet list does not disable anything: there is nowhere to place
 * the pull yet. Once a narrow or bridge cabinet is in the design, the pull
 * is not offered for it.
 */
export function pullOfferDecision(input: {
  productType: string | null | undefined;
  label: string | null | undefined;
  cabinets: readonly PullCabinetSizeInput[];
}): { disabled: boolean; reason: string | null } {
  if (!isLengthLimitedHardwareProduct(input.productType)) return { disabled: false, reason: null };
  const pullLengthIn = parsePullLengthIn(input.label);
  if (pullLengthIn == null) return { disabled: false, reason: null };
  const conflicts = pullLengthConflicts(input.cabinets, pullLengthIn);
  if (conflicts.length === 0) return { disabled: false, reason: null };
  return { disabled: true, reason: conflicts[0]!.reason };
}
