import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROOM,
  countertopSurfacePlanPolygon,
  countertopSurfaces,
  diagonalCornerClipPath,
  diagonalCornerLegDepthInches,
  diagonalCornerLegRatioForPlaced,
  isDiagonalCorner,
  isLCornerCabinet,
  makeSinkForCabinet,
  normalizeSinkFixturesToBases,
  placedCornerGeometryKind,
  type PlacedCabinet,
} from "./design";
import { planCabinetClipPath } from "@/components/design/PlanCanvas";
import { resolveDeckFaucetPlacement } from "./faucetPlacement";

const room = { ...DEFAULT_ROOM, width: 144, depth: 120 };

function cornerSink(partial: Partial<PlacedCabinet> = {}): PlacedCabinet {
  return {
    uid: "csb",
    cabinetId: 36,
    masterCode: "CSB36",
    description: '36" Corner Sink Base',
    placement: "base",
    x: 0,
    y: 0,
    width: 36,
    depth: 36,
    height: 34.5,
    rotation: 0,
    wallId: "top",
    numberOfDoors: 1,
    numberOfDrawers: 0,
    cornerType: "diagonal",
    ...partial,
  } as PlacedCabinet;
}

function frontDirection(planRotation: number) {
  const radians = planRotation * Math.PI / 180;
  // Clockwise plan turn of the unrotated front, which points down the plan (+Y).
  return { x: -Math.sin(radians), y: Math.cos(radians) };
}

describe("diagonal corner sink base angle", () => {
  it("treats CSB and DCSB as diagonal corners, including a CSB row that lost cornerType", () => {
    expect(isDiagonalCorner("CSB36", "Corner Sink Base")).toBe(true);
    expect(isDiagonalCorner("DCSB36")).toBe(true);
    expect(isLCornerCabinet("CSB36", "Corner Sink Base")).toBe(false);
    expect(placedCornerGeometryKind(cornerSink({ cornerType: null }))).toBe("diagonal");
    expect(placedCornerGeometryKind(cornerSink({ masterCode: "DCSB36", description: "Diagonal Corner Sink Base", cornerType: null }))).toBe("diagonal");
  });

  it.each([
    { name: "top-left", x: 0, y: 0, rotation: 0, wallId: "top", normal: { x: Math.SQRT1_2, y: Math.SQRT1_2 } },
    { name: "top-right", x: 108, y: 0, rotation: 90, wallId: "top", normal: { x: -Math.SQRT1_2, y: Math.SQRT1_2 } },
    { name: "bottom-right", x: 108, y: 84, rotation: 180, wallId: "bottom", normal: { x: -Math.SQRT1_2, y: -Math.SQRT1_2 } },
    { name: "bottom-left", x: 0, y: 84, rotation: 270, wallId: "left", normal: { x: Math.SQRT1_2, y: -Math.SQRT1_2 } },
  ])("angles the sink and faucet with the $name diagonal front", ({ x, y, rotation, wallId, normal }) => {
    const cabinet = cornerSink({ x, y, rotation, wallId });
    const sink = makeSinkForCabinet("single", cabinet, room);
    const facing = frontDirection(sink.planRotation ?? 0);
    expect(facing.x).toBeCloseTo(normal.x, 5);
    expect(facing.y).toBeCloseTo(normal.y, 5);
    expect(sink.wallSide).toBe("top");
    expect(sink.planRotation).toBe((rotation + 315) % 360);
    const center = { x: sink.x + sink.width / 2, y: sink.y + sink.depth / 2 };
    const cabinetCenter = { x: x + 18, y: y + 18 };
    // The basin sits toward the diagonal door, not on the square's wall-side center.
    expect((center.x - cabinetCenter.x) * normal.x + (center.y - cabinetCenter.y) * normal.y).toBeGreaterThan(1);
    const faucet = resolveDeckFaucetPlacement({ ...sink, faucet: true }, room);
    expect(faucet.anchored).toBe(false);
    expect(faucet.renderFaucet).toBe(true);
  });

  it.each(["CSB36", "DCSB36"] as const)("draws %s legs 24 inches deep on the floor plan in every corner", (masterCode) => {
    const cabinet = cornerSink({ masterCode, description: masterCode === "DCSB36" ? "Diagonal Corner Sink Base" : "Corner Sink Base", depth: 24 });
    expect(diagonalCornerLegDepthInches(cabinet)).toBe(24);
    expect(diagonalCornerLegRatioForPlaced(cabinet)).toBeCloseTo(24 / 36, 6);
    expect(diagonalCornerClipPath(0, diagonalCornerLegRatioForPlaced(cabinet))).toBe(
      "polygon(0 0, 100% 0, 100% 66.67%, 66.67% 100%, 0 100%)",
    );
    for (const corner of [
      { x: 0, y: 0, rotation: 0, wallId: "top" },
      { x: 108, y: 0, rotation: 90, wallId: "top" },
      { x: 108, y: 84, rotation: 180, wallId: "bottom" },
      { x: 0, y: 84, rotation: 270, wallId: "left" },
    ] as const) {
      const placed = cornerSink({ ...cabinet, ...corner });
      expect(planCabinetClipPath(placed, room)).toBe(
        diagonalCornerClipPath(corner.rotation, 24 / 36),
      );
    }
  });

  it("keeps a 24 inch diagonal wall corner on its 12 inch legs", () => {
    expect(diagonalCornerLegDepthInches({ width: 24, depth: 12, placement: "wall" })).toBe(12);
    expect(diagonalCornerClipPath(0, 0.5)).toBe("polygon(0 0, 100% 0, 100% 50%, 50% 100%, 0 100%)");
  });

  it("leaves a straight sink base square to its wall", () => {
    const straight = {
      uid: "sb36",
      cabinetId: 30,
      masterCode: "SB36",
      description: '36" Sink Base',
      placement: "base",
      x: 48,
      y: 0,
      width: 36,
      depth: 24,
      height: 34.5,
      rotation: 0,
      wallId: "top",
      numberOfDoors: 2,
      numberOfDrawers: 1,
    } as PlacedCabinet;
    const sink = makeSinkForCabinet("single", straight, room);
    expect(sink.planRotation ?? 0).toBe(0);
    expect(sink.wallSide).toBe("top");
    expect(sink.y).toBeGreaterThan(0);
  });

  it("cuts the corner sink countertop to the diagonal instead of a wall rectangle", () => {
    const cabinet = cornerSink();
    const [surface] = countertopSurfaces([cabinet], room);
    expect(surface?.polygon?.length).toBe(5);
    const polygon = countertopSurfacePlanPolygon(surface!);
    const roomCorner = polygon.some((point) => point.x > 34 && point.y > 34);
    expect(roomCorner).toBe(false);
    // The right-hand return now ends 24" out from the top wall, not 18".
    expect(polygon.some((point) => point.x > 30 && point.y > 22 && point.y < 28)).toBe(true);
    expect(polygon.some((point) => point.y > 30 && point.x > 22 && point.x < 28)).toBe(true);
  });

  it("re-seats a saved square sink onto the diagonal", () => {
    const cabinet = cornerSink();
    const stale = {
      uid: "sink-old",
      type: "single" as const,
      x: 5.5,
      y: 5.5,
      width: 25,
      depth: 18,
      faucet: true,
      wallSide: "top" as const,
      planRotation: 0,
      cabinetUid: cabinet.uid,
      sourceWidth: 25,
      sourceDepth: 18,
    };
    const [next] = normalizeSinkFixturesToBases([stale], [cabinet], room);
    expect(next?.planRotation).toBe(315);
    expect(next?.uid).toBe("sink-old");
  });
});
