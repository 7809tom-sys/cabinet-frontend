// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tomsKitchen, tomsUKitchen } from "@/lib/__fixtures__/tomsSlabKitchen";
import { CountertopSeamConfirmDialog } from "./CountertopSeamConfirmDialog";

afterEach(cleanup);

describe("countertop seam confirmation", () => {
  it("shows the proposed seams and both slab counts, and reports the customer's choice", () => {
    const onChoose = vi.fn();
    render(
      <CountertopSeamConfirmDialog open onOpenChange={() => {}} sheet={tomsKitchen()} slabSizeText={'126" x 63"'} productName="PEL-17 Grey Mist" value={null} onChoose={onChoose} />,
    );
    expect(screen.getByTestId("countertop-seam-count-seams").textContent).toBe("1 slab");
    expect(screen.getByTestId("countertop-seam-count-no-seams").textContent).toBe("2 slabs");
    // Seams are drawn red only on the seams option; the drawing reads the same pieces.
    expect(screen.getByTestId("countertop-seam-plan-seams").querySelectorAll('[data-seam="shown"]')).toHaveLength(1);
    expect(screen.getByTestId("countertop-seam-sink-note").textContent).toContain("No sink was found");
    expect(screen.getByTestId("countertop-seam-plan-no-seams").querySelectorAll('[data-seam="shown"]')).toHaveLength(0);
    expect(screen.getByTestId("countertop-seam-slabs-no-seams").querySelectorAll("figure")).toHaveLength(2);
    fireEvent.click(screen.getByTestId("countertop-seam-choose-no-seams"));
    expect(onChoose).toHaveBeenCalledWith("no-seams");
  });

  it("shows a forced corner cut even with No seams, and the sink it stays clear of", () => {
    render(<CountertopSeamConfirmDialog open onOpenChange={() => {}} sheet={tomsUKitchen()} slabSizeText={'138" x 79"'} productName="Super Jumbo" value={null} onChoose={() => {}} />);
    expect(screen.getByTestId("countertop-seam-plan-no-seams").querySelectorAll('[data-seam="shown"]')).toHaveLength(1);
    expect(screen.getByTestId("countertop-seam-plan-no-seams").querySelectorAll('[data-sink="shown"]')).toHaveLength(1);
    expect(screen.getByTestId("countertop-seam-sink-note").textContent).toContain("4″ or more off the sink");
  });

  it("still asks when the product has no slab size, without inventing a count", () => {
    render(<CountertopSeamConfirmDialog open onOpenChange={() => {}} sheet={tomsKitchen()} slabSizeText={null} productName={null} value={null} onChoose={() => {}} />);
    expect(screen.getByTestId("countertop-seam-no-plan")).toBeTruthy();
    expect(screen.queryByTestId("countertop-seam-count-seams")).toBeNull();
  });
});
