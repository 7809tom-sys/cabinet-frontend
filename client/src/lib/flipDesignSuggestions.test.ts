import { describe, expect, it } from "vitest";
import {
  applyFlipDesignSuggestion,
  detectFlipDesignSuggestionsFromItems,
  readFlipDesignSuggestions,
  resolveFlipDesignSuggestions,
} from "./flipDesignSuggestions";
import type { FlipLayoutItemDraft } from "@/components/flip/flipLayoutDraft";

const tomRightWallItems = [
  {
    key: "base-15",
    kind: "base_cabinet",
    label: "B15",
    leftIn: 0,
    widthIn: 15,
  },
  {
    key: "upper-12",
    kind: "wall_cabinet",
    label: "W1230",
    leftIn: 0,
    widthIn: 12,
  },
  {
    key: "filler-3",
    kind: "wall_filler",
    label: "Wall filler",
    leftIn: 12,
    widthIn: 3,
  },
];

function draft(partial: Partial<FlipLayoutItemDraft> & Pick<FlipLayoutItemDraft, "key" | "kind" | "label">): FlipLayoutItemDraft {
  return {
    id: 1,
    leftText: "0",
    widthText: "12",
    heightText: "30",
    bottomText: "54",
    confidence: 0.9,
    source: "ai",
    needsInput: false,
    needsInputReason: "",
    tapeConfirmed: false,
    notes: null,
    bbox: null,
    fronts: [],
    ...partial,
  };
}

describe("Flip design suggestions", () => {
  it("falls back to a 15 in swap for Tom's 12 in upper plus 3 in filler over a 15 in base", () => {
    const suggestions = detectFlipDesignSuggestionsFromItems(tomRightWallItems);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]).toMatchObject({
      currentItemLabel: "W1230",
      currentWidthIn: 12,
      suggestedWidthIn: 15,
      fillerWidthIn: 3,
      remainingFillerIn: 0,
      matchingBaseLabel: "B15",
      matchingBaseWidthIn: 15,
    });
    expect(suggestions[0]!.title).toContain('Replace 12" wall cabinet with 15" wall cabinet');
    expect(suggestions[0]!.summary.toLowerCase()).toContain("same coverage, fewer pieces");
  });

  it("still proposes the 15 in swap when the adjacent filler is 4 1/2 in, leaving reduced filler", () => {
    const suggestions = detectFlipDesignSuggestionsFromItems([
      tomRightWallItems[0]!,
      tomRightWallItems[1]!,
      { key: "filler-4.5", kind: "wall_filler", label: "Wall filler", leftIn: 12, widthIn: 4.5 },
    ]);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]!.suggestedWidthIn).toBe(15);
    expect(suggestions[0]!.remainingFillerIn).toBe(1.5);
  });

  it("reads backend designSuggestions from detectWall and getProject payloads", () => {
    const backend = {
      id: "swap-w1230",
      kind: "upper_filler_swap",
      title: 'Replace 12" wall cabinet with 15" wall cabinet',
      summary: "Same coverage, fewer pieces, no filler.",
      currentItemLabel: "W1230",
      currentWidthIn: 12,
      suggestedWidthIn: 15,
      fillerLabel: "Wall filler",
      fillerWidthIn: 3,
      remainingFillerIn: 0,
      matchingBaseLabel: "B15",
      matchingBaseWidthIn: 15,
      leftIn: 0,
    };
    expect(readFlipDesignSuggestions({ walls: [{ id: 2, detection: { designSuggestions: [backend] } }] })).toEqual([
      expect.objectContaining({ id: "swap-w1230", suggestedWidthIn: 15 }),
    ]);
    expect(readFlipDesignSuggestions({ designSuggestions: [backend] })[0]?.matchingBaseLabel).toBe("B15");
  });

  it("prefers backend suggestions when they still match the current layout", () => {
    const resolved = resolveFlipDesignSuggestions({
      sources: [
        {
          designSuggestions: [
            {
              id: "backend-1",
              kind: "upper_filler_swap",
              title: 'Replace 12" wall cabinet with 15" wall cabinet',
              summary: "Same coverage, fewer pieces, no filler.",
              currentItemLabel: "W1230",
              currentWidthIn: 12,
              suggestedWidthIn: 15,
              fillerLabel: "Wall filler",
              fillerWidthIn: 3,
              remainingFillerIn: 0,
              matchingBaseLabel: "B15",
              matchingBaseWidthIn: 15,
              leftIn: 0,
            },
          ],
        },
      ],
      items: tomRightWallItems,
    });
    expect(resolved).toHaveLength(1);
    expect(resolved[0]!.id).toBe("backend-1");
  });

  it("applies the swap by widening the upper and removing a fully consumed filler", () => {
    const next = applyFlipDesignSuggestion(
      [
        draft({ key: "upper-12", kind: "wall_cabinet", label: "W1230", leftText: "0", widthText: "12" }),
        draft({
          key: "filler-3",
          kind: "wall_filler",
          label: "Wall filler",
          leftText: "12",
          widthText: "3",
        }),
      ],
      detectFlipDesignSuggestionsFromItems(tomRightWallItems)[0]!,
    );
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ key: "upper-12", widthText: "15" });
  });
});
