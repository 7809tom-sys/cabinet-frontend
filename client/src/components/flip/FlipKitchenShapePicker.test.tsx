// @vitest-environment jsdom
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FlipKitchenShapePicker } from "./FlipKitchenShapePicker";
import type { FlipKitchenShape } from "@shared/flipKitchenShape";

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

function Harness({ inferred = "u" as FlipKitchenShape }: { inferred?: FlipKitchenShape }) {
  const [value, setValue] = useState<FlipKitchenShape | null>(null);
  return <FlipKitchenShapePicker value={value} inferred={inferred} onChange={setValue} />;
}

describe("FlipKitchenShapePicker", () => {
  it("renders L-Shaped, U-Shaped, Galley, One-Wall, and Continuous / Multi-Angle", async () => {
    await act(async () => {
      root.render(<Harness />);
    });
    expect(container.textContent).toContain("Kitchen Shape");
    expect(container.querySelector('[data-testid="flip-kitchen-shape-l"]')?.textContent).toBe("L-Shaped");
    expect(container.querySelector('[data-testid="flip-kitchen-shape-u"]')?.textContent).toBe("U-Shaped");
    expect(container.querySelector('[data-testid="flip-kitchen-shape-galley"]')?.textContent).toBe("Galley");
    expect(container.querySelector('[data-testid="flip-kitchen-shape-one_wall"]')?.textContent).toBe("One-Wall");
    expect(container.querySelector('[data-testid="flip-kitchen-shape-continuous"]')?.textContent).toBe(
      "Continuous / Multi-Angle",
    );
    expect(container.querySelector('[data-testid="flip-kitchen-shape-u"]')?.getAttribute("aria-checked")).toBe("true");
  });

  it("suggests Back Wall + Right Wall after L-Shaped is picked", async () => {
    await act(async () => {
      root.render(<Harness inferred="u" />);
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="flip-kitchen-shape-l"]')!.click();
    });
    expect(container.querySelector('[data-testid="flip-kitchen-shape-suggestion"]')?.textContent).toContain(
      "Back Wall · Right Wall",
    );
  });
});
