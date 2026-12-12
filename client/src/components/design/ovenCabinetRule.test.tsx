import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { ovenCabinetFaceCounts, resolvedOvenCabinetType } from "@/lib/cabinetGraphics";
import { CabinetDrawing } from "../CabinetDrawing";
import { DoorDrawerDiagram } from "./DoorDrawerDiagram";
import { DoorFront } from "./ElevationView";
import { addCabinet, resolvedThreeDOvenLayout, singleOvenTowerAssembly } from "./InteractiveRoom3D";

// THE OVEN CABINET RULE (owner, Dec 12 2026). One cabinet, three parts:
//   top    — the two-door bridge, for single and double alike;
//   middle — the oven opening (one oven for a single, two for a double);
//   bottom — three drawers for a single, one for a double.
// Oven cabinets are universal: the count follows the single/double chosen in
// the designer (else the description, else single), never the catalog row.

const O339624 = {
  masterCode: "O339624",
  description: 'Oven Pantry - 33"W X 96"H X 24"D - Opening 24"W X 24-3/8"H. Two Door, One Large Open Shelf, Three Bottom Drawers. Note: Drawers May Be Removed To Accommodate Double Ovens.',
  category: "Tall",
  width: 33,
  height: 96,
  depth: 24,
};

// Stored catalog counts that must NOT decide the face: the old 0/0 on O339624,
// the 3 drawers it will have after SQL 0319, and a wrong 4/2.
const STORED_COUNTS = [
  { numberOfDoors: 0, numberOfDrawers: 0 },
  { numberOfDoors: 2, numberOfDrawers: 3 },
  { numberOfDoors: 4, numberOfDrawers: 2 },
];

const CASES = [
  { ovenType: "single" as const, drawers: 3, ovens: 1 },
  { ovenType: "double" as const, drawers: 1, ovens: 2 },
  { ovenType: null, drawers: 3, ovens: 1 }, // not chosen yet: single
];

describe("shared oven rule", () => {
  it.each(CASES)("ovenType $ovenType → 2 doors, $drawers drawers, whatever the catalog row says", ({ ovenType, drawers, ovens }) => {
    for (const stored of STORED_COUNTS) {
      expect(ovenCabinetFaceCounts({ ...O339624, ...stored, ovenType })).toMatchObject({ doors: 2, drawers, ovenCount: ovens, usesSourceDrawerLayout: false });
    }
  });

  it("reads double from the description only when nothing was chosen", () => {
    expect(resolvedOvenCabinetType({ ovenType: null, description: '30" Tall Double Oven Cabinet with One Drawer' })).toBe("double");
    expect(resolvedOvenCabinetType({ ovenType: null, description: O339624.description })).toBe("single");
    expect(resolvedOvenCabinetType({ ovenType: "single", description: '30" Tall Double Oven Cabinet' })).toBe("single");
  });

  it("keeps a distributor product's own marked drawer layout (AEF TOS2DB3084, 2 drawers)", () => {
    expect(ovenCabinetFaceCounts({
      ovenType: "single", sourceOvenDrawerLayout: true, drawerLayout: JSON.stringify([{ count: 1 }, { count: 1 }]), numberOfDrawers: 2,
    })).toMatchObject({ doors: 2, drawers: 2, usesSourceDrawerLayout: true });
    // An unmarked saved layout does not override the rule.
    expect(ovenCabinetFaceCounts({
      ovenType: "double", sourceOvenDrawerLayout: null, drawerLayout: JSON.stringify([{ count: 1 }, { count: 1 }, { count: 1 }]), numberOfDrawers: 3,
    })).toMatchObject({ drawers: 1 });
  });
});

