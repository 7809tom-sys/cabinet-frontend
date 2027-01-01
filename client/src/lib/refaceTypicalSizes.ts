/**
 * Typical door and drawer front sizes for a standard full overlay cabinet, used to
 * start the refacing sheet. They follow the US Cabinet Depot framed spec book (V7.3).
 * Other makers differ by up to about 3/4 inch, and older partial overlay kitchens by
 * more, so a typical size is never confirmed for the customer.
 */
import { formatInches } from "@shared/flipMyKitchen";
import type { PlacedCabinet } from "@/lib/design";
import type { FlipLayoutFrontDraft } from "@/components/flip/flipLayoutDraft";

type Size = { width: string; height: string };
const size = (width: number, height: number): Size => ({ width: formatInches(width), height: formatInches(height) });
/** One piece leaves 1/4 inch each side. Pieces side by side also share a 1/4 inch gap per piece. */
const pieceWidth = (cabinet: number, across: number) => (across === 1 ? cabinet - 0.5 : cabinet / across - 0.25);

const STANDARD_BASE = /^(?:B|SB|CSB|\dDB|DB)-?\d/i;
const STANDARD_WALL = /^W-?\d/i;
const DIAGONAL_WALL_24 = /^(?:DCW|WDC)-?24/i;
const NOT_STANDARD = /farm|apron|blind|microwave|oven|open shelf|angle/i;

/** One entry per front, in order. Null where there is no standard size, so that piece stays blank. */
export function typicalFrontSizes(item: PlacedCabinet, fronts: readonly Pick<FlipLayoutFrontDraft, "kind">[]): (Size | null)[] {
  const none = fronts.map(() => null);
  const code = (item.masterCode ?? "").trim();
  const width = Number(item.width);
  const height = Number(item.height);
  if (!(width >= 9 && width <= 48) || !(height > 0) || NOT_STANDARD.test(item.description ?? "")) return none;
  const doors = fronts.filter((front) => front.kind === "door").length;
  const drawers = fronts.length - doors;

  if (item.placement === "wall") {
    if (drawers > 0 || height < 12 || height > 42) return none;
    if (DIAGONAL_WALL_24.test(code)) return doors === 1 ? [size(15.25, height - 0.25)] : none;
    if (!STANDARD_WALL.test(code) || item.isCornerCabinet || doors > 2) return none;
    return fronts.map(() => size(pieceWidth(width, doors), height - 0.25));
  }
  if (item.placement !== "base" || !STANDARD_BASE.test(code) || item.isCornerCabinet || Math.abs(height - 34.5) > 0.01) return none;
  if (doors > 0) {
    if (doors > 2 || drawers > 2) return none;
    return fronts.map((front) => (front.kind === "door"
      ? size(pieceWidth(width, doors), drawers > 0 ? 22.5 : 29.75)
      : size(pieceWidth(width, drawers), 6.25)));
  }
  const stack = drawers === 3 ? [6.25, 11.125, 11.125] : drawers === 2 ? [14.5, 14.5] : null;
  return stack ? stack.map((front) => size(width - 0.5, front)) : none;
}

/**
 * Puts the typical size in every blank piece. Nothing is confirmed, so each one stays red.
 * After the number of doors or drawers changes, `before` lets an untouched typical size
 * follow the new count. Sizes the customer typed, or that came from a measured piece, stay.
 */
export function fillTypicalSizes(item: PlacedCabinet, fronts: FlipLayoutFrontDraft[], before?: readonly FlipLayoutFrontDraft[]): FlipLayoutFrontDraft[] {
  const sizes = typicalFrontSizes(item, fronts);
  const old = before ? new Map(typicalFrontSizes(item, before).map((entry, index) => [before[index]!.uid, entry])) : null;
  let changed = false;
  const next = fronts.map((front, index) => {
    if (front.tapeConfirmed) return front;
    const typical = sizes[index];
    const was = old?.get(front.uid);
    const entry = { ...front };
    const open = (text: string, filled: string | undefined, previous: string | undefined) => !text.trim() || (previous != null && text === filled && text === previous);
    if (open(front.widthText, front.filledWidth, was?.width)) {
      entry.widthText = typical?.width ?? "";
      entry.filledWidth = typical?.width;
    }
    if (open(front.heightText, front.filledHeight, was?.height)) {
      entry.heightText = typical?.height ?? "";
      entry.filledHeight = typical?.height;
    }
    if (entry.widthText === front.widthText && entry.heightText === front.heightText) return front;
    changed = true;
    return entry;
  });
  return changed ? next : fronts;
}
