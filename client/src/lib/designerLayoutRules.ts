import { buildRequiredBlindCornerFiller, requiredBlindCornerFillerGroupId, requiresConfiguredBlindCornerFiller } from "./blindCornerRequiredFiller";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import { repairMissingAngledWallFillers } from "./angledWallFiller";
import { CROWN_MITER_CUT_ALLOWANCE_IN } from "./crownTakeoff";
import {
  COLLISION_EPSILON_IN,
  CROWN_MITER_ALLOWANCE_IN,
  STD,
  appendCollisionFreePlacements,
  cabinetFrontIn,
  cabinetPlacementCollisionDetail,
  cabinetWall,
  dim,
  formatEighthInches,
  freeSegmentsOnWall,
  isFillerItem,
  isRangeOrOven,
  isRefrigerator,
  isRefrigeratorEndPanel,
  placedCornerGeometryKind,
  placedFootprint,
  matchInstalledFillerToCabinet,
  normalizeGlassStackersToParentFronts,
  normalizeInstalledFillersToAdjacentCabinets,
  normalizeOverSinkWallMounts,
  normalizeSinkFixturesToBases,
  normalizeStandardWallMounts,
  normalizeWd18CountertopMounts,
  refrigeratorEndPanelConflictDetail,
  seatCabinetFrontIn,
  wallLength,
  wallPlacementAt,
  wallPlacementAtUnbounded,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  clampPlacedToRefrigeratorPanels,
  refrigeratorPanelOuterStops,
  type DesignCabinet,
  type PlacedCabinet,
  type RoomData,
  type SinkFixture,
  type WallOpening,
  type WallSide,
} from "./design";
import { normalizeOverApplianceWallMounts } from "./overApplianceMount";
import { normalizeRefrigeratorBridgeDepth } from "./refrigeratorBridgeDepth";
import { normalizeBridgeBoards } from "./bridgeHalfInchFillers";
import { fillGapsUnderOneAndAHalf } from "./subOneAndHalfFiller";
import { planAutoDesignBaseSegment } from "./autoDesignSeamFillers";
import { removeIllegalFillers } from "./fillerPlacementRule";
import { closeOverRangeMicrowaveSideGaps } from "./overRangeMicrowaveFiller";
import { applyFramelessDoorClearanceFillers } from "./framelessDoorClearance";
import {
  effectiveSmallGapFillerMaxIn,
  fillerFirstPreference,
  findPreferredSmallGapFillerOpportunity,
  type SmallGapFillerOpportunity,
} from "./smallGapFiller";
import { kitchenRuleNumber, KITCHEN_RULE_PARAMETER_DEFAULTS } from "./kitchenRuleParameters";
import { clampTrimRunSpans } from "./refrigeratorPanelLimit";
import { normalizeContinuousVerticalFillers } from "./verticalFiller";
import { normalizeUpperHeights } from "./designerFaceRules";
import { enforceDesignerCabinetFronts, type DesignerFrontCatalogRow } from "./cabinetGraphics";

/**
 * The most a user-placed Auto-Design appliance may slide along its own wall
 * while the run is fitted. The cap is measured from the original placement,
 * not from a later corner nudge. Movement is horizontal only: left or right
 * along the wall, never in or out. Sinks and refrigerators use their own caps.
 *
 * Every constant below is the CODE DEFAULT. The live number is read through
 * `kitchenRuleNumber` so an admin can change it in Kitchen Rules without a
 * deploy; until an admin saves a value the default here is what runs.
 */
export const AUTO_DESIGN_WIGGLE_ROOM_IN = KITCHEN_RULE_PARAMETER_DEFAULTS.jog_max_in;
/** A sink base may slide at most this far from the measured center. The faucet stays on that base. */
export const SINK_SHIFT_LIMIT_IN = KITCHEN_RULE_PARAMETER_DEFAULTS.sink_shift_limit_in;
/** A refrigerator bay may slide at most this far from the measured center to close a gap. */
export const REFRIGERATOR_SHIFT_LIMIT_IN = KITCHEN_RULE_PARAMETER_DEFAULTS.refrigerator_shift_limit_in;
/**
 * A user-measured refrigerator may slide this far away from a corner while a
 * corner cabinet is seated. This does not change the bay gap-closing slide.
 * The live value is `measuredRefrigeratorCornerShiftLimitIn()` so an admin
 * override and the corner-seating error stay on the same number.
 */
export const MEASURED_REFRIGERATOR_CORNER_SHIFT_LIMIT_IN = KITCHEN_RULE_PARAMETER_DEFAULTS.measured_fridge_corner_shift_in;

/**
 * Wiggle-room jog from the measured center. Every appliance, including the
 * refrigerator, stays inside the jog. The bay slide and the corner-seating
 * slide are separate rules and are not this jog.
 */
export function autoDesignShiftLimitIn(kind: string): number {
  void kind;
  return kitchenRuleNumber("jog_max_in");
}

/**
 * Owner rule: the range, the refrigerator, and the SINK BASE may slide during the
 * wiggle pass, but each by at most their own cap from where it was measured. A
 * sink base stays centered on the window within that cap. Everything else that
 * is not an anchor uses the normal wiggle allowance.
 *
 * The cap equals the general jog (3 inches). It is still read separately so an
 * admin can tighten the appliance allowance without tightening every cabinet.
 */
export const ANCHOR_WIGGLE_CAP_IN = KITCHEN_RULE_PARAMETER_DEFAULTS.anchor_wiggle_cap_in;

/** Anchor kinds that may slide, and the cap they slide within. */
export function anchorWiggleLimitIn(kind: string): number {
  const normalized = (kind ?? "").toLowerCase();
  // The refrigerator is never slid to close a gap. A filler takes a gap under 1.5 inches.
  if (normalized === "refrigerator") return 0;
  if (normalized === "sink" || normalized === "stove" || normalized === "range") {
    return Math.min(kitchenRuleNumber("anchor_wiggle_cap_in"), autoDesignShiftLimitIn(kind));
  }
  return autoDesignShiftLimitIn(kind);
}

/** Corner-seating cap for a refrigerator the user placed by center measurement. */
export function measuredRefrigeratorCornerShiftLimitIn(): number {
  return kitchenRuleNumber("measured_fridge_corner_shift_in");
}

/** Live sink base shift cap, read by the gap solver. */
export function sinkShiftLimitIn(): number {
  return kitchenRuleNumber("sink_shift_limit_in");
}

/** Live refrigerator bay gap-closing slide, read by corner seating. */
export function refrigeratorShiftLimitIn(): number {
  return kitchenRuleNumber("refrigerator_shift_limit_in");
}

const WIGGLE_STEP_IN = 1 / 8;

export type DesignerRulePhase = "wiggle" | "corner-first" | "shared-pipeline" | "auto-design-stage" | "invariant";

export type DesignerLayoutRule = {
  id: string;
  /** Short name used in the designer rule list. */
  name: string;
  phase: DesignerRulePhase;
  summary: string;
};

