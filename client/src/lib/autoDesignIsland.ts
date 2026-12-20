/**
 * Auto-Design island plan.
 *
 * When the customer picks "Island" in the Auto-Design questions, the build has to
 * put a real island in the plan — not a note telling them to add it themselves
 * (Tom, Nov 29 2026). This module is the pure half of that: it decides where the
 * island sits, how big it is, and which base widths run along its front face.
 * The Designer owns the placement and the countertop.
 *
 * Rules, in the order they bite:
 *  - The island keeps a real aisle from the perimeter counters, never less than
 *    ISLAND_MIN_AISLE_IN (42 in: the NKBA work aisle for a one-cook kitchen).
 *  - Its depth is a standard island depth (ISLAND_DEPTH_IN) unless the room is
 *    too shallow for that plus the aisles, in which case the plan is refused
 *    rather than squeezed into something nobody can walk around.
 *  - Its length is the longest standard run that fits the room with the same
 *    aisle at both ends, capped at ISLAND_MAX_LENGTH_IN.
 *  - The run is filled largest-first from the selected line's own base widths so
 *    the island is built from source-priced cabinets, exactly like the perimeter.
 */

/** Work aisle the plan keeps between the island and every perimeter counter. */
export const ISLAND_MIN_AISLE_IN = 42;
/** Standard island counter depth (a 24 in base plus a 12 in overhang). */
export const ISLAND_DEPTH_IN = 36;
/** Depth of the island's base boxes; the counter overhangs this. */
export const ISLAND_BASE_DEPTH_IN = 24;
/** Waist-high counter overhang used for the aisle; the Designer's own 1.5 in default. */
export const ISLAND_COUNTER_OVERHANG_IN = 1.5;
/** Longest island Auto-Design will lay out before the person edits it. */
export const ISLAND_MAX_LENGTH_IN = 96;
/** An island shorter than this is not worth a run; the plan refuses it. */
export const ISLAND_MIN_LENGTH_IN = 48;
/** Base depth needed for cabinets on both faces: two base boxes back to back. */
export const ISLAND_BACK_TO_BACK_DEPTH_IN = ISLAND_BASE_DEPTH_IN * 2;
/**
 * Single-sided island seating (Tom, Dec 19 2026: "needs seating too"). The
 * cabinets go on the back face, doors toward the sink wall, and the counter
 * runs 12 in past the cabinets on the open front side for stools.
 */
export const AUTO_DESIGN_ISLAND_SEATING_OVERHANG_IN = 12;
/** One bar stool about every 24 in along the seating side (same as the peninsula). */
export const AUTO_DESIGN_ISLAND_STOOL_SPACING_IN = 24;
const ISLAND_STOOL_DIAMETER_IN = 14;
/** Uid prefix of the island bar stools, so a new build can replace the old ones. */
export const AUTO_DESIGN_ISLAND_STOOL_UID_PREFIX = "island-stool:";

export type IslandRunFace = "front" | "back";

/**
 * The customer's island answers from the Auto Design questions (Tom, Dec 16
 * 2026: "How do you want your island? Do you want a cooktop in the island?").
 *
 * The Designer page that calls planAutoDesignIsland is frozen, so it cannot pass
 * these answers as arguments. The Auto Design dialog records them here when the
 * customer presses Build, and planAutoDesignIsland reads them as its defaults.
 * An explicit argument always wins over the recorded answer.
 */
export type AutoDesignIslandOptions = {
  /** Cooktop in the island (the wall then gets no range). */
  cooktop: boolean;
  /** Cabinets on both faces when the floor has room for two base depths. */
  bothSides: boolean;
};
export const DEFAULT_AUTO_DESIGN_ISLAND_OPTIONS: AutoDesignIslandOptions = { cooktop: false, bothSides: true };
let recordedIslandOptions: AutoDesignIslandOptions | null = null;
/** Recorded by the Auto Design dialog on Build; null clears it. */
export function setAutoDesignIslandOptions(options: AutoDesignIslandOptions | null): void {
  recordedIslandOptions = options ? { ...options } : null;
}
export function getAutoDesignIslandOptions(): AutoDesignIslandOptions {
  return { ...DEFAULT_AUTO_DESIGN_ISLAND_OPTIONS, ...(recordedIslandOptions ?? {}) };
}

