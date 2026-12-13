import { describe, it, expect } from "vitest";
import {
  HARDWARE_STYLES,
  DEFAULT_HARDWARE_STYLE_ID,
  hardwareStyle,
  doorCountForCabinet,
  drawerCountForCabinet,
  displayDrawerCount,
  hardwareForCabinet,
  hardwareSchedule,
  hardwareScheduleNote,
  doorConstruction,
  doorHardwareCenterFromLeftIn,
  doorHardwareOffsetFromFaceCenterIn,
  doorPullCenterOffsetFromFaceCenterIn,
  DOOR_PULL_EDGE_CLEARANCE_IN,
  TALL_DOOR_PULL_FLOOR_HEIGHT_IN,
  normalizeDoorHardwareFramePosition,
  hardwarePlacementSpec,
  hardwarePlacementNote,
  catalogHardwareFinishAccent,
  catalogHardwareFinishSurface,
  catalogHardwareStyleId,
  normalizeCatalogHardwareSelection,
} from "./hardware";
import type { PlacedCabinet } from "./design";

function cab(partial: Partial<PlacedCabinet>): PlacedCabinet {
  return {
    uid: "u",
    cabinetId: 1,
    masterCode: "B-24",
    description: "Base 24",
    placement: "base",
    x: 0,
    y: 0,
    width: 24,
    depth: 24,
    rotation: 0,
    ...partial,
  };
}

describe("hardware styles", () => {
  it("exposes the expected style ids including a default of none", () => {
    const ids = HARDWARE_STYLES.map((s) => s.id);
    expect(ids).toEqual(["none", "knob", "bar-pull", "cup-pull", "knob-and-pull"]);
    expect(DEFAULT_HARDWARE_STYLE_ID).toBe("none");
  });

  it("falls back to the default style for unknown/empty ids", () => {
    expect(hardwareStyle(undefined).id).toBe("none");
    expect(hardwareStyle(null).id).toBe("none");
    // @ts-expect-error testing an invalid id at runtime
    expect(hardwareStyle("bogus").id).toBe("none");
  });

  it("maps only supported Hardware Resources cabinet product types to existing visual proxies", () => {
    expect(catalogHardwareStyleId("Knob")).toBe("knob");
    expect(catalogHardwareStyleId("T-knob")).toBe("knob");
    expect(catalogHardwareStyleId("Pull")).toBe("bar-pull");
    expect(catalogHardwareStyleId("Bar pull")).toBe("bar-pull");
    expect(catalogHardwareStyleId("Tab pull")).toBe("bar-pull");
    expect(catalogHardwareStyleId("Cup pull")).toBe("cup-pull");
    expect(catalogHardwareStyleId("Appliance handle")).toBeNull();
  });

  it("uses an explicit published finish map and rejects malformed or appliance-only saved selection data", () => {
    expect(catalogHardwareFinishAccent("Matte Black")).toBe("#1d2024");
    expect(catalogHardwareFinishAccent("Satin Bronze")).toBe("#d7a85c");
    expect(catalogHardwareFinishAccent("unknown future finish")).toBe("#d8dce0");
    expect(normalizeCatalogHardwareSelection({
      vendorProductId: 3900354,
      sku: "5319SN",
      collection: "KEYGRANDE",
      productType: "Bar pull",
      configurationKey: "source-key",
      configurationLabel: "14-1/8 inch Bar Pull",
      finish: "Satin Nickel",
      imageUrl: "/manus-storage/5319SN.jpg",
    })).toMatchObject({ vendorProductId: 3900354, sku: "5319SN", productType: "Bar pull" });
    expect(normalizeCatalogHardwareSelection({ vendorProductId: 1, sku: "MO6373", collection: "Milan", productType: "Appliance handle", configurationKey: "a", configurationLabel: "Appliance", finish: "Satin Nickel" })).toBeNull();
  });

  it("keeps every published hardware finish readable instead of sharing one dark metal response", () => {
    const luminance = (hex: string) => {
      const raw = hex.replace("#", "");
      const channel = (index: number) => parseInt(raw.slice(index, index + 2), 16);
      return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
    };
    const names = [
      "Matte Black", "Gun Metal", "Brushed Oil Rubbed Bronze", "Oil Rubbed Bronze",
      "Distressed Pewter", "Brushed Pewter", "Satin Bronze", "Brushed Gold",
      "Brushed Nickel", "Satin Nickel", "Polished Nickel", "Polished Chrome", "Chrome",
    ];
    for (const name of names) {
      const surface = catalogHardwareFinishSurface(name);
      expect(surface.metalness, name).toBeLessThanOrEqual(0.26);
      expect(surface.roughness, name).toBeGreaterThan(0.1);
      expect(catalogHardwareFinishAccent(name)).toBe(surface.color);
    }
    const black = catalogHardwareFinishSurface("Matte Black");
    const bronze = catalogHardwareFinishSurface("Satin Bronze");
    const nickel = catalogHardwareFinishSurface("Satin Nickel");
    const chrome = catalogHardwareFinishSurface("Polished Chrome");
    const gun = catalogHardwareFinishSurface("Gun Metal");
    const rubbed = catalogHardwareFinishSurface("Brushed Oil Rubbed Bronze");
    expect(black.metalness).toBeLessThan(0.1);
    expect(black.roughness).toBeGreaterThan(0.7);
    expect(luminance(black.color)).toBeLessThan(40);
    expect(luminance(nickel.color)).toBeGreaterThan(200);
    expect(luminance(chrome.color)).toBeGreaterThan(luminance(nickel.color));
    expect(chrome.roughness).toBeLessThan(nickel.roughness);
    expect(luminance(bronze.color)).toBeGreaterThan(luminance(rubbed.color) + 40);
    expect(luminance(gun.color)).toBeGreaterThan(luminance(black.color) + 40);
    expect(luminance(gun.color)).toBeLessThan(luminance(catalogHardwareFinishSurface("Brushed Pewter").color));
    const bronzeRgb = bronze.color.replace("#", "");
    expect(parseInt(bronzeRgb.slice(0, 2), 16)).toBeGreaterThan(parseInt(bronzeRgb.slice(4, 6), 16) + 70);
    expect(catalogHardwareFinishSurface("  SATIN NICKEL ").color).toBe(nickel.color);
    expect(catalogHardwareFinishSurface("unknown future finish").metalness).toBe(nickel.metalness);
  });
});

