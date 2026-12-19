import type { MultiUnitProjectStatus } from "@shared/multiUnitBuilder";

export const PROJECT_TYPE_OPTIONS = [
  { value: "apartment", label: "Apartment complex" },
  { value: "hotel", label: "Hotel / hospitality" },
  { value: "bathroom_builder", label: "Bathroom builder" },
  { value: "mixed_use", label: "Mixed-use" },
  { value: "other", label: "Other multi-unit project" },
] as const;

export function projectTypeLabel(value: string | null | undefined): string {
  return PROJECT_TYPE_OPTIONS.find((type) => type.value === value)?.label ?? "Multi-unit project";
}

export function statusBadgeClass(status: MultiUnitProjectStatus): string {
  if (status === "released_to_production") return "border-emerald-300 bg-emerald-50 text-emerald-800";
  if (status === "sample_approved") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "price_agreed") return "border-amber-300 bg-amber-50 text-amber-900";
  if (status === "quote_requested") return "border-sky-300 bg-sky-50 text-sky-800";
  if (status.startsWith("sample_")) return "border-violet-300 bg-violet-50 text-violet-800";
  return "border-stone-300 bg-stone-50 text-stone-700";
}

export function formatShortDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function doorStyleOptionName(style: Record<string, unknown> | null | undefined): string {
  if (!style) return "Door style";
  return String(style.ourName ?? style.aliasName ?? style.styleCode ?? style.doorStyle ?? `Style #${style.id}`);
}

export function productName(product: { name?: string | null } | null | undefined, fallback = "Not selected"): string {
  return product?.name?.trim() || fallback;
}

export function formatNumber(value: number | null | undefined, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

/** The existing Designer room that a Multi-Unit room opens. */
export function multiUnitRoomParam(roomType: string): "kitchen" | "bathroom" | "laundry" | "closet" | "other" {
  const value = roomType.toLowerCase();
  if (value === "kitchen") return "kitchen";
  if (value === "bathroom" || value === "vanity") return "bathroom";
  if (value === "laundry") return "laundry";
  if (value === "closets" || value === "closet") return "closet";
  return "other";
}

/** True for the rooms that reuse the existing Bathroom Designer (`?room=bathroom`). */
export function isBathroomDesignerRoomType(roomType: string): boolean {
  return multiUnitRoomParam(roomType) === "bathroom";
}

/** Button copy for opening a room in the existing Designer. */
export function multiUnitRoomDesignerLabel(roomType: string, hasDesign: boolean): string {
  if (isBathroomDesignerRoomType(roomType)) {
    return hasDesign ? "Open in Bathroom Designer" : "Design in Bathroom Designer";
  }
  return hasDesign ? "Open in Designer" : "Design room";
}