export type AutoDesignIslandZone = {
  /** Plan coordinates in inches, matching the placed-cabinet frame. */
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation: number;
};

export type AutoDesignIslandPlan =
  | {
    ok: true;
    zone: AutoDesignIslandZone;
    /** Base widths, left to right, that fill the island's front face. */
    runWidthsIn: number[];
    /**
     * Faces that get base cabinets. ["front", "back"] is a back-to-back island
     * (Tom, Dec 16 2026: "if there's room, you can put cabinets on both sides");
     * ["front"] leaves the back as the finished seating side.
     */
    faces?: IslandRunFace[];
    /** A cooktop sits in the island on a cooktop base (Tom, Dec 16 2026). */
    cooktop?: boolean;
    /** Floor space left between the island and the nearest perimeter counter. */
    aisleIn: number;
    notes: string[];
  }
  | { ok: false; reason: string };

/** Largest-first fill from the line's own base widths, so every box is orderable. */
export function fillIslandRun(lengthIn: number, baseWidthsIn: readonly number[]): number[] {
  const widths = Array.from(new Set(baseWidthsIn
    .map((width) => Math.round(width * 8) / 8)
    .filter((width) => Number.isFinite(width) && width > 0 && width <= lengthIn)))
    .sort((a, b) => b - a);
  if (!widths.length) return [];
  const run: number[] = [];
  let left = lengthIn;
  while (left > 0) {
    const next = widths.find((width) => width <= left + 0.01);
    if (next == null) break;
    run.push(next);
    left -= next;
  }
  // Put the widest box in the middle so the island reads as a designed run.
  return run.sort((a, b) => a - b);
}

/**
 * True when the island counter would run into the 24 in band of base cabinets
 * along a straight outer wall. The aisle is measured to the wall lines, so a
 * shifted island 42 in from a wall would otherwise sit only 18 in from that
 * wall's cabinets. Angled walls are covered by the 42 in wall clearance, which
 * is more than a base cabinet's depth.
 */
function overlapsPerimeterCabinetBand(
  rect: { x: number; y: number; width: number; depth: number },
  segments: readonly AutoDesignIslandSegment[],
  roomWidth: number,
  roomDepth: number,
): boolean {
  const band = ISLAND_BASE_DEPTH_IN;
  const eps = 0.01;
  for (const seg of segments) {
    const horizontal = Math.abs(seg.y1 - seg.y2) < eps;
    const vertical = Math.abs(seg.x1 - seg.x2) < eps;
    let box: { x: number; y: number; width: number; depth: number } | null = null;
    if (horizontal && Math.abs(seg.y1) < eps) {
      box = { x: Math.min(seg.x1, seg.x2), y: 0, width: Math.abs(seg.x2 - seg.x1), depth: band };
    } else if (horizontal && Math.abs(seg.y1 - roomDepth) < eps) {
      box = { x: Math.min(seg.x1, seg.x2), y: roomDepth - band, width: Math.abs(seg.x2 - seg.x1), depth: band };
    } else if (vertical && Math.abs(seg.x1) < eps) {
      box = { x: 0, y: Math.min(seg.y1, seg.y2), width: band, depth: Math.abs(seg.y2 - seg.y1) };
    } else if (vertical && Math.abs(seg.x1 - roomWidth) < eps) {
      box = { x: roomWidth - band, y: Math.min(seg.y1, seg.y2), width: band, depth: Math.abs(seg.y2 - seg.y1) };
    }
    if (!box) continue;
    const overlapX = Math.min(rect.x + rect.width, box.x + box.width) - Math.max(rect.x, box.x);
    const overlapY = Math.min(rect.y + rect.depth, box.y + box.depth) - Math.max(rect.y, box.y);
    if (overlapX > eps && overlapY > eps) return true;
  }
  return false;
}

