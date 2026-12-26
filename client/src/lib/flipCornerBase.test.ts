import { describe, expect, it } from "vitest";
import { cabinetPlacementCollisionDetail } from "./design";
import { mapFlipHandoffToDesigner } from "./flipDesignerHandoff";
import { buildFlipDesignerHandoffPayload } from "./flipPhase3Quote";

const c = (kind: string, label: string, leftIn: number, widthIn: number) => ({ kind, label, leftIn, widthIn, heightIn: null, bottomIn: null });
type Item = ReturnType<typeof c>;
const open = (walls: Array<[kind: string, items: Item[]]>) =>
  mapFlipHandoffToDesigner(buildFlipDesignerHandoffPayload({
    walls: walls.map(([kind, items], index) => ({ id: index + 1, label: kind === "other" ? `Wall ${index + 1}` : kind, kind, lengthIn: kind === "back" || index === 0 ? 144 : 120, items })),
    widthIn: 144, depthIn: 120, ceilingHeightIn: 96, isAda: false, mode: "reface", roomType: "kitchen",
  }));
const corners = (design: ReturnType<typeof open>) => design.placed.filter((p) => /^(ERB|LS|BBC)/.test(p.masterCode)).map((p) => [p.masterCode, p.x, p.y, p.width, p.depth, p.rotation]);
const expectNoCollisions = ({ placed, room }: ReturnType<typeof open>) => {
  for (const item of placed) expect(cabinetPlacementCollisionDetail(item, placed.filter((other) => other !== item), room)).toBeNull();
};
const run = (from: number): Item[] => [c("base_cabinet", "B24", from, 24), c("base_cabinet", "B24", from + 24, 24)];

describe("Flip corner rule", () => {
  it.each(["right", "other"])("turns a plain 36 in base in an L corner into ERB36 (%s)", (kind) => {
    const design = open([[kind === "other" ? "other" : "back", [c("base_cabinet", "B36", 108, 36), ...run(60)]], [kind, run(36)]]);
    expect(corners(design)).toEqual([["ERB36", 108, 0, 36, 36, 90]]);
    expectNoCollisions(design);
  });
  it("adds ERB36 when the photos missed the corner, on the left too", () => {
    const design = open([["back", run(36)], ["left", run(36)]]);
    expect(corners(design)).toEqual([["ERB36", 0, 0, 36, 36, 0]]);
    expectNoCollisions(design);
  });
  it("puts one ERB36 in each corner of a U and counts a corner seen twice once", () => {
    const design = open([["back", [c("base_cabinet", "ER36", 0, 36), ...run(48), c("base_cabinet", "ER36", 108, 36)]], ["left", [c("base_cabinet", "ER36", 84, 36), ...run(36)]], ["right", [c("base_cabinet", "ER36", 0, 36), ...run(36)]]]);
    expect(corners(design).sort()).toEqual([["ERB36", 0, 0, 36, 36, 0], ["ERB36", 108, 0, 36, 36, 90]]);
    expectNoCollisions(design);
  });
  it("uses ERB33 when only 33 in is clear", () => {
    expect(corners(open([["back", run(36)], ["right", run(33)]]))[0]?.[0]).toBe("ERB33");
  });
  it("uses a blind corner when a dishwasher is too close, and keeps a real lazy Susan", () => {
    expect(corners(open([["back", [c("base_cabinet", "B36", 108, 36)]], ["right", [c("dishwasher", "DW", 27, 24)]]]))[0]?.[0]).toBe("BBC36");
    expect(corners(open([["back", [c("base_cabinet", "Lazy Susan LS36", 108, 36)]], ["right", run(36)]]))[0]?.[0]).toBe("LS36");
  });
  it("leaves a straight kitchen alone", () => {
    expect(corners(open([["back", [c("base_cabinet", "B36", 108, 36), ...run(60)]]]))).toEqual([]);
  });
});
