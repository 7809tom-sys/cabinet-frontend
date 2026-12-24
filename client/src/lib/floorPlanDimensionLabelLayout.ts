/**
 * Floor Plan dimension labels must stay readable on every wall.
 *
 * Wall and base rails used to sit a few inches apart. Label type is sized in
 * CSS pixels, so at the zoom that fits a 144" room onto a phone or a laptop
 * those inch gaps collapsed below the label height. The wall "Fits up to"
 * text then covered the base measurement, the overall room length, the
 * selected-cabinet chip, and wall tags such as "LEFT SELECTED".
 *
 * Each family now gets its own pixel-spaced rail:
 *   base cabinet widths and base fit labels
 *   wall cabinet widths and wall fit labels
 *   door / window / opening labels
 *   overall wall length
 * Labels that are wider than their span slide along the rail, and only step
 * onto a spare lane when the wall cannot hold them. The selected-cabinet chip
 * sits outside the outermost rail so it never lands on a measurement.
 */

export type FloorPlanDimensionRail = "base" | "wall" | "opening" | "overall";

export type FloorPlanDimensionLabelMetrics = {
  width: number;
  height: number;
};

export type FloorPlanDimensionRails = {
  fontSizePx: number;
  labelHeightPx: number;
  lanePx: number;
  labelGapPx: number;
  basePx: number;
  wallPx: number;
  openingPx: number;
  overallPx: number;
  selectedChipPx: number;
  paddingPx: number;
};

export type FloorPlanDimensionLabelBox = {
  id: string;
  wallId: string;
  rail: FloorPlanDimensionRail;
  /** Preferred center along the wall, in CSS pixels from the wall start. */
  alongPx: number;
  widthPx: number;
  wallLengthPx: number;
};

export type FloorPlanDimensionLabelPlacement = {
  id: string;
  alongPx: number;
  extraLane: number;
};

const RAIL_ORDER: FloorPlanDimensionRail[] = ["base", "wall", "opening", "overall"];

export function floorPlanDimensionFontSize(fontSizePx?: number | null): number {
  return Math.max(8, Math.min(18, Number(fontSizePx) || 9));
}

export function floorPlanDimensionLabelMetrics(
  fontSizePx: number,
  characters: number,
  compact = false,
): FloorPlanDimensionLabelMetrics {
  const font = floorPlanDimensionFontSize(fontSizePx);
  if (compact) {
    // Phone chips were forced to 38px, so a 21" cabinet width could not sit on
    // its own span and the spare-lane stack crowded the wall-fit labels.
    return {
      width: Math.max(18, Math.round(font * Math.max(2.1, characters * 0.58) + 6)),
      height: Math.max(13, Math.round(font + 5)),
    };
  }
  return {
    width: Math.max(38, Math.round(font * Math.max(4.4, characters * 0.64))),
    height: Math.max(14, Math.round(font + 7)),
  };
}

export function floorPlanDimensionRails(options: {
  ppi: number;
  fontSizePx?: number | null;
  showWallLayer: boolean;
  hasOpenings: boolean;
  compact?: boolean;
}): FloorPlanDimensionRails {
  const fontSizePx = floorPlanDimensionFontSize(options.fontSizePx);
  const compact = Boolean(options.compact);
  const labelHeightPx = floorPlanDimensionLabelMetrics(fontSizePx, 4, compact).height;
  const lanePx = labelHeightPx + (compact ? 4 : 3);
  const labelGapPx = Math.ceil(labelHeightPx / 2) + 1;
  const ppi = Math.max(options.ppi, 0.01);
  const inchPx = (inches: number) => inches * ppi;
  // Stay outside the 14px wall-selection band even when the plan is fitted small.
  const basePx = Math.max(18, inchPx(3));
  const wallPx = options.showWallLayer ? Math.max(basePx + lanePx, inchPx(6)) : basePx;
  const openingAnchorPx = options.showWallLayer ? wallPx : basePx;
  const openingPx = options.hasOpenings
    ? Math.max(openingAnchorPx + lanePx, inchPx(8.5))
    : openingAnchorPx;
  const overallPx = Math.max(openingPx + lanePx, inchPx(11));
  // One or two spare lanes cover a crowded wall once labels have been shortened.
  const outerPx = overallPx + lanePx * 2;
  const selectedChipPx = outerPx + labelGapPx + labelHeightPx / 2 + 12;
  const paddingPx = Math.ceil(selectedChipPx + 20);
  return {
    fontSizePx,
    labelHeightPx,
    lanePx,
    labelGapPx,
    basePx,
    wallPx,
    openingPx,
    overallPx,
    selectedChipPx,
    paddingPx,
  };
}