/**
 * Largest island (longest, then back-to-back before single-sided) that keeps the
 * aisle to every real wall line, searched over shifted positions on a 1 in grid
 * and lengths from the cap down to the 48 in minimum. Ties go to the position
 * nearest where the centred island would sit. Null when nothing fits.
 */
function fitAutoDesignIslandToWalls(args: {
  roomWidth: number;
  roomDepth: number;
  wallSegments: readonly AutoDesignIslandSegment[];
  aisle: number;
  lengthCap: number;
  tryBackToBack: boolean;
  centredY: number;
}): { x: number; y: number; length: number; depth: number; backToBack: boolean } | null {
  const { roomWidth, roomDepth, wallSegments, aisle } = args;
  const depthChoices: { depth: number; backToBack: boolean }[] = [];
  if (args.tryBackToBack) depthChoices.push({ depth: ISLAND_BACK_TO_BACK_DEPTH_IN, backToBack: true });
  depthChoices.push({ depth: ISLAND_BASE_DEPTH_IN, backToBack: false });
  const maxLength = Math.floor(Math.min(args.lengthCap, roomWidth));
  for (let length = maxLength; length >= ISLAND_MIN_LENGTH_IN; length -= 1) {
    for (const choice of depthChoices) {
      let best: { x: number; y: number; score: number } | null = null;
      const centredX = (roomWidth - length) / 2;
      for (let x = 0; x <= roomWidth - length + 0.001; x += 1) {
        for (let y = 0; y <= roomDepth - choice.depth + 0.001; y += 1) {
          const clearance = islandClearanceToWalls(
            { x, y, width: length, depth: choice.depth + ISLAND_COUNTER_OVERHANG_IN },
            wallSegments,
          );
          if (clearance + 0.001 < aisle) continue;
          if (overlapsPerimeterCabinetBand({ x, y, width: length, depth: choice.depth + ISLAND_COUNTER_OVERHANG_IN }, wallSegments, roomWidth, roomDepth)) continue;
          const score = Math.hypot(x - centredX, y - args.centredY);
          if (!best || score < best.score - 0.001) best = { x, y, score };
        }
      }
      if (best) return { x: best.x, y: best.y, length, depth: choice.depth, backToBack: choice.backToBack };
    }
  }
  return null;
}

/**
 * Plan the island for a room that has a perimeter run on `perimeterDepthIn` of
 * floor. `selectedRunWidthsIn` is the line's base catalog in inches.
 */
