import { describe, expect, it } from "vitest";
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { fillersAtOpenRunEnds, removeOpenEndFillers, runEndHasWall } from "./autoDesignOpenEndFillers";
import { matchUpperFillersToBaseFillers } from "./autoDesignUpperFillerMatch";
import { cabinetWall, wallPlacementAt, wallRunOffset, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening } from "./design";

// Tom, Dec 8 2026, 7:52 PM ET (t1171u): "when a cabinet comes to the end of a run and has no wall there should never
// be a filler at the end." Bases and uppers; fillers against a wall, a corner or a tall cabinet stay allowed.
type Pack = { wall: DesignCabinet[] };
const WALL_ROWS = (matrixCatalog as unknown as Record<string, Pack>)["510004"]!.wall;
const WF = { id: 9001, masterCode: "WF330", description: "3 x 30 Wall Filler", category: "Filler", subCategory: "Filler", width: "3", height: "30", depth: "0.75" } as DesignCabinet;
const room = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
const base = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}) => ({
  uid, masterCode: code, description: code, category: "Base", placement: "base", width, depth: 24, height: 34.5, ...wallPlacementAt(start, width, 24, "top", room), ...extra,
}) as PlacedCabinet;
const filler = (uid: string, start: number, width: number, placement: "base" | "wall" = "base") => (placement === "base"
  ? base(uid, `FILL-${width}`, start, width, { category: "Filler", subCategory: "Filler", description: `${width} in filler` })
  : upper(uid, `FILL-${width}`, start, width, { category: "Filler", subCategory: "Filler", description: `${width} in filler` }));
const upper = (uid: string, code: string, start: number, width: number, extra: Partial<PlacedCabinet> = {}) => ({
  uid, masterCode: code, description: code, category: "Wall", placement: "wall", width, depth: 12, height: 30, mountBottom: 54, ...wallPlacementAt(start, width, 12, "top", room), ...extra,
}) as PlacedCabinet;
const hits = (placed: PlacedCabinet[], openings: WallOpening[] = []) => fillersAtOpenRunEnds(placed, room, openings).map((hit) => `${hit.layer}:${hit.filler.uid}:${hit.side}`).sort();

describe("no filler at an open, wall-less run end", () => {
  it("base run that stops short in open floor: the filler past the last cabinet is at an open end and is dropped", () => {
    const placed = [base("a", "B24", 0, 24), base("b", "B24", 24, 24), filler("f", 48, 1.5)];
    expect(hits(placed)).toEqual(["base:f:end"]);
    const result = removeOpenEndFillers({ placed, room });
    expect(result.placed.map((p) => p.uid)).toEqual(["a", "b"]);
    expect(result.findings.map((finding) => finding.code)).toEqual(["open-end-filler-removed"]);
  });

  it("base run that ends at a door: no wall there, so no filler (even a stacked pair)", () => {
    const door = { uid: "d", kind: "door", label: "Door", side: "top", offset: 51, width: 36, height: 80, sill: 0 } as WallOpening;
    const placed = [base("a", "B24", 0, 24), base("b", "B24", 24, 24), filler("f1", 48, 1.5), filler("f2", 49.5, 1.5)];
    expect(hits(placed, [door])).toEqual(["base:f1:end", "base:f2:end"]);
  });

  it("upper run that stops short: the wall filler past the last upper is dropped", () => {
    const placed = [upper("u1", "W2430", 0, 24), upper("u2", "W2430", 24, 24), filler("wf", 48, 2, "wall")];
    expect(hits(placed)).toEqual(["upper:wf:end"]);
  });

  it("allowed: a filler between two cabinets, against the wall at the end of the run, or against a tall cabinet", () => {
    const tall = { uid: "t", masterCode: "U2484", description: "tall utility", category: "Tall", placement: "tall", width: 24, depth: 24, height: 84, ...wallPlacementAt(51, 24, 24, "top", room) } as PlacedCabinet;
    const placed = [
      base("a", "B24", 0, 24), filler("mid", 24, 1.5), base("b", "B24", 25.5, 24), filler("tallside", 49.5, 1.5), tall,
      base("c", "B24", 118.5, 24), filler("wallend", 142.5, 1.5),
      upper("u1", "W2430", 0, 24), filler("wmid", 24, 1.5, "wall"), upper("u2", "W2430", 25.5, 24),
      upper("u3", "W2430", 118.5, 24), filler("wwallend", 142.5, 1.5, "wall"),
    ];
    expect(hits(placed)).toEqual([]);
  });

  it("a peninsula's free end has no wall; its start (on the parent run) does", () => {
    const penRoom = { width: 240, depth: 120, ceilingHeight: 108, peninsulaRuns: [{ id: "pen", parentWall: "top", startOffset: 60, length: 60, cabinetSide: "left" }] } as unknown as RoomData;
    expect(runEndHasWall("pen", "start", penRoom)).toBe(true);
    expect(runEndHasWall("pen", "end", penRoom)).toBe(false);
    // ordinary room walls meet at the corners
    expect(runEndHasWall("top", "start", room)).toBe(true);
    expect(runEndHasWall("top", "end", room)).toBe(true);
  });

  it("matchUpperFillersToBaseFillers never mirrors a base filler that sits at an open end", () => {
    // base: B24 B24 | filler at the open end; uppers run on past it (a W2430 then a W1230 starting after the filler)
    const placed = [base("a", "B24", 0, 24), base("b", "B24", 24, 24), filler("f", 48, 3), upper("u1", "W2430", 0, 24), upper("u2", "W2430", 24, 24), upper("u3", "W1230", 51, 12)];
    let uid = 0;
    const result = matchUpperFillersToBaseFillers({ placed, room, wallIds: ["top"], heightIn: 30, wallCatalog: WALL_ROWS, fillerCatalog: [WF] as never, styleId: 1, makeUid: () => `m-${++uid}` });
    const wallFillers = result.placed.filter((p) => p.placement === "wall" && cabinetWall(p, room) === "top" && /FILL|WF/.test(p.masterCode)).map((p) => wallRunOffset(p, "top", room));
    expect(wallFillers).toEqual([]);
  });
});
