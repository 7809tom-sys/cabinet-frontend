import { describe, expect, it } from "vitest";
import { EMPTY_DOOR_DESCRIPTION_SPEC, parseDoorDescriptionSpec } from "./doorDescriptionSpec";

// Live doorStyles.list profileDescription values, Dec 2 2026 4:12 AM CT.
const HAVEN_DUNE = "1) Style: Haven (other)\n2) Frame: present; cope-and-stick\n3) Rail width and stile width: not visible\n4) Panel: recessed flat panel";
const DRIFTWOOD = "1) Style: shaker\n2) Frame: present; cope-and-stick\n3) Rail width and stile width: 3 inches\n4) Panel: recessed flat\n5) Edge";
const CYBER_GREY = "1) Style: shaker with beveled interior edges.\n2) Frame: present; cope-and-stick construction.\n3) Rail width and stile width, in inches: not visible";
const PALERMO = "Palermo Gloss White: high-gloss PET laminate slab front with white melamine back; 18mm plywood composite box; altamax soft-close drawers; adjustable 110° soft-close hinges.";

describe("parseDoorDescriptionSpec", () => {
  it("Haven Dune 330028", () => {
    expect(parseDoorDescriptionSpec(HAVEN_DUNE)).toEqual({
      ...EMPTY_DOOR_DESCRIPTION_SPEC,
      framePresent: true,
      panel: "recessed-flat",
      insideEdgeProfile: "cope-and-stick",
    });
  });
  it("Driftwood 600008: 3 in rails and stiles; the cut-off 'Edge' line falls through", () => {
    expect(parseDoorDescriptionSpec(DRIFTWOOD)).toEqual({
      ...EMPTY_DOOR_DESCRIPTION_SPEC,
      framePresent: true,
      railWidthIn: 3,
      stileWidthIn: 3,
      panel: "recessed-flat",
      insideEdgeProfile: "cope-and-stick",
    });
  });
  it("Cyber Grey 600011: bevel beats the cope-and-stick joinery; 'not visible' widths are null", () => {
    expect(parseDoorDescriptionSpec(CYBER_GREY)).toEqual({
      ...EMPTY_DOOR_DESCRIPTION_SPEC,
      framePresent: true,
      insideEdgeProfile: "bevel",
    });
  });
  it("Palermo PGW 540004: a frameless gloss slab", () => {
    expect(parseDoorDescriptionSpec(PALERMO)).toMatchObject({ framePresent: false, panel: "slab", finishSheen: "gloss", finish: "PET laminate" });
  });
  it("Versa 600004 has no description", () => {
    expect(parseDoorDescriptionSpec(null)).toEqual(EMPTY_DOOR_DESCRIPTION_SPEC);
    expect(parseDoorDescriptionSpec(undefined)).toEqual(EMPTY_DOOR_DESCRIPTION_SPEC);
    expect(parseDoorDescriptionSpec("")).toEqual(EMPTY_DOOR_DESCRIPTION_SPEC);
    expect(parseDoorDescriptionSpec("   \n ")).toEqual(EMPTY_DOOR_DESCRIPTION_SPEC);
  });
  it("'not visible', 'unknown' and 'n/a' fall through", () => {
    expect(parseDoorDescriptionSpec("1) Frame: not visible\n2) Rail width: unknown\n3) Stile width: n/a\n4) Panel: not visible\n5) Edge: not visible\n6) Color: not visible")).toEqual(EMPTY_DOOR_DESCRIPTION_SPEC);
  });
  it("separate rail and stile widths, fractions and millimetres", () => {
    expect(parseDoorDescriptionSpec("Rail width: 2 1/4 in\nStile width: 2.5 in")).toMatchObject({ railWidthIn: 2.25, stileWidthIn: 2.5 });
    expect(parseDoorDescriptionSpec("3) Rail width and stile width: rails 2-1/2 in, stiles 3 in")).toMatchObject({ railWidthIn: 2.5, stileWidthIn: 3 });
    expect(parseDoorDescriptionSpec("Rail width and stile width: 70 mm")).toMatchObject({ railWidthIn: 2.756, stileWidthIn: 2.756 });
  });
  it("raised, glass, slab, ogee, drawer fronts, color and sheen", () => {
    expect(parseDoorDescriptionSpec("Panel: raised\nEdge: ogee")).toMatchObject({ panel: "raised", insideEdgeProfile: "ogee" });
    expect(parseDoorDescriptionSpec("Panel: glass insert")).toMatchObject({ panel: "glass" });
    expect(parseDoorDescriptionSpec("1) Frame: absent\n2) Panel: slab")).toMatchObject({ framePresent: false, panel: "slab" });
    expect(parseDoorDescriptionSpec("Drawer front: slab")).toMatchObject({ drawerFrontType: "slab" });
    expect(parseDoorDescriptionSpec("Drawer front: five-piece, 2 in rails")).toMatchObject({ drawerFrontType: "five-piece", statedDrawerRailIn: 2 });
    expect(parseDoorDescriptionSpec("Color: #3B4A63\nSheen: satin")).toMatchObject({ colorHex: "#3b4a63", finishSheen: "satin" });
    expect(parseDoorDescriptionSpec("Shaker door with square inside edges, matte painted finish.")).toMatchObject({ framePresent: true, insideEdgeProfile: "square", finishSheen: "matte", finish: "painted" });
  });
});
