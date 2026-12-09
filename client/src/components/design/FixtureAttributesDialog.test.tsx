// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FaucetAttributesDialog } from "./FaucetAttributesDialog";
import { FlooringAttributesDialog } from "./FlooringAttributesDialog";
import { SinkAttributesDialog } from "./SinkAttributesDialog";

afterEach(cleanup);

describe("flooring, sink, and faucet attribute dialogs", () => {
  it("applies a flooring catalog material and can remove it", () => {
    const onSelectCatalog = vi.fn();
    const onRemove = vi.fn();
    const onSelectFinish = vi.fn();
    render(
      <FlooringAttributesDialog
        open
        onOpenChange={vi.fn()}
        materialName="Oak plank"
        finishId="oak-hardwood"
        catalog={[{ id: 44, name: "StoneCreek Oak", pelicanCode: "FL-100", imageUrl: null, sellPrice: 3.5, size: '7" x 48"' }]}
        catalogLoading={false}
        selectedCatalogId={44}
        onSelectFinish={onSelectFinish}
        onSelectCatalog={onSelectCatalog}
        onBrowseCatalog={vi.fn()}
        onRemove={onRemove}
        canRemove
      />,
    );
    expect(screen.getByTestId("flooring-attributes-dialog")).toBeTruthy();
    expect(screen.getByText("Flooring attributes")).toBeTruthy();
    expect(screen.getByText("Oak plank")).toBeTruthy();
    fireEvent.click(screen.getByTestId("flooring-attributes-finish-walnut-hardwood"));
    expect(onSelectFinish).toHaveBeenCalledWith("walnut-hardwood");
    fireEvent.click(screen.getByTestId("flooring-attributes-option-44"));
    expect(onSelectCatalog).toHaveBeenCalledWith(expect.objectContaining({ id: 44, name: "StoneCreek Oak" }));
    fireEvent.click(screen.getByTestId("flooring-attributes-remove"));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("swaps a sink from the same catalog and removes it", () => {
    const onSelect = vi.fn();
    const onRemove = vi.fn();
    render(
      <SinkAttributesDialog
        open
        onOpenChange={vi.fn()}
        currentName="Single bowl"
        sinks={[
          { id: 7, name: "Single bowl", pelicanCode: "PL-3200", imageUrl: null, sellPrice: 220 },
          { id: 8, name: "Double bowl", pelicanCode: "PL-3300", imageUrl: null, sellPrice: 310 },
        ]}
        loading={false}
        selectedId={7}
        onSelect={onSelect}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText("Sink attributes")).toBeTruthy();
    fireEvent.click(screen.getByTestId("sink-attributes-option-8"));
    expect(onSelect).toHaveBeenCalledWith(8);
    fireEvent.click(screen.getByTestId("sink-attributes-remove"));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("shows StoneCreek faucet variants and removes the chosen faucet", () => {
    const onSelect = vi.fn();
    const onRemove = vi.fn();
    render(
      <FaucetAttributesDialog
        open
        onOpenChange={vi.fn()}
        currentName="StoneCreek PL-8231 Chrome"
        faucets={[
          { id: 1, name: "StoneCreek PL-8231 Chrome", pelicanCode: "PL-8231", sellPrice: 189, category: "Sinks & Faucets", subCategory: "Faucets" },
          { id: 2, name: "StoneCreek PL-8231 Matte Black", pelicanCode: "PL-8231-MB", sellPrice: 199, category: "Sinks & Faucets", subCategory: "Faucets" },
        ]}
        loading={false}
        selectedId={1}
        onSelect={onSelect}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText("Faucet attributes")).toBeTruthy();
    expect(screen.getByTestId("faucet-attributes-option-2").textContent).toContain("PL-8231");
    fireEvent.click(screen.getByTestId("faucet-attributes-option-2"));
    expect(onSelect).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByTestId("faucet-attributes-remove"));
    expect(onRemove).toHaveBeenCalledOnce();
  });
});
