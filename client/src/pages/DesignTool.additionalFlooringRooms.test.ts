import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "client/src/pages/DesignTool.tsx"), "utf8");

describe("DesignTool other-room flooring", () => {
  it("asks after the accessory dialog, the mosaic dialog, and a wizard floor handoff", () => {
    expect(source).toContain("<AdditionalFlooringRoomsDialog");
    expect(source).toContain("setFlooringAccessoryPromptFloor(null)");
    expect(source).toContain("setMosaicFloorPrompt(null)");
    expect(source).toContain("setAdditionalFlooringRoomsPromptOpen(true)");
    expect(source).toContain("setAdditionalFlooringRooms(normalizeAdditionalFlooringRooms(sel.additionalFlooringRooms))");
    expect(source).toContain("data-testid=\"edit-additional-flooring-rooms\"");
  });

  it("persists the rooms on the design and adds them to the flooring cart area", () => {
    expect(source).toContain("additionalFlooringRooms,");
    expect(source).toContain("...(additionalFlooringRooms.length > 0 ? { additionalFlooringRooms } : {}),");
    expect(source).toContain("normalizeAdditionalFlooringRooms(d.additionalFlooringRooms)");
    expect(source).toContain("additionalFlooringRooms,");
    const cartStart = source.indexOf("Kitchen footprint only");
    const cart = source.slice(cartStart, source.indexOf("return buildSurfaceCartLines", cartStart));
    expect(cart).toContain("additionalFlooringRooms,");
    expect(cart).toContain("const flooringSqFt");
  });

  it("clears other rooms when flooring is removed and never seeds a room list", () => {
    const remove = source.slice(source.indexOf("const removeFlooring"), source.indexOf("const applySurfaceRenderMaterials"));
    expect(remove).toContain("setAdditionalFlooringRooms([])");
    expect(source).not.toContain("additionalFlooringRooms = [");
    expect(source).not.toContain('roomLabel: "Great room"');
  });
});
