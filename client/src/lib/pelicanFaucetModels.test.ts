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

  it("maps every PL-8206 finish code onto the one shipped mesh", () => {
    for (const code of ["PL-8206", "PL-8206 BN", "pl-8206 mb", "PL-8206-CHR", "PL-8206 BG"]) {
      expect(designerPelicanFaucetModel({ pelicanFaucetCode: code }), code).toMatchObject({
        sku: "PL-8206",
        glbUrl: "/models/pelican/pl-8206.glb",
        unit: "m",
        spoutAxis: "-x",
      });
    }
  });

  it("finds the PL-8206 mesh from the profile id a placed sink stores", () => {
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8206-fountain-articulated-swing-brushed-nickel",
      pelicanFaucetProductName: "PL-8206 Fountain Series Articulated Kitchen Faucet — Brushed Nickel",
    })).toMatchObject({ sku: "PL-8206", glbUrl: "/models/pelican/pl-8206.glb", spoutAxis: "-x" });
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8206-fountain-articulated-swing-chrome",
    })?.sku).toBe("PL-8206");
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8206-fountain-articulated-swing-matte-black",
    })?.glbUrl).toBe("/models/pelican/pl-8206.glb");
  });

  it("maps every PL-8237 finish code onto the one shipped mesh", () => {
    for (const code of ["PL-8237", "PL-8237 BN", "pl-8237 mb", "PL-8237-CHR", "PL-8237 BG"]) {
      expect(designerPelicanFaucetModel({ pelicanFaucetCode: code }), code).toMatchObject({
        sku: "PL-8237",
        glbUrl: "/models/pelican/pl-8237.glb",
        unit: "m",
        spoutAxis: "+z",
      });
    }
  });

  it("maps every PL-8480 finish code onto the four-hole bridge mesh", () => {
    for (const code of ["PL-8480", "PL-8480 BG", "pl-8480 bn", "PL-8480-CHR", "PL-8480 MB"]) {
      expect(designerPelicanFaucetModel({ pelicanFaucetCode: code }), code).toMatchObject({
        sku: "PL-8480",
        glbUrl: "/models/pelican/pl-8480.glb",
        unit: "m",
        spoutAxis: "-x",
      });
    }
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8480-fountain-bridge-matte-black",
    })?.glbUrl).toBe("/models/pelican/pl-8480.glb");
  });

  it("maps every PL-8330 centerset finish and vanity profile id onto the shipped mesh", () => {
    for (const code of ["PL-8330", "PL-8330 BG", "pl-8330 bn", "PL-8330-CHR", "PL-8330 MB"]) {
      expect(designerPelicanFaucetModel({ pelicanFaucetCode: code }), code).toMatchObject({
        sku: "PL-8330",
        glbUrl: "/models/pelican/pl-8330.glb",
        unit: "m",
        spoutAxis: "+z",
      });
    }
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8330-vanity-brushed-nickel",
    })?.glbUrl).toBe("/models/pelican/pl-8330.glb");
  });

  it("maps every PL-8207 pull-down finish and profile id onto the shipped mesh", () => {
    for (const code of ["PL-8207", "PL-8207 BN", "pl-8207 mb", "PL-8207-CHR"]) {
      expect(designerPelicanFaucetModel({ pelicanFaucetCode: code }), code).toMatchObject({
        sku: "PL-8207",
        glbUrl: "/models/pelican/pl-8207.glb",
        unit: "m",
        spoutAxis: "+z",
      });
    }
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8207-fountain-pull-down-brushed-nickel",
    })?.glbUrl).toBe("/models/pelican/pl-8207.glb");
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8207-fountain-pull-down-matte-black",
    })?.glbUrl).toBe("/models/pelican/pl-8207.glb");
  });

  it("finds the PL-8237 mesh from the profile id a placed sink stores", () => {
    expect(designerPelicanFaucetModel({
      pelicanFaucetProfileId: "pelican-pl-8237-fountain-standard-arc-brushed-nickel",
      pelicanFaucetProductName: "PL-8237 Fountain Series Kitchen Faucet — Brushed Nickel",
    })).toMatchObject({ sku: "PL-8237", glbUrl: "/models/pelican/pl-8237.glb", spoutAxis: "+z" });
  });

  it("leaves every other faucet on the procedural assembly", () => {
    expect(designerPelicanFaucetModel({ pelicanFaucetCode: "PL-8248 BN" })).toBeNull();
    expect(designerPelicanFaucetModel({ pelicanFaucetProfileId: "pelican-pl-8248-fountain-pull-out-brushed-nickel" })).toBeNull();
    expect(designerPelicanFaucetModel({ pelicanFaucetCode: "PL-82030" })).toBeNull();
    expect(designerPelicanFaucetModel({ pelicanFaucetCode: "PL-18203" })).toBeNull();
    expect(designerPelicanFaucetModel({})).toBeNull();
    expect(textNamesPelicanFaucetSku("PL-HA108 R0 16g", "PL-8203")).toBe(false);
  });
});