export function planAutoDesignIsland(input: {
  roomWidthIn: number;
  roomDepthIn: number;
  /** Depth of the perimeter cabinets the island has to clear. */
  perimeterDepthIn?: number;
  /** Longest wall the perimeter runs on, so the island can line up with it. */
  perimeterRunLengthIn?: number;
  selectedRunWidthsIn: readonly number[];
  /** Width the customer asked for, when the intake offers one. */
  requestedLengthIn?: number | null;
  /**
   * The room's real wall lines. When given, the island must keep the same aisle
   * to every one of them — a 45° wall is a wall, not a bounding box.
   */
  wallSegmentsIn?: readonly AutoDesignIslandSegment[];
  /** Cabinets on both faces when there is room. Defaults to the recorded answer (yes). */
  bothSides?: boolean;
  /** Cooktop in the island. Defaults to the recorded answer (no). */
  cooktop?: boolean;
}): AutoDesignIslandPlan {
  const recorded = getAutoDesignIslandOptions();
  const wantBothSides = input.bothSides ?? recorded.bothSides;
  const wantCooktop = input.cooktop ?? recorded.cooktop;
  const roomWidth = Number(input.roomWidthIn) || 0;
  const roomDepth = Number(input.roomDepthIn) || 0;
  if (roomWidth <= 0 || roomDepth <= 0) return { ok: false, reason: "The room has no measured floor, so the island has nowhere to sit." };

  const aisle = ISLAND_MIN_AISLE_IN;
  const perimeterDepth = Math.max(0, Number(input.perimeterDepthIn) || 24);
  // Along the room's width the island needs the aisle at both ends; across the
  // depth it also has to clear the perimeter cabinet's own depth.
  const usableWidth = roomWidth - aisle * 2;
  const usableDepth = roomDepth - perimeterDepth - aisle * 2;
  // Back to back needs two base depths plus the counter overhang on each face.
  const backToBack = wantBothSides
    && usableDepth >= ISLAND_BACK_TO_BACK_DEPTH_IN + ISLAND_COUNTER_OVERHANG_IN * 2;
  const depth = backToBack ? ISLAND_BACK_TO_BACK_DEPTH_IN : Math.min(ISLAND_BASE_DEPTH_IN, usableDepth);
  if (usableWidth < ISLAND_MIN_LENGTH_IN || depth < 24) {
    return {
      ok: false,
      reason: `The room is too tight for an island: it needs ${aisle} in of aisle on every side plus a ${perimeterDepth} in perimeter run, and only ${Math.max(0, Math.round(usableWidth))} in × ${Math.max(0, Math.round(depth))} in is left.`,
    };
  }

  const requested = Number(input.requestedLengthIn) || 0;
  const length = Math.max(
    ISLAND_MIN_LENGTH_IN,
    Math.min(
      requested > 0 ? requested : ISLAND_MAX_LENGTH_IN,
      ISLAND_MAX_LENGTH_IN,
      usableWidth,
      Number(input.perimeterRunLengthIn) > 0 ? Number(input.perimeterRunLengthIn) : Number.POSITIVE_INFINITY,
    ),
  );
  const lengthCap = Math.min(
    requested > 0 ? requested : ISLAND_MAX_LENGTH_IN,
    ISLAND_MAX_LENGTH_IN,
    Number(input.perimeterRunLengthIn) > 0 ? Number(input.perimeterRunLengthIn) : Number.POSITIVE_INFINITY,
  );

  // Centre the island in the floor the room actually leaves: the aisle at each
  // end of its width, and the perimeter depth plus aisle behind its back.
  const x = (roomWidth - length) / 2;
  const y = perimeterDepth + aisle;
  // A 45° wall is nearer than the bounding box says. Measure to the real lines
  // and refuse rather than put a box inside the aisle at the diagonal.
  const wallSegments = input.wallSegmentsIn ?? [];
  let planLength = length;
  let planDepth = depth;
  let planBackToBack = backToBack;
  let planX = x;
  let planY = y;
  let shifted = false;
  if (wallSegments.length > 0) {
    // Measure to the counter edge: the island's base plus its overhang.
    const clearance = islandClearanceToWalls({ x, y, width: length, depth: depth + ISLAND_COUNTER_OVERHANG_IN }, wallSegments);
    if (clearance < aisle) {
      // Angled / 45° rooms (Tom, Dec 19 2026): instead of refusing, look for the
      // largest island that keeps the full aisle to every real wall line, by
      // shifting it on the floor and shortening it down to the 48 in minimum.
      // A back-to-back island that cannot fit anywhere is retried single-sided.
      const fit = fitAutoDesignIslandToWalls({
        roomWidth, roomDepth, wallSegments, aisle,
        lengthCap,
        tryBackToBack: backToBack,
        centredY: y,
      });
      if (!fit) {
        return {
          ok: false,
          reason: `No island of ${ISLAND_MIN_LENGTH_IN} in or more keeps ${aisle} in from every wall this room really has (including any 45° wall); the centred island would sit ${Math.round(clearance)} in from one. Add an island from the island tool if one fits, or remove the wall.`,
        };
      }
      planLength = fit.length;
      planDepth = fit.depth;
      planBackToBack = fit.backToBack;
      planX = fit.x;
      planY = fit.y;
      shifted = true;
    }
  }
  const runWidths = fillIslandRun(planLength, input.selectedRunWidthsIn);
  if (runWidths.length === 0) {
    return { ok: false, reason: "The selected cabinet line has no base widths that fit an island run." };
  }
  const notes = [
    `Island: a ${Math.round(planLength)} in × ${Math.round(planDepth + ISLAND_COUNTER_OVERHANG_IN)} in island counter (a ${Math.round(planDepth)} in base run plus its overhang) ${shifted ? "is placed on the floor, moved or shortened to clear the angled walls," : "is centred on the floor"} with a ${aisle} in aisle to the perimeter counters.`,
    `Island run: ${runWidths.map((width) => `${width}″`).join(" + ")} = ${Math.round(runWidths.reduce((sum, width) => sum + width, 0))} in of base cabinets.`,
    planBackToBack
      ? "Island: there is room for two base depths, so kitchen base cabinets go on both faces, back to back."
      : "Island: base cabinets on the front face; the back is the finished seating side.",
  ];
  if (wantCooktop) notes.push("Island: a cooktop sits in the island on a cooktop base, so no range goes on the wall.");
  return {
    ok: true,
    zone: { x: planX, y: planY, width: planLength, depth: planDepth, rotation: 0 },
    runWidthsIn: runWidths,
    faces: planBackToBack ? ["front", "back"] : ["front"],
    cooktop: wantCooktop,
    aisleIn: aisle,
    notes,
  };
}

