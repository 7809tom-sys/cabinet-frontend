/** Ten kitchens whose every size is known, for the blind picture test. */
import type { FlipDesignerWallPayload, FlipLayoutItem } from "@/lib/flipPhase3Quote";

const HEIGHT: Record<string, [number, number]> = {
  base_cabinet: [34.5, 0], wall_cabinet: [30, 54], tall_cabinet: [84, 0], refrigerator: [70, 0],
  range: [36, 0], dishwasher: [34.5, 0], hood: [18, 66], window: [36, 42],
};
const it = (kind: string, leftIn: number, widthIn: number, label = "", heightIn?: number, bottomIn?: number): FlipLayoutItem =>
  ({ kind, label, leftIn, widthIn, heightIn: heightIn ?? HEIGHT[kind]![0], bottomIn: bottomIn ?? HEIGHT[kind]![1] });
const B = (left: number, width: number, label = "Base") => it("base_cabinet", left, width, label);
const W = (left: number, width: number) => it("wall_cabinet", left, width, "Upper");
const SB = (left: number, width = 36) => B(left, width, "Sink base");
const ERB = (left: number, width = 36) => B(left, width, `Easy Reach corner base ERB${width}`);
const RANGE = (left: number) => it("range", left, 30, "Range");
const HOOD = (left: number) => it("hood", left, 30, "Hood");
const DW = (left: number) => it("dishwasher", left, 24, "Dishwasher");
const FR = (left: number) => it("refrigerator", left, 36, "Refrigerator");
const TALL = (left: number, width = 24) => it("tall_cabinet", left, width, "Pantry");
const WIN = (left: number, width = 36) => it("window", left, width, "Window");
const HUTCH = (left: number, width: number) => it("wall_cabinet", left, width, "Hutch", 48, 36);
const wall = (id: number, kind: string, lengthIn: number, items: FlipLayoutItem[]): FlipDesignerWallPayload => ({ id, label: kind, kind, lengthIn, items });

export const FLIP_BLIND_KITCHENS: ReadonlyArray<{ name: string; walls: FlipDesignerWallPayload[] }> = [
  { name: "Straight 12 ft", walls: [wall(1, "back", 144, [B(0, 24), RANGE(24), B(54, 18), SB(72), DW(108), B(132, 12), W(0, 24), HOOD(24), W(54, 18), WIN(72), W(108, 24)])] },
  { name: "Straight with fridge", walls: [wall(1, "back", 156, [B(3, 36), RANGE(39), B(69, 15), SB(84, 33), B(117, 3 + 0, "Base filler"), FR(120), W(3, 36), HOOD(39), W(69, 15), WIN(84, 33)].filter((item) => item.widthIn! > 3))] },
  { name: "Hutch wall", walls: [wall(1, "back", 132, [B(0, 30), B(30, 36), B(66, 36), B(102, 30), HUTCH(0, 30), HUTCH(102, 30)])] },
  { name: "L right", walls: [wall(1, "back", 144, [B(0, 30), RANGE(30), B(60, 24), B(84, 24), ERB(108), W(0, 30), HOOD(30), W(60, 24), W(84, 24)]), wall(2, "right", 120, [SB(36), DW(72), B(96, 24), WIN(36), W(96, 24)])] },
  { name: "L left", walls: [wall(1, "back", 138, [ERB(0), B(36, 21), RANGE(57), B(87, 15), B(102, 36), W(36, 21), HOOD(57), W(87, 15), W(102, 36)]), wall(2, "left", 126, [B(0, 30), DW(30), SB(54), W(0, 30), WIN(54)])] },
  { name: "L right with ERB33", walls: [wall(1, "back", 135, [TALL(0), B(24, 18), RANGE(42), B(72, 30), ERB(102, 33), W(24, 18), HOOD(42), W(72, 30)]), wall(2, "right", 114, [DW(33), SB(57), B(93, 21), WIN(57), W(93, 21)])] },
  { name: "L left with fridge", walls: [wall(1, "back", 150, [ERB(0), SB(36), DW(72), B(96, 15), FR(111), W(96, 15), WIN(36)]), wall(2, "left", 111, [B(0, 24), RANGE(24), B(54, 21), W(0, 24), HOOD(24), W(54, 21)])] },
  { name: "U equal", walls: [wall(1, "back", 156, [ERB(0), B(36, 24), SB(60), DW(96), ERB(120), WIN(60), W(36, 24), W(96, 24)]), wall(2, "left", 120, [B(0, 30), RANGE(30), B(60, 24), W(0, 30), HOOD(30), W(60, 24)]), wall(3, "right", 120, [B(36, 30), B(66, 18), B(84, 36), W(36, 30), W(66, 18), W(84, 36)])] },
  { name: "U uneven", walls: [wall(1, "back", 144, [ERB(0), SB(36), B(72, 12), DW(84), ERB(108), WIN(36), W(72, 12), W(84, 24)]), wall(2, "left", 132, [TALL(0), B(24, 27), B(51, 24), B(75, 21), W(24, 27), W(51, 24), W(75, 21)]), wall(3, "right", 105, [B(36, 18), RANGE(54), B(84, 21), W(36, 18), HOOD(54), W(84, 21)])] },
  { name: "U small", walls: [wall(1, "back", 120, [ERB(0), B(36, 12), SB(48), ERB(84), WIN(48)]), wall(2, "left", 96, [B(0, 30), RANGE(30), W(0, 30), HOOD(30)]), wall(3, "right", 96, [DW(36), B(60, 36), W(36, 24), W(60, 36)])] },
];
