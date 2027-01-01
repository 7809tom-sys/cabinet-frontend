import { describe, expect, it } from "vitest";
import {
  FLIP_ADA_BASE_HEIGHT_IN,
  FLIP_ADA_COUNTER_HEIGHT_MAX_IN,
  FLIP_ADA_NOTICE,
  FLIP_COUNTERTOP_THICKNESS_IN,
  FLIP_DESIGNER_HANDOFF_KEY,
  FLIP_MARGIN_FLOOR,
  FLIP_NEW_KITCHEN_LTL_FREIGHT_USD,
  FLIP_ROOM_LAYOUT_HANDOFF_KEY,
  applyFlipMarginFloor,
  buildFlipDesignerHandoffPayload,
  buildFlipPhase3Comparison,
  countFlipPhase3Items,
  detectWallInputWithAda,
  flipAdaNotice,
  flipBaseHeightIn,
  flipCounterHeightIn,
  flipDesignerHref,
  writeFlipDesignerHandoff,
  type FlipLayoutItem,
} from "./flipPhase3Quote";

const sampleItems: FlipLayoutItem[] = [
  {
    kind: "base_cabinet",
    label: "Base 36",
    widthIn: 36,
    fronts: [{ kind: "door" }, { kind: "door" }, { kind: "drawer_front" }],
  },
  {
    kind: "wall_cabinet",
    label: "Wall 30",
    widthIn: 30,
    fronts: [{ kind: "door" }, { kind: "door" }],
  },
  {
    kind: "tall_cabinet",
    label: "Pantry",
    widthIn: 24,
    fronts: [{ kind: "door" }],
  },
  { kind: "end_panel", label: "Left end", widthIn: 0.75 },
  { kind: "end_panel", label: "Right end", widthIn: 0.75 },
  {
    kind: "unknown",
    label: "Mystery opening",
    needsInput: true,
  },
];

describe("Flip Phase 3 ADA wording and heights", () => {
  it("uses the required ADA notice and 32.5 + 1.5 = 34 inch counter max", () => {
    expect(FLIP_ADA_NOTICE).toBe("Designed to ADA guidelines. Verify with local code.");
    expect(flipAdaNotice(true)).toBe("Designed to ADA guidelines. Verify with local code.");
    expect(flipAdaNotice(false)).toBeNull();
    expect(FLIP_ADA_BASE_HEIGHT_IN).toBe(32.5);
    expect(FLIP_COUNTERTOP_THICKNESS_IN).toBe(1.5);
    expect(FLIP_ADA_BASE_HEIGHT_IN + FLIP_COUNTERTOP_THICKNESS_IN).toBe(FLIP_ADA_COUNTER_HEIGHT_MAX_IN);
    expect(flipBaseHeightIn(true)).toBe(32.5);
    expect(flipCounterHeightIn(true)).toBe(34);
    expect(flipBaseHeightIn(false)).toBe(34.5);
    expect(flipCounterHeightIn(false)).toBe(36);
  });

  it("sends isAda true on the detectWall payload", () => {
    expect(detectWallInputWithAda({ projectId: 9, wallId: 3 }, { isAda: true, roomType: "kitchen" })).toEqual({
      projectId: 9,
      wallId: 3,
      isAda: true,
      roomType: "kitchen",
    });
  });
});

