/**
 * Plain-language design checks for a Flip layout, plus the one fix a new
 * kitchen can make by itself: a filler where a tall door would hit the wall.
 * Refacing keeps the customer's real cabinets, so it is only ever told.
 */
import type { FlipLayoutItem } from "@/lib/flipPhase3Quote";

export const FLIP_WALL_FILLER_IN = 3;
const MIN_SHRUNK_BASE_IN = 12;
const TOUCHING_IN = 0.5;
const DISHWASHER_TO_SINK_MAX_IN = 36;

export type FlipDesignFlag = { id: string; wall: string; message: string };
type Sized = FlipLayoutItem & { leftIn: number; widthIn: number };

const FLOOR = new Set(["base_cabinet", "tall_cabinet", "base_filler", "end_panel", "refrigerator", "range", "dishwasher"]);
const right = (item: Sized) => item.leftIn + item.widthIn;
const isSized = <T extends FlipLayoutItem>(item: T): item is T & Sized =>
  typeof item.leftIn === "number" && Number.isFinite(item.leftIn) && typeof item.widthIn === "number" && item.widthIn > 0;
const rowOf = (items: readonly FlipLayoutItem[], kinds: ReadonlySet<string>) =>
  items.filter(isSized).filter((item) => kinds.has(String(item.kind))).sort((a, b) => a.leftIn - b.leftIn);
const hasTallDoor = (item: Sized) => item.kind === "refrigerator" || item.kind === "tall_cabinet";
const nameOf = (item: FlipLayoutItem) => (item.kind === "refrigerator" ? "refrigerator" : "pantry");
const isFixedBase = (item: Sized) => /sink|corner|susan|easy.?reach|\b(?:LS|ER|BBC|SB)\d/i.test(item.label ?? "");

function tallDoorsAtWall(items: readonly FlipLayoutItem[], wallLengthIn: number): Array<{ item: Sized; end: "left" | "right" }> {
  const row = rowOf(items, FLOOR);
  const found: Array<{ item: Sized; end: "left" | "right" }> = [];
  const first = row[0];
  const last = row[row.length - 1];
  if (first && hasTallDoor(first) && first.leftIn < FLIP_WALL_FILLER_IN - 0.05) found.push({ item: first, end: "left" });
  if (last && hasTallDoor(last) && wallLengthIn - right(last) < FLIP_WALL_FILLER_IN - 0.05) found.push({ item: last, end: "right" });
  return found;
}

/**
 * New kitchens only. Adds the filler and takes the room from the nearest open
 * gap or plain base cabinet, so sinks, ranges and corners never move past it.
 */
export function addFlipWallFillers<T extends FlipLayoutItem>(
  items: readonly T[],
  wallLengthIn: number | null | undefined,
): { items: T[]; added: string[] } {
  let next = items.map((item) => ({ ...item }));
  const added: string[] = [];
  if (!wallLengthIn || wallLengthIn <= 0) return { items: next, added };
  for (const { item, end } of tallDoorsAtWall(next, wallLengthIn)) {
    const row = rowOf(next, FLOOR);
    const order = end === "left" ? row : [...row].reverse();
    const existing = end === "left" ? item.leftIn : wallLengthIn - right(item);
    const need = FLIP_WALL_FILLER_IN - Math.max(0, existing);
    const moved: Sized[] = [];
    let donor: Sized | null = null;
    let solved = false;
    for (let index = 0; index < order.length; index += 1) {
      const current = order[index]!;
      if (index > 0 && current.kind === "base_cabinet" && !isFixedBase(current) && current.widthIn - need >= MIN_SHRUNK_BASE_IN) {
        donor = current;
        solved = true;
        break;
      }
      if (index > 0 && !hasTallDoor(current)) break;
      moved.push(current);
      const neighbour = order[index + 1];
      const gap = neighbour
        ? end === "left" ? neighbour.leftIn - right(current) : current.leftIn - right(neighbour)
        : end === "left" ? wallLengthIn - right(current) : current.leftIn;
      if (gap >= need) { solved = true; break; }
    }
    if (!solved) continue;
    const direction = end === "left" ? 1 : -1;
    const span = { start: Math.min(...moved.map((m) => m.leftIn)), end: Math.max(...moved.map(right)) };
    const donorSpan = donor ? { start: donor.leftIn, end: right(donor) } : null;
    // Never push a cabinet over a door or window to make a filler fit.
    const blocked = next.filter(isSized).some((opening) =>
      (opening.kind === "door_opening" || opening.kind === "window") &&
      Math.min(right(opening), span.end + (end === "left" ? need : 0)) - Math.max(opening.leftIn, span.start - (end === "right" ? need : 0)) > 0.05);
    if (blocked) continue;
    const uppers: Sized[] = (next as FlipLayoutItem[]).filter(isSized).filter((entry) => entry.kind === "wall_cabinet");
    for (const upper of uppers) {
      const middle = upper.leftIn + upper.widthIn / 2;
      if (middle >= span.start && middle <= span.end) upper.leftIn += need * direction;
      else if (donorSpan && Math.abs(upper.leftIn - donorSpan.start) < 0.6 && Math.abs(right(upper) - donorSpan.end) < 0.6) {
        upper.widthIn -= need;
        if (end === "left") upper.leftIn += need;
      }
    }
    for (const entry of moved) entry.leftIn += need * direction;
    if (donor) {
      donor.widthIn -= need;
      if (end === "left") donor.leftIn += need;
    }
    next = next.concat({
      kind: "base_filler",
      label: "Wall filler for door clearance",
      leftIn: end === "left" ? 0 : wallLengthIn - FLIP_WALL_FILLER_IN,
      widthIn: FLIP_WALL_FILLER_IN,
      heightIn: item.heightIn ?? 84,
      bottomIn: 0,
      needsInput: false,
      fronts: [],
    } as unknown as T);
    added.push(`Added a ${FLIP_WALL_FILLER_IN} in filler so the ${nameOf(item)} door clears the wall.`);
  }
  return { items: next, added };
}

