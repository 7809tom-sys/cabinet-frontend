import { isThreeDrawerBaseCatalog } from "./kitchenUsage";
import type { AutoDesignIntake } from "./autoDesignFifteenRules";
import { STD, dim, formatEighthInches, isCornerCabinet, isFarmerSinkBase, isSinkBaseCabinet, wallRunFrame, type RoomData, type WallRunFrame } from "./design";
import type { KitchenUsageProfile } from "./kitchenUsage";
import { baseSubGroup, cabinetDrawingType, type CabinetLike } from "./cabinetGraphics";
import { isRangeBaseCabinetCode } from "./designerCabinetNames";
import { isSingleDoorTwentyFourRow } from "./singleDoorTwentyFour";

export type AutoDesignSinkBaseKind = "regular" | "farmhouse";
export type AutoDesignKind = "sink" | "stove" | "dishwasher" | "refrigerator";
export type AutoDesignLayoutType = "galley" | "l-shape" | "u-shape" | "single-wall" | "full-room";
export type AutoDesignOriginCorner = "left" | "right";
export type AutoDesignRunDirection = "left" | "right";
export const AUTO_DESIGN_WALL_LABELS = ["Wall 1", "Wall 2", "Wall 3", "Wall 4", "Wall 5", "Wall 6"] as const;
export type WallLabel = typeof AUTO_DESIGN_WALL_LABELS[number];
export type DishwasherSide = "left" | "right";
/** Left or right of the sink, or no dishwasher at all. The default stays left/right. */
export type DishwasherSideChoice = DishwasherSide | "none";

export function isNoDishwasherChoice(value: DishwasherSideChoice | null | undefined): boolean {
  return value === "none";
}

export function parseDishwasherSideChoice(value: string | null | undefined): DishwasherSideChoice {
  if (value === "left" || value === "none") return value;
  return "right";
}

/** A placed dishwasher is always on a side. "No dishwasher" never reaches this. */
export function dishwasherSideForPlacement(value: DishwasherSideChoice | null | undefined): DishwasherSide {
  return value === "left" ? "left" : "right";
}

/** When the Designer has not saved a side, the dishwasher sits away from the measured origin corner. */
export function defaultDishwasherSide(input: { originCorner: "left" | "right" }): DishwasherSide {
  return input.originCorner === "left" ? "right" : "left";
}

export function resolveDishwasherSide(input: {
  preference?: DishwasherSide | null;
  originCorner?: "left" | "right" | null;
}): DishwasherSide {
  if (input.preference === "left" || input.preference === "right") return input.preference;
  return defaultDishwasherSide({ originCorner: input.originCorner === "right" ? "right" : "left" });
}

export type DishwasherPlacement = {
  sinkStart: number;
  dishwasherStart: number;
  sinkShift: number;
  adjacent: boolean;
  gapIn: number;
};

function rangeOverlaps(start: number, end: number, blocked: readonly { start: number; end: number }[]): boolean {
  return blocked.some((zone) => zone.start < end - 1e-6 && zone.end > start + 1e-6);
}

/**
 * Puts the dishwasher on the chosen side of the sink. An adjacent seat wins
 * when the sink can slide within its limit. Otherwise the dishwasher stays on
 * that side at the closest free spot, and the sink only moves when that
 * shrinks the gap.
 */
