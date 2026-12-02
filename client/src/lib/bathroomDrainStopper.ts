/**
 * Pelican bathroom sink drain stopper add-on (Tom, Dec 2 2026).
 *
 * When a shopper puts a Pelican bathroom (vanity) faucet on a vanity sink, the
 * Designer adds Pelican's pop-up drain as its own cart line:
 *
 * - finish-matched to the chosen faucet (BN, CHR, MB, BG);
 * - on by default as soon as a bathroom faucet is on the sink;
 * - one click removes it, one click adds it back;
 * - the choice is stored on the sink (`drainStopperRemoved`), so it survives a
 *   save and a reload with the rest of the design.
 *
 * Which drain: PL-44 Overflow Pop Up Drain when the sink has an overflow,
 * PL-38 Pop Up Drain (no overflow) when it does not. The overflow fact comes
 * from the "Features" list on each sink's own Pelican specification sheet (the
 * same sheets `shared/pelicanBathroomFixtures.ts` links), captured in
 * /workspace/pelican-specs/pdf_parsed.json. Nothing is guessed from a name.
 *
 * The drain is not locked for multi-hole sinks. That rule belongs to deck plates.
 *
 * Catalog: the eight drain rows are active, in stock and catalog-visible, but
 * `showInDesigner` is false, so the Designer palette never lists them. They are
 * resolved only through `BATHROOM_DRAIN_STOPPER_SKUS` below (an exact-SKU
 * allow-list) and priced from the catalog row exactly like every other
 * selected surface. This file never computes a price or a markup.
 */
import { isPelicanVanityFaucetSku, pelicanVanitySinkProfile } from "@shared/pelicanBathroomFixtures";
import type { SinkFixture } from "./design";
import { isAutoFilledFaucet } from "./autoDesignFaucet";
import { verifiedPelicanFaucetProfileById } from "./pelicanFixtureProfiles";

export type DrainStopperModel = "PL-44" | "PL-38";
export type DrainStopperFinish = "BN" | "CHR" | "MB" | "BG";

/** Marker on the selected-surface row this add-on owns. */
export const BATHROOM_DRAIN_STOPPER_ADDON = "bath-drain-stopper" as const;

/**
 * Exact catalog SKUs (pelican_products.pelicanCode) the add-on may sell.
 * The live PL-44 rows spell "Overflow" with the U+FB02 "ﬂ" ligature, so the
 * match is done on model + finish rather than on the raw string.
 */
export const BATHROOM_DRAIN_STOPPER_SKUS: readonly string[] = [
  "PL-38 Pop Up Drain BG", "PL-38 Pop Up Drain BN", "PL-38 Pop Up Drain CHR", "PL-38 Pop Up Drain MB",
  "PL-44 Overflow Pop Up Drain BG", "PL-44 Overflow Pop Up Drain BN", "PL-44 Overflow Pop Up Drain CHR", "PL-44 Overflow Pop Up Drain MB",
];

/**
 * Vanity sink models whose Pelican spec sheet lists "Overflow Drain" (or
 * "Integral Overflow") under Features.
 */
export const VANITY_SINK_MODELS_WITH_OVERFLOW: readonly string[] = [
  // Undermount basins
  "PL-1606", "PL-1634", "PL-1637", "PL-1646", "PL-1647",
  "PL-3033", "PL-3044", "PL-3059", "PL-3064", "PL-3072", "PL-3088", "PL-3099",
  "PL-3608", "PL-3611", "PL-3639",
  // Vessels that list an overflow
  "PL-3002", "PL-3053", "PL-3082",
  // Drop-in
  "PL-3086", "PL-5053", "PL-1011",
  // Integrated cultured-marble tops
  "PL-R1917", "PL-R2519", "PL-R2522", "PL-R3119", "PL-R3122", "PL-R3722", "PL-R4322", "PL-R4922",
  "PL-O2519", "PL-O2522", "PL-O3122", "PL-O3719", "PL-O3722", "PL-O4922",
];

/**
 * Vessel models whose spec sheet Features list has no overflow, while the
 * sibling vessel sheets in the same series do list one. Treated as "no
 * overflow" and therefore sold the PL-38 drain.
 */
export const VANITY_SINK_MODELS_WITHOUT_OVERFLOW: readonly string[] = [
  "PL-3001", "PL-3014", "PL-3060", "PL-3079", "PL-3081",
];

export type SinkOverflow = "overflow" | "no-overflow" | "unknown";

/**
 * Model used when a sink's overflow is not documented (a stand-in basin, or a
 * sink with no spec-sheet record). PL-44 because 35 of the 40 documented Pelican
 * vanity sink models have an overflow. The result is always flagged so the
 * shopper and the order desk can check it.
 */
export const UNKNOWN_OVERFLOW_FALLBACK_MODEL: DrainStopperModel = "PL-44";

