import { describe, expect, it } from "vitest";
import {
  extraFlooringSqFt,
  flooringAreaWithExtraRooms,
  flooringRoomBreakdownNote,
  normalizeAdditionalFlooringRooms,
} from "./additionalFlooringRooms";

describe("normalizeAdditionalFlooringRooms", () => {
  it("keeps positive room areas and canonicalizes preset labels", () => {
    expect(normalizeAdditionalFlooringRooms([
      { roomLabel: " great room ", areaSqft: 200.24 },
      { roomLabel: "Bathroom", areaSqft: "40.2" },
      { roomLabel: "Sunroom", areaSqft: 55 },
    ])).toEqual([
      { roomLabel: "Great room", areaSqft: 200.2 },
      { roomLabel: "Bathroom", areaSqft: 40.2 },
      { roomLabel: "Sunroom", areaSqft: 55 },
    ]);
  });

  it("drops the kitchen, blanks, and non-positive areas so nothing is auto-added", () => {
    expect(normalizeAdditionalFlooringRooms([
      { roomLabel: "Kitchen", areaSqft: 180 },
      { roomLabel: "   ", areaSqft: 20 },
      { roomLabel: "Hallway", areaSqft: 0 },
      { roomLabel: "Laundry", areaSqft: -5 },
      null,
      "closet",
    ])).toEqual([]);
  });

  it("keeps the first of a repeated room", () => {
    expect(normalizeAdditionalFlooringRooms([
      { roomLabel: "Closet", areaSqft: 12 },
      { roomLabel: "closet", areaSqft: 30 },
    ])).toEqual([{ roomLabel: "Closet", areaSqft: 12 }]);
  });
});

describe("flooring area with extra rooms", () => {
  it("adds extra rooms on top of the kitchen footprint", () => {
    const rooms = normalizeAdditionalFlooringRooms([
      { roomLabel: "Great room", areaSqft: 220 },
      { roomLabel: "Hallway", areaSqft: 35 },
    ]);
    expect(extraFlooringSqFt(rooms)).toBe(255);
    expect(flooringAreaWithExtraRooms(144, rooms)).toBe(399);
    expect(flooringAreaWithExtraRooms(0, rooms)).toBe(255);
    expect(flooringRoomBreakdownNote(144, rooms)).toBe(
      "Kitchen 144.0 sq ft · Great room 220.0 sq ft · Hallway 35.0 sq ft",
    );
  });
});
