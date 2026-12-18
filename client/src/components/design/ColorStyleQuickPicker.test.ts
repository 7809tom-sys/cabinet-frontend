import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ColorStyleQuickPicker } from "./ColorStyleQuickPicker";

const designer = readFileSync(new URL("../../pages/DesignTool.tsx", import.meta.url), "utf8");
const room = readFileSync(new URL("./InteractiveRoom3D.tsx", import.meta.url), "utf8");
const picker = readFileSync(new URL("./ColorStyleQuickPicker.tsx", import.meta.url), "utf8");

describe("color style quick picker", () => {
  it("offers Select a color style on the Designer toolbar and the 3D front view", () => {
    expect(picker).toContain('aria-label="Select a color style"');
    expect(picker).toContain("Select a color style");
    expect(picker).toContain("inline-flex");
    expect(picker).not.toContain("hidden lg:");
    expect(designer).toContain("<ColorStyleQuickPicker");
    expect(designer).toContain('onChange={(id) => setSlotStyle(activeSlot, id)}');
    expect(room).toContain('testId="three-d-color-style-picker"');
    expect(room).toContain("bottom-3 left-3 z-30 flex");
    expect(room).not.toContain("three-d-color-style-picker\" className={`hidden");
  });

  it("drops the wide Color style label and wraps the closed toolbar name onto two lines", () => {
    expect(picker).not.toContain(">Color style<");
    expect(picker).toContain('aria-label="Color style"');
    expect(picker).toContain("designer-toolbar-wrap-label");
    expect(picker).toContain("ToolbarStackedLabel");
    expect(picker).toContain("max-w-[6.75rem]");
    expect(picker).toContain("truncate");
    expect(picker).toContain("max-[720px]:max-w-[5.25rem]");
    const html = renderToStaticMarkup(createElement(ColorStyleQuickPicker, {
      styles: [
        { id: 1, name: "Air Dawn", swatch: "#d8c7a1" },
        { id: 2, name: "Very Long Espresso Shaker White Oak", swatch: "#4a3428" },
      ],
      value: 2,
      onChange: () => {},
      editHref: "/admin?editStyle=2",
    }));
    expect(html).not.toContain(">Color style<");
    expect(html).toContain('aria-label="Color style"');
    expect(html).toContain('title="Color style: Very Long Espresso Shaker White Oak"');
    expect(html).toContain("Very Long Espresso Shaker White Oak");
    expect(html).toContain('data-testid="color-style-quick-picker-select"');
    expect(html).toContain('data-testid="color-style-quick-picker-edit"');
    expect(html).toContain('data-testid="color-style-quick-picker-swatch"');
    expect(html).toContain("#4a3428");
  });
});
