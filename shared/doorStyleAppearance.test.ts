import { describe, expect, it } from "vitest";
import {
  ASPEN_CHARCOAL_STAIN,
  RAISED_PANEL_BEVEL_DEPTH_IN,
  RAISED_PANEL_BEVEL_WIDTH_IN,
  isAspenCharcoal,
  isSkylineAspenRaised,
  resolveDoorProfile,
} from "./doorStyleAppearance";

const aspenCharcoal = {
  ourName: "Aspen Charcoal",
  aliasName: "Carbon Frost",
  styleCode: "AC",
  distributorName: "Skyline Cabinetry",
  distributorCode: "SK",
  doorStyle: "Raised Panel",
  doorPanelType: "Raised Panel",
  panelConstruction: "raised" as const,
  color: "Espresso Brown",
  finish: "Matching",
  woodSpecies: "Solid Birch",
  railWidth: "3.00",
  stileWidth: "3.00",
  bevelWidth: null,
  bevelDepth: null,
  insideEdgeProfile: null,
  drawerFrontType: "five-piece-raised" as const,
  grainDirection: "none" as const,
  finishSheen: "satin" as const,
};

describe("Skyline Aspen door mapping", () => {
  it("treats Aspen Charcoal and Aspen White as the Skyline raised-panel family", () => {
    expect(isSkylineAspenRaised(aspenCharcoal)).toBe(true);
    expect(isAspenCharcoal(aspenCharcoal)).toBe(true);
    expect(isSkylineAspenRaised({
      ourName: "Aspen White",
      styleCode: "AW",
      distributorName: "Preston",
      distributorCode: "SK",
      doorStyle: "Shaker",
      panelConstruction: "raised",
    })).toBe(true);
    expect(isSkylineAspenRaised({
      ourName: "Shaker Gray",
      styleCode: "GR",
      distributorName: "Preston",
      distributorCode: "SK",
      doorStyle: "Shaker",
    })).toBe(false);
  });

  it("gives AC a square raised panel, ogee edge, and visible bevel when the catalog omitted them", () => {
    const profile = resolveDoorProfile(aspenCharcoal);
    expect(profile).toMatchObject({
      doorStyle: "Raised Panel",
      doorPanelType: "Raised Panel",
      panelConstruction: "raised",
      insideEdgeProfile: "ogee",
      drawerFrontType: "five-piece-raised",
      grainDirection: "vertical-stiles-horizontal-rails",
      bevelWidth: RAISED_PANEL_BEVEL_WIDTH_IN,
      bevelDepth: RAISED_PANEL_BEVEL_DEPTH_IN,
      railWidth: 3,
      stileWidth: 3,
      finishSheen: "satin",
    });
    expect(profile.bevelDepth).toBeGreaterThan(0.18);
  });

  it("promotes Aspen White off the Shaker label onto the same raised panel", () => {
    const profile = resolveDoorProfile({
      ourName: "Aspen White",
      styleCode: "AW",
      distributorName: "Preston",
      distributorCode: "SK",
      doorStyle: "Shaker",
      panelConstruction: "raised",
      color: "White",
      railWidth: "3",
      stileWidth: "3",
      grainDirection: "none",
      finishSheen: "satin",
    });
    expect(profile.doorStyle).toBe("Raised Panel");
    expect(profile.panelConstruction).toBe("raised");
    expect(profile.insideEdgeProfile).toBe("ogee");
    expect(profile.bevelWidth).toBe(RAISED_PANEL_BEVEL_WIDTH_IN);
    expect(profile.grainDirection).toBe("none");
  });

  it("leaves an ordinary shaker and an explicit bevel alone", () => {
    const shaker = resolveDoorProfile({
      ourName: "Summit White Shaker",
      doorStyle: "Shaker",
      panelConstruction: "flat",
      railWidth: "3",
      stileWidth: "3",
      finishSheen: "satin",
    });
    expect(shaker.panelConstruction).toBe("flat");
    expect(shaker.doorStyle).toBe("Shaker");
    expect(shaker.bevelWidth).toBeNull();

    const measured = resolveDoorProfile({
      ...aspenCharcoal,
      bevelWidth: 0.5,
      bevelDepth: 0.18,
      insideEdgeProfile: "bevel",
    });
    expect(measured.bevelWidth).toBe(0.5);
    expect(measured.bevelDepth).toBe(0.18);
    expect(measured.insideEdgeProfile).toBe("bevel");
  });

  it("reads a nested audit profile the way the renderer receives it", () => {
    const profile = resolveDoorProfile({
      name: "Aspen Charcoal",
      code: "AC",
      distributorName: "Skyline Cabinetry",
      color: "Espresso Brown",
      doorProfile: {
        doorStyle: "Raised Panel",
        panelConstruction: "raised",
        railWidth: "3.00",
        stileWidth: "3.00",
        grainDirection: "none",
        finishSheen: "satin",
        drawerFrontType: "five-piece-raised",
      },
    });
    expect(profile.panelConstruction).toBe("raised");
    expect(profile.insideEdgeProfile).toBe("ogee");
    expect(profile.bevelDepth).toBe(RAISED_PANEL_BEVEL_DEPTH_IN);
    expect(ASPEN_CHARCOAL_STAIN).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("names a recessed shaker panel when the doorStyle field holds a product name", () => {
    // The reported bug: a style whose doorStyle text is its own name ("Aurum
    // Vault") resolved to profileKind "flat", so the 3D designer built a slab
    // door for every cabinet on that style.
    const profile = resolveDoorProfile({
      ourName: "Aurum Vault",
      styleCode: "AV",
      distributorName: "Stone Creek",
      doorStyle: "Aurum Vault",
      doorPanelType: null,
      panelConstruction: "flat",
      railWidth: "2.75",
      stileWidth: "2.75",
    });
    expect(profile.doorStyle).toBe("Shaker");
    expect(profile.panelConstruction).toBe("flat");
    expect(profile.railWidth).toBe(2.75);
    expect(profile.stileWidth).toBe(2.75);
  });

  it("leaves a real slab style on its slab profile", () => {
    const profile = resolveDoorProfile({
      ourName: "Alto Euro",
      doorStyle: "Slab",
      panelConstruction: "slab",
    });
    expect(profile.doorStyle).toBe("Slab");
    expect(profile.panelConstruction).toBe("slab");
  });

  it("gives a molded raised door its matching five-piece drawer, not a slab bar", () => {
    const profile = resolveDoorProfile({
      ourName: "Dark Caramel",
      styleCode: "DL-DC",
      distributorName: "DL Cabinetry",
      doorStyle: "Raised Panel",
      panelConstruction: "raised",
      railWidth: "3.00",
      stileWidth: "3.00",
      bevelWidth: "0.50",
      insideEdgeProfile: "cove",
      drawerFrontType: "slab",
    });
    expect(profile.panelConstruction).toBe("raised");
    expect(profile.insideEdgeProfile).toBe("cove");
    expect(profile.drawerFrontType).toBe("five-piece-raised");
  });

  it("still builds a raised Dark Caramel door and drawer when the AI text mentions a flat panel center", () => {
    const profile = resolveDoorProfile({
      id: 600010,
      ourName: "Dark Caramel",
      styleCode: "DL-DC",
      distributorName: "DL Cabinetry",
      doorStyle: "Raised Panel",
      panelConstruction: "raised",
      railWidth: "3.00",
      stileWidth: "3.00",
      bevelWidth: "0.50",
      insideEdgeProfile: "cove",
      drawerFrontType: "slab",
      woodSpecies: "maple",
      profileDescription: "Raised panel, per the catalog. The flat panel center is slightly lighter and more amber.",
    });
    expect(profile.panelConstruction).toBe("raised");
    expect(profile.insideEdgeProfile).toBe("cove");
    expect(profile.drawerFrontType).toBe("five-piece-raised");
  });

  it("keeps an explicitly flat drawer front under a molded raised door", () => {
    const profile = resolveDoorProfile({
      doorStyle: "Raised Panel",
      panelConstruction: "raised",
      insideEdgeProfile: "cove",
      drawerFrontType: "five-piece-flat",
    });
    expect(profile.drawerFrontType).toBe("five-piece-flat");
  });

  it("resolves Glacier White as a raised panel with a cove edge and a raised drawer", () => {
    const shakerLabeled = resolveDoorProfile({
      id: 600006,
      distributorId: 450001,
      ourName: "Glacier White",
      styleCode: "DL-GW",
      doorStyle: "Shaker",
      panelConstruction: "flat",
      drawerFrontType: "slab",
      insideEdgeProfile: null,
    });
    expect(shakerLabeled.doorStyle).toBe("Raised Panel");
    expect(shakerLabeled.panelConstruction).toBe("raised");
    expect(shakerLabeled.insideEdgeProfile).toBe("cove");
    expect(shakerLabeled.drawerFrontType).toBe("five-piece-raised");

    const liveRow = resolveDoorProfile({
      id: 600006,
      distributorId: 450001,
      ourName: "Glacier White",
      styleCode: "DL-GW",
      doorStyle: "Raised Panel",
      panelConstruction: "flat",
      drawerFrontType: "slab",
      insideEdgeProfile: null,
    });
    expect(liveRow.panelConstruction).toBe("raised");
    expect(liveRow.insideEdgeProfile).toBe("cove");
    expect(liveRow.drawerFrontType).toBe("five-piece-raised");
  });

  it("does not treat a finish named Glacier White as the DL-GW override", () => {
    const profile = resolveDoorProfile({
      id: 111111,
      distributorId: 210001,
      ourName: "Glacier White",
      styleCode: "GW",
      doorStyle: "Shaker",
      panelConstruction: "flat",
      drawerFrontType: "slab",
    });
    expect(profile.panelConstruction).toBe("flat");
    expect(profile.doorStyle).toBe("Shaker");
    expect(profile.drawerFrontType).toBe("slab");
  });

  it("gives DL raised-panel doors a five-piece raised drawer even when the edge is blank", () => {
    const pearl = resolveDoorProfile({
      id: 600005,
      distributorId: 450001,
      ourName: "Pearl White",
      styleCode: "DL-PW",
      doorStyle: "Raised Panel",
      panelConstruction: "flat",
      drawerFrontType: "slab",
      insideEdgeProfile: null,
    });
    expect(pearl.panelConstruction).toBe("raised");
    expect(pearl.insideEdgeProfile).toBe("bevel");
    expect(pearl.drawerFrontType).toBe("five-piece-raised");

    const oak = resolveDoorProfile({
      id: 600007,
      distributorId: 450001,
      ourName: "European White Oak",
      styleCode: "DL-EWO",
      doorStyle: "Traditional Panel",
      panelConstruction: "flat",
      drawerFrontType: "slab",
      insideEdgeProfile: null,
    });
    expect(oak.panelConstruction).toBe("raised");
    expect(oak.drawerFrontType).toBe("five-piece-raised");
  });

  it("keeps a DL shaker on its slab drawer", () => {
    const versa = resolveDoorProfile({
      id: 600004,
      distributorId: 450001,
      ourName: "Versa Shaker",
      styleCode: "DL-VS",
      doorStyle: "Shaker",
      panelConstruction: "flat",
      drawerFrontType: "slab",
      insideEdgeProfile: null,
    });
    expect(versa.panelConstruction).toBe("flat");
    expect(versa.doorStyle).toBe("Shaker");
    expect(versa.drawerFrontType).toBe("slab");
  });
});