/**
 * The rules a auto-design kitchen actually accounts for. There was no separate
 * 21-rule registry; `surroundingRules` on the build plan is only a four-word
 * label. This list is the executable set: wiggle and the shared pipeline run
 * from here, stage rules already run inside the auto-design build, and the
 * invariant rules are checked rather than reimplemented.
 */
export const DESIGNER_LAYOUT_RULES: readonly DesignerLayoutRule[] = [
  {
    id: "wiggle-room",
    name: "wiggle room",
    phase: "wiggle",
    summary: "During Auto-Design, slide a user-placed appliance left or right along its own wall when that yields a better cabinet fit. Ranges and dishwashers move at most 3 inches and sinks at most 3 inches. The refrigerator is never slid to close a gap. The smallest shift that works is used.",
  },
  {
    id: "straight-base-largest-first",
    name: "straight base largest-first",
    phase: "auto-design-stage",
    summary: "Remaining base runs use the shared auto-fill engine, largest-first, on the straight base catalog.",
  },
  {
    id: "range-neighbor-minimum",
    name: "range neighbor minimum",
    phase: "auto-design-stage",
    summary: "A range keeps a real cabinet at least 15 inches wide on each side.",
  },
  {
    id: "small-gap-filler",
    name: "standard small-gap filler",
    phase: "shared-pipeline",
    summary: "A measured cabinet seam of 6 inches or less receives the standard catalog filler instead of being left open. A leftover of 3 inches or less is placed without asking.",
  },
  {
    id: "frameless-door-clearance-filler",
    name: "frameless door clearance filler",
    phase: "shared-pipeline",
    summary: "A frameless cabinet butted against a refrigerator wall cabinet, refrigerator tall cabinet, or refrigerator end panel receives the standard 3-inch door-clearance filler without asking. Framed lines are unchanged.",
  },
  {
    id: "filler-adjoining-finish",
    name: "filler adjoining finish",
    phase: "shared-pipeline",
    summary: "A filler takes the color and supplier finish of the cabinet it fills against.",
  },
  {
    id: "lower-seam-filler",
    name: "lower seam filler",
    phase: "auto-design-stage",
    summary: "Openings the standard filler does not close, up to 12 inches, still receive catalog seam filler.",
  },
  {
    id: "range-flank-base-cabinets",
    name: "a real base cabinet on each side of the range",
    phase: "auto-design-stage",
    summary: "A real base cabinet always stands on each side of the range. When a side opening is a hair off a stock width, the range is slid along its own wall by the small difference (inside the anchor cap) so both sides land on widths the line sells. Filler is used only when no stock width fits after the move.",
  },
  {
    id: "range-flank-finished-ends",
    name: "finished end on the outside of each range flank",
    phase: "auto-design-stage",
    summary: "The outside of the base cabinet on each side of the range gets the line's own end panel, cut from catalog stock and placed in the drawing so only real placed items are billed. A side already finished by a neighbouring cabinet or the wall is reported instead of double-stocked.",
  },
  {
    id: "nine-inch-tray-base",
    name: "nine-inch tray base",
    phase: "shared-pipeline",
    summary: "A 9-inch base cabinet has no drawers; it is a tray base.",
  },
  {
    id: "blind-corner-required-filler",
    name: "blind-corner required filler",
    phase: "shared-pipeline",
    summary: "A blind corner that requires its filler gets that catalog filler when it is missing.",
  },
  {
    id: "angled-wall-filler",
    name: "angled-wall filler",
    phase: "shared-pipeline",
    summary: "A cabinet at an angled wall keeps its required transition filler.",
  },
  {
    id: "over-sink-wall-mount",
    name: "over-sink wall mount",
    phase: "shared-pipeline",
    summary: "Wall cabinets over a sink or window use the over-sink mount, and drop back when the opening is gone.",
  },
  {
    id: "wd18-countertop-mount",
    name: "WD18 countertop mount",
    phase: "shared-pipeline",
    summary: "A WD18 drawer sits on the countertop rather than the ordinary wall line.",
  },
  {
    id: "standard-wall-mount",
    name: "standard wall mount",
    phase: "shared-pipeline",
    summary: "Ordinary wall cabinets keep the standard mount height unless a specific exception applies.",
  },
  {
    id: "glass-stacker-front",
    name: "glass stacker front",
    phase: "shared-pipeline",
    summary: "A glass stacker stays on the front of the wall cabinet that supports it.",
  },
  {
    id: "nothing-above-sink",
    name: "nothing above the sink",
    phase: "auto-design-stage",
    summary: "A wall cabinet goes over the sink. A window over the sink leaves that span open.",
  },
  {
    id: "sink-window-clearance",
    name: "sink window clearance",
    phase: "auto-design-stage",
    summary: "A measured sink window is as wide as the sink, and wall cabinets stop 3 inches short of it.",
  },
  {
    id: "corner-upper-twelve",
    name: "12-inch corner upper",
    phase: "auto-design-stage",
    summary: "The corner upper used by auto-design is the 12-inch corner wall cabinet.",
  },
  {
    id: "refrigerator-bay",
    name: "refrigerator bay",
    phase: "auto-design-stage",
    summary: "The refrigerator keeps its panels and the cabinet above. The whole bay may slide at most 6 inches along its wall to close a gap. A refrigerator seated in a corner stays there: the panel that would leave the wall is omitted, and the open-side panel is field-cut flush to the refrigerator depth.",
  },
  {
    id: "corner-appliance-nudge",
    name: "corner appliance nudge",
    phase: "auto-design-stage",
    summary: "A range may slide up to 3 inches away from a corner. A refrigerator that sits in the corner is the corner occupant: no blind corner is added there and the refrigerator is not nudged out. A refrigerator that is only near the corner may still slide up to 12 inches when the user measured it, or 6 inches when it was auto-placed. The smallest shift that clears the corner is used.",
  },
  {
    id: "sink-fixture-on-base",
    name: "sink fixture on base",
    phase: "shared-pipeline",
    summary: "The sink fixture stays on its sink base, and a deck faucet sits on the counter behind the basin.",
  },
  {
    id: "trim-single-supplier",
    name: "trim single supplier",
    phase: "shared-pipeline",
    summary: "Moulding, light rail, shoe, crown, toe-kick, and batten on one project come from one supplier.",
  },
  {
    id: "nothing-past-refrigerator-panel",
    name: "nothing past the refrigerator panel",
    phase: "shared-pipeline",
    summary: "No filler, trim, cabinet, countertop, or other piece may extend past a refrigerator end panel's outer face or front, not even by a fraction of an inch. A filler or trim that would cross is shortened, or dropped when nothing measurable would remain.",
  },
  {
    id: "crown-miter-allowance",
    name: "crown miter allowance",
    phase: "invariant",
    summary: "Crown takeoff keeps the 4-inch cut allowance at each miter.",
  },
  {
    id: "faucet-on-counter",
    name: "the faucet on the counter",
    phase: "invariant",
    summary: "A default sink is created with its faucet on, and a non-apron sink keeps that faucet on the rear deck.",
  },
  // ── Owner kitchen rules (rules 1–14) ─────────────────────────────────────
  {
    id: "appliance-anchors-first",
    name: "appliances are anchors first",
    phase: "auto-design-stage",
    summary: "The range, sink and refrigerator are seated as fixed anchors before any cabinet is chosen. Each may slide at most 3 inches from its measured center, the refrigerator bay slides as one assembly, and nothing ever extends past the refrigerator end panel.",
  },
  {
    id: "corner-first-least-waste",
    name: "corner-first, least waste",
    phase: "corner-first",
    summary: "The corner is planned against the anchors before any other cabinet: a blind corner at its pull, a blind corner pulled further to fill the leg, and a straight base are compared, and the least waste wins. A blind corner that fits beats a straight base, and a real corner cabinet is seated flush in the corner.",
  },
  {
    id: "leftover-real-cabinets-first",
    name: "real cabinets before filler",
    phase: "auto-design-stage",
    summary: "A leftover opening is closed with a real cabinet first: the adjoining cabinet grows to a wider SKU of the same family (an 18 drawer base becomes a 27), or a real narrow cabinet plus a small filler takes the last inch. Filler is the last resort, and a bare 1 to 1½ inch gap is left at a finished end.",
  },
  {
    id: "nothing-past-wall-or-room",
    name: "nothing past a wall or room bound",
    phase: "shared-pipeline",
    summary: "No cabinet, filler or panel may extend past the end of the wall it was measured on or outside the drawn room. A U-shape never adds a run on a fourth wall that is not part of the kitchen.",
  },
  {
    id: "continuous-vertical-filler",
    name: "one continuous vertical filler",
    phase: "shared-pipeline",
    summary: "A vertical filler is a single piece from the floor to the top of the highest cabinet it stands beside, including a glass stacker or topper. It never has a seam at the base or upper line.",
  },
  {
    id: "two-drawer-side-by-side",
    name: "two drawers stacked",
    phase: "shared-pipeline",
    summary: "A two-drawer base draws two equal full-width drawer fronts, one above the other. Each front gets one horizontal pull centered on that drawer.",
  },
  {
    id: "wall-doors-base-fronts",
    name: "wall doors and base fronts",
    phase: "shared-pipeline",
    summary: "Wall cabinets, including a stacked W3012, W3015, or W3018 top, are doors only. Drawers belong on base cabinets: a top drawer over doors, an all-drawer 2/3/4 drawer base, or a sink false front. A drawer SKU on a wall run is replaced, and stacked doors labeled as drawers are rewritten.",
  },
  {
    id: "single-door-base-required",
    name: "at least one single-door base",
    phase: "auto-design-stage",
    summary: "Every kitchen has at least one single-door base cabinet. When the plan has none, a same-width double-door base becomes a single-door base; a line that sells none produces a named warning.",
  },
  {
    id: "paired-handles-at-seam",
    name: "handles meet at the shared seam",
    phase: "shared-pipeline",
    summary: "Adjacent single-door cabinets default to a mirrored pair so both handles meet at their shared seam. The user can still choose either hinge side, and that choice always wins.",
  },
  {
    id: "design-question-door-spec",
    name: "the design-question door spec on every cabinet",
    phase: "auto-design-stage",
    summary: "The door style chosen in the design questions applies to every cabinet. A wizard-chosen door wins over the design default, applied through the former-default rebase so a stale override cannot re-spec one cabinet.",
  },
  {
    id: "window-fixed-faucet-in-wall",
    name: "windows fixed, faucets inside the wall",
    phase: "invariant",
    summary: "A window keeps its measured height and never moves. A faucet whose position is outside the wall is ignored.",
  },
  {
    id: "exposed-panel-three-quarter",
    name: "3/4 inch panel on every visible side",
    phase: "auto-design-stage",
    summary: "An open run end gets a 3/4 inch finished panel. A side against a wall, including the perpendicular wall at a corner, or butted to a cabinet, tall unit, or appliance, does not.",
  },
  {
    id: "dishwasher-panel-run-end-or-turn",
    name: "DWR dishwasher panel at a run end or 45 degree turn",
    phase: "shared-pipeline",
    summary: "A dishwasher that ends a run, or a run that turns at 45 degrees on the dishwasher, gets a DWR dishwasher panel (a panel item, not an accessory). The countertop runs over the angled dishwasher and continues from one cabinet to the next as it would across any base cabinet: one real mitered seam at the angle, no gap and no break.",
  },
  {
    id: "upper-54-84-90-96",
    name: "uppers at 54, tops at 84/90/96",
    phase: "shared-pipeline",
    summary: "Uppers hang at a 54 inch bottom line, and their tops land on 84 inches for 30 inch uppers, 90 for 36, and 96 for 42.",
  },
  {
    id: "glass-topper-all-matching",
    name: "one glass-topper prompt, every matching cabinet",
    phase: "auto-design-stage",
    summary: "One glass-topper prompt populates every wall cabinet of the matching width. A cabinet that cannot take it is named on the review list.",
  },
  {
    id: "designer-filler-editable",
    name: "Designer fillers can be deleted and moved",
    phase: "shared-pipeline",
    summary: "A filler the Designer placed can be right-click deleted or moved. Deleting it removes every board cut from the same purchase, and moving it keeps its width, finish and group.",
  },
  {
    id: "design-questions-honored",
    name: "design questions honored 100%",
    phase: "invariant",
    summary: "Every design question is honored. Anything that cannot be honored is reported as a named warning on a reviewable list instead of being silently substituted.",
  },
  {
    id: "microwave-bridge-in-build",
    name: "microwave and bridge during the build",
    phase: "auto-design-stage",
    summary: "When the design questions ask for an over-range microwave with a bridge, the build places both itself, centered over the range, instead of waiting for a post-build dialog.",
  },
];

