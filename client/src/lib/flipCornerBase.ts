/**
 * Corner rule for a Flip layout: a 90° inside corner gets a 36 in Easy Reach
 * (ERB36), or ERB33 when only 33 in is clear. A blind corner is used only when
 * the other wall is occupied. The server applies the same rule to saved designs.
 */
import type { WallSide } from "@/lib/design";
import type { FlipLayoutItem } from "@/lib/flipPhase3Quote";

export type FlipCornerWall = { id: number; side: WallSide; lengthIn: number; items: FlipLayoutItem[] };
export type FlipCornerClass = "easy-reach" | "lazy-susan" | "blind-corner";
type End = "left" | "right";
type Leg = { wall: FlipCornerWall; end: End };

const NEXT_SIDE: Partial<Record<WallSide, WallSide>> = { top: "right", right: "bottom", bottom: "left", left: "top" };
const FLOOR = new Set(["base_cabinet", "tall_cabinet", "base_filler", "end_panel", "range", "refrigerator", "dishwasher", "door_opening"]);
const BLIND_RETURN_IN = 27;
const EDGE_IN = 3;

export function flipCornerClass(item: Pick<FlipLayoutItem, "kind" | "label">): FlipCornerClass | null {
  if (item.kind !== "base_cabinet") return null;
  const label = item.label ?? "";
  if (/blind[_ -]?corner|\bBBC/i.test(label)) return "blind-corner";
  if (/lazy[_ -]?susan|\bLSB?\d/i.test(label)) return "lazy-susan";
  if (/easy[_ -]?reach|\b(?:ERB?|BER)\d/i.test(label)) return "easy-reach";
  return null;
}

export function flipCornerCode(kind: FlipCornerClass, widthIn: number): string {
  return `${kind === "blind-corner" ? "BBC" : kind === "lazy-susan" ? "LS" : "ERB"}${Math.round(widthIn)}`;
}

const start = (item: FlipLayoutItem) => Number(item.leftIn);
const end = (item: FlipLayoutItem) => Number(item.leftIn) + Number(item.widthIn);
const sized = (item: FlipLayoutItem) => typeof item.leftIn === "number" && typeof item.widthIn === "number" && item.widthIn > 0;

function clear({ wall, end: at }: Leg, inches: number, except?: FlipLayoutItem): boolean {
  if (inches > wall.lengthIn) return false;
  const from = at === "left" ? 0 : wall.lengthIn - inches;
  const to = from + inches;
  return !wall.items.some((item) => item !== except && FLOOR.has(String(item.kind)) && sized(item) && Math.min(end(item), to) - Math.max(start(item), from) > 0.5);
}

function cornerBase({ wall, end: at }: Leg): FlipLayoutItem | null {
  return wall.items.find((item) => {
    if (item.kind !== "base_cabinet" || !sized(item)) return false;
    if (at === "left" ? start(item) > EDGE_IN : end(item) < wall.lengthIn - EDGE_IN) return false;
    if (flipCornerClass(item)) return true;
    const width = Number(item.widthIn);
    return !/sink/i.test(item.label ?? "") && (Math.abs(width - 36) <= 1.1 || Math.abs(width - 33) <= 1.1);
  }) ?? null;
}

const without = (wall: FlipCornerWall, item: FlipLayoutItem) => { wall.items = wall.items.filter((entry) => entry !== item); };

export function applyFlipCornerRule(input: readonly FlipCornerWall[]): FlipCornerWall[] {
  const walls = input.map((wall) => ({ ...wall, items: wall.items.map((item) => ({ ...item })) }));
  const hasRun = (wall: FlipCornerWall) => wall.items.some((item) => FLOOR.has(String(item.kind)) && item.kind !== "door_opening" && sized(item));
  for (const wall of walls) {
    const next = walls.find((entry) => entry !== wall && entry.side === NEXT_SIDE[wall.side]);
    if (!next || !hasRun(wall) || !hasRun(next)) continue;
    const a: Leg = { wall, end: "right" };
    const b: Leg = { wall: next, end: "left" };
    let keep = cornerBase(a);
    let keepLeg = a;
    const twin = cornerBase(b);
    if (keep && twin) {
      // Both photos show the same corner cabinet: count it once.
      if (!flipCornerClass(keep) && flipCornerClass(twin)) { without(wall, keep); keep = twin; keepLeg = b; }
      else without(next, twin);
    } else if (twin) { keep = twin; keepLeg = b; }
    const other = keepLeg === a ? b : a;

    if (!keep) {
      const width = [36, 33].find((size) => clear(a, size) && clear(b, size));
      const blindLeg = width ? null : clear(a, 36) && clear(b, BLIND_RETURN_IN) ? a : clear(b, 36) && clear(a, BLIND_RETURN_IN) ? b : null;
      const leg = width ? a : blindLeg;
      if (!leg) continue;
      const size = width ?? 36;
      leg.wall.items.push({
        kind: "base_cabinet",
        label: width ? `Easy Reach corner base ERB${size}` : `Blind corner base BBC${size}`,
        leftIn: leg.end === "left" ? 0 : leg.wall.lengthIn - size,
        widthIn: size,
        heightIn: null,
        bottomIn: 0,
      });
      continue;
    }
    const kind = flipCornerClass(keep);
    if (kind === "blind-corner") continue;
    const width = Number(keep.widthIn);
    if (clear(other, width)) {
      if (!kind) keep.label = `Easy Reach corner base ERB${Math.round(width)}`;
    } else if (clear(other, BLIND_RETURN_IN)) keep.label = `Blind corner base BBC${Math.round(width)}`;
  }
  return walls;
}