export function checkFlipDesign(
  walls: ReadonlyArray<{ id: number; label: string; lengthIn: number | null; items: readonly FlipLayoutItem[] }>,
): FlipDesignFlag[] {
  const flags: FlipDesignFlag[] = [];
  const sinkSomewhere = walls.some((wall) => wall.items.some((item) => item.kind === "sink" || /sink/i.test(item.label ?? "")));
  for (const wall of walls) {
    const add = (id: string, message: string) => flags.push({ id: `${wall.id}-${id}`, wall: wall.label, message });
    const floor = rowOf(wall.items, FLOOR);
    if (wall.lengthIn) {
      for (const { item, end } of tallDoorsAtWall(wall.items, wall.lengthIn)) {
        add(`tall-${end}`, `The ${nameOf(item)} is tight to the wall on the ${end}. Its door will hit the wall. It needs a ${FLIP_WALL_FILLER_IN} in filler there.`);
      }
      for (const item of floor) if (right(item) > wall.lengthIn + TOUCHING_IN) add(`past-${item.leftIn}`, `${item.label || "A cabinet"} runs past the end of the wall.`);
    }
    for (const row of [floor, rowOf(wall.items, new Set(["wall_cabinet", "wall_filler"]))]) {
      for (let index = 1; index < row.length; index += 1) {
        const before = row[index - 1]!;
        const after = row[index]!;
        const gap = after.leftIn - right(before);
        if (gap < -TOUCHING_IN) add(`overlap-${after.kind}-${index}`, `${before.label || "One cabinet"} and ${after.label || "the next one"} overlap.`);
        else if (gap > TOUCHING_IN && gap <= 6 && FLOOR.has(String(after.kind))) add(`gap-${index}`, `There is an open gap of about ${Math.round(gap * 8) / 8} in between ${before.label || "one cabinet"} and ${after.label || "the next one"}.`);
      }
    }
    const sinks = wall.items.filter(isSized).filter((item) => item.kind === "sink" || (item.kind === "base_cabinet" && /sink/i.test(item.label ?? "")));
    for (const washer of floor.filter((item) => item.kind === "dishwasher")) {
      const nearest = Math.min(...sinks.map((sink) => Math.max(0, washer.leftIn - right(sink), sink.leftIn - right(washer))));
      if (sinkSomewhere && nearest > DISHWASHER_TO_SINK_MAX_IN) {
        add(`dw-${washer.leftIn}`, "The dishwasher is not near the sink. Check that it is on the right wall.");
      }
    }
    const hutches = wall.items.filter(isSized).filter((item) => item.kind === "wall_cabinet" && item.bottomIn != null && item.bottomIn <= 40 && (item.heightIn ?? 0) >= 36).sort((a, b) => a.leftIn - b.leftIn);
    const first = hutches[0];
    const last = hutches[hutches.length - 1];
    if (first && last && first !== last && Math.abs(first.widthIn - last.widthIn) > TOUCHING_IN) {
      add("hutch", `The two end hutches do not match (${first.widthIn} in and ${last.widthIn} in). They should be the same size.`);
    }
  }
  return flags;
}
