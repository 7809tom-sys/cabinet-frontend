import { describe, expect, it } from "vitest";
import { addFlipWallFillers, checkFlipDesign } from "./flipDesignCheck";
import { mapFlipHandoffToDesigner } from "./flipDesignerHandoff";
import { buildFlipDesignerHandoffPayload, type FlipDesignerMode } from "./flipPhase3Quote";

const it_ = (kind: string, label: string, leftIn: number, widthIn: number, extra = {}) => ({ kind, label, leftIn, widthIn, heightIn: null, bottomIn: 0, ...extra });
const wall = (items: ReturnType<typeof it_>[], lengthIn = 120, id = 1, label = "Back") => ({ id, label, kind: "back", lengthIn, items });
const fridgeRun = [it_("refrigerator", "Fridge", 0, 36), it_("base_cabinet", "B24", 36, 24), it_("range", "Range", 60, 30), it_("base_cabinet", "B30", 90, 30)];
const open = (mode: FlipDesignerMode) => mapFlipHandoffToDesigner(buildFlipDesignerHandoffPayload({ walls: [wall(fridgeRun)], widthIn: 120, depthIn: 120, ceilingHeightIn: 96, isAda: false, mode, roomType: "kitchen" })).placed.map((c) => [c.masterCode, c.wallOffset, c.width]);

describe("Flip design check", () => {
  it("flags a refrigerator or pantry door tight to a wall at either end", () => {
    expect(checkFlipDesign([wall(fridgeRun)])[0]?.message).toMatch(/refrigerator.*left.*filler/i);
    expect(checkFlipDesign([wall([it_("base_cabinet", "B36", 0, 36), it_("tall_cabinet", "Pantry", 36, 24)], 60)])[0]?.message).toMatch(/pantry.*right.*filler/i);
  });

  it("puts the filler in for a new kitchen without moving the range", () => {
    expect(open("new_construction")).toEqual(expect.arrayContaining([["BF9", 0, 3], ["FRIDGE-36", 3, 36], ["B21", 39, 21], ["RANGE-30", 60, 30]]));
  });

  it("leaves the customer's cabinets alone for refacing", () => {
    expect(open("reface")).toEqual([["FRIDGE-36", 0, 36], ["B24", 36, 24], ["RANGE-30", 60, 30], ["B30", 90, 30]]);
  });

  it("works on the right end, clears the flag, and does not add a second filler", () => {
    const once = addFlipWallFillers([it_("base_cabinet", "B36", 0, 36), it_("tall_cabinet", "Pantry", 36, 24)], 60);
    expect(once.added).toHaveLength(1);
    expect(once.items.map((i) => [i.leftIn, i.widthIn])).toEqual([[0, 33], [33, 24], [57, 3]]);
    expect(checkFlipDesign([wall(once.items, 60)])).toEqual([]);
    expect(addFlipWallFillers(once.items, 60).added).toEqual([]);
  });

  it("only flags it when a sink base is the only neighbour", () => {
    expect(addFlipWallFillers([it_("refrigerator", "Fridge", 0, 36), it_("base_cabinet", "Sink base", 36, 36)], 72).added).toEqual([]);
  });

  it("flags a dishwasher on the wrong wall, uneven hutches and overlaps", () => {
    const text = checkFlipDesign([
      wall([it_("base_cabinet", "Sink base", 0, 36)], 120, 1, "Right"),
      wall([it_("dishwasher", "DW", 0, 24), it_("base_cabinet", "B24", 20, 24)], 120, 2, "Long wall"),
      wall([it_("wall_cabinet", "H1", 0, 36, { bottomIn: 36, heightIn: 48 }), it_("wall_cabinet", "H2", 96, 24, { bottomIn: 36, heightIn: 48 })], 120, 3, "Hutch"),
    ]).map((flag) => flag.message).join(" ");
    expect(text).toMatch(/dishwasher is not near the sink/);
    expect(text).toMatch(/do not match \(36 in and 24 in\)/);
    expect(text).toMatch(/overlap/);
  });
});
