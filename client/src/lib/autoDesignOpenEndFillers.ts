/**
 * Tom, Dec 8 2026, 7:52 PM ET (t1171u): "when a cabinet comes to the end of a run and has no wall there should
 * never be a filler at the end."
 *
 * A run end with no wall behind it (a peninsula's free end, an open side of an open-plan room, a door, or a run
 * that stops short in open floor) never takes a filler, in the base row or the upper row. A filler between two
 * cabinets, or against a wall, an inside corner, a tall cabinet or the refrigerator bay stays allowed.
 *
 * Fillers are placed by many passes (15-rule repack gap filler, minimum filler, seam fillers, tighten, the
 * range-sliver and upper passes). Rather than teach each of them, this guard runs as the last word on fillers and
 * drops any filler chain that ends a run at an open end; the run simply ends at the cabinet. Dropping is named in
 * the notes and the design review. Required corner fillers (blind-corner 3 in, miter pair, angled wedge,
 * provisional corner board, wall blind filler, the economic corner's 3 in filler) and refrigerator-assembly boards
 * are never touched.
 */
import { isRequiredBlindCornerFillerGroupId } from "./blindCornerRequiredFiller";
import { isEconomicCornerFiller } from "./autoDesignEconomyCorner";
import { isProtectedCornerFiller, formatFillerInches } from "./autoDesignFillerConsolidation";
import { spanOnWall } from "./autoDesignSlideRunsToCorner";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import {
  cabinetWall, isCornerCabinet, isFillerItem, isPanelItem, isRefrigerator, wallRunFrame, wallRunJoinAt,
  type PlacedCabinet, type RoomData, type WallOpening,
} from "./design";

const TOUCH_IN = 0.25;
const END_IN = 0.5;

type Piece = { item: PlacedCabinet; start: number; end: number };

function isUpperLevel(p: PlacedCabinet): boolean {
  return p.placement === "wall" || (p.placement === "appliance" && (Number(p.mountBottom) || 0) > 30);
}

function blocksUpperRow(p: PlacedCabinet): boolean {
  if (isUpperLevel(p) || p.placement === "tall") return true;
  if (isRefrigerator(p) || p.refrigeratorAssemblyId || p.refrigeratorAssemblyRole) return true;
  return isPanelItem(p) && (Number(p.height) || 0) > 40;
}

function blocksFloorRow(p: PlacedCabinet): boolean {
  return !isUpperLevel(p);
}

function isCornerItem(p: PlacedCabinet): boolean {
  return isCornerCabinet(p.masterCode, p.description, p.cornerType);
}

/** True when a wall (or the cabinets of the run that cuts this wall short) closes this end of the run. */
export function runEndHasWall(wallId: string, at: "start" | "end", room: RoomData): boolean {
  const frame = wallRunFrame(wallId, room);
  if (!frame) return false;
  // A peninsula starts on its parent run; its far end stands in open floor.
  if (frame.kind === "peninsula") return at === "start";
  // A standard wall a peninsula cuts short: the peninsula's cabinets close that end.
  if (at === "end" ? frame.runEnd < frame.length - END_IN : frame.runStart > END_IN) return true;
  return wallRunJoinAt(frame, at, room) != null;
}

function isGuardedFiller(p: PlacedCabinet, placed: readonly PlacedCabinet[], room: RoomData): boolean {
  if (!isFillerItem(p) || isPanelItem(p)) return false;
  if (isRequiredBlindCornerFillerGroupId(p.fillerPieceGroupId)) return false;
  // The economic corner's 3 in filler stands at the 24 in corner square (Tom, Nov 19 2026): a corner board, not a run end.
  if (isEconomicCornerFiller(p)) return false;
  if (p.refrigeratorAssemblyId || p.refrigeratorAssemblyRole) return false;
  if (isProtectedCornerFiller(p, placed, room)) return false;
  return true;
}

export type OpenEndFiller = { filler: PlacedCabinet; wallId: string; layer: "base" | "upper"; side: "start" | "end" };

