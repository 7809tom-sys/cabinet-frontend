/**
 * Tom, Dec 2 2026, 12:02 AM CT (t1166u, U kitchen screenshot, "PLEASE FIX"): an open
 * floor gap sat between the range and the base run to its corner. Dec 1 rules:
 *  - never a filler between a range and a cabinet (hard rule);
 *  - the filler cap is about 2.5-3 in (soft);
 *  - leftover goes to the lazy Susan / inside corner (Tom's retest, voice 56d442ba);
 *  - a small leftover means the range can shift, because the electrical can move.
 *
 * Root cause: the range-first landing slide (kitchenAdjacency.separateRangeAndRefrigerator,
 * PR #623) can move the range up to 12 in toward the corner to open the 15 in landing
 * base. That uses up the range's 3 in wiggle (rangeUsedBeforeMinimumFiller), so the later
 * minimum-filler and slide-to-corner passes may no longer touch the range, and
 * slideRunsTowardInsideCorners packs the far run tight against the corner. The sliver no
 * stock base fits (2 1/4 in on a 144 in back wall) ends up between the range and the next
 * base, open (no filler beside a range) or as a filler beside the range.
 *
 * This pass runs after every leftover/tighten/corner-slide pass and the last upper match.
 * For each OPEN sliver (up to the cap) directly beside a range, it moves the sliver to the
 * inside corner at that end of the run:
 *  A. the bases between the sliver and the corner slide toward the range (the range stays), or
 *  B. when that side is held (refrigerator bay, sink, dishwasher), the range and the bases
 *     beyond it slide into the sliver (range shift capped), so the sliver lands at the other corner.
 * The opened space against the corner gets one catalog filler cut to size (one board, never
 * stacked). The plain uppers over the moved bases follow them, and the upper row's corner end
 * gets one wall filler the same way. Nothing moves when neither side ends at an inside corner
 * with movable bases. A sliver over the cap is named on the review list for Tom (AD-38).
 */
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { isBridgeHalfInchFiller } from "./bridgeHalfInchFillers";
import { isProtectedCornerFiller, formatFillerInches } from "./autoDesignFillerConsolidation";
import { isRequiredBlindCornerFillerGroupId } from "./blindCornerRequiredFiller";
import { isDishwasherItem } from "./dishwasherPanelRule";
import { isInsideCornerEnd, rangeGroupUids, spanOnWall } from "./autoDesignSlideRunsToCorner";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import { crossesWindowOrDoor } from "./autoDesignTightenOpenings";
import {
  cabinetWall,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  isSinkBaseCabinet,
  standardHeight,
  wallPlacementAt,
  wallRunFrame,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
  type WallSide,
} from "./design";

const EPS = 0.06;
/** Soft filler cap (Tom, Dec 1 2026: "cap is 2.5 in", "3 in cap", inch numbers are soft). */
export const RANGE_SLIVER_CAP_IN = 3;

export type RangeSliverMove = { uid: string; kind: "range-sliver"; wallId: string; deltaAlongIn: number };

type Piece = { item: PlacedCabinet; start: number; end: number };

function isUpperLevel(p: PlacedCabinet): boolean {
  return p.placement === "wall" || (p.placement === "appliance" && (Number(p.mountBottom) || 0) > 30);
}

function isFloorLevel(p: PlacedCabinet): boolean {
  return !isUpperLevel(p);
}

function isRangeBody(p: PlacedCabinet): boolean {
  return p.placement === "appliance" && !isUpperLevel(p) && !/^MW|^HOOD/i.test(p.masterCode ?? "") && isRangeOrOven(p.masterCode, p.description);
}

function isCornerItem(p: PlacedCabinet): boolean {
  return isCornerCabinet(p.masterCode, p.description, p.cornerType);
}

/** A loose filler this pass may pick up: not a protected corner board, a bridge board or a required blind filler. */
function isLooseFiller(p: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  if (!isFillerItem(p) || isPanelItem(p)) return false;
  if (isBridgeHalfInchFiller(p) || isRequiredBlindCornerFillerGroupId(p.fillerPieceGroupId)) return false;
  if (p.refrigeratorAssemblyId) return false;
  return !isProtectedCornerFiller(p, placed, room);
}