describe("door / drawer counting", () => {
  it("counts a stored door count when present", () => {
    expect(doorCountForCabinet(cab({ numberOfDoors: 2 }))).toBe(2);
  });

  it("draws a 24 inch single-door SKU as two doors and leaves the code alone", () => {
    const single = cab({ masterCode: "W2430S", description: "Single Door Wall", placement: "wall", width: 24, numberOfDoors: 1 });
    expect(doorCountForCabinet(single)).toBe(2);
    expect(single.masterCode).toBe("W2430S");
    expect(doorCountForCabinet(cab({ masterCode: "W2130", description: "Single Door Wall", placement: "wall", width: 21, numberOfDoors: 1 }))).toBe(1);
    expect(doorCountForCabinet(cab({ masterCode: "DCW2430", description: "Diagonal Corner", placement: "wall", width: 24, numberOfDoors: 1, cornerType: "diagonal" }))).toBe(1);
  });

  it("keeps B21 and under at one door even when the stored count says two", () => {
    for (const masterCode of ["B12", "B-15", "B18", "B-21", "B21-R"]) {
      expect(doorCountForCabinet(cab({ masterCode, numberOfDoors: 2, width: 36 }))).toBe(1);
    }
    expect(doorCountForCabinet(cab({ masterCode: "W-2130", description: "Wall 21", placement: "wall", width: 21, numberOfDoors: 2 }))).toBe(2);
  });

  it("treats a drawer base (no door) as zero doors", () => {
    expect(doorCountForCabinet(cab({ masterCode: "DB-24-3", description: "Drawer Base 24 (3 drawer)" }))).toBe(0);
  });

  it("reads drawer count from a -N drawer-base code", () => {
    expect(drawerCountForCabinet(cab({ masterCode: "DB-24-3", description: "Drawer Base" }))).toBe(3);
    expect(drawerCountForCabinet(cab({ masterCode: "DB-15-2", description: "Drawer Base" }))).toBe(2);
  });

  it("trusts a stored drawer count over the code", () => {
    expect(drawerCountForCabinet(cab({ masterCode: "DB-24-3", numberOfDrawers: 4 }))).toBe(4);
  });

  it("a plain door base has no drawers in the simplified model", () => {
    expect(drawerCountForCabinet(cab({ masterCode: "B-24", description: "Base 24" }))).toBe(0);
  });

  it("appliances, panels, and unpriced items carry no hardware", () => {
    expect(doorCountForCabinet(cab({ placement: "appliance", cabinetId: 0, masterCode: "RANGE-30" }))).toBe(0);
    expect(doorCountForCabinet(cab({ masterCode: "WSV-30", description: "Wall Skin Panel" }))).toBe(0);
    expect(drawerCountForCabinet(cab({ placement: "appliance", cabinetId: 0 }))).toBe(0);
  });

  it("infers a SINGLE door for narrow bases when no door count is stored", () => {
    // P9 .. B-21 range: one door.
    expect(doorCountForCabinet(cab({ masterCode: "P9", description: "Base 9", width: 9 }))).toBe(1);
    expect(doorCountForCabinet(cab({ masterCode: "B-12", description: "Base 12", width: 12 }))).toBe(1);
    expect(doorCountForCabinet(cab({ masterCode: "B-18", description: "Base 18", width: 18 }))).toBe(1);
    expect(doorCountForCabinet(cab({ masterCode: "B-21", description: "Base 21", width: 21 }))).toBe(1);
  });

  it("infers TWO doors for wide bases (B-24 and up) when no door count is stored", () => {
    expect(doorCountForCabinet(cab({ masterCode: "B-24", description: "Base 24", width: 24 }))).toBe(2);
    expect(doorCountForCabinet(cab({ masterCode: "B-30", description: "Base 30", width: 30 }))).toBe(2);
    expect(doorCountForCabinet(cab({ masterCode: "B-36", description: "Base 36", width: 36 }))).toBe(2);
  });

  it("falls back to nominalWidth when live width is missing", () => {
    expect(doorCountForCabinet(cab({ masterCode: "B-30", description: "Base 30", width: 0, nominalWidth: 30 }))).toBe(2);
  });
});

