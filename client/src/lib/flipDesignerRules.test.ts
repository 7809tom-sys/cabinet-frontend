import { describe, expect, it } from "vitest";
import { applyFlipDesignerRules } from "@/lib/flipDesignerRules";
import { mapFlipHandoffToDesigner } from "@/lib/flipDesignerHandoff";
import { buildFlipDesignerHandoffPayload, type FlipLayoutItem } from "@/lib/flipPhase3Quote";

const item = (kind: string, leftIn: number, widthIn: number, extra: Partial<FlipLayoutItem> = {}) =>
  ({ kind, label: "", leftIn, widthIn, heightIn: kind === "wall_cabinet" ? 30 : 34.5, bottomIn: kind === "wall_cabinet" ? 54 : 0, ...extra }) as FlipLayoutItem;
const base = (leftIn: number, widthIn: number, label = "") => item("base_cabinet", leftIn, widthIn, { label });
const bridge = (leftIn: number, widthIn: number) => item("wall_cabinet", leftIn, widthIn, { heightIn: 12, bottomIn: 72 });
const spans = (items: readonly FlipLayoutItem[], kind: string) =>
  items.filter((entry) => entry.kind === kind).map((entry) => [entry.leftIn, entry.widthIn]).sort((a, b) => Number(a[0]) - Number(b[0]));
const overlaps = (items: readonly FlipLayoutItem[]) => {
  const floor = items.filter((entry) => entry.kind !== "wall_cabinet").sort((a, b) => Number(a.leftIn) - Number(b.leftIn));
  return floor.some((entry, index) => index > 0 && Number(floor[index - 1]!.leftIn) + Number(floor[index - 1]!.widthIn) - Number(entry.leftIn) > 0.6);
};

describe("designer rules on a Flip layout", () => {
  it("turns two 1812s over a refrigerator into one 3612, in refacing too", () => {
    const items = [base(0, 24), item("refrigerator", 24, 36), bridge(24, 18), bridge(42, 18), base(60, 24)];
    for (const mode of ["new_construction", "refacing"]) {
      const result = applyFlipDesignerRules(items, 84, mode);
      expect(spans(result.items, "wall_cabinet")).toEqual([[24, 36]]);
      expect(result.corrections[0]).toContain("one 36 in bridge cabinet");
    }
  });
  it("puts a 1.5 in filler beside the lazy Susan", () => {
    const result = applyFlipDesignerRules([base(0, 36, "LS36"), base(37.5, 24), item("range", 61.5, 30)], 91.5, "new_construction");
    expect(spans(result.items, "base_filler")).toEqual([[36, 1.5]]);
    expect(result.corrections).toEqual(["Added a 1.5 in filler beside the corner cabinet."]);
  });
  it("never leaves a filler in the middle of a run", () => {
    const upper = item("wall_cabinet", 51, 24);
    const result = applyFlipDesignerRules([item("range", 0, 30), base(30, 18), base(51, 24), upper], 75, "new_construction");
    expect(spans(result.items, "base_cabinet")).toEqual([[30, 18], [48, 24]]);
    expect(spans(result.items, "base_filler")).toEqual([[72, 3]]);
    expect(spans(result.items, "wall_cabinet")).toEqual([[48, 24]]);
  });
  it("leaves a real opening alone", () => {
    const items = [base(0, 24), base(48, 24)];
    expect(applyFlipDesignerRules(items, 72, "new_construction")).toEqual({ items, corrections: [] });
  });
  it("trims a base that overlaps its neighbor", () => {
    const result = applyFlipDesignerRules([base(0, 27), item("range", 24, 30), base(54, 18)], 72, "new_construction");
    expect(spans(result.items, "base_cabinet")).toEqual([[0, 24], [54, 18]]);
  });
  it("matches the two end hutches and the bases under them", () => {
    const hutch = (leftIn: number, widthIn: number) => item("wall_cabinet", leftIn, widthIn, { heightIn: 54, bottomIn: 36 });
    const result = applyFlipDesignerRules([base(0, 24), base(24, 36), base(60, 36), base(96, 30), hutch(0, 24), hutch(96, 30)], 126, "new_construction");
    expect(spans(result.items, "wall_cabinet")).toEqual([[0, 27], [99, 27]]);
    expect(spans(result.items, "base_cabinet")).toEqual([[0, 27], [27, 36], [63, 36], [99, 27]]);
  });
  it("never resizes, moves or adds anything else in a refacing job", () => {
    const items = [base(0, 27), item("range", 24, 30), base(56, 18), item("refrigerator", 74, 36)];
    expect(applyFlipDesignerRules(items, 110, "refacing")).toEqual({ items, corrections: [] });
  });
  it("gives the same answer when it runs twice, and never makes an overlap", () => {
    let seed = 11;
    const pick = <T,>(list: readonly T[]) => { seed = (seed * 1103515245 + 12345) % 2147483648; return list[Math.floor((seed / 2147483648) * list.length)]!; };
    for (let run = 0; run < 3000; run += 1) {
      const items: FlipLayoutItem[] = [];
      let at = pick([0, 0, 1.5, 3]);
      for (let index = 0; index < 6; index += 1) {
        const kind = pick(["base_cabinet", "base_cabinet", "base_cabinet", "range", "refrigerator", "dishwasher"]);
        const width = kind === "range" ? 30 : kind === "refrigerator" ? 36 : kind === "dishwasher" ? 24 : pick([12, 15, 18, 24, 30, 36]);
        items.push(item(kind, at, width, { label: index === 0 && kind === "base_cabinet" && width === 36 ? "ERB36" : "" }));
        if (kind === "base_cabinet" && pick([true, false])) items.push(item("wall_cabinet", at, width));
        at += width + pick([0, 0, 0, 1, 1.5, 3, 20]);
      }
      const once = applyFlipDesignerRules(items, at, "new_construction");
      expect(overlaps(once.items)).toBe(false);
      expect(once.items.every((entry) => Number(entry.leftIn) >= -0.01 && Number(entry.leftIn) + Number(entry.widthIn) <= at + 0.01)).toBe(true);
      expect(applyFlipDesignerRules(once.items, at, "new_construction").items).toEqual(once.items);
    }
  });
  it("runs when the layout enters the designer, corner first", () => {
    const wall = (id: number, kind: string, lengthIn: number, items: FlipLayoutItem[]) => ({ id, label: `${kind} wall`, kind, lengthIn, items });
    const payload = buildFlipDesignerHandoffPayload({
      projectId: 1, isAda: false, mode: "new_construction", roomType: "kitchen", widthIn: 145.5, depthIn: 120, ceilingHeightIn: 96,
      walls: [wall(1, "back", 145.5, [item("range", 0, 30), base(30, 36), base(66, 42)]), wall(2, "right", 120, [base(37.5, 24), item("refrigerator", 61.5, 36)])],
    } as never);
    const designer = mapFlipHandoffToDesigner(payload);
    expect(designer.placed.some((entry) => /^ERB36/.test(entry.masterCode))).toBe(true);
    expect(designer.placed.some((entry) => entry.category === "Filler" && entry.width === 1.5)).toBe(true);
    expect(designer.corrections.map((entry) => entry.message)).toEqual(expect.arrayContaining(["Put the right corner cabinet in the corner.", "Added a 1.5 in filler beside the corner cabinet."]));
  });
});