export function closestDishwasherStart(input: {
  sinkStart: number;
  sinkWidth: number;
  dishwasherWidth: number;
  side: DishwasherSide;
  wallStart: number;
  wallEnd: number;
  blocked: readonly { start: number; end: number }[];
  sinkShiftLimit?: number;
}): DishwasherPlacement | null {
  const limit = Math.max(0, input.sinkShiftLimit ?? 3);
  const step = 1 / 8;
  const steps = Math.round(limit / step);
  let bestAdjacent: DishwasherPlacement | null = null;
  let bestGap: DishwasherPlacement | null = null;
  for (let index = 0; index <= steps; index += 1) {
    const magnitudes = index === 0 ? [0] : [index * step, -index * step];
    for (const delta of magnitudes) {
      const sinkStart = Math.round((input.sinkStart + delta) * 8) / 8;
      const sinkEnd = sinkStart + input.sinkWidth;
      if (sinkStart < input.wallStart - 1e-6 || sinkEnd > input.wallEnd + 1e-6) continue;
      if (rangeOverlaps(sinkStart, sinkEnd, input.blocked)) continue;
      const gluedStart = input.side === "right" ? sinkEnd : sinkStart - input.dishwasherWidth;
      const gluedEnd = gluedStart + input.dishwasherWidth;
      const gluedInside = gluedStart >= input.wallStart - 1e-6 && gluedEnd <= input.wallEnd + 1e-6;
      const gluedClear = gluedInside && !rangeOverlaps(gluedStart, gluedEnd, input.blocked);
      if (gluedClear && !bestAdjacent) {
        bestAdjacent = {
          sinkStart,
          dishwasherStart: gluedStart,
          sinkShift: Math.abs(delta),
          adjacent: true,
          gapIn: 0,
        };
      }
      const minStart = input.side === "right" ? sinkEnd : input.wallStart;
      const maxStart = input.side === "right" ? input.wallEnd - input.dishwasherWidth : sinkStart - input.dishwasherWidth;
      if (maxStart < minStart - 1e-6) continue;
      const first = input.side === "right" ? minStart : maxStart;
      const last = input.side === "right" ? maxStart : minStart;
      const direction = input.side === "right" ? 1 : -1;
      for (let cursor = first; direction > 0 ? cursor <= last + 1e-6 : cursor >= last - 1e-6; cursor += direction * step) {
        const dishwasherStart = Math.round(cursor * 8) / 8;
        const dishwasherEnd = dishwasherStart + input.dishwasherWidth;
        if (dishwasherStart < input.wallStart - 1e-6 || dishwasherEnd > input.wallEnd + 1e-6) continue;
        if (rangeOverlaps(dishwasherStart, dishwasherEnd, input.blocked)) continue;
        if (input.side === "right" && dishwasherStart < sinkEnd - 1e-6) continue;
        if (input.side === "left" && dishwasherEnd > sinkStart + 1e-6) continue;
        const gap = input.side === "right" ? dishwasherStart - sinkEnd : sinkStart - dishwasherEnd;
        const candidate: DishwasherPlacement = {
          sinkStart,
          dishwasherStart,
          sinkShift: Math.abs(delta),
          adjacent: gap <= 1e-6,
          gapIn: Math.max(0, Math.round(gap * 8) / 8),
        };
        const better = !bestGap
          || candidate.gapIn < bestGap.gapIn - 1e-6
          || (Math.abs(candidate.gapIn - bestGap.gapIn) <= 1e-6 && candidate.sinkShift < bestGap.sinkShift - 1e-6);
        if (better) bestGap = candidate;
        break;
      }
    }
  }
  return bestAdjacent ?? bestGap;
}
export type RefrigeratorPanelChoice = "none" | "left" | "right" | "both";
export type RefrigeratorEnclosureChoice = "none" | "cabinet-above";
export type AnchorRunReservation = { start: number; end: number };

/** Minimal source-catalog data used to constrain generated straight wall runs. */
export type AutoBuildCatalogCandidate = CabinetLike & {
  masterCode: string;
  description?: string | null;
  subCategory?: string | null;
  placement: string;
  isCornerCabinet?: boolean | null;
};

export type AutoDesignMeasurement = {
  wallLabel: WallLabel;
  /** Distance in inches from the selected wall's labeled starting corner to the anchor center. */
  centerOffsetIn: number;
};

export type AutoBuildWallRef = {
  label: WallLabel;
  engineWallId: string;
  frame: WallRunFrame;
  /** Which physical endpoint is the user's measurement datum. */
  startCorner: "start" | "end";
};

/**
 * High-contrast, color-blind-considered markers used only while the Auto-Design
 * dialog is open. These are a reading aid for the Floor Plan; no color or label
 * is saved into room geometry or passed to the placement engine.
 */
