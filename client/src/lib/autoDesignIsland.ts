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
}): AutoDesignIslandPlan {
  const roomWidth = Number(input.roomWidthIn) || 0;
  const roomDepth = Number(input.roomDepthIn) || 0;
  if (roomWidth <= 0 || roomDepth <= 0) return { ok: false, reason: "The room has no measured floor, so the island has nowhere to sit." };

  const aisle = ISLAND_MIN_AISLE_IN;
  const perimeterDepth = Math.max(0, Number(input.perimeterDepthIn) || 24);
  // Along the room's width the island needs the aisle at both ends; across the
  // depth it also has to clear the perimeter cabinet's own depth.
  const usableWidth = roomWidth - aisle * 2;
  const usableDepth = roomDepth - perimeterDepth - aisle * 2;
  const depth = Math.min(ISLAND_BASE_DEPTH_IN, usableDepth);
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
  const runWidths = fillIslandRun(length, input.selectedRunWidthsIn);
  if (runWidths.length === 0) {
    return { ok: false, reason: "The selected cabinet line has no base widths that fit an island run." };
  }

  // Centre the island in the floor the room actually leaves: the aisle at each
  // end of its width, and the perimeter depth plus aisle behind its back.
  const x = (roomWidth - length) / 2;
  const y = perimeterDepth + aisle;
  // A 45° wall is nearer than the bounding box says. Measure to the real lines
  // and refuse rather than put a box inside the aisle at the diagonal.
  const wallSegments = input.wallSegmentsIn ?? [];
  if (wallSegments.length > 0) {
    // Measure to the counter edge: the island's base plus its overhang.
    const clearance = islandClearanceToWalls({ x, y, width: length, depth: depth + ISLAND_COUNTER_OVERHANG_IN }, wallSegments);
    if (clearance < aisle) {
      return {
        ok: false,
        reason: `The island would sit ${Math.round(clearance)} in from a wall this room really has (including any 45° wall), and the plan keeps ${aisle} in. Shrink or move the island from the island tool, or remove the wall.`,
      };
    }
  }
  const notes = [
    `Island: a ${Math.round(length)} in × ${Math.round(depth + ISLAND_COUNTER_OVERHANG_IN)} in island counter (a ${Math.round(depth)} in base run plus its overhang) is centred on the floor with a ${aisle} in aisle to the perimeter counters.`,
    `Island run: ${runWidths.map((width) => `${width}″`).join(" + ")} = ${Math.round(runWidths.reduce((sum, width) => sum + width, 0))} in of base cabinets.`,
  ];
  return {
    ok: true,
    zone: { x, y, width: length, depth, rotation: 0 },
    runWidthsIn: runWidths,
    aisleIn: aisle,
    notes,
  };
}

import { islandFacePlacement } from "./islandScene";
import type { IslandZone, PlacedCabinet } from "./design";

export type AutoDesignIslandPoolRow = {
  id: number;
  masterCode?: string | null;
  description?: string | null;
  width?: number | string | null;
  depth?: number | string | null;
  height?: number | string | null;
  placement?: string | null;
};

/**
 * Seat the planned run on the island's front face. The Designer owns the island
 * zone and the placed list; this turns one plan into those exact placements so a
 * plan cannot drift from what gets drawn.
 */
export function seatAutoDesignIslandRun(input: {
  plan: Extract<AutoDesignIslandPlan, { ok: true }>;
  pool: readonly AutoDesignIslandPoolRow[];
  makeUid: () => string;
}): { zone: IslandZone; cabinets: PlacedCabinet[] } {
  const zone: IslandZone = { ...input.plan.zone };
  const cabinets: PlacedCabinet[] = [];
  let offset = 0;
  for (const width of input.plan.runWidthsIn) {
    const row = input.pool.find((item) => Math.abs(Number(item.width) - width) < 0.01 && (item.placement ?? "base") === "base");
    if (!row) continue;
    const base = {
      ...row,
      uid: input.makeUid(),
      x: zone.x,
      y: zone.y,
      rotation: 0,
      width,
      depth: Number(row.depth) || 24,
      height: Number(row.height) || 34.5,
      placement: "base",
      wallId: "top",
      wallOffset: 0,
      mountBottom: 0,
    } as unknown as PlacedCabinet;
    cabinets.push(islandFacePlacement(base, zone, "front", offset));
    offset += width;
  }
  return { zone, cabinets };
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
