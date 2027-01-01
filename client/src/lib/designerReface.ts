/** A kitchen drawn in the Designer, laid out wall by wall with a space for every door and drawer. */
import type { FlipLayoutItemDraft } from "@/components/flip/flipLayoutDraft";
import { WALL_LABELS, cabinetWall, elevationBox, isApplianceCode, isFillerItem, isPanelItem, wallRunOffset, wallRunSpan, type PlacedCabinet, type RoomData } from "@/lib/design";
import { resolveDoorDrawerCounts } from "@/lib/cabinetGraphics";
import { fillTypicalSizes } from "@/lib/refaceTypicalSizes";
import { frontBoxes, frontInches, frontNames, setFrontCounts } from "@/lib/refaceFronts";

export type DesignerRefaceWall = { id: number; label: string; items: FlipLayoutItemDraft[] };
const text = (value: number) => String(Math.round(value * 1000) / 1000);

export function isRefaceCabinet(item: PlacedCabinet): boolean {
  if (item.placement === "appliance" || isApplianceCode(item.masterCode) || isFillerItem(item) || isPanelItem(item)) return false;
  return item.placement === "base" || item.placement === "wall" || item.placement === "tall";
}

const cabinetKey = (item: PlacedCabinet) => [item.uid, item.masterCode, item.width, item.height].join("|");
const hasOwnFronts = (item: PlacedCabinet) => Boolean(item.refaceFronts) && item.refaceFrontsFor === cabinetKey(item);

export const storeRefaceFronts = (item: PlacedCabinet, fronts: FlipLayoutItemDraft["fronts"]): PlacedCabinet => ({ ...item, refaceFronts: fronts, refaceFrontsFor: cabinetKey(item) });

/** Gives every cabinet its door and drawer spaces, with typical sizes in the blank ones, so they save with the design. */
export function withRefaceFronts(placed: PlacedCabinet[]): PlacedCabinet[] {
  let changed = false;
  const next = placed.map((item) => {
    if (!isRefaceCabinet(item)) return item;
    const fronts = fillTypicalSizes(item, refaceFrontsFor(item));
    if (hasOwnFronts(item) && fronts === item.refaceFronts) return item;
    changed = true;
    return storeRefaceFronts(item, fronts);
  });
  return changed ? next : placed;
}

