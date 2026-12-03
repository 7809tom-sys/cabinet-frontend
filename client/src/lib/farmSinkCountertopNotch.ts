/**
 * Apron-front (farm) sink countertop.
 *
 * The counter covers the left, right, and back rims. It does not cross the
 * front: a notch the full width of the apron opens the slab from the apron
 * wall out through the finished front edge, so the side returns stop at the
 * apron. A separate hole opens the bowls. Undermount, drop-in, and vanity
 * sinks are left whole.
 */
import { FARMHOUSE_SINK_APRON_WALL_IN } from "@/lib/farmhouseSinkBaseFace";

export type ApronNotchPoint = { x: number; y: number };

export type ApronNotchSink = {
  type?: string | null;
  apronFront?: boolean | null;
  x: number;
  y: number;
  width: number;
  depth: number;
  wallSide?: string | null;
  /** Bowl size along the sink's width, before a left/right plan swap. */
  bowlWidth?: number | null;
  /** Bowl size along the sink's depth, before a left/right plan swap. */
  bowlDepth?: number | null;
  bowlDepths?: readonly number[] | null;
  bowlCount?: number | null;
  bowlWidths?: readonly number[] | null;
  /** Sink width before a left/right plan swap. */
  sourceWidth?: number | null;
  /** Sink depth before a left/right plan swap. The into-the-room span. */
  sourceDepth?: number | null;
};

export type ApronNotchSurface = {
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation?: number;
  polygon?: ApronNotchPoint[];
  areaInches?: number;
  linearInches?: number;
  raisedBar?: boolean;
  kind?: string;
  peninsulaRunId?: string;
  /** Bowl openings, in the same local inches as `polygon`. The outer outline stays. */
  holes?: ApronNotchPoint[][];
};

type Rect = { x: number; y: number; width: number; depth: number };

const EPS = 1e-4;
/** How far the counter crosses the bowl edge on the left, right, and back. */
export const FARM_COUNTER_REVEAL_IN = 0.75;
export function isApronFrontSink(sink: ApronNotchSink): boolean {
  return sink.apronFront === true || sink.type === "farmhouse";
}

/** Distance from the sink's room-facing face back to the bowl, in inches. */
export function apronFrontRimDepthIn(sink: ApronNotchSink): number {
  const intoRoom = sink.wallSide === "left" || sink.wallSide === "right" ? sink.width : sink.depth;
  if (!(intoRoom > EPS)) return 0;
  const sourceDepth = sink.sourceDepth ?? intoRoom;
  const bowl = sink.bowlDepth ?? Math.max(0, sourceDepth - 3);
  const bowlIntoRoom = Math.min(intoRoom, Math.max(0, bowl));
  return Math.max(0, (intoRoom - bowlIntoRoom) / 2);
}

/**
 * The bowl opening cut in the slab. It is smaller than the sink on every side,
 * including the front, so the rim stays under the counter. It does not reach
 * the sink's outside face and it does not cut the slab's front edge.
 */
export function farmCounterOpening(sink: ApronNotchSink): {
  holeLateralIn: number;
  holeIntoRoomIn: number;
  sideOverlapIn: number;
  backOverlapIn: number;
  frontOverlapIn: number;
} | null {
  if (!isApronFrontSink(sink)) return null;
  const side = sink.wallSide ?? "top";
  const lateral = side === "left" || side === "right" ? sink.depth : sink.width;
  const intoRoom = side === "left" || side === "right" ? sink.width : sink.depth;
  const sourceLateral = sink.sourceWidth ?? lateral;
  const sourceInto = sink.sourceDepth ?? intoRoom;
  const oneBowl = Math.min(lateral, Math.max(0, sink.bowlWidth ?? sourceLateral - 3));
  const listed = sink.bowlWidths?.filter((width) => width > 0) ?? [];
  const combined = listed.length >= 2
    ? listed.reduce((sum, width) => sum + width, 0)
    : (sink.bowlCount ?? 1) >= 2
      ? oneBowl * 2
      : oneBowl;
  const bowlLateral = Math.min(lateral, Math.max(0, combined));
  const listedDepths = sink.bowlDepths?.filter((depth) => depth > 0) ?? [];
  const bowlInto = Math.min(intoRoom, Math.max(0, listedDepths.length ? Math.max(...listedDepths) : (sink.bowlDepth ?? sourceInto - 3)));
  const reveal = FARM_COUNTER_REVEAL_IN;
  const sideOverlapIn = (lateral - bowlLateral) / 2 + reveal;
  const backOverlapIn = (intoRoom - bowlInto) / 2 + reveal;
  const frontOverlapIn = (intoRoom - bowlInto) / 2 + reveal;
  return {
    holeLateralIn: Math.max(0, lateral - sideOverlapIn * 2),
    holeIntoRoomIn: Math.max(0, intoRoom - backOverlapIn - frontOverlapIn),
    sideOverlapIn,
    backOverlapIn,
    frontOverlapIn,
  };
}

