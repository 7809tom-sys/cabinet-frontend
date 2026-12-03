import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const app = readFileSync(resolve(process.cwd(), "client/src/App.tsx"), "utf8");
const designTool = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");

describe("Designer Back / Forward placement", () => {
  it("removes the separate row above the designer", () => {
    expect(app).not.toContain("DesignerHistoryNav");
    expect(app).not.toContain("withHistoryNav");
  });

  it("renders Back and Forward beside Undo and Redo on each layout", () => {
    const desktop = designTool.indexOf('data-testid="designer-undo"');
    const desktopHistory = designTool.lastIndexOf('size="toolbar"', desktop);
    expect(desktopHistory).toBeGreaterThan(-1);
    expect(desktop - desktopHistory).toBeLessThan(400);

    const tablet = designTool.indexOf('data-testid="tablet-undo-redo"');
    const tabletBlock = designTool.slice(tablet, tablet + 700);
    expect(tabletBlock).toContain('size="tablet"');
    expect(tabletBlock.indexOf('size="tablet"')).toBeLessThan(tabletBlock.indexOf("Undo cabinet or wall change"));

    const phoneUndo = designTool.indexOf('label="Undo"');
    const phoneHistory = designTool.lastIndexOf('size="phone"', phoneUndo);
    expect(phoneHistory).toBeGreaterThan(-1);
    expect(phoneUndo - phoneHistory).toBeLessThan(250);
  });
});
