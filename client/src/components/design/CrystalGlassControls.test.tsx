// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CrystalGlassControls } from "./CrystalGlassControls";

afterEach(cleanup);

describe("Crystal Glass controls", () => {
  it("hides both controls when the plan is not Crystal Glass", () => {
    const { container } = render(
      <CrystalGlassControls
        showGlassType={false}
        showLighting={false}
        glassType="ribbed"
        interiorLight={false}
        onGlassTypeChange={() => {}}
        onInteriorLightChange={() => {}}
      />,
    );
    expect(container.innerHTML).toBe("");
  });

  it("changes the style glass type and the plan lighting switch", () => {
    const onGlassTypeChange = vi.fn();
    const onInteriorLightChange = vi.fn();
    render(
      <CrystalGlassControls
        showGlassType
        showLighting
        glassType="ribbed"
        interiorLight={false}
        onGlassTypeChange={onGlassTypeChange}
        onInteriorLightChange={onInteriorLightChange}
      />,
    );
    expect(screen.getByRole("radio", { name: "Ribbed" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "Clear" }));
    expect(onGlassTypeChange).toHaveBeenCalledWith("clear");
    fireEvent.click(screen.getByRole("switch", { name: "Crystal Glass interior lighting" }));
    expect(onInteriorLightChange).toHaveBeenCalledWith(true);
    expect(screen.getByText(/not priced/i)).toBeTruthy();
  });

  it("can show the glass type without the plan lighting switch", () => {
    render(
      <CrystalGlassControls
        showGlassType
        showLighting={false}
        glassType="frosted"
        interiorLight={false}
        onGlassTypeChange={() => {}}
        onInteriorLightChange={() => {}}
        note="Interior lighting is set on the plan."
      />,
    );
    expect(screen.getByRole("radio", { name: "Frosted" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.queryByRole("switch")).toBeNull();
  });
});