/** How far the U continues past the sink face so it clears the 1.5" counter edge. */
const NOTCH_PAST_APRON_IN = 2.5;
/** The side returns sit this far onto each side rim. The front stays open. */
export const FARM_SINK_RIM_OVERHANG_IN = 0.5;

/**
 * Open-front U. The inner edges are the sink's side walls, straight from the
 * back faucet strip through the counter's front edge. No side return turns
 * inward over the apron.
 */
export function apronFrontNotchRect(sink: ApronNotchSink): Rect | null {
  if (!isApronFrontSink(sink)) return null;
  if (!(sink.width > EPS) || !(sink.depth > EPS)) return null;
  const opening = farmCounterOpening(sink);
  if (!opening) return null;
  const past = NOTCH_PAST_APRON_IN;
  const side = sink.wallSide ?? "top";
  const lateral = side === "left" || side === "right" ? sink.depth : sink.width;
  const intoRoom = side === "left" || side === "right" ? sink.width : sink.depth;
  const back = Math.min(opening.backOverlapIn, Math.max(0, intoRoom - 1));
  const openInto = Math.max(0, intoRoom - back) + past;
  const overhang = Math.min(FARM_SINK_RIM_OVERHANG_IN, Math.max(0, lateral / 4));
  switch (side) {
    case "bottom":
      return { x: sink.x + overhang, y: sink.y - past, width: Math.max(1, sink.width - overhang * 2), depth: openInto };
    case "left":
      return { x: sink.x + back, y: sink.y + overhang, width: openInto, depth: Math.max(1, sink.depth - overhang * 2) };
    case "right":
      return { x: sink.x - past, y: sink.y + overhang, width: openInto, depth: Math.max(1, sink.depth - overhang * 2) };
    case "top":
    default:
      return { x: sink.x + overhang, y: sink.y + back, width: Math.max(1, sink.width - overhang * 2), depth: openInto };
  }
}

/** Bowl opening behind the apron wall. The front rim stays covered up to the apron. */
export function apronBowlHoleRect(sink: ApronNotchSink): Rect | null {
  if (!isApronFrontSink(sink)) return null;
  const opening = farmCounterOpening(sink);
  if (!opening || !(opening.holeLateralIn > EPS)) return null;
  const side = sink.wallSide ?? "top";
  const lateral = side === "left" || side === "right" ? sink.depth : sink.width;
  const intoRoom = side === "left" || side === "right" ? sink.width : sink.depth;
  const frontCover = Math.max(opening.frontOverlapIn, FARMHOUSE_SINK_APRON_WALL_IN + 0.05);
  const holeInto = Math.max(0, intoRoom - opening.backOverlapIn - frontCover);
  if (!(holeInto > EPS)) return null;
  const sideInset = (lateral - opening.holeLateralIn) / 2;
  switch (side) {
    case "bottom":
      return { x: sink.x + sideInset, y: sink.y + frontCover, width: opening.holeLateralIn, depth: holeInto };
    case "left":
      return { x: sink.x + opening.backOverlapIn, y: sink.y + sideInset, width: holeInto, depth: opening.holeLateralIn };
    case "right":
      return { x: sink.x + frontCover, y: sink.y + sideInset, width: holeInto, depth: opening.holeLateralIn };
    case "top":
    default:
      return { x: sink.x + sideInset, y: sink.y + opening.backOverlapIn, width: opening.holeLateralIn, depth: holeInto };
  }
}

function polygonArea(points: readonly ApronNotchPoint[]): number {
  if (points.length < 3) return 0;
  const signed = points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length]!;
    return sum + point.x * next.y - next.x * point.y;
  }, 0) / 2;
  return Math.abs(signed);
}

