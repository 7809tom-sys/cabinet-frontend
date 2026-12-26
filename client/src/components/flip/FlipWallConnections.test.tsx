// @vitest-environment jsdom
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { inferFlipWallJoints, type FlipKitchenShape, type FlipShapeWall, type FlipWallJoint } from "@shared/flipKitchenShape";
import { FlipWallConnections } from "./FlipWallConnections";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
  shape,
  walls,
}: {
  shape: FlipKitchenShape;
  walls: FlipShapeWall[];
}) {
  const [joints, setJoints] = useState<FlipWallJoint[]>(() => inferFlipWallJoints(shape, walls));
  return <FlipWallConnections shape={shape} walls={walls} joints={joints} onChange={setJoints} />;
}

async function renderConnections(shape: FlipKitchenShape, walls: FlipShapeWall[]) {
  await act(async () => {
    root.render(<Harness shape={shape} walls={walls} />);
  });
}

describe("FlipWallConnections", () => {
  it("lists inferred corner joints for an L-shaped kitchen", async () => {
    await renderConnections("l", [
      { id: 1, kind: "back", label: "Back Wall" },
      { id: 2, kind: "right", label: "Right Wall" },
    ]);
    expect(container.textContent).toContain("Wall Connections");
    expect(container.querySelector('[data-testid="flip-wall-joint-copy-1"]')?.textContent).toBe(
      "Back Wall (Right end) → connects to → Right Wall (Left end)",
    );
    expect(container.querySelector('[data-testid="flip-disconnected-wall-warning"]')).toBeNull();
  });

  it("maps a 5-angle continuous kitchen and lets the user change a corner angle", async () => {
    const walls = [1, 2, 3, 4, 5].map((id) => ({ id, kind: "other", label: `Wall ${id}` }));
    await renderConnections("continuous", walls);
    expect(container.querySelector('[data-testid="flip-wall-joint-copy-1"]')?.textContent).toContain(
      "Wall 1 (Right end) → connects to → Wall 2 (Left end)",
    );
    expect(container.querySelector('[data-testid="flip-wall-joint-copy-4"]')?.textContent).toContain(
      "Wall 4 (Right end) → connects to → Wall 5 (Left end)",
    );
    const angle = container.querySelector<HTMLSelectElement>('[data-testid="flip-wall-joint-angle-2"]')!;
    await act(async () => {
      angle.value = "45";
      angle.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.querySelector<HTMLSelectElement>('[data-testid="flip-wall-joint-angle-2"]')?.value).toBe("45");
  });

  it("shows a disconnected-perimeter-wall warning badge when an L wall is standalone", async () => {
    await renderConnections("l", [
      { id: 1, kind: "back", label: "Back Wall" },
      { id: 2, kind: "right", label: "Right Wall" },
    ]);
    const target = container.querySelector<HTMLSelectElement>('[data-testid="flip-wall-joint-target-1"]')!;
    await act(async () => {
      target.value = "";
      target.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(container.querySelector('[data-testid="flip-disconnected-wall-warning"]')?.textContent).toContain(
      "not connected",
    );
    expect(container.querySelector('[data-testid="flip-wall-disconnected-badge-1"]')?.textContent).toBe("Not connected");
  });

  it("shows a vision-detected 45° corner on an L-shaped kitchen", async () => {
    const walls = [
      { id: 1, kind: "other", label: "Wall 1" },
      { id: 2, kind: "other", label: "Wall 2" },
    ];
    const joints = inferFlipWallJoints("l", walls, [
      { wallId: 1, adjacentWalls: [{ side: "right", cornerAngleDeg: 45, label: "Wall 2" }] },
    ]);
    await act(async () => {
      root.render(<FlipWallConnections shape="l" walls={walls} joints={joints} onChange={() => {}} />);
    });
    expect(container.querySelector<HTMLSelectElement>('[data-testid="flip-wall-joint-angle-1"]')?.value).toBe("45");
  });

  it("keeps Island standalone and does not warn on Galley", async () => {
    await renderConnections("galley", [
      { id: 1, kind: "back", label: "Back Wall" },
      { id: 2, kind: "front", label: "Front Sink Wall" },
      { id: 3, kind: "island", label: "Island" },
    ]);
    expect(container.querySelector('[data-testid="flip-wall-joint-target-3"]')).toHaveProperty("disabled", true);
    expect(container.querySelector('[data-testid="flip-disconnected-wall-warning"]')).toBeNull();
  });
});