import { islandFacePlacement, islandWithFaceSeatingOverhang } from "./islandScene";
import { STD, type IslandZone, type PlacedCabinet, type PlacedFurniture } from "./design";
import { isKitchenIslandBaseRow, isVanityCabinetRow, pickIslandCooktopBase, pickKitchenIslandBase } from "./kitchenBaseEligibility";

export type AutoDesignIslandPoolRow = {
  id: number;
  masterCode?: string | null;
  description?: string | null;
  width?: number | string | null;
  depth?: number | string | null;
  height?: number | string | null;
  placement?: string | null;
  category?: string | null;
  subCategory?: string | null;
};

/** Eighth-inch units, so widths like 13.5 in fill exactly. */
const EIGHTHS = 8;

/**
 * The fewest boxes from the line's widths that add up to exactly lengthIn, or
 * null. Exact means no leftover: no filler and no blank spot in an island run.
 */
export function exactIslandFill(lengthIn: number, widthsIn: readonly number[]): number[] | null {
  const target = Math.round(lengthIn * EIGHTHS);
  if (target === 0) return [];
  if (target < 0) return null;
  const units = Array.from(new Set(widthsIn.map((width) => Math.round(width * EIGHTHS)).filter((unit) => unit > 0 && unit <= target)))
    .sort((a, b) => b - a);
  const best: (number[] | null)[] = new Array(target + 1).fill(null);
  best[0] = [];
  for (let sum = 1; sum <= target; sum += 1) {
    for (const unit of units) {
      const prev = sum - unit >= 0 ? best[sum - unit] : null;
      if (!prev) continue;
      const candidate = [...prev, unit];
      if (!best[sum] || candidate.length < best[sum]!.length) best[sum] = candidate;
    }
  }
  const found = best[target];
  return found ? found.map((unit) => unit / EIGHTHS) : null;
}

/** Split boxes into two near-equal sides around a centred cooktop. */
function splitAroundCentre(widths: readonly number[]): { left: number[]; right: number[] } {
  const left: number[] = [];
  const right: number[] = [];
  let leftSum = 0;
  let rightSum = 0;
  for (const width of [...widths].sort((a, b) => b - a)) {
    if (leftSum <= rightSum) { left.push(width); leftSum += width; } else { right.push(width); rightSum += width; }
  }
  // Widest boxes sit next to the cooktop, narrow ones at the island ends.
  return { left: left.sort((a, b) => a - b), right: right.sort((a, b) => b - a) };
}

export type AutoDesignIslandSeat = {
  zone: IslandZone;
  cabinets: PlacedCabinet[];
  notes: string[];
  /** Vanity rows that were in the pool and were refused for the island. */
  refusedVanityCodes: string[];
  /**
   * Bar stools along the open seating side of a single-sided island (Tom, Dec 19
   * 2026). Empty for a back-to-back island or when no island cabinets were seated.
   */
  furniture: PlacedFurniture[];
};