function surfaceWorldPolygon(surface: ApronNotchSurface): ApronNotchPoint[] {
  const local = surface.polygon?.length
    ? surface.polygon
    : [
      { x: 0, y: 0 },
      { x: surface.width, y: 0 },
      { x: surface.width, y: surface.depth },
      { x: 0, y: surface.depth },
    ];
  const radians = ((surface.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const centerX = surface.x + surface.width / 2;
  const centerY = surface.y + surface.depth / 2;
  return local.map((point) => {
    const localX = point.x - surface.width / 2;
    const localY = point.y - surface.depth / 2;
    return {
      x: centerX + localX * cos - localY * sin,
      y: centerY + localX * sin + localY * cos,
    };
  });
}

function worldToLocal(surface: ApronNotchSurface, point: ApronNotchPoint): ApronNotchPoint {
  const radians = ((surface.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const centerX = surface.x + surface.width / 2;
  const centerY = surface.y + surface.depth / 2;
  const dx = point.x - centerX;
  const dy = point.y - centerY;
  return {
    x: dx * cos + dy * sin + surface.width / 2,
    y: -dx * sin + dy * cos + surface.depth / 2,
  };
}

function strictlyInside(point: ApronNotchPoint, rect: Rect): boolean {
  return point.x > rect.x + EPS
    && point.x < rect.x + rect.width - EPS
    && point.y > rect.y + EPS
    && point.y < rect.y + rect.depth - EPS;
}

function segmentHit(a: ApronNotchPoint, b: ApronNotchPoint, c: ApronNotchPoint, d: ApronNotchPoint): { t: number; point: ApronNotchPoint } | null {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-12) return null;
  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const t = (qpx * sy - qpy * sx) / den;
  const u = (qpx * ry - qpy * rx) / den;
  if (t <= EPS || t >= 1 - EPS || u < -EPS || u > 1 + EPS) return null;
  return { t, point: { x: a.x + t * rx, y: a.y + t * ry } };
}

function insertRectCrossings(polygon: ApronNotchPoint[], rect: Rect): ApronNotchPoint[] {
  const x0 = rect.x;
  const y0 = rect.y;
  const x1 = rect.x + rect.width;
  const y1 = rect.y + rect.depth;
  const edges: [ApronNotchPoint, ApronNotchPoint][] = [
    [{ x: x0, y: y0 }, { x: x1, y: y0 }],
    [{ x: x1, y: y0 }, { x: x1, y: y1 }],
    [{ x: x1, y: y1 }, { x: x0, y: y1 }],
    [{ x: x0, y: y1 }, { x: x0, y: y0 }],
  ];
  const out: ApronNotchPoint[] = [];
  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index]!;
    const end = polygon[(index + 1) % polygon.length]!;
    out.push(start);
    const hits = edges
      .map((edge) => segmentHit(start, end, edge[0], edge[1]))
      .filter((hit): hit is { t: number; point: ApronNotchPoint } => hit != null)
      .sort((left, right) => left.t - right.t);
    let previousT = 0;
    for (const hit of hits) {
      if (hit.t - previousT <= EPS) continue;
      previousT = hit.t;
      out.push(hit.point);
    }
  }
  return out;
}

function pointInPolygon(point: ApronNotchPoint, polygon: readonly ApronNotchPoint[]): boolean {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const a = polygon[index]!;
    const b = polygon[previous]!;
    const crosses = (a.y > point.y) !== (b.y > point.y)
      && point.x < ((b.x - a.x) * (point.y - a.y)) / ((b.y - a.y) || 1e-12) + a.x;
    if (crosses) inside = !inside;
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const distance = Math.abs((point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x)) / length;
    const along = ((point.x - a.x) * (b.x - a.x) + (point.y - a.y) * (b.y - a.y)) / (length * length);
    if (distance <= 0.02 && along >= -0.01 && along <= 1.01) return true;
  }
  return inside;
}

