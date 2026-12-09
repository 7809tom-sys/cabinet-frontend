import { framelessAboveFridgeHeight, isFramelessFortyWallHeight } from "./aefAboveFridge";
import { framelessRunTopLineIn, framelessWallTopDatumIn } from "./framelessWallTopAlignment";
import { REFRIGERATOR_PANEL_LIMIT_EPSILON_IN } from "./refrigeratorPanelLimit";
import { REFRIGERATOR_BRIDGE_FACE_EPSILON_IN } from "./refrigeratorBridgeDepth";
import { catalogSizeFromNumbers, pickClosestCatalogSize } from "./closestCatalogSize";
import { refrigeratorEndPanelInstalledDepth } from "./refrigeratorEndPanelCut";
import {
  cabinetWall,
  cabinetFrontIn,
  clampFillerExtensionIn,
  dim,
  REFRIGERATOR_SIDE_CLEARANCE_IN,
  refrigeratorBayRunMetrics,
  refrigeratorEndPanelThickness,
  refrigeratorSurroundElevation,
  wallPlacementAt,
  wallPlacementAtUnbounded,
  wallRunFrame,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";

import type { DesignerReviewFinding } from "./designerReviewFindings";

export type AutoDesignRefrigeratorBayResult =
  | {
      ok: true;
      /** Bridge + left panel + right panel; only the bridge in a Budget friendly bay (no end panels). */
      additions: PlacedCabinet[];
      /** Full physical enclosure span: left panel, 1/2-in clearance, fridge, 1/2-in clearance, right panel. */
      reservation: { wall: string; start: number; end: number };
      /** Material-list sentences for a substituted or pulled-forward cabinet above. */
      notes: string[];
      /**
       * The refrigerator itself, clamped to sit inside its two end panels (front, top). Callers must replace the
       * placed refrigerator with this one; it is the input unchanged when it already fit.
       */
      refrigerator: PlacedCabinet;
      /** Sentence for the material list when the refrigerator was clamped; null when it already fit. */
      refrigeratorClampNote: string | null;
      /** Things that could not be made to fit inside the panels. Shown to the user instead of letting them stick out. */
      warnings: string[];
      /** Design-review findings (Tom, Dec 9 2026: the cabinet over the fridge tops out above the run's line and no SKU matches). */
      findings: DesignerReviewFinding[];
      /** Builds a source-priced end panel for one side of the given opening (used to add a missing panel back). */
      panelFor: (side: "left-panel" | "right-panel", opening: { openingStart: number; openingEnd: number }) => PlacedCabinet | null;
    }
  | { ok: false; message: string };

type Input = {
  refrigerator: PlacedCabinet;
  room: RoomData;
  caps: readonly DesignCabinet[];
  endPanels: readonly DesignCabinet[];
  styleId: number | null;
  makeUid: () => string;
  /** Selected 30/36/42-inch upper height. The cabinet above tops out on this run's line (54 + height). Defaults to 30. */
  wallCabinetHeightIn?: number;
  /**
   * Frameless lines pair a 40 / 40.25 inch wall with the 22 5/8 inch refrigerator
   * box. A framed line that merely sells a 40 inch wall must not take that path.
   * Omitted means "decide from the height", which preserves existing callers.
   */
  framelessLine?: boolean;
  /**
   * Budget friendly pick (Tom, Nov 19 2026): no refrigerator end panels, and the cabinet over the
   * refrigerator is the line's ordinary 12-inch-deep wall box instead of the 24-inch-deep one.
   * Outside budget mode this is omitted and the bay is built exactly as before.
   */
  budget?: boolean;
};

/** Depth of the cabinet over the refrigerator in a Budget friendly build. */
export const BUDGET_REFRIGERATOR_CAP_DEPTH_IN = 12;
/** The cap's top may sit this far above the run's top line before it is swapped or flagged (catalog noise). */
const CAP_TOP_LINE_TOLERANCE_IN = 0.05;

/** Tolerance when comparing a part's face to its end panels' faces. */
export const PANEL_FIT_EPSILON_IN = 0.05;

/** A refrigerator with end panels always gets the full-depth refrigerator box above it. */
export const REFRIGERATOR_CAP_DEPTH_IN = 24;
/** Refrigerator widths Auto-Design can build a bay for. */
export const AUTO_DESIGN_REFRIGERATOR_WIDTHS_IN = [30, 33, 36, 42] as const;
/** Standard upper-cabinet bottom datum. A bay's cabinet above tops out at this plus the selected upper height. */
const UPPER_RUN_BOTTOM_IN = 54;
/** A bridge taller than this is not the automatic over-fridge fallback. */
export const OVER_FRIDGE_FALLBACK_MAX_HEIGHT_IN = 30;
/**
 * The enclosure may end this far past a wall and still be slid flush.
 * A quarter inch is one Designer eighth-grid step past a 150 inch wall when
 * the 36 inch refrigerator, its 1/2 inch clearances, and 3/4 inch panels are
 * centered at 131. A larger slide is still refused.
 */
export const AUTO_DESIGN_REFRIGERATOR_WALL_END_SHIFT_IN = 0.25;

export function overFridgeSubstitutionNote(masterCode: string, heightIn: number, depthIn: number = 24): string {
  const rounded = Math.round(heightIn * 1000) / 1000;
  const height = Number.isInteger(rounded) ? String(rounded) : String(rounded);
  return `Over-fridge 36x${depthIn} not in line; used ${masterCode} (${height}" H)`;
}

/** One-eighth-inch label used by the bay's review notes. */
function inchLabel(value: number): string {
  const rounded = Math.round(value * 8) / 8;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export type RefrigeratorCapPick = {
  cabinet: DesignCabinet;
  substitutionNote: string | null;
};

function capSize(candidate: DesignCabinet) {
  return catalogSizeFromNumbers(dim(candidate.width, 0), dim(candidate.height, 0), dim(candidate.depth, 0));
}

/**
 * The cabinet above a refrigerator is the 36-inch-wide, 24-inch-deep
 * refrigerator wall box. Among those boxes, take the height whose top lands
 * closest to the neighboring upper line (shorter wins a tie). A frameless
 * 40 inch run still wants its exact 22 5/8 inch box.
 *
 * When that preferred box is not in the line, use the tallest bridge under
 * 30 inches: 36 inch width and 24 inch depth first, then the closest depth.
 * Nothing under 30 inches keeps the previous refusal.
 */
export function pickAutoDesignRefrigeratorCap(
  caps: readonly DesignCabinet[],
  refrigeratorTop: number,
  wallCabinetHeightIn: number,
  ceilingIn: number,
  /**
   * True only when the caller knows the selected line is frameless.
   * `autoDesignLayout` passes the answer from the wall catalog; the default is
   * false so a framed line never inherits the frameless 94-1/4" top line.
   */
  framelessLine = false,
  refrigeratorWidthIn = 36,
  /** Depth of the box above. 24 (the full-depth refrigerator box) unless a Budget friendly build asks for 12. */
  capDepthIn: number = REFRIGERATOR_CAP_DEPTH_IN,
): RefrigeratorCapPick | null {
  // The box above matches the refrigerator width (30, 33, 36 or 42). When that width is not in
  // the line, the nearest narrower width that fits inside the panels is used instead, centered.
  // An over-wide box is never used: it would poke past the end panels.
  const openingIn = refrigeratorWidthIn + REFRIGERATOR_SIDE_CLEARANCE_IN * 2;
  const exactWidth = (candidate: DesignCabinet) => Math.abs(dim(candidate.width, 0) - refrigeratorWidthIn) <= 0.01;
  // The line the run's own uppers top out on: 54 + the selected upper height.
  const target = UPPER_RUN_BOTTOM_IN + wallCabinetHeightIn;
  const mountBottom = refrigeratorSurroundElevation(null, refrigeratorTop, 0).mountBottom;
  const fitsCeiling = (candidate: DesignCabinet) => mountBottom + dim(candidate.height, 0) <= ceilingIn + 0.01;
  // A frameless 40 1/4" run pairs with the 22 5/8" × 24" refrigerator wall.
  // A framed 42" request, and a framed line whose 42" class is sold as 40",
  // are not this height. A missing exact box falls through to the under-30 bridge.
  // Tom's decision (Nov 9 2026, issue #354 item 5): on the frameless line the box
  // above the refrigerator tops out on the one 94-1/4" line too. From the 72"
  // appliance datum that is the book's 22-5/8" box (72 + 22-5/8 = 94-5/8), so the
  // frameless line always takes that height whatever 30/36/42 class was asked for.
  // The cap's own bottom is floored at the 72" datum further down, so the top lands
  // on the line without the box ever floating.
  // Tom (Nov 15 2026) retired the forced 94-1/4" line: only a frameless 40" run
  // reaches it (and takes the 22-5/8" box). A 30" or 35" frameless run picks its
  // cap like every other line, so the cap's top meets that run's own top.
  const framelessCapHeight = framelessLine
    ? framelessAboveFridgeHeight(wallCabinetHeightIn)
    : null;
  if (framelessCapHeight != null) {
    const match = caps
      .filter((candidate) => (
        exactWidth(candidate)
        && Math.abs(dim(candidate.depth, 0) - capDepthIn) <= 0.01
        && Math.abs(dim(candidate.height, 0) - framelessCapHeight) <= 0.05
        && fitsCeiling(candidate)
      ))
      .sort((a, b) => a.masterCode.localeCompare(b.masterCode));
    if (match[0]) return { cabinet: match[0], substitutionNote: null };
  } else {
    // Owner rule order. First: a full-depth refrigerator box whose TOP lands on
    // the run's line, so it lines up with the other uppers and its face is already
    // at the panel plane. Second: any full-depth box, nearest top (the previous
    // behaviour, and the bay reports the compromise). Third, and only when the
    // line sells no full-depth box at this width: a shallower box, which the depth
    // rule then pulls forward to the panel.
    const surroundDatumIn = refrigeratorSurroundElevation(null, refrigeratorTop, 0).mountBottom;
    const runTop = UPPER_RUN_BOTTOM_IN + Math.max(0, Number(wallCabinetHeightIn) || 30);
    const placedAt = (candidate: DesignCabinet) => {
      const height = dim(candidate.height, 0);
      const linedUpBottom = runTop - height;
      return linedUpBottom >= surroundDatumIn - 0.01
        ? { linedUp: true, bottom: linedUpBottom, top: runTop }
        : { linedUp: false, bottom: surroundDatumIn, top: surroundDatumIn + height };
    };
    const sameWidth = caps.filter((candidate) => (
      exactWidth(candidate)
      && dim(candidate.height, 0) > 0
      && dim(candidate.depth, 0) > 0
      && dim(candidate.depth, 0) <= capDepthIn + 0.01
      && fitsCeiling(candidate)
    ));
    const fullDepth = sameWidth.filter((candidate) => dim(candidate.depth, 0) >= capDepthIn - 0.01);
    const rank = (list: readonly DesignCabinet[]) => list
      .map((candidate) => ({ candidate, ...placedAt(candidate) }))
      .sort((a, b) => (
        Number(b.linedUp) - Number(a.linedUp)
        || Math.abs(a.top - target) - Math.abs(b.top - target)
        || dim(b.candidate.height, 0) - dim(a.candidate.height, 0)
        || a.candidate.masterCode.localeCompare(b.candidate.masterCode)
      ));
    const chosen = rank(fullDepth)[0] ?? rank(sameWidth)[0];
    if (chosen) return { cabinet: chosen.candidate, substitutionNote: null };
  }
  const fitsOpening = (candidate: DesignCabinet) => dim(candidate.width, 0) > 0 && dim(candidate.width, 0) <= openingIn + 0.01;
  return fallbackOverFridgeCap(caps, fitsCeiling, refrigeratorWidthIn, fitsOpening, capDepthIn);
}

/**
 * Bridge fallback when the line sells no full-length refrigerator box: the
 * deepest box it does sell at the refrigerator's width, then the tallest one
 * whose top can still land on the run's upper line.
 */
function fallbackOverFridgeCap(
  caps: readonly DesignCabinet[],
  fitsCeiling: (candidate: DesignCabinet) => boolean,
  refrigeratorWidthIn = 36,
  fitsOpening: (candidate: DesignCabinet) => boolean = () => true,
  capDepthIn: number = REFRIGERATOR_CAP_DEPTH_IN,
): RefrigeratorCapPick | null {
  const underThirty = caps.filter((candidate) => {
    const size = capSize(candidate);
    return size != null && size.height < OVER_FRIDGE_FALLBACK_MAX_HEIGHT_IN && fitsCeiling(candidate) && fitsOpening(candidate);
  });
  const preferredShape = pickClosestCatalogSize({
    candidates: underThirty,
    wanted: { width: refrigeratorWidthIn, depth: capDepthIn },
    read: capSize,
    require: ["width", "depth"],
    toleranceIn: 0.5,
    rank: [{ axis: "height", by: "larger" }],
  });
  const closestDepth = preferredShape ?? pickClosestCatalogSize({
    candidates: underThirty,
    wanted: { width: refrigeratorWidthIn, depth: capDepthIn },
    read: capSize,
    rank: [
      { axis: "width", by: "closest" },
      { axis: "depth", by: "closest" },
      { axis: "height", by: "larger" },
    ],
  });
  if (!closestDepth) return null;
  return {
    cabinet: closestDepth.item,
    substitutionNote: overFridgeSubstitutionNote(closestDepth.item.masterCode, closestDepth.size.height, capDepthIn),
  };
}

/**
 * Source catalogs use both orientations for refrigerator-panel dimensions:
 * REPV rows keep the thin face in `width` and installed depth in `depth`, while
 * sheet-panel rows such as S2496 keep the 24-in installed depth in `width` and
 * the 3/4-in face in `depth`. Auto-Design must retain the real selected SKU in
 * either representation rather than declaring its panel unavailable.
 */
function refrigeratorPanelDimensions(candidate: DesignCabinet): { thickness: number; installedDepth: number; stockDepth: number } | null {
  const sourceWidth = Math.max(0, dim(candidate.width, 0));
  const sourceDepth = Math.max(0, dim(candidate.depth, 0));
  const widthIsThinFace = sourceWidth > 0 && sourceWidth <= 3;
  const depthIsThinFace = sourceDepth > 0 && sourceDepth <= 3;

  if (widthIsThinFace && sourceDepth > 3) {
    return {
      thickness: refrigeratorEndPanelThickness(candidate.width, 0.75),
      stockDepth: sourceDepth,
      installedDepth: clampFillerExtensionIn(sourceDepth, "tall"),
    };
  }
  if (depthIsThinFace && sourceWidth > 3) {
    return {
      thickness: refrigeratorEndPanelThickness(candidate.depth, 0.75),
      stockDepth: sourceWidth,
      installedDepth: clampFillerExtensionIn(sourceWidth, "tall"),
    };
  }
  return null;
}

/**
 * Auto-Design always creates a complete refrigerator bay before surrounding
 * straight runs are tiled: a 36-in appliance, both source-priced end panels,
 * and one matching 36-in source-priced refrigerator cabinet above. A filler is
 * never a refrigerator-bay member.
 */
export function buildMandatoryAutoDesignRefrigeratorBay({
  refrigerator,
  room,
  caps,
  endPanels,
  styleId,
  makeUid,
  wallCabinetHeightIn = 30,
  framelessLine = false,
  budget = false,
}: Input): AutoDesignRefrigeratorBayResult {
  const fridgeWidthIn = Number(refrigerator.width) || 0;
  if (!AUTO_DESIGN_REFRIGERATOR_WIDTHS_IN.some((width) => Math.abs(fridgeWidthIn - width) <= 0.01)) {
    return { ok: false, message: "Auto-Design refrigerator bays take a 30, 33, 36 or 42-inch refrigerator with a matching cabinet above." };
  }

  const ceilingIn = Math.max(0, Number(room.ceilingHeight) || 96);
  const capPick = pickAutoDesignRefrigeratorCap(
    caps, refrigerator.height ?? 70, wallCabinetHeightIn, ceilingIn, framelessLine, fridgeWidthIn,
    budget ? BUDGET_REFRIGERATOR_CAP_DEPTH_IN : REFRIGERATOR_CAP_DEPTH_IN,
  );
  if (!capPick) {
    return { ok: false, message: `No source-priced ${fridgeWidthIn}-inch-wide (or narrower, fitting inside the panels), ${budget ? BUDGET_REFRIGERATOR_CAP_DEPTH_IN : REFRIGERATOR_CAP_DEPTH_IN}-inch-deep refrigerator cabinet above is available for the selected cabinet line, and the line has no bridge under 30 inches to use instead.` };
  }
  // The run's own upper height: the source-priced class the build actually uses for its straight wall cabinets. The
  // cabinet above the refrigerator lines up with those, not with the appliance datum.
  const capHeightLineIn = Math.max(0, Number(wallCabinetHeightIn) || 30);
  // The frame the cap's TOP must reach. Tom (Nov 15 2026) retired the forced 94-1/4" frameless line: the cap meets
  // the run's own top (54 + the run's frameless class), like every other line.
  const upperLineTopIn = isFramelessFortyWallHeight(wallCabinetHeightIn)
    ? framelessWallTopDatumIn()
    : framelessLine
      ? framelessRunTopLineIn(capHeightLineIn)
      : UPPER_RUN_BOTTOM_IN + capHeightLineIn;
  const surroundDatumIn = refrigeratorSurroundElevation(room, refrigerator.height ?? 70, 0).mountBottom;
  // Tom, Dec 9 2026 (answer to the Dec 8 question): the wall cabinet over the fridge comes down to the run's top line.
  // Same width and depth only (the cap keeps its footprint): a real SKU whose top lands on the line with its bottom
  // within 1 in of the clearance datum. With none, nothing is swapped: the cap stays and the design review says so.
  let cap = capPick.cabinet;
  const findings: DesignerReviewFinding[] = [];
  let capTopNote: string | null = null;
  {
    const pickedHeight = Math.max(0, dim(cap.height, 0)) || 24;
    const pickedBottom = Math.max(upperLineTopIn - pickedHeight, surroundDatumIn);
    const pickedTop = pickedBottom + pickedHeight;
    if (pickedTop > upperLineTopIn + CAP_TOP_LINE_TOLERANCE_IN) {
      const sameFootprint = caps.filter((candidate) => candidate.id !== cap.id
        && Math.abs(dim(candidate.width, 0) - dim(cap.width, 0)) <= 0.01
        && Math.abs(dim(candidate.depth, 0) - dim(cap.depth, 0)) <= 0.01
        && dim(candidate.height, 0) > 0
        && upperLineTopIn - dim(candidate.height, 0) >= surroundDatumIn - 0.01
        && upperLineTopIn - dim(candidate.height, 0) - surroundDatumIn <= 1 + 1e-6);
      const match = sameFootprint.sort((a, b) => dim(b.height, 0) - dim(a.height, 0) || a.masterCode.localeCompare(b.masterCode))[0];
      if (match) {
        capTopNote = `${match.masterCode} (${inchLabel(dim(match.height, 0))}" H) over the refrigerator instead of ${cap.masterCode} (${inchLabel(pickedHeight)}" H) so its top meets the run's ${inchLabel(upperLineTopIn)}" line; the end panels are cut to match`;
        cap = match;
      } else {
        const over = Math.round((pickedTop - upperLineTopIn) * 100) / 100;
        findings.push({
          ruleId: "uppers-match-bases",
          code: "fridge-cap-top-off",
          severity: "warning",
          title: `The cabinet over the refrigerator tops out ${over}" above the run`,
          detail: `${cap.masterCode} tops out at ${inchLabel(pickedTop)}" while the run's wall cabinets top out at ${inchLabel(upperLineTopIn)}". The line sells no ${dim(cap.width, 0)}" x ${dim(cap.depth, 0)}" cabinet of the height that lands on the run's line (about ${inchLabel(upperLineTopIn - surroundDatumIn)}" tall), so nothing was swapped; the end panels are cut to this cabinet.`,
          cabinetCode: cap.masterCode,
        } as DesignerReviewFinding);
      }
    }
  }
  // Budget friendly (Tom, Nov 19 2026): no end panels at all. The bay is the appliance plus its
  // 1/2 inch clearances, the cabinet above is 12 inches deep, and nothing is clamped to a panel.
  const capDepthForBudget = Math.max(0, dim(cap.depth, 0)) || BUDGET_REFRIGERATOR_CAP_DEPTH_IN;
  const panelEntry = budget
    ? { candidate: null as DesignCabinet | null, dimensions: { thickness: 0, installedDepth: capDepthForBudget, stockDepth: 0 } }
    : endPanels
      .map((candidate) => ({ candidate, dimensions: refrigeratorPanelDimensions(candidate) }))
      .find((entry): entry is { candidate: DesignCabinet; dimensions: { thickness: number; installedDepth: number; stockDepth: number } } => entry.dimensions !== null);
  if (!panelEntry) {
    return { ok: false, message: "No source-priced refrigerator end panel is available for the selected cabinet line." };
  }
  const { candidate: panel, dimensions: panelDimensions } = panelEntry;

  const bay = refrigeratorBayRunMetrics(refrigerator, room);
  const panelThickness = panelDimensions.thickness;
  // The filler-depth cap still applies when the refrigerator is at least as
  // deep as the stock sheet. A shallower refrigerator is shown cut to the
  // appliance, and the stock depth is kept for the master BOM note.
  const panelCut = budget
    ? { cutDown: false, installedDepth: panelDimensions.installedDepth, stockDepth: 0 }
    : refrigeratorEndPanelInstalledDepth(panelDimensions.stockDepth, Number(refrigerator.depth) || 0);
  const panelDepth = panelCut.cutDown ? panelCut.installedDepth : panelDimensions.installedDepth;
  const capDepth = Math.max(0, dim(cap.depth, 0)) || 24;
  const capHeight = Math.max(0, dim(cap.height, 0)) || 24;
  // Height rule, separate from the depth rule: the cabinet above lines up with
  // the other uppers, so its TOP lands on the run's line (54 + the selected
  // upper height) and its bottom is that line less its own height. Hanging it
  // from the 72-inch appliance datum instead pushed an 18-inch bridge to 90 and
  // left it above the run it belongs to.
  const topAlignedBottomIn = upperLineTopIn - capHeight;
  // Lining up wins whenever the box still clears the appliance. A box that cannot
  // both reach the line and clear the appliance is lifted to the clearance datum
  // instead of intersecting the refrigerator; a sub-inch shortfall is catalog
  // noise and is not reported.
  const mountBottom = topAlignedBottomIn >= surroundDatumIn - 0.01 ? topAlignedBottomIn : surroundDatumIn;
  const heightRuleCompromised = mountBottom - topAlignedBottomIn > 1;
  // End panels finish on the same line as the cabinet above, so the enclosure
  // reads as one piece with the run. A panel never hangs below the appliance.
  const panelHeight = Math.max(
    refrigeratorSurroundElevation(room, refrigerator.height ?? 70, capHeight).top,
    mountBottom + capHeight,
  );
  const capWidth = Math.max(0, dim(cap.width, 0)) || fridgeWidthIn;
  // A deeper box would stick out past the panel face. Cut it back to the panel
  // before it is seated. Nothing is left overhanging.
  const capPastPanel = capDepth > panelDepth + REFRIGERATOR_PANEL_LIMIT_EPSILON_IN;
  const installedCapDepth = capPastPanel ? panelDepth : capDepth;
  // Centered on the refrigerator, so a narrower substitute sits inside the opening with equal gaps.
  const capSpot = wallPlacementAt(bay.refrigeratorCenter - capWidth / 2, capWidth, installedCapDepth, bay.side, room);
  // A substituted box shallower than the finished enclosure is pulled forward
  // so its face meets the panel face. The depth rule is not conditional on a
  // substitution: whenever a panel is used, the cabinet above sits flush with it.
  const enclosureFace = Math.min(panelDepth, Math.max(0, Number(refrigerator.depth) || panelDepth));
  const needsPullForward = installedCapDepth + REFRIGERATOR_BRIDGE_FACE_EPSILON_IN < enclosureFace;
  const flushSpot = needsPullForward ? pullWallCabinetFaceTo(capSpot, installedCapDepth, enclosureFace, bay.side, room) : capSpot;
  const pullForward = needsPullForward;
  const widthSubstituted = Math.abs(capWidth - fridgeWidthIn) > 0.01;
  const notes = [
    ...(capPick.substitutionNote ? [capPick.substitutionNote] : []),
    ...(capTopNote ? [capTopNote] : []),
    ...(widthSubstituted ? [`No ${fridgeWidthIn}" cabinet above this refrigerator in the line; used ${cap.masterCode} (${capWidth}" wide), centered, with a filler gap each side`] : []),
    ...(pullForward ? [`Over-fridge ${cap.masterCode} pulled forward flush with the refrigerator end panel`] : []),
    ...(heightRuleCompromised ? [`${cap.masterCode} above the refrigerator is too tall to top out on the ${inchLabel(upperLineTopIn)}" upper line, so it sits at the ${inchLabel(mountBottom)}" clearance instead`] : []),
    ...(capPastPanel ? [`${cap.masterCode} above the refrigerator set to ${panelDepth}" deep so it does not extend past the refrigerator end panel (was ${capDepth}")`] : []),
  ];
  // The refrigerator must stay inside its surrounding panels (Tom, Oct 31): panels are capped at 24 in. deep, so a
  // deeper refrigerator used to stick out past their faces and made the panel read as doubled. Seat it at the panel
  // depth instead (same wall position, same width) and top it at the panel height. A cabinet above that is deeper
  // than the panels is cut back to the panel face before it is placed.
  const warnings: string[] = [];
  let placedRefrigerator = refrigerator;
  let clampNote: string | null = null;
  const fridgeDepth = Number(refrigerator.depth) || 0;
  const fridgeHeight = Number(refrigerator.height) || 0;
  if (!budget && fridgeDepth > panelDepth + PANEL_FIT_EPSILON_IN) {
    const reseat = wallPlacementAt(bay.refrigeratorStart, refrigerator.width, panelDepth, bay.side, room);
    placedRefrigerator = { ...placedRefrigerator, ...reseat, depth: panelDepth, rotation: reseat.rotation };
    clampNote = `Refrigerator set to ${panelDepth}" deep so it stays inside its end panels (was ${fridgeDepth}")`;
  }
  if (!budget && fridgeHeight > panelHeight + PANEL_FIT_EPSILON_IN) {
    placedRefrigerator = { ...placedRefrigerator, height: panelHeight };
    clampNote = [clampNote, `Refrigerator set to ${panelHeight}" high so it stays inside its end panels (was ${fridgeHeight}")`].filter(Boolean).join("; ");
  }
  const leftPanelSpot = wallPlacementAtUnbounded(bay.openingStart - panelThickness, panelThickness, panelDepth, bay.side, room);
  const rightPanelSpot = wallPlacementAtUnbounded(bay.openingEnd, panelThickness, panelDepth, bay.side, room);
  const shared = { refrigeratorAssemblyId: refrigerator.uid, styleId };

  const bridge: PlacedCabinet = {
    uid: makeUid(),
    cabinetId: cap.id,
    masterCode: cap.masterCode,
    description: cap.description,
    category: cap.category,
    subCategory: cap.subCategory,
    placement: "wall",
    ...flushSpot,
    width: capWidth,
    depth: installedCapDepth,
    height: capHeight,
    rotation: flushSpot.rotation,
    wallId: flushSpot.wallId,
    wallOffset: flushSpot.wallOffset,
    ...(pullForward ? { depthPositionAdjusted: true } : {}),
    ...(budget ? { refrigeratorBudgetBridge: true } : {}),
    ...(notes.length ? { fieldModificationNote: notes.join("; ") } : {}),
    numberOfDoors: cap.numberOfDoors,
    numberOfDrawers: cap.numberOfDrawers,
    catalogImageUrl: cap.catalogImageUrl ?? null,
    refrigeratorAssemblyRole: "bridge",
    mountBottom,
    ...shared,
  };

  const makePanel = (side: "left-panel" | "right-panel", spot: ReturnType<typeof wallPlacementAtUnbounded>): PlacedCabinet => ({
    uid: makeUid(),
    cabinetId: panel!.id,
    masterCode: panel!.masterCode,
    description: panel!.description,
    category: "Panel",
    subCategory: "Refrigerator End Panel",
    placement: "tall",
    ...spot,
    width: panelThickness,
    depth: panelDepth,
    nominalDepth: panelDepth,
    ...(panelCut.cutDown ? { refrigeratorPanelStockDepth: panelCut.stockDepth } : {}),
    height: panelHeight,
    rotation: spot.rotation,
    wallId: spot.wallId,
    wallOffset: spot.wallOffset,
    numberOfDoors: 0,
    numberOfDrawers: 0,
    catalogImageUrl: panel!.catalogImageUrl ?? null,
    customProfile: "refrigerator-end-panel",
    refrigeratorAssemblyRole: side,
    mountBottom: 0,
    ...shared,
  });

  const panelFor = (side: "left-panel" | "right-panel", opening: { openingStart: number; openingEnd: number }): PlacedCabinet | null => (budget ? null : makePanel(
    side,
    wallPlacementAtUnbounded(side === "left-panel" ? opening.openingStart - panelThickness : opening.openingEnd, panelThickness, panelDepth, bay.side, room),
  ));
  return {
    ok: true,
    panelFor,
    additions: budget ? [bridge] : [bridge, makePanel("left-panel", leftPanelSpot), makePanel("right-panel", rightPanelSpot)],
    // Budget friendly has no panels, so the neighbors close against the appliance itself.
    reservation: budget
      ? { wall: bay.side, start: bay.refrigeratorStart, end: bay.refrigeratorEnd }
      : {
        wall: bay.side,
        start: bay.openingStart - panelThickness,
        end: bay.openingEnd + panelThickness,
      },
    notes,
    refrigerator: placedRefrigerator,
    refrigeratorClampNote: clampNote,
    warnings,
    findings: findings.map((finding) => ({ ...finding, cabinetUid: bridge.uid })),
  };
}

export type MeasuredRefrigeratorBay = {
  existing: PlacedCabinet[];
  additions: PlacedCabinet[];
  shiftIn: number;
  omittedCornerPanel: "left-panel" | "right-panel" | null;
  reservation: { wall: string; start: number; end: number };
  /** Told to the user when the refrigerator stays in the corner. */
  note: string | null;
};

function measuredAlong(item: PlacedCabinet, side: WallSide, room: RoomData): { start: number; end: number } {
  const start = item.wallId === side && Number.isFinite(Number(item.wallOffset))
    ? Number(item.wallOffset)
    : wallRunOffset(item, side, room);
  return { start, end: start + wallRunSpan(item, side, room) };
}

function isBayPanel(item: PlacedCabinet): boolean {
  return item.refrigeratorAssemblyRole === "left-panel" || item.refrigeratorAssemblyRole === "right-panel";
}

function isBayFiller(item: PlacedCabinet): boolean {
  return item.refrigeratorAssemblyRole === "bridge-left-filler" || item.refrigeratorAssemblyRole === "bridge-right-filler";
}

/**
 * Keep a measured refrigerator that sits in a corner. The ordinary fitter
 * slides the whole bay about 1¼ inches so both ¾ inch panels land on the same
 * wall, and Auto-Design then refuses any slide larger than ¼ inch. That
 * refusal is not a catalog gap: the adjoining wall already closes the corner
 * side. Drop only the panel (and filler) that would leave the wall, leave the
 * refrigerator where it was measured, and keep the open-side panel at the
 * depth already field-cut flush to the refrigerator.
 *
 * Returns null when the slide is not explained by a corner-side panel, so the
 * caller can still refuse a bay that overlaps another cabinet.
 */
export function acceptMeasuredCornerRefrigeratorBay(input: {
  refrigerator: PlacedCabinet;
  room: RoomData;
  additions: readonly PlacedCabinet[];
  fitted: { existing: PlacedCabinet[]; additions: PlacedCabinet[]; shiftIn: number };
  reservation: { wall: string; start: number; end: number };
}): MeasuredRefrigeratorBay | null {
  const shiftLimit = AUTO_DESIGN_REFRIGERATOR_WALL_END_SHIFT_IN + 1e-6;
  if (Math.abs(input.fitted.shiftIn) <= shiftLimit) {
    return {
      existing: input.fitted.existing,
      additions: input.fitted.additions,
      shiftIn: input.fitted.shiftIn,
      omittedCornerPanel: null,
      reservation: {
        wall: input.reservation.wall,
        start: input.reservation.start + input.fitted.shiftIn,
        end: input.reservation.end + input.fitted.shiftIn,
      },
      note: null,
    };
  }

  const side = cabinetWall(input.refrigerator, input.room);
  const frame = wallRunFrame(side, input.room);
  if (!frame) return null;
  const fridgeSpan = measuredAlong(input.refrigerator, side, input.room);
  if (fridgeSpan.start < -0.02 || fridgeSpan.end > frame.length + 0.02) return null;

  const offRun = (item: PlacedCabinet) => {
    const span = measuredAlong(item, side, input.room);
    return span.start < -0.02 || span.end > frame.length + 0.02;
  };
  const hanging = input.additions.filter(offRun);
  if (hanging.length === 0 || hanging.some((item) => !isBayPanel(item) && !isBayFiller(item))) return null;
  const omitted = hanging.find(isBayPanel);
  const keptPanels = input.additions.filter((item) => isBayPanel(item) && !offRun(item));
  if (!omitted || keptPanels.length === 0) return null;
  if (omitted.refrigeratorAssemblyRole !== "left-panel" && omitted.refrigeratorAssemblyRole !== "right-panel") return null;

  const dropped = new Set(hanging.map((item) => item.uid));
  const additions = input.additions.filter((item) => !dropped.has(item.uid));
  let start = fridgeSpan.start;
  let end = fridgeSpan.end;
  for (const item of additions) {
    const span = measuredAlong(item, side, input.room);
    start = Math.min(start, Math.max(0, span.start));
    end = Math.max(end, Math.min(frame.length, span.end));
  }
  const openPanel = keptPanels[0]!;
  const cut = openPanel.refrigeratorPanelStockDepth != null
    ? ` The open-side ${openPanel.masterCode} panel is field-cut flush to the refrigerator depth.`
    : "";
  return {
    existing: input.fitted.existing.map((item) => item.uid === input.refrigerator.uid ? input.refrigerator : item),
    additions,
    shiftIn: 0,
    omittedCornerPanel: omitted.refrigeratorAssemblyRole,
    reservation: { wall: side, start, end },
    note: `The refrigerator stays in the corner. The corner-side end panel is omitted because the adjoining wall closes that side.${cut}`,
  };
}

/**
 * The refrigerator stays on its measured spot. A panel that would hang past
 * the wall by at most 1.5 inches is pulled back onto the wall instead of
 * sliding the appliance. A larger miss is left for the caller to refuse.
 */
export function holdRefrigeratorPanelsOnWall(
  additions: readonly PlacedCabinet[],
  room: RoomData,
): { additions: PlacedCabinet[]; note: string | null } {
  const notes: string[] = [];
  const next = additions.map((item) => {
    if (item.refrigeratorAssemblyRole !== "left-panel" && item.refrigeratorAssemblyRole !== "right-panel") return item;
    const side = (item.wallId ?? "top") as WallSide;
    const frame = wallRunFrame(side, room);
    if (!frame) return item;
    const start = item.wallOffset != null && Number.isFinite(Number(item.wallOffset))
      ? Number(item.wallOffset)
      : 0;
    const width = Math.max(0, Number(item.width) || 0);
    let along = start;
    if (start < -0.001) along = 0;
    if (start + width > frame.length + 0.001) along = Math.max(0, frame.length - width);
    if (Math.abs(along - start) <= 0.001 || Math.abs(along - start) > 1.5) return item;
    const spot = wallPlacementAtUnbounded(along, width, Math.max(0, Number(item.depth) || 0), side, room);
    notes.push(`The refrigerator stays where it was measured. ${item.masterCode} is held on the wall; the refrigerator was not slid to close the ${Math.abs(along - start).toFixed(3)}" panel gap.`);
    return { ...item, ...spot, wallId: spot.wallId ?? item.wallId, wallOffset: spot.wallOffset ?? along };
  });
  return { additions: next, note: notes[0] ?? null };
}

/**
 * Move a wall cabinet's front to `faceDepth` without changing its box depth.
 * The shift is along that wall's inward normal, on a rectangle side and on an
 * angled wall alike. `seatCabinetFrontIn` is the same move for a saved cabinet.
 */
function pullWallCabinetFaceTo(
  spot: { x: number; y: number; rotation: number; wallId?: string; wallOffset?: number },
  cabinetDepth: number,
  faceDepth: number,
  side: WallSide,
  room: RoomData,
): { x: number; y: number; rotation: number; wallId?: string; wallOffset?: number } {
  const inset = Math.max(0, faceDepth - cabinetDepth);
  if (inset <= 0) return spot;
  const frame = wallRunFrame(side, room);
  if (!frame) return spot;
  return {
    ...spot,
    x: spot.x + frame.inward.x * inset,
    y: spot.y + frame.inward.y * inset,
  };
}

/**
 * Budget friendly re-flow (Tom, Nov 19 2026). With no end panels, a refrigerator that stands a few
 * inches off a free wall end would leave a sliver no stock cabinet can close and a wide filler. The
 * run is shifted instead: the refrigerator slides flush to that wall end , so the cabinets on its other side take the freed width in stock sizes.
 *
 * Only a gap of at most BUDGET_FRIDGE_SLIDE_MAX_IN is slid, and only toward a wall end that no run
 * continues past (`isFreeWallEnd` says whether the joined wall carries no cabinets). Anything else
 * is left exactly where it was measured.
 */
export const BUDGET_FRIDGE_SLIDE_MAX_IN = 6.05;

export function budgetSlideRefrigeratorToWallEnd(
  refrigerator: PlacedCabinet,
  room: RoomData,
  isFreeWallEnd: (joinedWallId: string | null) => boolean,
): { refrigerator: PlacedCabinet; note: string } | null {
  const side = cabinetWall(refrigerator, room);
  const frame = wallRunFrame(side, room);
  if (!side || !frame) return null;
  const width = Number(refrigerator.width) || 0;
  const start = wallRunOffset(refrigerator, side, room);
  const end = start + wallRunSpan(refrigerator, side, room);
  // No panels, so no 1/2 inch clearance is held: the appliance goes flush against the wall end.
  const flushStart = 0;
  const startGap = start;
  const endGap = frame.length - end;
  const candidates: Array<{ gap: number; target: number }> = [];
  if (startGap > flushStart + 0.05 && startGap <= BUDGET_FRIDGE_SLIDE_MAX_IN && isFreeWallEnd(wallRunJoinAt(frame, "start", room)?.frame.id ?? null)) {
    candidates.push({ gap: startGap, target: flushStart });
  }
  if (endGap > flushStart + 0.05 && endGap <= BUDGET_FRIDGE_SLIDE_MAX_IN && isFreeWallEnd(wallRunJoinAt(frame, "end", room)?.frame.id ?? null)) {
    candidates.push({ gap: endGap, target: frame.length - flushStart - width });
  }
  const pick = candidates.sort((a, b) => a.gap - b.gap)[0];
  if (!pick) return null;
  const spot = wallPlacementAt(pick.target, width, Number(refrigerator.depth) || 0, side, room);
  const moved = Math.round(Math.abs(pick.target - start) * 100) / 100;
  return {
    refrigerator: { ...refrigerator, ...spot, rotation: spot.rotation },
    note: `Budget friendly: refrigerator slid ${moved}″ flush to the wall end (no end panels), so the cabinets beside it close with stock widths instead of a filler.`,
  };
}
