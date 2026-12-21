/**
 * Tom, chat, Dec 20 2026 (t1281u): "if a fridge is against a wall there should be a filler of 3 inches
 * between the fridge and the wall, and if a pantry is against a wall there should be a 3/4 inch filler
 * between the pantry" (and the wall).
 *
 * "Against a wall" means the refrigerator (or its surround) or the tall pantry stands at the end of its
 * wall run where a perpendicular room wall joins, within about an inch of that wall. An open run end
 * (no wall joins there) gets nothing.
 *
 * Refrigerator: wall | 3" filler | refrigerator surround. The surround keeps its own pieces: the 1/2"
 * bridge board on the wall side (Dec 16 2026, 37" opening) stays right beside the bridge, so the
 * refrigerator stands 3 1/2" off the wall when that board is there. One full-height board (3" stock,
 * F396 / F342 cut to 3") fills the 3".
 * Pantry: wall | 3/4" filler | pantry. One full-height board cut to 3/4".
 *
 * The inches come from the run beyond the refrigerator / pantry: the whole stretch between it and the
 * first plain filler or open gap that can give them slides away from the wall, and that filler is
 * re-cut narrower (or removed). Nothing is invented: when the run cannot give the inches (an anchor,
 * a corner cabinet, the range, or a far wall with no slack), nothing moves and a review finding says so.
 */
