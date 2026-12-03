/**
 * Opt-in rooms that share the kitchen's flooring product, layout, and waste.
 * The kitchen footprint stays the drawn room. These rooms are added on top and
 * never become a second flooring SKU.
 */
export type AdditionalFlooringRoom = {
  roomLabel: string;
  areaSqft: number;
};

export const ADDITIONAL_FLOORING_ROOM_PRESETS = [
  "Great room",
  "Bathroom",
  "Hallway",
  "Laundry",
  "Closet",
] as const;

const MAX_ROOM_LABEL = 40;
const MAX_ROOM_SQFT = 1_000_000;

export function canonicalFlooringRoomLabel(label: string): string {
  const trimmed = label.trim().replace(/\s+/g, " ");
  const preset = ADDITIONAL_FLOORING_ROOM_PRESETS.find((item) => item.toLowerCase() === trimmed.toLowerCase());
  return (preset ?? trimmed).slice(0, MAX_ROOM_LABEL);
}

/** Drop blank, non-positive, and "Kitchen" rows. The kitchen is the drawn footprint, not an extra room. */
export function normalizeAdditionalFlooringRooms(value: unknown): AdditionalFlooringRoom[] {
  if (!Array.isArray(value)) return [];
  const rooms: AdditionalFlooringRoom[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const rawLabel = (entry as { roomLabel?: unknown }).roomLabel;
    const rawArea = (entry as { areaSqft?: unknown }).areaSqft;
    if (typeof rawLabel !== "string") continue;
    const roomLabel = canonicalFlooringRoomLabel(rawLabel);
    const area = typeof rawArea === "number" ? rawArea : Number(rawArea);
    if (!roomLabel || roomLabel.toLowerCase() === "kitchen") continue;
    if (!Number.isFinite(area) || area <= 0 || area > MAX_ROOM_SQFT) continue;
    const key = roomLabel.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    rooms.push({ roomLabel, areaSqft: Math.round(area * 10) / 10 });
  }
  return rooms;
}

export function extraFlooringSqFt(rooms: readonly AdditionalFlooringRoom[] | null | undefined): number {
  return normalizeAdditionalFlooringRooms(rooms).reduce((sum, room) => sum + room.areaSqft, 0);
}

/** Kitchen footprint plus opted-in rooms. A missing kitchen contributes 0, not a replacement area. */
export function flooringAreaWithExtraRooms(
  kitchenSqFt: number,
  rooms: readonly AdditionalFlooringRoom[] | null | undefined,
): number {
  const kitchen = Number.isFinite(kitchenSqFt) && kitchenSqFt > 0 ? kitchenSqFt : 0;
  return kitchen + extraFlooringSqFt(rooms);
}

export function flooringRoomBreakdownNote(
  kitchenSqFt: number,
  rooms: readonly AdditionalFlooringRoom[],
): string {
  const kitchen = Number.isFinite(kitchenSqFt) && kitchenSqFt > 0 ? kitchenSqFt : 0;
  return [
    `Kitchen ${kitchen.toFixed(1)} sq ft`,
    ...rooms.map((room) => `${room.roomLabel} ${room.areaSqft.toFixed(1)} sq ft`),
  ].join(" · ");
}
