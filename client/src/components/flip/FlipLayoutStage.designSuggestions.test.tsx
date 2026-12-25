// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("wouter", () => ({ useLocation: () => ["/flip-my-kitchen", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    flipMyKitchen: {
      projects: {
        detectWall: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        saveDetection: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        openDesigner: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: null }) },
      },
    },
  },
}));

import { FlipLayoutStage } from "./FlipLayoutStage";
import type { FlipProjectView } from "./flipProjectTypes";
import { DEFAULT_FLIP_PHASE3_INTAKE } from "@/lib/flipPhase3Quote";
import type { FlipDetectedItem, FlipItemKind } from "@shared/flipLayout";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function item(
  id: number,
  kind: FlipItemKind,
  label: string,
  leftIn: number,
  widthIn: number,
  bottomIn: number,
  heightIn: number,
): FlipDetectedItem {
  return {
    id,
    kind,
    label,
    leftIn,
    widthIn,
    heightIn,
    bottomIn,
    aiLeftIn: leftIn,
    aiWidthIn: widthIn,
    aiHeightIn: heightIn,
    aiBottomIn: bottomIn,
    confidence: 0.92,
    needsInput: false,
    needsInputReason: null,
    tapeConfirmed: false,
    source: "ai",
    fronts: [],
    notes: null,
    bbox: null,
  };
}

function tomRightElevation(options?: {
  fillerWidthIn?: number;
  includeFiller?: boolean;
  designSuggestions?: FlipProjectView["designSuggestions"];
}): FlipProjectView {
  const fillerWidthIn = options?.fillerWidthIn ?? 3;
  const includeFiller = options?.includeFiller ?? true;
  const items: FlipDetectedItem[] = [
    item(1, "base_cabinet", "B15", 0, 15, 0, 34.5),
    item(2, "wall_cabinet", "W1230", 0, 12, 54, 30),
  ];
  if (includeFiller) {
    items.push(item(3, "wall_filler", "Wall filler", 12, fillerWidthIn, 54, 30));
  }
  return {
    project: {
      id: 11,
      name: "Tom kitchen",
      status: "ready",
      isTest: true,
      designId: null,
      ceilingHeightIn: 96,
      updatedAt: "2026-12-25T00:00:00Z",
    },
    walls: [
      {
        id: 2,
        label: "Right wall",
        kind: "right",
        lengthIn: 144,
        tapeConfirmed: true,
        photos: [{ id: 20, wallId: 2, kind: "wall", width: 1200, height: 1600 }],
        detection: {
          id: 40001,
          status: "complete",
          photoId: 20,
          wallQuad: null,
          tapeLengthIn: 144,
          ceilingHeightIn: 96,
          ceilingConfidence: null,
          ceilingSource: "customer",
          wallConfidence: 0.9,
          notes: [],
          error: null,
          stale: false,
          staleReasons: [],
          items,
        },
      },
    ],
    otherPhotos: [],
    designSuggestions: options?.designSuggestions,
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function render(data: FlipProjectView) {
  await act(async () => {
    root.render(
      <FlipLayoutStage
        projectId={11}
        projectData={data}
        intake={DEFAULT_FLIP_PHASE3_INTAKE}
        onRefresh={async () => {}}
      />,
    );
  });
}

async function click(el: HTMLElement) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function itemCards(): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-testid="flip-layout-item"]'));
}

function cardByLabel(label: string): HTMLElement {
  const card = itemCards().find((entry) => entry.textContent?.includes(label));
  if (!card) throw new Error(`missing item ${label}`);
  return card;
}

describe("Flip layout design improvement suggestions", () => {
  it("renders the suggestion card for Tom's 144 in Right elevation proposing the 15 in swap", async () => {
    await render(tomRightElevation({ fillerWidthIn: 3 }));
    const card = container.querySelector('[data-testid="flip-design-suggestions"]');
    expect(card).not.toBeNull();
    expect(card?.textContent).toContain("Design Improvement Suggestions");
    expect(card?.textContent).toContain('Replace 12" wall cabinet with 15" wall cabinet');
    expect(card?.textContent?.toLowerCase()).toContain("same coverage, fewer pieces");
    expect(card?.textContent?.toLowerCase()).toMatch(/no filler|eliminat/);
    expect(card?.textContent).toContain('12" + filler → 15" upper');
    expect(card?.textContent).toContain('Apply 15" swap');
    expect(card?.textContent).toContain("B15");
  });

  it("also proposes the swap when the adjacent filler is 4 1/2 in", async () => {
    await render(tomRightElevation({ fillerWidthIn: 4.5 }));
    const card = container.querySelector('[data-testid="flip-design-suggestions"]');
    expect(card).not.toBeNull();
    expect(card?.textContent).toContain('Replace 12" wall cabinet with 15" wall cabinet');
    expect(card?.textContent?.toLowerCase()).toContain("same coverage, fewer pieces");
  });

  it("stays hidden when there are no filler-swap suggestions", async () => {
    await render(tomRightElevation({ includeFiller: false }));
    expect(container.querySelector('[data-testid="flip-design-suggestions"]')).toBeNull();
    expect(container.textContent).not.toContain("Design Improvement Suggestions");
  });

  it("clicking Apply swap updates the upper width and removes the consumed filler", async () => {
    await render(tomRightElevation({ fillerWidthIn: 3 }));
    const apply = container.querySelector<HTMLButtonElement>(
      '[data-testid="flip-design-suggestion-apply"]',
    );
    expect(apply).not.toBeNull();
    await click(apply!);

    const upper = cardByLabel("W1230");
    expect(upper.textContent).toContain("15″ wide");
    expect(itemCards().some((entry) => entry.textContent?.includes("Wall filler"))).toBe(false);
    expect(container.querySelector('[data-testid="flip-design-suggestions"]')).toBeNull();
  });
});
