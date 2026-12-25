// @vitest-environment jsdom
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { buildAutoDesignPeninsula } from "./autoDesignPeninsula";
import {
  emptyAutoDesignIntake,
  AUTO_DESIGN_PENINSULA_WALL_CHOICES,
  AUTO_DESIGN_PENINSULA_RAISED_PROMPT,
  recommendedPeninsulaSinkCenterIn,
  peninsulaSinkDishwasherRecommendation,
} from "./autoDesignFifteenRules";
import {
  appliancesForRoom,
  applianceAsDesignCabinet,
  cabinetWall,
  isCornerCabinet,
  placedFootprint,
  removeOverlappingPlacements,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import { AutoDesignIntakeSection } from "@/components/design/AutoDesignIntakeSection";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const LIVE: any = live;
afterEach(cleanup);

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
    styleId: 390019, makeUid: () => "ad90-" + (++uid),
    ...extra,
  } as never);
  if (!res.ok) throw new Error(res.message);
  return { res, room: room as RoomData };
}

const isPeninsula = (item: PlacedCabinet) => typeof item.wallId === "string" && item.wallId.startsWith("auto-peninsula");

describe("AD-90 peninsula fixes and Tom's peninsula rules (Dec 24 2026)", () => {
  it("a) dead-corner guard leaves the wall-end peninsula cabinet on the peninsula (right-wall test passes)", () => {
    const { res, room } = build({});
    const pen = (res.placed as PlacedCabinet[]).filter(isPeninsula);
    expect(pen.length).toBeGreaterThanOrEqual(3);
    for (const item of pen) {
      expect(item.y).toBeGreaterThanOrEqual(96 - 0.05);
      expect(item.y + placedFootprint(item).d).toBeLessThanOrEqual(120 + 0.05);
    }
    expect(res.notes.join(" ")).not.toMatch(/ran into the corner square beside the corner cabinet and became/);
    const cleaned = removeOverlappingPlacements(res.placed, { ...room, peninsulaRuns: res.peninsulaRuns });
    expect(cleaned.rejected.length).toBe(0);
  });

  it("b) peninsula stools sit on the overhang side opposite the cabinet doors/drawers", () => {
    for (const extra of [{}, { peninsulaSide: "left", peninsulaWall: "left" }, { peninsulaSide: null, peninsulaWall: "top", peninsulaFromCornerIn: 90 }, { peninsulaSide: null, peninsulaWall: "bottom", peninsulaFromCornerIn: 90 }]) {
      const { res } = build(extra);
      const run = res.peninsulaRuns[0];
      const pen = (res.placed as PlacedCabinet[]).filter((item: PlacedCabinet) => isPeninsula(item) && item.placement === "base");
      expect(pen.length).toBeGreaterThan(0);
      expect(res.furniture.length).toBeGreaterThan(0);
      // Cabinet front direction from its rotation: 0 faces +y, 90 faces -x, 180 faces -y, 270 faces +x.
      const rot = ((Math.round(pen[0].rotation) % 360) + 360) % 360;
      const front = rot === 0 ? { x: 0, y: 1 } : rot === 90 ? { x: -1, y: 0 } : rot === 180 ? { x: 0, y: -1 } : { x: 1, y: 0 };
      const cabCenter = {
        x: pen.reduce((s: number, p: PlacedCabinet) => s + p.x + placedFootprint(p).w / 2, 0) / pen.length,
        y: pen.reduce((s: number, p: PlacedCabinet) => s + p.y + placedFootprint(p).d / 2, 0) / pen.length,
      };
      for (const stool of res.furniture) {
        const sx = stool.x + 7 - cabCenter.x;
        const sy = stool.y + 7 - cabCenter.y;
        // Stool is on the side opposite the front: projection onto the front direction is negative.
        expect(sx * front.x + sy * front.y).toBeLessThan(0);
      }
      expect(run.countertopSeatingOverhang).toBe(12);
    }
  });

  it("c) the wall-to-peninsula junction starts with a corner base cabinet, straight bases past it", () => {
    const { res } = build({});
    const pen = (res.placed as PlacedCabinet[]).filter(isPeninsula).sort((a, b) => b.x - a.x);
    expect(isCornerCabinet(pen[0].masterCode, pen[0].description ?? undefined, pen[0].cornerType)).toBe(true);
    expect(res.peninsula.cornerSku).toBe(pen[0].masterCode);
    expect(pen[0].x + placedFootprint(pen[0].w ? pen[0] : pen[0]).w).toBeGreaterThan(140);
    for (const item of pen.slice(1)) {
      expect(isCornerCabinet(item.masterCode, item.description ?? undefined, item.cornerType)).toBe(false);
      expect(item.x + placedFootprint(item).w).toBeLessThanOrEqual(pen[0].x + 0.05);
    }
  });

  it("d) peninsula cabinets stand on one side only and the parent wall past the turn stays clear", () => {
    const { res, room } = build({});
    const pen = (res.placed as PlacedCabinet[]).filter(isPeninsula);
    const sides = new Set(pen.map((item) => item.peninsulaSide ?? "left"));
    expect(sides.size).toBe(1);
    for (const item of pen) expect(item.y).toBeLessThan(120 + 0.05);
    const past = (res.placed as PlacedCabinet[]).filter((item) => !isPeninsula(item) && cabinetWall(item, room) === "right")
      .filter((item) => wallRunOffset(item, "right", room) + wallRunSpan(item, "right", room) > 96 + 0.05);
    expect(past).toEqual([]);
    expect(res.peninsula.endClearIn).toBeGreaterThanOrEqual(42 - 0.05);
  });

  it("e) numbered wall labels, the raised question, and the pre-filled editable 54 in sink recommendation", () => {
    expect(AUTO_DESIGN_PENINSULA_WALL_CHOICES.map((c) => c.label)).toEqual(["Wall 1", "Wall 2", "Wall 3", "Wall 4"]);
    expect(AUTO_DESIGN_PENINSULA_WALL_CHOICES.map((c) => c.wall)).toEqual(["top", "right", "bottom", "left"]);
    expect(recommendedPeninsulaSinkCenterIn()).toBe(54);
    expect(36 + 36 / 2).toBe(54);
    expect(peninsulaSinkDishwasherRecommendation("Wall 2")).toMatch(/54" on center \(36" corner \+ 18" half of the sink base\)/);
    expect(AUTO_DESIGN_PENINSULA_RAISED_PROMPT).toBe("Do you want your peninsula raised?");

    const onChange = vi.fn();
    render(createElement(AutoDesignIntakeSection, {
      intake: { ...emptyAutoDesignIntake(), construction: "new", islandOrPeninsula: "peninsula", peninsulaSide: "right", peninsulaWall: "right" },
      onChange,
    } as never));
    const options = screen.getByTestId("intake-peninsula-options");
    expect(options.textContent).not.toMatch(/Back wall|Front wall|Left wall|Right wall|Top wall|Bottom wall/);
    const sinkInput = screen.getByTestId("intake-peninsula-sink-center") as HTMLInputElement;
    expect(sinkInput.value).toBe("54");
    expect(screen.getByTestId("intake-peninsula-sink-recommendation").textContent).toMatch(/Wall 2 peninsula/);
    fireEvent.change(sinkInput, { target: { value: "60" } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ peninsulaSinkCenterIn: 60 }));
    expect(screen.getByText("Do you want your peninsula raised?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ peninsulaRaised: true }));
  });

  it("e2) raised peninsula carries the raised bar top on the run", () => {
    const { res } = build({ peninsulaRaised: true });
    expect(res.peninsulaRuns[0].countertopRaisedBar).toBe(true);
    expect(res.peninsula.raisedBar).toBe(true);
    const plain = build({});
    expect(plain.res.peninsulaRuns[0].countertopRaisedBar).toBeUndefined();
  });

  it("sink base and dishwasher are allowed on the peninsula, past the corner cabinet at the recommended spot", () => {
    const room: any = { width: 144, depth: 168, ceilingHeight: 96 };
    let uid = 0;
    const built = buildAutoDesignPeninsula({
      request: { side: "right", wall: "right", fromCornerIn: 96, appliance: "sink" },
      room, placed: [], sinks: [], catalog: [...LIVE.base, ...appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet).filter((a: any) => a.masterCode === "DW-24")], endPanels: [], styleId: null, makeUid: () => "s-" + (++uid),
    });
    const pen = built.placed.filter(isPeninsula);
    const corner = pen.find((item) => isCornerCabinet(item.masterCode, item.description ?? undefined, item.cornerType));
    const sink = pen.find((item) => /^SB36$/i.test(item.masterCode));
    const dw = pen.find((item) => /^DW/i.test(item.masterCode));
    expect(corner).toBeTruthy();
    expect(sink).toBeTruthy();
    expect(dw).toBeTruthy();
    // Sink starts right past the 36" corner: its center is 54" from the right wall.
    expect(room.width - (sink!.x + placedFootprint(sink!).w / 2)).toBeCloseTo(54, 1);
    expect(sink!.x + placedFootprint(sink!).w).toBeLessThanOrEqual(corner!.x + 0.05);
  });

  it("f) DesignTool clears an existing island when a peninsula is committed", () => {
    const source = readFileSync("client/src/pages/DesignTool.tsx", "utf8");
    const start = source.indexOf('if (input.intake?.islandOrPeninsula !== "peninsula") {');
    const end = source.indexOf("// PENINSULA (Tom, Dec 24 2026)", start);
    const block = source.slice(start, end);
    expect(block).toContain("setIsland(null)");
    expect(block).toContain("isIslandAssemblyMember(item, islandZoneBeforePeninsula");
    expect(block).toContain("setPlaced((current) => (current.some(isIslandPieceForPeninsula)");
  });
});
