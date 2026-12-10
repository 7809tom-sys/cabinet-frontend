// @vitest-environment jsdom
/**
 * Order quotes start at 0 sq ft, so the header showed "0.0 sq ft · Slabs
 * needed: -" and the invoice line was blocked, even when the saved design
 * measures the top. The card now offers the design's numbers and a hand edit.
 */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlacedCabinet, RoomData } from "@/lib/design";
import { quoteFabricationSheet } from "@/lib/countertopLineArt";

const h = vi.hoisted(() => ({
  mutate: vi.fn(),
  options: null as null | { onSuccess?: (result: unknown) => void },
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    design: {
      setCountertopQuoteMeasurements: {
        useMutation: (options: typeof h.options) => {
          h.options = options;
          return { mutate: h.mutate, isPending: false };
        },
      },
    },
  },
}));
vi.mock("sonner", () => ({ toast: h.toast }));

import {
  CountertopQuoteMeasurements,
  designDiffersFromSaved,
  designMeasurements,
  savedMeasurements,
} from "./CountertopQuoteMeasurements";

const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
const base = (o: Partial<PlacedCabinet>): PlacedCabinet => ({
  uid: "b", cabinetId: 1, masterCode: "B-36", description: '36" Base', category: "Base", placement: "base",
  x: 0, y: 0, width: 36, depth: 24, height: 34.5, rotation: 0, ...o,
});
const placed: PlacedCabinet[] = [
  base({ uid: "b1", x: 0, wallId: "top", wallOffset: 0 }),
  base({ uid: "b2", x: 36, wallId: "top", wallOffset: 36 }),
  base({ uid: "b3", x: 72, wallId: "top", wallOffset: 72 }),
  base({ uid: "b4", x: 108, wallId: "top", wallOffset: 108 }),
];

/** An order-created quote: design saved, footage still 0. */
const orderQuote = { id: 7, roomData: JSON.stringify(room), placedCabinets: placed, squareFeet: "0.00", linearFeet: "0.00" };
const noDesignQuote = { id: 8, roomData: null, placedCabinets: null, squareFeet: "0.00", linearFeet: "0.00" };

const sheet = quoteFabricationSheet(orderQuote)!;
const expected = { squareFeet: sheet.totals.squareFeet, linearFeet: sheet.totals.linearFeet };

describe("countertop quote measurement helpers", () => {
  it("measures the design snapshot saved on the quote", () => {
    expect(expected.squareFeet).toBeGreaterThan(0);
    expect(designMeasurements(orderQuote)).toEqual(expected);
  });

  it("returns null when there is no design to measure", () => {
    expect(designMeasurements(noDesignQuote)).toBeNull();
    expect(designMeasurements({ id: 9, roomData: "{bad", placedCabinets: [] })).toBeNull();
  });

  it("reads saved footage and only offers the design when it differs", () => {
    expect(savedMeasurements(orderQuote)).toEqual({ squareFeet: 0, linearFeet: 0 });
    expect(designDiffersFromSaved(expected, { squareFeet: 0, linearFeet: 0 })).toBe(true);
    expect(designDiffersFromSaved(expected, expected)).toBe(false);
    expect(designDiffersFromSaved(null, { squareFeet: 0, linearFeet: 0 })).toBe(false);
  });
});

describe("CountertopQuoteMeasurements card section", () => {
  beforeEach(() => {
    h.mutate.mockReset();
    h.toast.success.mockReset();
    h.toast.error.mockReset();
  });
  afterEach(() => cleanup());

  it("flags a 0 sq ft quote and saves the design's measurements in one click", async () => {
    const onSaved = vi.fn();
    render(<CountertopQuoteMeasurements quote={orderQuote} onSaved={onSaved} />);
    expect(screen.getByTestId("countertop-quote-measurements-missing-7").textContent)
      .toContain(`The design measures ${expected.squareFeet.toFixed(1)} sq ft`);
    fireEvent.click(screen.getByTestId("countertop-quote-use-design-7"));
    expect(h.mutate).toHaveBeenCalledWith({ id: 7, ...expected, source: "design" });

    await act(async () => {
      h.options?.onSuccess?.({ id: 7, source: "design", before: { squareFeet: 0, linearFeet: 0 }, after: expected });
    });
    expect(onSaved).toHaveBeenCalled();
    expect(h.toast.success).toHaveBeenCalledWith(expect.stringContaining(`${expected.squareFeet.toFixed(1)} sq ft`));
  });

  it("hides the design button once the saved footage matches the design", () => {
    render(<CountertopQuoteMeasurements quote={{ ...orderQuote, squareFeet: String(expected.squareFeet), linearFeet: String(expected.linearFeet) }} onSaved={vi.fn()} />);
    expect(screen.queryByTestId("countertop-quote-use-design-7")).toBeNull();
    expect(screen.queryByTestId("countertop-quote-measurements-missing-7")).toBeNull();
  });

  it("saves hand-entered measurements and refuses an empty or zero entry", () => {
    render(<CountertopQuoteMeasurements quote={noDesignQuote} onSaved={vi.fn()} />);
    expect(screen.getByTestId("countertop-quote-measurements-missing-8").textContent).toContain("Enter them by hand");
    expect(screen.queryByTestId("countertop-quote-use-design-8")).toBeNull();

    fireEvent.click(screen.getByTestId("countertop-quote-edit-measurements-8"));
    const save = screen.getByTestId("countertop-quote-save-measurements-8") as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    fireEvent.change(screen.getByTestId("countertop-quote-sqft-8"), { target: { value: "0" } });
    expect(save.disabled).toBe(true);

    fireEvent.change(screen.getByTestId("countertop-quote-sqft-8"), { target: { value: "41.5" } });
    fireEvent.change(screen.getByTestId("countertop-quote-linft-8"), { target: { value: "22" } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    expect(h.mutate).toHaveBeenCalledWith({ id: 8, squareFeet: 41.5, linearFeet: 22, source: "manual" });
  });
});