import {
  appendCollisionFreePlacements,
  cabinetWall,
  dim,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isRangeOrOven,
  isSinkBaseCabinet,
  isRefrigerator,
  isRefrigeratorEndPanel,
  wallPlacementAtUnbounded,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  STD,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import { isRequiredBlindCornerFillerGroupId } from "./blindCornerRequiredFiller";
import type { DesignerReviewFinding } from "./designerReviewFindings";

export const FRIDGE_WALL_CLEARANCE_IN = 3;
export const PANTRY_WALL_CLEARANCE_IN = 0.75;
export const WALL_CLEARANCE_FILLER_GROUP = "wall-clearance-filler";
/** A refrigerator / pantry this close to the joined wall end reads as against that wall. */
const AGAINST_WALL_IN = 1.25;
const EPS = 0.02;

type End = "start" | "end";
type Span = { item: PlacedCabinet; start: number; end: number };

export function isWallClearanceFiller(item: Pick<PlacedCabinet, "fillerPieceGroupId">): boolean {
  return typeof item.fillerPieceGroupId === "string" && item.fillerPieceGroupId.startsWith(WALL_CLEARANCE_FILLER_GROUP);
}


export type WallClearanceResult = {
  placed: PlacedCabinet[];
  notes: string[];
  findings: DesignerReviewFinding[];
  added: PlacedCabinet[];
};

function isTallPantry(item: PlacedCabinet): boolean {
  if (item.placement !== "tall" || isFillerItem(item) || isPanelItem(item) || isRefrigeratorEndPanel(item)) return false;
  if (item.refrigeratorAssemblyId || item.refrigeratorAssemblyRole) return false;
  const hay = `${item.subCategory ?? ""} ${item.description ?? ""} ${item.masterCode ?? ""}`.toLowerCase();
  if (/\boven\b/.test(hay)) return false;
  return /pantry|utility/.test(hay) || /^U\d/.test((item.masterCode ?? "").toUpperCase());
}

function protectedFiller(item: PlacedCabinet): boolean {
  if (!isFillerItem(item)) return false;
  if (isBridgeAreaFiller(item) || isWallClearanceFiller(item)) return true;
  if (typeof item.fillerPieceGroupId === "string" && item.fillerPieceGroupId.startsWith("fridge-panel-outside")) return true;
  if (isRequiredBlindCornerFillerGroupId(item.fillerPieceGroupId)) return true;
  if (item.fillerTransitionKind === "front-miter-pair" || item.fillerTransitionKind === "angled-wedge" || item.fillerTransitionKind === "corner-provisional") return true;
  return item.integratedWallBlindFiller === true;
}

function isAnchorPiece(item: PlacedCabinet): boolean {
  if (isFillerItem(item)) return protectedFiller(item);
  if (isRefrigerator(item) || isRefrigeratorEndPanel(item) || item.refrigeratorAssemblyId || item.refrigeratorAssemblyRole) return true;
  if (item.placement === "appliance") return true;
  if (isRangeOrOven(item.masterCode ?? "", item.description ?? "")) return true;
  if (/^(?:MW-|HOOD-|DW-|DISHWASHER)/i.test(item.masterCode ?? "")) return true;
  if (isCornerCabinet(item.masterCode ?? "", item.description ?? undefined, item.cornerType ?? undefined) || item.cornerType) return true;
  return false;
}

export function seatWallClearanceFillers(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  lockedUids?: ReadonlySet<string>;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): WallClearanceResult {
  const { room } = input;
  let working: PlacedCabinet[] = [...input.placed];
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  const added: PlacedCabinet[] = [];

  const spanOf = (item: PlacedCabinet, wall: string): Span => {
    const start = wallRunOffset(item, wall, room);
    return { item, start, end: start + wallRunSpan(item, wall, room) };
  };

  type Target = { uid: string; kind: "fridge" | "pantry"; need: number };
  const targets: Target[] = [];
  for (const item of working) {
    if (item.islandFace) continue;
    if (isRefrigerator(item) && !isFillerItem(item)) targets.push({ uid: item.uid, kind: "fridge", need: FRIDGE_WALL_CLEARANCE_IN });
    else if (isTallPantry(item)) targets.push({ uid: item.uid, kind: "pantry", need: PANTRY_WALL_CLEARANCE_IN });
  }
  // Pantries first: a pantry moved 3/4" off its wall keeps that space before a refrigerator on the
  // same wall looks for slack.
  targets.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "pantry" ? -1 : 1));

  for (const target of targets) {
    const piece = working.find((item) => item.uid === target.uid);
    if (!piece) continue;
    const wall = cabinetWall(piece, room);
    const frame = wall ? wallRunFrame(wall, room) : null;
    if (!wall || !frame || frame.kind === "peninsula") continue;
    const label = input.wallLabelOf?.(wall) ?? wall;
    const runStart = Math.max(0, frame.runStart);
    const runEnd = frame.runEnd;

    const assembly = new Set<string>([piece.uid]);
    if (target.kind === "fridge") {
      const bridgeUids = new Set<string>();
      for (const item of working) {
        if (item.uid !== piece.uid && item.refrigeratorAssemblyId === piece.uid) {
          assembly.add(item.uid);
          if (item.refrigeratorAssemblyRole === "bridge") bridgeUids.add(item.uid);
        }
      }
      for (const item of working) {
        if (item.fillerForCabinetUid && bridgeUids.has(item.fillerForCabinetUid) && isBridgeAreaFiller(item)) assembly.add(item.uid);
      }
    }
    const onWall = working.filter((item) => !item.islandFace && cabinetWall(item, room) === wall).map((item) => spanOf(item, wall));
    const mine = onWall.filter((span) => assembly.has(span.item.uid));
    if (!mine.length) continue;
    const aStart = Math.min(...mine.map((s) => s.start));
    const aEnd = Math.max(...mine.map((s) => s.end));

    for (const end of ["start", "end"] as End[]) {
      const gapToWall = end === "start" ? aStart - runStart : runEnd - aEnd;
      if (gapToWall < -0.05 || gapToWall > AGAINST_WALL_IN) continue;
      const joined = wallRunJoinAt(frame, end, room);
      if (!joined || joined.frame.kind === "peninsula") continue; // open run end: no wall blocks the door
      if (Math.abs(joined.turnDeg - 90) > 1) continue; // only a square enclosing wall
      // Something of this assembly already has its wall-clearance board.
      if (working.some((item) => isWallClearanceFiller(item) && item.fillerForCabinetUid === piece.uid)) break;
      const name = target.kind === "fridge" ? "refrigerator" : "pantry";
      const needText = target.kind === "fridge" ? "3\"" : "3/4\"";
      if (input.lockedUids?.has(piece.uid)) {
        findings.push(finding(label, piece, name, needText, "it is a locked (measured) piece, so it was not moved."));
        break;
      }
      const shift = Math.round((target.need - Math.max(0, gapToWall)) * 1000) / 1000;
      const dir: 1 | -1 = end === "start" ? 1 : -1;
      const result = shift <= EPS
        ? { ok: true as const, placed: working, taken: "" }
        : makeRoom({ working, wall, assembly, aStart, aEnd, dir, shift, room, fillers: input.fillers, spanOf, runStart, runEnd, lockedUids: input.lockedUids });
      if (!result.ok) {
        findings.push(finding(label, piece, name, needText, result.reason));
        notes.push(label + ": no " + needText + " filler between the wall and " + piece.masterCode + ": " + result.reason);
        break;
      }
      const moved = result.placed;
      const nowMine = moved.filter((item) => assembly.has(item.uid)).map((item) => spanOf(item, wall));
      const outer = end === "start" ? Math.min(...nowMine.map((s) => s.start)) : Math.max(...nowMine.map((s) => s.end));
      const width = target.need;
      const fillerStart = end === "start" ? outer - width : outer;
      const stock = catalogFillerForGap(input.fillers, width, "tall") ?? catalogFillerForGap(input.fillers, width, "base");
      if (!stock) {
        findings.push(finding(label, piece, name, needText, "this line sells no filler stock to cut it from."));
        break;
      }
      const height = Math.max(84, Number(piece.height) || 0, ...nowMine.filter((s) => s.item.placement === "tall").map((s) => Number(s.item.height) || 0));
      const spot = wallPlacementAtUnbounded(fillerStart, width, STD.BASE_DEPTH, wall as WallSide, room);
      const filler = {
        uid: input.makeUid(),
        cabinetId: stock.id,
        masterCode: stock.masterCode,
        description: fittedCatalogFillerDescription(stock, width),
        category: stock.category ?? "Filler",
        subCategory: stock.subCategory ?? "Filler",
        placement: "tall",
        ...spot,
        width,
        nominalWidth: dim(stock.width, width),
        depth: STD.BASE_DEPTH,
        height,
        mountBottom: 0,
        styleId: input.styleId,
        numberOfDoors: 0,
        numberOfDrawers: 0,
        catalogImageUrl: stock.catalogImageUrl ?? null,
        fillerPieceGroupId: WALL_CLEARANCE_FILLER_GROUP + "-" + target.kind + "-" + piece.uid,
        fillerBillingRole: "primary",
        fillerTotalWidth: width,
        fillerForCabinetUid: piece.uid,
        fillerContinuousVertical: true,
        fillerMatchesFullOwnerEnvelope: true,
      } as unknown as PlacedCabinet;
      const stationary = moved.filter((item) => !result.changed?.has(item.uid));
      const accepted = appendCollisionFreePlacements(stationary, [...moved.filter((item) => result.changed?.has(item.uid)), filler], room);
      if (accepted.rejected.length > 0) {
        findings.push(finding(label, piece, name, needText, "the move collides with " + accepted.rejected.map((item) => item.masterCode).join(", ") + "."));
        break;
      }
      working = accepted.placed;
      added.push(filler);
      notes.push(label + ": " + filler.masterCode + " cut to " + needText + " seated between the wall and the " + name + " " + piece.masterCode
        + (shift > EPS ? ", which moved " + (Math.round(shift * 100) / 100) + "\" off the wall" : "") + ". " + result.taken);
      break;
    }
  }
  return { placed: working, notes: notes.map((n) => n.trim()), findings, added };
}

