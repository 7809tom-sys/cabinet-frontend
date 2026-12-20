import { describe, expect, it } from "vitest";
import { CLOZX_FINISHES } from "./clozxCatalog";
import {
  CLOZX_BRIDGE_PRICE_NOTE, CLOZX_CAM_BRIDGE_P242, CLOZX_P242_FINISHES, clozxBridgeSku, clozxCamBridgeForFinish,
} from "./clozxCamBridge";

const P242_ROWS: Array<[string, string, string]> = [
  ["White Velvet", "White", "White"],
  ["Cloud", "Almond", "Lt. Silver"],
  ["Grey Velvet", "Lt. Silver", "Gray"],
  ["Greywash", "Lt. Silver", "Gray"],
  ["Armory", "Dk Silver", "Gray"],
  ["Amory", "Dk Silver", "Gray"],
  ["Grappa", "White", "White"],
  ["Natural Feel", "Lt. Silver", "Gray"],
  ["Bayshore", "Lt. Silver", "Gray"],
  ["Cavern", "Dk Silver", "Gray"],
  ["Cream City", "Almond", "Almond"],
  ["Everyday", "Brown", "Brown"],
  ["Boardwalk", "Brown", "Brown"],
  ["Forever", "Brown", "Brown"],
  ["Resonance", "Brown", "Brown"],
  ["Hardy", "Brown", "Black"],
  ["Penny", "Brown", "Brown"],
  ["Milano", "Brown", "Brown"],
  ["Nero", "Black", "Black"],
  ["Concrete", "Lt. Silver", "Gray"],
  ["Dark Concrete", "Dk Silver", "Black"],
  ["Light Hide", "Lt. Silver", "Dark Silver"],
  ["Bone", "White", "White"],
  ["Cashmere", "Lt. Silver", "Gray"],
  ["Fleece", "Lt. Silver", "Gray"],
  ["Napery", "Lt. Silver", "Gray"],
  ["Graphite", "Dk Silver", "Gray"],
  ["Vacant", "Black", "Black"],
  ["Navy", "Black", "Black"],
  ["Sandestin", "Lt. Silver", "Gray"],
  ["Lure", "Almond", "Almond"],
  ["Summer Wheat", "Almond", "Almond"],
  ["Campari", "Brown", "Brown"],
  ["Torino", "Brown", "Brown"],
  ["Resolve", "Black", "Black"],
];

describe("Quest CABnX/CLOzX 2025 p. 242 Cam & Bridge color lookup", () => {
  it("maps every printed CLOzX finish, including the Amory/Armory spelling", () => {
    expect(CLOZX_P242_FINISHES).toHaveLength(34);
    for (const [finish, camColor, bridgeColor] of P242_ROWS) {
      expect(clozxCamBridgeForFinish(finish), finish).toMatchObject({ camColor, bridgeColor, source: "p242", catalogPage: 242 });
    }
    expect(CLOZX_CAM_BRIDGE_P242.Armory).toEqual(CLOZX_CAM_BRIDGE_P242.Amory);
  });

  it("covers every p. 242 finish that Closet Studio actually offers", () => {
    for (const finish of CLOZX_P242_FINISHES) {
      expect(CLOZX_FINISHES).toContain(finish);
      expect(clozxCamBridgeForFinish(finish).source).toBe("p242");
    }
  });

  it("falls back for catalog variants the printed chart does not name", () => {
    expect(clozxCamBridgeForFinish("Deco")).toMatchObject({ camColor: "White", bridgeColor: "White", source: "fallback" });
    expect(clozxCamBridgeForFinish("Dark Hide").source).toBe("fallback");
    expect(clozxCamBridgeForFinish("Dark Hide").bridgeColor).toMatch(/Gray|Black|Dark Silver/);
    expect(clozxCamBridgeForFinish("Glacier White")).toMatchObject({ camColor: "White", bridgeColor: "White", source: "p242" });
    expect(clozxCamBridgeForFinish("WhiteVelvet")).toMatchObject({ camColor: "White", bridgeColor: "White", source: "p242" });
  });

  it("keeps Bridge hardware unpriced until a Quest dealer quote exists", () => {
    expect(clozxBridgeSku("White")).toBe("CLOZX-BRIDGE-H-14-WHITE");
    expect(clozxBridgeSku("Lt. Silver")).toBe("CLOZX-BRIDGE-H-14-LT-SILVER");
    expect(clozxBridgeSku("Dark Silver")).toBe("CLOZX-BRIDGE-H-14-DARK-SILVER");
    expect(CLOZX_BRIDGE_PRICE_NOTE).toMatch(/Confirm with Quest dealer quote/);
    expect(CLOZX_BRIDGE_PRICE_NOTE).toMatch(/\$0/);
  });
});
