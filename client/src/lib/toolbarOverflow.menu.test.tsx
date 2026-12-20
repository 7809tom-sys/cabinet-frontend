// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import {
  ToolbarOverflowMenu,
  placeToolbarOverflowMenu,
} from "./toolbarOverflow";

afterEach(cleanup);

function Harness() {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  return (
    <div>
      <button
        ref={triggerRef}
        type="button"
        data-testid="desktop-toolbar-more"
        onClick={() => setOpen((value) => !value)}
      >
        More tools
      </button>
      <ToolbarOverflowMenu
        open={open}
        onOpenChange={setOpen}
        triggerRef={triggerRef}
        menuRef={setMenu}
        hidden={false}
      />
      {menu && open ? (
        <button type="button" onClick={() => undefined}>
          Delivery
        </button>
      ) : null}
      <canvas data-testid="designer-canvas" width={40} height={40} />
    </div>
  );
}

describe("More tools overflow placement", () => {
  it("opens below the trigger and stays inside the viewport", () => {
    const box = placeToolbarOverflowMenu(
      { top: 64, bottom: 112, left: 1300, right: 1382 },
      { width: 288, height: 400 },
      { width: 1440, height: 900 },
    );
    expect(box.top).toBeGreaterThanOrEqual(112);
    expect(box.left).toBeGreaterThanOrEqual(8);
    expect(box.left + box.width).toBeLessThanOrEqual(1440 - 8);
    expect(box.top).toBeGreaterThan(112 - 1);
  });
});

describe("More tools overflow dismissal", () => {
  it("opens from the trigger and closes from outside click, Escape, the close button, and a second trigger click", () => {
    render(<Harness />);
    const trigger = screen.getByTestId("desktop-toolbar-more");
    const menu = () => screen.getByTestId("desktop-toolbar-overflow-menu");

    fireEvent.click(trigger);
    expect(menu().hidden).toBe(false);

    fireEvent.pointerDown(screen.getByTestId("designer-canvas"));
    expect(menu().hidden).toBe(true);

    fireEvent.click(trigger);
    expect(menu().hidden).toBe(false);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu().hidden).toBe(true);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId("desktop-toolbar-overflow-close"));
    expect(menu().hidden).toBe(true);

    fireEvent.click(trigger);
    expect(menu().hidden).toBe(false);
    fireEvent.click(trigger);
    expect(menu().hidden).toBe(true);
  });

  it("closes after an action inside the panel", () => {
    const onOpenChange = vi.fn();
    const triggerRef = { current: document.createElement("button") };
    render(
      <ToolbarOverflowMenu
        open
        onOpenChange={onOpenChange}
        triggerRef={triggerRef}
        menuRef={() => undefined}
        hidden={false}
      />,
    );
    const menu = screen.getByTestId("desktop-toolbar-overflow-menu");
    const action = document.createElement("button");
    action.textContent = "Delivery";
    menu.appendChild(action);
    fireEvent.click(action);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