export const AUTO_DESIGN_WALL_GUIDE_COLORS = ["#2563eb", "#c2410c", "#047857", "#7c3aed", "#b45309", "#be123c"] as const;
export type AutoDesignWallGuide = Pick<AutoBuildWallRef, "label" | "engineWallId" | "startCorner"> & {
  color: (typeof AUTO_DESIGN_WALL_GUIDE_COLORS)[number];
};

/**
 * Blank, closed L-shaped room used only by the admin Auto-Design training
 * action. It deliberately contains no cabinet, appliance, opening, material,
 * or user-plan data: staff can identify six real wall segments before entering
 * their own fixture measurements.
 *
 * Vertex and wall ids are stored inside a saved room when someone saves a
 * training session. Older saves may still contain `four-anchor-training-*`
 * ids. Those designs keep the ids already written into the room JSON; nothing
 * looks the prefix up on load. New training rooms write `auto-design-training-*`.
 */
export const AUTO_DESIGN_SIX_WALL_TRAINING_ROOM: RoomData = {
  width: 180,
  depth: 180,
  ceilingHeight: 96,
  openWallPath: false,
  vertices: [
    { id: "auto-design-training-a", x: 0, y: 0 },
    { id: "auto-design-training-b", x: 120, y: 0 },
    { id: "auto-design-training-c", x: 180, y: 60 },
    { id: "auto-design-training-d", x: 180, y: 180 },
    { id: "auto-design-training-e", x: 60, y: 180 },
    { id: "auto-design-training-f", x: 0, y: 120 },
  ],
  customWalls: [
    { id: "auto-design-training-wall-1", label: "Wall 1", startVertexId: "auto-design-training-a", endVertexId: "auto-design-training-b" },
    { id: "auto-design-training-wall-2", label: "Wall 2", startVertexId: "auto-design-training-b", endVertexId: "auto-design-training-c", lockedAngle: 45 },
    { id: "auto-design-training-wall-3", label: "Wall 3", startVertexId: "auto-design-training-c", endVertexId: "auto-design-training-d" },
    { id: "auto-design-training-wall-4", label: "Wall 4", startVertexId: "auto-design-training-d", endVertexId: "auto-design-training-e" },
    { id: "auto-design-training-wall-5", label: "Wall 5", startVertexId: "auto-design-training-e", endVertexId: "auto-design-training-f", lockedAngle: 45 },
    { id: "auto-design-training-wall-6", label: "Wall 6", startVertexId: "auto-design-training-f", endVertexId: "auto-design-training-a" },
  ],
};

/** Returns a fresh room object so a training session cannot mutate the preset. */
export function makeAutoDesignSixWallTrainingRoom(): RoomData {
  return {
    ...AUTO_DESIGN_SIX_WALL_TRAINING_ROOM,
    vertices: AUTO_DESIGN_SIX_WALL_TRAINING_ROOM.vertices?.map((vertex) => ({ ...vertex })),
    customWalls: AUTO_DESIGN_SIX_WALL_TRAINING_ROOM.customWalls?.map((wall) => ({ ...wall })),
  };
}

export type AutoDesignTallRequest = {
  /** Catalog row id the person picked in the tall-cabinet pop-up. */
  cabinetId: number;
  masterCode: string;
  /** Nominal base width of the auto-placed box, so the run keeps its measured plan. */
  widthIn?: number | null;
  heightIn?: number | null;
};

