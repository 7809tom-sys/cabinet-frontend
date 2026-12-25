import live from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { buildAutoDesignPeninsula } from "./autoDesignPeninsula";
import { emptyAutoDesignIntake, intakeMissing } from "./autoDesignFifteenRules";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  cabinetWall,
  placedFootprint,
  removeOverlappingPlacements,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const LIVE: any = live;

function build(intakeExtra: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  const room: any = { width: 144, depth: 168, ceilingHeight: 96 };
  let uid = 0;
  const res: any = runAutoDesignLayout({
    input: {
      layoutType: "u-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 2", centerOffsetIn: 72 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 3", centerOffsetIn: 72 }, refrigerator: null, skipRefrigerator: true,
      dishwasherSide: "right", skipDishwasher: false,
      overRangeAnswer: "microwave-bridge",
      kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
      intake: {
        ...emptyAutoDesignIntake(), construction: "new", preferences: ["dishwasher"],
        islandOrPeninsula: "peninsula", peninsulaSide: "right", peninsulaFromCornerIn: 96,
        ...intakeExtra,
      },
    },
    room, openings: [],
    baseCatalog: LIVE.base, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
    appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
    refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
    refrigeratorEndPanels: LIVE.surround.endPanels, tallCatalog: LIVE.tall, panelCatalog: LIVE.accessory,
    styleId: 390019, makeUid: () => "ad88-" + (++uid),
    ...extra,
  } as never);
  if (!res.ok) throw new Error(res.message);
  return { res, room: room as RoomData };
}

const isPeninsula = (item: PlacedCabinet) => typeof item.wallId === "string" && item.wallId.startsWith("auto-peninsula");

function onWall(placed: PlacedCabinet[], room: RoomData, wall: string) {
  return placed
    .filter((item) => !isPeninsula(item) && cabinetWall(item, room) === wall)
    .map((item) => {
      const start = wallRunOffset(item, wall, room);
      return { item, start, end: start + wallRunSpan(item, wall, room) };
    });
}

