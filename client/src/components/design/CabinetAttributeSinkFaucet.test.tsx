// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { DEMO_FAUCETS, DEMO_SINKS } from "@/lib/demoDistributor";
import { verifiedPelicanSinkProfileForProduct } from "@/lib/pelicanFixtureProfiles";
import { sinksForCabinetAttributes } from "@/lib/attributeSinkFaucet";
import { CabinetAttributeSinkFaucet } from "./CabinetAttributeSinkFaucet";
import type { PlacedCabinet, SinkFixture } from "@/lib/design";

beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(cleanup);

function cabinet(code: string, width: number, placement: PlacedCabinet["placement"] = "base"): PlacedCabinet {
  return {
    uid: code.toLowerCase(),
    cabinetId: 1,
    masterCode: code,
    description: `${width}" cabinet`,
    category: placement === "base" ? "Base" : placement === "wall" ? "Wall" : "Tall",
    subCategory: placement === "base" ? "Base" : placement,
    placement,
    x: 0,
    y: 0,
    width,
    nominalWidth: width,
    depth: placement === "wall" ? 12 : 24,
    height: placement === "tall" ? 90 : placement === "wall" ? 30 : 34.5,
    rotation: 0,
  } as PlacedCabinet;
}

function renderPicker(cab: PlacedCabinet, currentSink: SinkFixture | null = null) {
  const onSelectSink = vi.fn();
  const onSelectFaucet = vi.fn();
  const onRemoveSink = vi.fn();
  const onRemoveFaucet = vi.fn();
  render(
    <LanguageProvider>
      <CabinetAttributeSinkFaucet
        cabinet={cab}
        roomType="kitchen"
        sinkProducts={DEMO_SINKS}
        faucetProducts={DEMO_FAUCETS}
        currentSink={currentSink}
        onSelectSink={onSelectSink}
        onSelectFaucet={onSelectFaucet}
        onRemoveSink={onRemoveSink}
        onRemoveFaucet={onRemoveFaucet}
      />
    </LanguageProvider>,
  );
  return { onSelectSink, onSelectFaucet, onRemoveSink, onRemoveFaucet };
}

describe("CabinetAttributeSinkFaucet", () => {
  it("hides 36, 30, and 24 inch sinks on a B21 and still offers a faucet after a sink is chosen", () => {
    const fitting = sinksForCabinetAttributes(DEMO_SINKS, cabinet("B21", 21), "kitchen");
    const wide = DEMO_SINKS.filter((row) => (verifiedPelicanSinkProfileForProduct(row)?.minimumCabinetWidthIn ?? 0) >= 24);
    const { onSelectSink } = renderPicker(cabinet("B21", 21));
    expect(screen.getByTestId("cabinet-attr-sink-faucet")).toBeTruthy();
    fireEvent.click(screen.getByTestId("cabinet-attr-sink-more"));
    for (const row of fitting) {
      expect(screen.getByTestId(`cabinet-attr-sink-option-${row.id}`)).toBeTruthy();
    }
    for (const row of wide) {
      expect(screen.queryByTestId(`cabinet-attr-sink-option-${row.id}`)).toBeNull();
    }
    fireEvent.click(screen.getByTestId(`cabinet-attr-sink-option-${fitting[0]!.id}`));
    expect(onSelectSink).toHaveBeenCalledWith(fitting[0]!.id);
    expect(screen.getByTestId("cabinet-attr-faucet-need-sink")).toBeTruthy();
  });

  it("shows wider sinks on a B36 and can remove a chosen sink and faucet", () => {
    const wide = DEMO_SINKS.find((row) => (verifiedPelicanSinkProfileForProduct(row)?.minimumCabinetWidthIn ?? 0) >= 30);
    expect(wide).toBeTruthy();
    const current: SinkFixture = {
      uid: "sink-1",
      type: "single",
      x: 0,
      y: 0,
      width: 30,
      depth: 18,
      faucet: true,
      cabinetUid: "b36",
      pelicanProductId: wide!.id,
      pelicanProductName: wide!.name,
      pelicanFaucetProductId: DEMO_FAUCETS[0]!.id,
      pelicanFaucetProductName: DEMO_FAUCETS[0]!.name,
    };
    const { onRemoveSink, onRemoveFaucet } = renderPicker(cabinet("B36", 36), current);
    fireEvent.click(screen.getByTestId("cabinet-attr-sink-more"));
    expect(screen.getByTestId(`cabinet-attr-sink-option-${wide!.id}`)).toBeTruthy();
    fireEvent.click(screen.getByTestId("cabinet-attr-sink-remove"));
    fireEvent.click(screen.getByTestId("cabinet-attr-faucet-remove"));
    expect(onRemoveSink).toHaveBeenCalled();
    expect(onRemoveFaucet).toHaveBeenCalled();
    expect(screen.getByTestId("cabinet-attr-sink-remove")).toBeTruthy();
    expect(screen.getByTestId("cabinet-attr-faucet-remove")).toBeTruthy();
  });

  it("shows each faucet finish on its own line so similar models stay distinguishable", () => {
    const faucet = DEMO_FAUCETS.find((row) => /Brushed Nickel/i.test(row.name)) ?? DEMO_FAUCETS[0]!;
    const current: SinkFixture = {
      uid: "sink-1",
      type: "single",
      x: 0,
      y: 0,
      width: 18,
      depth: 16,
      faucet: true,
      cabinetUid: "b21",
      pelicanProductId: DEMO_SINKS[0]!.id,
      pelicanProductName: DEMO_SINKS[0]!.name,
      pelicanFaucetProductId: faucet.id,
      pelicanFaucetProductName: faucet.name,
    };
    renderPicker(cabinet("B21", 21), current);
    fireEvent.click(screen.getByTestId("cabinet-attr-faucet-more"));
    const finish = screen.getByTestId(`cabinet-attr-faucet-finish-${faucet.id}`);
    expect(finish.textContent).toMatch(/Brushed Nickel|Chrome|Matte Black|Brushed Gold|Oil Rubbed Bronze/i);
    expect(screen.getByTestId(`cabinet-attr-faucet-option-${faucet.id}`).textContent).toContain(finish.textContent ?? "");
  });

  it("does not render sink controls on a wall cabinet", () => {
    renderPicker(cabinet("W3030", 30, "wall"));
    expect(screen.queryByTestId("cabinet-attr-sink-faucet")).toBeNull();
  });
});