/**
 * Seat the planned run on the island. The Designer owns the island zone and the
 * placed list; this turns one plan into those exact placements.
 *
 * Tom's island rules (Dec 1 and Dec 16 2026), enforced here because the caller
 * hands over its whole unfiltered base pool:
 *  - Kitchen base cabinets only: no vanity row ever lands on an island. The run
 *    is re-filled from the kitchen rows, so a width only a vanity sells (VSD48)
 *    is replaced by kitchen widths, never by the vanity.
 *  - Each width is seated by a fixed kitchen ranking (B## > drawer base > other),
 *    never by price or pool order.
 *  - Runs fill exactly: no filler and no blank spot. If the line cannot fill the
 *    planned length exactly, the island shortens to the longest length it can
 *    fill exactly and stays centred.
 *  - Back-to-back plans get kitchen bases on both faces, same length.
 *  - A cooktop plan centres a cooktop base on the front face with a cooktop in
 *    the counter above it, and real cabinets (never a filler) on each side.
 */
export function seatAutoDesignIslandRun(input: {
  plan: Extract<AutoDesignIslandPlan, { ok: true }>;
  pool: readonly AutoDesignIslandPoolRow[];
  makeUid: () => string;
}): AutoDesignIslandSeat {
  const plan = input.plan;
  const notes: string[] = [];
  const refusedVanityCodes = Array.from(new Set(input.pool
    .filter((row) => (row.placement ?? "base") === "base" && isVanityCabinetRow(row))
    .map((row) => String(row.masterCode ?? row.id))));
  const kitchenRows = input.pool.filter((row) => isKitchenIslandBaseRow(row));
  const widths = Array.from(new Set(kitchenRows.map((row) => Math.round(Number(row.width) * EIGHTHS) / EIGHTHS)));
  const faces: IslandRunFace[] = plan.faces && plan.faces.length ? plan.faces : ["front"];
  const backToBack = faces.includes("back");
  const cooktopPick = plan.cooktop ? pickIslandCooktopBase(input.pool) : null;
  const cooktopWidth = cooktopPick ? Math.round(Number(cooktopPick.row.width) * EIGHTHS) / EIGHTHS : 0;
  if (plan.cooktop && !cooktopPick) {
    notes.push("Cooktop in the island: this line sells no cooktop base or plain 30-36 in door base, so none was invented. Add the cooktop from the island tool.");
  }

  // Longest exactly-fillable length at or under the planned one.
  const planned = plan.zone.width;
  let front: number[] | null = null;
  let back: number[] | null = null;
  let length = 0;
  for (let units = Math.round(planned * EIGHTHS); units >= Math.round(Math.max(cooktopWidth, 9) * EIGHTHS); units -= 1) {
    const candidate = units / EIGHTHS;
    const sides = exactIslandFill(candidate - cooktopWidth, widths);
    if (!sides) continue;
    const backRun = backToBack ? exactIslandFill(candidate, widths) : [];
    if (!backRun) continue;
    front = sides;
    back = backRun;
    length = candidate;
    break;
  }
  if (!front || length <= 0) {
    notes.push("Island: the selected line has no kitchen base cabinets that fit the island, so no island cabinets were placed. Vanities are never used in an island.");
    return { zone: { ...plan.zone }, cabinets: [], notes, refusedVanityCodes, furniture: [] };
  }
  if (Math.abs(length - planned) > 0.01) {
    notes.push("Island: shortened from " + planned + " in to " + length + " in so the kitchen bases fill it exactly, with no filler and no blank spot.");
  }
  const zone: IslandZone = { ...plan.zone, x: plan.zone.x + (planned - length) / 2, width: length };

  const seatRow = (row: AutoDesignIslandPoolRow, width: number, face: IslandRunFace, offset: number): PlacedCabinet => {
    const base = {
      ...row,
      uid: input.makeUid(),
      x: zone.x,
      y: zone.y,
      rotation: 0,
      width,
      depth: Number(row.depth) || ISLAND_BASE_DEPTH_IN,
      height: Number(row.height) || 34.5,
      placement: "base",
      // An island cabinet belongs to its island face (islandFace/islandOffset),
      // not to a wall run. Stamping wallId "top" + wallOffset 0 made the overlap
      // cleanup read it as sitting at the start of the back wall, so every island
      // cabinet was deleted right after the build and only the outline stayed.
      mountBottom: 0,
    } as unknown as PlacedCabinet;
    return islandFacePlacement(base, zone, face, offset);
  };

  const cabinets: PlacedCabinet[] = [];
  // Single-sided: cabinets on the BACK face so the doors face the sink wall and
  // the open front side becomes the seating side (Tom, Dec 19 2026).
  const workingFace: IslandRunFace = backToBack ? "front" : "back";
  const seatFace = (run: readonly number[], face: IslandRunFace) => {
    let offset = 0;
    for (const width of run) {
      const row = pickKitchenIslandBase(kitchenRows, width);
      // exactIslandFill only uses widths a kitchen row sells, so a row exists.
      if (row) cabinets.push(seatRow(row, width, face, offset));
      offset += width;
    }
  };

  if (cooktopPick) {
    const { left, right } = splitAroundCentre(front);
    seatFace(left, workingFace);
    const leftSum = left.reduce((sum, width) => sum + width, 0);
    const cooktopBase = seatRow(cooktopPick.row, cooktopWidth, workingFace, leftSum);
    if (!cooktopPick.dedicated) {
      cooktopBase.fieldModificationNote = cooktopPick.row.masterCode + " is used as the island cooktop base (this line sells no cooktop base); the counter is cut for the cooktop.";
    }
    cabinets.push(cooktopBase, islandCooktopFor(cooktopBase));
    let offset = leftSum + cooktopWidth;
    for (const width of right) {
      const row = pickKitchenIslandBase(kitchenRows, width);
      if (row) cabinets.push(seatRow(row, width, workingFace, offset));
      offset += width;
    }
    notes.push("Island cooktop: " + cooktopPick.row.masterCode + " is the cooktop base, centred on the island with cabinets on both sides and no filler beside it. Ventilation is a downdraft or an island hood on the material list.");
  } else {
    seatFace([...front].sort((a, b) => a - b), workingFace);
  }
  if (backToBack && back) seatFace([...back].sort((a, b) => a - b), "back");
  if (refusedVanityCodes.length) {
    notes.push("Island: kitchen base cabinets only; vanity rows (" + refusedVanityCodes.slice(0, 6).join(", ") + (refusedVanityCodes.length > 6 ? ", ..." : "") + ") are never used in an island.");
  }
  let seatingZone = zone;
  let furniture: PlacedFurniture[] = [];
  if (!backToBack) {
    seatingZone = islandWithFaceSeatingOverhang(zone, cabinets, "front", AUTO_DESIGN_ISLAND_SEATING_OVERHANG_IN);
    furniture = autoDesignIslandStools(zone, cabinets, input.makeUid);
    notes.push(
      "Island seating: the base cabinets sit on the back face with their doors toward the sink wall, and the counter runs "
      + AUTO_DESIGN_ISLAND_SEATING_OVERHANG_IN + " in past the cabinets on the open front side for "
      + furniture.length + (furniture.length === 1 ? " bar stool." : " bar stools."),
    );
  }
  return { zone: seatingZone, cabinets, notes, refusedVanityCodes, furniture };
}

