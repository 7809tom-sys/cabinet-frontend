
import live from "./__fixtures__/aeroSolsticeLive390019.json";
import { runAutoDesignLayout, mergeAutoDesignRefrigeratorCaps } from "./autoDesignLayout";
import { emptyAutoDesignIntake } from "./autoDesignFifteenRules";
import { appliancesForRoom, applianceAsDesignCabinet, wallRunOffset, wallRunSpan, roomWallRunFrames, removeOverlappingPlacements } from "./design";
import { planAutoDesignIsland, seatAutoDesignIslandRun } from "./autoDesignIsland";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { islandClearanceToWalls } from "./autoDesignIsland";
import { placedFootprint } from "./design";

const LIVE: any = live;
function buildAngled(L: number, C: number) {
const room: any = { width: L, depth: L, ceilingHeight: 96, openWallPath: true,
  vertices: [ {id:"v1",x:0,y:L}, {id:"v2",x:0,y:C}, {id:"v3",x:C,y:0}, {id:"v4",x:L-C,y:0}, {id:"v5",x:L,y:C}, {id:"v6",x:L,y:L} ],
  customWalls: [
    {id:"left", label:"Wall 1", startVertexId:"v1", endVertexId:"v2"},
    {id:"angL", label:"Wall 2", startVertexId:"v2", endVertexId:"v3", lockedAngle:45},
    {id:"back", label:"Wall 3", startVertexId:"v3", endVertexId:"v4"},
    {id:"angR", label:"Wall 4", startVertexId:"v4", endVertexId:"v5", lockedAngle:45},
    {id:"right", label:(process.env.RL ?? "Wall 5"), startVertexId:"v5", endVertexId:"v6"},
  ] };
const tallPick = process.env.TALL ?? "U248424";
const t = LIVE.tall.find((r:any)=>r.masterCode.startsWith(tallPick)) ?? LIVE.tall[0];
let uid = 0;
const res: any = runAutoDesignLayout({
  input: { layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
    sink: { wallLabel: "Wall 1", centerOffsetIn: Number(process.env.SINK ?? 78) }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
    stove: process.env.STOVE ? { wallLabel: "Wall 3", centerOffsetIn: 60 } : null, skipStove: !process.env.STOVE,
    refrigerator: { wallLabel: "Wall 5", centerOffsetIn: Number(process.env.FR ?? (L - C - 24)) }, refrigeratorWidthIn: 36,
    dishwasherSide: "right", skipDishwasher: process.env.DW ? false : true,
    tallCabinets: [{ cabinetId: t.id, masterCode: t.masterCode }], overRangeAnswer: "microwave-bridge",
    kitchenUsage: { uses: [], skipped: true, acceptedSuggestionIds: [] },
    intake: { ...emptyAutoDesignIntake(), construction: "new", preferences: ["dishwasher"], islandOrPeninsula: "island" } },
  room, openings: [{ uid:"w", kind:"window", label:"Window 36\"", side:(process.env.WS ?? "left") as any, offset: 40, width: 36, height: 42, sill: 42 }],
  baseCatalog: LIVE.base, wallCatalog: LIVE.wall, fillers: LIVE.accessory,
  appliancePalette: appliancesForRoom("kitchen" as never).map(applianceAsDesignCabinet),
  refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(LIVE.wall, LIVE.surround.deepAbove),
  refrigeratorEndPanels: LIVE.surround.endPanels, tallCatalog: LIVE.tall, panelCatalog: LIVE.accessory,
  styleId: 390019, makeUid: () => "ad54-" + (++uid) } as never);
if (!res.ok) throw new Error(res.message);
console.log("tall pick", t.masterCode);
{
const byId = new Map(room.vertices.map((v:any)=>[v.id,v]));
const segs = room.customWalls.map((w:any)=>{const a:any=byId.get(w.startVertexId),b:any=byId.get(w.endVertexId);return {x1:a.x,y1:a.y,x2:b.x,y2:b.y};});
const widths = LIVE.base.flatMap((r:any)=>{const w=Number(r.width);return r.placement==="base"&&w>0?[w]:[];});
const plan: any = planAutoDesignIsland({ roomWidthIn: room.width, roomDepthIn: room.depth, perimeterDepthIn: 24, selectedRunWidthsIn: widths, wallSegmentsIn: segs });
if (plan.ok) { const seat = seatAutoDesignIslandRun({ plan, pool: LIVE.base, makeUid: () => "isl-" + (++uid) } as never); const cleaned = removeOverlappingPlacements([...res.placed, ...seat.cabinets] as any, room); const ids = new Set(seat.cabinets.map((c:any)=>c.uid)); console.log("ISLANDCLEAN", JSON.stringify(plan.zone), "seated", seat.cabinets.length, "island kept", cleaned.placed.filter((p:any)=>ids.has(p.uid)).length, "rejected", cleaned.rejected.map((p:any)=>p.masterCode+(p.islandFace?"(island)":"")).join(",")); res.placed = cleaned.placed.filter((p:any)=>!ids.has(p.uid)); } else console.log("ISLAND refused", plan.reason);
}
  const byId2 = new Map(room.vertices.map((v:any)=>[v.id,v]));
  const segsAll = room.customWalls.map((w:any)=>{const a:any=byId2.get(w.startVertexId),b:any=byId2.get(w.endVertexId);return {x1:a.x,y1:a.y,x2:b.x,y2:b.y};});
  const widthsAll = LIVE.base.flatMap((r:any)=>{const w=Number(r.width);return r.placement==="base"&&w>0?[w]:[];});
  return { res, room, segs: segsAll, widths: widthsAll };
}

