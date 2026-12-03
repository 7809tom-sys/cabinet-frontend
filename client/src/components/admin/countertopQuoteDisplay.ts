import { COUNTERTOP_MATERIALS, EDGE_PROFILES } from "@/lib/design";
import { quoteFabricationInput, quoteFabricationSheet, lineArtText, type CountertopQuoteSnapshot } from "@/lib/countertopLineArt";
import { countertopSlabLayout, countertopSlabPlan, slabFitNote, withSlabSinkZones, type CountertopSeamMode } from "@/lib/countertopSlabPieces";
import type { CountertopSlabLayout } from "@shared/countertopSlabBilling";

/**
 * Display helpers for the admin Countertop Quotes cards (Tom, Nov 25 2026):
 * each card shows when the request came in (Central time) and the countertop
 * style that was asked for. Only real data is shown; nothing is guessed.
 */

const CT_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** "Nov 25, 2026, 11:47 AM CT", or null when the value isn't a real date. */
export function formatQuoteDateCT(value: unknown): string | null {
  if (value == null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value as string | number);
  if (Number.isNaN(d.getTime())) return null;
  return `${CT_FORMAT.format(d)} CT`;
}

function text(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function asRecord(v: unknown): Record<string, unknown> | null {
  if (typeof v === "string") {
    try {
      return asRecord(JSON.parse(v));
    } catch {
      return null;
    }
  }
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function materialName(id: unknown): string | null {
  const key = text(id);
  if (!key) return null;
  // Exact match only: an unknown id must not fall back to a default material.
  return COUNTERTOP_MATERIALS.find((m) => m.id === key)?.name ?? null;
}

function edgeName(id: unknown): string | null {
  const key = text(id);
  if (!key) return null;
  return EDGE_PROFILES.find((p) => p.id === key)?.name ?? key;
}

export interface QuoteStyleDetail {
  label: string;
  value: string;
}

/**
 * Countertop style lines for one quote: the `material` column first, then any
 * more specific style / color / edge that the saved roomData snapshot really
 * holds. Returns an empty list when nothing was recorded.
 */
export function countertopQuoteStyleDetails(quote: {
  material?: string | null;
  roomData?: unknown;
}): QuoteStyleDetail[] {
  const out: QuoteStyleDetail[] = [];
  const seen = new Set<string>();
  const push = (label: string, value: string | null) => {
    if (!value) return;
    const key = `${label}|${value.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ label, value });
  };

  push("Material", text(quote.material));

  const room = asRecord(quote.roomData);
  if (room) {
    push("Style", text(room.countertopStyle) ?? text(room.countertopName) ?? materialName(room.countertopMaterialId));
    push("Color", text(room.countertopColor));
    push("Edge", edgeName(room.countertopEdge ?? room.edgeProfileId ?? room.edgeProfile));
    const entities = asRecord(room.persistedEntities);
    const island = asRecord(entities?.island);
    push("Island top", materialName(island?.countertopMaterialId));
  }
  return out;
}

/**
 * Corian® Solid Surface standard sheet, in inches: 30" wide x 144" long
 * (12 mm / 1/2" sheet; 19 mm / 3/4" sheets share the same size), which is
 * 30 sq ft per sheet. Corian is sold by the full sheet only, so the slab count
 * always rounds up. Change these two numbers if the supplier's sheet changes.
 * Source: Corian Solid Surface Sheet Products (K-24016-NA) and Product
 * Overview (K-27478-NA), corian.com:
 * https://www.corian.com/bin/corianweb/pdf-inline?path=%2Fcontent%2Fdam%2Fcorian%2Fassets%2Fpdf%2Fdocuments%2Fen-us%2Fk-24016_corian_solid_surface_sheet_products.pdf
 * No waste factor is applied: the repo's countertop slab math
 * (lib/surfaceCartLines.ts) uses none, only full-slab rounding.
 */
export const CORIAN_SHEET_WIDTH_IN = 30;
export const CORIAN_SHEET_LENGTH_IN = 144;
export const CORIAN_SHEET_SQ_FT = (CORIAN_SHEET_WIDTH_IN * CORIAN_SHEET_LENGTH_IN) / 144;

/**
 * Whole Corian slabs needed for a quote: ceil(squareFeet / sheet sq ft).
 * Returns null when the area is missing, zero or not a number, so the card
 * shows a dash instead of a made-up count.
 */
export function countertopQuoteSlabsNeeded(
  squareFeet: unknown,
  sheetSqFt: number = CORIAN_SHEET_SQ_FT,
): number | null {
  const area = typeof squareFeet === "number" ? squareFeet : Number(squareFeet);
  if (squareFeet == null || squareFeet === "" || !Number.isFinite(area) || area <= 0) return null;
  if (!Number.isFinite(sheetSqFt) || sheetSqFt <= 0) return null;
  // Tiny tolerance so float noise (e.g. 2.0000000000000004) never adds a slab.
  return Math.ceil(area / sheetSqFt - 1e-9);
}

export type QuotePieceSlabs = {
  slabs: number;
  /** The customer's choice; null when the quote was saved before the seam step existed. */
  seamMode: CountertopSeamMode | null;
  note: string;
};

/**
 * Slabs for a quote counted the way the cart counts them (Tom, Nov 30 2026):
 * the quote's saved design is cut into break-to-break pieces and fitted onto
 * the chosen countertop product's own slab size, with the customer's seam
 * choice. Null when the quote has no saved design or the product has no slab
 * size, so the card keeps the square-foot fallback instead of a guess.
 */
export function countertopQuotePieceSlabs(quote: CountertopQuoteSnapshot): QuotePieceSlabs | null {
  const input = quoteFabricationInput(quote);
  if (!input) return null;
  const pick = (input.selectedSurfaces ?? []).find((surface) => {
    const category = String(surface.category ?? "").toLowerCase();
    return (category.includes("countertop") || category.includes("quartz slab")) && surface.size;
  });
  if (!pick) return null;
  const plan = countertopSlabPlan(withSlabSinkZones(quoteFabricationSheet(quote), input.placed), pick.size, "all");
  if (!plan) return null;
  const seamMode = input.countertopSeamMode ?? null;
  const fit = seamMode === "seams" ? plan.seams : plan.noSeams;
  if (fit.slabCount <= 0) return null;
  return { slabs: fit.slabCount, seamMode, note: slabFitNote(fit, plan.slab) };
}

/**
 * The slab layout (pieces, slab size, seam choice) for a quote, computed from
 * its saved design, so the admin card's invoice line counts slabs per piece.
 * Null when the quote has no design or the product no slab size.
 */
export function countertopQuoteSlabLayout(quote: CountertopQuoteSnapshot): CountertopSlabLayout | null {
  const input = quoteFabricationInput(quote);
  if (!input) return null;
  const pick = (input.selectedSurfaces ?? []).find((surface) => {
    const category = String(surface.category ?? "").toLowerCase();
    return (category.includes("countertop") || category.includes("quartz slab")) && surface.size;
  });
  if (!pick) return null;
  return countertopSlabLayout(withSlabSinkZones(quoteFabricationSheet(quote), input.placed), pick.size, input.countertopSeamMode ?? null);
}

export type QuoteCountertopCard = {
  id: string;
  /** Perimeter or Island — the top this slab belongs to. */
  countertopName: string;
  /** Product name, with supplier words removed. */
  slabName: string;
  /** Catalog slab size, e.g. 126" x 63". */
  slabSize: string;
  /** Slabs of that size for this top. Null when the product has no size. */
  slabCount: number | null;
};

const PERIMETER_KINDS = new Set(["wall", "measured-wall", "peninsula", "corner-piece", "freestanding"]);
const ISLAND_KINDS = new Set(["island", "raised-bar"]);

/**
 * One row per countertop on the quote: name, slab name, slab size, slab count.
 * Empty when the quote has no saved design. A missing product field stays blank
 * rather than being filled with a default stone.
 */
export function quoteCountertopCards(quote: CountertopQuoteSnapshot): QuoteCountertopCard[] {
  const input = quoteFabricationInput(quote);
  const sheet = quoteFabricationSheet(quote);
  if (!input || !sheet || sheet.empty) return [];
  const seam = input.countertopSeamMode === "seams" ? "seams" : "no-seams";
  const groups = [
    { id: "perimeter", name: "Perimeter", kinds: PERIMETER_KINDS, scope: "perimeter" as const },
    { id: "island", name: "Island", kinds: ISLAND_KINDS, scope: "island" as const },
  ];
  const cards: QuoteCountertopCard[] = [];
  for (const group of groups) {
    if (!sheet.runs.some((run) => group.kinds.has(run.kind))) continue;
    const material = sheet.materials.find((item) => item.scope === group.scope);
    const slabSize = material?.size?.trim() ?? "";
    const slabName = material?.name ? lineArtText(material.name) : "";
    let slabCount: number | null = null;
    if (slabSize) {
      const plan = countertopSlabPlan(withSlabSinkZones(sheet, input.placed), slabSize, group.scope);
      const fit = plan ? (seam === "seams" ? plan.seams : plan.noSeams) : null;
      slabCount = fit && fit.slabCount > 0 ? fit.slabCount : null;
    }
    cards.push({ id: group.id, countertopName: group.name, slabName, slabSize, slabCount });
  }
  return cards;
}

/** "Perimeter · Calacatta Gold · 126\" x 63\" · 2 slabs" */
export function formatQuoteCountertopCard(card: QuoteCountertopCard): string {
  const name = card.slabName || "slab name not set";
  const size = card.slabSize || "slab size not set";
  const count = card.slabCount == null ? "slab count not set" : `${card.slabCount} ${card.slabCount === 1 ? "slab" : "slabs"}`;
  return `${card.countertopName} · ${name} · ${size} · ${count}`;
}