describe("display drawer count (elevation drawer fronts)", () => {
  it("draws the full drawer stack for a drawer base", () => {
    expect(displayDrawerCount(cab({ masterCode: "DB-24-3", description: "Drawer Base" }))).toBe(3);
  });

  it("gives a single-door base ONE top drawer front", () => {
    expect(displayDrawerCount(cab({ masterCode: "B-18", description: "Base 18", width: 18 }))).toBe(1);
    expect(displayDrawerCount(cab({ masterCode: "B-24", description: "Base 24", numberOfDoors: 1 }))).toBe(1);
  });

  it("gives B24–B30 one full-width drawer and B33–B42 two side-by-side drawers", () => {
    expect(displayDrawerCount(cab({ masterCode: "B-30", description: "Base 30", width: 30, numberOfDrawers: 2 }))).toBe(1);
    expect(displayDrawerCount(cab({ masterCode: "B-36", description: "Base 36", numberOfDoors: 2, numberOfDrawers: 2 }))).toBe(2);
    expect(displayDrawerCount(cab({ masterCode: "B42", numberOfDrawers: 2, drawerLayout: JSON.stringify([{ count: 1 }]) }))).toBe(1);
  });

  it("does not add a top drawer to wall cabinets", () => {
    expect(displayDrawerCount(cab({ placement: "wall", masterCode: "W-2430", description: "Wall 24x30", numberOfDoors: 2 }))).toBe(0);
  });

  it("skips corner / lazy susan / trash bases", () => {
    expect(displayDrawerCount(cab({ masterCode: "LS-36", description: "Lazy Susan corner" }))).toBe(0);
    expect(displayDrawerCount(cab({ masterCode: "BWB-18", description: "Base Waste Basket trash pull-out" }))).toBe(0);
  });
});