function rectGap(a: any, b: any) {
  const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w));
  const dy = Math.max(0, a.y - (b.y + b.d), b.y - (a.y + a.d));
  return Math.hypot(dx, dy);
}

describe("Auto Design island shifts or shortens to fit angled rooms (Tom, Dec 19 2026)", () => {
  it("144 in angled room with 60 in corner cuts: the centred island is blocked, the fitted island keeps 42 in to every wall", () => {
    const L = 144, C = 60;
    const segs = [{x1:0,y1:L,x2:0,y2:C},{x1:0,y1:C,x2:C,y2:0},{x1:C,y1:0,x2:L-C,y2:0},{x1:L-C,y1:0,x2:L,y2:C},{x1:L,y1:C,x2:L,y2:L}];
    const plan: any = planAutoDesignIsland({ roomWidthIn: L, roomDepthIn: L, perimeterDepthIn: 24, selectedRunWidthsIn: [9,12,15,18,21,24,27,30,33,36,42], wallSegmentsIn: segs });
    expect(plan.ok).toBe(true);
    const centred = { x: (L - plan.zone.width) / 2, y: 66, width: plan.zone.width, depth: plan.zone.depth + 1.5 };
    expect(islandClearanceToWalls(centred, segs)).toBeLessThan(42);
    expect(plan.zone.width).toBeGreaterThanOrEqual(48);
    expect(islandClearanceToWalls({ ...plan.zone, depth: plan.zone.depth + 1.5 }, segs)).toBeGreaterThanOrEqual(42 - 0.001);
    expect(plan.zone.y).toBeGreaterThan(66); // moved away from the angled corners at the back
  });

  it("built angled 144 in room: island and every perimeter cabinet survive removeOverlappingPlacements", () => {
    const { res, room, segs, widths } = buildAngled(144, 36);
    const plan: any = planAutoDesignIsland({ roomWidthIn: room.width, roomDepthIn: room.depth, perimeterDepthIn: 24, selectedRunWidthsIn: widths, wallSegmentsIn: segs });
    expect(plan.ok).toBe(true);
    let n = 0;
    const seat: any = seatAutoDesignIslandRun({ plan, pool: LIVE.base, makeUid: () => "isl-" + (++n) } as never);
    expect(seat.cabinets.length).toBeGreaterThan(0);
    const before = removeOverlappingPlacements([...res.placed] as any, room);
    const after = removeOverlappingPlacements([...res.placed, ...seat.cabinets] as any, room);
    const keptAfter = new Set(after.placed.map((p: any) => p.uid));
    for (const p of before.placed) expect(keptAfter.has(p.uid), p.masterCode + "@" + p.wallId).toBe(true);
    for (const c of seat.cabinets) expect(keptAfter.has(c.uid), c.masterCode).toBe(true);
    expect(islandClearanceToWalls({ ...plan.zone, depth: plan.zone.depth + 1.5 }, segs)).toBeGreaterThanOrEqual(42 - 0.001);
    const box = { x: plan.zone.x, y: plan.zone.y, w: plan.zone.width, d: plan.zone.depth };
    for (const p of res.placed.filter((p: any) => p.placement !== "wall")) {
      const f = placedFootprint(p);
      expect(rectGap(box, { x: p.x, y: p.y, w: f.w, d: f.d }), p.masterCode).toBeGreaterThan(0);
    }
  });

  it("a room too small for a 48 in island with 42 in aisles gets no island", () => {
    const plan: any = planAutoDesignIsland({ roomWidthIn: 120, roomDepthIn: 120, perimeterDepthIn: 24, selectedRunWidthsIn: [12,18,24,30,36] });
    expect(plan.ok).toBe(false);
    const L = 132, C = 48;
    const segs = [{x1:0,y1:L,x2:0,y2:0},{x1:0,y1:0,x2:L-C,y2:0},{x1:L-C,y1:0,x2:L,y2:C},{x1:L,y1:C,x2:L,y2:L},{x1:L,y1:L,x2:0,y2:L}];
    const angled: any = planAutoDesignIsland({ roomWidthIn: L, roomDepthIn: L, perimeterDepthIn: 24, selectedRunWidthsIn: [12,18,24,30,36], wallSegmentsIn: segs });
    expect(angled.ok).toBe(false);
  });
});

describe("DesignTool adds an island unless a peninsula was chosen", () => {
  it("gates the island build on islandOrPeninsula !== peninsula", () => {
    const source = readFileSync(new URL("../pages/DesignTool.tsx", import.meta.url), "utf8");
    expect(source).toContain('if (input.intake?.islandOrPeninsula !== "peninsula") {');
    expect(source).not.toContain('if (input.intake?.islandOrPeninsula === "island") {');
    const gate = (choice: string | undefined) => choice !== "peninsula";
    expect(gate(undefined)).toBe(true);
    expect(gate("none")).toBe(true);
    expect(gate("island")).toBe(true);
    expect(gate("peninsula")).toBe(false);
  });
});
