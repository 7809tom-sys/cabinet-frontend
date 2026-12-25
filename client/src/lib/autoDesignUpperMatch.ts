/**
 * Owner rule (Tom, Nov 14 2026): the wall cabinet over a base matches the base
 * width when the line sells that width at the selected height (B27 -> W27).
 *
 * The 15-rule repack re-tiles the base level and the wall level as two
 * independent runs, so a B27 + B12 pair could come back with a W30 + W9 (or a
 * W24 plus fillers) above it. This pass re-projects the ordinary uppers over
 * each run of straight bases, one matching catalog width per base. A run is
 * left as it is, with a visible reason, when the line has no matching width,
 * a window's 3" clearance or another wall item sits in the way.
 */
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import { autoDesignStandardUpperRows } from "./autoDesignWallCabinets";
import { autoDesignFillerMaxIn } from "./autoDesignSeamFillers";
import { coverCatalogSpan, planWallWidthsOverBase } from "./autoDesignGapSolver";
import { AUTO_DESIGN_GLASS_STACKER_HEIGHTS_IN, autoDesignGlassStackerCatalog, autoDesignLineTakesGlass, glassStackerRowFor } from "./autoDesignFormOptions";
import {
  COLLISION_EPSILON_IN, WALL_OPENING_CLEARANCE_IN, appendCollisionFreePlacements, cabinetWall, dim, footprintDepth, formatInches,
  isAgainstWall, isCornerCabinet, isRangeOrOven, isFillerItem, isPanelItem, isSinkBaseCabinet, wallPlacementAt, wallRunOffset, wallRunSpan,
  type DesignCabinet, type PlacedCabinet, type RoomData, type WallOpening, type WallSide,
} from "./design";

const ADJACENT_IN = 0.25;
const HEIGHT_MATCH_IN = 0.5;

type Span = { item: PlacedCabinet; start: number; end: number };

/**
 * A dishwasher is a base-level run member for the uppers (Tom, Nov 20 2026: the span over the
 * DW is a regular wall cabinet), so the uppers over it get a seam on the DW's seams instead of
 * one wide upper straddling the DW and the next base.
 */
function isDishwasherBase(item: PlacedCabinet): boolean {
  return item.placement === "appliance" && /^DW/i.test(item.masterCode);
}

/** A 3/4 in board beside a bridge (WSV, S24xx...): it stays where it is, it is not an upper to re-tile. */
const THIN_SPACER_MAX_IN = 1.01;
export function isThinSpacer(item: PlacedCabinet, spanIn: number): boolean {
  return item.placement === "wall" && isPanelItem(item) && spanIn <= THIN_SPACER_MAX_IN;
}

function isStraightBase(item: PlacedCabinet): boolean {
  if (isDishwasherBase(item)) return true;
  return item.placement === "base" && !isSinkBaseCabinet(item) && !isFillerItem(item) && !isPanelItem(item)
    && !isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null);
}

function isPlainUpper(item: PlacedCabinet, heightIn: number): boolean {
  if (item.placement !== "wall") return false;
  if (isFillerItem(item)) return true;
  if (isPanelItem(item) || isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)) return false;
  return /^W-?\d/i.test(item.masterCode) && Math.abs((Number(item.height) || 0) - heightIn) <= HEIGHT_MATCH_IN;
}

function mostCommon(values: number[]): number | null {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best: number | null = null;
  let bestCount = 0;
  counts.forEach((count, value) => { if (count > bestCount) { best = value; bestCount = count; } });
  return best;
}

/** True when [from, to] is fully covered by the given spans (within a hair). */
function isCovered(from: number, to: number, spans: readonly Span[]): boolean {
  let reach = from;
  for (const span of [...spans].sort((a, b) => a.start - b.start)) {
    if (span.start > reach + ADJACENT_IN) break;
    reach = Math.max(reach, span.end);
    if (reach >= to - ADJACENT_IN) return true;
  }
  return reach >= to - ADJACENT_IN;
}

type CornerLeg = { start: number; end: number; corner: Span; upper: Span };

/**
 * The strip of a base corner that the wall corner above it does not cover, on
 * the side facing a run of straight bases (ERB33's 33" leg vs WER2430's 24" leg
 * leaves 9"). Empty when the legs already agree.
 */
function cornerLegsFor(chainStart: number, chainEnd: number, cornerBases: readonly Span[], cornerUppers: readonly Span[]): CornerLeg[] {
  const legs: CornerLeg[] = [];
  for (const corner of cornerBases) {
    let upper = cornerUppers.find((entry) => entry.start >= corner.start - ADJACENT_IN && entry.end <= corner.end + ADJACENT_IN);
    if (!upper) {
      // AD-89: a blind wall corner (WBC2730) seated from the perpendicular wall starts before the blind base
      // corner's span on this wall (WBC 0-27 over BBC36 6-42), so it is not "inside" the base corner. It still
      // leaves the base corner's leg toward the run uncovered (27-42); count it when it overlaps the corner.
      upper = cornerUppers.find((entry) => entry.start < corner.end - ADJACENT_IN && entry.end > corner.start + ADJACENT_IN
        && ((Math.abs(corner.end - chainStart) <= ADJACENT_IN && entry.start < corner.start - ADJACENT_IN && entry.end < chainStart - ADJACENT_IN)
          || (Math.abs(corner.start - chainEnd) <= ADJACENT_IN && entry.end > corner.end + ADJACENT_IN && entry.start > chainEnd + ADJACENT_IN)));
    }
    if (!upper) continue;
    if (Math.abs(corner.start - chainEnd) <= ADJACENT_IN && upper.start > chainEnd + ADJACENT_IN) {
      legs.push({ start: chainEnd, end: upper.start, corner, upper });
    } else if (Math.abs(corner.end - chainStart) <= ADJACENT_IN && upper.end < chainStart - ADJACENT_IN) {
      legs.push({ start: upper.end, end: chainStart, corner, upper });
    }
  }
  return legs;
}