describe("Flip Phase 3 Reface vs New Kitchen math", () => {
  it("counts doors, drawer fronts, exposed ends and hardware from detected items", () => {
    expect(countFlipPhase3Items(sampleItems)).toEqual({
      doorCount: 5,
      drawerFrontCount: 1,
      exposedEndPanelCount: 2,
      hardwareCount: 6,
      baseCabinetCount: 1,
      wallCabinetCount: 1,
      tallCabinetCount: 1,
      needsInputCount: 1,
    });
  });

  it("builds a 20% margin-floor reface estimate and flags NEEDS INPUT", () => {
    const comparison = buildFlipPhase3Comparison(sampleItems, { isAda: true });
    expect(comparison.adaNotice).toBe(FLIP_ADA_NOTICE);
    expect(comparison.reface.counts.doorCount).toBe(5);
    expect(comparison.reface.counts.drawerFrontCount).toBe(1);
    expect(comparison.reface.counts.exposedEndPanelCount).toBe(2);
    expect(comparison.reface.counts.hardwareCount).toBe(6);
    expect(comparison.reface.marginFloor).toBe(FLIP_MARGIN_FLOOR);
    expect(comparison.reface.estimateLabel).toMatch(/estimate/i);
    expect(comparison.reface.needsInput).toBe(true);
    expect(comparison.reface.needsInputItems).toContain("Mystery opening");
    expect(comparison.reface.freightUsd).toBe(0);

    const hardwareSell = applyFlipMarginFloor(18);
    expect(hardwareSell).toBe(22.5);
    expect(comparison.reface.refaceMaterialId).toBe("paint_grade_maple");
    expect(comparison.reface.lines.find((entry) => entry.key === "hardware")?.amountUsd).toBe(6 * hardwareSell);
    expect(comparison.reface.productUsd).toBeGreaterThan(6 * hardwareSell);
    expect(comparison.reface.totalUsd).toBe(applyFlipMarginFloor(comparison.reface.costUsd));
  });

  it("itemizes $800 RTA LTL freight on the New Kitchen estimate", () => {
    const comparison = buildFlipPhase3Comparison(sampleItems);
    expect(comparison.newKitchen.freightUsd).toBe(800);
    expect(FLIP_NEW_KITCHEN_LTL_FREIGHT_USD).toBe(800);
    expect(comparison.newKitchen.lines.some((entry) => entry.key === "bases")).toBe(true);
    expect(comparison.newKitchen.notes.join(" ")).toContain("$800");
    expect(comparison.newKitchen.notes.join(" ")).toMatch(/Auto Design New Construction/i);
    expect(comparison.newKitchen.notes.join(" ")).toMatch(/55%/);
    expect(comparison.newKitchen.totalUsd).toBe(comparison.newKitchen.productUsd + 800);
    expect(comparison.newKitchen.costUsd).toBe(comparison.newKitchen.cabinetCostUsd + 800);
    expect(comparison.newKitchen.totalUsd).toBeGreaterThan(comparison.reface.totalUsd);
  });

  it("recalculates the New Kitchen estimate when a cabinet width changes, before saving", () => {
    const widerItems = sampleItems.map((item) =>
      item.label === "Base 36" ? { ...item, widthIn: 48.375 } : item,
    );
    const before = buildFlipPhase3Comparison(sampleItems, {
      pricingTier: "homeowner",
      recomputeFromCost: true,
    });
    const after = buildFlipPhase3Comparison(widerItems, {
      pricingTier: "homeowner",
      recomputeFromCost: true,
    });
    expect(after.newKitchen.totalUsd).toBeGreaterThan(before.newKitchen.totalUsd);
    expect(after.newKitchen.lines.find((entry) => entry.key === "bases")?.quantity).toBeGreaterThan(
      before.newKitchen.lines.find((entry) => entry.key === "bases")?.quantity ?? 0,
    );
    expect(after.reface.totalUsd).not.toBe(before.reface.totalUsd);
  });

  it("prefers backend quote fields when they are present", () => {
    const comparison = buildFlipPhase3Comparison(sampleItems, {
      backendQuote: {
        reface: { totalUsd: 2100, doorCount: 8, drawerFrontCount: 3, exposedEndPanelCount: 1, hardwareCount: 11 },
        newKitchen: { totalUsd: 6400, freightUsd: 800 },
      },
    });
    expect(comparison.reface.source).toBe("backend");
    expect(comparison.reface.totalUsd).toBe(2100);
    expect(comparison.reface.counts.doorCount).toBe(8);
    expect(comparison.newKitchen.source).toBe("backend");
    expect(comparison.newKitchen.totalUsd).toBe(6400);
    expect(comparison.newKitchen.freightUsd).toBe(800);
  });
});

describe("Flip Phase 3 3D Designer handoff payload", () => {
  it("serializes walls, dimensions, isAda and reface vs new_construction mode", () => {
    const payload = buildFlipDesignerHandoffPayload({
      projectId: 44,
      isAda: true,
      mode: "reface",
      roomType: "kitchen",
      widthIn: 150,
      depthIn: 126,
      ceilingHeightIn: 96,
      walls: [
        {
          id: 1,
          label: "Back wall",
          kind: "back",
          lengthIn: 150,
          items: sampleItems,
        },
      ],
    });
    expect(payload.source).toBe("flip-my-kitchen");
    expect(payload.isAda).toBe(true);
    expect(payload.mode).toBe("reface");
    expect(payload.adaNotice).toBe(FLIP_ADA_NOTICE);
    expect(payload.baseHeightIn).toBe(32.5);
    expect(payload.counterHeightIn).toBe(34);
    expect(payload.room).toEqual({ width: 150, depth: 126, ceilingHeight: 96 });
    expect(payload.walls[0]?.items).toHaveLength(sampleItems.length);
    expect(payload.layoutPresetId).toBe("flip-my-kitchen");

    const href = flipDesignerHref(payload, { designId: 77, flipTest: true });
    expect(href).toContain("/design?");
    expect(href).toContain("room=kitchen");
    expect(href).toContain("flipMode=reface");
    expect(href).toContain("isAda=1");
    expect(href).toContain("load=77");
    expect(href).toContain("flipTest=1");
  });

  it("writes the existing room-layout session handoff plus the Flip payload", () => {
    const store = new Map<string, string>();
    const storage = {
      setItem(key: string, value: string) {
        store.set(key, value);
      },
    };
    const payload = buildFlipDesignerHandoffPayload({
      isAda: false,
      mode: "new_construction",
      roomType: "bathroom",
      widthIn: 60,
      depthIn: 22,
      ceilingHeightIn: 96,
      walls: [],
    });
    writeFlipDesignerHandoff(payload, storage);
    const roomHandoff = JSON.parse(store.get(FLIP_ROOM_LAYOUT_HANDOFF_KEY) ?? "{}") as {
      room?: { width: number; depth: number };
      layoutPresetId?: string;
    };
    expect(roomHandoff.layoutPresetId).toBe("flip-my-kitchen");
    expect(roomHandoff.room).toEqual({ width: 60, depth: 22, ceilingHeight: 96 });
    const flipHandoff = JSON.parse(store.get(FLIP_DESIGNER_HANDOFF_KEY) ?? "{}") as {
      mode?: string;
      roomType?: string;
    };
    expect(flipHandoff.mode).toBe("new_construction");
    expect(flipHandoff.roomType).toBe("bathroom");
    expect(flipDesignerHref(payload)).toContain("room=bathroom");
    expect(flipDesignerHref(payload)).toContain("flipMode=new_construction");
  });
});