describe("hardware per cabinet", () => {
  it("style 'none' yields zero pieces", () => {
    expect(hardwareForCabinet(cab({ numberOfDoors: 2 }), "none").total).toBe(0);
  });

  it("knob style puts a knob on each door and drawer", () => {
    const c = hardwareForCabinet(cab({ masterCode: "DB-24-3", numberOfDoors: 0, numberOfDrawers: 3 }), "knob");
    expect(c.knobs).toBe(3);
    expect(c.barPulls).toBe(0);
    expect(c.total).toBe(3);
  });

  it("bar-pull style puts a bar pull on each door and drawer", () => {
    const c = hardwareForCabinet(cab({ numberOfDoors: 2, numberOfDrawers: 0 }), "bar-pull");
    expect(c.barPulls).toBe(2);
    expect(c.knobs).toBe(0);
  });

  it("cup-pull style mixes cup pulls on drawers + knobs on doors", () => {
    const c = hardwareForCabinet(cab({ masterCode: "B-18", width: 18, numberOfDoors: 1, numberOfDrawers: 2 }), "cup-pull");
    expect(c.knobs).toBe(1);
    expect(c.cupPulls).toBe(2);
    expect(c.barPulls).toBe(0);
    expect(c.total).toBe(3);
  });

  it("knob-and-pull style: knobs on doors, bar pulls on drawers", () => {
    const c = hardwareForCabinet(cab({ numberOfDoors: 2, numberOfDrawers: 1 }), "knob-and-pull");
    expect(c.knobs).toBe(2);
    expect(c.barPulls).toBe(1);
  });

  it("drops door and drawer hardware when the cabinet is ordered without a door", () => {
    const open = cab({ masterCode: "B-18", width: 18, numberOfDoors: 1, numberOfDrawers: 1, noDoor: true });
    expect(doorCountForCabinet(open)).toBe(0);
    expect(drawerCountForCabinet(open)).toBe(0);
    expect(displayDrawerCount(open)).toBe(0);
    expect(hardwareForCabinet(open, "knob-and-pull")).toEqual({ knobs: 0, barPulls: 0, cupPulls: 0, total: 0 });
    expect(hardwareForCabinet(cab({ masterCode: "W3030", placement: "wall", width: 30, numberOfDoors: 2, noDoor: true }), "bar-pull").total).toBe(0);
    expect(hardwareForCabinet(cab({ masterCode: "P1884", placement: "tall", width: 18, height: 84, numberOfDoors: 2, noDoor: true }), "knob").total).toBe(0);
  });
});

describe("hardware schedule aggregation", () => {
  const layout: PlacedCabinet[] = [
    cab({ uid: "a", masterCode: "B-24", numberOfDoors: 1, numberOfDrawers: 0 }),
    cab({ uid: "b", masterCode: "DB-24-3", numberOfDoors: 0, numberOfDrawers: 3 }),
    cab({ uid: "c", placement: "appliance", cabinetId: 0, masterCode: "RANGE-30" }),
    cab({ uid: "d", masterCode: "WSV-30", description: "Wall Skin Panel" }),
  ];

  it("returns a zeroed schedule for style none", () => {
    const s = hardwareSchedule(layout, "none");
    expect(s.total).toBe(0);
    expect(s.cabinetsWithHardware).toBe(0);
    expect(hardwareScheduleNote(s)).toBeNull();
  });

  it("totals knobs across doors + drawers, skipping appliances and panels", () => {
    const s = hardwareSchedule(layout, "knob");
    // B-24 is a two-door standard base even if the stored count says 1,
    // plus 3 drawer knobs on DB-24-3. Range and panel are skipped.
    expect(s.knobs).toBe(5);
    expect(s.total).toBe(5);
    expect(s.cabinetsWithHardware).toBe(2);
  });

  it("cup-pull schedule splits cup pulls (drawers) and knobs (doors)", () => {
    const s = hardwareSchedule(layout, "cup-pull");
    expect(s.knobs).toBe(2); // B-24's two doors
    expect(s.cupPulls).toBe(3); // DB-24-3 drawers
    expect(s.total).toBe(5);
  });

  it("builds a human-readable build-sheet note", () => {
    const note = hardwareScheduleNote(hardwareSchedule(layout, "cup-pull"));
    expect(note).toContain("Cup Pulls");
    expect(note).toContain("2 knobs");
    expect(note).toContain("3 cup pulls");
    expect(note).toContain("5 pieces total");
  });
});

