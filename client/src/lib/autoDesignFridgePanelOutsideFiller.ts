/**
 * Tom, voice, Dec 16 2026 (9:23 and 9:25 PM CT): at a refrigerator end panel the run reads
 *
 *   cabinet | 1/2" FILLER | refrigerator panel (REPV...) | 1/2" OPEN GAP | refrigerator
 *
 * The 1/2" between the panel and the refrigerator is the refrigerator's own clearance. It stays open
 * (no filler, nothing closes it). The 1/2" filler goes on the OUTSIDE of the panel, between the adjacent
 * cabinet and the panel. Both rows: the base row and the upper row (wall cabinet | 1/2" filler | panel).
 * The wall-layer 1/2" boards that make the bridge's 37" opening are the bridge's own and stay.
 *
 * This reverses the Nov 18 2026 5:04 PM CT override ("a filler on the OUTSIDE of a refrigerator panel is
 * never placed") for REFRIGERATOR panels only; every other exposed panel keeps its rule.
 *
 * The filler takes 1/2" out of the run beyond it: the cabinets between the panel and the first filler
 * (or open gap) slide 1/2" away from the panel, and that filler is re-cut 1/2" narrower (dropped when it
 * was exactly 1/2"). Nothing is invented: when no filler or gap in the run can give 1/2", or the run is
 * blocked by an anchor (range, sink, dishwasher, corner cabinet, bridge board), the filler is not seated
 * and a review finding says so. A base filler is cut to the neighbour's 34.5" height (AD-42), never the
 * panel's height.
 */
