import { describe, expect, it } from "vitest";
import {
  REFRIGERATOR_EXTRA_OPENING_IN,
  REFRIGERATOR_INSIDE_FILLER_IN,
  REFRIGERATOR_RUN_END_FILLER_IN,
  planRefrigeratorEnclosure,
} from "./refrigeratorEnclosure";

describe("refrigerator enclosure plan", () => {
  it("frames a 36 in refrigerator 1 in wider, so nothing touches", () => {
    const plan = planRefrigeratorEnclosure({ fridgeWidthIn: 36, panelChoice: "both" });
    expect(plan.openingIn).toBe(36 + REFRIGERATOR_EXTRA_OPENING_IN);
    expect(plan.openingIn).toBe(37);
  });

  it("puts the tall filler and the 1/2 in inside filler on a wall side, panel on the open side", () => {
    const plan = planRefrigeratorEnclosure({ fridgeWidthIn: 36, wallSide: "left", panelChoice: "both" });
    expect(plan.wallSide).toBe("left");
    // The wall side never gets a panel; the open side does.
    expect(plan.panelSides).toEqual(["right"]);
    // Fillers are INSIDE, and only on the wall side when there is a wall.
    expect(plan.insideFillers).toEqual([{ side: "left", widthIn: REFRIGERATOR_INSIDE_FILLER_IN }]);
  });

  it("panels both sides with inside fillers when there is no wall", () => {
    const plan = planRefrigeratorEnclosure({ fridgeWidthIn: 36, wallSide: null, panelChoice: "both" });
    expect(plan.panelSides).toEqual(["left", "right"]);
    expect(plan.insideFillers).toEqual([
      { side: "left", widthIn: REFRIGERATOR_INSIDE_FILLER_IN },
      { side: "right", widthIn: REFRIGERATOR_INSIDE_FILLER_IN },
    ]);
  });

  it("honours a single-side panel choice", () => {
    expect(planRefrigeratorEnclosure({ fridgeWidthIn: 36, panelChoice: "right" }).panelSides).toEqual(["right"]);
    expect(planRefrigeratorEnclosure({ fridgeWidthIn: 36, panelChoice: "none" }).panelSides).toEqual([]);
  });

  it("adds the 1 in outside filler only when the run ends at a wall", () => {
    expect(planRefrigeratorEnclosure({ fridgeWidthIn: 36, runEndsAtWall: true }).runEndFillerIn).toBe(REFRIGERATOR_RUN_END_FILLER_IN);
    expect(planRefrigeratorEnclosure({ fridgeWidthIn: 36, runEndsAtWall: false }).runEndFillerIn).toBe(0);
  });

  it("says where each piece goes, so the report cannot disagree with the plan", () => {
    const plan = planRefrigeratorEnclosure({ fridgeWidthIn: 36, wallSide: "left", runEndsAtWall: true });
    const text = plan.notes.join(" ");
    expect(text).toContain("37 in opening");
    expect(text).toContain("tall filler inside on that side");
    expect(text).toContain("1 in filler between the base run and the wall");
  });
});
