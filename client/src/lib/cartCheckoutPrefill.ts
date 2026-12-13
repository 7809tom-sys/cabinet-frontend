import type { CartItem } from "@/contexts/CartContext";
import { refrigeratorPanelCutNotesIn } from "@/lib/refrigeratorEndPanelCut";
import { trimKindForMasterCode } from "@/lib/trimCart";
import { CATALOG_SUBCATEGORY_TRIM_AND_MOULDING } from "@shared/catalogCategorySpelling";

export type CartCheckoutPrefillItem = {
  code: string;
  qty: number;
  styleId?: number | null;
  distributorId?: number | null;
  tier?: string | null;
  unitPrice?: number | null;
  priceLocked?: boolean;
  name?: string | null;
  styleLabel?: string | null;
  category?: string | null;
  productKind?: "surface" | "hardware" | null;
  pelicanProductId?: number | null;
  vendorProductId?: number | null;
  valuePackId?: string | null;
  valuePackTemplate?: "starter" | "kitchen" | "bath" | null;
  valuePackRole?: "knob" | "pull" | null;
  glassIncluded?: boolean | null;
  freeShipping?: boolean;
  /** Designer BOM note, such as a combined filler cut or spare molding stick. */
  note?: string | null;
  qtyNote?: string | null;
};

function descriptionWithPanelCut(description: string | null | undefined, qtyNote: string | null | undefined, fallback: string): string {
  const base = description?.trim() || fallback;
  const note = refrigeratorPanelCutNotesIn(qtyNote);
  if (!note || base.includes(note)) return base;
  return `${base} — ${note}`;
}

type MatchedCheckoutLine = {
  rawCode: string;
  normalized: string;
  qty: number;
  cabinetId: number | null;
  masterCode: string | null;
  description: string | null;
  matched: boolean;
  confidence: "exact" | "normalized" | "fuzzy" | "none";
};

export type CartCheckoutMetadata = {
  cartUnitPrice: number | null;
  cartPriceLocked: boolean;
  cartStyleId: number | null;
  cartDistributorId: number | null;
  /** Distributor glass policy carried from the cart so checkout repeats the glass warning. */
  glassIncluded?: boolean | null;
  cartTier: string | null;
  cartProductKind: "surface" | "hardware" | null;
  cartCategory: string | null;
  cartPelicanProductId: number | null;
  cartVendorProductId: number | null;
  cartValuePackId: string | null;
  cartValuePackTemplate: "starter" | "kitchen" | "bath" | null;
  cartValuePackRole: "knob" | "pull" | null;
  cartFreeShipping: boolean;
};

export function cartItemToCheckoutPrefill(
  item: CartItem,
  unitPrice: number | null,
): CartCheckoutPrefillItem {
  return {
    code: item.masterCode,
    qty: item.qty,
    styleId: item.styleId,
    distributorId: item.distributorId,
    tier: item.tier,
    unitPrice,
    priceLocked: item.priceLocked === true,
    name: item.name,
    styleLabel: item.styleLabel,
    category: item.category ?? null,
    productKind: item.productKind ?? null,
    pelicanProductId: item.pelicanProductId ?? null,
    vendorProductId: item.vendorProductId ?? null,
    valuePackId: item.valuePackId ?? null,
    valuePackTemplate: item.valuePackTemplate ?? null,
    valuePackRole: item.valuePackRole ?? null,
    glassIncluded: item.glassIncluded ?? null,
    freeShipping: item.freeShipping === true,
    note: item.qtyNote ?? null,
    qtyNote: item.qtyNote ?? null,
  };
}

function descriptionWithBomNote(description: string | null | undefined, note: string | null | undefined): string | null {
  const base = description?.trim() || "";
  const extra = note?.trim() || "";
  if (!extra) return description ?? null;
  if (base.includes(extra)) return base;
  return base ? `${base} — ${extra}` : extra;
}