export type AutoDesignInputs = {
  layoutType: AutoDesignLayoutType;
  originCorner: AutoDesignOriginCorner;
  runDirection: AutoDesignRunDirection;
  /** Rules 2, 11, 12: the upfront intake (construction, utility wiggle answers, customer picks). Absent = old behavior. */
  intake?: AutoDesignIntake | null;
  /** Height selected for source-priced wall cabinets in the generated kitchen. */
  wallCabinetHeightIn?: 30 | 36 | 42;
  sink: AutoDesignMeasurement;
  /** Exact source-sized sink base requested by the admin (SB30/SB33/SB36/SB42). */
  sinkBaseWidthIn?: 30 | 33 | 36 | 42;
  /** Regular sink base unless the admin explicitly asks for a farmhouse (apron-front) base. */
  sinkBaseKind?: AutoDesignSinkBaseKind;
  /** Null means the admin explicitly chose not to add a range/stove. */
  stove: AutoDesignMeasurement | null;
  /** Optional exact dishwasher center. Null means seat it against the sink. */
  dishwasher?: AutoDesignMeasurement | null;
  /** True means do not add any dishwasher; false/undefined retains the sink-adjacent default. */
  skipDishwasher?: boolean;
  /**
   * Left or right of the sink when no exact center is entered.
   * "none" means do not add a dishwasher; the run is filled with base cabinets.
   */
  dishwasherSide?: DishwasherSideChoice;
  /** Null means the admin explicitly chose not to add a refrigerator/bay. */
  refrigerator: AutoDesignMeasurement | null;
  refrigeratorWidthIn?: 30 | 33 | 36 | 42;
  refrigeratorPanels?: RefrigeratorPanelChoice;
  refrigeratorEnclosure?: RefrigeratorEnclosureChoice;
  sinkWindowCenter?: AutoDesignMeasurement | null;
  /** Optional. An empty or skipped answer does not block the build or a later save. */
  kitchenUsage?: KitchenUsageProfile | null;
  /**
   * What goes above the range, answered in the design questions. `microwave-bridge` makes the
   * build place the microwave and its bridge cabinet itself (rule: microwave-bridge-in-build).
   */
  overRangeAnswer?: "hood" | "microwave-bridge" | "open" | null;
  /** Door style chosen in the wizard / design questions. Applies to every cabinet (rule 8). */
  designQuestionDoorStyleId?: number | null;
  designQuestionDoorStyleName?: string | null;
  /**
   * Tall oven / pantry cabinets picked in the tall-cabinet pop-up. Each is
   * auto-placed in a free span during the build; nothing is dragged.
   */
  tallCabinets?: readonly AutoDesignTallRequest[] | null;
  /**
   * Pelican sinks picked in the sink pop-up. The build seats the source-priced
   * sink base that pairs with each sink and centers the basin in it.
   */
  sinkProducts?: readonly AutoDesignSinkRequest[] | null;
};

export type AutoDesignSinkRequest = {
  /** Pelican catalog row id. */
  productId: number;
  pelicanCode?: string | null;
  name: string;
  imageUrl?: string | null;
  size?: string | null;
  sellPrice?: number | null;
  /**
   * A farmhouse sink may switch the measured sink base to its matching FSB.
   * False leaves the base exactly as measured and only seats the basin.
   */
  pairBase?: boolean;
};

export type AutoDesignPlacement = AutoDesignMeasurement & {
  kind: AutoDesignKind;
  source: "measured" | "adjacent-to-sink" | "sink-window-centered";
  dishwasherSide?: DishwasherSide;
};

export type AutoDesignBuildPlan = {
  layoutType: AutoDesignLayoutType;
  originCorner: AutoDesignOriginCorner;
  runDirection: AutoDesignRunDirection;
  anchors: AutoDesignPlacement[];
  surroundingRules: readonly ["fillers", "blind corners", "molding", "substitution"];
};

export type AutoDesignBuildResult =
  | { ok: true; plan: AutoDesignBuildPlan }
  | { ok: false; missing: AutoDesignKind[] };

const STANDARD_WALL_ORDER: Record<AutoDesignOriginCorner, Record<AutoDesignRunDirection, string[]>> = {
  left: {
    right: ["top", "right", "bottom", "left"],
    left: ["top", "left", "bottom", "right"],
  },
  right: {
    left: ["top", "left", "bottom", "right"],
    right: ["top", "right", "bottom", "left"],
  },
};

