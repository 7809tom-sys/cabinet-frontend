/** A kitchen drawn in the Designer, laid out wall by wall with a space for every door and drawer. */
import type { FlipLayoutItemDraft } from "@/components/flip/flipLayoutDraft";
import { WALL_LABELS, cabinetWall, elevationBox, isApplianceCode, isFillerItem, isPanelItem, wallRunOffset, wallRunSpan, type PlacedCabinet, type RoomData } from "@/lib/design";
import { resolveDoorDrawerCounts } from "@/lib/cabinetGraphics";
import { setFrontCounts } from "@/lib/refaceFronts";

export type DesignerRefaceWall = { id: number; label: string; items: FlipLayoutItemDraft[] };
const text = (value: number) => String(Math.round(value * 1000) / 1000);

export function isRefaceCabinet(item: PlacedCabinet): boolean {
  if (item.placement === "appliance" || isApplianceCode(item.masterCode) || isFillerItem(item) || isPanelItem(item)) return false;
  return item.placement === "base" || item.placement === "wall" || item.placement === "tall";
}

const cabinetKey = (item: PlacedCabinet) => [item.uid, item.masterCode, item.width, item.height].join("|");
const hasOwnFronts = (item: PlacedCabinet) => Boolean(item.refaceFronts) && item.refaceFrontsFor === cabinetKey(item);

export const storeRefaceFronts = (item: PlacedCabinet, fronts: FlipLayoutItemDraft["fronts"]): PlacedCabinet => ({ ...item, refaceFronts: fronts, refaceFrontsFor: cabinetKey(item) });

/** Gives every cabinet its door and drawer spaces, so they save with the design. */
export function withRefaceFronts(placed: PlacedCabinet[]): PlacedCabinet[] {
  const missing = (item: PlacedCabinet) => isRefaceCabinet(item) && !hasOwnFronts(item);
  return placed.some(missing) ? placed.map((item) => (missing(item) ? storeRefaceFronts(item, refaceFrontsFor(item)) : item)) : placed;
}

/** Fronts already measured, or one blank space for each door and drawer the cabinet has. */
export function refaceFrontsFor(item: PlacedCabinet): FlipLayoutItemDraft["fronts"] {
  if (item.refaceFronts && hasOwnFronts(item)) return item.refaceFronts;
  // The same counts the Designer draws, so the picture and the list always agree.
  const { doors, drawers } = resolveDoorDrawerCounts(item);
  // A sink base has a false drawer front. It opens nothing, but it is refaced like the rest.
  const falseFront = drawers === 0 && doors > 0 && /^(?:SB|CSB)\d/i.test(item.masterCode ?? "") && !/farm|apron/i.test(item.description ?? "");
  return setFrontCounts([], falseFront ? 1 : drawers, doors);
}

export function buildDesignerRefaceWalls(placed: readonly PlacedCabinet[], room: RoomData): DesignerRefaceWall[] {
  const groups = new Map<string, FlipLayoutItemDraft[]>();
  for (const item of placed.filter(isRefaceCabinet)) {
    const side = String(cabinetWall(item, room));
    const box = elevationBox(item, room, placed);
    const along = wallRunOffset(item, side, room);
    const span = Math.max(1, wallRunSpan(item, side, room));
    // Seen from inside the room, these two walls run the other way.
    const length = side === "bottom" ? room.width : side === "left" ? room.depth : null;
    const left = length == null ? along : length - along - span;
    const items = groups.get(side) ?? [];
    items.push({
      key: item.uid, id: null,
      kind: item.placement === "wall" ? "wall_cabinet" : item.placement === "tall" ? "tall_cabinet" : "base_cabinet",
      label: item.masterCode || item.description || "Cabinet",
      leftText: text(Math.max(0, left)), widthText: text(span), heightText: text(box.height), bottomText: text(box.bottom),
      confidence: 1, source: "customer", needsInput: false, needsInputReason: "", tapeConfirmed: true, notes: null, bbox: null,
      fronts: refaceFrontsFor(item),
    });
    groups.set(side, items);
  }
  return Array.from(groups).map(([side, items], index) => ({ id: index + 1, label: WALL_LABELS[side as keyof typeof WALL_LABELS] ?? "Island or other wall", items }));
}