export function designerLayoutRuleIds(): string[] {
  return DESIGNER_LAYOUT_RULES.map((rule) => rule.id);
}

export type AutoDesignAnchorOrigin = {
  uid: string;
  /** Anchor kind from the measured build: sink, stove, dishwasher, or refrigerator. */
  kind: string;
  wallId: string;
  /** Along-wall start at the moment the user placement was seated. */
  originalStart: number;
};

export type AutoDesignWiggleDirection = "left" | "right";

/** A cabinet the shift made room for, when Auto-Design can name it. */
export type AutoDesignWiggleReason = {
  uid?: string;
  masterCode?: string;
  /** Plain label such as `36" lazy Susan`. */
  label: string;
  widthIn?: number;
};

export type AutoDesignWiggleMove = {
  uid: string;
  /** Anchor kind from the measured build: sink, stove, dishwasher, or refrigerator. */
  kind: string;
  /** Same token as `kind`. Kept beside the display name so callers can tell type from label. */
  applianceType: string;
  /** Display name: Range, Dishwasher, Sink base, or Refrigerator. */
  label: string;
  wallId: string;
  /** Wall name shown to the user, such as "bottom wall" or a drawn-wall label. */
  wallLabel: string;
  /** Plan direction of the shift. Positive screen-X is right; vertical walls use the installer's right while facing the cabinet. */
  direction: AutoDesignWiggleDirection;
  /** Signed along-wall change from the position at the start of wiggle. */
  deltaAlongIn: number;
  /** Absolute inches moved along the wall. Never above that appliance's shift cap. */
  inchesMoved: number;
  /** Absolute distance from the user's original placement. Never above that appliance's shift cap. */
  distanceFromOriginalIn: number;
  fromStart: number;
  toStart: number;
  /** Along-wall position when wiggle started. */
  originalPositionIn: number;
  /** Along-wall position after the shift. */
  newPositionIn: number;
  /** Cabinet the shift made room for. Null when the fit is only standard cabinet widths. */
  reason: AutoDesignWiggleReason | null;
};

