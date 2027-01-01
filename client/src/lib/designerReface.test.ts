import { describe, expect, it } from "vitest";
import type { PlacedCabinet } from "@/lib/design";
import { applyRefaceFronts, buildDesignerRefaceWalls, refaceCutListCsv, refaceFrontsFor, refaceProgress, storeRefaceFronts, withRefaceFronts } from "@/lib/designerReface";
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

describe("matching sizes", () => {
  const check = (placed: PlacedCabinet[], uid: string, at: number, widthText: string, heightText: string) =>
    applyRefaceFronts(placed, uid, refaceFrontsFor(placed.find((item) => item.uid === uid)!).map((front, index) => (index === at ? { ...front, widthText, heightText, tapeConfirmed: true } : front)));
  const sizes = (placed: PlacedCabinet[], uid: string) => refaceFrontsFor(placed.find((item) => item.uid === uid)!).map((front) => [front.widthText, front.heightText, front.tapeConfirmed]);

  it("fills the width down a drawer stack and leaves the heights and the red", () => {
    const placed = check(withRefaceFronts(kitchen()), "b", 0, "17 1/2", "6");
    expect(sizes(placed, "b")).toEqual([["17 1/2", "6", true], ["17 1/2", "", false], ["17 1/2", "", false]]);
    expect(sizes(placed, "a")).toEqual([["", "", false], ["", "", false]]);
  });
  it("fills both sizes of a pair, and only the door width of the same size cabinet", () => {
    const start = withRefaceFronts([cabinet("low", "B36", 0, 36), cabinet("high", "W3630", 0, 36, { placement: "wall", height: 30, depth: 12, numberOfDrawers: 0 }), cabinet("other", "B30", 36, 30)]);
    const placed = check(start, "low", 2, "17 1/2", "24");
    // Two drawers over two doors: the drawers are left alone.
    expect(sizes(placed, "low")).toEqual([["", "", false], ["", "", false], ["17 1/2", "24", true], ["17 1/2", "24", false]]);
    expect(sizes(placed, "high")).toEqual([["17 1/2", "", false], ["17 1/2", "", false]]);
    expect(sizes(placed, "other").flat().filter(Boolean)).toEqual([]);
  });
  it("follows a correction, but never changes a size the customer typed or checked", () => {
    let placed = check(withRefaceFronts(kitchen()), "b", 0, "17", "6");
    placed = applyRefaceFronts(placed, "b", refaceFrontsFor(placed.find((item) => item.uid === "b")!).map((front, index) => (index === 2 ? { ...front, widthText: "17 1/4" } : front)));
    placed = check(placed, "b", 0, "17 1/2", "6");
    expect(sizes(placed, "b").map(([width]) => width)).toEqual(["17 1/2", "17 1/2", "17 1/4"]);
    const all = [0, 1, 2].reduce((now, at) => check(now, "b", at, "17", "9"), placed);
    expect(sizes(check(all, "b", 0, "16", "9"), "b").map(([width]) => width)).toEqual(["16", "17", "17"]);
  });
  it("gives no cut list until every piece is checked", () => {
    let placed = withRefaceFronts([cabinet("b", "3DB24", 0, 24, { numberOfDoors: 0, numberOfDrawers: 3 })]);
    placed = check(check(placed, "b", 0, "23 1/2", "6"), "b", 1, "23 1/2", "11 1/4");
    expect(refaceProgress(buildDesignerRefaceWalls(placed, room as never))).toEqual({ done: 2, total: 3, ready: false });
    expect(refaceCutListCsv(buildDesignerRefaceWalls(placed, room as never), "MDF")).toBeNull();
    const rows = refaceCutListCsv(buildDesignerRefaceWalls(check(placed, "b", 2, "23 1/2", "11 1/4"), room as never), "MDF")!.split("\r\n");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toContain('"1a","3DB24","Top drawer","Drawer front","23.5","6","1","MDF"');
  });
});
