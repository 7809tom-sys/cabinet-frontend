import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");

describe("Design Tool range hood placement wiring", () => {
  it("resolves a catalog hood against the actual saved range before ordinary wall-run placement", () => {
    const addStart = source.indexOf("const addCabinet = useCallback");
	    const hoodStart = source.indexOf("const rangeHoodPlacement = !requestedIslandFace && isRangeHoodPlacement", addStart);
    const runStart = source.indexOf("const followsCabinetRun", hoodStart);
    const addSource = source.slice(addStart, source.indexOf("const addAppliance", addStart));

    expect(hoodStart).toBeGreaterThan(addStart);
    expect(hoodStart).toBeLessThan(runStart);
    expect(addSource).toContain("resolveRangeHoodPlacement(");
	    expect(addSource).toContain("spot = rangeHoodPlacement.spot");
	    expect(addSource).toContain("mountBottom: rangeHoodPlacement.mountBottom");
	    expect(addSource).toContain("setPlacementWarning(rangeHoodPlacement.message)");
	    expect(addSource).toContain("const rangeHoodConflict = rangeHoodPlacement?.ok && isRangeHoodPlacement(finalCab)");
	    expect(addSource).toContain("cabinetsAboveRangeHood(normalizedPrevious, finalCab, room)");
	    expect(addSource).toContain("rangeHoodClearSpanBlockReason(finalCab, normalizedPrevious, room)");
	  });

	  it("clears a wall cabinet above a range hood instead of leaving the chimney blocked", () => {
	    expect(source).toContain("so the wall above the range hood stays open.");
	    expect(source).toContain("RANGE_HOOD_CLEAR_SPAN_MESSAGE");
	    expect(source).toContain("cabinetsAboveRangeHood(");
	  });

  it("does not announce a successful 3D hood add until the shared placement transaction succeeds", () => {
    const shortcutStart = source.indexOf("const addRangeHoodFromInteractive3d");
    const shortcutEnd = source.indexOf("// ── Ceiling Filler", shortcutStart);
    const shortcutSource = source.slice(shortcutStart, shortcutEnd);

    expect(shortcutSource).toContain("addCabinet(hood, range?.x, range?.y)");
    expect(shortcutSource).not.toContain("Range hood added to the 2D plan above the saved range");
  });

  it("routes true corner catalog items to a clear room or selected peninsula corner instead of a straight wall run", () => {
    const addStart = source.indexOf("const addCabinet = useCallback");
    const addSource = source.slice(addStart, source.indexOf("const addAppliance", addStart));
    expect(addSource).toContain("const requiresRoomCorner");
	  expect(addSource).toContain("requiresRoomCornerPlacement({");
    expect(addSource).toContain("const cornerPreview = {");
    expect(addSource).toContain("peninsulaRunById(room, activeWall)");
    expect(addSource).toContain("nextAvailablePeninsulaCornerPlacement(cornerPreview, activeWall, room, prev)");
    expect(addSource).toContain("nextAvailableRoomCornerPlacement(cornerPreview, activeWall, room, prev)");
    expect(addSource).toContain("The hood and every existing cabinet or part remain protected from overlap.");
  });
});
