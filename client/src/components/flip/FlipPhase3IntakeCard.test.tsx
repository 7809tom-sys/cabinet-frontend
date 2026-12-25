// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FLIP_PHASE3_INTAKE, type FlipPhase3Intake } from "@/lib/flipPhase3Quote";
import { FLIP_DEFAULT_REFACE_MATERIALS, formatFlipRefaceMaterialOption } from "@shared/flipPricingConfig";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    flipMyKitchen: {},
  },
}));

import { FlipPhase3IntakeCard } from "./FlipPhase3IntakeCard";

afterEach(() => {
  cleanup();
});

describe("Flip My Kitchen intake Door Material / Finish", () => {
  it("renders every Innovation (Eagle) species before photo upload", () => {
    render(<FlipPhase3IntakeCard intake={DEFAULT_FLIP_PHASE3_INTAKE} onChange={() => {}} />);
    expect(screen.getByText("Door Material / Finish — Innovation (Eagle)")).toBeTruthy();
    const select = screen.getByTestId("flip-reface-material") as HTMLSelectElement;
    expect(select.value).toBe("paint_grade_maple");
    expect(select.options).toHaveLength(FLIP_DEFAULT_REFACE_MATERIALS.length);
    for (const material of FLIP_DEFAULT_REFACE_MATERIALS) {
      expect([...select.options].some((option) => option.value === material.id)).toBe(true);
      expect(screen.getByText(formatFlipRefaceMaterialOption(material))).toBeTruthy();
    }
    expect(screen.getByText("Red Oak (Solid Wood) — $17.95/sq ft")).toBeTruthy();
  });

  it("persists the selected refaceMaterialId through onChange", () => {
    const onChange = vi.fn();
    render(<FlipPhase3IntakeCard intake={DEFAULT_FLIP_PHASE3_INTAKE} onChange={onChange} />);
    fireEvent.change(screen.getByTestId("flip-reface-material"), { target: { value: "walnut" } });
    expect(onChange).toHaveBeenCalledWith({
      ...DEFAULT_FLIP_PHASE3_INTAKE,
      refaceMaterialId: "walnut",
    } satisfies FlipPhase3Intake);
  });
});