export function matchUppersToBases(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  wallCatalog: readonly DesignCabinet[];
  /** The real catalog height the upper run used (30.25 for a frameless 30" class). Null = no uppers. */
  heightIn: number | null;
  styleId: number | null;
  makeUid: () => string;
  /** "Glass cabinets above" is on: every upper this pass places needs the line's own glass stacker (rule 1b). */
  glass?: boolean;
  /**
   * Last-word pass only: a bridge and its 3/4 in board may slide toward the open wall beside them so the upper
   * after the board starts on the base seam. Earlier passes leave the bridge on the range, because the gap and
   * tighten passes that follow size the base fillers from where the bridge hangs.
   */
  snapBridgeBoard?: boolean;
  /**
   * AD-89: the line's fillers. When given, an upper that reaches up to 6" past the bases over open wall
   * (the dead-corner pull-back leaves 24"-30" open beside the corner) no longer keeps the run unmatched:
   * the bases are matched and that strip gets one cut filler.
   */
  fillers?: readonly CatalogFillerCandidate[];
}): { placed: PlacedCabinet[]; notes: string[]; findings: DesignerReviewFinding[] } {
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  let working = [...input.placed];
  const height = input.heightIn;
  if (height == null) return { placed: working, notes, findings };
  const standard = autoDesignStandardUpperRows(input.wallCatalog, height);
  if (!standard.length) return { placed: working, notes, findings };
  const { room } = input;
  // Rule 1: "if the wall is 42 inches" is the wall program (the selected upper
  // height: 42, or a frameless 42.25 class), not the wall or ceiling height.
  const atFortyTwo = Math.round(height) === 42;
  const isB42Width = (base: Span) => Math.abs((base.end - base.start) - 42) <= COLLISION_EPSILON_IN;
  // Rule 1b (Tom, Nov 18 2026, 11:22 AM CT): "If a run of uppers cannot be filled
  // 100% with glass cabinets, do not put any glass cabinets in that run at all. No
  // partial glass." Here, with glass on, the B42 pick first prefers the widths the
  // line sells a matching glass stacker for (same width and wall family, 12/15/18
  // in); with none it falls back to the plain rule 1 uppers, and the glass stacker
  // pass (applyGlassUpperPreference) then leaves that whole run plain.
  const glass = input.glass === true;
  const stackerCatalog = glass ? autoDesignGlassStackerCatalog(input.wallCatalog) : [];
  const hasGlass = (row: DesignCabinet) => !glass
    || AUTO_DESIGN_GLASS_STACKER_HEIGHTS_IN.some((heightIn) => glassStackerRowFor({ masterCode: row.masterCode, width: dim(row.width, 0) }, heightIn, stackerCatalog) != null);
  // Tom, Nov 18 2026, 5:22 PM CT: where glass is offered there is no 39 upper (no 39 in
  // glass), so a window-clipped slot is covered base-first from widths that have a stacker.
  const glassOffered = glass && autoDesignLineTakesGlass({ wallCatalog: input.wallCatalog, room: input.room, wallCabinetHeightIn: height });
  const walls = Array.from(new Set(working.filter(isStraightBase).map((item) => cabinetWall(item, room)).filter(Boolean))) as string[];
  for (const wall of walls) {
    const spanOf = (item: PlacedCabinet): Span => {
      const start = wallRunOffset(item, wall, room);
      return { item, start, end: start + wallRunSpan(item, wall, room) };
    };
    const basesAll = working.filter((item) => isStraightBase(item) && cabinetWall(item, room) === wall).map(spanOf).sort((a, b) => a.start - b.start);
    // AD-89 (Tom, Dec 24 2026, "continue the pattern of matching the upper and the lower"): match base by
    // base. A bridge, sink bridge, corner upper, AW flank or panel that owns the span over ONE base used to
    // keep the whole run as it was (B42 + B12 under W4230 + AW1230 kept the single W4230). Such a base is
    // left out and splits the run; every other base still gets its matching upper.
    const ownsSpan = (entry: PlacedCabinet, spanIn: number) => entry.placement === "wall"
      && (isBridgeAreaFiller(entry) || (!isThinSpacer(entry, spanIn) && !isPlainUpper(entry, height)));
    const wallOwned = working.filter((item) => cabinetWall(item, room) === wall && ownsSpan(item, wallRunSpan(item, wall, room)));
    const ownedByOther = (base: Span) => wallOwned.some((item) => {
      const start = wallRunOffset(item, wall, room);
      const end = start + wallRunSpan(item, wall, room);
      return start < base.end - ADJACENT_IN && end > base.start + ADJACENT_IN;
    });
    const bases = basesAll.filter((base) => !ownedByOther(base));
    // AD-89: a base left out because a hood, panel or other non-ordinary cabinet owns its span is still
    // reported, the way the whole run used to be reported when it was skipped.
    for (const base of basesAll) {
      if (bases.includes(base)) continue;
      const owner = wallOwned.find((item) => {
        const start = wallRunOffset(item, wall, room);
        const end = start + wallRunSpan(item, wall, room);
        return start < base.end - ADJACENT_IN && end > base.start + ADJACENT_IN && !isBridgeAreaFiller(item);
      });
      if (!owner) continue;
      findings.push({
        ruleId: "uppers-match-bases",
        code: "upper-width-not-matched",
        severity: "info",
        title: `Wall cabinets over ${base.item.masterCode} were kept`,
        detail: `${owner.masterCode} (${formatInches(wallRunSpan(owner, wall, room))} wide, ${formatInches(Number(owner.height) || 0)} tall) is not an ordinary wall cabinet, so the wall cabinets above ${base.item.masterCode} were kept and may not line up with the bases.`,
        cabinetUid: base.item.uid,
        cabinetCode: base.item.masterCode,
      });
    }
    // Runs of straight bases that butt (within a hair) against each other.
    const chains: Span[][] = [];
    for (const base of bases) {
      const last = chains[chains.length - 1];
      const prevAll = basesAll[basesAll.indexOf(base) - 1];
      const skippedBetween = prevAll != null && basesAll.indexOf(base) > 0 && !bases.includes(prevAll);
      if (last && !skippedBetween && base.start - last[last.length - 1]!.end <= ADJACENT_IN) last.push(base);
      else chains.push([base]);
    }
    // A corner cabinet belongs to one wall but sits against both: its other leg runs along this
    // wall too (ERB36 on the right wall also fills 108-144 on the top wall, under a WER2436 that
    // covers 120-144), so it counts here as well, measured along this wall.
    const onThisWall = (item: PlacedCabinet) => cabinetWall(item, room) === wall || isAgainstWall(item, wall as WallSide, room);
    const cornerBases = working.filter((item) => item.placement === "base" && onThisWall(item)
      && isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)).map(spanOf);
    const cornerUppers = working.filter((item) => item.placement === "wall" && onThisWall(item)
      && isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)).map(spanOf);
    for (const chain of chains) {
      const baseStart = chain[0]!.start;
      const baseEnd = chain[chain.length - 1]!.end;
      // Corner leg (Tom, Nov 15 2026): a base corner and the wall corner above it
      // can have different legs (ERB33 = 33", WER2430 = 24"). The strip of the
      // base corner the wall corner leaves uncovered is a "leg" that needs its
      // own upper, or every upper beyond it lands 9" off the base beneath it.
      const legs = cornerLegsFor(baseStart, baseEnd, cornerBases, cornerUppers);
      const targets: Span[] = [...legs.map((leg) => ({ item: leg.corner.item, start: leg.start, end: leg.end })), ...chain]
        .sort((a, b) => a.start - b.start);
      const chainStart = targets[0]!.start;
      const chainEnd = targets[targets.length - 1]!.end;
      // Bridge board on the base seam (Tom, Dec 1 2026, 4:29 PM CT: "put a W2430 above the B24"): a 3/4 in
      // board beside a bridge that sits on this run's first seam pushes the first upper 3/4 in off the base
      // seam (W2430 over a B24 became a W2130 and a 2 1/4 in filler). The bridge is a loose 30 in box over the
      // range, and the gap on its far side is already open wall, so the bridge and its board slide that 3/4 in
      // toward the gap; the board then ends on the base seam and the upper starts there. Only when nothing but
      // the bridge and its board hangs in that span and the gap is wide enough; otherwise the clip below applies.
      if (input.snapBridgeBoard === true) {
        const wallItems = working.filter((item) => item.placement === "wall" && cabinetWall(item, room) === wall);
        const board = wallItems.find((item) => {
          if (!isThinSpacer(item, wallRunSpan(item, wall, room))) return false;
          const at = wallRunOffset(item, wall, room);
          return at >= chainStart - ADJACENT_IN && at < chainStart + THIN_SPACER_MAX_IN && at + wallRunSpan(item, wall, room) > chainStart + COLLISION_EPSILON_IN;
        });
        if (board) {
          const boardStart = wallRunOffset(board, wall, room);
          const boardEnd = boardStart + wallRunSpan(board, wall, room);
          const bridge = wallItems.find((item) => item.uid !== board.uid && !isFillerItem(item) && !isPanelItem(item)
            && Math.abs(wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room) - boardStart) <= ADJACENT_IN
            && (Number(item.height) || 0) < height - HEIGHT_MATCH_IN);
          if (bridge) {
            const bridgeStart = wallRunOffset(bridge, wall, room);
            const shift = boardEnd - chainStart;
            const bridgeSpan = boardEnd - bridgeStart;
            const others = wallItems.filter((item) => item.uid !== board.uid && item.uid !== bridge.uid);
            const leftEnd = others.reduce((best, item) => {
              const end = wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room);
              return end <= bridgeStart + ADJACENT_IN ? Math.max(best, end) : best;
            }, -Infinity);
            const crowded = others.some((item) => {
              const at = wallRunOffset(item, wall, room);
              return at < boardEnd - COLLISION_EPSILON_IN && at + wallRunSpan(item, wall, room) > bridgeStart + COLLISION_EPSILON_IN;
            });
            if (!crowded && Number.isFinite(leftEnd) && bridgeStart - leftEnd >= shift - COLLISION_EPSILON_IN && shift > COLLISION_EPSILON_IN && shift <= THIN_SPACER_MAX_IN) {
              const move = (item: PlacedCabinet): PlacedCabinet => ({
                ...item,
                ...wallPlacementAt(wallRunOffset(item, wall, room) - shift, wallRunSpan(item, wall, room), Number(item.depth) || footprintDepth(item as unknown as DesignCabinet), wall as WallSide, room),
              });
              working = working.map((item) => (item.uid === board.uid || item.uid === bridge.uid ? move(item) : item));
              notes.push(`${bridge.masterCode} and its ${formatInches(boardEnd - boardStart)} board moved ${formatInches(shift)} toward the open wall beside it (${formatInches(bridgeSpan)} together), so the wall cabinet beside the board starts on the base seam at ${formatInches(chainStart)} on ${wall}.`);
            }
          }
        }
      }
      const aboveAll = working.filter((item) => item.placement === "wall" && cabinetWall(item, room) === wall)
        .map(spanOf)
        .filter((entry) => entry.start < chainEnd - COLLISION_EPSILON_IN && entry.end > chainStart + COLLISION_EPSILON_IN);
      // A 3/4 in spacer beside a bridge stays; it does not make the whole run "owned by a panel".
      const heldSpacers = aboveAll.filter((entry) => isThinSpacer(entry.item, entry.end - entry.start));
      const above = aboveAll.filter((entry) => !heldSpacers.includes(entry));
      // Rich's bridge rule: the 1/2" boards beside a bridge are required, so a run that holds one is not re-tiled.
      if (above.some((entry) => isBridgeAreaFiller(entry.item))) continue;
      const uppers = above.filter((entry) => !isFillerItem(entry.item));
      if (!uppers.length) continue; // nothing above (a window, the range bay) is left alone
      const aligned = targets.every((base) => above.some((entry) => !isFillerItem(entry.item)
        && Math.abs(entry.start - base.start) <= ADJACENT_IN && Math.abs((entry.end - entry.start) - (base.end - base.start)) <= ADJACENT_IN))
        && above.every((entry) => !isFillerItem(entry.item));
      // Rule 1 (Tom, Nov 18 2026, 11:08 / 11:10 AM CT): on a 30 or 36 wall program a
      // B42 takes two 21s at the program height, so a
      // single 42 wide upper already lined up over it is not "aligned" for this rule.
      const wantsPair = (base: Span) => !atFortyTwo && isB42Width(base) && !legs.some((leg) => leg.start === base.start && leg.end === base.end)
        && !(above.some((entry) => Math.abs(entry.start - base.start) <= ADJACENT_IN && Math.abs((entry.end - entry.start) - 21) <= ADJACENT_IN)
          && above.some((entry) => Math.abs(entry.start - (base.start + 21)) <= ADJACENT_IN && Math.abs((entry.end - entry.start) - 21) <= ADJACENT_IN));
      // With glass on, a B42's uppers are re-checked for a glass-capable pick (rule 1b).
      const glassB42 = (base: Span) => glass && isB42Width(base) && !legs.some((leg) => leg.start === base.start && leg.end === base.end);
      if (aligned && !targets.some((base) => wantsPair(base) || glassB42(base))) continue;
      const label = chain.map((base) => base.item.masterCode).join(" + ");
      const skip = (detail: string) => findings.push({
        ruleId: "uppers-match-bases",
        code: "upper-width-not-matched",
        severity: "info",
        title: `Wall cabinets over ${label} were kept`,
        detail,
        cabinetUid: chain[0]!.item.uid,
        cabinetCode: chain[0]!.item.masterCode,
      });
      const notPlain = above.find((entry) => !isPlainUpper(entry.item, height));
      if (notPlain) {
        // a bridge, corner upper, hood or panel owns part of this span
        skip(`${notPlain.item.masterCode} (${formatInches(notPlain.end - notPlain.start)} wide, ${formatInches(Number(notPlain.item.height) || 0)} tall) is not an ordinary wall cabinet, so the wall cabinets above ${label} were kept and may not line up with the bases.`);
        continue;
      }
      // An upper may reach past this run of bases only over a spot something
      // else already fills (a tall panel beside the refrigerator, say). If it
      // reaches over an appliance, a sink base or a neighbouring run, re-tiling
      // only the bases' span would leave the rest of that upper's spot open.
      const aboveUids = new Set(above.map((entry) => entry.item.uid));
      const coverers = working
        .filter((item) => !aboveUids.has(item.uid) && (item.placement === "wall" || item.placement === "tall") && cabinetWall(item, room) === wall)
        .map(spanOf);
      const overhangs: Array<[number, number]> = [];
      for (const entry of above) {
        if (entry.start < chainStart - ADJACENT_IN) overhangs.push([entry.start, chainStart]);
        if (entry.end > chainEnd + ADJACENT_IN) overhangs.push([chainEnd, entry.end]);
      }
      // A sliver up to seam_filler_max_in is left for the gap closer that
      // runs after this pass; anything wider keeps the existing uppers.
      const openOverhang = overhangs.find(([from, to]) => to - from > autoDesignFillerMaxIn() + COLLISION_EPSILON_IN && !isCovered(from, to, coverers));
      const overhangFillers: Array<[number, number]> = [];
      if (openOverhang) {
        const fillable = (input.fillers?.length ?? 0) > 0 && overhangs
          .filter(([from, to]) => to - from > autoDesignFillerMaxIn() + COLLISION_EPSILON_IN && !isCovered(from, to, coverers))
          .every(([from, to]) => to - from <= 6 + COLLISION_EPSILON_IN
            && catalogFillerForGap(input.fillers!, to - from, "wall") != null
            && !working.some((item) => item.placement !== "wall" && !isFillerItem(item) && cabinetWall(item, room) === wall
              && wallRunOffset(item, wall, room) < to - COLLISION_EPSILON_IN
              && wallRunOffset(item, wall, room) + wallRunSpan(item, wall, room) > from + COLLISION_EPSILON_IN));
        if (fillable) {
          for (const [from, to] of overhangs) {
            if (to - from > autoDesignFillerMaxIn() + COLLISION_EPSILON_IN && !isCovered(from, to, coverers)) overhangFillers.push([from, to]);
          }
        }
      }
      if (openOverhang && !overhangFillers.length) {
        skip(`A wall cabinet above ${label} reaches ${formatInches(openOverhang[1] - openOverhang[0])} past the bases (from ${formatInches(openOverhang[0])} to ${formatInches(openOverhang[1])} along ${wall}) over something that is not a base, so the wall cabinets were kept and may not line up with the bases.`);
        continue;
      }
      // A window keeps WALL_OPENING_CLEARANCE_IN clear on each side. Tom's rule
      // (Nov 15 2026) is about the PAIRING, any size: every base whose upper slot
      // is clear of the window gets its exact-width upper. Only a base that the
      // window's clearance actually reaches gets the widest catalog upper that
      // still fits between the clearance and that base's far seam, so the seams
      // past it keep lining up with the bases below (B30 + B12 beside a window:
      // W2730 + W1230, not W3030 + W0930).
      const windows = input.openings.filter((opening) => opening.side === wall && opening.kind === "window"
        && opening.offset - WALL_OPENING_CLEARANCE_IN < chainEnd - COLLISION_EPSILON_IN
        && opening.offset + opening.width + WALL_OPENING_CLEARANCE_IN > chainStart + COLLISION_EPSILON_IN);
      // Blockers on the wall layer: each window keeps its clearance clear; a 3/4 in bridge board
      // keeps its own width (it is anchored to the bridge, so the upper beside it starts where the
      // board ends, never on top of it).
      const blockers = [
        ...windows.map((opening) => ({ from: opening.offset - WALL_OPENING_CLEARANCE_IN, to: opening.offset + opening.width + WALL_OPENING_CLEARANCE_IN, tol: COLLISION_EPSILON_IN, spacer: false })),
        ...heldSpacers.map((entry) => ({ from: entry.start, to: entry.end, tol: THIN_SPACER_MAX_IN, spacer: true })),
      ];
      let spacerInsideBase = false;
      const slotFor = (base: Span): { start: number; end: number } | null => {
        let start = base.start;
        let end = base.end;
        for (const blocker of blockers) {
          if (blocker.to <= start + COLLISION_EPSILON_IN || blocker.from >= end - COLLISION_EPSILON_IN) continue;
          // Keep the side of the base away from the window / board.
          if (blocker.from <= start + blocker.tol) start = Math.max(start, blocker.to);
          else if (blocker.to >= end - blocker.tol) end = Math.min(end, blocker.from);
          else { if (blocker.spacer) spacerInsideBase = true; return null; } // it sits inside this base's span: no upper here
        }
        return end - start > COLLISION_EPSILON_IN ? { start, end } : null;
      };
      const depth = mostCommon(uppers.map((entry) => Number(entry.item.depth) || 0)) ?? 12;
      const mountBottom = mostCommon(uppers.map((entry) => entry.item.mountBottom ?? 54)) ?? 54;
      const rows: Array<{ row: DesignCabinet; start: number; base: Span; exact: boolean } | null> = [];
      const missing: string[] = [];
      const missingLegs: Array<{ width: number; corner: string; wallCorner: string }> = [];
      const clipped: string[] = [];
      const pickWidth = (width: number, exact: boolean) => standard
        .filter((candidate) => exact
          ? Math.abs(dim(candidate.width, 0) - width) <= COLLISION_EPSILON_IN
          : dim(candidate.width, 0) <= width + COLLISION_EPSILON_IN)
        .sort((a, b) => (exact ? 0 : dim(b.width, 0) - dim(a.width, 0))
          || Math.abs(dim(a.depth, 0) - depth) - Math.abs(dim(b.depth, 0) - depth)
          || a.masterCode.localeCompare(b.masterCode))[0];
      // Rule 1 (Tom, Nov 18 2026, 11:08 / 11:10 AM CT): the upper height is 30, 36
      // or 42 in, set by the wall program the customer picks. Over a base 42: if the
      // wall program is 42 in, place a 42 in upper (W4242; two W2142s when the line
      // has no 42 wide upper at 42). Otherwise place two 21 in uppers side by side at
      // the wall program height: W2130 on a 30 program, W2136 on a 36 program, so
      // the tops stay flush. Everything comes from the catalog; with no fitting SKU
      // the review says it couldn't be met.
      const b42NotMet: string[] = [];
      const b42SingleSkipped: string[] = [];
      const b42GlassSingle: string[] = [];
      for (const base of targets) {
        const baseWidth = base.end - base.start;
        const leg = legs.find((entry) => Math.abs(entry.start - base.start) <= COLLISION_EPSILON_IN && Math.abs(entry.end - base.end) <= COLLISION_EPSILON_IN);
        const slot = blockers.length ? slotFor(base) : { start: base.start, end: base.end };
        if (!slot) { rows.push(null); continue; }
        const exact = Math.abs((slot.end - slot.start) - baseWidth) <= COLLISION_EPSILON_IN;
        if (exact && !leg && isB42Width(base)) {
          const sold42 = pickWidth(42, true);
          const sold21 = pickWidth(21, true);
          // Rule 1b: with glass on, prefer the widths that have a glass stacker; with
          // neither, the plain rule 1 pick below (that run then stays plain).
          const glassSingle = sold42 && hasGlass(sold42) ? sold42 : undefined;
          const glassHalf = sold21 && hasGlass(sold21) ? sold21 : undefined;
          const anyGlass = glass && (glassSingle || glassHalf);
          const single = anyGlass ? glassSingle : sold42;
          const half = anyGlass ? glassHalf : sold21;
          if (atFortyTwo && single) {
            rows.push({ row: single, start: base.start, base, exact });
          } else if (half) {
            if (single) b42SingleSkipped.push(`${single.masterCode} over ${base.item.masterCode}`);
            rows.push({ row: half, start: base.start, base, exact });
            rows.push({ row: half, start: base.start + dim(half.width, 0), base, exact });
          } else if (anyGlass && single) {
            // 30/36 program, glass on, no glass stacker for the 21: the 42 that has one.
            b42GlassSingle.push(`${single.masterCode} over ${base.item.masterCode} (no 21″ glass stacker for ${sold21?.masterCode ?? "a 21″ upper"})`);
            rows.push({ row: single, start: base.start, base, exact });
          } else {
            b42NotMet.push(base.item.masterCode);
            rows.push(null);
          }
          continue;
        }
        // A window-clipped slot with glass offered: the widest single stock box that fits
        // when it is exact; otherwise the glass-capable widths that fill the slot (a 39 slot is
        // 21 + 18, never a 36 and a 3 in filler), hung on the base's far seam like a single box.
        if (!exact && !leg && glassOffered) {
          const slotWidth = slot.end - slot.start;
          const single = pickWidth(slotWidth, false);
          if (!single || Math.abs(dim(single.width, 0) - slotWidth) > COLLISION_EPSILON_IN) {
            const glassWidths = standard.filter(hasGlass).map((candidate) => dim(candidate.width, 0));
            // The most balanced exact pack first (39 = 21 + 18, two halves of a B42); else the widest cover within the filler cap.
            const balanced = planWallWidthsOverBase(slotWidth, glassWidths);
            const pieces = (balanced ?? coverCatalogSpan(slotWidth, glassWidths, autoDesignFillerMaxIn()).widths)
              .filter((width) => width > 0).sort((a, b) => b - a);
            if (pieces.length > 1 && pieces.length <= 3) {
              const total = pieces.reduce((sum, width) => sum + width, 0);
              let cursor = slot.start > base.start + COLLISION_EPSILON_IN ? base.end - total : base.start;
              const picked = pieces.map((width) => pickWidth(width, true)!);
              if (picked.every(Boolean)) {
                for (const piece of picked) {
                  rows.push({ row: piece, start: cursor, base, exact });
                  cursor += dim(piece.width, 0);
                }
                clipped.push(`${picked.map((piece) => piece.masterCode).join(" + ")} over ${base.item.masterCode}`);
                continue;
              }
            }
          }
        }
        // A corner leg takes an exact-width upper or nothing (never a narrowed box).
        const row = leg && !exact ? undefined : pickWidth(slot.end - slot.start, exact);
        if (!row) {
          if (leg) {
            // A leg within the seam-filler max is left to the gap closer.
            if (baseWidth > autoDesignFillerMaxIn() + COLLISION_EPSILON_IN && exact) {
              missingLegs.push({ width: baseWidth, corner: leg.corner.item.masterCode, wallCorner: leg.upper.item.masterCode });
            }
          } else if (exact) missing.push(`${formatInches(baseWidth)}`);
          rows.push(null);
          continue;
        }
        // A clipped slot hangs its upper on the base's far seam (away from the window).
        const width = dim(row.width, 0);
        const start = exact ? base.start : (slot.start > base.start + COLLISION_EPSILON_IN ? base.end - width : base.start);
        if (!exact) clipped.push(`${row.masterCode} over ${base.item.masterCode}`);
        rows.push({ row, start, base, exact });
      }
      if (missingLegs.length) {
        for (const leg of missingLegs) {
          findings.push({
            ruleId: "uppers-match-bases",
            code: "corner-leg-not-matched",
            severity: "warning",
            title: `Uppers beside ${leg.wallCorner} do not line up with the bases on ${wall}`,
            detail: `${leg.corner} reaches ${formatInches(leg.width)} farther along the wall than ${leg.wallCorner}, and this line sells no ${formatInches(leg.width)} wide wall cabinet at ${formatInches(height)} or a filler that wide, so the wall cabinets above ${label} were kept.`,
            cabinetUid: chain[0]!.item.uid,
            cabinetCode: chain[0]!.item.masterCode,
          });
        }
        continue;
      }
      for (const code of b42NotMet) {
        const sold42 = pickWidth(42, true);
        findings.push({
          ruleId: "uppers-match-bases",
          code: "b42-upper-rule-not-met",
          severity: "warning",
          title: `The upper over ${code} couldn't be met`,
          detail: atFortyTwo
            ? `This line sells no 42″ wide and no 21″ wide wall cabinet at ${formatInches(height)}, so neither one 42″ upper nor two 21″ uppers could go over ${code}; no SKU was invented and the existing wall cabinets were kept.`
            : `This line sells no 21″ wide wall cabinet at ${formatInches(height)}, so the two 21″ uppers over ${code} could not be placed${sold42 ? ` (it does sell ${sold42.masterCode}, but on a 30 or 36 in wall program the rule is two 21s)` : ""}; no SKU was invented and the existing wall cabinets were kept.`,
          cabinetUid: chain[0]!.item.uid,
          cabinetCode: code,
        });
      }
      if (b42NotMet.length) continue;
      if (b42GlassSingle.length) {
        findings.push({
          ruleId: "uppers-match-bases",
          code: "b42-glass-single-upper",
          severity: "info",
          title: "A single 42″ glass upper over the B42 instead of two 21s",
          detail: `Glass is on and the line sells no glass stacker for its 21″ upper at ${formatInches(height)}, so ${b42GlassSingle.join(", ")} was used: it has a matching glass stacker (rule 1b).`,
          cabinetUid: chain[0]!.item.uid,
          cabinetCode: chain[0]!.item.masterCode,
        });
      }
      if (b42SingleSkipped.length) {
        findings.push({
          ruleId: "uppers-match-bases",
          code: "b42-single-upper-not-used",
          severity: "info",
          title: `Two 21″ uppers over the B42 instead of a single 42″`,
          detail: `This line sells ${b42SingleSkipped.join(", ")} at ${formatInches(height)}, but on a 30 or 36 in wall program the B42 rule is two 21″ uppers at the program height, so that single 42″ upper was not used.`,
          cabinetUid: chain[0]!.item.uid,
          cabinetCode: chain[0]!.item.masterCode,
        });
      }
      if (spacerInsideBase) {
        skip(`A 3/4 in board beside a bridge sits inside the span of ${label}, so the wall cabinets above it were kept and may not line up with the bases.`);
        continue;
      }
      if (missing.length) {
        skip(`This line sells no ${missing.join(", ")} wide wall cabinet at ${formatInches(height)}, so the wall cabinets above ${label} do not match the base width.`);
        continue;
      }
      if (rows.every((entry) => entry == null)) continue;
      // Nothing to gain when the uppers already sit exactly where these would.
      const planned = rows.filter((entry): entry is NonNullable<typeof entry> => entry != null);
      const alreadyThere = planned.length === uppers.length && planned.every((entry) => uppers.some((upper) => upper.item.masterCode === entry.row.masterCode
        && Math.abs(upper.start - entry.start) <= ADJACENT_IN));
      if (alreadyThere) continue;
      const removeUids = new Set(above.map((entry) => entry.item.uid));
      const without = working.filter((item) => !removeUids.has(item.uid));
      const replacements: PlacedCabinet[] = planned.map(({ row, start, base }) => {
        const width = dim(row.width, 0);
        const rowDepth = footprintDepth(row);
        const original = uppers.find((entry) => entry.start < base.end && entry.end > base.start)?.item ?? uppers[0]!.item;
        return {
          uid: input.makeUid(),
          cabinetId: row.id,
          masterCode: row.masterCode,
          description: row.description,
          category: row.category,
          subCategory: row.subCategory,
          placement: "wall",
          ...wallPlacementAt(start, width, rowDepth, wall as WallSide, room),
          width,
          depth: rowDepth,
          height: dim(row.height, height),
          mountBottom: original.mountBottom ?? mountBottom,
          numberOfDoors: row.numberOfDoors,
          numberOfDrawers: row.numberOfDrawers,
          catalogImageUrl: row.catalogImageUrl ?? null,
          constructionMethod: row.constructionMethod ?? null,
          ...(original.glassDoor ? { glassDoor: true } : {}),
          styleId: input.styleId,
        } as PlacedCabinet;
      });
      const accepted = appendCollisionFreePlacements(without, replacements, room);
      if (accepted.rejected.length > 0) {
        skip(`A matching wall cabinet over ${label} would collide with another wall item, so the existing wall cabinets were kept.`);
        continue;
      }
      working = accepted.placed;
      for (const [from, to] of overhangFillers) {
        const gap = to - from;
        const stock = catalogFillerForGap(input.fillers ?? [], gap, "wall");
        if (!stock) continue;
        const sample = replacements[0];
        const depth = sample ? Number(sample.depth) || 12 : 12;
        const spot = wallPlacementAt(from, gap, depth, wall as WallSide, room);
        const board = {
          uid: input.makeUid(),
          cabinetId: stock.id,
          masterCode: stock.masterCode,
          description: fittedCatalogFillerDescription(stock, gap),
          category: stock.category ?? "Filler",
          subCategory: stock.subCategory ?? "Filler",
          placement: "wall",
          ...spot,
          width: gap,
          depth,
          height: sample ? Number(sample.height) || height : height,
          mountBottom: sample?.mountBottom ?? mountBottom,
          numberOfDoors: 0,
          numberOfDrawers: 0,
          catalogImageUrl: stock.catalogImageUrl ?? null,
          styleId: input.styleId,
        } as PlacedCabinet;
        const seated = appendCollisionFreePlacements(working, [board], room);
        if (!seated.rejected.length) {
          working = seated.placed;
          notes.push(`${stock.masterCode} cut to ${formatInches(gap)} closes the wall strip from ${formatInches(from)} to ${formatInches(to)} beside ${label} on ${wall}, so the wall cabinets over the bases match them.`);
        }
      }
      notes.push(`Wall cabinets over ${label} now match the bases: ${replacements.map((item) => item.masterCode).join(" + ")} (was ${uppers.map((entry) => entry.item.masterCode).join(" + ")}${above.length > uppers.length ? " and filler" : ""}).`);
      for (const leg of legs) {
        if (!planned.some((entry) => Math.abs(entry.start - leg.start) <= ADJACENT_IN)) continue;
        notes.push(`${leg.corner.item.masterCode} reaches ${formatInches(leg.end - leg.start)} past ${leg.upper.item.masterCode}; that leg got its own upper so the uppers line up over the bases on ${wall}.`);
      }
      if (clipped.length) {
        const byWindow = windows.length > 0;
        findings.push({
          ruleId: "uppers-match-bases",
          code: byWindow ? "upper-narrowed-for-window" : "upper-narrowed-for-bridge-board",
          severity: "info",
          title: byWindow ? `Window clearance narrowed an upper over ${label}` : `A bridge board narrowed an upper over ${label}`,
          detail: byWindow
            ? `The window keeps ${formatInches(WALL_OPENING_CLEARANCE_IN)} clear, so ${clipped.join(", ")} is the widest stock box that fits; every other upper matches its base.`
            : `The 3/4 in board beside the bridge takes the start of the run, so ${clipped.join(", ")} is the widest stock box that fits beside it; every other upper matches its base.`,
          cabinetUid: chain[0]!.item.uid,
          cabinetCode: chain[0]!.item.masterCode,
        });
      }
    }
  }
  return { placed: working, notes, findings };
}

