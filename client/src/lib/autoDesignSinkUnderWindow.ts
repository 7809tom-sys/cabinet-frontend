/**
 * Sink centered under a window on its wall (Tom, Dec 1 2026, t1156u/t1157u).
 *
 * Tom's screenshot: an L kitchen with a window on the sink wall, the double-bowl
 * sink off to the left of it and the uppers running across the glass. Auto Design
 * only centered the sink under a drawn window when the sink-window check mark was
 * on (autoDesignLayout `input.sinkWindowCenter`), so without it the window was
 * ignored for the sink. This centers the sink base under the window whenever the
 * slide is clear. The dishwasher beside the sink base travels with it so the pair
 * stays together. Nothing else moves; a blocked slide is named on the review list.
 */
import type { DesignerReviewFinding } from "./designerReviewFindings";
import { isDishwasherItem } from "./dishwasherPanelRule";
import {
  COLLISION_EPSILON_IN,
  blocksFloorRun,
  cabinetWall,
  elevationBox,
  wallLength,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
  type WallSide,
} from "./design";

/** Furthest Auto Design slides a measured sink base to center it under a window. */
export const SINK_UNDER_WINDOW_MAX_SHIFT_IN = 36;
/** Inside-corner space the slide never enters: the 24 in corner square plus a 3 in corner filler. */
export const SINK_UNDER_WINDOW_CORNER_CLEAR_IN = 27;
/** A window counts as over the counter when its glass reaches above the countertop. */
const COUNTERTOP_IN = 36;
/** A dishwasher this close to the sink base is its partner and moves with it. */
const DISHWASHER_PARTNER_IN = 24;
const RECTANGULAR_WALLS = new Set(["top", "right", "bottom", "left"]);

export type CenterSinkUnderWindowResult = {
  placed: PlacedCabinet[];
  moved: boolean;
  dx: number;
  dy: number;
  /** uid -> along-wall shift, so anchor origins can follow the move. */
  alongDeltas: Map<string, number>;
  note: string | null;
  finding: DesignerReviewFinding | null;
};

function isFloorPiece(item: PlacedCabinet, room: RoomData): boolean {
  if (item.placement === "wall") return false;
  if (item.placement === "appliance" && elevationBox(item, room).bottom > 40) return false;
  return true;
}

