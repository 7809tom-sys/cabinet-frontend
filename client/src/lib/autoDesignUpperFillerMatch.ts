/**
 * Tom, Dec 8 2026, 4:54 PM ET (t1169u "yes", two close-ups of dark green cabinets): in the base row a narrow
 * filler strip sits between two base cabinets, and directly above that seam the upper row has NO filler: an open
 * vertical gap with bare wall between two uppers, near a corner / angled upper. His rule: wherever Auto Design
 * places a base filler, the upper row gets a matching wall filler at the same position and width so the seams line
 * up and no bare wall shows; with no wall filler SKU in the line, the neighboring upper is widened to close the gap
 * (real catalog widths only); if neither works it is named in the design review. This also answers the open
 * question about filling the corner upper row (AD-38 Q1): use the matching wall filler.
 *
 * Root cause: base fillers are created by many passes (the 15-rule repack gap filler,
 * autoDesignFifteenRepack.ts:1125 and :1288, placeholder FILL-x at :1136/:1298, the minimum-filler, seam, blind-corner and
 * tighten passes). The wall row is tiled apart from them, once, by the repack's wall level and matchUppersToBases,
 * one box per base (autoDesignUpperMatch.ts:308-495); a base filler has no upper of its own, so the two uppers beside
 * it simply stop short of each other. No pass compares the filler row to the upper row afterwards: the earlier
 * widenUppersBesideBridge pass only looks beside the range bridge.
 *
 * This pass runs last, after widenUppersBesideBridge. For each base filler on a wall it checks the upper band
 * above it. It does nothing where an upper-band piece already covers the filler (a wall filler, a tall cabinet or a
 * fridge with its own upper, a pass that already closed the gap: no double fill), where a window's 3 in clearance or
 * a door sits, where there is no upper on one side, or where the gap borders the range bridge group (its own
 * pass). Otherwise the bare wall G between the two neighbors is closed with:
 *  1. one catalog wall filler cut to G (soft 3 in cap) - at the base filler's own seam and width when G is that
 *     same span - else
 *  2. (Tom, Dec 8 7:50 PM ET, t1170u: "the cabinet line is irrelevant") the base row's own convention: an unpriced
 *     FILL-x placeholder of the same width on the same seam, named "filler-sku-missing" for ordering, else
 *  3. only if the placeholder would cross an opening: the neighboring plain upper widened to the exact stock width,
 *  4. else a review finding names the open wall.
 * Nothing here moves a cabinet, the bridge, the microwave or the range.
 */
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { formatFillerInches } from "./autoDesignFillerConsolidation";
import { spanOnWall } from "./autoDesignSlideRunsToCorner";
import { autoDesignStandardUpperRows, offHeightUppersAtWidth } from "./autoDesignWallCabinets";
import { crossesWindowOrDoor } from "./autoDesignTightenOpenings";
import { isThinSpacer } from "./autoDesignUpperMatch";
import { fillersAtOpenRunEnds } from "./autoDesignOpenEndFillers";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import {
  WALL_OPENING_CLEARANCE_IN, cabinetWall, dim, footprintDepth, isCornerCabinet, isFillerItem, isPanelItem, isRefrigerator,
  isRefrigeratorEndPanel,
  wallPlacementAt, wallRunFrame, type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening, type WallSide,
} from "./design";

const EPS = 0.06;
const SEAM_TOL_IN = 0.3;
/** Soft filler cap (Tom, Dec 1 2026: "cap is 2.5 in", "3 in cap"; inch numbers are soft). */
export const UPPER_FILLER_MATCH_CAP_IN = 3;
/** A wider hole than this over a base filler is something else (a window run, a hood), not the filler's seam. */
const MAX_GAP_IN = 6;

/** Same width text as the base row's FILL-x placeholder (autoDesignFifteenRepack fmt): 1.75, 3, 2.25. */
function fmtPlaceholderIn(n: number): string {
  return String(Math.round(n * 100) / 100);
}

type Piece = { item: PlacedCabinet; start: number; end: number };

function isUpperLevel(p: PlacedCabinet): boolean {
  return p.placement === "wall" || (p.placement === "appliance" && (Number(p.mountBottom) || 0) > 30);
}

/** Anything that hangs in the upper band: uppers, appliances up there, tall boards and cabinets, the refrigerator bay. */
function blocksUpperRow(p: PlacedCabinet): boolean {
  if (isUpperLevel(p) || p.placement === "tall") return true;
  if (isRefrigerator(p) || p.refrigeratorAssemblyId || p.refrigeratorAssemblyRole) return true;
  return isPanelItem(p) && (Number(p.height) || 0) > 40;
}

function isCornerItem(p: PlacedCabinet): boolean {
  return isCornerCabinet(p.masterCode, p.description, p.cornerType);
}