export type TrimRunKind = "moulding" | "light-rail" | "shoe" | "crown" | "toe-kick" | "batten";

export type TrimRunPiece = {
  id: string;
  kind: TrimRunKind;
  supplierId: string;
  wallId: string;
  /** Along-wall start, inches. Absent on supplier-only records. */
  startIn?: number;
  /** Along-wall end, inches. Absent on supplier-only records. */
  endIn?: number;
};

type WiggleGroup = {
  kind: string;
  main: PlacedCabinet;
  uids: Set<string>;
  wallId: WallSide;
};

const near = (left: number, right: number) => Math.abs(left - right) <= COLLISION_EPSILON_IN;

function alongStart(item: PlacedCabinet, side: WallSide, room: RoomData): number {
  return item.wallId === side && Number.isFinite(Number(item.wallOffset))
    ? Number(item.wallOffset)
    : wallRunOffset(item, side, room);
}

function shiftGroup(placed: PlacedCabinet[], group: WiggleGroup, delta: number, room: RoomData): PlacedCabinet[] {
  if (near(delta, 0)) return placed;
  return placed.map((item) => {
    if (!group.uids.has(item.uid)) return item;
    const side = (item.wallId ?? group.wallId) as WallSide;
    const spot = wallPlacementAtUnbounded(
      alongStart(item, side, room) + delta,
      wallRunSpan(item, side, room),
      Math.max(0, Number(item.depth) || 0),
      side,
      room,
      item.peninsulaSide,
    );
    // A member seated forward of its wall plane (the over-fridge bridge pulled
    // flush with its end panel) keeps that front offset. The placement helper
    // always starts the box at the wall, so a slide would otherwise drag the
    // bridge back and break the depth rule.
    const faceIn = cabinetFrontIn(item, side, room);
    const seated = {
      ...item,
      ...spot,
      wallId: spot.wallId ?? item.wallId,
      wallOffset: spot.wallOffset ?? item.wallOffset,
      mountBottom: item.mountBottom,
    };
    return Math.abs(faceIn - Math.max(0, Number(item.depth) || 0)) > COLLISION_EPSILON_IN
      ? seatCabinetFrontIn(seated, side, faceIn, room)
      : seated;
  });
}

function groupStillValid(placed: PlacedCabinet[], group: WiggleGroup, openings: readonly WallOpening[], room: RoomData, keepClear: ReadonlyArray<{ wallId: string; start: number; end: number }> = []): boolean {
  const members = placed.filter((item) => group.uids.has(item.uid));
  // Economic corner keep-clear: a slide may never put a member inside a reserved corner footprint.
  for (const member of members) {
    if (member.placement === "wall") continue;
    const side = (member.wallId ?? group.wallId) as WallSide;
    const memberStart = alongStart(member, side, room);
    const memberEnd = memberStart + wallRunSpan(member, side, room);
    if (keepClear.some((span) => span.wallId === side && memberStart < span.end - COLLISION_EPSILON_IN && memberEnd > span.start + COLLISION_EPSILON_IN)) return false;
  }
  const rest = placed.filter((item) => !group.uids.has(item.uid));
  const restNoPanels = rest.filter((item) => !isRefrigeratorEndPanel(item));
  for (const member of members) {
    const side = (member.wallId ?? group.wallId) as WallSide;
    if (side !== group.wallId && member.uid === group.main.uid) return false;
    const start = alongStart(member, side, room);
    const end = start + wallRunSpan(member, side, room);
    if (start < -COLLISION_EPSILON_IN || end > wallLength(side, room) + COLLISION_EPSILON_IN) return false;
    if (isRefrigeratorEndPanel(member)) {
      if (refrigeratorEndPanelConflictDetail(member, restNoPanels, group.main.uid, room)) return false;
    } else if (cabinetPlacementCollisionDetail(member, rest, room)) return false;
  }
  const main = members.find((item) => item.uid === group.main.uid);
  if (!main) return false;
  if ((main.wallId ?? group.wallId) !== group.wallId) return false;
  if (main.mountBottom !== group.main.mountBottom) return false;
  const side = group.wallId;
  const width = wallRunSpan(main, side, room);
  const start = alongStart(main, side, room);
  return freeSegmentsOnWall(side, room, rest, [...openings], width, 0, "base", false, main, Math.max(0, Number(main.depth) || 0))
    .some((segment) => start >= segment.start - COLLISION_EPSILON_IN
      && start + width <= segment.start + segment.length + COLLISION_EPSILON_IN);
}

function rangeEdgeAt(
  placed: readonly PlacedCabinet[],
  room: RoomData,
  wallId: string,
  at: number,
  edge: "start" | "end",
): boolean {
  return placed.some((other) => {
    if (other.placement !== "appliance" || !isRangeOrOven(other.masterCode, other.description)) return false;
    if (cabinetWall(other, room) !== wallId) return false;
    const start = wallRunOffset(other, wallId, room);
    const point = edge === "start" ? start : start + wallRunSpan(other, wallId, room);
    return near(point, at);
  });
}

function segmentPenalty(
  length: number,
  catalog: DesignCabinet[],
  rangeAtStart: boolean,
  rangeAtEnd: boolean,
  cache: Map<string, number>,
): number {
  const key = `${Math.round(length * 1000)}|${rangeAtStart ? 1 : 0}|${rangeAtEnd ? 1 : 0}`;
  const cached = cache.get(key);
  if (cached != null) return cached;
  const fill = planAutoDesignBaseSegment({ length, catalog, rangeAtStart, rangeAtEnd });
  const filler = fill.items.filter((item) => item.isFiller).reduce((sum, item) => sum + item.width, 0);
  const used = fill.items.reduce((sum, item) => sum + item.width, 0);
  const uncovered = Math.max(0, Math.round((length - used) * 1000) / 1000);
  const undersized = fill.items.filter((item) => !item.isFiller && item.width < kitchenRuleNumber("undersized_cabinet_in") - COLLISION_EPSILON_IN).length;
  // A remainder the standard filler can still cut counts as filler. A hole wider
  // than that is a real miss and dominates the score.
  const fillerMax = effectiveSmallGapFillerMaxIn();
  const smallRemainder = uncovered <= fillerMax ? uncovered : 0;
  const largeHole = uncovered > fillerMax ? uncovered : 0;
  const penalty = largeHole * 1000 + undersized * 100 + (fill.note ? 50 : 0) + filler + smallRemainder;
  cache.set(key, penalty);
  return penalty;
}