function finding(label: string, piece: PlacedCabinet, name: string, needText: string, reason: string): DesignerReviewFinding {
  return {
    ruleId: "wall-clearance-filler",
    code: name === "refrigerator" ? "wall-clearance-fridge-not-seated" : "wall-clearance-pantry-not-seated",
    severity: "warning",
    title: label + ": no " + needText + " filler between the wall and the " + name + " " + piece.masterCode,
    detail: "The " + name + " stands against the wall. " + reason,
    cabinetUid: piece.uid,
    cabinetCode: piece.masterCode,
  };
}

type PlanStep = { moveBy: number; recut?: number; remove?: boolean };

type RoomResult = { ok: true; placed: PlacedCabinet[]; taken: string; changed?: Set<string> } | { ok: false; reason: string };

/**
 * Slide the assembly away from the wall by `shift`. Walking the run beyond it, every piece slides by
 * the inches still needed at that point; a plain filler or an open gap gives up to its own width, and
 * the walk stops once the needed inches are all found. Pieces past that point stay where they are.
 * Nothing is invented: an anchor that cannot slide (a corner cabinet, another refrigerator) or a run
 * that ends with too little slack blocks the move.
 */
function makeRoom(input: {
  working: PlacedCabinet[];
  wall: string;
  assembly: Set<string>;
  aStart: number;
  aEnd: number;
  dir: 1 | -1;
  shift: number;
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  spanOf: (item: PlacedCabinet, wall: string) => Span;
  runStart: number;
  runEnd: number;
  lockedUids?: ReadonlySet<string>;
}): RoomResult {
  const { working, wall, assembly, dir, shift, room, spanOf } = input;
  const beyond = working
    .filter((item) => !item.islandFace && !assembly.has(item.uid) && cabinetWall(item, room) === wall)
    .map((item) => spanOf(item, wall))
    .filter((s) => s.end - s.start > 0.01)
    .filter((s) => (dir === 1 ? s.end > input.aEnd + EPS : s.start < input.aStart - EPS))
    .sort((a, b) => (dir === 1 ? a.start - b.start || a.end - b.end : b.end - a.end || b.start - a.start));

  // moveBy: inches this piece slides. recut: new width for a filler that gives inches.
  const plan = new Map<string, PlanStep>();
  const takenParts: string[] = [];
  let remaining = shift;
  let cursor = dir === 1 ? input.aEnd : input.aStart;
  let blockedBy = "";
  const fmt = (n: number) => String(Math.round(n * 100) / 100);
  for (const span of beyond) {
    if (remaining <= EPS) break;
    if (plan.has(span.item.uid)) continue; // already handled with its slot
    const near = dir === 1 ? span.start : span.end;
    const far = dir === 1 ? span.end : span.start;
    const gap = dir === 1 ? near - cursor : cursor - near;
    if (gap > 0.06) {
      const give = Math.min(gap, remaining);
      remaining -= give;
      takenParts.push(fmt(give) + "\" from an open gap");
      if (remaining <= EPS) break;
    }
    const width = span.end - span.start;
    if (isFillerItem(span.item) && !protectedFiller(span.item)) {
      // Plain filler boards in this slot (base and upper) give their width.
      const slot = beyond.filter((s) => isFillerItem(s.item) && !protectedFiller(s.item) && Math.abs(s.start - span.start) < 0.06 && Math.abs(s.end - span.end) < 0.06);
      const give = Math.min(width, remaining);
      const left = Math.round((width - give) * 1000) / 1000;
      for (const s of slot) {
        if (left < 0.05) plan.set(s.item.uid, { moveBy: 0, remove: true });
        else plan.set(s.item.uid, { moveBy: remaining - give, recut: left, ...(dir === 1 ? {} : {}) });
      }
      takenParts.push(slot.map((s) => s.item.masterCode).filter((v, i, arr) => arr.indexOf(v) === i).join("/") + (left < 0.05 ? " (" + fmt(width) + "\") gave its width and was removed" : " re-cut from " + fmt(width) + "\" to " + left + "\""));
      remaining -= give;
      cursor = dir === 1 ? Math.max(cursor, far) : Math.min(cursor, far);
      continue;
    }
    if (isAnchorPiece(span.item) && !isRangeLike(span.item)) {
      // A protected board slides with the run; a corner cabinet, appliance or refrigerator does not.
      if (!(isFillerItem(span.item) && protectedFiller(span.item) && !isBridgeAreaFiller(span.item))) {
        if (input.lockedUids?.has(span.item.uid) || !isFillerItem(span.item)) {
          blockedBy = span.item.masterCode + " blocks the run before the inches can be found.";
          break;
        }
      }
    }
    if (input.lockedUids?.has(span.item.uid)) {
      blockedBy = span.item.masterCode + " is locked and cannot slide.";
      break;
    }
    if (isCornerCabinet(span.item.masterCode ?? "", span.item.description ?? undefined, span.item.cornerType ?? undefined) || span.item.cornerType) {
      blockedBy = span.item.masterCode + " (corner cabinet) blocks the run before the inches can be found.";
      break;
    }
    plan.set(span.item.uid, { moveBy: remaining });
    for (const rider of working.filter((other) => other.stackedOnCabinetUid === span.item.uid)) plan.set(rider.uid, { moveBy: remaining });
    cursor = dir === 1 ? Math.max(cursor, far) : Math.min(cursor, far);
  }
  if (remaining > EPS && !blockedBy) {
    const bound = dir === 1 ? input.runEnd : input.runStart;
    const tail = dir === 1 ? bound - cursor : cursor - bound;
    if (tail >= remaining - EPS) {
      takenParts.push(fmt(remaining) + "\" from the open end of the run");
      remaining = 0;
    }
  }
  if (remaining > EPS) return { ok: false, reason: blockedBy || "the run beyond it has no filler or open gap that can give the inches." };

  const next = new Map<string, PlacedCabinet>();
  const remove = new Set<string>();
  const move = (item: PlacedCabinet, along: number): PlacedCabinet => {
    const spot = wallPlacementAtUnbounded(along, Number(item.width) || 0, Number(item.depth) || 0, wall as WallSide, room);
    return { ...item, ...spot };
  };
  for (const uid of Array.from(assembly)) {
    const item = working.find((candidate) => candidate.uid === uid);
    if (!item) continue;
    next.set(uid, move(item, spanOf(item, wall).start + dir * shift));
  }
  for (const [uid, step] of Array.from(plan.entries())) {
    const item = working.find((candidate) => candidate.uid === uid);
    if (!item) continue;
    if (step.remove) { remove.add(uid); continue; }
    const s = spanOf(item, wall);
    if (step.recut != null) {
      const layer = item.placement === "wall" ? "wall" : item.placement === "tall" ? "tall" : "base";
      const stock = catalogFillerForGap(input.fillers, step.recut, layer);
      // The board keeps its far edge: dir +1 -> starts later; dir -1 -> starts where it was.
      const start = dir === 1 ? s.end - step.recut : s.start;
      const reseated = move({
        ...item,
        width: step.recut,
        nominalWidth: stock ? dim(stock.width, step.recut) : step.recut,
        fillerTotalWidth: step.recut,
        ...(stock ? { description: fittedCatalogFillerDescription(stock, step.recut) } : {}),
      } as PlacedCabinet, start);
      next.set(uid, reseated);
      continue;
    }
    if (step.moveBy <= EPS) continue;
    next.set(uid, move(item, s.start + dir * step.moveBy));
  }
  const placed = working.filter((item) => !remove.has(item.uid)).map((item) => next.get(item.uid) ?? item);
  return { ok: true, placed, taken: takenParts.length ? takenParts.join("; ") + "." : "", changed: new Set([...Array.from(next.keys()), ...Array.from(remove)]) };
}

function isRangeLike(item: PlacedCabinet): boolean {
  return isRangeOrOven(item.masterCode ?? "", item.description ?? "") || /^(?:MW-|HOOD-)/i.test(item.masterCode ?? "") || Boolean(item.overRangeMicrowaveBridge);
}