/** Floor pieces that hold their spot: the refrigerator bay, the sink base, the dishwasher, talls and corner boxes. */
function isHeld(p: PlacedCabinet): boolean {
  if (isRefrigerator(p) || p.refrigeratorAssemblyId || p.refrigeratorAssemblyRole) return true;
  if (isSinkBaseCabinet(p) || isDishwasherItem(p) || /^DW[-_]?/i.test(p.masterCode ?? "")) return true;
  if (p.placement === "tall" || (isPanelItem(p) && (Number(p.height) || 0) > 40)) return true;
  if (isCornerItem(p)) return true;
  return false;
}

function shiftOnWall(p: PlacedCabinet, delta: number, wallId: string, room: RoomData): PlacedCabinet {
  const frame = wallRunFrame(wallId, room)!;
  const next: PlacedCabinet = { ...p, x: p.x + frame.tangent.x * delta, y: p.y + frame.tangent.y * delta };
  if (typeof p.wallOffset === "number") next.wallOffset = p.wallOffset + delta;
  return next;
}

export function moveRangeSliversToCorner(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  wallIds: readonly string[];
  /** Windows and doors: nothing this pass moves may end up in one (Tom, Dec 1 2026: uppers never cross a window). */
  openings?: readonly WallOpening[];
  fillerCatalog: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  capIn?: number;
  /** How far the range may still slide (option B). Tom: a small leftover means the range can shift. */
  rangeShiftMaxIn?: (range: PlacedCabinet) => number;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): { placed: PlacedCabinet[]; notes: string[]; findings: DesignerReviewFinding[]; moves: RangeSliverMove[] } {
  const { room } = input;
  const cap = input.capIn ?? RANGE_SLIVER_CAP_IN;
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  const moves: RangeSliverMove[] = [];
  let working: PlacedCabinet[] = [...input.placed];

  for (const wallId of input.wallIds) {
    if (!wallRunFrame(wallId, room)) continue;
    const label = input.wallLabelOf?.(wallId) ?? wallId;
    const cornerAt = { start: isInsideCornerEnd(wallId, "start", room, input.wallIds), end: isInsideCornerEnd(wallId, "end", room, input.wallIds) };
    const ranges = working.filter((p) => isRangeBody(p) && cabinetWall(p, room) === wallId);
    for (const rangeSeed of ranges) {
      for (const side of ["end", "start"] as const) {
        const floor = (): Piece[] => working
          .filter((p) => isFloorLevel(p) && (cabinetWall(p, room) === wallId || isCornerItem(p)))
          .flatMap((item) => {
            const span = spanOnWall(item, wallId, room);
            return span ? [{ item, ...span }] : [];
          });
        const pieces = floor();
        const range = pieces.find((piece) => piece.item.uid === rangeSeed.uid);
        if (!range) continue;
        const dir = side === "end" ? 1 : -1;
        const edge = side === "end" ? range.end : range.start;
        const outward = pieces
          .filter((piece) => piece.item.uid !== range.item.uid && (dir > 0 ? piece.start >= edge - EPS : piece.end <= edge + EPS))
          .sort((a, b) => (dir > 0 ? a.start - b.start : b.end - a.end));
        const sliverFillers: Piece[] = [];
        let neighbor: Piece | null = null;
        for (const piece of outward) {
          if (isLooseFiller(piece.item, working, room)) { sliverFillers.push(piece); continue; }
          neighbor = piece;
          break;
        }
        if (!neighbor) continue;
        // Only an OPEN sliver is moved here (Tom's screenshot). A base filler already standing beside the
        // range is the Dec 1 4:42 PM "use wiggle room" layout that the bridge-board tests pin; whether it
        // goes to the corner too is AD-38 (Tom's call), so it is left as it is.
        if (sliverFillers.length > 0) continue;
        const gap = dir > 0 ? neighbor.start - edge : edge - neighbor.end;
        if (gap < 0.1) continue;
        if (gap > cap + EPS) {
          findings.push({
            ruleId: "range-no-side-filler",
            code: "range-side-gap-over-cap",
            severity: "warning",
            title: `${formatFillerInches(gap)} beside ${range.item.masterCode} on ${label}`,
            detail: `The space beside the range is over the ${formatFillerInches(cap)} filler cap, so it was not moved to the corner. A cabinet must be added or widened here; this needs Tom's answer.`,
            cabinetUid: range.item.uid,
            cabinetCode: range.item.masterCode,
          });
          continue;
        }

        /** The movable block from `first` toward the end `at`, the corner stop, and loose fillers at the corner. */
        const blockToward = (first: Piece | null, from: number, d: 1 | -1, allowRange: boolean) => {
          const at: "start" | "end" = d > 0 ? "end" : "start";
          const beyond = pieces
            .filter((piece) => (d > 0 ? piece.start >= from - EPS : piece.end <= from + EPS))
            .sort((a, b) => (d > 0 ? a.start - b.start : b.end - a.end));
          const block: Piece[] = [];
          const cornerFillers: Piece[] = [];
          let corner: Piece | null = null;
          for (const piece of beyond) {
            if (first && block.length === 0 && piece.item.uid !== first.item.uid) continue;
            if (isCornerItem(piece.item)) { corner = piece; break; }
            if (isLooseFiller(piece.item, working, room)) { cornerFillers.push(piece); continue; }
            if (isHeld(piece.item) || (!allowRange && isRangeBody(piece.item))) return null;
            if (cornerFillers.length > 0) {
              // A filler between two block pieces moves with the block.
              block.push(...cornerFillers.splice(0));
            }
            block.push(piece);
          }
          if (!corner && !cornerAt[at]) return null;
          // Whatever is already open between the run and the corner joins the one board there.
          const frame = wallRunFrame(wallId, room)!;
          const lastEnd = block.length ? (d > 0 ? Math.max(...block.map((piece) => piece.end)) : Math.min(...block.map((piece) => piece.start))) : from;
          const stopAt = corner ? (d > 0 ? corner.start : corner.end) : (d > 0 ? frame.runEnd : Math.max(0, frame.runStart));
          const open = Math.max(0, Math.abs(stopAt - lastEnd) - cornerFillers.reduce((sum, piece) => sum + (piece.end - piece.start), 0));
          // No corner box on this wall: the run must already reach the corner end.
          if (!corner && open > 1) return null;
          return { block, cornerFillers, corner, open };
        };

        const tryPlan = (option: "A" | "B") => {
          // A: bases past the sliver slide toward the range. B: the range and everything past it slide into the sliver.
          const d: 1 | -1 = option === "A" ? (dir as 1 | -1) : (-dir as 1 | -1);
          const plan = option === "A"
            ? blockToward(neighbor, dir > 0 ? neighbor!.start : neighbor!.end, d, false)
            : blockToward(null, d > 0 ? range.start : range.end, d, true);
          if (!plan || plan.block.length === 0) return null;
          if (option === "B") {
            if (!plan.block.some((piece) => piece.item.uid === range.item.uid)) return null;
            const allowed = input.rangeShiftMaxIn?.(range.item) ?? 3;
            if (gap > allowed + EPS) return null;
          }
          const existing = plan.cornerFillers.reduce((sum, piece) => sum + (piece.end - piece.start), 0);
          const total = gap + existing + plan.open;
          if (total > cap + EPS) return null;
          return { ...plan, d, total };
        };
        const plan = tryPlan("A") ?? tryPlan("B");
        if (!plan) continue;

        // The block always moves back toward the sliver, away from the corner it packs against.
        const delta = -plan.d * gap;
        const snapshot = working;
        const moveUids = new Set(plan.block.map((piece) => piece.item.uid));
        const rangeMoves = moveUids.has(range.item.uid);
        const baseLo = Math.min(...plan.block.map((piece) => piece.start));
        const baseHi = Math.max(...plan.block.map((piece) => piece.end));
        const upperSpans = (): Piece[] => working
          .filter((p) => isUpperLevel(p) && (cabinetWall(p, room) === wallId || isCornerItem(p)))
          .flatMap((item) => {
            const span = spanOnWall(item, wallId, room);
            return span ? [{ item, ...span }] : [];
          });
        // Upper row: the bridge, microwave or hood over a moving range move with it, and so does the
        // 3/4 in board on the bridge's side. The plain uppers over the moved bases follow the bases.
        const fullUpperUids = new Set<string>();
        if (rangeMoves) {
          const group = rangeGroupUids(working, room, wallId);
          for (const uid of Array.from(group)) if (uid !== range.item.uid) fullUpperUids.add(uid);
          const groupSpans = upperSpans().filter((piece) => fullUpperUids.has(piece.item.uid));
          for (const piece of upperSpans()) {
            if (fullUpperUids.has(piece.item.uid) || !isPanelItem(piece.item) || piece.end - piece.start > 1.01) continue;
            if (groupSpans.some((g) => Math.abs(g.end - piece.start) <= EPS || Math.abs(piece.end - g.start) <= EPS)) fullUpperUids.add(piece.item.uid);
          }
        }
        const followUids = new Set(upperSpans()
          .filter((piece) => !fullUpperUids.has(piece.item.uid) && !isCornerItem(piece.item) && !piece.item.refrigeratorAssemblyId
            && !isLooseFiller(piece.item, working, room)
            && piece.start >= baseLo - 0.5 && piece.end <= baseHi + 0.5
            && !(rangeMoves && piece.start >= range.start - 0.5 && piece.end <= range.end + 0.5))
          .map((piece) => piece.item.uid));
        // Loose upper fillers in the direction of travel are the upper row's own sliver: picked up.
        const travelLo = Math.min(baseLo, baseLo + delta);
        const travelHi = Math.max(baseHi, baseHi + delta);
        const upperSliverFillers = upperSpans().filter((piece) => isLooseFiller(piece.item, working, room)
          && (delta < 0 ? piece.end <= baseLo + EPS && piece.start >= travelLo - 0.5 - gap : piece.start >= baseHi - EPS && piece.end <= travelHi + 0.5 + gap)
          && !followUids.has(piece.item.uid));
        const dropUids = new Set([...sliverFillers, ...plan.cornerFillers, ...upperSliverFillers].map((piece) => piece.item.uid));
        working = working
          .filter((item) => !dropUids.has(item.uid))
          .map((item) => (moveUids.has(item.uid) || fullUpperUids.has(item.uid) ? shiftOnWall(item, delta, wallId, room) : item));
        // A moved bridge or board may not run into an upper that stayed.
        const stayed = () => upperSpans().filter((piece) => !fullUpperUids.has(piece.item.uid) && !followUids.has(piece.item.uid));
        const overlaps = (a: Piece, b: Piece) => a.start < b.end - EPS && a.end > b.start + EPS;
        const movedFull = upperSpans().filter((piece) => fullUpperUids.has(piece.item.uid));
        if (movedFull.some((piece) => stayed().some((other) => overlaps(piece, other)))) {
          working = snapshot;
          continue;
        }
        // The plain uppers over the moved bases slide as far as the row allows (up to the base move).
        const follow = upperSpans().filter((piece) => followUids.has(piece.item.uid));
        let upperShift = 0;
        if (follow.length > 0) {
          const lo = Math.min(...follow.map((piece) => piece.start));
          const hi = Math.max(...follow.map((piece) => piece.end));
          const others = stayed().concat(movedFull);
          const free = delta < 0
            ? lo - Math.max(Math.max(0, wallRunFrame(wallId, room)!.runStart), ...others.filter((o) => o.end <= lo + EPS).map((o) => o.end))
            : Math.min(wallRunFrame(wallId, room)!.runEnd, ...others.filter((o) => o.start >= hi - EPS).map((o) => o.start)) - hi;
          upperShift = Math.sign(delta) * Math.max(0, Math.min(Math.abs(delta), free));
          if (Math.abs(upperShift) > EPS) {
            working = working.map((item) => (followUids.has(item.uid) ? shiftOnWall(item, upperShift, wallId, room) : item));
          }
        }
        // Uppers never run across a window (and nothing moves into a door): undo the whole move if one would.
        const openingsHere = input.openings ?? [];
        const movedNow = working.filter((item) => moveUids.has(item.uid) || fullUpperUids.has(item.uid) || followUids.has(item.uid));
        if (movedNow.some((item) => crossesWindowOrDoor(item, openingsHere, room)
          && !crossesWindowOrDoor(snapshot.find((old) => old.uid === item.uid) ?? item, openingsHere, room))) {
          working = snapshot;
          continue;
        }
        for (const uid of Array.from(moveUids).concat(Array.from(fullUpperUids))) moves.push({ uid, kind: "range-sliver", wallId, deltaAlongIn: delta });
        // The upper row opened the same way at its corner end: one wall filler there, inside the cap.
        if (follow.length > 0 && Math.abs(upperShift) > EPS) {
          const moved = upperSpans().filter((piece) => followUids.has(piece.item.uid));
          const sample = moved[0]!.item;
          const edgeAt = upperShift < 0 ? Math.max(...moved.map((piece) => piece.end)) : Math.min(...moved.map((piece) => piece.start));
          const nextEdge = upperShift < 0
            ? Math.min(wallRunFrame(wallId, room)!.runEnd, ...upperSpans().filter((o) => !followUids.has(o.item.uid) && o.start >= edgeAt - EPS).map((o) => o.start))
            : Math.max(Math.max(0, wallRunFrame(wallId, room)!.runStart), ...upperSpans().filter((o) => !followUids.has(o.item.uid) && o.end <= edgeAt + EPS).map((o) => o.end));
          const width = Math.abs(nextEdge - edgeAt);
          const wallFiller = width > 0.1 && width <= cap + EPS ? catalogFillerForGap(input.fillerCatalog, width, "wall") : null;
          if (wallFiller) {
            const start = upperShift < 0 ? edgeAt : nextEdge;
            const spot = wallPlacementAt(start, width, (Number(sample.depth) > 0 && Number(sample.depth) <= 15 ? Number(sample.depth) : 12), wallId as WallSide, room);
            working.push({
              uid: input.makeUid(),
              cabinetId: wallFiller.id,
              masterCode: wallFiller.masterCode,
              description: fittedCatalogFillerDescription(wallFiller, width),
              category: wallFiller.category ?? "Filler",
              subCategory: wallFiller.subCategory ?? "Filler",
              placement: "wall",
              ...spot,
              width,
              depth: (Number(sample.depth) > 0 && Number(sample.depth) <= 15 ? Number(sample.depth) : 12),
              height: Number(sample.height) || 30,
              mountBottom: sample.mountBottom ?? 54,
              styleId: input.styleId,
              fillerBillingRole: "primary",
              fillerTotalWidth: width,
              numberOfDoors: 0,
              numberOfDrawers: 0,
            } as PlacedCabinet);
          } else if (width > 0.1) {
            findings.push({
              ruleId: "range-no-side-filler",
              code: "corner-upper-sliver-open",
              severity: "warning",
              title: `${formatFillerInches(width)} open in the upper row at the corner on ${label}`,
              detail: "The uppers followed the bases toward the range; the line sells no wall filler for the space left at the corner (corner upper-row filler is an open call for Tom).",
            });
          }
        }

        // One board in the opening against the corner.
        const lastEdge = plan.d > 0
          ? Math.max(...plan.block.map((piece) => piece.end)) + delta
          : Math.min(...plan.block.map((piece) => piece.start)) + delta;
        const fillStart = plan.d > 0 ? lastEdge : lastEdge - plan.total;
        const suggestion = catalogFillerForGap(input.fillerCatalog, plan.total, "base");
        const where = plan.corner ? `against ${plan.corner.item.masterCode}` : "at the inside corner";
        const moved = rangeMoves ? `${range.item.masterCode} slid ${formatFillerInches(gap)} (the range may shift; the hookup can move)` : `the bases past it slid ${formatFillerInches(gap)} toward ${range.item.masterCode}`;
        if (suggestion) {
          const spot = wallPlacementAt(fillStart, plan.total, 24, wallId as WallSide, room);
          working.push({
            uid: input.makeUid(),
            cabinetId: suggestion.id,
            masterCode: suggestion.masterCode,
            description: fittedCatalogFillerDescription(suggestion, plan.total),
            category: suggestion.category ?? "Filler",
            subCategory: suggestion.subCategory ?? "Filler",
            placement: "base",
            ...spot,
            width: plan.total,
            depth: 24,
            height: standardHeight("base"),
            styleId: input.styleId,
            fillerBillingRole: "primary",
            fillerTotalWidth: plan.total,
            numberOfDoors: 0,
            numberOfDrawers: 0,
          } as PlacedCabinet);
          notes.push(`Range sliver on ${label}: the ${formatFillerInches(gap)} beside ${range.item.masterCode} moved to the corner; ${moved}, and a ${suggestion.masterCode} cut to ${formatFillerInches(plan.total)} closes it ${where}. No filler stays beside the range.`);
        } else {
          notes.push(`Range sliver on ${label}: the ${formatFillerInches(gap)} beside ${range.item.masterCode} moved to the corner; ${moved}. The line sells no filler for ${formatFillerInches(plan.total)}, so it stays open ${where}.`);
          findings.push({
            ruleId: "range-no-side-filler",
            code: "corner-sliver-no-filler",
            severity: "warning",
            title: `${formatFillerInches(plan.total)} open ${where} on ${label}`,
            detail: "The leftover beside the range was moved to the corner, but the line sells no filler that size.",
          });
        }
      }
    }
  }
  return { placed: working, notes, findings, moves };
}
