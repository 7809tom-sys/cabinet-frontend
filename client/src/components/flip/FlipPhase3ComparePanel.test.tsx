// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FLIP_PHASE3_PRICING_KEY,
  buildFlipPhase3Comparison,
  type FlipLayoutItem,
} from "@/lib/flipPhase3Quote";

vi.mock("@/lib/trpc", () => ({
  trpc: {
    flipMyKitchen: {},
  },
}));

import { FlipPhase3ComparePanel } from "./FlipPhase3ComparePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function kitchen60005(): FlipLayoutItem[] {
  const items: FlipLayoutItem[] = [];
  for (let i = 0; i < 8; i += 1) {
    items.push({
      kind: "base_cabinet",
      label: `Base ${i + 1}`,
      widthIn: 30,
      fronts: [
        { kind: "door" },
        { kind: "door" },
        { kind: "drawer_front" },
        ...(i < 2 ? [{ kind: "drawer_front" }] : []),
      ],
    });
  }
  for (let i = 0; i < 9; i += 1) {
    items.push({
      kind: "wall_cabinet",
      label: `Wall ${i + 1}`,
      widthIn: 30,
      fronts: i < 3 ? [{ kind: "door" }, { kind: "door" }] : [{ kind: "door" }],
    });
  }
  return items;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  localStorage.removeItem(FLIP_PHASE3_PRICING_KEY);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  localStorage.removeItem(FLIP_PHASE3_PRICING_KEY);
});

async function renderPanel(options?: { tier?: "homeowner" | "contractor" | "wholesale"; isAdmin?: boolean }) {
  const items = kitchen60005();
  const comparison = buildFlipPhase3Comparison(items, {
    pricingTier: options?.tier ?? "homeowner",
    recomputeFromCost: true,
  });
  await act(async () => {
    root.render(
      <FlipPhase3ComparePanel
        comparison={comparison}
        projectGoal="compare"
        opening={false}
        onOpenDesigner={() => {}}
        isAdmin={options?.isAdmin === true}
        pricingTier={options?.tier ?? "homeowner"}
        layoutItems={items}
      />,
    );
  });
}

