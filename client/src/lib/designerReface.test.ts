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
  it("fills a typical size in red for every door and drawer, and none for the range", () => {
    const [wall] = buildDesignerRefaceWalls(withRefaceFronts(kitchen()), room as never);
    expect(wall!.items.map((item) => [item.label, kinds(item.fronts)])).toEqual([
      ["B18", ["drawer", "door"]], ["3DB24", ["drawer", "drawer", "drawer"]], ["W3630", ["door", "door"]],
    ]);
    expect(wall!.items.flatMap((item) => item.fronts).every((front) => front.widthText !== "" && front.heightText !== "" && !front.tapeConfirmed)).toBe(true);
    expect(refaceProgress([wall!])).toEqual({ done: 0, total: 7, ready: false });
  });
  it("counts the fronts on cabinets that Flip placed, and a sink base's false front", () => {
    const flip = [cabinet("s", "SB36", 0, 36, { cabinetId: 0, numberOfDoors: 2, numberOfDrawers: 0 }), cabinet("t", "B24", 36, 24, { cabinetId: 0, numberOfDrawers: 0 })];
    expect(buildDesignerRefaceWalls(flip, room as never)[0]!.items.map((item) => kinds(item.fronts))).toEqual([["drawer", "door", "door"], ["drawer", "door", "door"]]);
  });
  it("keeps the sizes with the design, and starts over unconfirmed for a copied or swapped cabinet", () => {
    const sized = withRefaceFronts(kitchen()).map((item) => (item.uid === "a" ? storeRefaceFronts(item, item.refaceFronts!.map((front) => ({ ...front, widthText: "17 1/2", heightText: "6", tapeConfirmed: true }))) : item));
    const loaded = JSON.parse(JSON.stringify(sized)) as PlacedCabinet[];
    expect(withRefaceFronts(loaded)).toBe(loaded);
    expect(buildDesignerRefaceWalls(loaded, room as never)[0]!.items[0]!.fronts[0]).toMatchObject({ widthText: "17 1/2", tapeConfirmed: true });
    const changed = withRefaceFronts([{ ...loaded[0]!, uid: "copy" }, { ...loaded[0]!, masterCode: "B21", width: 21 }]);
    expect(changed.map((item) => item.refaceFronts!.map((front) => [front.widthText, front.tapeConfirmed]))).toEqual([[["17 1/2", false], ["17 1/2", false]], [["20 1/2", false], ["20 1/2", false]]]);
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

  it("fills the width down a drawer stack and leaves the typical heights and the red", () => {
    const placed = check(withRefaceFronts(kitchen()), "b", 0, "17 1/4", "6");
    expect(sizes(placed, "b")).toEqual([["17 1/4", "6", true], ["17 1/4", "11 1/8", false], ["17 1/4", "11 1/8", false]]);
    expect(sizes(placed, "a")).toEqual([["17 1/2", "6 1/4", false], ["17 1/2", "22 1/2", false]]);
  });
  it("fills both sizes of a pair, and only the door width of the same size cabinet", () => {
    const start = withRefaceFronts([cabinet("low", "B36", 0, 36), cabinet("high", "W3630", 0, 36, { placement: "wall", height: 30, depth: 12, numberOfDrawers: 0 }), cabinet("other", "B30", 36, 30)]);
    const placed = check(start, "low", 2, "17 1/2", "24");
    // Two drawers over two doors: the drawers are left alone.
    expect(sizes(placed, "low")).toEqual([["17 3/4", "6 1/4", false], ["17 3/4", "6 1/4", false], ["17 1/2", "24", true], ["17 1/2", "24", false]]);
    expect(sizes(placed, "high")).toEqual([["17 1/2", "29 3/4", false], ["17 1/2", "29 3/4", false]]);
    expect(sizes(placed, "other")).toEqual([["29 1/2", "6 1/4", false], ["14 3/4", "22 1/2", false], ["14 3/4", "22 1/2", false]]);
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

describe("typical sizes", () => {
  const filled = (item: PlacedCabinet) => refaceFrontsFor(item).map((front) => `${front.widthText} x ${front.heightText}`);
  const wall = { placement: "wall" as const, depth: 12, numberOfDrawers: 0 };
  it("matches the US Cabinet Depot spec book", () => {
    expect(filled(cabinet("a", "B42", 0, 42, { numberOfDrawers: 2 }))).toEqual(["20 3/4 x 6 1/4", "20 3/4 x 6 1/4", "20 3/4 x 22 1/2", "20 3/4 x 22 1/2"]);
    expect(filled(cabinet("b", "3DB24", 0, 24, { numberOfDoors: 0, numberOfDrawers: 3 }))).toEqual(["23 1/2 x 6 1/4", "23 1/2 x 11 1/8", "23 1/2 x 11 1/8"]);
    expect(filled(cabinet("c", "W3330", 0, 33, { ...wall, height: 30 }))).toEqual(["16 1/4 x 29 3/4", "16 1/4 x 29 3/4"]);
    expect(filled(cabinet("d", "W-15-30", 0, 15, { ...wall, height: 30 }))).toEqual(["14 1/2 x 29 3/4"]);
    expect(filled(cabinet("e", "W361224", 0, 36, { ...wall, height: 12, depth: 24 }))).toEqual(["17 3/4 x 11 3/4", "17 3/4 x 11 3/4"]);
  });
  it("leaves a piece blank when there is no standard size", () => {
    expect(filled(cabinet("a", "LSB36", 0, 36, { isCornerCabinet: true })).every((size) => size === " x ")).toBe(true);
    expect(filled(cabinet("b", "SB36", 0, 36, { description: "Farm sink base", numberOfDrawers: 0 })).every((size) => size === " x ")).toBe(true);
  });
  it("fills the blank boxes of a design saved earlier and keeps what was typed", () => {
    const old = cabinet("a", "B18", 0, 18);
    const blank = setFrontCounts([], 1, 1).map((front, index) => (index === 1 ? { ...front, widthText: "16" } : front));
    const [item] = withRefaceFronts([storeRefaceFronts(old, blank)]);
    expect(item!.refaceFronts!.map((front) => [front.widthText, front.heightText, front.tapeConfirmed])).toEqual([["17 1/2", "6 1/4", false], ["16", "22 1/2", false]]);
  });
  it("lets a box be emptied while typing, and refills only for a new drawer count", () => {
    const placed = withRefaceFronts([cabinet("a", "B36", 0, 36, { numberOfDrawers: 2 })]);
    const now = refaceFrontsFor(placed[0]!);
    const emptied = applyRefaceFronts(placed, "a", now.map((front, index) => (index === 0 ? { ...front, widthText: "" } : front)));
    expect(emptied[0]!.refaceFronts![0]!.widthText).toBe("");
    const one = applyRefaceFronts(placed, "a", setFrontCounts(now, 1, 2));
    expect(one[0]!.refaceFronts!.map((front) => front.widthText)).toEqual(["35 1/2", "17 3/4", "17 3/4"]);
  });
});