/**
 * Bar stools centred along the open front (seating) side of a single-sided
 * island, tucked under the 12 in overhang the way the peninsula stools are.
 * No stool sits directly in front of an island cooktop.
 */
export function autoDesignIslandStools(
  zone: Pick<IslandZone, "x" | "y" | "width" | "depth">,
  cabinets: readonly PlacedCabinet[],
  makeUid: () => string,
): PlacedFurniture[] {
  const length = zone.width;
  const count = Math.max(1, Math.floor(length / AUTO_DESIGN_ISLAND_STOOL_SPACING_IN));
  const spacing = count > 1 ? Math.min(AUTO_DESIGN_ISLAND_STOOL_SPACING_IN, (length - 12) / (count - 1)) : 0;
  const first = (length - spacing * (count - 1)) / 2;
  const cooktops = cabinets.filter((cabinet) => cabinet.masterCode === "COOKTOP");
  const blocked = (along: number) => cooktops.some((top) => {
    const start = top.x - zone.x;
    return along >= start - 1 && along <= start + Number(top.width) + 1;
  });
  // Same tuck as the peninsula: the stool centre sits half a stool inside the overhang edge.
  const stoolOut = zone.depth + AUTO_DESIGN_ISLAND_SEATING_OVERHANG_IN - ISLAND_STOOL_DIAMETER_IN / 2;
  const stools: PlacedFurniture[] = [];
  for (let index = 0; index < count; index += 1) {
    const along = first + spacing * index;
    if (blocked(along)) continue;
    stools.push({
      uid: AUTO_DESIGN_ISLAND_STOOL_UID_PREFIX + makeUid(),
      defId: "stool-bar",
      x: zone.x + along - ISLAND_STOOL_DIAMETER_IN / 2,
      y: zone.y + stoolOut - ISLAND_STOOL_DIAMETER_IN / 2,
      rotation: 0,
    });
  }
  return stools;
}