function layoutPenalty(
  placed: readonly PlacedCabinet[],
  room: RoomData,
  openings: readonly WallOpening[],
  catalog: DesignCabinet[],
  cache: Map<string, number>,
): number {
  const walls = new Set<string>();
  for (const item of placed) {
    if (item.islandFace) continue;
    walls.add(cabinetWall(item, room));
  }
  let penalty = 0;
  for (const wallId of Array.from(walls)) {
    const segments = freeSegmentsOnWall(wallId as WallSide, room, [...placed], [...openings], 0.125, 0, "base", false, undefined, STD.BASE_DEPTH);
    for (const segment of segments) {
      const end = segment.start + segment.length;
      penalty += segmentPenalty(
        segment.length,
        catalog,
        rangeEdgeAt(placed, room, wallId, segment.start, "end"),
        rangeEdgeAt(placed, room, wallId, end, "start"),
        cache,
      );
    }
  }
  return penalty;
}

function applianceDisplayName(kind: string): string {
  if (kind === "sink") return "Sink base";
  if (kind === "dishwasher") return "Dishwasher";
  if (kind === "refrigerator") return "Refrigerator";
  return "Range";
}

function wiggleWallLabel(wallId: string, room: RoomData): string {
  const custom = room.customWalls?.find((wall) => wall.id === wallId);
  if (custom?.label?.trim()) return custom.label.trim();
  if (wallId === "top" || wallId === "bottom" || wallId === "left" || wallId === "right") return `${wallId} wall`;
  return wallId;
}

/**
 * Plan left/right for a signed along-wall shift. Horizontal walls follow screen
 * X. A vertical wall uses the installer's right while standing inside the room
 * and facing the cabinet.
 */
export function autoDesignWiggleDirection(deltaAlongIn: number, wallId: string, room: RoomData): AutoDesignWiggleDirection {
  if (Math.abs(deltaAlongIn) <= COLLISION_EPSILON_IN) return deltaAlongIn >= 0 ? "right" : "left";
  const frame = wallRunFrame(wallId, room);
  if (!frame) return deltaAlongIn > 0 ? "right" : "left";
  const dx = frame.tangent.x * deltaAlongIn;
  const dy = frame.tangent.y * deltaAlongIn;
  if (Math.abs(dx) >= Math.abs(dy) - 1e-9) return dx >= 0 ? "right" : "left";
  const facingX = -frame.inward.x;
  const facingY = -frame.inward.y;
  const viewerRightX = -facingY;
  const viewerRightY = facingX;
  const dot = dx * viewerRightX + dy * viewerRightY;
  return dot >= 0 ? "right" : "left";
}

function reservedSpanOnWall(item: PlacedCabinet, wallId: string, room: RoomData): { start: number; end: number } | null {
  if (item.islandFace) return null;
  const frame = wallRunFrame(wallId, room);
  if (!frame) return null;
  if (cabinetWall(item, room) === wallId) {
    const side = wallId as WallSide;
    const start = alongStart(item, side, room);
    return { start, end: start + wallRunSpan(item, wallId, room) };
  }
  const kind = placedCornerGeometryKind(item);
  if (kind !== "l-shape" && kind !== "diagonal" && kind !== "corner-drawer" && kind !== "blind-corner") return null;
  const envelope = placedFootprint(item);
  const corners = [
    { x: item.x, y: item.y },
    { x: item.x + envelope.w, y: item.y },
    { x: item.x, y: item.y + envelope.d },
    { x: item.x + envelope.w, y: item.y + envelope.d },
  ];
  const samples = corners.map((point) => {
    const relX = point.x - frame.start.x;
    const relY = point.y - frame.start.y;
    return {
      along: relX * frame.tangent.x + relY * frame.tangent.y,
      across: Math.abs(relX * -frame.tangent.y + relY * frame.tangent.x),
    };
  });
  if (Math.min(...samples.map((sample) => sample.across)) > 1.5) return null;
  const start = Math.max(0, Math.min(...samples.map((sample) => sample.along)));
  const end = Math.min(frame.length, Math.max(...samples.map((sample) => sample.along)));
  if (end - start < 1) return null;
  return { start, end };
}

function signedSeparation(appliance: { start: number; end: number }, other: { start: number; end: number }): number {
  if (other.end <= appliance.start + COLLISION_EPSILON_IN) return appliance.start - other.end;
  if (other.start >= appliance.end - COLLISION_EPSILON_IN) return other.start - appliance.end;
  return -(Math.min(appliance.end, other.end) - Math.max(appliance.start, other.start));
}

function describeWiggleReason(item: PlacedCabinet, wallId: string, room: RoomData): AutoDesignWiggleReason {
  const span = reservedSpanOnWall(item, wallId, room);
  const widthIn = span
    ? Math.round((span.end - span.start) * 8) / 8
    : Math.round((Number(item.width) || 0) * 8) / 8;
  const hay = `${item.masterCode ?? ""} ${item.description ?? ""} ${item.cornerType ?? ""}`.toLowerCase();
  const widthText = widthIn > 0 ? formatEighthInches(widthIn) : "";
  const lazySusan = item.cornerType === "lazy-susan" || /lazy\s*susan/.test(hay) || /^ls(?:b)?\d/.test((item.masterCode ?? "").toLowerCase().replace(/[^a-z0-9]/g, ""));
  const label = lazySusan
    ? `${widthText} lazy Susan`.trim()
    : widthText
      ? `${widthText} ${item.masterCode || item.description || "cabinet"}`
      : (item.description?.trim() || item.masterCode || "cabinet");
  return { uid: item.uid, masterCode: item.masterCode, label, widthIn };
}

function wiggleReasonCabinet(input: {
  before: readonly PlacedCabinet[];
  after: readonly PlacedCabinet[];
  group: WiggleGroup;
  room: RoomData;
  catalog: DesignCabinet[];
}): AutoDesignWiggleReason | null {
  const beforeMain = input.before.find((item) => item.uid === input.group.main.uid);
  const afterMain = input.after.find((item) => item.uid === input.group.main.uid);
  if (!beforeMain || !afterMain) return null;
  const wallId = input.group.wallId;
  const beforeSpan = reservedSpanOnWall(beforeMain, wallId, input.room);
  const afterSpan = reservedSpanOnWall(afterMain, wallId, input.room);
  if (!beforeSpan || !afterSpan) return null;
  const cache = new Map<string, number>();
  const penaltyFor = (gap: number) => {
    if (gap < -COLLISION_EPSILON_IN) return 1000 + Math.abs(gap) * 100;
    if (gap <= COLLISION_EPSILON_IN) return 0;
    return segmentPenalty(gap, input.catalog, false, false, cache);
  };
  let best: { item: PlacedCabinet; score: number } | null = null;
  for (const other of input.before) {
    if (input.group.uids.has(other.uid) || isFillerItem(other)) continue;
    const otherSpan = reservedSpanOnWall(other, wallId, input.room);
    if (!otherSpan) continue;
    const beforeGap = signedSeparation(beforeSpan, otherSpan);
    const afterGap = signedSeparation(afterSpan, otherSpan);
    let score = penaltyFor(beforeGap) - penaltyFor(afterGap);
    if (beforeGap < -COLLISION_EPSILON_IN && afterGap >= -COLLISION_EPSILON_IN) score += 10000;
    if (beforeGap > COLLISION_EPSILON_IN && Math.abs(afterGap) <= COLLISION_EPSILON_IN) score += 500;
    if (score <= 1e-6) continue;
    if (!best || score > best.score + 1e-6) best = { item: other, score };
  }
  return best ? describeWiggleReason(best.item, wallId, input.room) : null;
}

