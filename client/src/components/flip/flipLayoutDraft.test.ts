import { describe, expect, it } from "vitest";
import type { FlipDetectedItem } from "@shared/flipLayout";
import {
  flipLayoutItemDraftFromDetected,
  flipLayoutPreviewItems,
  newFlipLayoutFront,
  newFlipLayoutItem,
  serializeFlipLayoutItems,
} from "./flipLayoutDraft";

function detected(overrides: Partial<FlipDetectedItem> = {}): FlipDetectedItem {
  return {
    id: 7,
    kind: "base_cabinet",
    label: "Base cabinet",
    leftIn: 12.5,
    widthIn: 24.25,
    heightIn: 34.5,
    bottomIn: 0,
    aiLeftIn: 12.5,
    aiWidthIn: 24.25,
    aiHeightIn: 34.5,
    aiBottomIn: 0,
    confidence: 0.86,
    needsInput: false,
    needsInputReason: null,
    tapeConfirmed: false,
    source: "ai",
    fronts: [
      {
        uid: "front-1",
        kind: "door",
        label: "Left door",
        widthIn: 12,
        heightIn: 34.5,
        confidence: 0.8,
        source: "ai",
        needsInput: false,
        needsInputReason: null,
        tapeConfirmed: false,
      },
    ],
    notes: "Clear cabinet.",
    bbox: [0.1, 0.2, 0.3, 0.4],
    ...overrides,
  };
}

describe("Flip My Kitchen layout drafts", () => {
  it("keeps every detected number as editable inch text and preserves the photo box", () => {
    const draft = flipLayoutItemDraftFromDetected(detected());
    expect(draft.widthText).toBe("24 1/4");
    expect(draft.heightText).toBe("34 1/2");
    expect(draft.leftText).toBe("12 1/2");
    expect(draft.bbox).toEqual([0.1, 0.2, 0.3, 0.4]);
    expect(draft.fronts[0]).toMatchObject({
      uid: "front-1",
      kind: "door",
      widthText: "12",
      heightText: "34 1/2",
    });
  });

  it("serializes fractions and sends no client-side confidence or AI geometry", () => {
    const draft = flipLayoutItemDraftFromDetected(detected());
    draft.widthText = "24 1/2";
    draft.heightText = "34 1/4";
    draft.fronts[0]!.widthText = "12 1/8";
    draft.tapeConfirmed = true;
    const [payload] = serializeFlipLayoutItems([draft]);
    expect(payload).toMatchObject({
      id: 7,
      kind: "base_cabinet",
      leftIn: 12.5,
      widthIn: 24.5,
      heightIn: 34.25,
      bottomIn: 0,
      tapeConfirmed: true,
    });
    expect(payload!.fronts[0]).toMatchObject({
      uid: "front-1",
      kind: "door",
      widthIn: 12.125,
      heightIn: 34.5,
    });
    expect(payload).not.toHaveProperty("confidence");
    expect(payload).not.toHaveProperty("aiWidthIn");
  });

  it("lets any item be added, starts it as a needs-input customer item, and supports front defaults", () => {
    const base = newFlipLayoutItem("base_cabinet");
    expect(base).toMatchObject({
      id: null,
      source: "customer",
      needsInput: true,
      confidence: 1,
    });
    expect(base.widthText).toBe("24");
    const drawer = newFlipLayoutFront("drawer_front", base);
    expect(drawer).toMatchObject({
      kind: "drawer_front",
      widthText: "24",
      heightText: "8",
      confidence: 1,
      source: "customer",
    });
    const door = newFlipLayoutFront("door", { ...base, widthText: "30", heightText: "42" });
    expect(door).toMatchObject({ kind: "door", widthText: "30", heightText: "42" });
  });

  it("strips fronts from non-cabinet items before saving", () => {
    const range = flipLayoutItemDraftFromDetected(
      detected({ kind: "range", label: "Range" }),
    );
    const [payload] = serializeFlipLayoutItems([range]);
    expect(payload!.fronts).toHaveLength(0);
  });

  it("rejects bad inch text before the request reaches the server", () => {
    const draft = flipLayoutItemDraftFromDetected(detected());
    draft.widthText = "24 inches";
    expect(() => serializeFlipLayoutItems([draft])).toThrow(/width must be inches/i);
    draft.widthText = "0";
    expect(() => serializeFlipLayoutItems([draft])).toThrow(/greater than zero/i);
    draft.widthText = "-42";
    expect(() => serializeFlipLayoutItems([draft])).toThrow(/greater than zero/i);
    draft.widthText = "abc";
    expect(() => serializeFlipLayoutItems([draft])).toThrow(/width must be inches/i);
  });

  it("flags calibration-changed cabinets and fronts that do not fit for review", () => {
    const calibrated = flipLayoutItemDraftFromDetected(
      detected({ widthIn: 36, aiWidthIn: 30 }),
    );
    expect(calibrated.reviewReasons?.join(" ")).toMatch(/calibration changed width/i);

    const hutch = detected({ widthIn: 30, heightIn: 18, aiHeightIn: 48 });
    const tallerFront = { ...hutch.fronts[0]!, heightIn: 47.657 };
    const oversized = flipLayoutItemDraftFromDetected({
      ...hutch,
      fronts: [tallerFront],
    });
    expect(oversized.reviewReasons?.join(" ")).toMatch(/taller than/i);

    const clean = flipLayoutItemDraftFromDetected(
      detected({ widthIn: 36, aiWidthIn: 36, heightIn: 48, aiHeightIn: 48 }),
    );
    expect(clean.reviewReasons).toEqual([]);
  });

  it("produces numeric preview data from the same drafts used by the inputs", () => {
    const draft = flipLayoutItemDraftFromDetected(detected());
    draft.widthText = "24 1/2";
    const [preview] = flipLayoutPreviewItems([draft]);
    expect(preview).toMatchObject({
      key: "item-7",
      widthIn: 24.5,
      heightIn: 34.5,
      needsInput: false,
      bbox: [0.1, 0.2, 0.3, 0.4],
    });
  });
});
