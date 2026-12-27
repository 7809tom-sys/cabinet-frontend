/**
 * Tom's design rules, run on every Flip layout just before the designer opens it.
 *
 * A photo reading can be a little off or simply be a poor design. In a new kitchen the
 * layout is corrected here. Refacing keeps the customer's real cabinets, so there only a
 * misread is put right (two doors over one appliance are one cabinet); nothing is resized.
 */
import { addFlipWallFillers } from "@/lib/flipDesignCheck";
import { flipCornerClass } from "@/lib/flipCornerBase";
import type { FlipLayoutItem } from "@/lib/flipPhase3Quote";

type Mode = "new_construction" | "refacing" | (string & {});
type Sized = FlipLayoutItem & { leftIn: number; widthIn: number };

/** A filler is never wider than this. */
export const FLIP_MAX_FILLER_IN = 3;
const SAME_IN = 0.6;
const STOCK_WIDTHS_IN = [9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42];
const FLOOR = new Set(["base_cabinet", "tall_cabinet", "base_filler", "end_panel", "refrigerator", "range", "dishwasher"]);

const sized = (item: FlipLayoutItem): item is Sized =>
  typeof item.leftIn === "number" && Number.isFinite(item.leftIn) && typeof item.widthIn === "number" && item.widthIn > 0;
const end = (item: Sized) => item.leftIn + item.widthIn;
const eighth = (value: number) => Math.round(value * 8) / 8;
const near = (a: number, b: number) => Math.abs(a - b) <= SAME_IN;
const row = (items: readonly FlipLayoutItem[], kinds: ReadonlySet<string>) =>
  items.filter(sized).filter((item) => kinds.has(String(item.kind))).sort((a, b) => a.leftIn - b.leftIn);
const isPlainBase = (item: Sized) =>
  item.kind === "base_cabinet" && !flipCornerClass(item) && !/sink|\bSB\d|corner/i.test(item.label ?? "");
const isBridge = (item: Sized) =>
  item.kind === "wall_cabinet" && (item.heightIn ?? 99) <= 24 && (item.bottomIn ?? 0) >= 60;
const applianceName = (item: Sized) => (item.kind === "refrigerator" ? "refrigerator" : "range");

/** The short space over a range or refrigerator holds one cabinet: a W3612, never two W1812s. */
function oneBridgePerAppliance(items: FlipLayoutItem[], resize: boolean, notes: string[]): FlipLayoutItem[] {
  let next = items;
  for (const appliance of row(items, new Set(["range", "refrigerator"]))) {
    const over = next.filter(sized).filter(isBridge).filter((item) => {
      const middle = item.leftIn + item.widthIn / 2;
      return middle > appliance.leftIn && middle < end(appliance);
    }).sort((a, b) => a.leftIn - b.leftIn);
    const [first, second] = over;
    if (!first) continue;
    if (over.length === 2 && second && Math.abs(end(first) - second.leftIn) <= 1) {
      first.widthIn = eighth(end(second) - first.leftIn);
      first.fronts = [...(first.fronts ?? []), ...(second.fronts ?? [])];
      first.label = "Bridge cabinet";
      next = next.filter((item) => item !== second);
      notes.push(`Two short doors over the ${applianceName(appliance)} are one ${first.widthIn} in bridge cabinet.`);
    } else if (over.length !== 1) continue;
    if (!resize || (near(first.leftIn, appliance.leftIn) && near(first.widthIn, appliance.widthIn))) continue;
    if (!STOCK_WIDTHS_IN.includes(appliance.widthIn)) continue;
    const blocked = next.filter(sized).some((item) => item !== first && item.kind === "wall_cabinet" &&
      Math.min(end(item), end(appliance)) - Math.max(item.leftIn, appliance.leftIn) > SAME_IN);
    if (blocked) continue;
    first.leftIn = appliance.leftIn;
    first.widthIn = appliance.widthIn;
    notes.push(`Made the cabinet over the ${applianceName(appliance)} ${appliance.widthIn} in wide to match it.`);
  }
  return next;
}

/** Everything standing between two points on the wall, uppers included, moves together. */
function slide(items: readonly FlipLayoutItem[], from: number, to: number, by: number): void {
  for (const item of items.filter(sized)) {
    if (item.kind === "window" || item.kind === "door_opening") continue;
    const middle = item.leftIn + item.widthIn / 2;
    if (middle > from && middle < to) item.leftIn = eighth(item.leftIn + by);
  }
}

/** The two end hutches match, and so do the bases under them. The overall width stays the same. */
function matchEndHutches(items: FlipLayoutItem[], notes: string[]): void {
  const hutches = items.filter(sized).filter((item) => item.kind === "wall_cabinet" && item.bottomIn != null && item.bottomIn <= 40 && (item.heightIn ?? 0) >= 36).sort((a, b) => a.leftIn - b.leftIn);
  const left = hutches[0];
  const right = hutches[hutches.length - 1];
  if (!left || !right || left === right || near(left.widthIn, right.widthIn)) return;
  const size = (left.widthIn + right.widthIn) / 2;
  if (!STOCK_WIDTHS_IN.includes(size) || Math.abs(left.widthIn - right.widthIn) > 6) return;
  const baseUnder = (hutch: Sized) => items.filter(sized).find((item) => isPlainBase(item) && near(item.leftIn, hutch.leftIn) && near(item.widthIn, hutch.widthIn));
  const leftBase = baseUnder(left);
  const rightBase = baseUnder(right);
  if (!leftBase || !rightBase) return;
  const between = { from: end(left), to: right.leftIn };
  // A range, sink base or window between them is where the plumbing, gas or wall says it is.
  if (items.filter(sized).some((item) => item.leftIn < between.to && end(item) > between.from && (["range", "window", "door_opening", "dishwasher", "refrigerator", "sink"].includes(String(item.kind)) || (item.kind === "base_cabinet" && !isPlainBase(item))))) return;
  const by = size - left.widthIn;
  const farEdge = end(right);
  slide(items, between.from, between.to, by);
  for (const item of [left, leftBase]) item.widthIn = size;
  for (const item of [right, rightBase]) { item.widthIn = size; item.leftIn = eighth(farEdge - size); }
  notes.push(`Made the two end hutches match at ${size} in, with matching bases under them.`);
}

