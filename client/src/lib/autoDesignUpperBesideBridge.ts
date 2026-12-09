/**
 * Tom, Dec 7 2026, 10:24 PM ET (t1167u, close-up 3D of the range wall): "need to fix the wall cabinet
 * to the right of the microwave, the cabinet needs to be larger and no space but can add a filler with
 * the wider cabinet." A narrow wall cabinet hung beside the over-the-range microwave bridge with open
 * wall between it and the next upper.
 *
 * Root cause: the bridge (W3012 over the range, MW-30) and its 3/4 in board are carried with the range
 * by the slide passes, but the uppers beside them are placed once, by matchUppersToBases, one box per
 * base (autoDesignUpperMatch.ts: the pickWidth/rows block). It takes the widest stock box that fits
 * the BASE's span, right-aligned to the base (or clipped by the board/window), so a base of 21 in under
 * a 20 1/4 in opening (21 minus the 3/4 in board) gets a W18 and 2 1/4 in of bare wall beside the board.
 * Nothing afterwards looks at the upper row's open inches: the later passes (gap closers, sliver pass,
 * minimum filler) measure and fill the base row, and the wall row is only re-matched, never closed.
 *
 * This pass runs last over each range group that has an upper (bridge/MW/hood). Per side, from the
 * group's outer edge (past its 3/4 in board) to the next hard stop (a corner upper, any non-standard
 * upper such as a fridge cap, a window's 3 in clearance, the end of the wall), it takes the plain
 * uppers and loose upper fillers in between and, if open wall remains:
 *  1. widens one plain upper to a real stock width of the line (never an invented SKU), then
 *  2. (Tom, Dec 8 2026, 7:57 PM ET, t1173u: NEVER a filler on either side of the bridge or its 3/4 in board)
 *     the first upper always butts the board; whatever a stock width cannot close goes as ONE wall filler
 *     (catalog, else the unpriced FILL-x placeholder: t1170u) between two uppers of the run, or at the far
 *     end of the run when a wall end, a corner upper or a tall piece closes it (never a window, a door or a
 *     wall-less end: t1171u). An upper that sat on a base seam keeps an edge on a base seam.
 * Candidates are ranked: least filler first, then most seams over base seams, then the least movement, then the wider box.
 * Everything is re-laid flush from the group's edge, so no wall shows. Nothing moves when the line
 * has no legal way to close it; that is named in the review instead. The bridge,
 * the microwave and the range never move, so the microwave stays centered over the range.
 */
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { isBridgeHalfInchFiller } from "./bridgeHalfInchFillers";
import { isProtectedCornerFiller, formatFillerInches } from "./autoDesignFillerConsolidation";
import { isRequiredBlindCornerFillerGroupId } from "./blindCornerRequiredFiller";
import { spanOnWall } from "./autoDesignSlideRunsToCorner";
import { autoDesignStandardUpperRows, offHeightUppersAtWidth } from "./autoDesignWallCabinets";
import { crossesWindowOrDoor } from "./autoDesignTightenOpenings";
import { isThinSpacer } from "./autoDesignUpperMatch";
import { runEndHasWall } from "./autoDesignOpenEndFillers";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import {
  WALL_OPENING_CLEARANCE_IN, cabinetWall, dim, footprintDepth, isCornerCabinet, isFillerItem, isPanelItem, isRangeOrOven, isRefrigerator, isRefrigeratorEndPanel, wallPlacementAt, wallRunFrame,
  type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening, type WallSide,
} from "./design";

const EPS = 0.06;
const SEAM_TOL_IN = 0.3;
/** Marker: the line sells no wall filler for the leftover, so the unpriced FILL-x placeholder goes in. */
const PLACEHOLDER = { id: 0, masterCode: "FILL", width: "0" } as unknown as CatalogFillerCandidate;
/** A bigger hole than a 12 in box plus the cap is a deliberate opening (window, hood run), not a sliver. */
const MAX_OPEN_IN = 15;
/** Soft filler cap (Tom, Dec 1 2026: "cap is 2.5 in", "3 in cap"; inch numbers are soft). */
export const UPPER_BESIDE_BRIDGE_CAP_IN = 3;

