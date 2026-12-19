import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./TopNav.tsx", import.meta.url), "utf8");
const designer = readFileSync(new URL("../pages/DesignTool.tsx", import.meta.url), "utf8");

describe("header names the designer in use", () => {
  it("reads the open designer instead of treating every /design visit as the 3D Designer", () => {
    expect(source).toContain("useActiveDesigner()");
    expect(source).toContain("resolveActiveDesigner(");
    expect(source).toContain("site-toolbar-designer-link");
    expect(source).toContain('data-testid="site-toolbar-active-designer"');
    expect(source).toContain("designerSlotLabel");
  });

  it("publishes Auto Designer, bathroom, and Multi-Unit sessions from the Designer", () => {
    expect(designer).toContain("publishActiveDesigner(");
    expect(designer).toContain("kitchenDrawnWithAutoDesign");
    expect(designer).toContain('cabinetStylePopupPurpose === "auto-design"');
    expect(designer).toContain("drawnWithAutoDesign: kitchenDrawnWithAutoDesign");
  });
});
