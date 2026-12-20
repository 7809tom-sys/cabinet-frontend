import { describe, expect, it } from "vitest";
import { elevationBox, type PlacedCabinet, type RoomData } from "./design";

const room: RoomData = { width: 144, depth: 144 };

const item = (overrides: Partial<PlacedCabinet>): PlacedCabinet => ({
  uid: "item",
  cabinetId: 1,
  masterCode: "B30",
  description: "30 inch base cabinet",
  placement: "base",
  x: 48,
  y: 48,
  width: 30,
  depth: 24,
  height: 34.5,
  ...overrides,
} as PlacedCabinet);

// Shape written by Auto Design islandCooktopFor and the range-top picker.
const islandCooktop = (overrides: Partial<PlacedCabinet> = {}) => item({
  uid: "island-ctb30:cooktop",
  cabinetId: 0,
  masterCode: "COOKTOP",
  description: "Cooktop (island)",
  category: "Appliance",
  subCategory: "Cooktop",
  placement: "appliance",
  applianceRole: "countertop-opening",
  height: 1.5,
  mountBottom: 34.5,
  islandFace: "front",
  islandOffset: 21,
  ...overrides,
} as Partial<PlacedCabinet>);

describe("island cooktop elevation", () => {
  it("seats an island cooktop in the countertop at 34.5 in, matching a wall cooktop", () => {
    const wallCooktop = islandCooktop({ uid: "wall-cooktop", islandFace: undefined, islandOffset: undefined });
    expect(elevationBox(islandCooktop(), room)).toEqual({ bottom: 34.5, height: 1.5 });
    expect(elevationBox(islandCooktop(), room)).toEqual(elevationBox(wallCooktop, room));
  });

  it("seats an island cooktop whose stored mount was reset to the island floor default (0)", () => {
    expect(elevationBox(islandCooktop({ mountBottom: 0 }), room)).toEqual({ bottom: 34.5, height: 1.5 });
  });

  it("seats a range-top picker cooktop on an island base at 34.5 in", () => {
    const rangeTop = islandCooktop({ masterCode: "CATALOG-APPLIANCE-77", description: "30 in. Gas Cooktop", subCategory: "Range Top" });
    expect(elevationBox(rangeTop, room)).toEqual({ bottom: 34.5, height: 1.5 });
  });

  it("keeps a deliberate elevation edit on an island cooktop", () => {
    expect(elevationBox(islandCooktop({ mountBottom: 30, mountBottomAdjusted: true } as Partial<PlacedCabinet>), room))
      .toEqual({ bottom: 30, height: 1.5 });
  });

  it("keeps normal island base cabinets, sink bases, fillers, panels and dishwashers on the floor", () => {
    const island = { islandFace: "front" as const, islandOffset: 0 };
    expect(elevationBox(item({ ...island, masterCode: "B30" }), room).bottom).toBe(0);
    expect(elevationBox(item({ ...island, masterCode: "SB36", description: "36 inch sink base", width: 36 }), room).bottom).toBe(0);
    expect(elevationBox(item({ ...island, masterCode: "W3030", description: "wall cabinet", placement: "wall", height: 30, mountBottom: 0 }), room).bottom).toBe(0);
    expect(elevationBox(item({ ...island, masterCode: "BF3", description: "base filler", width: 3 }), room).bottom).toBe(0);
    expect(elevationBox(item({ ...island, masterCode: "BEP", description: "base end panel", width: 0.75 }), room).bottom).toBe(0);
    expect(elevationBox(item({ ...island, masterCode: "DW-24", description: "Dishwasher", placement: "appliance", width: 24, height: 34.5 }), room).bottom).toBe(0);
  });

  it("does not lift an over-range microwave tagged countertop-opening to the countertop", () => {
    const mw = item({
      masterCode: "MW-30",
      description: "Over the range microwave",
      placement: "appliance",
      applianceRole: "countertop-opening",
      height: 16,
      mountBottom: 56,
    });
    expect(elevationBox(mw, room).bottom).toBe(56);
  });
});