import {
  appendCollisionFreePlacements,
  cabinetWall,
  dim,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  isRefrigeratorEndPanel,
  isSinkBaseCabinet,
  wallPlacementAt,
  wallPlacementAtUnbounded,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  STD,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { isRequiredBlindCornerFillerGroupId } from "./blindCornerRequiredFiller";
import { ensureBridgeHalfInchFillers, isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import type { DesignerReviewFinding } from "./designerReviewFindings";

/** The clearance between a refrigerator and its end panel, and the width of the outside filler. */
export const FRIDGE_PANEL_OUTSIDE_FILLER_IN = 0.5;
export const FRIDGE_PANEL_OUTSIDE_FILLER_GROUP = "fridge-panel-outside";
const EDGE_TOL = 0.06;

type Layer = "base" | "wall";

/** True for the open 1/2" clearance between a refrigerator and its end panel (either order). */
export function isFridgePanelClearanceSeam(left: PlacedCabinet, right: PlacedCabinet): boolean {
  return (isRefrigeratorEndPanel(left) && isRefrigerator(right)) || (isRefrigeratorEndPanel(right) && isRefrigerator(left));
}

/** A filler this pass seated on the outside of a refrigerator panel. */
export function isFridgePanelOutsideFiller(item: Pick<PlacedCabinet, "fillerPieceGroupId">): boolean {
  return typeof item.fillerPieceGroupId === "string" && item.fillerPieceGroupId.startsWith(FRIDGE_PANEL_OUTSIDE_FILLER_GROUP);
}

type Span = { item: PlacedCabinet; start: number; end: number };

/**
 * The open 1/2" clearance spans between each refrigerator and its end panel(s), on their wall. Gap-closing passes treat
 * them as reserved on the floor (base) row so nothing fills the refrigerator's clearance.
 */
export function fridgePanelClearanceSpans(placed: readonly PlacedCabinet[], room: RoomData): Array<{ wallId: string; start: number; end: number }> {
  const out: Array<{ wallId: string; start: number; end: number }> = [];
  const fridges = placed.filter((item) => isRefrigerator(item) && !isFillerItem(item) && !item.islandFace);
  const panels = placed.filter((item) => isRefrigeratorEndPanel(item) && !isFillerItem(item));
  for (const fridge of fridges) {
    const wall = cabinetWall(fridge, room);
    if (!wall) continue;
    const f0 = wallRunOffset(fridge, wall, room);
    const f1 = f0 + wallRunSpan(fridge, wall, room);
    for (const panel of panels) {
      if (cabinetWall(panel, room) !== wall) continue;
      const p0 = wallRunOffset(panel, wall, room);
      const p1 = p0 + wallRunSpan(panel, wall, room);
      if (p1 <= f0 + 0.001 && f0 - p1 <= 1.001) out.push({ wallId: wall, start: p1, end: f0 });
      else if (p0 >= f1 - 0.001 && p0 - f1 <= 1.001) out.push({ wallId: wall, start: f1, end: p0 });
    }
  }
  return out.filter((span) => span.end - span.start > 0.01);
}

const spanOf = (item: PlacedCabinet, wall: string, room: RoomData): Span => {
  const start = wallRunOffset(item, wall, room);
  return { item, start, end: start + wallRunSpan(item, wall, room) };
};

function onLayer(item: PlacedCabinet, layer: Layer): boolean {
  if (item.islandFace) return false;
  if (layer === "wall") return item.placement === "wall";
  if (item.placement === "base") return true;
  return item.placement === "appliance" && (Number(item.mountBottom) || 0) < 20 && !/^(?:MW-|HOOD-)/i.test(item.masterCode ?? "");
}

function protectedFiller(item: PlacedCabinet): boolean {
  if (!isFillerItem(item)) return false;
  if (isBridgeAreaFiller(item)) return true;
  if (isFridgePanelOutsideFiller(item)) return true;
  if (isRequiredBlindCornerFillerGroupId(item.fillerPieceGroupId)) return true;
  if (item.fillerTransitionKind === "front-miter-pair" || item.fillerTransitionKind === "angled-wedge" || item.fillerTransitionKind === "corner-provisional") return true;
  return item.integratedWallBlindFiller === true;
}

/** A plain cabinet that may slide 1/2" with its run. */
function slidable(item: PlacedCabinet, placed: readonly PlacedCabinet[]): boolean {
  if (isFillerItem(item)) return !protectedFiller(item);
  if (isPanelItem(item) || isRefrigerator(item) || isRefrigeratorEndPanel(item) || isSinkBaseCabinet(item)) return false;
  if (item.placement !== "base" && item.placement !== "wall") return false;
  if (isRangeOrOven(item.masterCode ?? "", item.description ?? "")) return false;
  if (isCornerCabinet(item.masterCode ?? "", item.description ?? undefined, item.cornerType ?? undefined) || item.cornerType) return false;
  if (item.overRangeMicrowaveBridge || item.refrigeratorAssemblyRole || item.refrigeratorAssemblyId) return false;
  return !placed.some((other) => other.uid !== item.uid && ((other.fillerForCabinetUid === item.uid && !isFillerItem(other))));
}

function seat(item: PlacedCabinet, along: number, wall: string, room: RoomData): PlacedCabinet | null {
  const depth = Number(item.depth) || 0;
  const spot = wallPlacementAt(along, Number(item.width) || 0, depth, wall as WallSide, room, item.peninsulaSide ?? null, false);
  if (Math.abs(Number(spot.wallOffset ?? along) - along) > 0.2) return null;
  return { ...item, x: spot.x, y: spot.y, rotation: spot.rotation, wallOffset: spot.wallOffset ?? along };
}

export type FridgePanelOutsideFillerResult = {
  placed: PlacedCabinet[];
  notes: string[];
  findings: DesignerReviewFinding[];
  added: PlacedCabinet[];
};

/**
 * Tom, Dec 16 2026 (9:29 PM CT): a fridge cabinet has a 1/2" filler on BOTH sides, so the opening is 37" for a 36" fridge,
 * also where a wall (not a panel) stands on one side: wall | 1/2" filler | bridge | 1/2" filler | panel, with the floor row
 * showing a 1/2" open clearance on each side of the refrigerator. A refrigerator that sits flush to a free wall end is
 * moved (with its panel and bridge) 1/2" off that wall; the run beyond the panel gives that 1/2" plus the panel's own
 * 1/2" filler. Skipped for a locked (measured) refrigerator. All-or-nothing: if any row cannot give the inches, nothing moves.
 */
function seatWallSideClearance(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  lockedUids?: ReadonlySet<string>;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): { placed: PlacedCabinet[]; notes: string[]; findings: DesignerReviewFinding[]; added: PlacedCabinet[] } {
  const { room } = input;
  let working: PlacedCabinet[] = [...input.placed];
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  const added: PlacedCabinet[] = [];
  const W = FRIDGE_PANEL_OUTSIDE_FILLER_IN;
  for (const fridgeAtStart of working.filter((item) => isRefrigerator(item) && item.placement === "appliance" && !item.islandFace && !isFillerItem(item))) {
    const fridge = working.find((item) => item.uid === fridgeAtStart.uid);
    if (!fridge || input.lockedUids?.has(fridge.uid)) continue;
    const wall = cabinetWall(fridge, room);
    const frame = wall ? wallRunFrame(wall, room) : null;
    if (!wall || !frame) continue;
    const members = working.filter((item) => item.uid !== fridge.uid && item.refrigeratorAssemblyId === fridge.uid);
    const panels = members.filter((item) => isRefrigeratorEndPanel(item) && !isFillerItem(item));
    const bridge = members.find((item) => item.refrigeratorAssemblyRole === "bridge");
    if (panels.length !== 1 || !bridge) continue; // one open-side panel, a wall on the other side
    const f = spanOf(fridge, wall, room);
    const p = spanOf(panels[0]!, wall, room);
    const openAtEnd = (p.start + p.end) / 2 > (f.start + f.end) / 2; // the panel is after the refrigerator
    const wallEdge = openAtEnd ? Math.max(0, frame.runStart) : frame.runEnd;
    const gapToWall = openAtEnd ? f.start - wallEdge : wallEdge - f.end;
    if (gapToWall < -0.02 || gapToWall >= W - 0.02) continue; // flush (or already with clearance)
    const extra = Math.round((W - Math.max(0, gapToWall)) * 1000) / 1000;
    const outward: 1 | -1 = openAtEnd ? 1 : -1;
    const label = input.wallLabelOf?.(wall) ?? wall;
    const shiftedAssembly = new Set([fridge.uid, ...members.map((item) => item.uid)]);
    const shifted = working.map((item) => {
      if (!shiftedAssembly.has(item.uid)) return item;
      const s = spanOf(item, wall, room);
      const spot = wallPlacementAtUnbounded(s.start + outward * extra, Number(item.width) || 0, Number(item.depth) || 0, wall as WallSide, room);
      return { ...item, ...spot };
    });
    const panelNow = shifted.find((item) => item.uid === panels[0]!.uid)!;
    const panelSpan = spanOf(panelNow, wall, room);
    let trial: PlacedCabinet[] = shifted;
    let ok = true;
    let reason = "";
    const fillersAdded: PlacedCabinet[] = [];
    const taken: string[] = [];
    for (const layer of ["base", "wall"] as Layer[]) {
      const result = seatOne({ working: trial, panel: panelSpan, wall, layer, outward, room, fillers: input.fillers, styleId: input.styleId, makeUid: input.makeUid, extraIn: extra });
      if (result.kind === "skip") continue;
      if (result.kind === "blocked") { ok = false; reason = result.reason; break; }
      trial = result.placed;
      if (!result.existing) fillersAdded.push(result.filler);
      if (result.taken) taken.push(result.taken);
    }
    if (!ok) {
      findings.push({
        ruleId: "fridge-panel-outside-filler",
        code: "fridge-wall-side-board-not-seated",
        severity: "warning",
        title: label + ": no 1/2\" filler between the wall and " + bridge.masterCode,
        detail: "The refrigerator stays against the wall, so its opening is 36 1/2\", not 37\". Moving it 1/2\" off the wall needs 1" + "\" from the run beyond " + panels[0]!.masterCode + ", and " + reason,
        cabinetUid: bridge.uid,
        cabinetCode: bridge.masterCode,
      });
      notes.push(label + ": the refrigerator was not moved 1/2\" off the wall: " + reason);
      continue;
    }
    // Seat both 1/2" boards on the bridge (the wall-side board now has room against the wall).
    const ensured = ensureBridgeHalfInchFillers(trial, room, input.fillers, input.makeUid, input.styleId);
    working = ensured.placed;
    added.push(...fillersAdded, ...ensured.added);
    notes.push(label + ": " + fridge.masterCode + " moved " + extra + "\" off the wall so the 1/2\" clearance and the 1/2\" bridge board stand on the wall side too (37\" opening). " + taken.join(" "));
    for (const failure of ensured.failures) findings.push({
      ruleId: "fridge-panel-outside-filler", code: "fridge-wall-side-board-failed", severity: "warning",
      title: label + ": bridge board not seated", detail: failure.masterCode + ": " + failure.reason, cabinetUid: failure.bridgeUid, cabinetCode: failure.masterCode,
    });
  }
  return { placed: working, notes, findings, added };
}

/**
 * Tom, Dec 16 2026 (9:23 PM CT): the floor-row 1/2" between a refrigerator and its end panel stays OPEN (the refrigerator's clearance).
 * The mid-build passes still close it like any small gap, so the build's last step lifts that board out.
 */
export function stripFridgePanelClearanceFillers(placed: readonly PlacedCabinet[], room: RoomData): { placed: PlacedCabinet[]; removed: PlacedCabinet[] } {
  const spans = fridgePanelClearanceSpans(placed, room);
  if (!spans.length) return { placed: [...placed], removed: [] };
  const removed = placed.filter((item) => isFillerItem(item) && item.placement === "base" && !isBridgeAreaFiller(item) && !item.islandFace && (() => {
    const wall = cabinetWall(item, room);
    if (!wall) return false;
    const start = wallRunOffset(item, wall, room);
    const end = start + wallRunSpan(item, wall, room);
    return spans.some((span) => span.wallId === wall && start >= span.start - 0.02 && end <= span.end + 0.02);
  })());
  if (!removed.length) return { placed: [...placed], removed };
  const gone = new Set(removed.map((item) => item.uid));
  return { placed: placed.filter((item) => !gone.has(item.uid)), removed };
}

export function seatFridgePanelOutsideFillers(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  lockedUids?: ReadonlySet<string>;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): FridgePanelOutsideFillerResult {
  const { room } = input;
  const stripped = stripFridgePanelClearanceFillers(input.placed, room);
  const wallSide = seatWallSideClearance({ ...input, placed: stripped.placed });
  let working: PlacedCabinet[] = wallSide.placed;
  const notes: string[] = [...(stripped.removed.length ? ["The 1/2\" between the refrigerator and its end panel stays open (" + stripped.removed.map((item) => item.masterCode).join(", ") + " filler lifted out): that is the refrigerator clearance."] : []), ...wallSide.notes];
  const findings: DesignerReviewFinding[] = [...wallSide.findings];
  const added: PlacedCabinet[] = [...wallSide.added];
  const panels = working.filter((item) => isRefrigeratorEndPanel(item) && !isFillerItem(item) && item.placement === "tall");
  for (const panelItem of panels) {
    const wall = cabinetWall(panelItem, room);
    if (!wall || !wallRunFrame(wall, room)) continue;
    const panel = working.find((item) => item.uid === panelItem.uid);
    if (!panel) continue;
    const mine = spanOf(panel, wall, room);
    const fridges = working.filter((item) => isRefrigerator(item) && !isFillerItem(item) && cabinetWall(item, room) === wall);
    const owned = panel.refrigeratorAssemblyId ? fridges.filter((item) => item.uid === panel.refrigeratorAssemblyId || item.refrigeratorAssemblyId === panel.refrigeratorAssemblyId) : [];
    const pool = owned.length ? owned : fridges;
    if (!pool.length) continue;
    const center = (mine.start + mine.end) / 2;
    const nearest = pool.map((item) => spanOf(item, wall, room)).sort((a, b) => Math.abs((a.start + a.end) / 2 - center) - Math.abs((b.start + b.end) / 2 - center))[0]!;
    // direction away from the refrigerator: +1 toward higher offsets
    const outward = (nearest.start + nearest.end) / 2 < center ? 1 : -1;
    const label = input.wallLabelOf?.(wall) ?? wall;
    for (const layer of ["base", "wall"] as Layer[]) {
      const result = seatOne({ working, panel: mine, wall, layer, outward, room, fillers: input.fillers, styleId: input.styleId, makeUid: input.makeUid });
      if (result.kind === "skip") continue;
      if (result.kind === "blocked") {
        findings.push({
          ruleId: "fridge-panel-outside-filler",
          code: "fridge-panel-outside-filler-not-seated",
          severity: "warning",
          title: label + ": no 1/2\" filler beside the " + panel.masterCode + " panel (" + (layer === "wall" ? "upper" : "base") + " run)",
          detail: result.reason + " The cabinet butts the panel; slide the run or add the 1/2\" filler by hand.",
          cabinetUid: panel.uid,
          cabinetCode: panel.masterCode,
        });
        notes.push(label + " (" + (layer === "wall" ? "upper" : "base") + " run): no 1/2\" filler seated beside " + panel.masterCode + ": " + result.reason);
        continue;
      }
      working = result.placed;
      added.push(result.filler);
      notes.push(result.filler.masterCode + " 1/2\" filler seated between " + result.neighbour.masterCode + " and the " + panel.masterCode + " panel on " + label + " (" + (layer === "wall" ? "upper" : "base") + " run); the 1/2\" between the panel and the refrigerator stays open." + (result.taken ? " " + result.taken : ""));
    }
  }
  return { placed: working, notes, findings, added };
}

type SeatResult =
  | { kind: "skip" }
  | { kind: "blocked"; reason: string }
  | { kind: "done"; placed: PlacedCabinet[]; filler: PlacedCabinet; neighbour: PlacedCabinet; taken: string; existing?: boolean };

function seatOne(input: {
  working: PlacedCabinet[];
  panel: { start: number; end: number };
  wall: string;
  layer: Layer;
  outward: 1 | -1;
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  styleId: number | null;
  makeUid: () => string;
  /** Extra inches the run beyond the panel must also give (the assembly was moved off the wall by this much). */
  extraIn?: number;
}): SeatResult {
  const { working, wall, layer, outward, room } = input;
  const W = FRIDGE_PANEL_OUTSIDE_FILLER_IN;
  let S = W + (input.extraIn ?? 0);
  const reach = EDGE_TOL + (input.extraIn ?? 0);
  const edge = outward === 1 ? input.panel.end : input.panel.start;
  const spans = working
    .filter((item) => !item.stackedOnCabinetUid && cabinetWall(item, room) === wall && (onLayer(item, layer) || (isFillerItem(item) && item.placement === layer)))
    .map((item) => spanOf(item, wall, room))
    .filter((span) => span.end - span.start > 0.01);
  // Walk away from the panel.
  const ordered = spans
    .filter((span) => (outward === 1 ? span.start >= edge - reach : span.end <= edge + reach))
    .sort((a, b) => (outward === 1 ? a.start - b.start : b.end - a.end));
  const first = ordered[0];
  if (!first) return { kind: "skip" };
  const firstGap = outward === 1 ? first.start - edge : edge - first.end;
  if (firstGap > EDGE_TOL) return { kind: "skip" }; // nothing butts the panel on this layer
  const neighbour = first.item;
  // A filler already stands between the cabinet and the panel: it is the board. It only gives the inches the moved assembly needs.
  const filledAlready = isFillerItem(neighbour);
  if (filledAlready) {
    if (!((input.extraIn ?? 0) > 0)) return { kind: "skip" };
    if (protectedFiller(neighbour)) return { kind: "skip" };
    S = input.extraIn ?? 0;
  }
  if (isRangeOrOven(neighbour.masterCode ?? "", neighbour.description ?? "") || /^(?:MW-|HOOD-)/i.test(neighbour.masterCode ?? "") || neighbour.overRangeMicrowaveBridge) return { kind: "skip" }; // never a filler beside the range or microwave
  if (neighbour.placement !== layer && !(layer === "base" && neighbour.placement === "appliance")) return { kind: "skip" };
  if (layer === "wall" && !slidable(neighbour, working)) return { kind: "blocked", reason: neighbour.masterCode + " above cannot slide." };
  if (layer === "base" && !slidable(neighbour, working)) {
    return { kind: "blocked", reason: neighbour.masterCode + " beside the panel is an anchor (sink, appliance, corner or tall) that cannot slide 1/2\"." };
  }
  // Find the slack: the first plain filler or open gap of at least 1/2" in the run beyond the neighbour.
  const chain: Span[] = [];
  let cursor = edge;
  let slack: { kind: "filler"; span: Span } | { kind: "gap"; width: number } | null = null;
  let blockedBy = "";
  for (const span of ordered) {
    const gap = outward === 1 ? span.start - cursor : cursor - span.end;
    if (gap > EDGE_TOL) {
      if (gap >= S - 0.01) slack = { kind: "gap", width: gap };
      else blockedBy = "an open stretch of " + (Math.round(gap * 100) / 100) + "\" lies beyond " + (chain[chain.length - 1]?.item.masterCode ?? "the neighbour");
      break;
    }
    if (isFillerItem(span.item) && !protectedFiller(span.item) && span.item.placement === layer
      && (span.end - span.start) >= S - 0.01) {
      slack = { kind: "filler", span };
      break;
    }
    if (!slidable(span.item, working)) { blockedBy = span.item.masterCode + " (anchor or protected board) blocks the run before any filler or gap can give 1/2\""; break; }
    chain.push(span);
    cursor = outward === 1 ? span.end : span.start;
  }
  if (!slack && !blockedBy) {
    // The chain reached the end of the layer: an open stretch between the last piece and the run end can give the inches.
    const frame = wallRunFrame(wall, room);
    if (frame) {
      const bound = outward === 1 ? frame.runEnd : Math.max(0, frame.runStart);
      const tail = outward === 1 ? bound - cursor : cursor - bound;
      if (tail >= S - 0.01) slack = { kind: "gap", width: tail };
    }
  }
  if (!slack) {
    return { kind: "blocked", reason: blockedBy || "the run beyond the panel has no filler or open gap that can give 1/2\" (it ends at a wall or corner)." };
  }
  // Build the new plan.
  const next = new Map<string, PlacedCabinet>();
  const remove = new Set<string>();
  for (const span of chain) {
    const moved = seat(span.item, span.start + outward * S, wall, room);
    if (!moved) return { kind: "blocked", reason: span.item.masterCode + " could not be seated 1/2\" farther from the panel." };
    next.set(span.item.uid, moved);
    // A glass stacker (or any cabinet stacked on it) rides with its cabinet.
    for (const rider of working.filter((other) => other.stackedOnCabinetUid === span.item.uid)) {
      const riderStart = spanOf(rider, wall, room).start + outward * S;
      const movedRider = seat(rider, riderStart, wall, room);
      if (!movedRider) return { kind: "blocked", reason: rider.masterCode + " stacked on " + span.item.masterCode + " could not be seated 1/2\" farther from the panel." };
      next.set(rider.uid, movedRider);
    }
  }
  let taken = "";
  if (slack.kind === "filler") {
    const old = slack.span;
    const width = Math.round((old.end - old.start - S) * 1000) / 1000;
    if (width < 0.05) {
      remove.add(old.item.uid);
      taken = old.item.masterCode + " filler (" + (Math.round((old.end - old.start) * 100) / 100) + "\") gave its width to the panel filler and was removed.";
    } else {
      const stock = catalogFillerForGap(input.fillers, width, layer);
      if (!stock) return { kind: "blocked", reason: "the " + old.item.masterCode + " filler could not be re-cut to " + width + "\"." };
      const start = outward === 1 ? old.start + S : old.start;
      const moved = seat({ ...old.item, width, nominalWidth: dim(stock.width, width), fillerTotalWidth: width, description: fittedCatalogFillerDescription(stock, width) } as PlacedCabinet, start, wall, room);
      if (!moved) return { kind: "blocked", reason: "the " + old.item.masterCode + " filler could not be re-seated." };
      next.set(old.item.uid, moved);
      taken = old.item.masterCode + " filler re-cut from " + (Math.round((old.end - old.start) * 100) / 100) + "\" to " + width + "\" to give the 1/2\".";
    }
  } else {
    taken = "The " + S + "\" came from an open " + (Math.round(slack.width * 100) / 100) + "\" gap in the run.";
  }
  if (filledAlready) {
    const base = working.filter((item) => !remove.has(item.uid)).map((item) => next.get(item.uid) ?? item);
    const stationary = base.filter((item) => !next.has(item.uid));
    const accepted = appendCollisionFreePlacements(stationary, base.filter((item) => next.has(item.uid)), room);
    if (accepted.rejected.length > 0) return { kind: "blocked", reason: "the 1/2\" slide collides with another piece (" + accepted.rejected.map((item) => item.masterCode).join(", ") + ")." };
    return { kind: "done", placed: accepted.placed, filler: next.get(neighbour.uid) ?? neighbour, neighbour, taken, existing: true };
  }
  const stock = catalogFillerForGap(input.fillers, W, layer);
  if (!stock) return { kind: "blocked", reason: "this line has no filler stock to cut a 1/2\" board from." };
  const fillerStart = outward === 1 ? edge : edge - W;
  const depth = layer === "wall" ? (Number(neighbour.depth) || STD.WALL_DEPTH) : (Number(neighbour.depth) > 0 ? Number(neighbour.depth) : STD.BASE_DEPTH);
  const spot = wallPlacementAt(fillerStart, W, depth, wall as WallSide, room);
  const heightSource = Number(neighbour.height);
  const filler = {
    uid: input.makeUid(),
    cabinetId: stock.id,
    masterCode: stock.masterCode,
    description: fittedCatalogFillerDescription(stock, W),
    category: stock.category ?? "Filler",
    subCategory: stock.subCategory ?? "Filler",
    placement: layer,
    ...spot,
    width: W,
    nominalWidth: dim(stock.width, W),
    depth,
    // AD-42 (Tom, Dec 10 2026): the base board is the neighbouring base's height (34.5"), never the panel's 84".
    height: Number.isFinite(heightSource) && heightSource > 0 ? heightSource : layer === "wall" ? STD.WALL_HEIGHT : STD.BASE_HEIGHT,
    mountBottom: layer === "wall" ? (neighbour.mountBottom ?? STD.WALL_MOUNT_BOTTOM) : 0,
    styleId: input.styleId,
    numberOfDoors: 0,
    numberOfDrawers: 0,
    catalogImageUrl: stock.catalogImageUrl ?? null,
    fillerPieceGroupId: FRIDGE_PANEL_OUTSIDE_FILLER_GROUP + "-" + (neighbour.uid),
    fillerBillingRole: "primary",
    fillerTotalWidth: W,
    fillerForCabinetUid: neighbour.uid,
  } as PlacedCabinet;
  const base = working.filter((item) => !remove.has(item.uid)).map((item) => next.get(item.uid) ?? item);
  // The moved items changed place, so rebuild without them to let the collision check see the final plan.
  const stationary = base.filter((item) => !next.has(item.uid));
  const accepted = appendCollisionFreePlacements(stationary, [...base.filter((item) => next.has(item.uid)), filler], room);
  if (accepted.rejected.length > 0) return { kind: "blocked", reason: "the 1/2\" slide collides with another piece (" + accepted.rejected.map((item) => item.masterCode).join(", ") + ")." };
  return { kind: "done", placed: accepted.placed, filler, neighbour, taken };
}