export type UpperBesideBridgeMove = { uid: string; kind: "upper-beside-bridge"; wallId: string; deltaAlongIn: number };

type Piece = { item: PlacedCabinet; start: number; end: number };

function isUpperLevel(p: PlacedCabinet): boolean {
  return p.placement === "wall" || (p.placement === "appliance" && (Number(p.mountBottom) || 0) > 30);
}

function blocksUpperRow(p: PlacedCabinet): boolean {
  if (isUpperLevel(p) || p.placement === "tall") return true;
  if (isRefrigerator(p) || p.refrigeratorAssemblyId || p.refrigeratorAssemblyRole) return true;
  return isPanelItem(p) && (Number(p.height) || 0) > 40;
}

function isCornerItem(p: PlacedCabinet): boolean {
  return isCornerCabinet(p.masterCode, p.description, p.cornerType);
}

/** A loose upper filler this pass may re-cut: not a bridge board, a required blind-corner filler or a protected corner board. */
function isLooseUpperFiller(p: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  if (p.placement !== "wall" || !isFillerItem(p) || isPanelItem(p)) return false;
  if (isBridgeHalfInchFiller(p) || isRequiredBlindCornerFillerGroupId(p.fillerPieceGroupId)) return false;
  return !isProtectedCornerFiller(p, placed, room);
}

function shiftOnWall(p: PlacedCabinet, delta: number, wallId: string, room: RoomData): PlacedCabinet {
  const frame = wallRunFrame(wallId, room)!;
  const next: PlacedCabinet = { ...p, x: p.x + frame.tangent.x * delta, y: p.y + frame.tangent.y * delta };
  if (typeof p.wallOffset === "number") next.wallOffset = p.wallOffset + delta;
  return next;
}

