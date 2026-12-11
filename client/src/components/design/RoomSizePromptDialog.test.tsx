// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RoomData } from "@/lib/design";
import { RoomSizePromptDialog } from "./RoomSizePromptDialog";

afterEach(cleanup);

const rectangle: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };

const lShape: RoomData = {
  width: 156,
  depth: 144,
  ceilingHeight: 96,
  vertices: [
    { id: "a", x: 0, y: 0 },
    { id: "b", x: 156, y: 0 },
    { id: "c", x: 156, y: 72 },
    { id: "d", x: 78, y: 72 },
    { id: "e", x: 78, y: 144 },
    { id: "f", x: 0, y: 144 },
  ],
  customWalls: [
    { id: "w0", startVertexId: "a", endVertexId: "b", label: "Back" },
    { id: "w1", startVertexId: "b", endVertexId: "c", label: "Right" },
    { id: "w2", startVertexId: "c", endVertexId: "d", label: "Notch" },
    { id: "w3", startVertexId: "d", endVertexId: "e", label: "Return" },
    { id: "w4", startVertexId: "e", endVertexId: "f", label: "Front" },
    { id: "w5", startVertexId: "f", endVertexId: "a", label: "Left" },
  ],
};

describe("RoomSizePromptDialog", () => {
  it("updates a rectangle from width and depth and does not reopen itself", () => {
    const onApply = vi.fn();
    const onOpenChange = vi.fn();
    render(<RoomSizePromptDialog open room={rectangle} onOpenChange={onOpenChange} onApply={onApply} />);
    expect(screen.queryByText("Wall lengths")).toBeNull();
    fireEvent.change(screen.getByTestId("room-size-width"), { target: { value: "168" } });
    fireEvent.change(screen.getByTestId("room-size-depth"), { target: { value: "132" } });
    fireEvent.click(screen.getByTestId("room-size-apply"));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onApply.mock.calls[0][0]).toMatchObject({ width: 168, depth: 132, ceilingHeight: 96 });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows an L-shape's wall lengths and applies one edited wall", () => {
    const onApply = vi.fn();
    render(<RoomSizePromptDialog open room={lShape} onOpenChange={() => undefined} onApply={onApply} />);
    expect(screen.getByText("Wall lengths")).toBeTruthy();
    fireEvent.change(screen.getByTestId("room-size-wall-w2"), { target: { value: "60" } });
    fireEvent.click(screen.getByTestId("room-size-apply"));
    const next = onApply.mock.calls[0][0] as RoomData;
    const notch = next.customWalls!.find((wall) => wall.id === "w2")!;
    const start = next.vertices!.find((vertex) => vertex.id === notch.startVertexId)!;
    const end = next.vertices!.find((vertex) => vertex.id === notch.endVertexId)!;
    expect(Math.round(Math.hypot(end.x - start.x, end.y - start.y))).toBe(60);
    expect(next.customWalls).toHaveLength(6);
  });

  it("offers Auto-Design after the size is confirmed, and keeps a single Apply for other rooms", () => {
    const onApply = vi.fn();
    const onAutoDesign = vi.fn();
    const onLayoutChange = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <RoomSizePromptDialog
        open
        room={rectangle}
        starterLayouts={[{ id: "one-wall", name: "One-Wall Kitchen" }, { id: "galley", name: "Galley" }]}
        selectedLayoutId="one-wall"
        onLayoutChange={onLayoutChange}
        autoDesign={{ enabled: true, title: "Auto-Design a kitchen", onClick: onAutoDesign }}
        onOpenChange={onOpenChange}
        onApply={onApply}
      />,
    );
    expect(screen.queryByTestId("room-size-apply")).toBeNull();
    fireEvent.click(screen.getByTestId("room-size-layout-galley"));
    expect(onLayoutChange).toHaveBeenCalledWith("galley");
    fireEvent.click(screen.getByTestId("room-size-auto-design"));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onAutoDesign).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);

    cleanup();
    onApply.mockClear();
    render(
      <RoomSizePromptDialog
        open
        room={rectangle}
        autoDesign={{ enabled: false, title: "Needs an empty plan", note: "Needs an empty plan", onClick: onAutoDesign }}
        onOpenChange={() => undefined}
        onApply={onApply}
      />,
    );
    expect((screen.getByTestId("room-size-auto-design") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId("room-size-done"));
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(onAutoDesign).toHaveBeenCalledTimes(1);
  });
});

describe("room size follows a chosen layout and not Auto-Design", () => {
  it("opens after a layout is applied and leaves the Auto-Design opener alone", () => {
    const src = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");
    expect(src).toContain("<RoomSizePromptDialog");
    expect(src).toContain("roomSizeAfterLayoutRef.current = true");
    expect(src).toContain("setRoomSizePromptOpen(true)");
    const autoDesign = src.slice(src.indexOf("setTimeout(openAutoDesign, 120)"), src.indexOf("setTimeout(openAutoDesign, 120)") + 80);
    expect(autoDesign).not.toContain("setRoomSizePromptOpen");
    expect(src).toContain("chainRoomLayoutAfterStyleRef.current = true");
    expect(src).toContain("onClick: openAutoDesign");
    expect(src).toContain('data-testid="toolbar-auto-design-auto-build"');
    expect(src).toContain("setRoomSizeOffersAutoDesign(false)");
  });
});
