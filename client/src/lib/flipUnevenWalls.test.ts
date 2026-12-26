import { describe, expect, it } from "vitest";
import { flipDesignerRoomSize } from "@shared/flipMyKitchen";
import { mapFlipHandoffToDesigner } from "./flipDesignerHandoff";
import { buildFlipDesignerHandoffPayload } from "./flipPhase3Quote";

const wall = (id: number, kind: string, lengthIn: number) => ({
  id, kind, label: kind === "other" ? `Wall ${id}` : kind, lengthIn,
  items: [0, lengthIn - 60, lengthIn - 30].map((leftIn) => ({ kind: "base_cabinet", label: `${id}@${leftIn}`, leftIn, widthIn: 30, heightIn: 34.5, bottomIn: 0 })),
});

describe("Flip handoff when facing walls differ in length", () => {
  it.each([
    ["right longer", [wall(1, "back", 144), wall(2, "left", 96), wall(3, "right", 120)]],
    ["left longer", [wall(1, "back", 144), wall(2, "left", 120), wall(3, "right", 96)]],
    ["neutral", [wall(1, "other", 96), wall(2, "other", 120), wall(3, "other", 144)]],
  ])("does not stack cabinets on the longer wall: %s", (_name, walls) => {
    const size = flipDesignerRoomSize(walls);
    const { placed } = mapFlipHandoffToDesigner(
      buildFlipDesignerHandoffPayload({ walls, widthIn: size.width, depthIn: size.depth, ceilingHeightIn: 96, isAda: false, mode: "reface", roomType: "kitchen" }),
    );
    expect(placed).toHaveLength(9);
    for (const a of placed) for (const b of placed) {
      if (a === b || a.wallId !== b.wallId) continue;
      expect(Math.abs((a.wallOffset ?? 0) - (b.wallOffset ?? 0))).toBeGreaterThanOrEqual(30);
    }
  });
});