/** Fillers that end a run at an open (wall-less) end: the whole filler chain past the last cabinet. */
export function fillersAtOpenRunEnds(placed: readonly PlacedCabinet[], room: RoomData, openings: readonly WallOpening[] = []): OpenEndFiller[] {
  const out: OpenEndFiller[] = [];
  const seen = new Set<string>();
  for (const filler of placed) {
    if (seen.has(filler.uid) || !isGuardedFiller(filler, placed, room)) continue;
    const wallId = cabinetWall(filler, room);
    const frame = wallRunFrame(wallId, room);
    if (!frame) continue;
    const upper = isUpperLevel(filler);
    const inRow = upper ? blocksUpperRow : blocksFloorRow;
    const row: Piece[] = placed
      .filter((p) => inRow(p) && (cabinetWall(p, room) === wallId || isCornerItem(p)))
      .flatMap((item) => {
        const span = spanOnWall(item, wallId, room);
        return span ? [{ item, ...span }] : [];
      });
    const own = row.find((piece) => piece.item.uid === filler.uid);
    if (!own) continue;
    // The chain of fillers that touch this one, end to end.
    const chain: Piece[] = [own];
    let start = own.start;
    let end = own.end;
    for (let grew = true; grew;) {
      grew = false;
      for (const piece of row) {
        if (chain.includes(piece) || !isFillerItem(piece.item) || isPanelItem(piece.item)) continue;
        if (Math.abs(piece.end - start) <= TOUCH_IN) { chain.push(piece); start = piece.start; grew = true; }
        else if (Math.abs(piece.start - end) <= TOUCH_IN) { chain.push(piece); end = piece.end; grew = true; }
      }
    }
    for (const piece of chain) seen.add(piece.item.uid);
    if (chain.some((piece) => !isGuardedFiller(piece.item, placed, room))) continue; // a protected board in the chain: leave it
    const others = row.filter((piece) => !chain.includes(piece));
    const closedBy = (edge: number, side: "start" | "end"): boolean => {
      // A cabinet, appliance, panel or tall piece in the same row butts this side.
      if (others.some((piece) => (side === "start" ? Math.abs(piece.end - edge) <= TOUCH_IN : Math.abs(piece.start - edge) <= TOUCH_IN)
        || (piece.start < edge - TOUCH_IN && piece.end > edge + TOUCH_IN))) return true;
      // A door right there: no wall.
      const door = openings.some((opening) => opening.side === wallId && opening.kind === "door"
        && (side === "start" ? Math.abs(opening.offset + opening.width - edge) <= END_IN : Math.abs(opening.offset - edge) <= END_IN));
      if (door) return false;
      // The end of the run: closed when a wall (or a corner/the run that cuts it short) is there.
      const atRunEnd = side === "start" ? Math.abs(edge - Math.max(0, frame.runStart)) <= END_IN : Math.abs(edge - frame.runEnd) <= END_IN;
      return atRunEnd && runEndHasWall(wallId, side, room);
    };
    for (const side of ["start", "end"] as const) {
      if (closedBy(side === "start" ? start : end, side)) continue;
      for (const piece of chain) out.push({ filler: piece.item, wallId, layer: upper ? "upper" : "base", side });
      break;
    }
  }
  return out;
}

export function removeOpenEndFillers(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings?: readonly WallOpening[];
  /** Pieces the build was handed (the designer's own): never removed. */
  keepUids?: ReadonlySet<string>;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): { placed: PlacedCabinet[]; removed: OpenEndFiller[]; notes: string[]; findings: DesignerReviewFinding[] } {
  const hits = fillersAtOpenRunEnds(input.placed, input.room, input.openings ?? []).filter((hit) => !input.keepUids?.has(hit.filler.uid));
  if (!hits.length) return { placed: [...input.placed], removed: [], notes: [], findings: [] };
  const drop = new Set(hits.map((hit) => hit.filler.uid));
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  const byRun = new Map<string, OpenEndFiller[]>();
  for (const hit of hits) byRun.set(`${hit.wallId}|${hit.layer}|${hit.side}`, [...(byRun.get(`${hit.wallId}|${hit.layer}|${hit.side}`) ?? []), hit]);
  for (const group of Array.from(byRun.values())) {
    const { wallId, layer } = group[0]!;
    const label = input.wallLabelOf?.(wallId) ?? wallId;
    const width = group.reduce((sum, hit) => sum + (Number(hit.filler.fillerTotalWidth) || Number(hit.filler.width) || 0), 0);
    const codes = group.map((hit) => hit.filler.masterCode).join(" + ");
    notes.push(`No filler at the open end of ${label} (${layer} run): ${codes} (${formatFillerInches(width)}) dropped; the run ends at the cabinet, with no wall there.`);
    findings.push({
      ruleId: "no-filler-at-open-run-end",
      code: "open-end-filler-removed",
      severity: "info",
      title: `${label}: no filler at the open end of the ${layer} run`,
      detail: `${codes} (${formatFillerInches(width)}) would have ended the ${layer} run where there is no wall (Tom, Dec 8 2026: never a filler at a wall-less run end), so it was not placed.`,
      cabinetUid: group[0]!.filler.uid,
      cabinetCode: group[0]!.filler.masterCode,
    } as DesignerReviewFinding);
  }
  return { placed: input.placed.filter((item) => !drop.has(item.uid)), removed: hits, notes, findings };
}