/** The cooktop in the island counter, on its own base (same uid convention as the range-top picker). */
function islandCooktopFor(base: PlacedCabinet): PlacedCabinet {
  return {
    uid: base.uid + ":cooktop",
    cabinetId: 0,
    masterCode: "COOKTOP",
    description: "Cooktop (island)",
    category: "Appliance",
    subCategory: "Cooktop",
    placement: "appliance",
    applianceRole: "countertop-opening",
    applianceProductId: null,
    // No catalog code: the cooktop is design context, never a cart line.
    applianceCatalogCode: null,
    applianceCatalogName: "Cooktop",
    applianceCatalogPrice: null,
    x: base.x,
    y: base.y,
    width: base.width,
    depth: base.depth,
    height: STD.COUNTERTOP_THICKNESS,
    mountBottom: STD.COUNTERTOP_HEIGHT - STD.COUNTERTOP_THICKNESS,
    rotation: base.rotation,
    islandFace: base.islandFace,
    islandOffset: base.islandOffset,
  } as PlacedCabinet;
}

/** One plan wall line, in inches, for the aisle check. */
export type AutoDesignIslandSegment = { x1: number; y1: number; x2: number; y2: number };

function distanceToRect(px: number, py: number, rect: { x: number; y: number; width: number; depth: number }): number {
  const dx = Math.max(rect.x - px, 0, px - (rect.x + rect.width));
  const dy = Math.max(rect.y - py, 0, py - (rect.y + rect.depth));
  return Math.hypot(dx, dy);
}

/**
 * Shortest distance from an island footprint to any perimeter wall line. A 45°
 * wall is a real edge, so measuring the aisle to the room's bounding box would
 * put a box right up against the diagonal (Tom, Nov 29 2026).
 */
export function islandClearanceToWalls(
  zone: Pick<AutoDesignIslandZone, "x" | "y" | "width" | "depth">,
  segments: readonly AutoDesignIslandSegment[],
  sampleIn = 6,
): number {
  if (!segments.length) return Number.POSITIVE_INFINITY;
  let nearest = Number.POSITIVE_INFINITY;
  for (const segment of segments) {
    const length = Math.hypot(segment.x2 - segment.x1, segment.y2 - segment.y1);
    const steps = Math.max(1, Math.ceil(length / Math.max(1, sampleIn)));
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      const px = segment.x1 + (segment.x2 - segment.x1) * t;
      const py = segment.y1 + (segment.y2 - segment.y1) * t;
      nearest = Math.min(nearest, distanceToRect(px, py, zone));
    }
  }
  return nearest;
}
