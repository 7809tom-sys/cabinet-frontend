import { describe, expect, it } from "vitest";
import {
  MULTI_UNIT_PROJECT_TYPES,
  bathroomFixtureKindLabel,
  defaultMultiUnitRoomsFor,
  mergeMultiUnitBathroomFixtures,
} from "@shared/multiUnitBuilder";
import {
  PROJECT_TYPE_OPTIONS,
  isBathroomDesignerRoomType,
  multiUnitRoomDesignerLabel,
  multiUnitRoomParam,
  projectTypeLabel,
} from "./multiUnitUi";

describe("Multi-Unit bathroom builder UI", () => {
  it("labels the Bathroom builder project type", () => {
    expect(projectTypeLabel("bathroom_builder")).toBe("Bathroom builder");
  });

  it("offers every shared Multi-Unit project type", () => {
    expect(PROJECT_TYPE_OPTIONS.map((option) => option.value).sort()).toEqual([...MULTI_UNIT_PROJECT_TYPES].sort());
  });

  it("uses the shared bathroom builder room template for the UI hint", () => {
    expect(defaultMultiUnitRoomsFor("bathroom_builder").map((room) => room.name)).toEqual(["Bathroom", "Vanity"]);
  });

  it("opens Bathroom and Vanity rooms in the existing Bathroom Designer", () => {
    expect(multiUnitRoomParam("Bathroom")).toBe("bathroom");
    expect(multiUnitRoomParam("Vanity")).toBe("bathroom");
    expect(multiUnitRoomParam("Kitchen")).toBe("kitchen");
    expect(isBathroomDesignerRoomType("Bathroom")).toBe(true);
    expect(isBathroomDesignerRoomType("Vanity")).toBe(true);
    expect(isBathroomDesignerRoomType("Closets")).toBe(false);
  });

  it("names the Bathroom Designer on bathroom room actions", () => {
    expect(multiUnitRoomDesignerLabel("Bathroom", false)).toBe("Design in Bathroom Designer");
    expect(multiUnitRoomDesignerLabel("Bathroom", true)).toBe("Open in Bathroom Designer");
    expect(multiUnitRoomDesignerLabel("Kitchen", false)).toBe("Design room");
    expect(multiUnitRoomDesignerLabel("Kitchen", true)).toBe("Open in Designer");
  });

  it("groups bathroom fixtures and labels their types for the roll-up", () => {
    const grouped = mergeMultiUnitBathroomFixtures([
      { product: { id: "1", name: "Vortex Toilet", code: "PL-12005" }, kind: "toilet", quantity: 1 },
      { product: { id: "1", name: "Vortex Toilet", code: "PL-12005" }, kind: "toilet", quantity: 2 },
    ]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].quantity).toBe(3);
    expect(bathroomFixtureKindLabel("shower-door")).toBe("Shower door");
  });
});
