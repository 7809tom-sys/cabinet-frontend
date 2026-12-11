// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { RoomSizeControl } from "./RoomSizeControl";
import { DEFAULT_ROOM } from "@/lib/design";

afterEach(cleanup);

function renderControl(disabled: boolean) {
  const onChange = vi.fn();
  render(
    <LanguageProvider>
      <RoomSizeControl
        room={DEFAULT_ROOM}
        onChange={onChange}
        drawMode={false}
        onToggleDraw={() => {}}
        disabled={disabled}
      />
    </LanguageProvider>,
  );
  return { onChange };
}

describe("RoomSizeControl while a design is in progress", () => {
  it("stays closed and not clickable when disabled", () => {
    renderControl(true);
    const button = screen.getByRole("button", { name: "Open room size" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    button.click();
    expect(screen.queryByText(/Apply/i)).toBeNull();
  });

  it("opens the size editor when the plan is empty", () => {
    renderControl(false);
    const button = screen.getByRole("button", { name: "Open room size" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(screen.getByText(/Apply/i)).toBeTruthy();
  });
});
