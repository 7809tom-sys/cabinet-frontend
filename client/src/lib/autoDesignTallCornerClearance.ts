/**
 * Tom, Dec 21 2026 (Tier 1): "just because someone inadvertently puts the refrigerator ... on the
 * wrong number and put 19 and a half mark, you as an auto designer has to realize ... You gotta be
 * able to open up the refrigerator doors." And: "if you see a person put 19 and a half inches, you
 * could probably assume it meant the other direction." Refrigerators, tall oven cabinets and
 * standard tall pantries never stand in a 90° inside corner where a perpendicular cabinet run
 * meets that corner.
 *
 *  - A 90° inside corner whose adjoining wall carries a base run (24" deep): the fridge body stays
 *    at least 24" + 3" = 27" from the corner, so both doors swing past the perpendicular run.
 *  - A 90° inside corner with a bare adjoining wall: unchanged here; the existing 3" fridge
 *    wall-clearance filler and the door-cabinet-to-wall filler pass keep handling it.
 *  - A tall pantry / oven cabinet at a corner with a base run: 27" when the wall allows, else at
 *    least 24" + 3/4" (doors clear the countertop overhang); bare wall: 3/4" seat, then the
 *    door-cabinet wall filler (3/4", 2", or 3") is cut between the pantry and the wall.
 *
 * A measured refrigerator that breaks a clearance is first tried at the mirrored offset from the
 * opposite end of the same wall (wall length - entered center). Only when that spot is blocked too
 * is it moved to the nearest valid center. Purpose-built corner cabinets are not touched.
 */
import {
  cabinetWall,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
} from "./design";
import {
  AUTO_DESIGN_WALL_LABELS,
  wallLabelToEngineWallId,
  type AutoDesignLayoutType,
  type AutoDesignOriginCorner,
  type AutoDesignRunDirection,
  type WallLabel,
} from "./autoDesignAutoBuild";
import { AUTO_DESIGN_GALLEY_WALLS, AUTO_DESIGN_U_SHAPE_WALLS, autoDesignExcludedEngineWallIds } from "./autoDesignCornerStage";

export const FRIDGE_RUN_CORNER_CLEAR_IN = 27;
export const FRIDGE_BARE_CORNER_CLEAR_IN = 3;
export const TALL_RUN_CORNER_CLEAR_IN = 27;
export const TALL_RUN_CORNER_TIGHT_CLEAR_IN = 24.75;
export const TALL_BARE_CORNER_CLEAR_IN = 0.75;
const EPS = 0.01;

export type CornerEndRule = {
  /** Physical end of the unit's wall. */
  end: "start" | "end";
  joinedWallId: string;
  adjoiningRun: boolean;
  clearIn: number;
};

/** Walls this build fills with cabinet runs, known before the anchors are seated. */
export function plannedAutoDesignRunWallIds(input: {
  layoutType: AutoDesignLayoutType;
  room: RoomData;
  originCorner: AutoDesignOriginCorner;
  runDirection: AutoDesignRunDirection;
  anchorWallIds: readonly string[];
  placed: readonly PlacedCabinet[];
}): string[] {
  const { room } = input;
  const excluded = new Set(autoDesignExcludedEngineWallIds(input.layoutType, room, input.originCorner, input.runDirection));
  const idsOf = (labels: readonly string[]) => labels.flatMap((label) => {
    const wall = wallLabelToEngineWallId(label as WallLabel, room, input.originCorner, input.runDirection);
    return wall ? [wall.engineWallId] : [];
  });
  let ids: string[];
  if (input.layoutType === "galley") ids = idsOf(AUTO_DESIGN_GALLEY_WALLS);
  else if (input.layoutType === "full-room") ids = idsOf(AUTO_DESIGN_WALL_LABELS);
  else if (input.layoutType === "u-shape") ids = [...idsOf(AUTO_DESIGN_U_SHAPE_WALLS), ...input.anchorWallIds];
  else if (input.layoutType === "l-shape") ids = [...idsOf(["Wall 1", "Wall 2"]), ...input.anchorWallIds];
  else ids = [...input.anchorWallIds];
  for (const item of input.placed) {
    if (item.islandFace || item.placement === "wall") continue;
    const wall = cabinetWall(item, room);
    if (wall) ids.push(wall);
  }
  return Array.from(new Set(ids.filter((id) => !excluded.has(id))));
}

/** The 90° inside-corner ends of a wall and the clearance a tall unit needs from each. */
export function tallUnitCornerEnds(input: {
  wallId: string;
  room: RoomData;
  runWallIds: readonly string[];
  placed: readonly PlacedCabinet[];
  kind: "fridge" | "tall";
  /** Tight tall clearance (24 3/4") instead of the preferred 27". */
  tightTall?: boolean;
}): CornerEndRule[] {
  const frame = wallRunFrame(input.wallId, input.room);
  if (!frame || frame.kind === "peninsula") return [];
  const rules: CornerEndRule[] = [];
  for (const end of ["start", "end"] as const) {
    const join = wallRunJoinAt(frame, end, input.room);
    if (!join || Math.abs(join.turnDeg - 90) > 1) continue;
    const joinedWallId = join.frame.id;
    const adjoiningRun = input.runWallIds.includes(joinedWallId) || input.placed.some((item) => (
      !item.islandFace && (item.placement === "base" || item.placement === "tall" || item.placement === "appliance")
      && cabinetWall(item, input.room) === joinedWallId
    ));
    const clearIn = input.kind === "fridge"
      // A bare 90° wall keeps today's placement: the existing 3" wall-clearance filler pass handles it.
      ? (adjoiningRun ? FRIDGE_RUN_CORNER_CLEAR_IN : 0)
      : (adjoiningRun ? (input.tightTall ? TALL_RUN_CORNER_TIGHT_CLEAR_IN : TALL_RUN_CORNER_CLEAR_IN) : TALL_BARE_CORNER_CLEAR_IN);
    rules.push({ end, joinedWallId, adjoiningRun, clearIn });
  }
  return rules;
}

