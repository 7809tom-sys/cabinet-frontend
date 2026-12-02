import { describe, expect, it } from "vitest";
import { designerPelicanFaucetModel, textNamesPelicanFaucetSku } from "./pelicanFaucetModels";

describe("Pelican faucet mesh registry", () => {
  it("maps every PL-8203 finish code onto the one shipped mesh", () => {
    for (const code of ["PL-8203", "PL-8203 BN", "pl-8203 mb", "PL-8203-CHR", "PL-8203 BG"]) {
      expect(designerPelicanFaucetModel({ pelicanFaucetCode: code }), code).toMatchObject({
        sku: "PL-8203",
        glbUrl: "/models/pelican/pl-8203.glb",
        unit: "m",
        spoutAxis: "-x",
      });
    }
  });

  it("finds the mesh from the profile id a placed sink stores", () => {
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8203-fountain-pull-down",
      pelicanFaucetProductName: "StoneCreek Torrent Single Hole Commercial Pull-Down Kitchen Faucet — Brushed Nickel",
    })?.glbUrl).toBe("/models/pelican/pl-8203.glb");
  });

  it("does not treat a display name that never mentions the SKU as a mesh", () => {
    expect(designerPelicanFaucetModel({
      pelicanFaucetProductName: "StoneCreek Torrent Single Hole Commercial Pull-Down Kitchen Faucet — Brushed Nickel",
    })).toBeNull();
  });

  it("leaves every other faucet on the procedural assembly", () => {
    expect(designerPelicanFaucetModel({ pelicanFaucetCode: "PL-8207 BN" })).toBeNull();
    expect(designerPelicanFaucetModel({ pelicanFaucetCode: "PL-8237 BN" })).toBeNull();
    expect(designerPelicanFaucetModel({ pelicanFaucetProfileId: "pelican-pl-8237-fountain-standard-arc-brushed-nickel" })).toBeNull();
    expect(designerPelicanFaucetModel({ pelicanFaucetCode: "PL-82030" })).toBeNull();
    expect(designerPelicanFaucetModel({ pelicanFaucetCode: "PL-18203" })).toBeNull();
    expect(designerPelicanFaucetModel({})).toBeNull();
    expect(textNamesPelicanFaucetSku("PL-HA108 R0 16g", "PL-8203")).toBe(false);
  });
});