function orderedEngineWallIds(
  room: RoomData,
  originCorner: AutoDesignOriginCorner,
  runDirection: AutoDesignRunDirection,
): string[] {
  const customIds = room.customWalls?.map((wall) => wall.id) ?? [];
  if (customIds.length > 0) {
    const ids = customIds.slice(0, AUTO_DESIGN_WALL_LABELS.length);
    return runDirection === "left" ? [...ids].reverse() : ids;
  }
  return STANDARD_WALL_ORDER[originCorner][runDirection];
}

/** Engine wall id to the Auto-Design label, for example `top` → `Wall 1`. */
export function autoDesignWallNameByEngineId(
  room: RoomData,
  originCorner: AutoDesignOriginCorner,
  runDirection: AutoDesignRunDirection,
): Record<string, string> {
  const names: Record<string, string> = {};
  for (const label of AUTO_DESIGN_WALL_LABELS) {
    const ref = wallLabelToEngineWallId(label, room, originCorner, runDirection);
    if (ref) names[ref.engineWallId] = label;
  }
  return names;
}

/**
 * Resolves the UI-only Wall 1–6 label to the existing placement engine wall.
 * No placement coordinates are produced here; callers must use the returned
 * frame and wall id with wallPlacementAt().
 */
export function wallLabelToEngineWallId(
  label: WallLabel,
  room: RoomData,
  originCorner: AutoDesignOriginCorner,
  runDirection: AutoDesignRunDirection,
): AutoBuildWallRef | null {
  const index = Number(label.replace("Wall ", "")) - 1;
  if (index < 0 || index >= AUTO_DESIGN_WALL_LABELS.length) return null;
  const engineWallId = orderedEngineWallIds(room, originCorner, runDirection)[index];
  if (!engineWallId) return null;
  const frame = wallRunFrame(engineWallId, room);
  if (!frame) return null;

  // The standard frame direction is physical start -> end. The label's datum
  // follows the selected traversal, so reverse traversal measures from frame.end.
  const startCorner = runDirection === "right" ? "start" : "end";
  return { label, engineWallId, frame, startCorner };
}

export function buildWallLabelMap(
  room: RoomData,
  originCorner: AutoDesignOriginCorner,
  runDirection: AutoDesignRunDirection,
): Record<WallLabel, AutoBuildWallRef | null> {
  return {
    "Wall 1": wallLabelToEngineWallId("Wall 1", room, originCorner, runDirection),
    "Wall 2": wallLabelToEngineWallId("Wall 2", room, originCorner, runDirection),
    "Wall 3": wallLabelToEngineWallId("Wall 3", room, originCorner, runDirection),
    "Wall 4": wallLabelToEngineWallId("Wall 4", room, originCorner, runDirection),
    "Wall 5": wallLabelToEngineWallId("Wall 5", room, originCorner, runDirection),
    "Wall 6": wallLabelToEngineWallId("Wall 6", room, originCorner, runDirection),
  };
}

export type AutoDesignWallWidth = {
  label: WallLabel;
  widthIn: number;
  /** Setup-view label, for example `Wall 1: 144"`. */
  text: string;
};

/**
 * Width of each numbered Auto-Design wall, using the same label-to-wall map as
 * the anchor measurements. The text is for the Auto-Design wall setup only.
 * The floor plan and 3D view keep their existing dimensions and do not repeat it.
 */
export function autoDesignWallWidthRows(
  room: RoomData,
  originCorner: AutoDesignOriginCorner,
  runDirection: AutoDesignRunDirection,
): AutoDesignWallWidth[] {
  return AUTO_DESIGN_WALL_LABELS.flatMap((label) => {
    const wall = wallLabelToEngineWallId(label, room, originCorner, runDirection);
    if (!wall) return [];
    const widthIn = wall.frame.length;
    return [{ label, widthIn, text: `${label}: ${formatEighthInches(widthIn)}` }];
  });
}

/**
 * A visual-only projection of the exact label-to-engine-wall map. Keeping this
 * beside the map makes the visible Floor Plan markers follow the same selected
 * starting corner and traversal direction as every anchor measurement.
 * Markers stay numbered only. Wall widths are not drawn on the floor plan.
 */