/**
 * Drops a reported shift once that appliance is gone or no longer sits at the
 * shifted position. A manual move, or a later Auto-Design run that does not
 * shift it, drops it from the returned move list.
 */
export function activeAutoDesignWiggleMoves(
  moves: readonly AutoDesignWiggleMove[],
  placed: readonly PlacedCabinet[],
  room: RoomData,
): AutoDesignWiggleMove[] {
  return moves.filter((move) => {
    const item = placed.find((candidate) => candidate.uid === move.uid);
    if (!item || item.wallId !== move.wallId) return false;
    return Math.abs(wallRunOffset(item, move.wallId, room) - move.newPositionIn) <= 0.05;
  });
}

function wiggleGroup(item: PlacedCabinet, origin: AutoDesignAnchorOrigin, placed: readonly PlacedCabinet[], room: RoomData): WiggleGroup | null {
  const wallId = cabinetWall(item, room);
  if (wallId !== origin.wallId) return null;
  const uids = new Set<string>([item.uid]);
  if (origin.kind === "refrigerator" || isRefrigerator(item)) {
    for (const member of placed) {
      if (member.refrigeratorAssemblyId === item.uid) uids.add(member.uid);
    }
  }
  return { kind: origin.kind, main: item, uids, wallId: wallId as WallSide };
}

/**
 * Slides each user-placed Auto-Design anchor along its own wall by the
 * smallest distance that produces the best cabinet fit. Ranges, dishwashers,
 * and sink bases stay within 3 inches of the original placement. Refrigerators
 * stay within their own cap. A shift that collides or leaves the wall is
 * rejected. A sink may leave a modeled window; centering on that window is a
 * suggestion checked after the shift. Equal fits keep the smaller move, and a
 * tie breaks toward the wall start. Each applied shift is returned
 * with the appliance, wall, direction, inches, positions, and the cabinet it
 * made room for when that cabinet is already on the plan.
 */
export function applyAutoDesignWiggleRoom(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  catalog: DesignCabinet[];
  origins: readonly AutoDesignAnchorOrigin[];
  lockedUids?: readonly string[];
  /**
   * Fixed anchors that may never move. A refrigerator already on the plan is
   * passed here, so no wiggle jog can slide it out from under its own bay.
   */
  fixedUids?: readonly string[];
  /** Spans (wall-run frame) no anchor may be slid into, e.g. the 27 in economic corner footprint. */
  keepClearSpans?: ReadonlyArray<{ wallId: string; start: number; end: number }>;
}): { placed: PlacedCabinet[]; moves: AutoDesignWiggleMove[] } {
  let placed = [...input.placed];
  const cache = new Map<string, number>();
  // A refrigerator already on the plan is a fixed anchor: it never takes the
  // wiggle jog, so nothing slides the appliance out from under its cabinets.
  const locked = new Set([...(input.lockedUids ?? []), ...(input.fixedUids ?? [])]);
  const moves = new Map<string, AutoDesignWiggleMove>();
  const origins = [...input.origins].sort((left, right) => left.wallId.localeCompare(right.wallId) || left.originalStart - right.originalStart);
  const entryStarts = new Map<string, number>();
  for (const origin of origins) {
    const item = placed.find((candidate) => candidate.uid === origin.uid);
    if (!item || cabinetWall(item, input.room) !== origin.wallId) continue;
    entryStarts.set(origin.uid, alongStart(item, origin.wallId as WallSide, input.room));
  }

  for (let pass = 0; pass < 2; pass += 1) {
    for (const origin of origins) {
      const item = placed.find((candidate) => candidate.uid === origin.uid);
      if (!item) continue;
      if (locked.has(item.uid)) continue;
      const group = wiggleGroup(item, origin, placed, input.room);
      if (!group) continue;
      const initialStart = alongStart(item, group.wallId, input.room);
      const entryStart = entryStarts.get(origin.uid) ?? initialStart;
      // The range, refrigerator, and sink base slide at most 2 inches from the
      // measured position; every other piece uses the normal wiggle allowance.
      const shiftLimit = anchorWiggleLimitIn(origin.kind);
      const currentScore = layoutPenalty(placed, input.room, input.openings, input.catalog, cache);
      let bestScore = Number.POSITIVE_INFINITY;
      let bestDeltaFromOriginal = 0;
      let found = false;
      for (let step = 0; step <= Math.round(shiftLimit / WIGGLE_STEP_IN); step += 1) {
        const magnitudes = step === 0 ? [0] : [step * WIGGLE_STEP_IN, -step * WIGGLE_STEP_IN];
        for (const deltaFromOriginal of magnitudes) {
          if (Math.abs(deltaFromOriginal) > shiftLimit + COLLISION_EPSILON_IN) continue;
          const target = Math.round((origin.originalStart + deltaFromOriginal) * 8) / 8;
          if (Math.abs(target - origin.originalStart) > shiftLimit + COLLISION_EPSILON_IN) continue;
          const shifted = shiftGroup(placed, group, target - initialStart, input.room);
          if (!groupStillValid(shifted, group, input.openings, input.room, input.keepClearSpans)) continue;
          const score = layoutPenalty(shifted, input.room, input.openings, input.catalog, cache);
          const abs = Math.abs(deltaFromOriginal);
          const bestAbs = Math.abs(bestDeltaFromOriginal);
          const better = !found
            || score < bestScore - 1e-6
            || (Math.abs(score - bestScore) <= 1e-6 && (abs < bestAbs - 1e-9 || (Math.abs(abs - bestAbs) <= 1e-9 && deltaFromOriginal < bestDeltaFromOriginal)));
          if (!better) continue;
          found = true;
          bestScore = score;
          bestDeltaFromOriginal = deltaFromOriginal;
        }
      }
      if (!found || !(bestScore < currentScore - 1e-6)) continue;
      const target = Math.round((origin.originalStart + bestDeltaFromOriginal) * 8) / 8;
      if (near(target, initialStart)) continue;
      const beforePlaced = placed;
      placed = shiftGroup(placed, group, target - initialStart, input.room);
      const moved = placed.find((candidate) => candidate.uid === origin.uid);
      const toStart = moved ? alongStart(moved, group.wallId, input.room) : target;
      if (near(toStart, entryStart)) {
        moves.delete(origin.uid);
        continue;
      }
      const deltaAlongIn = toStart - entryStart;
      moves.set(origin.uid, {
        uid: origin.uid,
        kind: origin.kind,
        applianceType: origin.kind,
        label: applianceDisplayName(origin.kind),
        wallId: group.wallId,
        wallLabel: wiggleWallLabel(group.wallId, input.room),
        direction: autoDesignWiggleDirection(deltaAlongIn, group.wallId, input.room),
        deltaAlongIn,
        inchesMoved: Math.round(Math.abs(deltaAlongIn) * 8) / 8,
        distanceFromOriginalIn: Math.abs(toStart - origin.originalStart),
        fromStart: entryStart,
        toStart,
        originalPositionIn: entryStart,
        newPositionIn: toStart,
        reason: wiggleReasonCabinet({
          before: beforePlaced,
          after: placed,
          group,
          room: input.room,
          catalog: input.catalog,
        }),
      });
    }
  }

  return { placed, moves: Array.from(moves.values()) };
}

