import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");
const translations = readFileSync(new URL("../lib/i18n/site.ts", import.meta.url), "utf8");

describe("Design Tool Drop to countertop", () => {
  it("uses the authoritative countertop height, ceiling, collision, warning, and exact-UID commit paths", () => {
    const start = source.indexOf("const dropToCountertop = useCallback");
    const end = source.indexOf("// Remove ONE instance", start);
    expect(start).toBeGreaterThan(-1);
    const callback = source.slice(start, end);
    expect(callback).toContain("placedRef.current");
	    expect(callback).toContain("countertopMountedCabinet(current)");
	    expect(callback).toContain("wallCabinetVerticalMoveLimit(candidate, room)");
	    expect(callback).toContain("STD.COUNTERTOP_HEIGHT + elevationBox(candidate, room).height");
	    expect(callback).toContain("shouldBlockPlacementCollision(candidate, peers, customPlacementMode, room)");
    expect(callback).toContain("wallCabinetPlacementReason(candidate, room, peers, openings)");
    expect(callback).toContain("commitThreeDCabinetCandidate(currentPlaced, uid, candidate)");
    expect(callback).toContain("placedRef.current = nextPlaced");
    expect(callback).toContain("setPlaced(nextPlaced)");
  });

  it("places Drop to countertop immediately beside Drop to floor in the right-edge stack, and keeps the phone mount card", () => {
    const stack = source.slice(source.indexOf("const canDropSelectedWallCabinet"), source.indexOf("const threeDFloatingQuickActions"));
    expect(stack).toContain("<CanvasStackExtras");
    expect(stack).toContain('selectedCab.placement === "wall" && !isClosetPart(selectedCab.masterCode)');
    expect(stack).toContain('dropDisabledTitle={selectedCab ? "Select a wall cabinet to drop it onto the countertop or the floor" : "Select a wall cabinet first"}');
    expect(stack.indexOf("onDropToCountertop={() => { if (selectedCab) dropToCountertop(selectedCab.uid); }}")).toBeGreaterThan(-1);
    expect(stack.indexOf("onDropToFloor={() => { if (selectedCab) dropToFloor(selectedCab.uid); }}")).toBeGreaterThan(stack.indexOf("onDropToCountertop={() => { if (selectedCab) dropToCountertop(selectedCab.uid); }}"));
    expect(source).toContain("extra={canvasStackExtras}");

    // The desktop selection strip was a horizontal pair of the same actions.
    const contextualStart = source.indexOf("{/* Contextual row:");
    const contextualEnd = source.indexOf("{canShowCompactMoveControl", contextualStart);
    expect(source.slice(contextualStart, contextualEnd)).not.toContain("<SelectedCabinetDropActions");

    // A phone in plan view has no right-edge column, so the mount card keeps the touch pair.
    const mobileStart = source.indexOf('{selectedCab.placement === "wall" && (');
    expect(mobileStart).toBeGreaterThan(-1);
    const mobileEnd = source.indexOf("{isBlindCorner", mobileStart);
    const mobile = source.slice(mobileStart, mobileEnd);
    expect(mobile).toContain("<SelectedCabinetDropActions");
    expect(mobile).toContain('!isClosetPart(selectedCab.masterCode) && <SelectedCabinetDropActions');
    expect(mobile).toContain("touch");
    expect(mobile.indexOf("onDropToCountertop={() => dropToCountertop(selectedCab.uid)}")).toBeGreaterThan(-1);
    expect(mobile.indexOf("onDropToFloor={() => dropToFloor(selectedCab.uid)}")).toBeGreaterThan(mobile.indexOf("onDropToCountertop={() => dropToCountertop(selectedCab.uid)}"));
  });

  it("provides the countertop action label, title, lock message, and success message in every supported locale", () => {
    for (const key of ["dt_t_unlock_drop_countertop", "dt_cx_drop_countertop", "dt_cx_drop_to_countertop", "dt_toast_dropped_countertop"]) {
      expect(translations.split(`${key}:`).length - 1).toBe(3);
    }
  });
});