export function buildAutoDesignWallGuides(
  room: RoomData,
  originCorner: AutoDesignOriginCorner,
  runDirection: AutoDesignRunDirection,
): AutoDesignWallGuide[] {
  return AUTO_DESIGN_WALL_LABELS.flatMap((label, index) => {
    const wall = wallLabelToEngineWallId(label, room, originCorner, runDirection);
    if (!wall) return [];
    return [{
      label: wall.label,
      engineWallId: wall.engineWallId,
      startCorner: wall.startCorner,
      color: AUTO_DESIGN_WALL_GUIDE_COLORS[index],
    }];
  });
}

/** Convert a center measurement to the placement engine's along-wall start. */
export function anchorAlongStartIn(measurement: AutoDesignMeasurement, cabinetWidthIn: number, wall: AutoBuildWallRef): number {
  const fromPhysicalStart = wall.startCorner === "start"
    ? measurement.centerOffsetIn
    : wall.frame.length - measurement.centerOffsetIn;
  return fromPhysicalStart - cabinetWidthIn / 2;
}

/**
 * Returns the wall-relative center for a dishwasher that butts the selected
 * side of a sink base. The caller still validates the resulting center against
 * the actual selected wall; this helper never clamps or relocates it.
 */
export function adjacentDishwasherCenterIn(
  sinkCenterIn: number,
  sinkWidthIn: number,
  dishwasherWidthIn: number,
  side: DishwasherSide,
): number {
  const offset = (sinkWidthIn + dishwasherWidthIn) / 2;
  return sinkCenterIn + (side === "right" ? offset : -offset);
}

/**
 * The Sink base selector means a straight SB box on the selected wall—not a
 * CSB/DCSB or any other corner sink SKU that happens to share its nominal width.
 */
export function isAutoBuildStraightSinkBaseCandidate(candidate: AutoBuildCatalogCandidate): boolean {
  return candidate.placement === "base"
    && candidate.isCornerCabinet !== true
    && !isCornerCabinet(candidate.masterCode, candidate.description ?? undefined)
    && isSinkBaseCabinet(candidate);
}

/**
 * The sink base an Auto-Design build seats. A kitchen defaults to the REGULAR
 * sink base: a plain SB of the requested width (two doors, top drawer front)
 * wins over a full-height SBxxFH, and the farmhouse apron-front base, vanity
 * sink bases and corner sink bases are never substituted for it. The farmhouse
 * base is built only when the admin explicitly asks for it. The result does not
 * depend on the order the catalog lists its rows; null means the line sells no
 * such base at that width, so the caller reports it instead of substituting.
 */
/** Auto-Design keeps one sink fixture, on the measured sink base. A second basin is never added. */
export function keepSingleAutoDesignSink<T extends { cabinetUid?: string | null }>(
  sinks: readonly T[],
  sinkBaseUid: string,
): T[] {
  const onBase = sinks.filter((sink) => sink.cabinetUid === sinkBaseUid);
  if (onBase.length > 0) return [onBase[0]!];
  return sinks.length > 0 ? [sinks[0]!] : [];
}