function isNineInchBase(item: PlacedCabinet): boolean {
  if (item.placement !== "base" || isFillerItem(item)) return false;
  const code = (item.masterCode ?? "").trim().toLowerCase();
  if (/^b[-_]?9$/.test(code)) return true;
  return Math.abs(Number(item.width) - 9) <= 0.05;
}

function applyNineInchTrayBases(placed: PlacedCabinet[]): PlacedCabinet[] {
  let changed = false;
  const next = placed.map((item) => {
    if (!isNineInchBase(item) || (item.numberOfDrawers ?? 0) === 0) return item;
    changed = true;
    return { ...item, numberOfDrawers: 0 };
  });
  return changed ? next : placed;
}

function gapPieces(opportunity: SmallGapFillerOpportunity): Array<{ start: number; width: number; side: "left" | "right"; ownerUid: string }> {
  const before = opportunity.cabinetStart - opportunity.openingStart;
  const after = opportunity.openingStart + opportunity.openingLength - (opportunity.cabinetStart + opportunity.cabinetSpan);
  const pieces: Array<{ start: number; width: number; side: "left" | "right"; ownerUid: string }> = [];
  if (before > COLLISION_EPSILON_IN && before <= effectiveSmallGapFillerMaxIn() + COLLISION_EPSILON_IN) {
    const ownerUid = opportunity.boundedCabinetUids?.[0] ?? opportunity.cabinetUid;
    pieces.push({ start: opportunity.cabinetStart - before, width: before, side: "left", ownerUid });
  }
  if (after > COLLISION_EPSILON_IN && after <= effectiveSmallGapFillerMaxIn() + COLLISION_EPSILON_IN) {
    const ownerUid = opportunity.boundedCabinetUids?.[1] ?? opportunity.cabinetUid;
    pieces.push({ start: opportunity.cabinetStart + opportunity.cabinetSpan, width: after, side: "right", ownerUid });
  }
  return pieces;
}

/**
 * Places the standard small-gap filler in the measured seam without sliding
 * cabinets or appliances that are already seated. A board that would collide
 * is left for the wider seam helper.
 */
export function applyStandardSmallGapFillers(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  fillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId: number | null;
}): PlacedCabinet[] {
  let working = [...input.placed];
  for (let guard = 0; guard < 24; guard += 1) {
    let added = false;
    for (const cabinet of working) {
      if (isFillerItem(cabinet) || !["base", "wall", "tall"].includes(cabinet.placement)) continue;
      const opportunity = findPreferredSmallGapFillerOpportunity(input.room, working, input.openings, cabinet.uid);
      if (!opportunity || opportunity.remaining <= COLLISION_EPSILON_IN) continue;
      const drafts: PlacedCabinet[] = [];
      const groupId = `filler-group-${input.makeUid()}`;
      const pieces = gapPieces(opportunity);
      pieces.forEach((piece, index) => {
        const owner = working.find((item) => item.uid === piece.ownerUid) ?? cabinet;
        const layer = owner.placement === "wall" ? "wall" : owner.placement === "tall" ? "tall" : "base";
        const fillerDef = catalogFillerForGap(input.fillers, piece.width, layer);
        if (!fillerDef) return;
        const spot = wallPlacementAt(piece.start, piece.width, Math.max(0, Number(owner.depth) || dim(fillerDef.depth, layer === "wall" ? STD.WALL_DEPTH : STD.BASE_DEPTH)), opportunity.wall, input.room);
        const draft: PlacedCabinet = {
          uid: input.makeUid(),
          cabinetId: fillerDef.id,
          masterCode: fillerDef.masterCode,
          description: `${fittedCatalogFillerDescription(fillerDef, piece.width)} — install on ${piece.side}`,
          category: fillerDef.category ?? "Filler",
          subCategory: fillerDef.subCategory ?? "Filler",
          placement: layer,
          x: spot.x,
          y: spot.y,
          rotation: spot.rotation,
          ...(spot.wallId ? { wallId: spot.wallId, wallOffset: spot.wallOffset, peninsulaSide: spot.peninsulaSide } : {}),
          width: piece.width,
          nominalWidth: dim(fillerDef.width, piece.width),
          depth: dim(fillerDef.depth, layer === "wall" ? STD.WALL_DEPTH : STD.BASE_DEPTH),
          height: Number(owner.height) || (layer === "wall" ? STD.WALL_HEIGHT : STD.BASE_HEIGHT),
          numberOfDoors: 0,
          numberOfDrawers: 0,
          catalogImageUrl: fillerDef.catalogImageUrl ?? null,
          styleId: owner.styleId ?? input.styleId,
          fillerPieceGroupId: groupId,
          fillerBillingRole: index === 0 ? "primary" : "secondary",
          fillerTotalWidth: opportunity.remaining,
          fillerPlacementMode: pieces.length > 1 ? "split" : piece.side,
          fillerForCabinetUid: owner.uid,
        };
        drafts.push(matchInstalledFillerToCabinet(draft, owner, input.room));
      });
      if (!drafts.length) continue;
      const accepted = appendCollisionFreePlacements(working, drafts, input.room);
      if (accepted.rejected.length > 0 || !drafts.every((draft) => accepted.placed.some((item) => item.uid === draft.uid))) continue;
      working = accepted.placed;
      added = true;
      break;
    }
    if (!added) break;
  }
  return working;
}

function applyMissingBlindCornerFillers(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId: number | null;
}): PlacedCabinet[] {
  let working = [...input.placed];
  for (const cabinet of input.placed) {
    if (!requiresConfiguredBlindCornerFiller(cabinet)) continue;
    const groupId = requiredBlindCornerFillerGroupId(cabinet);
    if (working.some((item) => item.fillerPieceGroupId === groupId || item.fillerForCabinetUid === cabinet.uid && isFillerItem(item))) continue;
    const required = buildRequiredBlindCornerFiller(cabinet, input.room, input.fillers, input.makeUid, cabinet.styleId ?? input.styleId);
    if (!required.ok) continue;
    const accepted = appendCollisionFreePlacements(working, [required.filler], input.room);
    if (!accepted.placed.some((item) => item.uid === required.filler.uid)) continue;
    working = accepted.placed;
  }
  return working;
}