export type LabelSpan = { start: number; end: number };

/** Other floor pieces on the wall, as spans in the label's measurement space (from the labeled start). */
export function obstaclesInLabelSpace(input: {
  wallId: string;
  room: RoomData;
  startCorner: "start" | "end";
  placed: readonly PlacedCabinet[];
  ignoreUids?: ReadonlySet<string>;
}): LabelSpan[] {
  const frame = wallRunFrame(input.wallId, input.room);
  if (!frame) return [];
  const spans: LabelSpan[] = [];
  for (const item of input.placed) {
    if (item.islandFace || item.placement === "wall" || input.ignoreUids?.has(item.uid)) continue;
    if (cabinetWall(item, input.room) !== input.wallId) continue;
    const s = wallRunOffset(item, input.wallId, input.room);
    const e = s + wallRunSpan(item, input.wallId, input.room);
    spans.push(input.startCorner === "start" ? { start: s, end: e } : { start: frame.length - e, end: frame.length - s });
  }
  return spans;
}

export type CornerClearanceResolution =
  | { moved: false; impossible?: false }
  | { moved: true; centerOffsetIn: number; how: "flipped" | "nearest" }
  | { moved: false; impossible: true };

/**
 * Resolve a measured tall unit's center (label space) against the corner clearances at both ends.
 * `ends` are physical ends; they are mapped into label space through startCorner.
 */
export function resolveTallUnitCenter(input: {
  centerOffsetIn: number;
  widthIn: number;
  wallLengthIn: number;
  startCorner: "start" | "end";
  ends: readonly CornerEndRule[];
  obstacles: readonly LabelSpan[];
  /** Extra inches the unit's surround needs beside its body on each side (fridge end panels). */
  surroundIn?: number;
}): CornerClearanceResolution {
  const { widthIn, wallLengthIn } = input;
  const half = widthIn / 2;
  const surround = input.surroundIn ?? 0;
  const labelStartEnd: "start" | "end" = input.startCorner;
  const labelFarEnd: "start" | "end" = input.startCorner === "start" ? "end" : "start";
  const clearAtLabelStart = input.ends.find((rule) => rule.end === labelStartEnd)?.clearIn ?? 0;
  const clearAtLabelEnd = input.ends.find((rule) => rule.end === labelFarEnd)?.clearIn ?? 0;
  const lo = clearAtLabelStart + half;
  const hi = wallLengthIn - clearAtLabelEnd - half;
  const valid = (center: number) => {
    if (center < lo - EPS || center > hi + EPS) return false;
    const s = center - half - surround;
    const e = center + half + surround;
    return !input.obstacles.some((o) => s < o.end - EPS && e > o.start + EPS);
  };
  const cornerOk = (center: number) => center >= lo - EPS && center <= hi + EPS;
  // Only a corner-clearance violation moves the refrigerator; an overlap with another anchor keeps
  // today's behavior (the build reports it).
  if (cornerOk(input.centerOffsetIn)) return { moved: false };
  const flipped = wallLengthIn - input.centerOffsetIn;
  // A flip that lands the fridge body within the 3" wall-clearance distance of a BARE 90° wall end is
  // not accepted: the wall-side passes then pull the fridge to that wall and leave an unfillable gap
  // beside its open-side panel (matrix varied-2: 4.75"). The nearest valid center is used instead.
  const bareEnds = input.ends.filter((rule) => !rule.adjoiningRun);
  const nearBareEnd = (center: number) => bareEnds.some((rule) => {
    const atLabelStart = rule.end === labelStartEnd;
    const distance = atLabelStart ? center - half : wallLengthIn - (center + half);
    return distance < FRIDGE_BARE_CORNER_CLEAR_IN - EPS;
  });
  if (Math.abs(flipped - input.centerOffsetIn) > EPS && valid(flipped) && !nearBareEnd(flipped)) {
    return { moved: true, centerOffsetIn: flipped, how: "flipped" };
  }
  if (lo > hi + EPS) return { moved: false, impossible: true };
  let best: number | null = null;
  const steps = Math.ceil((hi - lo) * 8) + 1;
  for (let i = 0; i <= steps; i += 1) {
    const c = Math.min(hi, Math.round((lo + i / 8) * 8) / 8);
    if (!valid(c)) continue;
    if (best == null || Math.abs(c - input.centerOffsetIn) < Math.abs(best - input.centerOffsetIn) - EPS) best = c;
  }
  if (best == null) return { moved: false, impossible: true };
  return { moved: true, centerOffsetIn: best, how: "nearest" };
}

export function formatCornerInches(value: number): string {
  const rounded = Math.round(value * 8) / 8;
  const whole = Math.floor(rounded);
  const frac = Math.round((rounded - whole) * 8);
  const names = ["", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8"];
  if (frac === 0) return String(whole);
  return whole === 0 ? names[frac]! : whole + " " + names[frac];
}