/** Two pieces cannot share space. A plain base gives up the overlap in stock sizes. */
function trimOverlaps(items: FlipLayoutItem[], notes: string[]): void {
  const floor = row(items, FLOOR);
  for (let index = 1; index < floor.length; index += 1) {
    const before = floor[index - 1]!;
    const after = floor[index]!;
    const overlap = end(before) - after.leftIn;
    if (overlap <= SAME_IN || overlap > 6) continue;
    const giver = isPlainBase(before) ? before : isPlainBase(after) ? after : null;
    if (!giver) continue;
    const size = [...STOCK_WIDTHS_IN].reverse().find((width) => width <= giver.widthIn - overlap + 0.05);
    if (!size || size < 12) continue;
    const was = giver.widthIn;
    if (giver === after) giver.leftIn = eighth(end(after) - size);
    giver.widthIn = size;
    notes.push(`Changed a ${was} in base to ${size} in so it no longer overlaps the cabinet beside it.`);
  }
}

/**
 * A gap up to 3 in gets a filler. In the middle of a run the plain bases slide together
 * first, so the filler lands at the end of the run: at the corner, wall or refrigerator.
 */
function fillSmallGaps(items: FlipLayoutItem[], wallLengthIn: number, notes: string[]): FlipLayoutItem[] {
  const next = [...items];
  const filler = (leftIn: number, widthIn: number, where: string) => {
    next.push({ kind: "base_filler", label: "Filler", leftIn: eighth(leftIn), widthIn: eighth(widthIn), heightIn: 34.5, bottomIn: 0, needsInput: false, fronts: [] } as unknown as FlipLayoutItem);
    notes.push(`Added a ${eighth(widthIn)} in filler ${where}.`);
  };
  const runs = row(next, FLOOR).length;
  for (let pass = 0; pass < runs; pass += 1) {
    const floor = row(next, FLOOR);
    const at = floor.findIndex((item, index) => index > 0 && item.leftIn - end(floor[index - 1]!) > 0.1 && item.leftIn - end(floor[index - 1]!) <= FLIP_MAX_FILLER_IN + 0.05);
    if (at < 0) break;
    const gapFrom = end(floor[at - 1]!);
    const gap = floor[at]!.leftIn - gapFrom;
    const nameAt = (item: Sized | undefined) => (!item ? "at the wall" : flipCornerClass(item) ? "beside the corner cabinet" : item.kind === "refrigerator" || item.kind === "tall_cabinet" ? `beside the ${item.kind === "refrigerator" ? "refrigerator" : "pantry"}` : null);
    if (!isPlainBase(floor[at - 1]!) || !isPlainBase(floor[at]!)) {
      const beside = nameAt([floor[at - 1]!, floor[at]!].find((item) => nameAt(item) != null)) ?? "to close a gap";
      filler(gapFrom, gap, beside);
      continue;
    }
    let last = at;
    while (last + 1 < floor.length && isPlainBase(floor[last + 1]!) && near(end(floor[last]!), floor[last + 1]!.leftIn)) last += 1;
    const stopRight = floor[last + 1];
    let first = at - 1;
    while (first > 0 && isPlainBase(floor[first - 1]!) && near(end(floor[first - 1]!), floor[first]!.leftIn)) first -= 1;
    const stopLeft = floor[first - 1];
    const touchesRight = stopRight ? near(end(floor[last]!), stopRight.leftIn) && nameAt(stopRight) : near(end(floor[last]!), wallLengthIn) && nameAt(undefined);
    const touchesLeft = stopLeft ? near(end(stopLeft), floor[first]!.leftIn) && nameAt(stopLeft) : near(floor[first]!.leftIn, 0) && nameAt(undefined);
    if (touchesRight) {
      const runEnd = end(floor[last]!);
      slide(next, floor[at]!.leftIn, runEnd, -gap);
      filler(runEnd - gap, gap, touchesRight);
    } else if (touchesLeft) {
      const runStart = floor[first]!.leftIn;
      slide(next, runStart, gapFrom, gap);
      filler(runStart, gap, touchesLeft);
    } else filler(gapFrom, gap, "to close a gap");
  }
  return next;
}

export function applyFlipDesignerRules(
  items: readonly FlipLayoutItem[],
  wallLengthIn: number | null | undefined,
  mode: Mode,
): { items: FlipLayoutItem[]; corrections: string[] } {
  const corrections: string[] = [];
  const isNew = mode === "new_construction";
  let next = oneBridgePerAppliance(items.map((item) => ({ ...item })), isNew, corrections);
  if (!isNew || !wallLengthIn || wallLengthIn <= 0) return { items: next, corrections };
  trimOverlaps(next, corrections);
  matchEndHutches(next, corrections);
  const cleared = addFlipWallFillers(next, wallLengthIn);
  corrections.push(...cleared.added);
  next = fillSmallGaps(cleared.items, wallLengthIn, corrections);
  return { items: next, corrections };
}
