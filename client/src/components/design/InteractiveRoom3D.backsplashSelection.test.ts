import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  threeDBacksplashHitFromIntersections,
  threeDBacksplashHitFromObject,
  threeDBacksplashSegmentId,
  threeDTouchTapOpensBacksplash,
} from "./InteractiveRoom3D";

function node(userData: Record<string, unknown>, parent: THREE.Object3D | null = null) {
  const object = new THREE.Object3D();
  object.userData = userData;
  if (parent) parent.add(object);
  return object;
}

const generatedData = {
  measuredBacksplash: true,
  side: "left",
  start: 12,
  end: 90,
  bottom: 36,
  top: 54,
  backsplashSource: "generated",
  backsplashId: "backsplash:generated:left:12:90:36:54",
};

describe("backsplash raycast selection", () => {
  it("reads a generated backsplash and a child of that mesh", () => {
    const plane = node(generatedData);
    const edge = node({ backsplashFinishedEdge: "top" }, plane);
    expect(threeDBacksplashHitFromObject(edge)).toEqual({
      id: generatedData.backsplashId,
      side: "left",
      start: 12,
      end: 90,
      bottom: 36,
      top: 54,
      source: "generated",
    });
  });

  it("reads a manually placed backsplash mesh", () => {
    const manual = node({
      measuredBacksplash: true,
      manualBacksplash: true,
      side: "top",
      start: 0,
      end: 30,
      bottom: 36,
      top: 54,
    });
    expect(threeDBacksplashHitFromObject(manual)?.source).toBe("manual");
    expect(threeDBacksplashHitFromObject(manual)?.id).toBe(threeDBacksplashSegmentId({ side: "top", start: 0, end: 30, bottom: 36, top: 54 }, "manual"));
  });

  it("selects the backsplash when it is the first real hit, including when a wall or counter is closer", () => {
    const wall = node({ roomWall: true, physicalWallSide: "left" });
    const counter = node({ countertop: true });
    const backsplash = node(generatedData);
    const cabinetBehind = node({ placedUid: "cab-1", masterCode: "W3030" });
    expect(threeDBacksplashHitFromIntersections([
      { object: wall },
      { object: counter },
      { object: backsplash },
      { object: cabinetBehind },
    ])?.id).toBe(generatedData.backsplashId);
  });

  it("selects the tile when cabinet edge lines and invisible outlines are in front of it", () => {
    const hiddenOutline = node({ shakerFrameOutline: true, dimensionalCabinetDetail: true, placedUid: "wall-left", masterCode: "W3630" });
    hiddenOutline.visible = false;
    const edge = node({ carcassEdgeLines: true, placedUid: "wall-left", masterCode: "W3630" });
    const plane = node(generatedData);
    const pick = node({ backsplashPick: true }, plane);
    pick.name = "backsplash-pick-box";
    pick.visible = false;
    expect(threeDBacksplashHitFromIntersections([
      { object: hiddenOutline },
      { object: edge },
      { object: pick },
    ])?.id).toBe(generatedData.backsplashId);
  });

  it("leaves a closer cabinet, window, or fixture to its own menu", () => {
    const backsplash = node(generatedData);
    const cabinet = node({ placedUid: "cab-1", masterCode: "B24" });
    const window = node({ openingUid: "window-1", kind: "window", label: "Window" });
    const fixture = node({ furnitureUid: "fix-1", furnitureDefId: "toilet" });
    expect(threeDBacksplashHitFromIntersections([{ object: cabinet }, { object: backsplash }])).toBeNull();
    expect(threeDBacksplashHitFromIntersections([{ object: window }, { object: backsplash }])).toBeNull();
    expect(threeDBacksplashHitFromIntersections([{ object: fixture }, { object: backsplash }])).toBeNull();
    expect(threeDBacksplashHitFromIntersections([{ object: backsplash }, { object: cabinet }])?.side).toBe("left");
  });

  it("opens backsplash attributes from a stationary touch tap and not from a mouse click or a swipe", () => {
    expect(threeDTouchTapOpensBacksplash("touch", 0)).toBe(true);
    expect(threeDTouchTapOpensBacksplash("pen", 5)).toBe(true);
    expect(threeDTouchTapOpensBacksplash("touch", 8)).toBe(false);
    expect(threeDTouchTapOpensBacksplash("mouse", 0)).toBe(false);
  });

  it("wires right-click, double-click, and the pick slab without taking over other context menus", () => {
    const renderer = readFileSync(new URL("./InteractiveRoom3D.tsx", import.meta.url), "utf8");
    const designer = readFileSync(new URL("../../pages/DesignTool.tsx", import.meta.url), "utf8");
    expect(renderer).toContain('pick.name = "backsplash-pick-box"');
    expect(renderer).toContain("if (openBacksplashAtPoint(event.clientX, event.clientY)) return;");
    expect(renderer).toContain("if (openBacksplashAtPoint(event.clientX, event.clientY)) return; if (openDoorAtPoint(event.clientX, event.clientY)) return;");
    expect(renderer).toContain("if (threeDCabinetHitFromObject(object)?.uid) return null;");
    expect(renderer).toContain("onOpenBacksplashEditor?.(hit)");
    expect(designer).toContain("onOpenBacksplashEditor={openBacksplashAttributes}");
    expect(designer).toContain("<BacksplashAttributesDialog");
    expect(designer).toContain("selectedBacksplash");
    expect(designer).toContain("setBacksplashEnabled(false)");
    const menuStart = renderer.indexOf("const openPlacedItemContextMenu");
    const menuEnd = renderer.indexOf("if (!scene.roomShape && !roomOverride)", menuStart);
    const menu = renderer.slice(menuStart, menuEnd);
    expect(menu.indexOf("openBacksplashAtPoint")).toBeLessThan(menu.indexOf("openDoorAtPoint"));
    expect(menu).toContain("onOpenWindowEditor(openingSelection.uid)");
    expect(menu).toContain("setPlacedItemMenu({ x: event.clientX, y: event.clientY, uid: selection.uid");
  });
});
