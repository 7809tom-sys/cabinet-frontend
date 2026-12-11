// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GUIDED_ROOM_WORKFLOW_STEPS, defaultLayoutForShape, guidedRoomWorkflowStepState, missingLayoutZoneNote, numberedLayoutTile, RoomLayoutStarter, roomFromSeededShape, type SeededLayout } from "./RoomLayoutStarter";

const usePresetsQuery = vi.fn();
const useEligibleCatalogQuery = vi.fn();

vi.mock("@/lib/trpc", () => ({
  trpc: {
    roomLayouts: {
      presets: { useQuery: (...args: unknown[]) => usePresetsQuery(...args) },
      eligibleCatalog: { useQuery: (...args: unknown[]) => useEligibleCatalogQuery(...args) },
    },
  },
}));

afterEach(() => {
  cleanup();
  usePresetsQuery.mockReset();
  useEligibleCatalogQuery.mockReset();
});

describe("roomFromSeededShape", () => {
  it("keeps the seeded rectangle in the standard RoomData format", () => {
    const room = roomFromSeededShape({
      id: "rectangle",
      roomType: "kitchen",
      name: "Rectangle",
      description: null,
      geometryTemplate: { vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }] },
      defaultDimensions: { width: 144, depth: 120, ceilingHeight: 96 },
    });
    expect(room).toMatchObject({ width: 144, depth: 120, ceilingHeight: 96 });
    expect(room.vertices).toBeUndefined();
  });

  it("turns a seeded L-shape template into a scaled editable polygon", () => {
    const room = roomFromSeededShape({
      id: "l_shape",
      roomType: "kitchen",
      name: "L-Shape",
      description: null,
      geometryTemplate: {
        vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 1 }],
        walls: ["back", "right", "inside-a", "inside-b", "left", "front"],
      },
      defaultDimensions: { width: 156, depth: 144, ceilingHeight: 96 },
    });
    expect(room.vertices).toHaveLength(6);
    expect(room.customWalls).toHaveLength(6);
    expect(room.vertices?.[2]).toMatchObject({ x: 156, y: 72 });
    expect(room.openWallPath).toBeUndefined();
  });

  it("keeps the public room-planner step labels, and does not render that bar in the designer starter", () => {
    // The public /room-layouts page still uses these labels. The designer popup does not.
    expect(GUIDED_ROOM_WORKFLOW_STEPS.map(({ label }) => label)).toEqual(["Floorplan", "Pick a layout", "Design your kitchen", "Summary"]);
    expect(guidedRoomWorkflowStepState(3, 2)).toEqual({ active: false, complete: true });
    expect(guidedRoomWorkflowStepState(3, 3)).toEqual({ active: true, complete: false });
    expect(guidedRoomWorkflowStepState(3, 4)).toEqual({ active: false, complete: false });

    usePresetsQuery.mockReturnValue({
      data: {
        roomShapes: [{
          id: "rectangle",
          name: "Rectangle",
          description: "A simple four-wall room.",
          roomType: "kitchen",
          geometryTemplate: {},
          defaultDimensions: { width: 144, depth: 120, ceilingHeight: 96 },
        }],
        layouts: [{
          id: "one-wall",
          roomShapePresetId: "rectangle",
          name: "One wall",
          description: "A beginner layout.",
          minimumWidth: 96,
          minimumDepth: 96,
        }],
      },
      isLoading: false,
      error: null,
    });
    useEligibleCatalogQuery.mockReturnValue({ data: undefined, isFetching: false });
    render(createElement(RoomLayoutStarter, {
      selectedStyleId: null,
      selectedDistributorId: null,
      onApplyRoom: vi.fn(),
    }));
    expect(screen.queryByLabelText("Guided kitchen design progress")).toBeNull();
    expect(screen.queryByRole("button", { name: /floorplan/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /design your kitchen/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /apply room shape and continue/i })).toBeNull();
    expect(screen.getByRole("button", { name: /rectangle/i })).toBeTruthy();
  });

  it("gives real layouts stable one-based tile numbers", () => {
    const layouts: SeededLayout[] = [
      { id: "one-wall", roomShapePresetId: "rectangle", name: "One-Wall", description: null, minimumWidth: 96, minimumDepth: 96 },
      { id: "l-kitchen", roomShapePresetId: "rectangle", name: "L Kitchen", description: null, minimumWidth: 120, minimumDepth: 120 },
    ];
    expect(numberedLayoutTile(layouts, "one-wall")).toBe(1);
    expect(numberedLayoutTile(layouts, "l-kitchen")).toBe(2);
    expect(numberedLayoutTile(layouts, "missing")).toBeNull();
  });

  it("keeps beginner room shapes visible by default and reveals the Wall Builder only after choosing advanced mode", () => {
    usePresetsQuery.mockReturnValue({
      data: {
        roomShapes: [{
          id: "rectangle",
          name: "Rectangle",
          description: "A simple four-wall room.",
          roomType: "kitchen",
          geometryTemplate: {},
          defaultDimensions: { width: 144, depth: 120, ceilingHeight: 96 },
        }],
        layouts: [{
          id: "one-wall",
          roomShapePresetId: "rectangle",
          name: "One wall",
          description: "A beginner layout.",
          minimumWidth: 96,
          minimumDepth: 96,
        }],
      },
      isLoading: false,
      error: null,
    });
    useEligibleCatalogQuery.mockReturnValue({ data: undefined, isFetching: false });

    render(createElement(RoomLayoutStarter, {
      selectedStyleId: null,
      selectedDistributorId: null,
      onApplyRoom: vi.fn(),
      onApplyContinuousRoom: vi.fn(),
    }));

    expect(screen.getByText(/easy room shapes/i)).toBeTruthy();
    expect(screen.getByRole("switch", { name: /use advanced continuous walls/i }).getAttribute("data-state")).toBe("unchecked");
    expect(screen.getByText(/pick a room shape/i)).toBeTruthy();
    expect(screen.queryByText(/pick a starter layout/i)).toBeNull();
    expect(screen.queryByText(/build walls continuously/i)).toBeNull();

    fireEvent.click(screen.getByRole("switch", { name: /use advanced continuous walls/i }));

    expect(screen.getByRole("switch", { name: /use advanced continuous walls/i }).getAttribute("data-state")).toBe("checked");
    expect(screen.getByRole("button", { name: /open builder/i })).toBeTruthy();
    expect(screen.queryByText(/pick a room shape/i)).toBeNull();
    expect(screen.queryByText(/apply room shape and continue/i)).toBeNull();
  });

  it("keeps the starter layouts available and shows a cheerful coming-soon notice when continuous walls are unavailable", () => {
    usePresetsQuery.mockReturnValue({
      data: {
        roomShapes: [{
          id: "rectangle",
          name: "Rectangle",
          description: "A simple four-wall room.",
          roomType: "kitchen",
          geometryTemplate: {},
          defaultDimensions: { width: 144, depth: 120, ceilingHeight: 96 },
        }],
        layouts: [{
          id: "one-wall",
          roomShapePresetId: "rectangle",
          name: "One wall",
          description: "A beginner layout.",
          minimumWidth: 96,
          minimumDepth: 96,
        }],
      },
      isLoading: false,
      error: null,
    });
    useEligibleCatalogQuery.mockReturnValue({ data: undefined, isFetching: false });

    render(createElement(RoomLayoutStarter, {
      selectedStyleId: null,
      selectedDistributorId: null,
      onApplyRoom: vi.fn(),
      continuousWallComingSoonMessage: "Continuous walls will be ready for this storefront soon.",
    }));

    expect(screen.getByText(/continuous walls are coming soon/i)).toBeTruthy();
    expect(screen.getByText(/will be ready for this storefront soon/i)).toBeTruthy();
    expect(screen.queryByRole("switch", { name: /use advanced continuous walls/i })).toBeNull();
    expect(screen.getByText(/pick a room shape/i)).toBeTruthy();
    expect(screen.queryByText(/build walls continuously/i)).toBeNull();
  });

  it("signals that the first-cabinet guide should open after applying a beginner room", () => {
    usePresetsQuery.mockReturnValue({
      data: {
        roomShapes: [{
          id: "rectangle",
          name: "Rectangle",
          description: "A simple four-wall room.",
          roomType: "kitchen",
          geometryTemplate: {},
          defaultDimensions: { width: 144, depth: 120, ceilingHeight: 96 },
        }],
        layouts: [{
          id: "one-wall",
          roomShapePresetId: "rectangle",
          name: "One wall",
          description: "A beginner layout.",
          minimumWidth: 96,
          minimumDepth: 96,
        }],
      },
      isLoading: false,
      error: null,
    });
    useEligibleCatalogQuery.mockReturnValue({ data: undefined, isFetching: false });
    const onBeginnerRoomApplied = vi.fn();

    render(createElement(RoomLayoutStarter, {
      selectedStyleId: null,
      selectedDistributorId: null,
      onApplyRoom: vi.fn(),
      onBeginnerRoomApplied,
    }));

    fireEvent.click(screen.getByRole("button", { name: /rectangle/i }));
    expect(onBeginnerRoomApplied).toHaveBeenCalledTimes(1);
  });

  it("applies a tapped shape with that shape's default starter layout", () => {
    expect(defaultLayoutForShape([
      { id: "one-wall", roomShapePresetId: "rectangle", name: "One-Wall Kitchen", description: null, minimumWidth: 96, minimumDepth: 96 },
      { id: "galley", roomShapePresetId: "rectangle", name: "Galley", description: null, minimumWidth: 96, minimumDepth: 96 },
      { id: "l-kitchen", roomShapePresetId: "l_shape", name: "L Kitchen", description: null, minimumWidth: 120, minimumDepth: 120 },
    ], "l_shape", "one-wall")?.id).toBe("l-kitchen");
    expect(defaultLayoutForShape([
      { id: "one-wall", roomShapePresetId: "rectangle", name: "One-Wall Kitchen", description: null, minimumWidth: 96, minimumDepth: 96 },
      { id: "galley", roomShapePresetId: "rectangle", name: "Galley", description: null, minimumWidth: 96, minimumDepth: 96 },
    ], "rectangle", "galley")?.id).toBe("galley");

    usePresetsQuery.mockReturnValue({
      data: {
        roomShapes: [
          { id: "rectangle", name: "Rectangle", description: "A simple four-wall room.", roomType: "kitchen", geometryTemplate: {}, defaultDimensions: { width: 144, depth: 120, ceilingHeight: 96 } },
          { id: "l_shape", name: "L-Shape", description: "Two runs.", roomType: "kitchen", geometryTemplate: { vertices: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 1 }, { x: 0, y: 1 }] }, defaultDimensions: { width: 156, depth: 144, ceilingHeight: 96 } },
        ],
        layouts: [
          { id: "one-wall", roomShapePresetId: "rectangle", name: "One-Wall Kitchen", description: null, minimumWidth: 96, minimumDepth: 96 },
          { id: "l-kitchen", roomShapePresetId: "l_shape", name: "L Kitchen", description: null, minimumWidth: 120, minimumDepth: 120 },
        ],
      },
      isLoading: false,
      error: null,
    });
    useEligibleCatalogQuery.mockReturnValue({ data: undefined, isFetching: false });
    const onApplyRoom = vi.fn();
    const onLayoutSelected = vi.fn();
    const onBeginnerRoomApplied = vi.fn();
    const onShapeLayouts = vi.fn();
    render(createElement(RoomLayoutStarter, {
      onApplyRoom,
      onLayoutSelected,
      onBeginnerRoomApplied,
      onShapeLayouts,
    }));
    expect(screen.queryByText(/pick a starter layout/i)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /l-shape/i }));
    expect(onApplyRoom).toHaveBeenCalledTimes(1);
    expect(onApplyRoom.mock.calls[0][0].vertices).toHaveLength(6);
    expect(onLayoutSelected).toHaveBeenCalledWith("l-kitchen");
    expect(onBeginnerRoomApplied).toHaveBeenCalledTimes(1);
    expect(onShapeLayouts).toHaveBeenCalledWith([{ id: "l-kitchen", name: "L Kitchen" }]);
  });

  const kitchenPresets = {
    data: {
      roomShapes: [{
        id: "rectangle",
        name: "Rectangle",
        description: "A simple four-wall room.",
        roomType: "kitchen",
        geometryTemplate: {},
        defaultDimensions: { width: 144, depth: 120, ceilingHeight: 96 },
      }],
      layouts: [{
        id: "one-wall",
        roomShapePresetId: "rectangle",
        name: "One-Wall Kitchen",
        description: "Cabinets on a single wall.",
        minimumWidth: 96,
        minimumDepth: 96,
      }],
    },
    isLoading: false,
    error: null,
  };

  it("names only the zones with no catalog match, and stays quiet otherwise", () => {
    expect(missingLayoutZoneNote([
      { label: "Base cabinet run", candidateCount: 4 },
      { label: "Sink base", candidateCount: 0 },
      { label: "Wall cabinet", candidateCount: 2 },
    ])).toBe("No sink base in this style, you'll pick one manually.");
    expect(missingLayoutZoneNote([
      { label: "Sink base", candidateCount: 0 },
      { label: "Wall cabinet", candidateCount: 0 },
    ])).toBe("No sink base or wall cabinet in this style, you'll pick one manually.");
    expect(missingLayoutZoneNote([
      { label: "Base cabinet run", candidateCount: 0 },
      { label: "Sink base", candidateCount: 0 },
      { label: "Wall cabinet", candidateCount: 0 },
    ])).toBe("No base cabinet run, sink base, or wall cabinet in this style, you'll pick one manually.");
    expect(missingLayoutZoneNote([
      { label: "Sink base", candidateCount: 4 },
      { label: "Wall cabinet", candidateCount: 1 },
    ])).toBeNull();

    usePresetsQuery.mockReturnValue(kitchenPresets);
    useEligibleCatalogQuery.mockReturnValue({
      data: {
        zones: [
          { zoneKey: "base", label: "Base cabinet run" },
          { zoneKey: "sink", label: "Sink base" },
          { zoneKey: "wall", label: "Wall cabinet" },
        ],
        candidatesByZone: { base: [1, 2, 3, 4], sink: [], wall: [1] },
      },
      isFetching: false,
    });
    render(createElement(RoomLayoutStarter, {
      selectedStyleId: 1,
      selectedDistributorId: 1,
      onApplyRoom: vi.fn(),
    }));
    expect(useEligibleCatalogQuery).toHaveBeenCalled();
    expect(useEligibleCatalogQuery.mock.calls.some((call) => (call[1] as { enabled?: boolean } | undefined)?.enabled === true)).toBe(true);
    expect(screen.getByTestId("room-layout-missing-zones").textContent).toBe("No sink base in this style, you'll pick one manually.");
    expect(screen.queryByText("Design summary")).toBeNull();
    expect(screen.queryByText(/real SKU/i)).toBeNull();
    expect(screen.queryByText(/choose a door style/i)).toBeNull();

    cleanup();
    usePresetsQuery.mockReturnValue(kitchenPresets);
    useEligibleCatalogQuery.mockReturnValue({
      data: {
        zones: [
          { zoneKey: "base", label: "Base cabinet run" },
          { zoneKey: "sink", label: "Sink base" },
        ],
        candidatesByZone: { base: [1], sink: [1, 2] },
      },
      isFetching: false,
    });
    render(createElement(RoomLayoutStarter, {
      selectedStyleId: 1,
      selectedDistributorId: 1,
      onApplyRoom: vi.fn(),
    }));
    expect(screen.queryByTestId("room-layout-missing-zones")).toBeNull();

    cleanup();
    usePresetsQuery.mockReturnValue(kitchenPresets);
    useEligibleCatalogQuery.mockReturnValue({ data: undefined, isFetching: true });
    render(createElement(RoomLayoutStarter, {
      selectedStyleId: 1,
      selectedDistributorId: 1,
      onApplyRoom: vi.fn(),
    }));
    expect(screen.queryByTestId("room-layout-missing-zones")).toBeNull();
    expect(screen.queryByText(/choose a door style/i)).toBeNull();
  });
});
