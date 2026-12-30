import { describe, expect, it } from "vitest";
import type { PlacedCabinet } from "@/lib/design";
import { buildDesignerRefaceWalls, storeRefaceFronts, withRefaceFronts } from "@/lib/designerReface";
import { frontBoxes, frontNames, frontProblem, setFrontCounts } from "@/lib/refaceFronts";

const room = { width: 144, depth: 120, ceilingHeight: 96 };
const cabinet = (uid: string, masterCode: string, wallOffset: number, width: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet => ({
  uid, cabinetId: 1, masterCode, description: masterCode, category: "Cabinet", subCategory: null, placement: "base", x: wallOffset, y: 0,
  width, depth: 24, height: 34.5, rotation: 0, wallId: "top", wallOffset, numberOfDoors: width >= 24 ? 2 : 1, numberOfDrawers: 1, ...extra,
} as PlacedCabinet);
const kitchen = () => [
  cabinet("a", "B18", 0, 18), cabinet("b", "3DB24", 18, 24, { numberOfDoors: 0, numberOfDrawers: 3 }),
  cabinet("c", "RANGE-30", 42, 30, { placement: "appliance" }), cabinet("d", "W3630", 72, 36, { placement: "wall", height: 30, depth: 12, numberOfDrawers: 0 }),
];
const kinds = (fronts: readonly { kind: string }[]) => fronts.map((front) => (front.kind === "door" ? "door" : "drawer"));

describe("Reface in the Designer", () => {
  it("leaves a blank, red space for every door and drawer, and none for the range", () => {
    const [wall] = buildDesignerRefaceWalls(withRefaceFronts(kitchen()), room as never);
    expect(wall!.items.map((item) => [item.label, kinds(item.fronts)])).toEqual([
      ["B18", ["drawer", "door"]], ["3DB24", ["drawer", "drawer", "drawer"]], ["W3630", ["door", "door"]],
    ]);
    expect(wall!.items.flatMap((item) => item.fronts).every((front) => front.widthText === "" && !front.tapeConfirmed)).toBe(true);
  });
  it("counts the fronts on cabinets that Flip placed, and a sink base's false front", () => {
    const flip = [cabinet("s", "SB36", 0, 36, { cabinetId: 0, numberOfDoors: 2, numberOfDrawers: 0 }), cabinet("t", "B24", 36, 24, { cabinetId: 0, numberOfDrawers: 0 })];
    expect(buildDesignerRefaceWalls(flip, room as never)[0]!.items.map((item) => kinds(item.fronts))).toEqual([["drawer", "door", "door"], ["drawer", "door", "door"]]);
  });
  it("keeps the sizes with the design, and starts blank for a copied or swapped cabinet", () => {
    const sized = withRefaceFronts(kitchen()).map((item) => (item.uid === "a" ? storeRefaceFronts(item, item.refaceFronts!.map((front) => ({ ...front, widthText: "17 1/2", heightText: "6", tapeConfirmed: true }))) : item));
    const loaded = JSON.parse(JSON.stringify(sized)) as PlacedCabinet[];
    expect(withRefaceFronts(loaded)).toBe(loaded);
    expect(buildDesignerRefaceWalls(loaded, room as never)[0]!.items[0]!.fronts[0]).toMatchObject({ widthText: "17 1/2", tapeConfirmed: true });
    const changed = withRefaceFronts([{ ...loaded[0]!, uid: "copy" }, { ...loaded[0]!, masterCode: "B21", width: 21 }]);
    expect(changed.every((item) => item.refaceFronts!.every((front) => front.widthText === ""))).toBe(true);
  });
  it("draws walls the way a person standing in the room sees them", () => {
    const left = [cabinet("x", "B18", 0, 18, { wallId: "left", x: 0, y: 0, rotation: 270 }), cabinet("y", "B24", 18, 24, { wallId: "left", x: 0, y: 18, rotation: 270 })];
    const [wall] = buildDesignerRefaceWalls(left, room as never);
    expect(wall!.items.map((item) => item.leftText)).toEqual(["102", "78"]);
  });
});

describe("door and drawer fronts", () => {
  const box = { left: 0, bottom: 0, width: 36, height: 34.5 };
  it("names and places two drawers over two doors", () => {
    const fronts = setFrontCounts([], 2, 2);
    const boxes = frontBoxes({ kind: "base_cabinet", bbox: null, fronts }, box);
    expect(frontNames(fronts, boxes)).toEqual(["Left drawer", "Right drawer", "Left door", "Right door"]);
    expect(boxes.map((front) => front.width)).toEqual([18, 18, 18, 18]);
  });
  it("names a stack of three drawers", () => {
    const fronts = setFrontCounts([], 3, 0);
    expect(frontNames(fronts, frontBoxes({ kind: "base_cabinet", bbox: null, fronts }, box))).toEqual(["Top drawer", "Middle drawer", "Bottom drawer"]);
  });
  it("switches a B36 from two drawers to one and keeps what was typed", () => {
    const fronts = setFrontCounts([], 2, 2).map((front, index) => ({ ...front, widthText: String(index + 10) }));
    expect(setFrontCounts(fronts, 1, 2).map((front) => front.widthText)).toEqual(["10", "12", "13"]);
  });
  it("catches a door bigger than its cabinet", () => {
    expect(frontProblem({ widthText: "71 1/2", heightText: "23" }, { width: 36, height: 34.5 })).toContain("wider than the cabinet");
    expect(frontProblem({ widthText: "17 1/2", heightText: "" }, { width: 36, height: 34.5 })).toContain("Type its width and height");
    expect(frontProblem({ widthText: "17 1/2", heightText: "23" }, { width: 36, height: 34.5 })).toBeNull();
  });
});
