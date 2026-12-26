import { describe, expect, it } from "vitest";
import { DEFAULT_ROOM } from "@/lib/design";
import {
  FLIP_ADA_NOTICE,
  FLIP_DESIGNER_HANDOFF_KEY,
  buildFlipDesignerHandoffPayload,
} from "@/lib/flipPhase3Quote";
import {
  FLIP_PLACED_REASON,
  applyFlipHandoffToAutoDesignInput,
  assignFlipHandoffWallSides,
  consumeFlipDesignerHandoff,
  flipAlongOffset,
  mapFlipHandoffToDesigner,
  parseFlipDesignerHandoff,
} from "./flipDesignerHandoff";

const walls = [
  {
    id: 1,
    label: "Back wall",
    kind: "back",
    lengthIn: 144,
    items: [
      { kind: "base_cabinet", label: "Base 36", leftIn: 0, widthIn: 36, heightIn: 34.5, bottomIn: 0 },
      { kind: "dishwasher", label: "DW", leftIn: 36, widthIn: 24, heightIn: 34.5, bottomIn: 0 },
      { kind: "sink", label: "Sink", leftIn: 60, widthIn: 33, heightIn: 8, bottomIn: 28 },
      { kind: "range", label: "Range", leftIn: 96, widthIn: 30, heightIn: 36, bottomIn: 0 },
      { kind: "refrigerator", label: "Fridge", leftIn: 126, widthIn: 18, heightIn: 70, bottomIn: 0 },
      { kind: "wall_cabinet", label: "Upper 30", leftIn: 0, widthIn: 30, heightIn: 30, bottomIn: 54 },
      { kind: "microwave", label: "MW", leftIn: 96, widthIn: 30, heightIn: 16, bottomIn: 54 },
      { kind: "hood", label: "Hood", leftIn: 96, widthIn: 30, heightIn: 18, bottomIn: 66 },
      { kind: "tall_cabinet", label: "Pantry", leftIn: 0, widthIn: 24, heightIn: 84, bottomIn: 0 },
      { kind: "window", label: "Window", leftIn: 60, widthIn: 36, heightIn: 48, bottomIn: 36 },
    ],
  },
];

describe("flipDesignerHandoff parser", () => {
  it("reads and clears the Flip session key", () => {
    const payload = buildFlipDesignerHandoffPayload({
      isAda: true,
      mode: "new_construction",
      roomType: "kitchen",
      widthIn: 144,
      depthIn: 120,
      ceilingHeightIn: 96,
      walls,
    });
    const store = new Map<string, string>([[FLIP_DESIGNER_HANDOFF_KEY, JSON.stringify(payload)]]);
    const storage = {
      getItem(key: string) {
        return store.get(key) ?? null;
      },
      removeItem(key: string) {
        store.delete(key);
      },
    };
    const consumed = consumeFlipDesignerHandoff(storage);
    expect(consumed?.isAda).toBe(true);
    expect(consumed?.mode).toBe("new_construction");
    expect(store.has(FLIP_DESIGNER_HANDOFF_KEY)).toBe(false);
  });

  it("rejects a payload that is not from Flip My Kitchen", () => {
    expect(parseFlipDesignerHandoff(JSON.stringify({ room: { width: 120, depth: 96 } }))).toBeNull();
  });
});

