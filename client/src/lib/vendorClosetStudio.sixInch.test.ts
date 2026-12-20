import { describe, expect, it } from "vitest";
import {
  addStudioCornerShelf, autoBuildStudio, configureStudioBayCut, createStudioDesign, restoreStudioDesign, snapStudioPart, studioBays, studioIsSixInchWidth, studioSnapSixInchWidth,
  studioStockWidth, studioTakeoff, STUDIO_SIX_INCH_WIDTHS, STUDIO_STOCK_WIDTHS, STUDIO_WALLS,
  CLOZX_END_GAP_MAX_IN, CLOZX_END_GAP_MIN_IN,
} from "./vendorClosetStudio";
import { CLOZX_PARTS } from "./clozxCatalog";
import { REACH_IN_CLOSET_PRESETS, WALK_IN_CLOSET_PRESETS } from "./closetRoomPresets";

describe("CLOzX 6-inch module defaults", () => {
  it("lists the standard 6-inch widths from 12 in through 42 in", () => {
    expect(STUDIO_SIX_INCH_WIDTHS).toEqual([12, 18, 24, 30, 36, 42]);
    expect(STUDIO_STOCK_WIDTHS).toEqual(STUDIO_SIX_INCH_WIDTHS);
    expect(studioSnapSixInchWidth(22.5, 24)).toBe(24);
    expect(studioSnapSixInchWidth(20, 24)).toBe(18);
    expect(studioIsSixInchWidth(24)).toBe(true);
    expect(studioIsSixInchWidth(22.5)).toBe(false);
  });

  it("auto-builds every room preset with 6-inch modules and no automatic custom cuts", () => {
    const rooms = [
      ...REACH_IN_CLOSET_PRESETS.map((preset) => ({ wallWidthIn: preset.widthIn, roomDepthIn: preset.depthIn })),
      ...WALK_IN_CLOSET_PRESETS.map((preset) => ({ wallWidthIn: preset.widthIn, roomDepthIn: preset.depthIn })),
      { wallWidthIn: 120, roomDepthIn: 108 },
    ];
    for (const room of rooms) {
      const { design, notices } = autoBuildStudio({
        mode: "closet", mount: "floor", finish: "White Velvet", roomHeightIn: 96, ...room,
      });
      expect(notices.some((line) => /6-inch CLOzX module widths/.test(line))).toBe(true);
      expect(notices.some((line) => /1–2 in end gap/.test(line))).toBe(true);
      for (const wall of STUDIO_WALLS) {
        for (const bay of studioBays(design, wall)) {
          expect(studioIsSixInchWidth(bay.widthIn), `${room.wallWidthIn}x${room.roomDepthIn} ${wall} bay ${bay.widthIn}`).toBe(true);
          expect(bay.stockWidthIn).toBeUndefined();
          expect(STUDIO_STOCK_WIDTHS).toContain(studioStockWidth(bay));
        }
      }
      const bill = studioTakeoff(design);
      expect(bill.missing.some((line) => /standard 6-inch CLOzX module widths/.test(line))).toBe(true);
      for (const line of bill.lines) {
        const part = CLOZX_PARTS.find((entry) => entry.sku === line.sku);
        if (part?.widthIn && /Shelf|Cleat|Toe Kick|Drawer|Shoe/.test(part.description)) {
          expect(studioIsSixInchWidth(part.widthIn) || part.widthIn === 96, `${line.sku} width ${part.widthIn}`).toBe(true);
        }
      }
    }
  });

  it("keeps leftover wall inside or beside the CLOzX 1–2 in end gap instead of auto-cutting a custom width", () => {
    const { design, notices } = autoBuildStudio({
      mode: "closet", mount: "floor", finish: "White Velvet", wallWidthIn: 84, roomDepthIn: 24, roomHeightIn: 96,
    });
    expect(studioBays(design, "back").every((bay) => studioIsSixInchWidth(bay.widthIn) && !bay.stockWidthIn)).toBe(true);
    expect(notices.some((line) => /left over.*stays empty/i.test(line))).toBe(true);
    expect(CLOZX_END_GAP_MIN_IN).toBe(1);
    expect(CLOZX_END_GAP_MAX_IN).toBe(2);
  });

  it("notes a custom non-6 in width only after a manual cut-to-fit override", () => {
    const fitted = configureStudioBayCut(createStudioDesign(), 0, 24, 22.5);
    expect(fitted.ok).toBe(true);
    if (!fitted.ok) return;
    const bill = studioTakeoff(fitted.design);
    expect(bill.missing.some((line) => /custom\/non-6 in widths are used only after a manual override/i.test(line))).toBe(true);
    expect(bill.lines.find((line) => line.sku === "CLOZX-SHELF-FIX-24-SM10")?.label).toContain("cut from 24″ stock");
  });
});

describe("CLOzX drawer, pull, and corner catalog options", () => {
  it("puts Q-Box drawer specs and the factory pull-drilling note on the cut list", () => {
    const drawer = snapStudioPart(createStudioDesign(), 0, "drawer", 20, "spec-drawer");
    expect(drawer.ok).toBe(true);
    if (!drawer.ok) return;
    const bill = studioTakeoff(drawer.design);
    expect(bill.missing.some((line) => /Q-Box drawer.*0\.625.*full-extension.*10\.125/i.test(line))).toBe(true);
    expect(bill.missing.some((line) => /drilling for pulls is not included/i.test(line))).toBe(true);
    expect(bill.lines.some((line) => /Standard pull · Matte Nickel/.test(line.label))).toBe(true);
  });

  it("plans continuous curved shelving and CLOzX Revolve with placeholder SKUs, not official Quest SKUs", () => {
    const room = { ...createStudioDesign(), wallWidthIn: 120, roomDepthIn: 108, bays: [], wallLayouts: { back: { wallId: "back" as const, bays: [] }, left: { wallId: "left" as const, bays: [] }, right: { wallId: "right" as const, bays: [] }, front: { wallId: "front" as const, bays: [] } } };
    const curved = addStudioCornerShelf(room, "back-right", "fixed", 36, "cont-curve", "continuousCurved");
    expect(curved.ok).toBe(true);
    if (!curved.ok) return;
    expect(curved.shelf.sku).toBe("CLOZX-PLAN-CONTINUOUS-CURVED-SM10");
    expect(curved.shelf.nominalFootprintIn).toBe(24);
    const revolve = addStudioCornerShelf(curved.design, "back-left", "fixed", 36, "revolve", "revolve");
    expect(revolve.ok).toBe(true);
    if (!revolve.ok) return;
    expect(revolve.shelf.sku).toBe("CLOZX-PLAN-REVOLVE-SM10");
    expect(revolve.shelf.nominalFootprintIn).toBe(32);
    const bill = studioTakeoff(revolve.design);
    expect(bill.missing.some((line) => /placeholder \/ estimated dimensions/i.test(line))).toBe(true);
    expect(restoreStudioDesign(JSON.stringify(revolve.design))).toEqual(revolve.design);
  });
});
