// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AutoDesignIntakeSection } from "./AutoDesignIntakeSection";
import { emptyAutoDesignIntake, type AutoDesignIntake } from "@/lib/autoDesignFifteenRules";

afterEach(cleanup);

const island = (patch: Partial<AutoDesignIntake> = {}): AutoDesignIntake => ({
  ...emptyAutoDesignIntake(),
  islandOrPeninsula: "island",
  ...patch,
});

describe("Auto Design setup: island options (Tom, Dec 16 2026)", () => {
  it("asks how the customer wants the island only when an island is picked", () => {
    render(<AutoDesignIntakeSection intake={emptyAutoDesignIntake()} onChange={vi.fn()} />);
    expect(screen.queryByTestId("intake-island-options")).toBeNull();
    cleanup();
    render(<AutoDesignIntakeSection intake={island()} onChange={vi.fn()} />);
    expect(screen.getByText("How do you want your island?")).toBeTruthy();
    expect(screen.getByLabelText("Cooktop in the island")).toBeTruthy();
    expect(screen.getByLabelText("Island cabinet sides")).toBeTruthy();
  });

  it("an oven cabinet preselects the cooktop in the island and says why", () => {
    render(<AutoDesignIntakeSection intake={island()} onChange={vi.fn()} ovenCabinetChosen />);
    const hint = screen.getByTestId("intake-island-cooktop-hint").textContent ?? "";
    expect(hint).toContain("no range goes on the wall");
    expect(hint).toContain("an oven cabinet is in the plan");
  });

  it("the customer's no wins over the oven default", () => {
    render(<AutoDesignIntakeSection intake={island({ islandCooktop: false })} onChange={vi.fn()} ovenCabinetChosen />);
    const hint = screen.getByTestId("intake-island-cooktop-hint").textContent ?? "";
    expect(hint).toContain("The range stays on the wall.");
    expect(hint).not.toContain("an oven cabinet is in the plan");
  });

  it("without an oven cabinet the default is no cooktop in the island", () => {
    render(<AutoDesignIntakeSection intake={island()} onChange={vi.fn()} />);
    expect(screen.getByTestId("intake-island-cooktop-hint").textContent).toContain("The range stays on the wall.");
  });
});