describe("flipDesignerHandoff placement mapping", () => {
  it("maps detected cabinets and appliances onto valid placed objects with exact sizes", () => {
    const payload = buildFlipDesignerHandoffPayload({
      isAda: false,
      mode: "reface",
      roomType: "kitchen",
      widthIn: DEFAULT_ROOM.width,
      depthIn: DEFAULT_ROOM.depth,
      ceilingHeightIn: 96,
      walls,
    });
    const mapped = mapFlipHandoffToDesigner(payload);
    expect(mapped.room).toEqual({ width: 144, depth: 120, ceilingHeight: 96 });
    expect(mapped.roomType).toBe("kitchen");
    expect(mapped.placed.every((item) => item.autoPlacedReason === FLIP_PLACED_REASON)).toBe(true);

    const base = mapped.placed.find((item) => item.masterCode === "B36");
    expect(base).toMatchObject({ width: 36, height: 34.5, wallId: "top", wallOffset: 0, placement: "base" });

    const dishwasher = mapped.placed.find((item) => item.masterCode === "DW-24");
    expect(dishwasher).toMatchObject({ width: 24, height: 34.5, placement: "appliance" });

    const fridge = mapped.placed.find((item) => item.masterCode.startsWith("FRIDGE-"));
    expect(fridge?.width).toBe(18);
    expect(fridge?.height).toBe(70);

    const range = mapped.placed.find((item) => item.masterCode === "RANGE-30");
    expect(range).toMatchObject({ width: 30, height: 36 });

    const upper = mapped.placed.find((item) => item.masterCode === "W30");
    expect(upper).toMatchObject({ width: 30, height: 30, placement: "wall", mountBottom: 54 });

    expect(mapped.placed.some((item) => item.masterCode === "MW-30")).toBe(true);
    expect(mapped.placed.some((item) => item.masterCode === "HOOD-30")).toBe(true);
    expect(mapped.placed.some((item) => item.masterCode === "T24")).toBe(true);
    expect(mapped.sinks).toHaveLength(1);
    expect(mapped.openings[0]).toMatchObject({ kind: "window", width: 36, side: "top" });
  });

  it("honors ADA 32.5 inch base and dishwasher heights and the required notice", () => {
    const payload = buildFlipDesignerHandoffPayload({
      isAda: true,
      mode: "reface",
      roomType: "kitchen",
      widthIn: 144,
      depthIn: 120,
      ceilingHeightIn: 96,
      walls,
    });
    const mapped = mapFlipHandoffToDesigner(payload);
    expect(mapped.adaNotice).toBe("Designed to ADA guidelines. Verify with local code.");
    expect(mapped.adaNotice).toBe(FLIP_ADA_NOTICE);
    expect(mapped.placed.find((item) => item.masterCode === "B36")?.height).toBe(32.5);
    expect(mapped.placed.find((item) => item.masterCode === "DW-24")?.height).toBe(32.5);
  });

  it("mirrors photo-left offsets on the front and left walls", () => {
    expect(flipAlongOffset({ side: "top", wallLengthIn: 144, leftIn: 12, widthIn: 24 })).toBe(12);
    expect(flipAlongOffset({ side: "bottom", wallLengthIn: 144, leftIn: 12, widthIn: 24 })).toBe(108);
    expect(flipAlongOffset({ side: "left", wallLengthIn: 120, leftIn: 10, widthIn: 30 })).toBe(80);
  });

  it("places cabinets from neutral kind other walls onto unused Designer sides", () => {
    const otherWalls = [
      {
        id: 1,
        label: "Wall 1",
        kind: "other",
        lengthIn: 144,
        items: [{ kind: "base_cabinet", label: "Base 36", leftIn: 0, widthIn: 36, heightIn: 34.5, bottomIn: 0 }],
      },
      {
        id: 2,
        label: "Wall 2",
        kind: "other",
        lengthIn: 120,
        items: [{ kind: "range", label: "Range", leftIn: 12, widthIn: 30, heightIn: 36, bottomIn: 0 }],
      },
      {
        id: 3,
        label: "Wall 3",
        kind: "other",
        lengthIn: 144,
        items: [{ kind: "wall_cabinet", label: "Upper 30", leftIn: 0, widthIn: 30, heightIn: 30, bottomIn: 54 }],
      },
      {
        id: 4,
        label: "Wall 4",
        kind: "other",
        lengthIn: 120,
        items: [{ kind: "refrigerator", label: "Fridge", leftIn: 0, widthIn: 36, heightIn: 70, bottomIn: 0 }],
      },
    ];
    const payload = buildFlipDesignerHandoffPayload({
      isAda: false,
      mode: "reface",
      roomType: "kitchen",
      widthIn: 144,
      depthIn: 120,
      ceilingHeightIn: 96,
      walls: otherWalls,
    });
    const sides = assignFlipHandoffWallSides(payload.walls);
    expect([...sides.entries()]).toEqual([
      [1, "top"],
      [2, "right"],
      [3, "bottom"],
      [4, "left"],
    ]);
    const mapped = mapFlipHandoffToDesigner(payload);
    expect(mapped.placed).toHaveLength(4);
    // A 36 in base in a clear corner is the corner cabinet.
    expect(mapped.placed.find((item) => item.masterCode === "ERB36")).toMatchObject({ wallId: "top" });
    expect(mapped.placed.find((item) => item.masterCode === "RANGE-30")).toMatchObject({ wallId: "right" });
    expect(mapped.placed.find((item) => item.masterCode === "W30")).toMatchObject({ wallId: "bottom" });
    expect(mapped.placed.find((item) => item.masterCode.startsWith("FRIDGE-"))).toMatchObject({ wallId: "left" });
  });

  it("keeps explicit back/right/front/left walls on their original Designer sides", () => {
    const payload = buildFlipDesignerHandoffPayload({
      isAda: false,
      mode: "reface",
      roomType: "kitchen",
      widthIn: 144,
      depthIn: 120,
      ceilingHeightIn: 96,
      walls: [
        {
          id: 1,
          label: "Back wall",
          kind: "back",
          lengthIn: 144,
          items: [{ kind: "base_cabinet", label: "Base 36", leftIn: 0, widthIn: 36, heightIn: 34.5, bottomIn: 0 }],
        },
        {
          id: 2,
          label: "Right wall",
          kind: "right",
          lengthIn: 120,
          items: [{ kind: "range", label: "Range", leftIn: 0, widthIn: 30, heightIn: 36, bottomIn: 0 }],
        },
      ],
    });
    const mapped = mapFlipHandoffToDesigner(payload);
    expect(mapped.placed.find((item) => item.masterCode === "B36")).toMatchObject({ wallId: "top" });
    expect(mapped.placed.find((item) => item.masterCode === "RANGE-30")).toMatchObject({ wallId: "right" });
  });
});

describe("flipDesignerHandoff Auto Design passthrough", () => {
  it("passes new construction mode and isAda into Auto Design input", () => {
    const next = applyFlipHandoffToAutoDesignInput(
      {
        layoutType: "single-wall",
        originCorner: "left",
        runDirection: "right",
        sink: { wallLabel: "Wall 1", centerOffsetIn: 24 },
        stove: null,
        refrigerator: null,
      },
      { isAda: true, mode: "new_construction" },
    );
    expect(next.intake?.construction).toBe("new");
    expect(next.isAda).toBe(true);
    expect(next.flipMode).toBe("new_construction");
  });
});
