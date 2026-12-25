// @vitest-environment jsdom
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/lib/trpc", () => ({
  trpc: { flipMyKitchen: { projects: { photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: null }) } } } },
}));
vi.mock("@/lib/flipPhotoUpload", () => ({
  prepareFlipPhotoUpload: async () => ({ fileBase64: "AAAA", mimeType: "image/jpeg", width: 10, height: 10 }),
}));

import { FlipWallCard, type FlipWallDraft } from "./FlipWallCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const startWall: FlipWallDraft = { id: 7, label: "Back Wall", kind: "back", lengthText: "", tapeConfirmed: false };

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

function Harness({
  initial = startWall,
  onPatch,
}: {
  initial?: FlipWallDraft;
  onPatch?: (patch: Partial<FlipWallDraft>) => void;
}) {
  const [wall, setWall] = useState(initial);
  return (
    <FlipWallCard
      wall={wall}
      onPatch={(patch) => {
        onPatch?.(patch);
        setWall((current) => ({ ...current, ...patch }));
      }}
      onUpload={async () => {}}
    />
  );
}

async function renderHarness(props: React.ComponentProps<typeof Harness> = {}) {
  await act(async () => {
    root.render(<Harness {...props} />);
  });
}

function typeSelect(): HTMLSelectElement {
  return container.querySelector<HTMLSelectElement>('[data-testid="flip-wall-type-7"]')!;
}

async function chooseType(kind: string) {
  const select = typeSelect();
  await act(async () => {
    select.value = kind;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("FlipWallCard wall-type dropdown", () => {
  it("renders every wall / elevation option", async () => {
    await renderHarness();
    expect(container.textContent).toContain("What is this photo?");
    const labels = Array.from(typeSelect().options).map((option) => option.textContent);
    expect(labels).toEqual([
      "Back Wall",
      "Front Sink Wall",
      "Left Wall",
      "Right Wall",
      "Island",
      "Peninsula",
      "Other",
    ]);
    expect(container.querySelector('[data-testid="flip-wall-role-badge-7"]')?.textContent).toBe("Back Wall");
  });

  it("selecting Island sets kind island and label Island without manual typing", async () => {
    const onPatch = vi.fn();
    await renderHarness({ onPatch });
    await chooseType("island");
    expect(onPatch).toHaveBeenCalledWith({ kind: "island", label: "Island" });
    expect(typeSelect().value).toBe("island");
    expect(container.querySelector('[data-testid="flip-wall-role-badge-7"]')?.textContent).toBe("Island");
    expect(container.querySelector('[data-testid="flip-wall-custom-label-7"]')).toBeNull();
  });

  it("selecting Other reveals the custom label input and a standard option hides it", async () => {
    await renderHarness();
    expect(container.querySelector('[data-testid="flip-wall-custom-label-7"]')).toBeNull();

    await chooseType("other");
    const custom = container.querySelector<HTMLInputElement>('[data-testid="flip-wall-custom-label-7"]');
    expect(custom).not.toBeNull();
    expect(container.textContent).toContain("Custom label");

    await chooseType("left");
    expect(container.querySelector('[data-testid="flip-wall-custom-label-7"]')).toBeNull();
    expect(container.querySelector('[data-testid="flip-wall-role-badge-7"]')?.textContent).toBe("Left Wall");
  });
});