describe("3D oven cabinet", () => {
  function fronts(sku: Record<string, unknown>) {
    const root = new THREE.Group();
    addCabinet(root, { distributorSkuId: 1, cabinetId: 1, placementType: "tall", drawerLayout: null, ...sku } as never,
      null, {}, 144, 120, "#d1ba8f", "#ffffff", { doorStyle: "Shaker", doorPanelType: "shaker" });
    const doors: THREE.Mesh[] = []; const drawers: THREE.Mesh[] = []; let ovens = 0;
    root.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.userData.ovenCabinetDoor) doors.push(node);
      if (node.userData.ovenCabinetDrawer) drawers.push(node);
      if (node.userData.ovenCabinetApplianceDoor) ovens++;
    });
    return { doors, drawers, ovens };
  }

  it.each(CASES)("ovenType $ovenType: 2 top doors, $ovens oven(s), $drawers drawers at the bottom", ({ ovenType, drawers, ovens }) => {
    for (const stored of STORED_COUNTS) {
      const face = fronts({ ...O339624, ...stored, ovenType });
      expect(face.doors).toHaveLength(2);
      expect(face.drawers).toHaveLength(drawers);
      expect(face.ovens).toBe(ovens);
      expect(Math.min(...face.doors.map((m) => m.position.y))).toBeGreaterThan(Math.max(...face.drawers.map((m) => m.position.y)));
    }
  });

  it.each([84, 90, 96])("the %i-inch double's two-door bridge is sized the same way as the single's", (height) => {
    const bridge = singleOvenTowerAssembly(height).bridgeHeightIn;
    const single = resolvedThreeDOvenLayout({ ...O339624, height, ovenType: "single" });
    const double = resolvedThreeDOvenLayout({ ...O339624, height, ovenType: "double" });
    expect(single.doorZone).toBeCloseTo(double.doorZone, 9);
    expect(double.doorZone * 12).toBeCloseTo(bridge, 6); // scene units are feet
    expect(double.openingHeight).toBeGreaterThan(single.openingHeight);
  });
});

describe("2D elevation (DoorFront)", () => {
  it.each(CASES)("ovenType $ovenType: 2 doors and $drawers drawers", ({ ovenType, drawers }) => {
    for (const stored of STORED_COUNTS) {
      const markup = renderToStaticMarkup(createElement(DoorFront, {
        kind: "shaker", edge: "#555555", face: "#eeeeee", cabinetType: "oven-tall",
        doors: stored.numberOfDoors, drawers: stored.numberOfDrawers,
        cabinetWidthIn: 33, cabinetHeightIn: 96, ovenType, openingType: "top",
        masterCode: O339624.masterCode, description: O339624.description, ...stored,
      }));
      expect(markup.match(/data-oven-door="true"/g)).toHaveLength(2);
      expect(markup.match(/data-oven-drawer="true"/g)).toHaveLength(drawers);
      expect(markup).toContain(ovenType === "double" ? 'alt="Double oven"' : 'alt="Single oven"');
    }
  });
});

describe("catalog drawing (CabinetDrawing)", () => {
  it.each(CASES)("ovenType $ovenType: 2 doors and $drawers drawers", ({ ovenType, drawers }) => {
    for (const stored of STORED_COUNTS) {
      const markup = renderToStaticMarkup(createElement(CabinetDrawing, { cabinet: { ...O339624, ...stored, ovenType, placementType: "tall" } }));
      expect(markup.match(/data-oven-door="true"/g)).toHaveLength(2);
      expect(markup.match(/data-oven-drawer="true"/g)).toHaveLength(drawers);
    }
  });
});

describe("admin door/drawer diagram (DoorDrawerDiagram)", () => {
  it.each(CASES)("ovenType $ovenType: left and right door and $drawers drawers", ({ ovenType, drawers }) => {
    for (const stored of STORED_COUNTS) {
      const markup = renderToStaticMarkup(createElement(DoorDrawerDiagram, { cabinet: { ...O339624, ...stored, ovenType, placementType: "tall", openingType: "bottom" }, width: 220 }));
      expect(markup).toContain(">Left Door<");
      expect(markup).toContain(">Right Door<");
      expect(markup.match(/>Drawer \d+</g)).toHaveLength(drawers);
    }
  });
});
