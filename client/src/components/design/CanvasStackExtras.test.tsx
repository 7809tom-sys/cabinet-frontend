// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CanvasStackExtras } from "./CanvasStackExtras";
import { GlassStackerPanel } from "./GlassStackerPanel";

afterEach(cleanup);

describe("CanvasStackExtras", () => {
  it("renders Countertop, Floor, and Stackers as labelled column buttons", () => {
    render(
      <CanvasStackExtras
        dropDisabled={false}
        countertopLabel="Drop to countertop"
        countertopTitle="Place this wall cabinet directly on the finished countertop top line"
        floorLabel="Drop to floor"
        floorTitle="Drop this wall cabinet to the floor as an island/peninsula base"
        onDropToCountertop={() => {}}
        onDropToFloor={() => {}}
        stackersOpen={false}
        onToggleStackers={() => {}}
      />,
    );
    const countertop = screen.getByTestId("designer-drop-to-countertop");
    const floor = screen.getByTestId("designer-drop-to-floor");
    const stackers = screen.getByTestId("designer-glass-stackers");
    expect(countertop.getAttribute("aria-label")).toBe("Drop to countertop");
    expect(countertop.textContent).toContain("Countertop");
    expect(countertop.getAttribute("title")).toContain("Drop to countertop");
    expect(countertop.className).toContain("three-d-floating-button");
    expect(floor.getAttribute("aria-label")).toBe("Drop to floor");
    expect(floor.textContent).toContain("Floor");
    expect(floor.getAttribute("title")).toContain("Drop to floor");
    expect(stackers.getAttribute("aria-label")).toBe("Add glass stackers");
    expect(stackers.textContent).toContain("Stackers");
    expect(stackers.getAttribute("aria-expanded")).toBe("false");
  });

  it("keeps drop disabled until a wall cabinet is selected, and calls the matching handler", () => {
    const onDropToCountertop = vi.fn();
    const onDropToFloor = vi.fn();
    const onToggleStackers = vi.fn();
    const { rerender } = render(
      <CanvasStackExtras
        dropDisabled
        dropDisabledTitle="Select a wall cabinet first"
        countertopLabel="Drop to countertop"
        floorLabel="Drop to floor"
        onDropToCountertop={onDropToCountertop}
        onDropToFloor={onDropToFloor}
        stackersOpen={false}
        onToggleStackers={onToggleStackers}
      />,
    );
    const countertop = screen.getByTestId("designer-drop-to-countertop") as HTMLButtonElement;
    const floor = screen.getByTestId("designer-drop-to-floor") as HTMLButtonElement;
    expect(countertop.disabled).toBe(true);
    expect(floor.disabled).toBe(true);
    expect(countertop.getAttribute("title")).toBe("Select a wall cabinet first");
    fireEvent.click(countertop);
    fireEvent.click(floor);
    expect(onDropToCountertop).not.toHaveBeenCalled();
    expect(onDropToFloor).not.toHaveBeenCalled();

    rerender(
      <CanvasStackExtras
        dropDisabled={false}
        countertopLabel="Drop to countertop"
        floorLabel="Drop to floor"
        onDropToCountertop={onDropToCountertop}
        onDropToFloor={onDropToFloor}
        stackersOpen
        onToggleStackers={onToggleStackers}
      />,
    );
    fireEvent.click(screen.getByTestId("designer-drop-to-countertop"));
    expect(onDropToCountertop).toHaveBeenCalledTimes(1);
    expect(onDropToFloor).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("designer-drop-to-floor"));
    expect(onDropToFloor).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId("designer-glass-stackers"));
    expect(onToggleStackers).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("designer-glass-stackers").getAttribute("aria-expanded")).toBe("true");
  });
});

describe("GlassStackerPanel", () => {
  it("shows the height buttons and names a line with nothing to add", () => {
    const onAddHeight = vi.fn();
    const { rerender } = render(
      <GlassStackerPanel
        options={[{ height: 12, candidates: [{ parentUid: "w1", parentCode: "W3030", stacker: { uid: "s" } as never }] }]}
        ceilingBlocks={[]}
        removableCount={0}
        notice={null}
        onAddHeight={onAddHeight}
        onRemove={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText("Add glass stackers")).toBeTruthy();
    fireEvent.click(screen.getByTestId("add-vendor-glass-stacker-12"));
    expect(onAddHeight).toHaveBeenCalledWith(12);

    rerender(
      <GlassStackerPanel
        options={[]}
        ceilingBlocks={[]}
        removableCount={0}
        notice="Place a wall cabinet first"
        onAddHeight={onAddHeight}
        onRemove={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByTestId("glass-stacker-panel-notice").textContent).toBe("Place a wall cabinet first");
    expect(screen.queryByTestId("vendor-glass-stacker-controls")).toBeNull();
  });
});