/**
 * Range wiggle for the bridge board (Tom, Dec 1 2026, 4:42 PM CT, "use wiggle room"). A 30 in bridge and its 3/4 in
 * board hang over a range that has a base filler on its far side (B15 + 1 3/4 in filler + range + B24). The board
 * pushes the upper after it off the base seam (W2430 over the B24 became W2130 and a filler). The base filler is
 * the wiggle room: the range, the microwave, the bridge and its board slide toward the filler's side by the
 * filler's width, so the range sits flush against the base before it, the bridge sits on the range, and the filler
 * ends up beside the cabinet after the range, under the board. Then matchUppersToBases puts the upper on the seam.
 *
 * Only inside the range's existing placement tolerance (`room.left` / `room.right`, the 3 in wiggle minus what the
 * earlier passes already used), never for a locked range, and only when the whole filler fits; a part-slide would
 * leave two fillers. Nothing else moves except the one base filler, which swaps to the other side of the range.
 */
const fmtQuarterIn = (inches: number): string => {
  const q = Math.round(inches * 4) / 4;
  const whole = Math.floor(q);
  const frac = q - whole;
  const part = frac === 0.25 ? "1/4" : frac === 0.5 ? "1/2" : frac === 0.75 ? "3/4" : "";
  return `${[whole > 0 || !part ? String(whole) : "", part].filter(Boolean).join(" ")}\u2033`;
};

