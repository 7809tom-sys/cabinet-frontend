/**
 * Five-piece-flat shaker drawer rails are a hardcoded 1.6 in (Tom, Dec 2 2026,
 * 3:47 AM CT; standing rule 3:48 AM CT). A stored railWidth does not replace it.
 * Door rails stay 2.75 in. Slab drawer fronts have no rails. Slim-shaker and
 * raised-panel geometry is not this rule.
 */
import { describe, expect, it } from "vitest";
import {
  dlShakerDoorBox,
  raisedPanelDoorBox,
  slabDoorBox,
  slimShakerDoorBox,
} from "./doorBoxBlueprint";
import {
  REGULAR_SHAKER_FRAME_IN,
  SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN,
  shakerDrawerStileIn,
  shakerDrawerTopBottomRailIn,
} from "./shakerFrameRule";

const FACE_MARGIN_IN = 0.12;
const CLAMP_BELOW_IN = SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN * 2 + FACE_MARGIN_IN * 2; // 3.44

describe("five-piece-flat shaker drawer rails (Tom, Dec 2 2026)", () => {
  it("hard-codes 1.6 in top and bottom rails, and 2.75 in door and drawer stiles", () => {
    expect(SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN).toBe(1.6);
    expect(REGULAR_SHAKER_FRAME_IN).toBe(2.75);
  });

  it("gives every five-piece-flat drawer 1.6 in rails even when a stored railWidth is 3, 2.75, or something else", () => {
    for (const stored of [3, 2.75, 2, 1, null, undefined]) {
      for (const size of [
        [15, 6],
        [24, 5.7],
        [12, 5.25],
        [15, 7],
      ] as const) {
        const box = dlShakerDoorBox(size[0], size[1], stored, "drawer");
        expect(box.kind, `stored=${stored} size=${size}`).toBe("dl-shaker");
        expect(box.smallFrontSlab).toBe(false);
        expect(box.railIn).toBe(1.6);
        expect(box.stileIn).toBe(2.75);
        expect(box.pieces.find((piece) => piece.id === "top-rail")!.heightIn).toBe(1.6);
        expect(box.pieces.find((piece) => piece.id === "bottom-rail")!.heightIn).toBe(1.6);
        expect(box.pieces.find((piece) => piece.id === "left-stile")!.widthIn).toBe(2.75);
        expect(box.pieces.find((piece) => piece.id === "right-stile")!.widthIn).toBe(2.75);
        expect(shakerDrawerTopBottomRailIn(size[1])).toBe(1.6);
        expect(shakerDrawerStileIn(size[0])).toBe(2.75);
      }
    }
  });

  it("keeps door rails and stiles at 2.75 in", () => {
    for (const stored of [3, 2.75, null]) {
      const door = dlShakerDoorBox(15, 30, stored);
      expect(door.railIn).toBe(2.75);
      expect(door.stileIn).toBe(2.75);
      expect(door.frameIn).toBe(2.75);
      expect(door.pieces.find((piece) => piece.id === "top-rail")!.heightIn).toBe(2.75);
      expect(door.pieces.find((piece) => piece.id === "bottom-rail")!.heightIn).toBe(2.75);
    }
  });

  it("leaves the existing short-drawer clamp in place; it kicks in under 3.44 in", () => {
    expect(CLAMP_BELOW_IN).toBeCloseTo(3.44, 10);
    expect(shakerDrawerTopBottomRailIn(3.44)).toBeCloseTo(1.6, 10);
    expect(shakerDrawerTopBottomRailIn(3.44 - 1e-9)).toBeLessThan(1.6);
    // 3 / 2 - 0.12 = 1.38, same as when the rails were 2 in.
    expect(shakerDrawerTopBottomRailIn(3)).toBeCloseTo(1.38, 10);
    expect(dlShakerDoorBox(15, 3, 3, "drawer").railIn).toBeCloseTo(1.38, 2);
  });
});

describe("non-shaker and slab drawer boxes are not this 1.6 in rule", () => {
  it("keeps a slab box as one flat panel with no rails", () => {
    const slab = slabDoorBox(15, 6);
    expect(slab.kind).toBe("slab");
    expect(slab.pieces).toHaveLength(1);
    expect(slab.pieces[0]!.id).toBe("slab");
    expect(slab.railIn ?? 0).toBeFalsy();
  });

  it("keeps slim-shaker drawer-sized fronts on the 1 in slim frame, not 1.6", () => {
    const slim = slimShakerDoorBox(15, 6);
    expect(slim.kind).toBe("slim-shaker");
    expect(slim.frameIn).toBe(1);
    expect(slim.pieces.find((piece) => piece.id === "top-rail")!.heightIn).toBe(1);
  });

  it("keeps raised-panel drawer-sized fronts on the 2.5 in raised frame, not 1.6", () => {
    const raised = raisedPanelDoorBox(15, 6);
    expect(raised.kind).toBe("raised-panel");
    expect(raised.frameIn).not.toBe(1.6);
    expect(raised.pieces.find((piece) => piece.id === "top-rail")!.heightIn).not.toBe(1.6);
  });
});