function rectEdgeIndex(point: ApronNotchPoint, rect: Rect): number {
  const x0 = rect.x;
  const y0 = rect.y;
  const x1 = rect.x + rect.width;
  const y1 = rect.y + rect.depth;
  const onLeft = Math.abs(point.x - x0) <= 0.02;
  const onRight = Math.abs(point.x - x1) <= 0.02;
  const onBottom = Math.abs(point.y - y0) <= 0.02;
  const onTop = Math.abs(point.y - y1) <= 0.02;
  if (onLeft && !onTop && !onBottom) return 0;
  if (onTop && !onLeft && !onRight) return 1;
  if (onRight && !onTop && !onBottom) return 2;
  if (onBottom && !onLeft && !onRight) return 3;
  if (onLeft && onBottom) return 3;
  if (onLeft && onTop) return 0;
  if (onRight && onTop) return 1;
  if (onRight && onBottom) return 2;
  return 0;
}

/** Corners crossed walking the rectangle boundary from `entry` to `exit`. */
function boundaryCorners(entry: ApronNotchPoint, exit: ApronNotchPoint, rect: Rect, direction: 1 | -1): ApronNotchPoint[] {
  const x0 = rect.x;
  const y0 = rect.y;
  const x1 = rect.x + rect.width;
  const y1 = rect.y + rect.depth;
  const endCorner = [
    { x: x0, y: y1 },
    { x: x1, y: y1 },
    { x: x1, y: y0 },
    { x: x0, y: y0 },
  ];
  let edge = rectEdgeIndex(entry, rect);
  const target = rectEdgeIndex(exit, rect);
  if (edge === target) return [];
  const corners: ApronNotchPoint[] = [];
  for (let guard = 0; guard < 4 && edge !== target; guard += 1) {
    const cornerIndex = direction === 1 ? edge : (edge + 3) % 4;
    corners.push(endCorner[cornerIndex]!);
    edge = (edge + direction + 4) % 4;
  }
  return corners;
}

function bridge(entry: ApronNotchPoint, exit: ApronNotchPoint, rect: Rect, container: readonly ApronNotchPoint[]): ApronNotchPoint[] {
  const clockwise = boundaryCorners(entry, exit, rect, 1);
  const counter = boundaryCorners(entry, exit, rect, -1);
  const fits = (points: ApronNotchPoint[]) => points.every((point) => pointInPolygon(point, container));
  const clockwiseFits = fits(clockwise);
  const counterFits = fits(counter);
  if (clockwiseFits && !counterFits) return clockwise;
  if (counterFits && !clockwiseFits) return counter;
  return clockwise.length <= counter.length ? clockwise : counter;
}

function dedupe(points: ApronNotchPoint[]): ApronNotchPoint[] {
  const out: ApronNotchPoint[] = [];
  for (const point of points) {
    const previous = out[out.length - 1];
    if (previous && Math.hypot(previous.x - point.x, previous.y - point.y) <= 0.02) continue;
    out.push(point);
  }
  if (out.length > 1) {
    const first = out[0]!;
    const last = out[out.length - 1]!;
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 0.02) out.pop();
  }
  return out;
}

/** Remove one axis-aligned bite from a simple polygon. The bite must meet the outline. */
export function subtractRectFromPolygon(polygon: ApronNotchPoint[], rect: Rect): ApronNotchPoint[] {
  if (polygon.length < 3 || rect.width <= EPS || rect.depth <= EPS) return polygon;
  const split = insertRectCrossings(polygon, rect);
  const inside = split.map((point) => strictlyInside(point, rect));
  if (!inside.some(Boolean)) {
    const crosses = split.some((point, index) => strictlyInside({
      x: (point.x + split[(index + 1) % split.length]!.x) / 2,
      y: (point.y + split[(index + 1) % split.length]!.y) / 2,
    }, rect));
    if (!crosses) return polygon;
  }
  const result: ApronNotchPoint[] = [];
  const count = split.length;
  for (let index = 0; index < count; index += 1) {
    const current = split[index]!;
    const next = split[(index + 1) % count]!;
    const midpoint = { x: (current.x + next.x) / 2, y: (current.y + next.y) / 2 };
    if (!inside[index]) result.push(current);
    if (!strictlyInside(midpoint, rect)) continue;
    let exit = (index + 1) % count;
    let guard = 0;
    while (guard < count && (inside[exit] || strictlyInside({
      x: (split[exit]!.x + split[(exit + 1) % count]!.x) / 2,
      y: (split[exit]!.y + split[(exit + 1) % count]!.y) / 2,
    }, rect))) {
      exit = (exit + 1) % count;
      guard += 1;
      if (exit === index) return [];
    }
    result.push(...bridge(current, split[exit]!, rect, polygon));
    const steps = (exit - index + count) % count;
    index += Math.max(0, steps - 1);
  }
  const cleaned = dedupe(result);
  return cleaned.length >= 3 ? cleaned : polygon;
}

