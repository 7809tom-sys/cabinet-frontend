// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BacksplashAttributesDialog } from "./BacksplashAttributesDialog";
import type { ThreeDBacksplashHit } from "./InteractiveRoom3D";

const generated: ThreeDBacksplashHit = {
  id: "backsplash:generated:left:0:96:36:54",
  side: "left",
  start: 0,
  end: 96,
  bottom: 36,
  top: 54,
  source: "generated",
};

const manual: ThreeDBacksplashHit = { ...generated, id: "backsplash:manual:left:0:48:36:54", end: 48, source: "manual" };

afterEach(cleanup);

describe("BacksplashAttributesDialog", () => {
  it("shows the generated run and applies a height change", () => {
    const onHeightModeChange = vi.fn();
    render(
      <BacksplashAttributesDialog
        hit={generated}
        open
        onOpenChange={vi.fn()}
        materialName="White subway"
        tileSize='3" x 6"'
        heightMode="standard"
        onHeightModeChange={onHeightModeChange}
        onChangeTile={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByTestId("backsplash-attributes-dialog")).toBeTruthy();
    expect(screen.getByTestId("backsplash-attributes-source").textContent).toBe("Generated from the cabinet run on this wall.");
    expect(screen.getByText("White subway")).toBeTruthy();
    expect(screen.getByTestId("backsplash-attributes-size").textContent).toContain("96");
    fireEvent.click(screen.getByTestId("backsplash-attributes-height-full"));
    expect(onHeightModeChange).toHaveBeenCalledWith("full-height");
  });

  it("recognizes a manually added backsplash and deletes it", () => {
    const onDelete = vi.fn();
    const onChangeTile = vi.fn();
    render(
      <BacksplashAttributesDialog
        hit={manual}
        open
        onOpenChange={vi.fn()}
        materialName={null}
        tileSize={null}
        heightMode="full-height"
        onHeightModeChange={vi.fn()}
        onChangeTile={onChangeTile}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByTestId("backsplash-attributes-source").textContent).toBe("Added to this plan by hand.");
    expect(screen.getByText("No tile chosen yet")).toBeTruthy();
    fireEvent.click(screen.getByTestId("backsplash-attributes-change-tile"));
    fireEvent.click(screen.getByTestId("backsplash-attributes-delete"));
    expect(onChangeTile).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
  });
});
