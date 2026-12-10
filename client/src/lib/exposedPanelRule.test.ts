import { describe, expect, it } from "vitest";
import {
  EXPOSED_PANEL_THICKNESS_IN,
  exposedPanelFindings,
  exposedPanelRequirements,
  verifyExposedPanelThickness,
} from "./exposedPanelRule";
import { DEFAULT_ROOM, wallPlacementAt, type PlacedCabinet, type RoomData, type WallOpening } from "./design";

function at(width: number, start: number, extra: Partial<PlacedCabinet> = {}): PlacedCabinet {
  const spot = wallPlacementAt(start, width, 24, "top", DEFAULT_ROOM);
  return {
    uid: `c-${start}`,
    cabinetId: 1,
    masterCode: `B${width}`,
    description: `${width} inch base`,
    category: "Base",
    subCategory: "Base",
    placement: "base",
    ...spot,
    width,
    depth: 24,
    height: 34.5,
    numberOfDoors: 1,
    numberOfDrawers: 1,
    ...extra,
  } as PlacedCabinet;
}

describe("rule 10: a 3/4 inch panel on every visible side", () => {
  it("uses 3/4 inch stock", () => {
    expect(EXPOSED_PANEL_THICKNESS_IN).toBe(0.75);
  });

  it("finishes both ends of a run with nothing beside them", () => {
    const cabinet = at(36, 40);
    const requirements = exposedPanelRequirements({ placed: [cabinet], room: DEFAULT_ROOM });
    expect(requirements.map((requirement) => requirement.side).sort()).toEqual(["end", "start"]);
    expect(requirements.every((requirement) => requirement.cabinetUid === cabinet.uid)).toBe(true);
  });

  it("does not finish a side covered by a same-depth cabinet", () => {
    const left = at(24, 0);
    const right = at(24, 24, { uid: "c-right" });
    const requirements = exposedPanelRequirements({ placed: [left, right], room: DEFAULT_ROOM });
    // The shared seam is covered, and the start sits against the perpendicular wall.
    // Only the open end, out in the run, needs a panel.
    expect(requirements).toHaveLength(1);
    expect(requirements[0]).toMatchObject({ cabinetUid: "c-right", side: "end", atIn: 48, reason: "open end of the run" });
  });

  it("does not stock a side twice when the build already added the panel", () => {
    const cabinet = at(24, 0);
    const panel = {
      ...at(0.75, 0, {
        uid: "panel-1",
        masterCode: "REPV2496",
        category: "Panel",
        subCategory: "End Panel",
        description: '24" x 96" Refrigerator End Panel',
        width: 0.75,
        depth: 24,
        autoPlacedForUid: cabinet.uid,
        autoPlacedSide: "start" as const,
        autoPlacedReason: "run end",
      }),
    } as PlacedCabinet;
    const requirements = exposedPanelRequirements({ placed: [cabinet, panel], room: DEFAULT_ROOM });
    expect(requirements.some((requirement) => requirement.cabinetUid === cabinet.uid && requirement.side === "start")).toBe(false);
  });

  it("does not finish a side within a filler seam of the perpendicular wall", () => {
    const room: RoomData = { ...DEFAULT_ROOM, width: 120, depth: 144 };
    const endAgainstWall = at(18, 96, { uid: "end-wall", masterCode: "W1830", placement: "wall", depth: 12, height: 30, mountBottom: 54 });
    // 120 - (96 + 18) = 6 inches to the wall that closes this run.
    const startAgainstWall = at(21, 4, { uid: "start-wall", masterCode: "W2130", placement: "wall", depth: 12, height: 30, mountBottom: 54 });
    const requirements = exposedPanelRequirements({ placed: [endAgainstWall, startAgainstWall], room });
    expect(requirements.some((requirement) => requirement.cabinetUid === "end-wall" && requirement.side === "end")).toBe(false);
    expect(requirements.some((requirement) => requirement.cabinetUid === "start-wall" && requirement.side === "start")).toBe(false);
    expect(requirements.some((requirement) => requirement.cabinetUid === "end-wall" && requirement.side === "start")).toBe(true);
    expect(requirements.some((requirement) => requirement.cabinetUid === "start-wall" && requirement.side === "end")).toBe(true);
  });

  it("keeps a side visible when a doorway, not a wall, follows it", () => {
    const cabinet = at(24, 116, { masterCode: "B24" });
    const door: WallOpening = { uid: "door", kind: "door", side: "top", offset: 116, width: 28, sill: 0, height: 80, label: "Door" };
    const requirements = exposedPanelRequirements({ placed: [cabinet], room: DEFAULT_ROOM, openings: [door] });
    expect(requirements.some((requirement) => requirement.side === "end" && requirement.reason === "open end of the run")).toBe(true);
  });

  it("does not finish a side butted to a cabinet, a tall unit, an appliance, or a panel", () => {
    const wall = at(30, 40, { uid: "wall", masterCode: "W3030", placement: "wall", depth: 12, height: 30, mountBottom: 54 });
    const panel = at(0.75, 37.75, {
      uid: "panel",
      masterCode: "DP1230",
      description: "Decorative End Panel",
      category: "Panel",
      subCategory: "End Panel",
      placement: "wall",
      depth: 12,
      height: 30,
      mountBottom: 54,
    });
    const base = at(24, 40, { uid: "base", masterCode: "B24" });
    const dishwasher = at(24, 64, {
      uid: "dw",
      masterCode: "DW-24",
      placement: "appliance",
      description: "Dishwasher",
      height: 34.5,
    });
    const tall = at(24, 10, {
      uid: "tall",
      masterCode: "T2484",
      placement: "tall",
      height: 84,
      depth: 24,
      mountBottom: 0,
    });
    const besideTall = at(18, 34, { uid: "beside-tall", masterCode: "B18" });
    const requirements = exposedPanelRequirements({
      placed: [wall, panel, base, dishwasher, tall, besideTall],
      room: DEFAULT_ROOM,
    });
    expect(requirements.some((requirement) => requirement.cabinetUid === "wall" && requirement.side === "start")).toBe(false);
    expect(requirements.some((requirement) => requirement.cabinetUid === "base" && requirement.side === "end")).toBe(false);
    expect(requirements.some((requirement) => requirement.cabinetUid === "beside-tall" && requirement.side === "start")).toBe(false);
    expect(requirements.some((requirement) => requirement.cabinetUid === "wall" && requirement.side === "end")).toBe(true);
  });

  it("does not finish a wall-cabinet side that meets the perpendicular run's cabinet", () => {
    const onLeft = {
      ...at(24, 0, { uid: "left-upper", masterCode: "W2430", placement: "wall", depth: 12, height: 30, mountBottom: 54 }),
      ...wallPlacementAt(0, 24, 12, "left", DEFAULT_ROOM),
      wallId: "left",
      depth: 12,
    } as PlacedCabinet;
    const flank = at(9, 12, {
      uid: "flank",
      masterCode: "W0930",
      placement: "wall",
      depth: 12,
      height: 30,
      mountBottom: 54,
    });
    const requirements = exposedPanelRequirements({ placed: [onLeft, flank], room: DEFAULT_ROOM });
    expect(requirements.some((requirement) => requirement.cabinetUid === "flank" && requirement.side === "start")).toBe(false);
    expect(requirements.some((requirement) => requirement.cabinetUid === "left-upper" && requirement.side === "start")).toBe(false);
  });

  it("still finishes a peninsula end and an end open to a walkway", () => {
    const open = at(24, 48);
    const peninsulaRoom: RoomData = {
      ...DEFAULT_ROOM,
      peninsulaRuns: [{
        id: "peninsula-90-right",
        parentWall: "top",
        startOffset: 48,
        turn: 90,
        direction: "right",
        length: 96,
        height: 34.5,
        label: "Peninsula",
      }],
    };
    const spot = wallPlacementAt(60, 24, 24, "peninsula-90-right", peninsulaRoom);
    const peninsulaEnd = {
      ...at(24, 60, { uid: "peninsula-base", masterCode: "B24" }),
      ...spot,
      wallId: spot.wallId ?? "peninsula-90-right",
    } as PlacedCabinet;
    const openRequirements = exposedPanelRequirements({ placed: [open], room: DEFAULT_ROOM });
    expect(openRequirements.map((requirement) => requirement.side).sort()).toEqual(["end", "start"]);
    const peninsulaRequirements = exposedPanelRequirements({ placed: [peninsulaEnd], room: peninsulaRoom });
    expect(peninsulaRequirements.map((requirement) => requirement.side).sort()).toEqual(["end", "start"]);
    expect(peninsulaRequirements.every((requirement) => requirement.reason === "open end of the run")).toBe(true);
  });

  it("names a side that could not be finished", () => {
    const requirements = exposedPanelRequirements({ placed: [at(24, 0)], room: DEFAULT_ROOM });
    const findings = exposedPanelFindings(requirements, new Set());
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]!.ruleId).toBe("exposed-panel-three-quarter");
    expect(findings[0]!.severity).toBe("warning");
  });

  it("accepts 3/4 panels and rejects other thicknesses", () => {
    const panel = (uid: string, width: number): PlacedCabinet => at(width, 0, {
      uid,
      masterCode: "REPV2496",
      category: "Panel",
      subCategory: "End Panel",
      description: '24" x 96" Refrigerator End Panel',
      width,
      autoPlacedReason: "run end",
    }) as PlacedCabinet;
    expect(verifyExposedPanelThickness([panel("good", 0.75)]).ok).toBe(true);
    const thin = verifyExposedPanelThickness([panel("thin", 0.5)]);
    expect(thin.ok).toBe(false);
    expect(thin.tooThin).toHaveLength(1);
    const thick = verifyExposedPanelThickness([panel("thick", 1.5)]);
    expect(thick.tooThick).toHaveLength(1);
  });
});