const isStoveRange = (item: PlacedCabinet) => item.placement === "appliance" && !/^MW-/i.test(item.masterCode || "") && isRangeOrOven(item.masterCode, item.description);

export function slideRangeForBridgeBoard(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  heightIn: number | null;
  /** How far this range may still slide each way (inches, >= 0). */
  rangeRoomIn: (range: PlacedCabinet) => { left: number; right: number };
}): { placed: PlacedCabinet[]; notes: string[]; moves: { uid: string; kind: "stove"; wallId: string; deltaAlongIn: number; reason: "wiggle" }[] } {
  const { room } = input;
  const notes: string[] = [];
  const moves: { uid: string; kind: "stove"; wallId: string; deltaAlongIn: number; reason: "wiggle" }[] = [];
  let working = [...input.placed];
  if (input.heightIn == null) return { placed: working, notes, moves };
  const height = input.heightIn;
  const walls = Array.from(new Set(working.filter((item) => isStoveRange(item))
    .map((item) => cabinetWall(item, room)).filter(Boolean))) as string[];
  for (const wall of walls) {
    const startOf = (item: PlacedCabinet) => wallRunOffset(item, wall, room);
    const endOf = (item: PlacedCabinet) => startOf(item) + wallRunSpan(item, wall, room);
    const onWall = working.filter((item) => cabinetWall(item, room) === wall);
    for (const range of onWall.filter((item) => isStoveRange(item))) {
      const rangeStart = startOf(range);
      const rangeEnd = endOf(range);
      const inSpan = (item: PlacedCabinet) => startOf(item) >= rangeStart - ADJACENT_IN && endOf(item) <= rangeEnd + ADJACENT_IN;
      const bridge = onWall.find((item) => item.placement === "wall" && !isFillerItem(item) && !isPanelItem(item) && inSpan(item)
        && (Number(item.height) || 0) < height - HEIGHT_MATCH_IN);
      if (!bridge) continue;
      const boards = onWall.filter((item) => isThinSpacer(item, endOf(item) - startOf(item))
        && (Math.abs(startOf(item) - endOf(bridge)) <= ADJACENT_IN || Math.abs(endOf(item) - startOf(bridge)) <= ADJACENT_IN));
      // The board must be on the side the filler is NOT: that is the side that gets pushed off its seam.
      const board = boards.find((item) => Math.abs(startOf(item) - endOf(bridge)) <= ADJACENT_IN);
      if (!board) continue;
      const baseFillers = onWall.filter((item) => item.placement === "base" && isFillerItem(item) && !isPanelItem(item));
      const filler = baseFillers.find((item) => Math.abs(endOf(item) - rangeStart) <= ADJACENT_IN);
      if (!filler) continue;
      const slide = endOf(filler) - startOf(filler);
      if (slide < 0.5 || slide > 3 + COLLISION_EPSILON_IN) continue;
      const room_ = input.rangeRoomIn(range);
      if (slide > room_.left + COLLISION_EPSILON_IN) continue;
      // The base before the filler must be a cabinet (the range then closes against it), and the one after the
      // range must start where the range ends: the filler takes the gap the range leaves.
      const before = onWall.find((item) => item.placement === "base" && !isFillerItem(item) && Math.abs(endOf(item) - startOf(filler)) <= ADJACENT_IN);
      const after = onWall.find((item) => item.placement === "base" && !isFillerItem(item) && Math.abs(startOf(item) - rangeEnd) <= ADJACENT_IN);
      if (!before || !after) continue;
      const moving = new Set(onWall.filter((item) => item.uid !== filler.uid && (inSpan(item) || item.uid === board.uid)).map((item) => item.uid));
      // Nothing else may hang between the filler's old spot and the board's new one.
      const blocked = onWall.some((item) => !moving.has(item.uid) && item.uid !== filler.uid && item.placement !== "tall"
        && startOf(item) < endOf(board) - slide - COLLISION_EPSILON_IN && endOf(item) > startOf(filler) + COLLISION_EPSILON_IN
        && (item.placement === "wall" ? !isFillerItem(item) : false));
      if (blocked) continue;
      const shifted = (item: PlacedCabinet, delta: number): PlacedCabinet => ({
        ...item,
        ...wallPlacementAt(startOf(item) + delta, wallRunSpan(item, wall, room), Number(item.depth) || footprintDepth(item as unknown as DesignCabinet), wall as WallSide, room),
      });
      const fillerNewStart = rangeEnd - slide;
      working = working.map((item) => {
        if (item.uid === filler.uid) return shifted(item, fillerNewStart - startOf(item));
        if (moving.has(item.uid)) return shifted(item, -slide);
        return item;
      });
      moves.push({ uid: range.uid, kind: "stove", wallId: wall, deltaAlongIn: -slide, reason: "wiggle" });
      notes.push(`${range.masterCode} slid ${fmtQuarterIn(slide)} toward the cabinet before it (inside its ${fmtQuarterIn(room_.left)} wiggle room), with its ${bridge.masterCode} bridge and board; the ${fmtQuarterIn(slide)} base filler now sits after the range, so the wall cabinet after the board can start on the base seam on ${wall}.`);
    }
  }
  return { placed: working, notes, moves };
}
