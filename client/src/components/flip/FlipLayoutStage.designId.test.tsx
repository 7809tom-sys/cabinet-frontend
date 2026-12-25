// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const openDesigner = vi.fn();
const setLocation = vi.fn();
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock("wouter", () => ({ useLocation: () => ["/flip-my-kitchen", setLocation] }));
vi.mock("@/lib/trpc", () => ({
  trpc: {
    flipMyKitchen: {
      projects: {
        detectWall: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        saveDetection: { useMutation: () => ({ mutateAsync: vi.fn() }) },
        openDesigner: { useMutation: () => ({ mutateAsync: (input: unknown) => openDesigner(input) }) },
        photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: null }) },
      },
    },
  },
}));

import { FlipLayoutStage } from "./FlipLayoutStage";
import type { FlipProjectView } from "./flipProjectTypes";
import { DEFAULT_FLIP_PHASE3_INTAKE, FLIP_DESIGNER_HANDOFF_KEY } from "@/lib/flipPhase3Quote";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const data: FlipProjectView = {
  project: {
    id: 7,
    name: "My kitchen",
    status: "ready",
    isTest: true,
    designId: null,
    ceilingHeightIn: 96,
    updatedAt: "2026-12-25T00:00:00Z",
  },
  walls: [
    {
      id: 1,
      label: "Back wall",
      kind: "back",
      lengthIn: 140,
      tapeConfirmed: false,
      photos: [{ id: 10, wallId: 1, kind: "wall", width: 1200, height: 1600 }],
      detection: {
        id: 30001,
        status: "complete",
        photoId: 10,
        wallQuad: null,
        tapeLengthIn: 140,
        ceilingHeightIn: 96,
        ceilingConfidence: null,
        ceilingSource: "default",
        wallConfidence: null,
        notes: [],
        error: null,
        stale: false,
        staleReasons: [],
        items: [
          {
            id: 30009,
            kind: "door_opening",
            label: "Door 32",
            leftIn: 108,
            widthIn: 32,
            heightIn: 80,
            bottomIn: 0,
            aiLeftIn: 135,
            aiWidthIn: 32,
            aiHeightIn: 80,
            aiBottomIn: 0,
            confidence: 0.7,
            needsInput: false,
            needsInputReason: null,
            tapeConfirmed: false,
            source: "ai",
            fronts: [],
            notes: null,
            bbox: null,
          },
          {
            id: 30010,
            kind: "base_cabinet",
            label: "Base 15",
            leftIn: 98,
            widthIn: 15,
            heightIn: 34.5,
            bottomIn: 0,
            aiLeftIn: 98,
            aiWidthIn: 15,
            aiHeightIn: 34.5,
            aiBottomIn: 0,
            confidence: 0.9,
            needsInput: false,
            needsInputReason: null,
            tapeConfirmed: false,
            source: "ai",
            fronts: [],
            notes: null,
            bbox: null,
          },
        ],
      },
    },
  ],
  otherPhotos: [],
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  openDesigner.mockReset();
  setLocation.mockReset();
  sessionStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Flip Step 3 open designer navigation", () => {
  it("writes the Flip handoff and opens /design with load=<designId>, flipMode and flipTest=1", async () => {
    openDesigner.mockResolvedValue({ designId: 16530001, isTest: true });
    await act(async () => {
      root.render(
        <FlipLayoutStage projectId={7} projectData={data} intake={DEFAULT_FLIP_PHASE3_INTAKE} onRefresh={async () => {}} />,
      );
    });
    const open = container.querySelector<HTMLButtonElement>('[data-testid="flip-open-3d-reface"]');
    expect(open).not.toBeNull();
    await act(async () => {
      open!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(openDesigner).toHaveBeenCalledWith({ projectId: 7 });
    expect(setLocation).toHaveBeenCalledTimes(1);
    const href = String(setLocation.mock.calls[0]?.[0]);
    const params = new URL(href, "http://localhost").searchParams;
    expect(href.startsWith("/design?")).toBe(true);
    expect(params.get("load")).toBe("16530001");
    expect(params.get("flipMode")).toBe("reface");
    expect(params.get("flipTest")).toBe("1");
    expect(params.get("room")).toBe("kitchen");
    expect(params.get("panel")).toBe("room");

    const stored = JSON.parse(sessionStorage.getItem(FLIP_DESIGNER_HANDOFF_KEY) ?? "null") as {
      walls: Array<{ items: Array<{ kind: string; aiLeftIn?: number | null }> }>;
    } | null;
    expect(stored).not.toBeNull();
    const door = stored!.walls[0]!.items.find((item) => item.kind === "door_opening");
    // The stale clamped edge doorway is dropped before it reaches the Designer.
    expect(door).toBeUndefined();
  });
});