/** Stable gutter so fit-zoom cannot oscillate as rail pixels change with ppi. */
export function floorPlanDimensionPaddingPx(options: {
  fontSizePx?: number | null;
  showWallLayer: boolean;
  hasOpenings: boolean;
  canvasWidthPx?: number;
}): number {
  const compact = floorPlanCompactCanvas(options.canvasWidthPx ?? 0);
  const full = floorPlanDimensionRails({ ...options, ppi: 8, compact }).paddingPx;
  // A phone canvas cannot spare the desktop gutter. Keep enough room for the
  // four rails, and let the larger plan give cabinet labels and the wall tag
  // space to stay readable.
  if ((options.canvasWidthPx ?? 0) > 0 && (options.canvasWidthPx ?? 0) < 640) {
    return Math.min(full, 92);
  }
  return full;
}

export function floorPlanCompactCanvas(canvasWidthPx: number): boolean {
  return canvasWidthPx > 0 && canvasWidthPx < 640;
}

export function floorPlanDimensionRailPx(
  rails: FloorPlanDimensionRails,
  rail: FloorPlanDimensionRail,
): number {
  if (rail === "wall") return rails.wallPx;
  if (rail === "opening") return rails.openingPx;
  if (rail === "overall") return rails.overallPx;
  return rails.basePx;
}

/**
 * A spare lane on an inner rail must push every outer rail on that wall.
 * Otherwise a crowded base "Fits up to" label steps onto the wall rail.
 */
export function floorPlanStackedRailPx(
  rails: FloorPlanDimensionRails,
  rail: FloorPlanDimensionRail,
  extraLane: number,
  maxExtraByRail: Partial<Record<FloorPlanDimensionRail, number>>,
): number {
  let stacked = floorPlanDimensionRailPx(rails, rail) + extraLane * rails.lanePx;
  for (const inner of RAIL_ORDER) {
    if (inner === rail) break;
    stacked += (maxExtraByRail[inner] ?? 0) * rails.lanePx;
  }
  return stacked;
}

export function floorPlanMaxExtraLaneByRail(
  labels: readonly FloorPlanDimensionLabelBox[],
  placements: readonly FloorPlanDimensionLabelPlacement[],
): Map<string, Partial<Record<FloorPlanDimensionRail, number>>> {
  const byId = new Map(placements.map((placement) => [placement.id, placement]));
  const result = new Map<string, Partial<Record<FloorPlanDimensionRail, number>>>();
  for (const label of labels) {
    const extra = byId.get(label.id)?.extraLane ?? 0;
    const current = result.get(label.wallId) ?? {};
    current[label.rail] = Math.max(current[label.rail] ?? 0, extra);
    result.set(label.wallId, current);
  }
  return result;
}

type Interval = { id: string; left: number; right: number; preferred: number; width: number };

function overlaps(left: Interval, right: Interval, clearance: number): boolean {
  return left.left < right.right + clearance && right.left < left.right + clearance;
}

function packAlongWall(
  boxes: readonly FloorPlanDimensionLabelBox[],
  clearancePx: number,
): Map<string, { alongPx: number; extraLane: number }> {
  const placed = new Map<string, { alongPx: number; extraLane: number }>();
  const wallLengthPx = boxes[0]?.wallLengthPx ?? 0;
  const lanes: Interval[][] = [];

  const sorted = [...boxes].sort((left, right) => left.alongPx - right.alongPx || left.id.localeCompare(right.id));
  for (const box of sorted) {
    const width = Math.max(1, box.widthPx);
    const half = width / 2;
    // Keep a label inside its own wall whenever it fits, so a long "Fits up to"
    // chip cannot spill around the corner onto the adjoining wall's rail.
    const minCenter = width <= wallLengthPx ? half : wallLengthPx / 2;
    const maxCenter = width <= wallLengthPx ? wallLengthPx - half : wallLengthPx / 2;
    let chosenLane = 0;
    let chosenCenter = Math.max(minCenter, Math.min(maxCenter, box.alongPx));

    for (let lane = 0; lane <= Math.min(2, lanes.length); lane += 1) {
      const occupied = lanes[lane] ?? [];
      let center = Math.max(minCenter, Math.min(maxCenter, box.alongPx));
      const tryPlace = (candidate: number) => {
        const interval = { id: box.id, left: candidate - half, right: candidate + half, preferred: box.alongPx, width };
        return occupied.every((other) => !overlaps(interval, other, clearancePx));
      };

      if (!tryPlace(center)) {
        const blockers = [...occupied].sort((left, right) => left.left - right.left);
        const candidates = [center];
        for (const blocker of blockers) {
          candidates.push(blocker.left - clearancePx - half);
          candidates.push(blocker.right + clearancePx + half);
        }
        const fitting = candidates
          .map((candidate) => Math.max(minCenter, Math.min(maxCenter, candidate)))
          .filter((candidate) => tryPlace(candidate))
          .sort((left, right) => Math.abs(left - box.alongPx) - Math.abs(right - box.alongPx));
        if (fitting.length === 0) continue;
        center = fitting[0]!;
      }

      chosenLane = lane;
      chosenCenter = center;
      break;
    }

    if ((lanes[chosenLane] ?? []).some((other) => overlaps(
      { id: box.id, left: chosenCenter - half, right: chosenCenter + half, preferred: box.alongPx, width },
      other,
      clearancePx,
    ))) {
      chosenLane = Math.min(2, lanes.length);
      chosenCenter = Math.max(minCenter, Math.min(maxCenter, box.alongPx));
    }

    if (!lanes[chosenLane]) lanes[chosenLane] = [];
    lanes[chosenLane]!.push({
      id: box.id,
      left: chosenCenter - half,
      right: chosenCenter + half,
      preferred: box.alongPx,
      width,
    });
    placed.set(box.id, { alongPx: chosenCenter, extraLane: chosenLane });
  }

  return placed;
}