/** Cabinet trim (toe kick, crown, light rail, ...) is never a Pelican product. */
function isCabinetTrimPrefill(item: CartCheckoutPrefillItem): boolean {
  return trimKindForMasterCode(item.code) != null
    || item.category?.trim() === CATALOG_SUBCATEGORY_TRIM_AND_MOULDING;
}

/** Legacy Pelican carts predate productKind and used several supplier-code shapes. */
export function isSurfaceCheckoutPrefill(item: CartCheckoutPrefillItem): boolean {
  return item.productKind !== "hardware" && (
    item.productKind === "surface"
    || (item.distributorId == null && /^PEL-\d+$/i.test(item.code))
    || (
      // A Designer trim line saved without a supplier also has a price and a
      // category; it must stay with the cabinet order, not ship as Pelican.
      item.distributorId == null
      && item.unitPrice != null
      && Number.isFinite(item.unitPrice)
      && Boolean(item.category?.trim())
      && !isCabinetTrimPrefill(item)
    )
  );
}

export function isHardwareCheckoutPrefill(item: CartCheckoutPrefillItem): boolean {
  return item.productKind === "hardware"
    && Number.isInteger(item.vendorProductId)
    && (item.vendorProductId ?? 0) > 0;
}

export function applyCartCheckoutPrefill<T extends MatchedCheckoutLine>(
  line: T,
  item: CartCheckoutPrefillItem,
): T & CartCheckoutMetadata {
  const isSurface = isSurfaceCheckoutPrefill(item);
  const isHardware = isHardwareCheckoutPrefill(item);
  const recognizedLine = isSurface
    ? {
        cabinetId: null,
        masterCode: item.code,
        normalized: item.code,
        description: descriptionWithPanelCut(item.name, item.qtyNote, item.code),
        matched: true,
        confidence: "exact" as const,
      }
    : isHardware
      ? {
          cabinetId: null,
          masterCode: item.code,
          normalized: item.code,
          description: descriptionWithPanelCut(item.name, item.qtyNote, item.code),
          matched: true,
          confidence: "exact" as const,
        }
      : {};

  const panelDescription = descriptionWithPanelCut(
    "description" in recognizedLine ? recognizedLine.description : line.description,
    item.qtyNote,
    item.code,
  );
  const notedDescription = item.note?.trim()
    ? descriptionWithBomNote(panelDescription, item.note)
    : panelDescription;
  return {
    ...line,
    ...recognizedLine,
    ...(notedDescription !== undefined ? { description: notedDescription } : {}),
    cartUnitPrice: item.unitPrice ?? null,
    cartPriceLocked: item.priceLocked === true || isSurface || isHardware,
    cartStyleId: item.styleId ?? null,
    cartDistributorId: item.distributorId ?? null,
    glassIncluded: item.glassIncluded ?? null,
    cartTier: item.tier ?? null,
    cartProductKind: isSurface ? "surface" : isHardware ? "hardware" : null,
    cartCategory: item.category ?? null,
    cartPelicanProductId: isSurface && Number.isInteger(item.pelicanProductId) && (item.pelicanProductId ?? 0) > 0
      ? item.pelicanProductId!
      : null,
    cartVendorProductId: isHardware && Number.isInteger(item.vendorProductId) && (item.vendorProductId ?? 0) > 0
      ? item.vendorProductId!
      : null,
    cartValuePackId: isHardware ? item.valuePackId?.trim() || null : null,
    cartValuePackTemplate: isHardware ? item.valuePackTemplate ?? null : null,
    cartValuePackRole: isHardware ? item.valuePackRole ?? null : null,
    cartFreeShipping: item.freeShipping === true,
  };
}

export function isSurfaceCheckoutLine(line: { cartProductKind?: string | null }): boolean {
  return line.cartProductKind === "surface";
}

export function isHardwareCheckoutLine(line: { cartProductKind?: string | null; cartVendorProductId?: number | null }): boolean {
  return line.cartProductKind === "hardware"
    && Number.isInteger(line.cartVendorProductId)
    && (line.cartVendorProductId ?? 0) > 0;
}