describe("hardware placement spec", () => {
  it("centers left and right hardware on a three-inch frame exactly 1.5 inches from the door edge", () => {
    expect(doorHardwareCenterFromLeftIn(18, "left")).toBe(1.5);
    expect(doorHardwareCenterFromLeftIn(18, "right")).toBe(16.5);
    expect(doorHardwareCenterFromLeftIn(18, "center")).toBe(9);
    expect(doorHardwareOffsetFromFaceCenterIn(18, "left")).toBe(-7.5);
    expect(doorHardwareOffsetFromFaceCenterIn(18, "right")).toBe(7.5);
    expect(doorHardwareOffsetFromFaceCenterIn(18, "center")).toBe(0);
    expect(normalizeDoorHardwareFramePosition("center")).toBe("auto");
    expect(normalizeDoorHardwareFramePosition("auto")).toBe("auto");
    expect(normalizeDoorHardwareFramePosition("left")).toBe("left");
    expect(normalizeDoorHardwareFramePosition("right")).toBe("right");
    expect(normalizeDoorHardwareFramePosition("paired")).toBe("paired");
    expect(normalizeDoorHardwareFramePosition("top-center")).toBe("top-center");
  });

  it("centers Slim Shaker hardware on its one-inch stile without changing the standard three-inch default", () => {
    expect(doorHardwareCenterFromLeftIn(18, "left", 1)).toBe(0.5);
    expect(doorHardwareCenterFromLeftIn(18, "right", 1)).toBe(17.5);
    expect(doorHardwareOffsetFromFaceCenterIn(18, "left", 1)).toBe(-8.5);
    expect(doorHardwareOffsetFromFaceCenterIn(18, "right", 1)).toBe(8.5);
    expect(doorHardwareCenterFromLeftIn(18, "left")).toBe(1.5);
  });

  it("classifies framed vs slab door styles", () => {
    expect(doorConstruction("Shaker")).toBe("framed");
    expect(doorConstruction("Slim Shaker")).toBe("framed");
    expect(doorConstruction("Raised Panel")).toBe("framed");
    expect(doorConstruction(null)).toBe("framed"); // default
    expect(doorConstruction("Slab")).toBe("slab");
    expect(doorConstruction("Flat Panel")).toBe("slab");
    expect(doorConstruction("Euro")).toBe("slab");
  });

  it("framed spec centers on the stile and offsets from the rail", () => {
    const spec = hardwarePlacementSpec("Shaker");
    expect(spec.construction).toBe("framed");
    expect(spec.doorRule).toMatch(/stile/i);
    expect(spec.doorRule).toMatch(/2\.75"/);
    expect(spec.doorRule).toMatch(/top rail/i);
    expect(spec.doorRule).toMatch(/bottom rail/i);
    expect(spec.doorRule).toMatch(/base-to-wall transition/i);
    expect(spec.drawerRule).toMatch(/centered/i);
  });

  it("places base pulls just under the top edge and wall pulls just above the bottom edge", () => {
    const base = doorPullCenterOffsetFromFaceCenterIn({ faceHeightIn: 24, pullLengthIn: 6, anchor: "top" });
    // Top of a 6" pull is 2.75" below the top of a 24" door, so the center is 5.75" below the top.
    expect(12 - base).toBeCloseTo(DOOR_PULL_EDGE_CLEARANCE_IN + 3, 8);
    const wall = doorPullCenterOffsetFromFaceCenterIn({ faceHeightIn: 24, pullLengthIn: 6, anchor: "bottom" });
    expect(wall).toBeCloseTo(-base, 8);
    expect(12 + wall).toBeCloseTo(DOOR_PULL_EDGE_CLEARANCE_IN + 3, 8);
  });

  it("keeps a full-height tall pull at a 42-inch reach and on the door", () => {
    const offset = doorPullCenterOffsetFromFaceCenterIn({
      faceHeightIn: 84,
      pullLengthIn: 10,
      anchor: "reach",
      doorCenterFloorIn: 45,
    });
    expect(45 + offset).toBeCloseTo(TALL_DOOR_PULL_FLOOR_HEIGHT_IN, 8);
    const clamped = doorPullCenterOffsetFromFaceCenterIn({
      faceHeightIn: 20,
      pullLengthIn: 6,
      anchor: "reach",
      doorCenterFloorIn: 10,
    });
    expect(Math.abs(clamped)).toBeLessThanOrEqual(7);
  });

  it("slab spec insets from the edges", () => {
    const spec = hardwarePlacementSpec("Slab");
    expect(spec.construction).toBe("slab");
    expect(spec.doorRule).toMatch(/inset/i);
    expect(spec.doorRule).toMatch(/edge/i);
  });

  it("placement note is null when no hardware, present otherwise", () => {
    expect(hardwarePlacementNote("none", "Shaker")).toBeNull();
    const note = hardwarePlacementNote("knob", "Shaker");
    expect(note).toMatch(/Hardware placement/);
    expect(note).toMatch(/stile/i);
  });
});