function sinkModelOf(code: string | null | undefined): string | null {
  const profile = pelicanVanitySinkProfile(code);
  if (profile) return profile.model;
  const match = (code ?? "").trim().toUpperCase().match(/^PL-(?:[RO]\d{4}|\d{4})/);
  return match?.[0] ?? null;
}

/** Overflow fact for a sink SKU, from its spec sheet. */
export function vanitySinkOverflow(code: string | null | undefined): SinkOverflow {
  const model = sinkModelOf(code);
  if (!model) return "unknown";
  if (VANITY_SINK_MODELS_WITH_OVERFLOW.includes(model)) return "overflow";
  if (VANITY_SINK_MODELS_WITHOUT_OVERFLOW.includes(model)) return "no-overflow";
  return "unknown";
}

export function drainStopperModelForOverflow(overflow: SinkOverflow): { model: DrainStopperModel; fallback: boolean } {
  if (overflow === "overflow") return { model: "PL-44", fallback: false };
  if (overflow === "no-overflow") return { model: "PL-38", fallback: false };
  return { model: UNKNOWN_OVERFLOW_FALLBACK_MODEL, fallback: true };
}

const FINISH_TO_CODE: Record<string, DrainStopperFinish | null> = {
  "brushed-nickel": "BN",
  chrome: "CHR",
  "matte-black": "MB",
  "brushed-gold": "BG",
  // Pelican sells no oil-rubbed-bronze pop-up drain.
  "oil-rubbed-bronze": null,
};

type FaucetFinishName = NonNullable<SinkFixture["faucetFinish"]>;

const SUFFIX_TO_FINISH: Record<string, FaucetFinishName> = {
  BN: "brushed-nickel",
  CHR: "chrome",
  MB: "matte-black",
  BG: "brushed-gold",
  ORB: "oil-rubbed-bronze",
};

type DrainSink = Pick<SinkFixture,
  | "faucet" | "pelicanCode" | "bathroomVanitySink" | "pelicanFaucetProductId" | "pelicanFaucetProductName"
  | "pelicanFaucetProfileId" | "faucetFinish" | "faucetAutoFilled" | "defaultFaucet" | "drainStopperRemoved"
>;

function faucetCodeFromName(name: string | null | undefined): string | null {
  const match = (name ?? "").trim().toUpperCase().match(/^(PL-\d{4})\s+(BN|CHR|MB|BG|ORB)\b/);
  return match ? `${match[1]} ${match[2]}` : null;
}

/** The chosen faucet's finish: stored on the sink, else from its profile id, else its SKU suffix. */
export function sinkFaucetFinish(sink: DrainSink): FaucetFinishName | null {
  if (sink.faucetFinish) return sink.faucetFinish;
  const profile = verifiedPelicanFaucetProfileById(sink.pelicanFaucetProfileId);
  if (profile?.finish) return profile.finish;
  const code = faucetCodeFromName(sink.pelicanFaucetProductName);
  return code ? SUFFIX_TO_FINISH[code.split(" ")[1]!] ?? null : null;
}

export function drainFinishForFaucetFinish(finish: string | null | undefined): DrainStopperFinish | null {
  if (!finish) return null;
  return FINISH_TO_CODE[finish] ?? null;
}

/** True when the sink carries a bathroom vanity faucet the shopper chose (so it is billed). */
export function sinkHasChosenBathroomFaucet(sink: DrainSink): boolean {
  if (!sink.faucet || sink.pelicanFaucetProductId == null || isAutoFilledFaucet(sink as SinkFixture)) return false;
  const onVanity = sink.bathroomVanitySink === true || pelicanVanitySinkProfile(sink.pelicanCode) != null;
  if (!onVanity) return false;
  // A kitchen faucet never goes on a vanity (issue 291); it never gets a vanity drain either.
  const byProfile = /^pelican-pl-\d+-(?:cascade-)?vanity-/i.test(sink.pelicanFaucetProfileId ?? "");
  const byCode = isPelicanVanityFaucetSku(faucetCodeFromName(sink.pelicanFaucetProductName));
  return byProfile || byCode;
}

export type DrainStopperStatus =
  /** Drain is on and has a catalog row; it bills. */
  | "on"
  /** Shopper removed it with one click. */
  | "removed"
  /** Faucet finish has no Pelican drain (for example oil-rubbed bronze). */
  | "no-finish-match"
  /** Not a vanity sink with a chosen bathroom faucet. */
  | "not-eligible";

export type DrainStopperPick = {
  status: DrainStopperStatus;
  model: DrainStopperModel | null;
  finish: DrainStopperFinish | null;
  overflow: SinkOverflow;
  /** True when overflow was not documented and the fallback model was used. */
  overflowFallback: boolean;
  faucetFinish: FaucetFinishName | null;
};

