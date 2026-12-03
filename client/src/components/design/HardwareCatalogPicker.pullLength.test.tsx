// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HardwareCatalogPicker } from "./HardwareCatalogPicker";
import { hardwareForCabinet, hardwareSchedule } from "@/lib/hardware";
import { attemptPlacePull } from "@/lib/pullLengthRule";
import type { PlacedCabinet } from "@/lib/design";

const NAPLES_LABEL = '399 mm (15-11/16") Overall Length Steel Cabinet Bar Pull. Holes are 319 mm center-to-center.';
const SHORT_LABEL = '152 mm (6") Overall Length Steel Cabinet Bar Pull. Holes are 96 mm center-to-center.';

vi.mock("@/lib/trpc", () => ({
  trpc: {
    hardware: {
      configurationFilters: {
        useQuery: () => ({ data: { collections: ["NAPLES", "KEYWEST"], productTypes: ["Bar pull", "Knob"] } }),
      },
      listConfigurations: {
        useQuery: () => ({
          data: {
            items: [
              {
                collection: "NAPLES",
                productType: "Bar pull",
                configurationKey: "naples-15",
                label: NAPLES_LABEL,
                variants: [{ id: 3900999, sku: "399SN", finish: "Satin Nickel", imageUrl: null, unitPriceCents: 4200 }],
              },
              {
                collection: "KEYWEST",
                productType: "Bar pull",
                configurationKey: "keywest-6",
                label: SHORT_LABEL,
                variants: [{ id: 3900049, sku: "152SN", finish: "Satin Nickel", imageUrl: null, unitPriceCents: 1550 }],
              },
            ],
          },
          isLoading: false,
          error: null,
        }),
      },
    },
  },
}));

afterEach(cleanup);

function cabinet(partial: Partial<PlacedCabinet>): PlacedCabinet {
  return {
    uid: partial.uid ?? "cab",
    cabinetId: 1,
    masterCode: partial.masterCode ?? "B15",
    description: partial.description ?? "Base",
    placement: partial.placement ?? "base",
    x: 0,
    y: 0,
    width: partial.width ?? 15,
    height: partial.height ?? 34.5,
    depth: 24,
    rotation: 0,
    numberOfDoors: partial.numberOfDoors ?? 1,
    numberOfDrawers: partial.numberOfDrawers ?? 0,
    ...partial,
  };
}

const narrow = cabinet({ uid: "narrow", masterCode: "B15", width: 15, height: 34.5 });
const bridge = cabinet({
  uid: "bridge",
  masterCode: "WR4230",
  description: "Bridge cabinet",
  placement: "wall",
  width: 42,
  height: 30,
  numberOfDoors: 2,
  refrigeratorAssemblyRole: "bridge",
});

describe("placing a 15-inch bar pull on a narrow cabinet or a bridge", () => {
  it("refuses the pull on both cabinets and leaves a shorter pull in place", () => {
    const naples = 15 + 11 / 16;
    for (const target of [narrow, bridge]) {
      const decision = attemptPlacePull({ pullLengthIn: naples, cabinet: target });
      expect(decision.placed, target.uid).toBe(false);
      expect(decision.reason, target.uid).toBeTruthy();
      expect(hardwareForCabinet(target, "bar-pull", { pullLengthIn: naples }).barPulls, target.uid).toBe(0);
      expect(hardwareForCabinet(target, "bar-pull").barPulls, target.uid).toBeGreaterThan(0);
    }
    const schedule = hardwareSchedule([narrow, bridge], "bar-pull", { pullLengthIn: naples });
    expect(schedule.barPulls).toBe(0);
    expect(schedule.pullLengthExcludedCabinets).toBe(2);
    expect(schedule.styleLabel).toBe("Bar Pulls");
    const sixInch = hardwareSchedule([narrow, bridge], "bar-pull", { pullLengthIn: 6 });
    expect(sixInch.pullLengthExcludedCabinets).toBe(0);
    expect(sixInch.barPulls).toBeGreaterThan(0);
    const shortBridge = cabinet({ ...bridge, uid: "short-bridge", height: 12, overRangeMicrowaveBridge: true });
    expect(attemptPlacePull({ pullLengthIn: 15, cabinet: shortBridge }).placed).toBe(false);
    expect(attemptPlacePull({ pullLengthIn: 15, cabinet: shortBridge }).reason).toMatch(/bridge/i);
  });

  it("disables the 15-inch bar pull in the picker and does not select it", () => {
    const onSelect = vi.fn();
    render(
      <HardwareCatalogPicker
        value={null}
        onSelect={onSelect}
        onClear={vi.fn()}
        cabinets={[narrow, bridge]}
      />,
    );
    fireEvent.click(screen.getByTestId("designer-real-hardware-trigger"));
    const blocked = screen.getByTestId("designer-real-hardware-select-3900999");
    const allowed = screen.getByTestId("designer-real-hardware-select-3900049");
    expect(blocked).toHaveProperty("disabled", true);
    expect(blocked.textContent).toContain("Too long");
    expect(screen.getByTestId("pull-length-reason-3900999").textContent).toMatch(/too long/i);
    expect(screen.getByTestId("pull-length-reason-3900999").textContent).toMatch(/cabinet|bridge/i);
    fireEvent.click(blocked);
    expect(onSelect).not.toHaveBeenCalled();
    expect(allowed).toHaveProperty("disabled", false);
    fireEvent.click(allowed);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].sku).toBe("152SN");
  });

  it("warns when a saved 15-inch pull is already on a narrow cabinet", () => {
    render(
      <HardwareCatalogPicker
        value={{
          vendorProductId: 3900999,
          sku: "399SN",
          collection: "NAPLES",
          productType: "Bar pull",
          configurationKey: "naples-15",
          configurationLabel: NAPLES_LABEL,
          finish: "Satin Nickel",
          imageUrl: null,
        }}
        onSelect={vi.fn()}
        onClear={vi.fn()}
        cabinets={[narrow]}
      />,
    );
    fireEvent.click(screen.getByTestId("designer-real-hardware-trigger"));
    const warning = screen.getByTestId("pull-length-selected-warning");
    expect(warning.textContent).toMatch(/too long/i);
    expect(warning.textContent).toMatch(/not placed/i);
    expect(screen.getByTestId("designer-real-hardware-select-3900999")).toHaveProperty("disabled", true);
  });
});
