/** Doors and drawer fronts of one cabinet, for a refacing job. Every piece is ordered by its own size. */
import { parseInchInput } from "@shared/flipMyKitchen";
import { makeFlipFrontUid, type FlipLayoutFrontDraft, type FlipLayoutItemDraft } from "@/components/flip/flipLayoutDraft";

export type FrontBox = { x: number; y: number; width: number; height: number };
type CabinetBox = { left: number; bottom: number; width: number; height: number };

const TOE_KICK_IN = 4.5;
const TOP_DRAWER_IN = 6;
export const MAX_FRONTS_OF_A_KIND = 6;

export const frontInches = (text: string): number | null => {
  const value = parseInchInput(text.trim());
  return value != null && value > 0 ? value : null;
};

export function blankFront(kind: FlipLayoutFrontDraft["kind"]): FlipLayoutFrontDraft {
  return {
    uid: makeFlipFrontUid(), kind, label: kind === "door" ? "Door" : "Drawer front", widthText: "", heightText: "",
    confidence: 1, source: "customer", needsInput: true, needsInputReason: "Measure this piece.", tapeConfirmed: false,
  };
}

/** Set how many drawers and doors a cabinet has. Sizes already entered are kept. */
export function setFrontCounts(fronts: readonly FlipLayoutFrontDraft[], drawers: number, doors: number): FlipLayoutFrontDraft[] {
  const take = (kind: FlipLayoutFrontDraft["kind"], count: number) => {
    const have = fronts.filter((front) => front.kind === kind).slice(0, count);
    return [...have, ...Array.from({ length: Math.max(0, count - have.length) }, () => blankFront(kind))];
  };
  return [...take("drawer_front", drawers), ...take("door", doors)];
}

/** Where each front sits on the drawn cabinet, measured from the left wall end and up from the floor. */
export function frontBoxes(item: Pick<FlipLayoutItemDraft, "kind" | "bbox" | "fronts">, cabinet: CabinetBox): FrontBox[] {
  const { fronts, bbox } = item;
  const top = cabinet.bottom + cabinet.height;
  if (bbox && bbox[2]! > 0 && bbox[3]! > 0 && fronts.every((front) => front.bbox && front.bbox.length >= 4)) {
    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    return fronts.map((front) => {
      const [x, y, w, h] = front.bbox as [number, number, number, number];
      const from = clamp((x - bbox[0]!) / bbox[2]!);
      const to = clamp((x + w - bbox[0]!) / bbox[2]!);
      const high = clamp((y - bbox[1]!) / bbox[3]!);
      const low = clamp((y + h - bbox[1]!) / bbox[3]!);
      return { x: cabinet.left + from * cabinet.width, y: top - low * cabinet.height, width: (to - from) * cabinet.width, height: (low - high) * cabinet.height };
    });
  }
  const drawers = fronts.filter((front) => front.kind === "drawer_front").length;
  const doors = fronts.length - drawers;
  const floor = cabinet.bottom + (cabinet.bottom < 1 ? Math.min(TOE_KICK_IN, cabinet.height / 4) : 0);
  const face = top - floor;
  const drawerRow = doors > 0 && drawers > 0 ? Math.min(TOP_DRAWER_IN, face / 3) : 0;
  const doorRows = item.kind === "tall_cabinet" && doors > 2 ? 2 : 1;
  const doorColumns = Math.ceil(doors / doorRows);
  // A stack of three has a short top drawer over two equal ones.
  const stack = drawers === 3 && face > 18 ? [TOP_DRAWER_IN, (face - TOP_DRAWER_IN) / 2, (face - TOP_DRAWER_IN) / 2] : Array.from({ length: drawers }, () => face / Math.max(1, drawers));
  let drawer = 0;
  let door = 0;
  return fronts.map((front) => {
    if (front.kind === "drawer_front") {
      const index = drawer++;
      if (doors > 0) return { x: cabinet.left + (index * cabinet.width) / drawers, y: top - drawerRow, width: cabinet.width / drawers, height: drawerRow };
      const above = stack.slice(0, index).reduce((sum, height) => sum + height, 0);
      return { x: cabinet.left, y: top - above - stack[index]!, width: cabinet.width, height: stack[index]! };
    }
    const index = door++;
    const row = Math.floor(index / Math.max(1, doorColumns));
    const height = (face - drawerRow) / doorRows;
    return { x: cabinet.left + ((index % doorColumns) * cabinet.width) / doorColumns, y: top - drawerRow - (row + 1) * height, width: cabinet.width / doorColumns, height };
  });
}

/** "Left drawer", "Top drawer", "Right door": what a person would call it, from where it sits. */
export function frontNames(fronts: readonly FlipLayoutFrontDraft[], boxes: readonly FrontBox[]): string[] {
  return fronts.map((front, index) => {
    const word = front.kind === "door" ? "door" : "drawer";
    const same = fronts.map((_, at) => at).filter((at) => fronts[at]!.kind === front.kind);
    if (same.length === 1) return word === "door" ? "Door" : "Drawer";
    const middleX = (at: number) => boxes[at]!.x + boxes[at]!.width / 2;
    const middleY = (at: number) => boxes[at]!.y + boxes[at]!.height / 2;
    const level = same.filter((at) => Math.abs(middleY(at) - middleY(index)) < Math.max(1, boxes[index]!.height / 2)).sort((a, b) => middleX(a) - middleX(b));
    const column = same.filter((at) => Math.abs(middleX(at) - middleX(index)) < Math.max(1, boxes[index]!.width / 2)).sort((a, b) => middleY(b) - middleY(a));
    const place = (list: number[], first: string, last: string) => {
      if (list.length < 2) return "";
      const at = list.indexOf(index);
      return at === 0 ? first : at === list.length - 1 ? last : list.length === 3 ? "middle" : `number ${at + 1}`;
    };
    const name = [place(column, "top", "bottom"), place(level, "left", "right")].filter(Boolean).join(" ");
    const full = name ? `${name} ${word}` : `${word} ${same.indexOf(index) + 1}`;
    return full[0]!.toUpperCase() + full.slice(1);
  });
}

/** A front that is bigger than its own cabinet was typed wrong. */
export function frontProblem(front: Pick<FlipLayoutFrontDraft, "widthText" | "heightText">, cabinet: { width: number; height: number }): string | null {
  const width = frontInches(front.widthText);
  const height = frontInches(front.heightText);
  if (width == null || height == null) return "Type its width and height, like 17 1/2.";
  if (cabinet.width > 0 && width > cabinet.width + 1) return "That is wider than the cabinet. Please check it.";
  if (cabinet.height > 0 && height > cabinet.height + 1) return "That is taller than the cabinet. Please check it.";
  return null;
}
