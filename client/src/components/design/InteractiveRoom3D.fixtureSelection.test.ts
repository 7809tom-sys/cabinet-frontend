import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  threeDFaucetHitFromIntersections,
  threeDFaucetHitFromObject,
  threeDFloorHitFromIntersections,
  threeDSinkHitFromIntersections,
  threeDSinkHitFromObject,
  threeDTouchTapOpensFixture,
} from "./InteractiveRoom3D";

function node(userData: Record<string, unknown>, parent: THREE.Object3D | null = null, name?: string) {
  const object = new THREE.Object3D();
  object.userData = userData;
  if (name) object.name = name;
  if (parent) parent.add(object);
  return object;
}

describe("floor, sink, and faucet raycast selection", () => {
  it("reads a faucet part and does not treat it as the basin", () => {
    const group = node({ sinkFixtureGroup: true, sinkUid: "sink-1" });
    const bowl = node({ sinkBowl: true, sinkUid: "sink-1", fixtureDetail: true }, group);
    const spout = node({ sinkFaucetSpout: true, sinkUid: "sink-1" }, group);
    expect(threeDFaucetHitFromObject(spout)).toEqual({ sinkUid: "sink-1", cabinetUid: null });
    expect(threeDSinkHitFromObject(spout)).toBeNull();
    expect(threeDSinkHitFromObject(bowl)).toEqual({ sinkUid: "sink-1", cabinetUid: null });
  });

  it("lets a closer faucet win and leaves a closer cabinet alone", () => {
    const faucet = node({ sinkFaucet: true, sinkUid: "sink-1" });
    const bowl = node({ sinkBowl: true, sinkUid: "sink-1" });
    const cabinet = node({ placedUid: "cab-1", masterCode: "SB36" });
    expect(threeDFaucetHitFromIntersections([{ object: faucet }, { object: bowl }])?.sinkUid).toBe("sink-1");
    expect(threeDFaucetHitFromIntersections([{ object: cabinet }, { object: faucet }])).toBeNull();
    expect(threeDSinkHitFromIntersections([{ object: faucet }, { object: bowl }])).toBeNull();
    expect(threeDSinkHitFromIntersections([{ object: bowl }, { object: cabinet }])?.sinkUid).toBe("sink-1");
  });

  it("selects the floor only when nothing else is in front of it", () => {
    const floor = node({ roomFloor: true }, null, "flooring-surface");
    const cabinet = node({ placedUid: "cab-1", masterCode: "B24" });
    const underlay = node({ hybridPlanUnderlay: true });
    expect(threeDFloorHitFromIntersections([{ object: floor }])).toBe(true);
    expect(threeDFloorHitFromIntersections([{ object: underlay }, { object: floor }])).toBe(true);
    expect(threeDFloorHitFromIntersections([{ object: cabinet }, { object: floor }])).toBe(false);
    expect(threeDFloorHitFromIntersections([{ object: node({ roomWall: true }) }, { object: floor }])).toBe(false);
  });

  it("opens sink and faucet attributes from a stationary touch tap, not a mouse click", () => {
    expect(threeDTouchTapOpensFixture("touch", 0)).toBe(true);
    expect(threeDTouchTapOpensFixture("pen", 4)).toBe(true);
    expect(threeDTouchTapOpensFixture("touch", 8)).toBe(false);
    expect(threeDTouchTapOpensFixture("mouse", 0)).toBe(false);
  });

  it("wires right-click and double-click without taking a single click on the floor", () => {
    const renderer = readFileSync(new URL("./InteractiveRoom3D.tsx", import.meta.url), "utf8");
    const designer = readFileSync(new URL("../../pages/DesignTool.tsx", import.meta.url), "utf8");
    const plan = readFileSync(new URL("./PlanCanvas.tsx", import.meta.url), "utf8");
    expect(renderer).toContain('floor.name = "flooring-surface"');
    expect(renderer).toContain("if (openFaucetAtPoint(event.clientX, event.clientY)) return;");
    expect(renderer).toContain("if (openSinkAtPoint(event.clientX, event.clientY)) return;");
    expect(renderer).toContain("if (openFlooringAtPoint(event.clientX, event.clientY)) return;");
    expect(renderer).toContain("if (openBacksplashAtPoint(event.clientX, event.clientY)) return; if (openDoorAtPoint(event.clientX, event.clientY)) return;");
    expect(renderer).toContain("if (threeDTouchTapOpensFixture(event.pointerType, travelPx)) onOpenFaucetEditor?.(faucetSelection);");
    expect(renderer).not.toContain("onOpenFlooringEditor?.()");
    const pointerUp = renderer.slice(renderer.indexOf("const handleRoomPointerUp"), renderer.indexOf("const buildQuotePdf"));
    expect(pointerUp).not.toContain("openFlooringAtPoint");
    expect(pointerUp).toContain("onSelectSink?.(sinkSelection)");
    expect(designer).toContain("<FlooringAttributesDialog");
    expect(designer).toContain("<SinkAttributesDialog");
    expect(designer).toContain("<FaucetAttributesDialog");
    expect(designer).toContain('data-testid="desktop-fixture-attributes-trigger"');
    expect(designer).toContain("onOpenFlooringEditor={openFlooringAttributes}");
    expect(plan).toContain("onOpenFlooringAttributes();");
    expect(plan).toContain("onOpenSinkAttributes?.(s.uid)");
    expect(plan).toContain("onOpenFaucetAttributes(s.uid)");
  });
});
