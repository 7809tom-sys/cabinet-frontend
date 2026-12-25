import { describe, expect, it } from "vitest";
import { buildFlipDesignerHandoffPayload, type FlipLayoutItem } from "@/lib/flipPhase3Quote";
import { mapFlipHandoffToDesigner } from "./flipDesignerHandoff";

type Item = FlipLayoutItem & { aiLeftIn?: number | null; aiWidthIn?: number | null };

function payloadFor(items: Item[], lengthIn = 140) {
  return buildFlipDesignerHandoffPayload({
    projectId: 1,
    isAda: false,
    mode: "reface",
    roomType: "kitchen",
    widthIn: lengthIn,
    depthIn: 120,
    ceilingHeightIn: 96,
    walls: [{ id: 1, label: "Back wall", kind: "back", lengthIn, items }],
  });
}

const rightSideCabinets: Item[] = [
  { kind: "wall_cabinet", label: "W30", leftIn: 98, widthIn: 30, heightIn: 30, bottomIn: 54 },
  { kind: "base_cabinet", label: "Base 15", leftIn: 98, widthIn: 15, heightIn: 34.5, bottomIn: 0 },
  { kind: "base_cabinet", label: "Microwave base 24", leftIn: 113, widthIn: 24, heightIn: 34.5, bottomIn: 0 },
  { kind: "microwave", label: "Microwave", leftIn: 115, widthIn: 24, heightIn: 16, bottomIn: 54 },
];

describe("Flip door guard", () => {
  it("drops a stale clamped edge doorway instead of drawing it over the right-side cabinets", () => {
    const items: Item[] = [
      ...rightSideCabinets,
      { kind: "door_opening", label: "Door 32", leftIn: 108, widthIn: 32, heightIn: 80, bottomIn: 0, aiLeftIn: 135, aiWidthIn: 32 },
    ];
    const payload = payloadFor(items);
    expect(payload.walls[0]?.items.some((item) => item.kind === "door_opening")).toBe(false);

    // Already-saved handoffs skip the payload builder, so mapping must drop it too.
    const stale = { ...payload, walls: [{ ...payload.walls[0]!, items }] };
    const mapped = mapFlipHandoffToDesigner(stale);
    expect(mapped.openings.filter((opening) => opening.kind === "door")).toHaveLength(0);
    expect(mapped.placed.map((item) => item.masterCode).sort()).toEqual(["B15", "B24", "MW-30", "W30"]);
  });

  it("never places a cabinet or appliance across a genuine in-wall door opening", () => {
    const items: Item[] = [
      { kind: "door_opening", label: "Door 32", leftIn: 40, widthIn: 32, heightIn: 80, bottomIn: 0, aiLeftIn: 40, aiWidthIn: 32 },
      { kind: "base_cabinet", label: "Base 24", leftIn: 16, widthIn: 24, heightIn: 34.5, bottomIn: 0 },
      { kind: "base_cabinet", label: "Base 30 across door", leftIn: 30, widthIn: 30, heightIn: 34.5, bottomIn: 0 },
      { kind: "wall_cabinet", label: "Upper 36 across door", leftIn: 36, widthIn: 36, heightIn: 30, bottomIn: 54 },
      { kind: "tall_cabinet", label: "Pantry across door", leftIn: 66, widthIn: 24, heightIn: 84, bottomIn: 0 },
      { kind: "base_cabinet", label: "Base 36", leftIn: 90, widthIn: 36, heightIn: 34.5, bottomIn: 0 },
    ];
    const mapped = mapFlipHandoffToDesigner(payloadFor(items));
    const doors = mapped.openings.filter((opening) => opening.kind === "door");
    expect(doors).toHaveLength(1);
    expect(doors[0]).toMatchObject({ offset: 40, width: 32, side: "top" });
    expect(mapped.placed.map((item) => item.masterCode).sort()).toEqual(["B24", "B36"]);
    for (const item of mapped.placed) {
      const start = item.wallOffset ?? 0;
      expect(start < 72 && 40 < start + item.width).toBe(false);
    }
  });

  it("keeps a genuine door near the wall end that was not clamped", () => {
    const items: Item[] = [
      { kind: "door_opening", label: "Door 30", leftIn: 110, widthIn: 30, heightIn: 80, bottomIn: 0, aiLeftIn: 110, aiWidthIn: 30 },
      { kind: "base_cabinet", label: "Base 36", leftIn: 0, widthIn: 36, heightIn: 34.5, bottomIn: 0 },
    ];
    const mapped = mapFlipHandoffToDesigner(payloadFor(items));
    expect(mapped.openings.filter((opening) => opening.kind === "door")).toHaveLength(1);
    expect(mapped.placed).toHaveLength(1);
  });
});