export function centerSinkUnderWallWindow(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  sinkBase: PlacedCabinet;
  /** Wall-run spans the sink may not slide into (inside-corner squares, the refrigerator bay). */
  reserved?: ReadonlyArray<{ wallId: string; start: number; end: number }>;
  wallLabel?: (wallId: string) => string;
}): CenterSinkUnderWindowResult {
  const { room } = input;
  const none = (note: string | null = null, finding: DesignerReviewFinding | null = null): CenterSinkUnderWindowResult => ({
    placed: [...input.placed], moved: false, dx: 0, dy: 0, alongDeltas: new Map(), note, finding,
  });
  const sink = input.placed.find((item) => item.uid === input.sinkBase.uid) ?? input.sinkBase;
  const wall = cabinetWall(sink, room);
  // Square rooms only for now: angled (45°) and custom wall runs keep their own corner
  // seats and miter fillers, which this slide does not know about.
  if (!wall || !RECTANGULAR_WALLS.has(wall)) return none();
  const sinkStart = wallRunOffset(sink, wall, room);
  const sinkWidth = wallRunSpan(sink, wall, room);
  const sinkCenter = sinkStart + sinkWidth / 2;
  const windows = input.openings
    .filter((opening) => opening.kind === "window" && opening.side === wall && opening.sill + opening.height > COUNTERTOP_IN)
    .sort((a, b) => Math.abs(a.offset + a.width / 2 - sinkCenter) - Math.abs(b.offset + b.width / 2 - sinkCenter));
  const window = windows[0];
  if (!window) return none();
  const windowCenter = window.offset + window.width / 2;
  const delta = Math.round((windowCenter - sinkCenter) * 1000) / 1000;
  if (Math.abs(delta) <= 0.25) return none();
  const label = input.wallLabel?.(wall) ?? wall;
  const blocked = (why: string): CenterSinkUnderWindowResult => none(null, {
    ruleId: "sink-under-window",
    code: "sink-not-centered-under-window",
    severity: "warning",
    title: `Sink is not centered under the window on ${label}`,
    detail: `The sink base would have to move ${Math.round(Math.abs(delta) * 8) / 8} in to center under the window, but ${why}. It stays at its measured spot.`,
    cabinetUid: sink.uid,
    cabinetCode: sink.masterCode,
  });
  if (Math.abs(delta) > SINK_UNDER_WINDOW_MAX_SHIFT_IN + COLLISION_EPSILON_IN) {
    return blocked(`that is more than the ${SINK_UNDER_WINDOW_MAX_SHIFT_IN} in Auto Design moves a measured sink`);
  }

  const sameWall = input.placed.filter((item) => item.uid !== sink.uid && cabinetWall(item, room) === wall && isFloorPiece(item, room));
  // The dishwasher beside the sink base (butted, or within 24 in) moves with it, keeping its spacing.
  const group = [sink, ...sameWall.filter((item) => {
    if (!isDishwasherItem(item)) return false;
    const start = wallRunOffset(item, wall, room);
    const end = start + wallRunSpan(item, wall, room);
    return (start >= sinkStart + sinkWidth - COLLISION_EPSILON_IN && start - (sinkStart + sinkWidth) <= DISHWASHER_PARTNER_IN)
      || (end <= sinkStart + COLLISION_EPSILON_IN && sinkStart - end <= DISHWASHER_PARTNER_IN);
  })];
  const groupUids = new Set(group.map((item) => item.uid));
  const length = wallLength(wall as WallSide, room);
  const others = sameWall.filter((item) => !groupUids.has(item.uid)).map((item) => {
    const start = wallRunOffset(item, wall, room);
    return { item, start, end: start + wallRunSpan(item, wall, room) };
  });
  const before = group.map((item) => {
    const start = wallRunOffset(item, wall, room);
    return { start, end: start + wallRunSpan(item, wall, room) };
  });
  const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) =>
    a.start < b.end - COLLISION_EPSILON_IN && a.end > b.start + COLLISION_EPSILON_IN;
  const reserved = (input.reserved ?? []).filter((span) => span.wallId === wall
    // A reservation the sink (or its dishwasher) already sits in is not a new conflict.
    && !before.some((span2) => overlaps(span2, span)));
  const doors = input.openings.filter((opening) => opening.side === wall && blocksFloorRun(opening.kind))
    .map((opening) => ({ start: opening.offset, end: opening.offset + opening.width }));
  for (const span of before) {
    const next = { start: span.start + delta, end: span.end + delta };
    if (next.start < -COLLISION_EPSILON_IN || next.end > length + COLLISION_EPSILON_IN) return blocked("the wall ends first");
    const hit = others.find((other) => overlaps(next, other));
    if (hit) return blocked(`${hit.item.masterCode} is in the way`);
    if (reserved.some((spanR) => overlaps(next, spanR))) return blocked("the corner or refrigerator space is in the way");
    if (doors.some((door) => overlaps(next, door))) return blocked("a door is in the way");
  }

  let dx = 0;
  let dy = 0;
  const alongDeltas = new Map<string, number>();
  const placed = input.placed.map((item) => {
    if (!groupUids.has(item.uid)) return item;
    const start = wallRunOffset(item, wall, room) + delta;
    const spot = wallPlacementAt(start, wallRunSpan(item, wall, room), Math.max(0, Number(item.depth) || 0), wall as WallSide, room);
    const next = { ...item, ...spot };
    if (item.uid === sink.uid) {
      dx = next.x - item.x;
      dy = next.y - item.y;
    }
    alongDeltas.set(item.uid, delta);
    return next;
  });
  const carried = group.length > 1 ? ` with the ${group.filter((item) => item.uid !== sink.uid).map((item) => item.masterCode).join(" and ")} beside it` : "";
  return {
    placed, moved: true, dx, dy, alongDeltas,
    note: `The sink base was centered under the window on ${label} (moved ${Math.round(Math.abs(delta) * 8) / 8} in${carried}), so the window sits over the sink.`,
    finding: null,
  };
}