/**
 * Places every Floor Plan dimension label. Rails stay independent; collisions
 * are resolved only among labels that share a wall and a rail.
 */
export function layoutFloorPlanDimensionLabels(
  labels: readonly FloorPlanDimensionLabelBox[],
  options: { clearancePx?: number } = {},
): FloorPlanDimensionLabelPlacement[] {
  const clearancePx = options.clearancePx ?? 4;
  const groups = new Map<string, FloorPlanDimensionLabelBox[]>();
  for (const label of labels) {
    const key = `${label.wallId}:${label.rail}`;
    const group = groups.get(key) ?? [];
    group.push(label);
    groups.set(key, group);
  }

  const placed = new Map<string, FloorPlanDimensionLabelPlacement>();
  for (const group of Array.from(groups.values())) {
    const packed = packAlongWall(group, clearancePx);
    for (const label of group) {
      const placement = packed.get(label.id);
      placed.set(label.id, {
        id: label.id,
        alongPx: placement?.alongPx ?? label.alongPx,
        extraLane: placement?.extraLane ?? 0,
      });
    }
  }

  return labels.map((label) => placed.get(label.id) ?? { id: label.id, alongPx: label.alongPx, extraLane: 0 });
}

export function floorPlanDimensionRailOrder(): readonly FloorPlanDimensionRail[] {
  return RAIL_ORDER;
}

/** Shorter chip text for a wall that cannot hold the full measurement label. */
export function floorPlanDimensionShortLabel(fullText: string): string {
  const fit = /^Fits up to (.+) — (Wall|Base)$/.exec(fullText);
  if (fit) return `${fit[1]} ${fit[2]}`;
  const opening = /^(Door|Window|Wall opening) ([^·]+)/.exec(fullText);
  if (opening) return `${opening[1] === "Wall opening" ? "Opening" : opening[1]} ${opening[2]!.trim()}`;
  return fullText;
}

export type FloorPlanCompactCabinetCodeLayout = {
  fontSizePx: number;
  rotateDeg: 0 | -90;
};

/**
 * Phone cabinet boxes are only a few dozen pixels wide. A 7px code such as
 * W2142 or U249624 is wider than that box, so the ends get clipped. Shrink the
 * code to the usable width, and rotate it only when the cabinet is taller than
 * it is wide and the upright code still cannot fit.
 */
export function floorPlanCompactCabinetCodeLayout(options: {
  code: string;
  boxWidthPx: number;
  boxHeightPx: number;
  borderPx?: number;
}): FloorPlanCompactCabinetCodeLayout {
  const characters = Math.max((options.code || "").length, 1);
  const borderPx = Math.max(0, options.borderPx ?? 0);
  const usableWidth = Math.max(4, options.boxWidthPx - borderPx * 2 - 3);
  const usableHeight = Math.max(4, options.boxHeightPx - borderPx * 2 - 3);
  const fit = (span: number) => Math.min(7, span / characters / 0.72);
  const horizontal = fit(usableWidth);
  const vertical = fit(usableHeight);
  if (horizontal >= 4.25 || horizontal >= vertical) {
    return { fontSizePx: Math.max(3.5, Math.floor(horizontal * 10) / 10), rotateDeg: 0 };
  }
  // After a -90deg turn, the glyph height becomes the cabinet's narrow side.
  // Cap that size so a 3" filler does not paint the code over its own edge.
  const crossFit = Math.min(7, Math.max(2.4, (options.boxWidthPx - 0.8) / 1.35));
  const rotated = Math.min(vertical, crossFit);
  return { fontSizePx: Math.max(2.4, Math.floor(rotated * 10) / 10), rotateDeg: -90 };
}

export function floorPlanDimensionDisplayLabel(fullText: string, wallLengthPx: number, fontSizePx: number, compact = false): string {
  if (compact) {
    const fit = /^Fits up to (.+) — (Wall|Base)$/.exec(fullText);
    // The rail already says wall or base. On a phone, "9\" Wall" is wide enough
    // to shove the neighboring 21" cabinet widths onto a spare lane.
    if (fit) return fit[1]!;
  }
  const fullWidth = floorPlanDimensionLabelMetrics(fontSizePx, fullText.length, compact).width;
  if (fullWidth <= Math.max(compact ? 56 : 72, wallLengthPx * 0.42)) return fullText;
  return floorPlanDimensionShortLabel(fullText);
}
