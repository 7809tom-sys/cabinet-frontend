// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const detectWall = vi.fn();
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("wouter", () => ({ useLocation: () => ["/flip-my-kitchen", vi.fn()] }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    flipMyKitchen: {
      projects: {
        detectWall: { useMutation: () => ({ mutateAsync: (input: unknown) => detectWall(input) }) },
        saveDetection: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        openDesigner: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: null }) },
      },
    },
  },
}));

import { FlipLayoutStage } from "./FlipLayoutStage";
import type { FlipProjectView, FlipServerWall } from "./flipProjectTypes";
import { DEFAULT_FLIP_PHASE3_INTAKE } from "@/lib/flipPhase3Quote";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function wall(id: number, label: string, kind: FlipServerWall["kind"], withPhoto: boolean): FlipServerWall {
  return {
    id,
    label,
    kind,
    lengthIn: null,
    tapeConfirmed: false,
    photos: withPhoto ? [{ id: id * 10, wallId: id, kind: "wall", width: 1200, height: 1600 }] : [],
    detection: null,
  };
}

function project(walls: FlipServerWall[]): FlipProjectView {
  return {
    project: {
      id: 1,
      name: "My kitchen",
      status: "draft",
      isTest: true,
      designId: null,
      ceilingHeightIn: null,
      updatedAt: "2026-12-25T00:00:00Z",
    },
    walls,
    otherPhotos: [],
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  detectWall.mockReset();
  detectWall.mockImplementation(async () => project([]));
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
        projectId={1}
        projectData={data}
        intake={DEFAULT_FLIP_PHASE3_INTAKE}
        onRefresh={async () => {}}
      />,
    );
  });
}

function button(testId: string): HTMLButtonElement {
  const el = container.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`missing ${testId}`);
  return el;
}

async function click(el: HTMLElement) {
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await act(async () => {
    await Promise.resolve();
  });
}

const onePhotoThreeEmpty = () =>
  project([
    wall(1, "Back wall", "back", true),
    wall(2, "Left wall", "left", false),
    wall(3, "Right wall", "right", false),
    wall(4, "Front wall", "front", false),
  ]);

describe("Flip My Kitchen per-wall detection gate", () => {
  it("unlocks detection for a wall with a photo even with 3 empty walls and no tape-confirmed lengths", async () => {
    await render(onePhotoThreeEmpty());
    const detectAll = button("flip-detect-layout");
    expect(detectAll.disabled).toBe(false);
    expect(detectAll.textContent).toContain("Detect layout from photos");
    const detectThis = button("flip-detect-selected-wall");
    expect(detectThis.textContent).toContain("Detect this wall");
    expect(detectThis.disabled).toBe(false);
    expect(container.textContent).toContain(
      "Run detection for this wall, or use “Detect layout from photos” above to read every wall with a photo. You can add or confirm tape measurements anytime after.",
    );
    expect(container.textContent).not.toContain("tape-confirmed length for every wall");

    await click(detectAll);
    expect(detectWall).toHaveBeenCalledTimes(1);
    expect(detectWall.mock.calls[0]![0]).toMatchObject({ projectId: 1, wallId: 1 });
  });

  it("Detect this wall calls detectWall for the selected photo wall only", async () => {
    await render(onePhotoThreeEmpty());
    await click(button("flip-detect-selected-wall"));
    expect(detectWall).toHaveBeenCalledTimes(1);
    expect(detectWall.mock.calls[0]![0]).toMatchObject({ projectId: 1, wallId: 1 });
  });

  it("keeps Detect this wall disabled on a selected wall with no photo and shows the upload hint", async () => {
    await render(onePhotoThreeEmpty());
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    const left = tabs.find((tab) => tab.textContent?.includes("Left wall"));
    expect(left).toBeTruthy();
    await click(left!);
    const detectThis = button("flip-detect-selected-wall");
    expect(detectThis.disabled).toBe(true);
    expect(container.textContent).toContain("Upload a photo for this wall on Step 1 before running detection.");
    await click(detectThis);
    expect(detectWall).not.toHaveBeenCalled();
    // The photo wall elsewhere still lets the all-photos button run.
    expect(button("flip-detect-layout").disabled).toBe(false);
  });

  it("disables both detect buttons when no wall has a photo", async () => {
    await render(project([wall(1, "Back wall", "back", false), wall(2, "Left wall", "left", false)]));
    expect(button("flip-detect-layout").disabled).toBe(true);
    expect(button("flip-detect-selected-wall").disabled).toBe(true);
  });

  it("does not show a straight-on angle-shot penalty when the client check flagged the photo", async () => {
    await act(async () => {
      root.render(
        <FlipLayoutStage
          projectId={1}
          projectData={onePhotoThreeEmpty()}
          intake={DEFAULT_FLIP_PHASE3_INTAKE}
          clientAngleByWall={{ 1: true }}
          onRefresh={async () => {}}
        />,
      );
    });
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
    expect(container.textContent).not.toContain("shoot straight-on");
    expect(container.textContent).toContain("Wide, corner, and multi-wall photos are fine");
  });

  it("keeps the angle-shot warning hidden on the layout step for a straight-on wall", async () => {
    await render(onePhotoThreeEmpty());
    expect(container.querySelector('[data-testid="flip-angle-shot-warning"]')).toBeNull();
  });

  it("shows the backend timeout message instead of a straight-on hint", async () => {
    const failed = onePhotoThreeEmpty();
    failed.walls[0] = {
      ...failed.walls[0]!,
      detection: {
        id: 1,
        status: "failed",
        photoId: 10,
        wallQuad: null,
        tapeLengthIn: null,
        ceilingHeightIn: null,
        ceilingConfidence: null,
        ceilingSource: "default",
        wallConfidence: null,
        notes: [],
        error: "Vision request timed out after 25000ms",
        stale: false,
        staleReasons: [],
        items: [],
      },
    };
    await render(failed);
    expect(container.querySelector('[data-testid="flip-detection-error"]')?.textContent).toBe(
      "Vision request timed out after 25000ms",
    );
    expect(container.textContent).not.toContain("shoot straight-on");
  });

  it("shows the selected wall role badge on each layout tab", async () => {
    await render(project([
      wall(1, "Back Wall", "back", true),
      wall(2, "Island", "island", true),
    ]));
    expect(container.querySelector('[data-testid="flip-layout-wall-role-1"]')?.textContent).toBe("Back Wall");
    expect(container.querySelector('[data-testid="flip-layout-wall-role-2"]')?.textContent).toBe("Island");
  });
});