export type UpperFillerMatchMove = { uid: string; kind: "upper-filler-match"; wallId: string; deltaAlongIn: number };

export function matchUpperFillersToBaseFillers(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  wallIds: readonly string[];
  openings?: readonly WallOpening[];
  /** The real catalog height the upper run used (30.25 for a frameless 30" class). Null = no uppers. */
  heightIn: number | null;
  wallCatalog: readonly DesignCabinet[];
  fillerCatalog: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  capIn?: number;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): { placed: PlacedCabinet[]; notes: string[]; findings: DesignerReviewFinding[]; moves: UpperFillerMatchMove[] } {
  const { room } = input;
  const cap = input.capIn ?? UPPER_FILLER_MATCH_CAP_IN;
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  const moves: UpperFillerMatchMove[] = [];
  let working: PlacedCabinet[] = [...input.placed];
  const height = input.heightIn;
  if (height == null) return { placed: working, notes, findings, moves };
  const standard = autoDesignStandardUpperRows(input.wallCatalog, height);
  const openings = input.openings ?? [];

  const isPlainUpper = (p: PlacedCabinet): boolean => p.placement === "wall" && !isPanelItem(p) && !isCornerItem(p) && !isFillerItem(p)
    && /^W-?\d/i.test(p.masterCode ?? "") && Math.abs((Number(p.height) || 0) - height) <= 0.5;
  const isBridgeBody = (p: PlacedCabinet): boolean => isUpperLevel(p) && !isFillerItem(p) && !isPanelItem(p) && (
    p.placement === "appliance" || p.overRangeMicrowaveBridge === true || /^HOOD|^MW/i.test(p.masterCode ?? "") || /bridge/i.test(p.subCategory ?? "")
    || (p.placement === "wall" && (Number(p.height) || 0) < height - 0.5));
  // The bridge body, or a 3/4 in board touching one: the range's own upper group.
  const isRangeBridgePiece = (p: PlacedCabinet, wallId: string): boolean => {
    if (isBridgeBody(p)) return true;
    if (!isThinSpacer(p, Number(p.width) || 0)) return false;
    const mine = spanOnWall(p, wallId, room);
    if (!mine) return false;
    return working.some((other) => other.uid !== p.uid && isBridgeBody(other) && cabinetWall(other, room) === wallId && (() => {
      const o = spanOnWall(other, wallId, room);
      return o != null && (Math.abs(o.end - mine.start) <= 0.3 || Math.abs(o.start - mine.end) <= 0.3);
    })());
  };

  for (const wallId of input.wallIds) {
    const frame = wallRunFrame(wallId, room);
    if (!frame) continue;
    const label = input.wallLabelOf?.(wallId) ?? wallId;
    const spans = (pick: (p: PlacedCabinet) => boolean): Piece[] => working
      .filter((p) => pick(p) && (cabinetWall(p, room) === wallId || isCornerItem(p)))
      .flatMap((item) => {
        const span = spanOnWall(item, wallId, room);
        return span ? [{ item, ...span }] : [];
      });
    const baseFillers = spans((p) => p.placement === "base" && isFillerItem(p) && !isPanelItem(p) && cabinetWall(p, room) === wallId)
      .filter((piece) => piece.end - piece.start > 0.1)
      .sort((a, b) => a.start - b.start);
    // Tom, Dec 8 2026 (t1171u): a base filler at a wall-less run end is never placed (the open-end guard drops it),
    // so it is never mirrored either.
    const openEnd = new Set(fillersAtOpenRunEnds(working, room, openings).map((hit) => hit.filler.uid));
    for (const filler of baseFillers) {
      if (openEnd.has(filler.item.uid)) continue;
      const mid = (filler.start + filler.end) / 2;
      const upperPieces = spans(blocksUpperRow).sort((a, b) => a.start - b.start);
      // Already covered above (a wall filler, a tall cabinet, the fridge bay, a box over the seam): nothing to do.
      if (upperPieces.some((piece) => piece.start <= mid && piece.end >= mid)) continue;
      const left = upperPieces.filter((piece) => piece.end <= mid).sort((a, b) => b.end - a.end)[0];
      const right = upperPieces.filter((piece) => piece.start >= mid).sort((a, b) => a.start - b.start)[0];
      if (!left || !right) continue; // no upper on one side: nothing hangs here
      // Rich, Nov 19 2026: no board on the refrigerator panel side; that seam is the fridge bay's to close.
      if (isRefrigeratorEndPanel(left.item) || isRefrigeratorEndPanel(right.item)) continue;
      const gapStart = left.end;
      const gapEnd = right.start;
      const gap = gapEnd - gapStart;
      if (gap < 0.1 || gap > MAX_GAP_IN) continue;
      // A window's 3 in clearance or a door over this seam: the wall stays open there on purpose.
      const wallSide = wallId;
      if (openings.some((opening) => opening.side === wallSide && (opening.kind === "window" || opening.kind === "door")
        && gapStart < opening.offset + opening.width + (opening.kind === "window" ? WALL_OPENING_CLEARANCE_IN : 0) - EPS
        && gapEnd > opening.offset - (opening.kind === "window" ? WALL_OPENING_CLEARANCE_IN : 0) + EPS)) continue;
      // The gap beside the range bridge group has its own pass (widenUppersBesideBridge); no double handling.
      if (isRangeBridgePiece(left.item, wallId) || isRangeBridgePiece(right.item, wallId)) continue;

      const sameSeam = Math.abs(gapStart - filler.start) <= SEAM_TOL_IN && Math.abs(gapEnd - filler.end) <= SEAM_TOL_IN;
      const sample = [left.item, right.item].find((p) => p.placement === "wall" && !isCornerItem(p)) ?? left.item;
      const fillerDepth = (Number(sample.depth) > 0 && Number(sample.depth) <= 15 ? Number(sample.depth) : 12);
      const wallFiller = gap <= cap + EPS ? catalogFillerForGap(input.fillerCatalog, gap, "wall") : null;
      if (wallFiller) {
        const spot = wallPlacementAt(gapStart, gap, fillerDepth, wallId as WallSide, room);
        const piece: PlacedCabinet = {
          uid: input.makeUid(), cabinetId: wallFiller.id, masterCode: wallFiller.masterCode, description: fittedCatalogFillerDescription(wallFiller, gap),
          category: wallFiller.category ?? "Filler", subCategory: wallFiller.subCategory ?? "Filler", placement: "wall", ...spot,
          width: gap, depth: fillerDepth, height: Number(sample.height) || height, mountBottom: sample.mountBottom ?? 54,
          styleId: input.styleId, fillerBillingRole: "primary", fillerTotalWidth: gap, numberOfDoors: 0, numberOfDrawers: 0,
        } as PlacedCabinet;
        if (crossesWindowOrDoor(piece, openings, room)) continue;
        working = [...working, piece];
        moves.push({ uid: piece.uid, kind: "upper-filler-match", wallId, deltaAlongIn: 0 });
        notes.push(`Upper filler over the ${formatFillerInches(filler.end - filler.start)} base filler on ${label}: a ${formatFillerInches(gap)} ${wallFiller.masterCode} wall filler${sameSeam ? " on the same seam" : ""} closes the bare wall between ${left.item.masterCode} and ${right.item.masterCode}.`);
        continue;
      }
      // Tom, Dec 8 2026, 7:50 PM ET (t1170u): "the cabinet line is irrelevant": the upper mirrors the base filler on every
      // line. With no wall filler SKU, the same unpriced FILL-x placeholder the base row uses (autoDesignFifteenRepack
      // makePlaceholderFiller): same width, same seam, cabinetId 0, no SKU or price invented, named for ordering.
      {
        const widthText = fmtPlaceholderIn(gap);
        const spot = wallPlacementAt(gapStart, gap, fillerDepth, wallId as WallSide, room);
        const placeholder: PlacedCabinet = {
          uid: input.makeUid(), cabinetId: 0, masterCode: `FILL-${widthText}`, description: `${widthText}" wall filler (unpriced placeholder)`,
          category: "Filler", subCategory: "Filler", placement: "wall", ...spot,
          width: gap, depth: fillerDepth, height: Number(sample.height) || height, mountBottom: sample.mountBottom ?? 54,
          styleId: input.styleId, fillerBillingRole: "primary", fillerTotalWidth: gap, numberOfDoors: 0, numberOfDrawers: 0,
          fieldModificationNote: `Line sells no wall filler SKU: unpriced placeholder, order a ${widthText}" filler`,
        } as PlacedCabinet;
        if (!crossesWindowOrDoor(placeholder, openings, room)) {
          working = [...working, placeholder];
          moves.push({ uid: placeholder.uid, kind: "upper-filler-match", wallId, deltaAlongIn: 0 });
          notes.push(`Upper filler over the ${formatFillerInches(filler.end - filler.start)} base filler on ${label}: the line sells no wall filler for ${formatFillerInches(gap)}, so a FILL-${widthText} placeholder${sameSeam ? " on the same seam" : ""} mirrors the base filler between ${left.item.masterCode} and ${right.item.masterCode}.`);
          findings.push({
            ruleId: "auto-design-rule-10",
            code: "filler-sku-missing",
            severity: "warning",
            title: `${widthText}" wall filler needs a filler SKU`,
            detail: `No filler SKU in the line covers ${widthText}" in the upper row on ${label}. Placeholder FILL-${widthText} added (unpriced) to mirror the base filler below.`,
            cabinetUid: placeholder.uid,
            cabinetCode: placeholder.masterCode,
          } as DesignerReviewFinding);
          continue;
        }
      }
      // Last resort (the placeholder would cross an opening): widen a neighboring plain upper to the exact stock width.
      const baseSeams = spans((p) => p.placement === "base" && !isFillerItem(p) && !isCornerItem(p)).flatMap((p) => [p.start, p.end]);
      const onSeam = (at: number) => baseSeams.some((seam) => Math.abs(seam - at) <= SEAM_TOL_IN);
      type Option = { piece: Piece; row: DesignCabinet; toRight: boolean; outerOnSeam: boolean };
      const options: Option[] = [];
      for (const [piece, toRight] of [[left, true], [right, false]] as const) {
        if (!isPlainUpper(piece.item) || piece.item.glassDoor) continue;
        const wanted = piece.end - piece.start + gap;
        const depth = Number(piece.item.depth) || 12;
        const row = standard.filter((candidate) => Math.abs(dim(candidate.width, 0) - wanted) <= EPS && Math.abs(footprintDepth(candidate) - depth) <= 0.5)
          .sort((a, b) => Math.abs(footprintDepth(a) - depth) - Math.abs(footprintDepth(b) - depth) || a.masterCode.localeCompare(b.masterCode))[0];
        if (row) options.push({ piece, row, toRight, outerOnSeam: onSeam(toRight ? piece.start : piece.end) });
      }
      options.sort((a, b) => Number(b.outerOnSeam) - Number(a.outerOnSeam) || (a.piece.end - a.piece.start) - (b.piece.end - b.piece.start));
      let closed = false;
      for (const option of options) {
        const { piece, row, toRight } = option;
        const width = dim(row.width, 0);
        const start = toRight ? piece.start : piece.end + gap - width;
        const rowDepth = footprintDepth(row);
        const replacement: PlacedCabinet = {
          uid: input.makeUid(), cabinetId: row.id, masterCode: row.masterCode, description: row.description, category: row.category, subCategory: row.subCategory,
          placement: "wall", ...wallPlacementAt(start, width, rowDepth, wallId as WallSide, room), width, depth: rowDepth, height: dim(row.height, height),
          // t1174u: the run's height and top line, never the old box's own height.
          mountBottom: (Number(piece.item.mountBottom ?? 54) + (Number(piece.item.height) || height)) - dim(row.height, height), numberOfDoors: row.numberOfDoors, numberOfDrawers: row.numberOfDrawers,
          catalogImageUrl: row.catalogImageUrl ?? null, constructionMethod: row.constructionMethod ?? null, styleId: input.styleId,
        } as PlacedCabinet;
        if (crossesWindowOrDoor(replacement, openings, room)) continue;
        // It may not run into anything else that hangs there.
        const clash = spans(blocksUpperRow).some((other) => other.item.uid !== piece.item.uid
          && start < other.end - EPS && start + width > other.start + EPS);
        if (clash) continue;
        working = [...working.filter((p) => p.uid !== piece.item.uid), replacement];
        moves.push({ uid: replacement.uid, kind: "upper-filler-match", wallId, deltaAlongIn: 0 });
        notes.push(`Upper over the ${formatFillerInches(filler.end - filler.start)} base filler on ${label}: the line sells no wall filler for ${formatFillerInches(gap)}, so ${piece.item.masterCode} was widened to ${row.masterCode} to close the bare wall.`);
        closed = true;
        break;
      }
      if (!closed) {
        const offHeight = [left, right].filter((piece) => isPlainUpper(piece.item))
          .flatMap((piece) => offHeightUppersAtWidth(input.wallCatalog, height, piece.end - piece.start + gap, Number(piece.item.depth) || 12));
        if (offHeight.length) {
          findings.push({
            ruleId: "uppers-match-bases",
            code: "upper-width-not-at-run-height",
            severity: "warning",
            title: `No ${formatFillerInches(height)} tall upper in the width that closes ${label}'s gap`,
            detail: `The line sells ${Array.from(new Set(offHeight.map((row) => row.masterCode))).join(", ")} only at another height; every upper in the run matches the run's height, so it was not used.`,
            cabinetUid: left.item.uid,
            cabinetCode: left.item.masterCode,
          } as DesignerReviewFinding);
        }
        findings.push({
          ruleId: "uppers-match-bases",
          code: "upper-filler-missing",
          severity: "warning",
          title: `${formatFillerInches(gap)} of bare wall above the base filler on ${label}`,
          detail: `The base filler at ${formatFillerInches(filler.start)}-${formatFillerInches(filler.end)} has no matching upper filler: the line sells no wall filler that covers ${formatFillerInches(gap)} and no wall cabinet width closes the gap exactly.`,
          cabinetUid: left.item.uid,
          cabinetCode: left.item.masterCode,
        } as DesignerReviewFinding);
      }
    }
  }
  return { placed: working, notes, findings, moves };
}