export function widenUppersBesideBridge(input: {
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
}): { placed: PlacedCabinet[]; notes: string[]; findings: DesignerReviewFinding[]; moves: UpperBesideBridgeMove[] } {
  const { room } = input;
  const cap = input.capIn ?? UPPER_BESIDE_BRIDGE_CAP_IN;
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  const moves: UpperBesideBridgeMove[] = [];
  let working: PlacedCabinet[] = [...input.placed];
  const height = input.heightIn;
  if (height == null) return { placed: working, notes, findings, moves };
  const standard = autoDesignStandardUpperRows(input.wallCatalog, height);
  if (!standard.length) return { placed: working, notes, findings, moves };

  const isPlainUpper = (p: PlacedCabinet): boolean => p.placement === "wall" && !isPanelItem(p) && !isCornerItem(p) && !isFillerItem(p)
    && /^W-?\d/i.test(p.masterCode ?? "") && Math.abs((Number(p.height) || 0) - height) <= 0.5;

  for (const wallId of input.wallIds) {
    const frame = wallRunFrame(wallId, room);
    if (!frame) continue;
    const label = input.wallLabelOf?.(wallId) ?? wallId;
    const wallStart = Math.max(0, frame.runStart);
    const wallEnd = frame.runEnd;
    const spans = (pick: (p: PlacedCabinet) => boolean): Piece[] => working
      .filter((p) => pick(p) && (cabinetWall(p, room) === wallId || isCornerItem(p)))
      .flatMap((item) => {
        const span = spanOnWall(item, wallId, room);
        return span ? [{ item, ...span }] : [];
      });
    const seen = new Set<string>();
    for (const side of ["end", "start"] as const) {
      const d = side === "end" ? 1 : -1;
      // The group's upper-level pieces over each range (bridge, microwave, hood). A bridge a 3/4 in board moved off
      // the range still counts: it only has to overlap the range's span.
      const groups = new Map<string, Piece[]>();
      for (const range of working.filter((p) => !isUpperLevel(p) && p.placement === "appliance" && isRangeOrOven(p.masterCode, p.description)
        && !/^MW|^HOOD/i.test(p.masterCode ?? "") && cabinetWall(p, room) === wallId)) {
        const rs = spanOnWall(range, wallId, room);
        if (!rs) continue;
        const over = spans((p) => isUpperLevel(p) && !isPanelItem(p) && !isFillerItem(p)
          && (p.placement === "appliance" || p.overRangeMicrowaveBridge === true || /^HOOD|^MW/i.test(p.masterCode ?? "") || /bridge/i.test(p.subCategory ?? "")
            || (Number(p.height) || 0) < height - 0.5))
          .filter((piece) => piece.end > rs.start + 0.5 && piece.start < rs.end - 0.5);
        if (over.length) groups.set(range.uid, over);
      }
      for (const [rangeUid, members] of Array.from(groups.entries())) {
        const key = `${rangeUid}:${side}`;
        if (seen.has(key)) continue;
        seen.add(key);
        // Everything that hangs in the upper band: uppers, appliances up there, tall boards and the refrigerator bay.
        const uppers = (): Piece[] => spans(blocksUpperRow).sort((a, b) => a.start - b.start);
        let edge = d > 0 ? Math.max(...members.map((m) => m.end)) : Math.min(...members.map((m) => m.start));
        // Absorb the 3/4 in board(s) beside the bridge: they stay put and the first box starts after them.
        for (let guard = 0; guard < 3; guard += 1) {
          const board = uppers().find((p) => isThinSpacer(p.item, p.end - p.start) && (d > 0 ? Math.abs(p.start - edge) <= 0.3 : Math.abs(p.end - edge) <= 0.3));
          if (!board) break;
          edge = d > 0 ? board.end : board.start;
        }
        // Walk outward: plain uppers and loose upper fillers belong to the chain; anything else is the stop.
        const beyond = uppers().filter((p) => (d > 0 ? p.start >= edge - EPS : p.end <= edge + EPS)
          && !members.some((m) => m.item.uid === p.item.uid))
          .sort((a, b) => (d > 0 ? a.start - b.start : b.end - a.end));
        const chain: Piece[] = [];
        let stop = d > 0 ? wallEnd : wallStart;
        // What closes the far end of the run: only a wall end, a corner upper or a tall piece may take a filler there.
        let farEndTakesFiller = runEndHasWall(wallId, d > 0 ? "end" : "start", room);
        for (const piece of beyond) {
          if (isPlainUpper(piece.item) || isLooseUpperFiller(piece.item, working, room)) { chain.push(piece); continue; }
          stop = d > 0 ? piece.start : piece.end;
          const it = piece.item;
          // A diagonal corner upper (the lazy Susan's DCW) starts its leg with a cabinet, never a filler (Nov 18 rule).
          // Rich, Nov 19 2026: never a board on the refrigerator panel side, so the fridge bay (its panel, its
          // upper) is not a far end that takes the leftover; a pantry or other tall cabinet is.
          const fridgeSide = isRefrigerator(it) || Boolean(it.refrigeratorAssemblyId || it.refrigeratorAssemblyRole) || isRefrigeratorEndPanel(it);
          farEndTakesFiller = !fridgeSide && ((isCornerItem(it) && !/diagonal|^DCW/i.test(`${it.masterCode} ${it.description ?? ""} ${it.cornerType ?? ""}`)) || it.placement === "tall"
            || (isPanelItem(it) && (Number(it.height) || 0) > 40 && !isThinSpacer(it, piece.end - piece.start)));
          break;
        }
        for (const opening of input.openings ?? []) {
          if (opening.side !== wallId || (opening.kind !== "window" && opening.kind !== "door")) continue;
          const clearance = opening.kind === "window" ? WALL_OPENING_CLEARANCE_IN : 0;
          if (d > 0 && opening.offset - clearance >= edge - EPS && opening.offset - clearance < stop) { stop = opening.offset - clearance; farEndTakesFiller = false; }
          if (d < 0 && opening.offset + opening.width + clearance <= edge + EPS && opening.offset + opening.width + clearance > stop) { stop = opening.offset + opening.width + clearance; farEndTakesFiller = false; }
        }
        // Chain members past the stop (a window cut between them) are not ours.
        const inReach = chain.filter((p) => (d > 0 ? p.end <= stop + EPS : p.start >= stop - EPS));
        const cabinets = inReach.filter((p) => !isLooseUpperFiller(p.item, working, room));
        const looseFillers = inReach.filter((p) => isLooseUpperFiller(p.item, working, room));
        if (cabinets.length === 0) continue;
        const reach = Math.abs(stop - edge);
        const cabinetWidth = cabinets.reduce((sum, p) => sum + (p.end - p.start), 0);
        const open = reach - cabinetWidth; // loose fillers are re-cut, so their inches count as open
        if (open < 0.1 || open > MAX_OPEN_IN) continue;
        if (cabinets.some((p) => p.item.glassDoor)) continue; // no partial glass runs: leave them to the glass pass
        const baseSeams = spans((p) => !isUpperLevel(p) && !isCornerItem(p) && !isFillerItem(p) && !isPanelItem(p) && p.placement !== "tall" && !isRefrigerator(p))
          .flatMap((p) => [p.start, p.end]);
        const onBaseSeam = (at: number) => baseSeams.some((s) => Math.abs(s - at) <= SEAM_TOL_IN);

        // Candidates: widen cabinet k to row R, one filler of r inches at the near or far end of the chain.
        type Plan = { k: number; row: DesignCabinet | null; width: number; filler: CatalogFillerCandidate | null; r: number; slot: number; score: number; travel: number; layout: Array<{ piece: Piece | null; width: number; filler?: boolean }> };
        const plans: Plan[] = [];
        const ordered = [...cabinets].sort((a, b) => (d > 0 ? a.start - b.start : b.end - a.end));
        ordered.forEach((target, k) => {
          const w0 = target.end - target.start;
          const depth = Number(target.item.depth) || 12;
          const rows = [null, ...standard.filter((row) => {
            const w = dim(row.width, 0);
            return w > w0 + EPS && w <= w0 + open + EPS && (Math.abs(footprintDepth(row) - depth) <= 0.5);
          })] as Array<DesignCabinet | null>;
          for (const row of rows) {
            const width = row ? dim(row.width, 0) : w0;
            const r = open - (width - w0);
            if (r < -EPS) continue;
            const needsFiller = r > 0.1;
            if (needsFiller && r > cap + EPS) continue;
            // Tom, Dec 8 2026 (t1170u, "the cabinet line is irrelevant"): no wall filler SKU = the unpriced FILL-x placeholder.
            const filler = needsFiller ? (catalogFillerForGap(input.fillerCatalog, r, "wall") ?? PLACEHOLDER) : null;
            // Tom, Dec 8 2026, 7:57 PM ET (t1173u): NEVER a filler beside the bridge or its board, so never slot 0. The
            // leftover goes between two cabinets of the run (slot 1..n-1) or to the far end of the run (slot n), and the
            // far end only when a wall end, a corner upper or a tall piece closes it (never a window, a door or an open,
            // wall-less end: t1171u).
            const slots = needsFiller
              ? ordered.map((_, index) => index).filter((index) => index > 0).concat(farEndTakesFiller ? [ordered.length] : [])
              : [-1];
            for (const slot of slots) {
              const layout: Plan["layout"] = [];
              ordered.forEach((entry, index) => {
                if (index === slot) layout.push({ piece: null, width: r, filler: true });
                layout.push({ piece: entry, width: index === k ? width : entry.end - entry.start });
              });
              if (slot === ordered.length) layout.push({ piece: null, width: r, filler: true });
              // Seams between consecutive boxes that land on a base seam, and how far the cabinets move.
              let at = edge;
              let score = 0;
              let travel = 0;
              for (const entry of layout) {
                const far = at + d * entry.width;
                if (!entry.filler && onBaseSeam(far)) score += 1;
                if (entry.piece) travel += Math.abs((d > 0 ? at : far) - entry.piece.start);
                at = far;
              }
              // Uppers follow the bases: a cabinet keeps as many edges on base seams as it had.
              let cursor = edge;
              let broke = false;
              for (const entry of layout) {
                const far = cursor + d * entry.width;
                if (entry.piece) {
                  // As many of its edges stay on base seams as before (an upper matched to its base stays matched).
                  const before = Number(onBaseSeam(entry.piece.start)) + Number(onBaseSeam(entry.piece.end));
                  const after = Number(onBaseSeam(cursor)) + Number(onBaseSeam(far));
                  // The widened box itself changes width, so it only has to keep one edge on a seam if it had one.
                  const need = entry.piece === ordered[k] && Math.abs(entry.width - (entry.piece.end - entry.piece.start)) > EPS ? Math.min(before, 1) : before;
                  if (after < need) broke = true;
                }
                cursor = far;
              }
              if (broke) continue;
              plans.push({ k, row, width, filler, r: Math.max(0, r), slot, score, travel, layout });
            }
          }
        });
        if (!plans.length) {
          if (open >= 0.25) {
            const offHeight = cabinets.flatMap((piece) => offHeightUppersAtWidth(input.wallCatalog, height, piece.end - piece.start + open, Number(piece.item.depth) || 12));
            if (offHeight.length) {
              findings.push({
                ruleId: "uppers-match-bases",
                code: "upper-width-not-at-run-height",
                severity: "warning",
                title: `No ${formatFillerInches(height)} tall upper in the width that closes the gap beside the bridge on ${label}`,
                detail: `The line sells ${Array.from(new Set(offHeight.map((row) => row.masterCode))).join(", ")} only at another height; every upper in the run matches the run's height, so it was not used.`,
                cabinetUid: cabinets[0]!.item.uid,
                cabinetCode: cabinets[0]!.item.masterCode,
              } as DesignerReviewFinding);
            }
            findings.push({
              ruleId: "uppers-match-bases",
              code: "upper-beside-bridge-open",
              severity: "warning",
              title: `${formatFillerInches(open)} of bare wall beside the microwave on ${label}`,
              detail: `The upper beside the microwave bridge leaves ${formatFillerInches(open)} open; the line sells no wider wall cabinet that fits and no wall filler for the rest.`,
              cabinetUid: cabinets[0]!.item.uid,
              cabinetCode: cabinets[0]!.item.masterCode,
            } as DesignerReviewFinding);
          }
          continue;
        }
        // Least filler first, then seams on the base seams, then the wider box.
        plans.sort((a, b) => a.r - b.r || b.score - a.score || a.travel - b.travel || b.width - a.width || a.slot - b.slot);
        const chainUids = new Set(inReach.map((p) => p.item.uid));
        const outside = working.filter((p) => !chainUids.has(p.uid));
        for (const plan of plans) {
          const target = ordered[plan.k]!;
          const placedNow: PlacedCabinet[] = [];
          const placeholderFindings: DesignerReviewFinding[] = [];
          // t1174u: a filler is going in where a box the line sells only at another height would have closed it exactly.
          if (plan.filler) {
            const offHeight = cabinets.flatMap((piece) => offHeightUppersAtWidth(input.wallCatalog, height, piece.end - piece.start + open, Number(piece.item.depth) || 12));
            if (offHeight.length) {
              placeholderFindings.push({
                ruleId: "uppers-match-bases", code: "upper-width-not-at-run-height", severity: "warning",
                title: `No ${formatFillerInches(height)} tall upper in the width that closes the gap beside the bridge on ${label}`,
                detail: `The line sells ${Array.from(new Set(offHeight.map((row) => row.masterCode))).join(", ")} only at another height; every upper in the run matches the run's height, so a filler went in instead.`,
                cabinetUid: cabinets[0]!.item.uid, cabinetCode: cabinets[0]!.item.masterCode,
              } as DesignerReviewFinding);
            }
          }
          let at = edge;
          for (const entry of plan.layout) {
            const start = d > 0 ? at : at - entry.width;
            if (entry.filler) {
              const sample = cabinets[0]!.item;
              const f = plan.filler!;
              const fillerDepth = (Number(sample.depth) > 0 && Number(sample.depth) <= 15 ? Number(sample.depth) : 12);
              const common = {
                uid: input.makeUid(), placement: "wall", ...wallPlacementAt(start, entry.width, fillerDepth, wallId as WallSide, room),
                width: entry.width, depth: fillerDepth, height: Number(sample.height) || height, mountBottom: sample.mountBottom ?? 54,
                styleId: input.styleId, fillerBillingRole: "primary", fillerTotalWidth: entry.width, numberOfDoors: 0, numberOfDrawers: 0,
              };
              if (f === PLACEHOLDER) {
                const widthText = String(Math.round(entry.width * 100) / 100);
                placedNow.push({
                  ...common, cabinetId: 0, masterCode: `FILL-${widthText}`, description: `${widthText}" wall filler (unpriced placeholder)`,
                  category: "Filler", subCategory: "Filler", fieldModificationNote: `Line sells no wall filler SKU: unpriced placeholder, order a ${widthText}" filler`,
                } as PlacedCabinet);
                placeholderFindings.push({
                  ruleId: "auto-design-rule-10", code: "filler-sku-missing", severity: "warning",
                  title: `${widthText}" wall filler needs a filler SKU`,
                  detail: `No filler SKU in the line covers ${widthText}" in the upper row on ${label}. Placeholder FILL-${widthText} added (unpriced) at the end of the run past the microwave bridge.`,
                } as DesignerReviewFinding);
              } else {
                placedNow.push({
                  ...common, cabinetId: f.id, masterCode: f.masterCode, description: fittedCatalogFillerDescription(f, entry.width),
                  category: f.category ?? "Filler", subCategory: f.subCategory ?? "Filler",
                } as PlacedCabinet);
              }
            } else if (entry.piece) {
              const item = entry.piece.item;
              if (plan.row && entry.piece === target && Math.abs(entry.width - (target.end - target.start)) > EPS) {
                const row = plan.row;
                const rowDepth = footprintDepth(row);
                placedNow.push({
                  uid: input.makeUid(), cabinetId: row.id, masterCode: row.masterCode, description: row.description, category: row.category,
                  subCategory: row.subCategory, placement: "wall",
                  ...wallPlacementAt(start, entry.width, rowDepth, wallId as WallSide, room),
                  width: entry.width, depth: rowDepth, height: dim(row.height, height),
                  // t1174u: the run's height and top line, never the old box's own height.
                  mountBottom: (Number(item.mountBottom ?? 54) + (Number(item.height) || height)) - dim(row.height, height),
                  numberOfDoors: row.numberOfDoors, numberOfDrawers: row.numberOfDrawers, catalogImageUrl: row.catalogImageUrl ?? null,
                  constructionMethod: row.constructionMethod ?? null, styleId: input.styleId,
                } as PlacedCabinet);
              } else {
                const delta = start - entry.piece.start;
                placedNow.push(Math.abs(delta) > EPS ? shiftOnWall(item, delta, wallId, room) : item);
              }
            }
            at = d > 0 ? at + entry.width : at - entry.width;
          }
          // Nothing may overlap another upper-level piece that stays where it is, and nothing may newly cross a window or door.
          const clash = placedNow.some((n) => {
            const ns = spanOnWall(n, wallId, room);
            return ns != null && outside.some((o) => {
              if (!blocksUpperRow(o)) return false;
              const os = spanOnWall(o, wallId, room);
              return os != null && ns.start < os.end - EPS && ns.end > os.start + EPS;
            });
          });
          if (clash) continue;
          if (placedNow.some((p) => crossesWindowOrDoor(p, input.openings ?? [], room))) continue;
          working = [...outside, ...placedNow];
          findings.push(...placeholderFindings);
          const sideWord = d > 0 ? "right" : "left";
          const widened = plan.row && Math.abs(plan.width - (target.end - target.start)) > EPS
            ? `${target.item.masterCode} widened to ${plan.row.masterCode}`
            : `${target.item.masterCode} kept`;
          notes.push(`Upper beside the microwave on ${label} (${sideWord} side): ${widened}${plan.filler ? `, the ${formatFillerInches(plan.r)} leftover as a ${plan.filler === PLACEHOLDER ? "FILL placeholder" : plan.filler.masterCode} filler ${plan.slot >= ordered.length ? "at the far end of the run" : "between two uppers"} (never beside the bridge)` : ""}, so no wall shows (was ${formatFillerInches(open)} open).`);
          for (const entry of plan.layout) {
            if (entry.piece) moves.push({ uid: entry.piece.item.uid, kind: "upper-beside-bridge", wallId, deltaAlongIn: 0 });
          }
          break;
        }
      }
    }
  }
  return { placed: working, notes, findings, moves };
}