/**
 * One supplier for every trim family on the project. The majority supplier
 * wins; a tie keeps the first supplier in the list.
 */
export function enforceTrimSupplierContinuity(pieces: readonly TrimRunPiece[]): TrimRunPiece[] {
  if (pieces.length === 0) return [...pieces];
  const counts = new Map<string, number>();
  for (const piece of pieces) counts.set(piece.supplierId, (counts.get(piece.supplierId) ?? 0) + 1);
  let winner = pieces[0]!.supplierId;
  let winnerCount = -1;
  for (const piece of pieces) {
    const count = counts.get(piece.supplierId) ?? 0;
    if (count > winnerCount) {
      winner = piece.supplierId;
      winnerCount = count;
    }
  }
  return pieces.map((piece) => piece.supplierId === winner ? piece : { ...piece, supplierId: winner });
}

export function crownMiterCutAllowanceIn(): number {
  return CROWN_MITER_CUT_ALLOWANCE_IN;
}

export type DesignerLayoutRuleResult = {
  placed: PlacedCabinet[];
  sinks: SinkFixture[];
  trimPieces: TrimRunPiece[];
  appliedRuleIds: string[];
};

/**
 * Shared automatic rules the normal Designer applies after a placement, run
 * here as a pure pass so auto-design does not depend on a drag or a prompt.
 * Wiggle room is intentionally separate: it has to run before the runs are tiled.
 */
export function applyDesignerLayoutRules(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  openings: readonly WallOpening[];
  fillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId: number | null;
  sinks?: readonly SinkFixture[];
  trimPieces?: readonly TrimRunPiece[];
  /** Wall and base rows used to replace a drawer SKU that landed on a wall run. */
  frontCatalog?: readonly DesignerFrontCatalogRow[];
  /**
   * Place small-gap and seam filler automatically. Owner rule: filler is the last
   * resort and never automatic at a run end, so the measured build passes false
   * and runs the shared real-cabinet pass first. A person asking for a filler, or
   * a caller that has already exhausted real cabinets, may pass true.
   */
  allowAutoFillers?: boolean;
  /** Measured build only: keep filling the refrigerator-to-panel 1/2" in mid-build passes (the last step clears it). */
  fillFridgeClearance?: boolean;
}): DesignerLayoutRuleResult {
  let placed = normalizeOverApplianceWallMounts(normalizeGlassStackersToParentFronts(
    normalizeStandardWallMounts(
      normalizeWd18CountertopMounts(
        normalizeOverSinkWallMounts([...input.placed], [...input.openings], input.room),
      ),
      [...input.openings],
      input.room,
    ),
    input.room,
  ), input.room, input.openings);
  placed = applyMissingBlindCornerFillers({
    placed, room: input.room, fillers: input.fillers, makeUid: input.makeUid, styleId: input.styleId,
  });
  const angled = repairMissingAngledWallFillers(placed, input.room, input.fillers, input.makeUid, input.styleId);
  placed = angled.placed;
  placed = applyFramelessDoorClearanceFillers({
    placed, room: input.room, fillers: input.fillers, makeUid: input.makeUid,
  }).placed;
  // Owner rule: filler is the last resort, never automatic at a run end. The
  // measured build turns this off and runs the shared real-cabinet pass instead.
  // Kitchen Rules `filler_preference_order` can flip that: on "filler first" the
  // automatic filler pass runs here too, so the admin's choice is what the
  // Designer honors instead of a branch only a build flag could reach.
  if (input.allowAutoFillers !== false || fillerFirstPreference()) {
    placed = applyStandardSmallGapFillers({
      placed, room: input.room, openings: input.openings, fillers: input.fillers, makeUid: input.makeUid, styleId: input.styleId,
    });
  }
  placed = normalizeInstalledFillersToAdjacentCabinets(placed, input.room);
  // The upper run beside an over-the-range microwave closes on whichever side
  // is open. This is a seam against the appliance, not a filler at a run end.
  placed = closeOverRangeMicrowaveSideGaps({
    placed, room: input.room, fillers: input.fillers, styleId: input.styleId, makeUid: input.makeUid,
  }).placed;
  // Owner rule: a filler is only ever a front-face board closing a cabinet-to-
  // cabinet, cabinet-to-wall, or cabinet-to-appliance gap. A board cut against a
  // refrigerator end panel, on a run's open outside face, or straight through a
  // panel is removed here, so the plan and the 3D render agree.
  const legalFillers = removeIllegalFillers({ placed, room: input.room, openings: input.openings });
  placed = legalFillers.placed;
  placed = applyNineInchTrayBases(placed);
  // Wall cabinets are doors only. Base fronts stay on the standard configurations.
  placed = enforceDesignerCabinetFronts(placed, input.frontCatalog ?? []).placed;
  // Rule 4: one continuous floor-to-top board per filler, never a base sliver plus an upper sliver.
  placed = normalizeContinuousVerticalFillers(placed, input.room).placed;
  // Rule 11: uppers hang at 54 and top out on the 84/90/96 line.
  placed = normalizeUpperHeights(placed, { room: input.room, openings: input.openings });
  placed = clampPlacedToRefrigeratorPanels(placed, input.room).placed;
  // Owner rule (Tom, Nov 6 2026): whenever a refrigerator panel is used, the
  // cabinet above comes forward so its face is flush with the panel. This is the
  // last depth word, after every pass that can re-seat a wall box on the wall.
  placed = normalizeRefrigeratorBridgeDepth(placed, input.room);
  // The bridge's 1/2 in boards ride with the bridge: flush front, one taller board per side beside a glass cabinet.
  placed = normalizeBridgeBoards(placed, input.room);
  const narrowGaps = fillGapsUnderOneAndAHalf({
    placed,
    room: input.room,
    fillers: input.fillers,
    makeUid: input.makeUid,
    styleId: input.styleId,
    fillFridgeClearance: input.fillFridgeClearance,
  });
  placed = narrowGaps.placed;
  const sinks = normalizeSinkFixturesToBases([...(input.sinks ?? [])], placed, input.room);
  const panelStops = refrigeratorPanelOuterStops(placed, input.room);
  const trimPieces = enforceTrimSupplierContinuity(input.trimPieces ?? []).flatMap((piece) => {
    if (piece.startIn == null || piece.endIn == null) return [piece];
    const [clamped] = clampTrimRunSpans(
      [{ id: piece.id, wallId: piece.wallId, start: piece.startIn, end: piece.endIn }],
      panelStops,
    );
    if (!clamped) return [];
    return [{ ...piece, startIn: clamped.start, endIn: clamped.end }];
  });
  return {
    placed,
    sinks,
    trimPieces,
    appliedRuleIds: DESIGNER_LAYOUT_RULES.filter((rule) => rule.phase === "shared-pipeline").map((rule) => rule.id),
  };
}

export const CROWN_MITER_ALLOWANCE_RULE_IN = CROWN_MITER_ALLOWANCE_IN;