function rectInsideSurface(surface: ApronNotchSurface, rect: Rect): boolean {
  const outline = surfaceWorldPolygon(surface);
  const samples = [
    { x: rect.x + rect.width / 2, y: rect.y + rect.depth / 2 },
    { x: rect.x + Math.min(0.2, rect.width / 4), y: rect.y + Math.min(0.2, rect.depth / 4) },
    { x: rect.x + rect.width - Math.min(0.2, rect.width / 4), y: rect.y + rect.depth - Math.min(0.2, rect.depth / 4) },
  ];
  return samples.every((sample) => pointInPolygon(sample, outline));
}

function rectLocalHole(surface: ApronNotchSurface, rect: Rect): ApronNotchPoint[] {
  const world = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x + rect.width, y: rect.y + rect.depth },
    { x: rect.x, y: rect.y + rect.depth },
  ];
  // Opposite winding from the outer slab so the extrusion treats this as a hole.
  return world.map((point) => worldToLocal(surface, point)).reverse();
}

function cutFrontNotch<T extends ApronNotchSurface>(surface: T, notches: readonly Rect[]): T {
  let world = surfaceWorldPolygon(surface);
  const before = polygonArea(world);
  for (const notch of notches) world = subtractRectFromPolygon(world, notch);
  const after = polygonArea(world);
  if (after <= EPS || Math.abs(before - after) <= 0.05) return surface;
  return {
    ...surface,
    polygon: world.map((point) => worldToLocal(surface, point)),
    areaInches: after,
  };
}

/**
 * Open the front of each slab across the apron, and open the bowls behind it.
 * The side and back rims stay covered. Surfaces that miss a farm sink are unchanged.
 */
export function applyApronFrontCountertopNotches<T extends ApronNotchSurface>(
  surfaces: readonly T[],
  sinks: readonly ApronNotchSink[],
): T[] {
  const notches = sinks.map(apronFrontNotchRect).filter((notch): notch is Rect => notch != null);
  if (notches.length === 0) return [...surfaces];
  return surfaces.map((surface) => {
    if (surface.raisedBar) return surface;
    if (!(surface.width > EPS) || !(surface.depth > EPS)) return surface;
    return cutFrontNotch(surface, notches);
  });
}

export function apronFrontRemovedArea(surfaces: readonly ApronNotchSurface[], sinks: readonly ApronNotchSink[]): {
  straight: number;
  peninsula: number;
  island: number;
} {
  const removed = { straight: 0, peninsula: 0, island: 0 };
  if (!sinks.some(isApronFrontSink)) return removed;
  for (const surface of surfaces) {
    if (surface.raisedBar) continue;
    const before = surface.areaInches ?? surface.width * surface.depth;
    const after = applyApronFrontCountertopNotches([surface], sinks)
      .reduce((sum, piece) => sum + (piece.areaInches ?? piece.width * piece.depth), 0);
    const delta = Math.max(0, before - after);
    if (surface.kind === "island") removed.island += delta;
    else if (surface.peninsulaRunId) removed.peninsula += delta;
    else removed.straight += delta;
  }
  return removed;
}

/** Drop `gaps` out of each run. A gap that only trims an end shortens that piece. */
export function subtractRunIntervals(
  runs: readonly { start: number; end: number }[],
  gaps: readonly { start: number; end: number }[],
): { start: number; end: number }[] {
  let pieces = runs.map((run) => ({ start: run.start, end: run.end }));
  for (const gap of gaps) {
    const next: { start: number; end: number }[] = [];
    for (const piece of pieces) {
      if (gap.end <= piece.start + 0.05 || gap.start >= piece.end - 0.05) {
        next.push(piece);
        continue;
      }
      if (gap.start > piece.start + 0.05) next.push({ start: piece.start, end: Math.min(gap.start, piece.end) });
      if (gap.end < piece.end - 0.05) next.push({ start: Math.max(gap.end, piece.start), end: piece.end });
    }
    pieces = next;
  }
  return pieces.filter((piece) => piece.end - piece.start > 0.25);
}