/** Fronts already on the sheet, or a typical size (never confirmed) for each door and drawer the cabinet has. */
export function refaceFrontsFor(item: PlacedCabinet): FlipLayoutItemDraft["fronts"] {
  if (item.refaceFronts && hasOwnFronts(item)) return item.refaceFronts;
  // The same counts the Designer draws, so the picture and the list always agree.
  const { doors, drawers } = resolveDoorDrawerCounts(item);
  // A sink base has a false drawer front. It opens nothing, but it is refaced like the rest.
  const falseFront = drawers === 0 && doors > 0 && /^(?:SB|CSB)\d/i.test(item.masterCode ?? "") && !/farm|apron/i.test(item.description ?? "");
  return fillTypicalSizes(item, setFrontCounts([], falseFront ? 1 : drawers, doors));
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

type Fronts = FlipLayoutItemDraft["fronts"];
type Front = Fronts[number];
const confirmed = (front: Front | undefined) => Boolean(front?.tapeConfirmed) && frontInches(front!.widthText) != null && frontInches(front!.heightText) != null;
const countOf = (fronts: Fronts, kind: Front["kind"]) => fronts.filter((front) => front.kind === kind).length;

/** Only a blank size, or one copied earlier and not touched since, is replaced. The piece stays red. */
function copySize(front: Front, size: { width?: string; height?: string }): Front {
  if (front.tapeConfirmed) return front;
  const next = { ...front };
  if (size.width && (!front.widthText.trim() || front.widthText === front.filledWidth)) next.widthText = next.filledWidth = size.width;
  if (size.height && (!front.heightText.trim() || front.heightText === front.filledHeight)) next.heightText = next.filledHeight = size.height;
  return next.widthText === front.widthText && next.heightText === front.heightText ? front : next;
}

const boxesOf = (item: PlacedCabinet, fronts: Fronts) => frontBoxes(
  { kind: item.placement === "wall" ? "wall_cabinet" : item.placement === "tall" ? "tall_cabinet" : "base_cabinet", bbox: null, fronts },
  { left: 0, bottom: item.placement === "wall" ? 54 : 0, width: item.width, height: item.height ?? 0 },
);

/**
 * Saves one cabinet's fronts. A piece that was just confirmed fills in the sizes
 * that have to match it:
 *   - drawers in a stack share a width, and side-by-side pieces share both sizes
 *   - a cabinet of the same width with the same number of doors (a W36 over a
 *     B36) shares the door width, never the height
 * Nothing is ever confirmed for the customer. Every piece stays red until checked.
 */
export function applyRefaceFronts(placed: PlacedCabinet[], uid: string, fronts: Fronts): PlacedCabinet[] {
  const source = placed.find((item) => item.uid === uid);
  if (!source) return placed;
  const earlier = refaceFrontsFor(source);
  const before = new Map(earlier.map((front) => [front.uid, front]));
  const recounted = fronts.length !== earlier.length || fronts.some((front) => !before.has(front.uid));
  const justConfirmed = fronts.filter((front) => {
    const old = before.get(front.uid);
    return confirmed(front) && !(confirmed(old) && old!.widthText === front.widthText && old!.heightText === front.heightText);
  });
  // Only a new door or drawer count refills: a box the customer just emptied stays empty while they type.
  let own = recounted ? fillTypicalSizes(source, fronts, earlier) : fronts;
  const boxes = boxesOf(source, fronts);
  for (const done of justConfirmed) {
    const from = boxes[fronts.indexOf(done)]!;
    own = own.map((front, index) => {
      if (front.uid === done.uid || front.kind !== done.kind) return front;
      const box = boxes[index]!;
      const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
      const sameRow = near(box.y, from.y) && near(box.height, from.height);
      const sameColumn = near(box.x, from.x) && near(box.width, from.width);
      return sameRow || sameColumn ? copySize(front, { width: done.widthText, height: sameRow ? done.heightText : undefined }) : front;
    });
  }
  const door = justConfirmed.find((front) => front.kind === "door");
  const doors = countOf(fronts, "door");
  return placed.map((item) => {
    if (item.uid === uid) return storeRefaceFronts(item, own);
    if (!door || !isRefaceCabinet(item) || item.width !== source.width || item.isCornerCabinet !== source.isCornerCabinet) return item;
    const theirs = refaceFrontsFor(item);
    if (countOf(theirs, "door") !== doors) return item;
    const next = theirs.map((front) => (front.kind === "door" ? copySize(front, { width: door.widthText }) : front));
    return next.some((front, index) => front !== theirs[index]) ? storeRefaceFronts(item, next) : item;
  });
}

/** How many pieces still need the customer's check. The price stays locked until none do. */
export function refaceProgress(walls: readonly DesignerRefaceWall[]): { done: number; total: number; ready: boolean } {
  const items = walls.flatMap((wall) => wall.items);
  const fronts = items.flatMap((item) => item.fronts);
  const done = fronts.filter(confirmed).length;
  return { done, total: fronts.length, ready: fronts.length > 0 && done === fronts.length && items.every((item) => item.fronts.length > 0) };
}

const csvCell = (value: string | number) => {
  const raw = String(value);
  // A leading = + - @ would run as a formula in a spreadsheet.
  return `"${(/^[=+\-@]/.test(raw) ? `'${raw}` : raw).replace(/"/g, '""')}"`;
};

/** The vendor's cut list, one row per piece, numbered as in the drawing. Null until every piece is checked. */
export function refaceCutListCsv(walls: readonly DesignerRefaceWall[], materialName: string): string | null {
  if (!refaceProgress(walls).ready) return null;
  const rows: (string | number)[][] = [["Wall", "Piece", "Cabinet", "Description", "Type", "Width (in)", "Height (in)", "Qty", "Material"]];
  for (const wall of walls) {
    // Same left-to-right order as the numbers on the drawing.
    const items = [...wall.items].sort((a, b) => Number(a.leftText) - Number(b.leftText));
    items.forEach((item, index) => {
      const names = frontNames(item.fronts, frontBoxes(item, { left: 0, bottom: Number(item.bottomText), width: Number(item.widthText), height: Number(item.heightText) }));
      item.fronts.forEach((front, at) => rows.push([
        wall.label, `${index + 1}${String.fromCharCode(97 + at)}`, item.label, names[at]!, front.kind === "door" ? "Door" : "Drawer front",
        frontInches(front.widthText)!, frontInches(front.heightText)!, 1, materialName,
      ]));
    });
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