export function pickAutoDesignSinkBase<T extends AutoBuildCatalogCandidate & { width?: string | number | null }>(
  catalog: readonly T[],
  widthIn: number,
  kind: AutoDesignSinkBaseKind = "regular",
): T | null {
  const text = (row: T) => `${row.masterCode} ${row.description ?? ""} ${row.subCategory ?? ""}`;
  const fits = catalog.filter((row) => isAutoBuildStraightSinkBaseCandidate(row)
    && Math.abs(dim(row.width as never, 0) - widthIn) < 0.1
    && !/vanity/i.test(text(row)) && !/^V/i.test(row.masterCode));
  if (kind === "farmhouse") return fits.find((row) => isFarmerSinkBase(row)) ?? null;
  const regular = fits.filter((row) => !isFarmerSinkBase(row));
  const rank = (row: T) => (/^(?:ADA-)?SB[-_ ]?\d+$/i.test(row.masterCode) ? 0 : 1);
  return [...regular].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/**
 * Auto-Design surrounding fill is deliberately straight-run only. Corner boxes
 * belong to a physical room vertex and must be selected through the normal
 * corner workflow; an auto-build must never place or substitute one mid-run.
 */
export function autoBuildStraightBaseCatalog<T extends AutoBuildCatalogCandidate>(catalog: readonly T[]): T[] {
  return catalog.filter((candidate) => (
    candidate.placement === "base"
    && candidate.isCornerCabinet !== true
    && !isCornerCabinet(candidate.masterCode, candidate.description ?? undefined)
    && !isSinkBaseCabinet(candidate)
    // A drop-in cooktop base (RB2DB/RB3DB) is never a plain run base: it is
    // only legal under a cooktop, so the auto build never picks one.
    && !isRangeBaseCabinetCode(candidate.masterCode)
    // At 24" the book prints a single-door row (B24S) beside the double (B24).
    // Both stay in the catalog; an automatic pick takes the two-door version.
    && !isSingleDoorTwentyFourRow(candidate)
    // A standard door base may have a top drawer. All-drawer, full-height,
    // pull-out, appliance, vanity and other specialty boxes require an explicit
    // design choice and are never a substitute for an ordinary base run.
    && baseSubGroup(candidate) === "base"
    && cabinetDrawingType(candidate) === "standard-door"
  ));
}

/**
 * Three-drawer bases (3DB##, DB##) of the line. They are deliberately NOT in the straight-base catalog above (an
 * all-drawer box is never a substitute for an ordinary base run), so the drawer-base rule reads them from here:
 * Auto-Design splits a wide door base beside the range into door + drawer, or converts a run when none was placed.
 */
export function autoBuildDrawerBaseCatalog<T extends AutoBuildCatalogCandidate>(catalog: readonly T[]): T[] {
  return catalog.filter((candidate) => (
    candidate.placement === "base"
    && candidate.isCornerCabinet !== true
    && !isCornerCabinet(candidate.masterCode, candidate.description ?? undefined)
    && isThreeDrawerBaseCatalog(candidate as never)
  ));
}

/** Remove measured refrigerator openings/panel spans from otherwise free wall segments. */
export function subtractAnchorRunReservations(
  segments: ReadonlyArray<{ start: number; length: number }>,
  reservations: ReadonlyArray<AnchorRunReservation>,
): Array<{ start: number; length: number }> {
  const normalized = reservations
    .filter((reservation) => Number.isFinite(reservation.start) && Number.isFinite(reservation.end) && reservation.end > reservation.start)
    .sort((a, b) => a.start - b.start);
  const result: Array<{ start: number; length: number }> = [];
  for (const segment of segments) {
    const end = segment.start + segment.length;
    let cursor = segment.start;
    for (const reservation of normalized) {
      if (reservation.end <= cursor || reservation.start >= end) continue;
      const beforeEnd = Math.min(end, Math.max(cursor, reservation.start));
      if (beforeEnd > cursor) result.push({ start: cursor, length: beforeEnd - cursor });
      cursor = Math.max(cursor, Math.min(end, reservation.end));
      if (cursor >= end) break;
    }
    if (cursor < end) result.push({ start: cursor, length: end - cursor });
  }
  return result.filter((segment) => segment.length > 0.01);
}

/**
 * A straight base cabinet cannot occupy the inside depth of a room corner when
 * another auto-build anchor owns the adjoining wall. The builder leaves that
 * area open rather than silently choosing a corner SKU or creating a cabinet
 * body behind a sink, range, dishwasher, or refrigerator. A real corner box
 * remains a deliberate catalog selection through the normal placement engine.
 */
export function autoBuildSelectedWallCornerReservations(
  targetWallId: string,
  room: RoomData,
  selectedWallIds: readonly string[],
  depthIn = STD.BASE_DEPTH,
): AnchorRunReservation[] {
  const target = wallRunFrame(targetWallId, room);
  if (!target || depthIn <= 0 || !selectedWallIds.includes(targetWallId)) return [];
  const samePoint = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y) <= 0.01;
  const reserved: AnchorRunReservation[] = [];
  for (const adjacentWallId of selectedWallIds) {
    if (adjacentWallId === targetWallId) continue;
    const adjacent = wallRunFrame(adjacentWallId, room);
    if (!adjacent) continue;
    if (samePoint(target.start, adjacent.start) || samePoint(target.start, adjacent.end)) {
      reserved.push({ start: target.runStart, end: Math.min(target.runEnd, target.runStart + depthIn) });
    }
    if (samePoint(target.end, adjacent.start) || samePoint(target.end, adjacent.end)) {
      reserved.push({ start: Math.max(target.runStart, target.runEnd - depthIn), end: target.runEnd });
    }
  }
  return reserved;
}