/** What drain this sink should carry, from the sink alone (no catalog needed). */
export function drainStopperForSink(sink: DrainSink): DrainStopperPick {
  const overflow = vanitySinkOverflow(sink.pelicanCode);
  const { model, fallback } = drainStopperModelForOverflow(overflow);
  const faucetFinish = sinkFaucetFinish(sink);
  const base = { overflow, overflowFallback: fallback, faucetFinish };
  if (!sinkHasChosenBathroomFaucet(sink)) return { ...base, status: "not-eligible", model: null, finish: null };
  const finish = drainFinishForFaucetFinish(faucetFinish);
  if (!finish) return { ...base, status: "no-finish-match", model, finish: null };
  if (sink.drainStopperRemoved === true) return { ...base, status: "removed", model, finish };
  return { ...base, status: "on", model, finish };
}

/** Model + finish of a catalog row on the allow-list, or null for any other row. */
export function drainStopperRowIdentity(row: { pelicanCode?: string | null; name?: string | null } | null | undefined): { model: DrainStopperModel; finish: DrainStopperFinish } | null {
  const code = (row?.pelicanCode ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!BATHROOM_DRAIN_STOPPER_SKUS.some((sku) => sku.toUpperCase() === code.toUpperCase())) return null;
  const match = code.toUpperCase().match(/^(PL-38|PL-44)\b.*\s(BG|BN|CHR|MB)$/);
  return match ? { model: match[1] as DrainStopperModel, finish: match[2] as DrainStopperFinish } : null;
}

export function isBathroomDrainStopperRow(row: { pelicanCode?: string | null } | null | undefined): boolean {
  return drainStopperRowIdentity(row) != null;
}

/** The exact catalog row for a pick, or null when the catalog has none. */
export function drainStopperCatalogRow<T extends { pelicanCode?: string | null }>(
  pick: Pick<DrainStopperPick, "model" | "finish">,
  rows: readonly T[],
): T | null {
  if (!pick.model || !pick.finish) return null;
  return rows.find((row) => {
    const identity = drainStopperRowIdentity(row);
    return identity?.model === pick.model && identity.finish === pick.finish;
  }) ?? null;
}

/**
 * Cart quantity per drain row: one per sink whose drain is on and resolves to
 * that row's model + finish. Every drain row already in the selection starts at
 * zero, so a removed drain, a removed faucet, or a deleted vanity never bills.
 */
export function drainStopperQuantities(
  selected: readonly { id: number; pelicanCode?: string | null }[],
  sinks: readonly DrainSink[],
): Map<number, number> {
  const quantities = new Map<number, number>();
  const wanted = new Map<string, number>();
  for (const sink of sinks) {
    const pick = drainStopperForSink(sink);
    if (pick.status !== "on") continue;
    const key = `${pick.model} ${pick.finish}`;
    wanted.set(key, (wanted.get(key) ?? 0) + 1);
  }
  for (const row of selected) {
    const identity = drainStopperRowIdentity(row);
    if (!identity || quantities.has(row.id)) continue;
    quantities.set(row.id, wanted.get(`${identity.model} ${identity.finish}`) ?? 0);
  }
  return quantities;
}

type SurfaceRow = { id: number; pelicanCode?: string | null };

/**
 * Bring the design's selected surfaces in line with its sinks: add the catalog
 * row of every drain that is on, and drop drain rows no sink wants. Returns the
 * same array when nothing changes so a React state update is skipped.
 *
 * `catalogRows` must be the loaded allow-listed catalog rows. When the catalog
 * read has not loaded, call nothing: existing rows are kept and the quantity
 * map still decides what bills.
 */
export function reconcileDrainStopperSurfaces<T extends SurfaceRow>(
  selected: readonly T[],
  sinks: readonly DrainSink[],
  catalogRows: readonly T[],
): T[] {
  const desired: T[] = [];
  for (const sink of sinks) {
    const pick = drainStopperForSink(sink);
    if (pick.status !== "on") continue;
    const row = drainStopperCatalogRow(pick, catalogRows);
    if (row && !desired.some((existing) => existing.id === row.id)) desired.push(row);
  }
  const desiredIds = new Set(desired.map((row) => row.id));
  const kept = selected.filter((row) => !isBathroomDrainStopperRow(row) || desiredIds.has(row.id));
  const keptIds = new Set(kept.map((row) => row.id));
  const added = desired.filter((row) => !keptIds.has(row.id));
  if (added.length === 0 && kept.length === selected.length) return selected as T[];
  return [...kept, ...added];
}

/** Short, plain-language note for the sink panel; null when nothing needs saying. */
export function drainStopperNote(pick: DrainStopperPick): string | null {
  if (pick.status === "no-finish-match") {
    return pick.faucetFinish === "oil-rubbed-bronze"
      ? "Pelican sells no oil-rubbed bronze pop-up drain, so none is added."
      : "No Pelican pop-up drain matches this faucet's finish, so none is added.";
  }
  if (pick.status === "not-eligible") return null;
  if (pick.overflowFallback) {
    return "This sink's spec sheet does not say whether it has an overflow, so the overflow drain (PL-44) is used. Check the sink before ordering.";
  }
  return null;
}
