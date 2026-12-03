import { isPelicanSinkCatalogRow, measurementDraftForProduct } from "./pelicanSinkReference";
import {
  pelicanSinkMeasurementPayload,
  validatePelicanSinkMeasurementDraft,
  type PelicanSinkMeasurementDraft,
  type PelicanSinkMeasurementInput,
  type PelicanSinkMeasurements,
} from "./pelicanSinkMeasurements";

export type CatalogRowPriceFields = {
  yourCost?: number;
  listPrice?: number;
};

export type CatalogRowSavePayload = {
  prices: CatalogRowPriceFields;
  measurements?: PelicanSinkMeasurements;
  photoSelected: boolean;
  dirty: boolean;
};

export function catalogPriceText(value: unknown): string {
  if (value == null || value === "") return "";
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : "";
}

function parseMoney(raw: string, label: string): { ok: true; value: number | undefined } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: undefined };
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return { ok: false, message: `${label} must be a non-negative number.` };
  return { ok: true, value: Math.round(parsed * 100) / 100 };
}

function draftsDiffer(left: PelicanSinkMeasurementDraft, right: PelicanSinkMeasurementDraft): boolean {
  return (Object.keys(left) as (keyof PelicanSinkMeasurementDraft)[]).some((key) => left[key] !== right[key]);
}

/**
 * What one catalog-row Save should write. Markup is never included.
 * Blank cost or list is left unchanged. Measurement fields are sent only when a sink row was edited.
 */
export function buildCatalogRowSave(input: {
  item: { pelicanCode?: string | null; subCategory?: string | null; name?: string | null; yourCost?: unknown; listPrice?: unknown } & PelicanSinkMeasurementInput;
  cost: string;
  listPrice: string;
  measurements: PelicanSinkMeasurementDraft;
  photoSelected: boolean;
}): { ok: true; value: CatalogRowSavePayload } | { ok: false; message: string } {
  const cost = parseMoney(input.cost, "Verified cost");
  if (!cost.ok) return cost;
  const listPrice = parseMoney(input.listPrice, "Supplier list price");
  if (!listPrice.ok) return listPrice;
  const prices: CatalogRowPriceFields = {};
  if (cost.value !== undefined && catalogPriceText(cost.value) !== catalogPriceText(input.item.yourCost)) prices.yourCost = cost.value;
  if (listPrice.value !== undefined && catalogPriceText(listPrice.value) !== catalogPriceText(input.item.listPrice)) prices.listPrice = listPrice.value;
  const sink = isPelicanSinkCatalogRow(input.item);
  const baseline = measurementDraftForProduct(input.item);
  const measurementsDirty = sink && draftsDiffer(input.measurements, baseline);
  let measurements: PelicanSinkMeasurements | undefined;
  if (measurementsDirty) {
    const validated = validatePelicanSinkMeasurementDraft(input.measurements);
    if (!validated.ok) return validated;
    measurements = validated.value;
  }
  const dirty = Object.keys(prices).length > 0 || measurements != null || input.photoSelected;
  return { ok: true, value: { prices, measurements, photoSelected: input.photoSelected, dirty } };
}

export function catalogRowSaveBody(id: number, payload: CatalogRowSavePayload) {
  return {
    id,
    ...payload.prices,
    ...(payload.measurements ? pelicanSinkMeasurementPayload(payload.measurements) : {}),
  };
}