describe("Flip Phase 3 estimate cards", () => {
  it.each(["homeowner", "contractor", "wholesale"] as const)(
    "renders Estimate, Your Cost, Margin, and Supplier on both cards for %s",
    async (tier) => {
      await renderPanel({ tier });
      const reface = container.querySelector('[data-testid="flip-quote-reface"]');
      const next = container.querySelector('[data-testid="flip-quote-new_construction"]');
      expect(reface?.textContent).toContain("Reface Estimate:");
      expect(reface?.textContent).toMatch(/Your Cost: \$/);
      expect(reface?.textContent).toMatch(/Margin: \$/);
      expect(reface?.textContent).toContain("Supplier: Innovation (Eagle)");
      expect(reface?.textContent).toContain("Paint-Grade Hard Maple (MDF Center)");
      expect(reface?.textContent).toContain("$23.50/sq ft");
      expect(next?.textContent).toContain("New Kitchen Estimate:");
      expect(next?.textContent).toContain("Your Cost: $4,750 ($3,950 cabinets + $800 freight)");
      expect(next?.textContent).toMatch(/Margin: \$/);
      expect(next?.textContent).toContain("Supplier: RTA Catalog");
    },
  );

  it("recalculates the Reface customer estimate and margin dollars when admin types a new margin %", async () => {
    await renderPanel({ isAdmin: true, tier: "homeowner" });
    const reface = container.querySelector('[data-testid="flip-quote-reface"]');
    const baselineCustomer = reface?.textContent ?? "";
    expect(baselineCustomer).toMatch(/Customer Price: \$/);
    expect(baselineCustomer).toMatch(/Margin: \$/);

    const input = container.querySelector<HTMLInputElement>('[data-testid="flip-margin-input-reface"]');
    expect(input).toBeTruthy();
    await act(async () => {
      fireEvent.change(input!, { target: { value: "30" } });
    });

    const updated = container.querySelector('[data-testid="flip-quote-reface"]');
    expect(updated?.textContent).toMatch(/Customer Price: \$/);
    expect(updated?.textContent).toMatch(/Wholesale Price: \$/);
    expect(updated?.textContent).toMatch(/Your Cost: \$/);
    expect(updated?.textContent).toMatch(/Margin: \$/);
    expect(updated?.textContent).not.toBe(baselineCustomer);
    const newKitchen = container.querySelector('[data-testid="flip-quote-new_construction"]');
    expect(newKitchen?.textContent).toContain("Your Cost: $4,750 ($3,950 cabinets + $800 freight)");
    expect(newKitchen?.textContent).not.toContain("Customer Price: $6,777");
  });

  it("shows Customer Price, Wholesale Price, Your Cost, editable Margin, and Supplier together for admin", async () => {
    await renderPanel({ isAdmin: true, tier: "homeowner" });
    const reface = container.querySelector('[data-testid="flip-quote-reface"]');
    const next = container.querySelector('[data-testid="flip-quote-new_construction"]');

    expect(reface?.textContent).toMatch(/Customer Price: \$/);
    expect(reface?.textContent).toMatch(/Wholesale Price: \$/);
    expect(reface?.textContent).toMatch(/Your Cost: \$/);
    expect(reface?.textContent).toMatch(/Margin: \$/);
    expect(reface?.textContent).toContain("Supplier: Innovation (Eagle)");
    expect(reface?.textContent).toContain("Door Material / Finish:");
    expect(container.querySelector('[data-testid="flip-margin-input-reface"]')).toBeTruthy();
    expect(container.querySelector<HTMLInputElement>('[data-testid="flip-supplier-input-reface"]')?.value).toBe(
      "Innovation (Eagle)",
    );

    expect(next?.textContent).toContain("Customer Price: $6,923");
    expect(next?.textContent).toContain("Wholesale Price: $4,750");
    expect(next?.textContent).toContain("Your Cost: $4,750 ($3,950 cabinets + $800 freight)");
    expect(next?.textContent).toMatch(/Margin: \$/);
    expect(next?.textContent).toContain("Supplier: RTA Catalog");
    expect(container.querySelector('[data-testid="flip-margin-input-new_construction"]')).toBeTruthy();
  });

  it("shows the selected Innovation (Eagle) material and recalculates Reface sq-ft pricing when it changes", async () => {
    const items = kitchen60005();
    const comparison = buildFlipPhase3Comparison(items, {
      pricingTier: "homeowner",
      refaceMaterialId: "paint_grade_maple",
      recomputeFromCost: true,
    });
    await act(async () => {
      root.render(
        <FlipPhase3ComparePanel
          comparison={comparison}
          projectGoal="compare"
          opening={false}
          onOpenDesigner={() => {}}
          pricingTier="homeowner"
          layoutItems={items}
          refaceMaterialId="paint_grade_maple"
          onRefaceMaterialChange={() => {}}
        />,
      );
    });
    const mapleCost = comparison.reface.costUsd;
    expect(container.querySelector('[data-testid="flip-reface-material-summary"]')?.textContent).toContain(
      "Paint-Grade Hard Maple (MDF Center)",
    );

    const walnut = buildFlipPhase3Comparison(items, {
      pricingTier: "homeowner",
      refaceMaterialId: "walnut",
      recomputeFromCost: true,
    });
    await act(async () => {
      root.render(
        <FlipPhase3ComparePanel
          comparison={walnut}
          projectGoal="compare"
          opening={false}
          onOpenDesigner={() => {}}
          pricingTier="homeowner"
          layoutItems={items}
          refaceMaterialId="walnut"
          onRefaceMaterialChange={() => {}}
        />,
      );
    });
    expect(container.querySelector('[data-testid="flip-reface-material-summary"]')?.textContent).toContain(
      "Walnut (Solid Wood)",
    );
    expect(walnut.reface.costUsd).toBeGreaterThan(mapleCost);
    expect(container.querySelector('[data-testid="flip-quote-reface"]')?.textContent).toContain(
      walnut.reface.yourCostLabel,
    );
  });
});