export function planAutoDesignAutoBuild(input: AutoDesignInputs): AutoDesignBuildResult {
  const missing: AutoDesignKind[] = [];
  if (!validMeasurement(input.sink)) missing.push("sink");
  const stove = validMeasurement(input.stove) ? input.stove : null;
  if (!stove && input.stove !== null && input.stove !== undefined) missing.push("stove");
  const refrigerator = validMeasurement(input.refrigerator) ? input.refrigerator : null;
  if (!refrigerator && input.refrigerator !== null && input.refrigerator !== undefined) missing.push("refrigerator");

  const dishwasher = validMeasurement(input.dishwasher) ? input.dishwasher : null;
  const noDishwasher = input.skipDishwasher === true || isNoDishwasherChoice(input.dishwasherSide);
  if (!noDishwasher && !dishwasher && input.dishwasher !== null && input.dishwasher !== undefined) missing.push("dishwasher");
  if (missing.length) return { ok: false, missing };

  const sink = input.sinkWindowCenter && validMeasurement(input.sinkWindowCenter)
    ? { ...input.sinkWindowCenter, kind: "sink" as const, source: "sink-window-centered" as const }
    : { ...input.sink, kind: "sink" as const, source: "measured" as const };
  const dishwasherPlacement = noDishwasher ? null : dishwasher
    ? { ...dishwasher, kind: "dishwasher" as const, source: "measured" as const }
    : {
      wallLabel: sink.wallLabel,
      centerOffsetIn: sink.centerOffsetIn,
      kind: "dishwasher" as const,
      source: "adjacent-to-sink" as const,
      dishwasherSide: dishwasherSideForPlacement(input.dishwasherSide),
    };

  return {
    ok: true,
    plan: {
      layoutType: input.layoutType,
      originCorner: input.originCorner,
      runDirection: input.runDirection,
      anchors: [
        sink,
        ...(stove ? [{ ...stove, kind: "stove" as const, source: "measured" as const }] : []),
        ...(dishwasherPlacement ? [dishwasherPlacement] : []),
        ...(refrigerator ? [{ ...refrigerator, kind: "refrigerator" as const, source: "measured" as const }] : []),
      ],
      surroundingRules: ["fillers", "blind corners", "molding", "substitution"],
    },
  };
}

/**
 * Auto-Design layout is an empty-plan build. `audienceAllowed` is the room flag
 * the Designer passes in (true in a kitchen for every visitor, signed in or
 * not); the old admin/affiliate check is gone. A hand-placed plan is never
 * overwritten.
 */
export function canRunAutoDesign(audienceAllowed: boolean, hasHandPlacedItems: boolean): boolean {
  return audienceAllowed && !hasHandPlacedItems;
}

function validMeasurement(measurement: AutoDesignMeasurement | null | undefined): measurement is AutoDesignMeasurement {
  if (!measurement) return false;
  return AUTO_DESIGN_WALL_LABELS.includes(measurement.wallLabel)
    && Number.isFinite(measurement.centerOffsetIn)
    && measurement.centerOffsetIn >= 0;
}
