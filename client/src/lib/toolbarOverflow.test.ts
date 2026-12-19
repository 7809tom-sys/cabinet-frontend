import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  collapsedToolbarGroupIds,
  TOOLBAR_OVERFLOW_ORDER,
} from "./toolbarOverflow";

const designTool = readFileSync(
  new URL("../pages/DesignTool.tsx", import.meta.url),
  "utf8",
);
const toolbarCss = readFileSync(
  new URL("../pages/DesignTool.toolbar.css", import.meta.url),
  "utf8",
);

const groups = [
  { id: "help", width: 460 },
  { id: "delivery", width: 120 },
  { id: "files", width: 220 },
  { id: "lock", width: 180 },
  { id: "dimensions", width: 280 },
  { id: "snap", width: 40 },
  { id: "exports", width: 160 },
];

describe("wide desktop toolbar overflow", () => {
  it("hides the lowest-priority groups first, starting with Help and the room-size hint", () => {
    expect(TOOLBAR_OVERFLOW_ORDER[0]).toBe("help");
    expect(TOOLBAR_OVERFLOW_ORDER[1]).toBe("delivery");
    expect(TOOLBAR_OVERFLOW_ORDER).toContain("lock");
    expect(TOOLBAR_OVERFLOW_ORDER.at(-1)).toBe("history");
    expect(designTool).toContain('data-testid="desktop-toolbar-more"');
    expect(designTool).toContain("ToolbarOverflowMenu");
    expect(designTool).toContain("verified && !isMobile && !isTabletWorkspace");
    expect(
      readFileSync(new URL("./toolbarOverflow.tsx", import.meta.url), "utf8"),
    ).toContain("desktop-toolbar-overflow-close");
    expect(
      readFileSync(new URL("./toolbarOverflow.tsx", import.meta.url), "utf8"),
    ).toContain("data-toolbar-group={id}");
    expect(designTool).toContain('id="help"');
    expect(designTool).toContain('id="delivery"');
    expect(designTool).toContain('id="lock"');
    expect(toolbarCss).toContain("overflow-x: hidden");
    expect(toolbarCss).not.toContain("overflow-x: auto");
  });

  it("leaves every group on the bar when the row already fits", () => {
    expect(
      collapsedToolbarGroupIds({
        clientWidth: 4000,
        fixedWidth: 1400,
        groups,
        moreWidth: 112,
      }),
    ).toEqual([]);
  });

  it("parks only the tail at 2560 and keeps the visible row within the window", () => {
    const hidden = collapsedToolbarGroupIds({
      clientWidth: 2560,
      fixedWidth: 2100,
      groups,
      moreWidth: 112,
    });
    expect(hidden[0]).toBe("help");
    const parked = groups
      .filter((group) => hidden.includes(group.id))
      .reduce((sum, group) => sum + group.width, 0);
    const kept = groups.reduce((sum, group) => sum + group.width, 0) - parked;
    expect(2100 + kept + 112).toBeLessThanOrEqual(2560);
  });

  it("parks lock, Delivery, and Help at 1440, 1600, and 1920 when that tail does not fit", () => {
    for (const clientWidth of [1440, 1600, 1920]) {
      const hidden = collapsedToolbarGroupIds({
        clientWidth,
        fixedWidth: 1200,
        groups,
        moreWidth: 112,
      });
      expect(hidden, String(clientWidth)).toEqual(
        expect.arrayContaining(["help", "delivery", "lock"]),
      );
      const parked = groups
        .filter((group) => hidden.includes(group.id))
        .reduce((sum, group) => sum + group.width, 0);
      const kept = groups.reduce((sum, group) => sum + group.width, 0) - parked;
      expect(1200 + kept + 112, String(clientWidth)).toBeLessThanOrEqual(
        clientWidth,
      );
    }
  });
});