describe("Auto Design right-wall peninsula (Tom, Dec 24 2026)", () => {
  it("attaches to the right wall 96 in from its corner, stops the right wall run at the turn, and keeps 42 in past its end", () => {
    const { res, room } = build({});
    expect(res.peninsula).not.toBeNull();
    expect(res.peninsulaRuns.length).toBeGreaterThan(0);
    const primary = res.peninsulaRuns[0];
    expect(primary.parentWall).toBe("right");
    expect(res.peninsula.parentWall).toBe("right");
    expect(res.peninsula.fromCornerIn).toBe(96);

    // Peninsula cabinets sit on the corner side of the attachment: footprint 96..120 along the right wall.
    const pen = (res.placed as PlacedCabinet[]).filter(isPeninsula);
    expect(pen.length).toBeGreaterThan(0);
    for (const item of pen) {
      expect(item.y).toBeGreaterThanOrEqual(96 - 0.05);
      expect(item.y + placedFootprint(item).d).toBeLessThanOrEqual(120 + 0.05);
      expect(item.x + placedFootprint(item).w).toBeLessThanOrEqual(room.width + 0.05);
    }

    // "Once the peninsula goes, you don't add more cabinets. You're turning and you're leaving it."
    const right = onWall(res.placed, room, "right");
    expect(right.some(({ end }) => end <= 96 + 0.05)).toBe(true);
    const past = right.filter(({ end }) => end > 96 + 0.05);
    expect(past.map(({ item }) => item.masterCode)).toEqual([]);

    // As long as possible while keeping at least 42 in from the peninsula end to the opposite side.
    const endX = Math.min(...pen.map((item) => item.x));
    const oppositeFronts = (res.placed as PlacedCabinet[])
      .filter((item) => !isPeninsula(item) && cabinetWall(item, room) === "left" && item.placement !== "wall")
      .map((item) => item.x + placedFootprint(item).w);
    const opposite = oppositeFronts.length ? Math.max(...oppositeFronts) : 0;
    expect(endX - opposite).toBeGreaterThanOrEqual(42 - 0.05);
    // Maximized: another 3 in would break the 42 in clearance.
    expect(endX - opposite).toBeLessThan(42 + 3 + 0.05);
    expect(res.peninsula.endClearIn).toBeGreaterThanOrEqual(42 - 0.05);
    expect(res.peninsula.lengthIn).toBeGreaterThan(60);

    // Survives the Designer's overlap cleanup once the runs are on the room.
    const roomWithRuns = { ...room, peninsulaRuns: res.peninsulaRuns };
    const cleaned = removeOverlappingPlacements(res.placed, roomWithRuns);
    expect(cleaned.rejected.map((item: PlacedCabinet) => item.masterCode)).toEqual([]);
    expect(cleaned.placed.filter(isPeninsula).length).toBe(pen.length);

    // Stools carry the designer peninsula-stool prefix.
    expect(res.furniture.length).toBeGreaterThan(0);
    for (const stool of res.furniture) expect(stool.uid.startsWith("peninsula-stool:auto-peninsula:")).toBe(true);
  });

  it("left wall pick attaches to the left wall", () => {
    const { res, room } = build({ peninsulaSide: "left", peninsulaWall: "left" });
    expect(res.peninsulaRuns[0].parentWall).toBe("left");
    const pen = (res.placed as PlacedCabinet[]).filter(isPeninsula);
    for (const item of pen) {
      expect(item.y).toBeGreaterThanOrEqual(96 - 0.05);
      expect(item.y + placedFootprint(item).d).toBeLessThanOrEqual(120 + 0.05);
    }
    expect(onWall(res.placed, room, "left").filter(({ end }) => end > 96 + 0.05)).toEqual([]);
    const cleaned = removeOverlappingPlacements(res.placed, { ...room, peninsulaRuns: res.peninsulaRuns });
    expect(cleaned.rejected.length).toBe(0);
  });

  it("does not build a peninsula that cannot keep 42 in, and says why with the measurements", () => {
    const room: any = { width: 96, depth: 144, ceilingHeight: 96 };
    // Opposite left wall cabinets reach 30 in into a 96 in wide room: only 66 - 42 = 24 in is left.
    const opposite = { uid: "opp", cabinetId: 1, masterCode: "B30", placement: "base", wallId: "left", x: 0, y: 60, width: 30, depth: 30, height: 34.5, rotation: 90 } as unknown as PlacedCabinet;
    let uid = 0;
    const built = buildAutoDesignPeninsula({
      request: { side: "right", wall: "right", fromCornerIn: 96 },
      room, placed: [opposite], sinks: [], catalog: LIVE.base, endPanels: [], styleId: null, makeUid: () => "p-" + (++uid),
    });
    expect(built.runs).toEqual([]);
    expect(built.summary).toBeNull();
    expect(built.notes.join(" ")).toMatch(/No peninsula was built on the right wall/);
    expect(built.notes.join(" ")).toMatch(/42" walk space/);
    expect(built.placed).toEqual([opposite]);
  });

  it("legacy callers that only pass peninsula side keep the bottom-wall end attachment", () => {
    const { res } = build({ islandOrPeninsula: "none", peninsulaSide: null, peninsulaFromCornerIn: null }, { peninsula: { side: "right", lengthIn: 60 } });
    expect(res.peninsulaRuns[0].parentWall).toBe("bottom");
    expect(res.peninsula.lengthIn).toBe(60);
  });

  it("intake accepts a top or bottom peninsula wall without a left/right side", () => {
    const intake = { ...emptyAutoDesignIntake(), construction: "new" as const, islandOrPeninsula: "peninsula" as const, peninsulaSide: null, peninsulaWall: "top" as const };
    expect(intakeMissing(intake).some((line) => /peninsula/i.test(line))).toBe(false);
  });

  it("DesignTool wires peninsula runs and stools into the room and keeps Auto Design peninsula cabinets", () => {
    const source = readFileSync(new URL("../pages/DesignTool.tsx", import.meta.url), "utf8");
    expect(source).toContain("peninsulaRuns: [...kept, ...autoDesignPeninsulaRuns]");
    expect(source).toContain("peninsula-stool:auto-peninsula:");
    expect(source).toContain("const keptPeninsula = resolution.rejected.filter");
  });
});
