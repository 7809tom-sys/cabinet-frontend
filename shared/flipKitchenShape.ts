/**
 * Flip My Kitchen shape and wall-to-wall corner joints.
 *
 * The backend does not yet store kitchen shape or corner mapping, so the
 * customer UI keeps these on the project locally and infers defaults from
 * wall types.
 */

import {
  defaultFlipWallLabel,
  normalizeFlipWallKind,
  type FlipWallKind,
} from "./flipMyKitchen";

export const FLIP_KITCHEN_SHAPES = ["l", "u", "galley", "one_wall", "continuous"] as const;
export type FlipKitchenShape = (typeof FLIP_KITCHEN_SHAPES)[number];

export const FLIP_KITCHEN_SHAPE_LABELS: Record<FlipKitchenShape, string> = {
  l: "L-Shaped",
  u: "U-Shaped",
  galley: "Galley",
  one_wall: "One-Wall",
  continuous: "Continuous / Multi-Angle",
};

export const FLIP_JOINT_ANGLES = [90, 45, 135, "standalone"] as const;
export type FlipJointAngle = (typeof FLIP_JOINT_ANGLES)[number];

export const FLIP_JOINT_ANGLE_LABELS: Record<string, string> = {
  "90": "90°",
  "45": "45°",
  "135": "135°",
  standalone: "Standalone / Not connected",
};

export type FlipShapeWall = {
  id: number;
  label: string;
  kind: FlipWallKind | string;
};

export type FlipVisionAdjacentWallHint = {
  side?: string | null;
  cornerAngleDeg?: number | null;
  label?: string | null;
};

export type FlipVisionCornerHint = {
  wallId: number;
  cornerAngleDeg?: number | null;
  adjacentWalls?: readonly FlipVisionAdjacentWallHint[] | null;
};

export type FlipWallJoint = {
  fromWallId: number;
  fromEnd: "left" | "right";
  toWallId: number | null;
  toEnd: "left" | "right" | null;
  angle: FlipJointAngle;
};

export type FlipKitchenShapeState = {
  shape: FlipKitchenShape | null;
  joints: FlipWallJoint[];
  jointsCustomized: boolean;
};

export function isFlipKitchenShape(value: unknown): value is FlipKitchenShape {
  return typeof value === "string" && (FLIP_KITCHEN_SHAPES as readonly string[]).includes(value);
}

export function isFlipJointAngle(value: unknown): value is FlipJointAngle {
  return value === 90 || value === 45 || value === 135 || value === "standalone";
}

function wallKind(wall: FlipShapeWall): FlipWallKind {
  return normalizeFlipWallKind(wall.kind, wall.label);
}

export function isFlipIslandWall(wall: FlipShapeWall): boolean {
  return wallKind(wall) === "island";
}

export function flipPerimeterWalls<T extends FlipShapeWall>(walls: readonly T[]): T[] {
  return walls.filter((wall) => !isFlipIslandWall(wall));
}

export function suggestedFlipWallsForShape(
  shape: FlipKitchenShape,
  existingCount = 0,
): Array<{ kind: FlipWallKind; label: string }> {
  if (shape === "l") {
    return [
      { kind: "back", label: "Back Wall" },
      { kind: "right", label: "Right Wall" },
    ];
  }
  if (shape === "u") {
    return [
      { kind: "left", label: "Left Wall" },
      { kind: "back", label: "Back Wall" },
      { kind: "right", label: "Right Wall" },
    ];
  }
  if (shape === "galley") {
    return [
      { kind: "back", label: "Back Wall" },
      { kind: "front", label: "Front Sink Wall" },
    ];
  }
  if (shape === "one_wall") {
    return [{ kind: "back", label: "Back Wall" }];
  }
  const count = Math.max(3, existingCount || 3);
  return Array.from({ length: count }, (_, index) => ({
    kind: "other" as const,
    label: `Wall ${index + 1}`,
  }));
}

/** How many walls can have cabinets. An L has two, never three. Islands are extra. */
const SHAPE_WALL_LIMIT: Partial<Record<FlipKitchenShape, number>> = { one_wall: 1, l: 2, galley: 2, u: 3 };

export function flipShapeWallLimit(shape: FlipKitchenShape | null | undefined): number {
  return (shape && SHAPE_WALL_LIMIT[shape]) || Number.POSITIVE_INFINITY;
}

/** The walls this shape really has, plus islands. A wall with its own photo is kept before an empty one. */
export function flipWallsForShape<T extends FlipShapeWall>(
  shape: FlipKitchenShape | null | undefined,
  walls: readonly T[],
  hasPhoto: (wall: T) => boolean,
): T[] {
  const limit = flipShapeWallLimit(shape);
  const perimeter = flipPerimeterWalls(walls);
  if (perimeter.length <= limit) return [...walls];
  const rank = (wall: T) => (hasPhoto(wall) ? 2 : 0) + (wallKind(wall) !== "other" ? 1 : 0);
  const kept = new Set([...perimeter].sort((a, b) => rank(b) - rank(a)).slice(0, limit));
  return walls.filter((wall) => isFlipIslandWall(wall) || kept.has(wall));
}

const SERVER_SHAPE_NAMES: Partial<Record<FlipKitchenShape, string>> = { l: "l_shape", u: "u_shape" };

export function inferFlipKitchenShape(walls: readonly FlipShapeWall[]): FlipKitchenShape {
  const perimeter = flipPerimeterWalls(walls);
  const kinds = new Set(perimeter.map(wallKind));
  if (perimeter.length <= 1) return "one_wall";
  if (perimeter.length === 2 && kinds.has("back") && kinds.has("front")) return "galley";
  if (
    perimeter.length === 2 &&
    kinds.has("back") &&
    (kinds.has("left") || kinds.has("right"))
  ) {
    return "l";
  }
  if (kinds.has("left") && kinds.has("back") && kinds.has("right") && perimeter.length <= 4) {
    return "u";
  }
  if (perimeter.length >= 5 || perimeter.every((wall) => wallKind(wall) === "other")) {
    return "continuous";
  }
  if (perimeter.length === 2) return "l";
  if (perimeter.length === 3) return "u";
  return "continuous";
}

export function resolveFlipKitchenShape(
  picked: FlipKitchenShape | null | undefined,
  walls: readonly FlipShapeWall[],
): FlipKitchenShape {
  return picked && isFlipKitchenShape(picked) ? picked : inferFlipKitchenShape(walls);
}

/**
 * The shape as the photo reader knows it. A picked shape always counts. Without a
 * pick, the guess shown as chosen counts, unless it would cut off a wall that is there.
 */
export function flipShapeForDetection(
  picked: FlipKitchenShape | null | undefined,
  walls: readonly FlipShapeWall[],
): { kitchenShape?: string } {
  const guess = inferFlipKitchenShape(walls);
  const fits = flipPerimeterWalls(walls).length <= flipShapeWallLimit(guess);
  const shape = picked ?? (guess === "one_wall" ? null : fits ? guess : "continuous");
  return shape ? { kitchenShape: SERVER_SHAPE_NAMES[shape] ?? shape } : {};
}

function orderedPerimeterWalls(shape: FlipKitchenShape, walls: readonly FlipShapeWall[]): FlipShapeWall[] {
  const perimeter = flipPerimeterWalls(walls);
  if (shape === "u") {
    const left = perimeter.find((wall) => wallKind(wall) === "left");
    const back = perimeter.find((wall) => wallKind(wall) === "back");
    const right = perimeter.find((wall) => wallKind(wall) === "right");
    const ordered = [left, back, right].filter((wall): wall is FlipShapeWall => Boolean(wall));
    const rest = perimeter.filter((wall) => !ordered.includes(wall));
    return [...ordered, ...rest];
  }
  if (shape === "l") {
    const back = perimeter.find((wall) => wallKind(wall) === "back");
    const side =
      perimeter.find((wall) => wallKind(wall) === "right") ??
      perimeter.find((wall) => wallKind(wall) === "left");
    // Walls read left to right, so a left-hand L starts with its left wall.
    const pair = side && wallKind(side) === "left" ? [side, back] : [back, side];
    const ordered = pair.filter((wall): wall is FlipShapeWall => Boolean(wall));
    const rest = perimeter.filter((wall) => !ordered.includes(wall));
    return [...ordered, ...rest];
  }
  if (shape === "galley") {
    const back = perimeter.find((wall) => wallKind(wall) === "back");
    const front = perimeter.find((wall) => wallKind(wall) === "front");
    const ordered = [back, front].filter((wall): wall is FlipShapeWall => Boolean(wall));
    const rest = perimeter.filter((wall) => !ordered.includes(wall));
    return [...ordered, ...rest];
  }
  return perimeter;
}

function standaloneJoint(wallId: number): FlipWallJoint {
  return {
    fromWallId: wallId,
    fromEnd: "right",
    toWallId: null,
    toEnd: null,
    angle: "standalone",
  };
}

function connectedJoint(
  fromWallId: number,
  toWallId: number,
  angle: FlipJointAngle = 90,
  fromEnd: "left" | "right" = "right",
  toEnd: "left" | "right" = "left",
): FlipWallJoint {
  return {
    fromWallId,
    fromEnd,
    toWallId,
    toEnd,
    angle,
  };
}

function parseFlipVisionCornerAngle(value: unknown): number | null {
  if (value == null || value === "") return null;
  const angle = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(angle) || angle <= 0) return null;
  return angle;
}

/** Snap a vision-reported corner to the Flip joint angles the UI can store. */
export function snapFlipVisionCornerAngle(value: unknown): 45 | 90 | 135 | null {
  const angle = parseFlipVisionCornerAngle(value);
  if (angle == null) return null;
  const candidates: Array<45 | 90 | 135> = [45, 90, 135];
  let best: 45 | 90 | 135 = 90;
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    const delta = Math.abs(angle - candidate);
    if (delta < bestDelta) {
      best = candidate;
      bestDelta = delta;
    }
  }
  return best;
}

function wallLabelKey(label: string | null | undefined): string {
  return (label ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function wallNumberFromLabel(label: string): string | null {
  const match = label.match(/\bwall\s+(\d+)\b/);
  return match?.[1] ?? null;
}

function matchAdjacentWall(
  from: FlipShapeWall,
  adjacent: FlipVisionAdjacentWallHint,
  walls: readonly FlipShapeWall[],
  ordered: readonly FlipShapeWall[],
): FlipShapeWall | null {
  const others = walls.filter((wall) => wall.id !== from.id && !isFlipIslandWall(wall));
  const label = wallLabelKey(adjacent.label);
  if (label) {
    const byLabel = others.find((wall) => wallLabelKey(wall.label) === label);
    if (byLabel) return byLabel;
    const hintedNumber = wallNumberFromLabel(label);
    if (hintedNumber) {
      const byNumber = others.find((wall) => wallNumberFromLabel(wallLabelKey(wall.label)) === hintedNumber);
      if (byNumber) return byNumber;
    }
  }
  const side = adjacent.side?.trim().toLowerCase();
  if (side === "left" || side === "right") {
    const byKind = others.find((wall) => wallKind(wall) === side);
    if (byKind) return byKind;
    const index = ordered.findIndex((wall) => wall.id === from.id);
    if (index >= 0) {
      const neighbor = side === "right" ? ordered[index + 1] : ordered[index - 1];
      if (neighbor) return neighbor;
    }
  }
  // Descriptive vision labels such as "Wall with range" do not equal "Wall 1".
  // An L-shaped kitchen still has a single adjacent perimeter wall.
  if (others.length === 1) return others[0] ?? null;
  return null;
}

function applyVisionCornerHints(
  joints: FlipWallJoint[],
  walls: readonly FlipShapeWall[],
  ordered: readonly FlipShapeWall[],
  vision: readonly FlipVisionCornerHint[] | null | undefined,
): FlipWallJoint[] {
  if (!vision || vision.length === 0) return joints;
  const next = joints.map((joint) => ({ ...joint }));

  for (const hint of vision) {
    const from = walls.find((wall) => wall.id === hint.wallId);
    if (!from || isFlipIslandWall(from)) continue;
    const adjacentWalls = hint.adjacentWalls ?? [];
    let appliedAdjacent = false;

    for (const adjacent of adjacentWalls) {
      const angle =
        snapFlipVisionCornerAngle(adjacent.cornerAngleDeg) ?? snapFlipVisionCornerAngle(hint.cornerAngleDeg);
      const target = matchAdjacentWall(from, adjacent, walls, ordered);
      if (!target) continue;
      appliedAdjacent = true;
      const side = adjacent.side?.trim().toLowerCase();
      const fromEnd: "left" | "right" = side === "left" ? "left" : "right";
      const toEnd: "left" | "right" = fromEnd === "right" ? "left" : "right";
      const existing = next.find((joint) => joint.fromWallId === from.id);
      // Missing/unmatched angles keep the inferred 90° default instead of
      // snapping a null reading onto 45°.
      const nextAngle = angle ?? (existing && existing.angle !== "standalone" ? existing.angle : 90);
      const patched = connectedJoint(from.id, target.id, nextAngle, fromEnd, toEnd);
      if (existing) {
        existing.fromEnd = patched.fromEnd;
        existing.toWallId = patched.toWallId;
        existing.toEnd = patched.toEnd;
        existing.angle = patched.angle;
      } else {
        next.push(patched);
      }
    }

    if (!appliedAdjacent) {
      const angle = snapFlipVisionCornerAngle(hint.cornerAngleDeg);
      if (angle == null) continue;
      const existing = next.find((joint) => joint.fromWallId === from.id);
      if (existing && existing.angle !== "standalone" && existing.toWallId != null) {
        existing.angle = angle;
      }
    }
  }

  return next;
}

/** Default corner joints for the chosen shape. Island walls stay standalone. */
export function inferFlipWallJoints(
  shape: FlipKitchenShape,
  walls: readonly FlipShapeWall[],
  vision?: readonly FlipVisionCornerHint[] | null,
): FlipWallJoint[] {
  const joints: FlipWallJoint[] = [];
  const ordered = orderedPerimeterWalls(shape, walls);

  if (shape === "one_wall" || shape === "galley") {
    for (const wall of ordered) joints.push(standaloneJoint(wall.id));
  } else {
    for (let index = 0; index < ordered.length; index += 1) {
      const current = ordered[index]!;
      const next = ordered[index + 1];
      if (next) joints.push(connectedJoint(current.id, next.id, 90));
      else if (shape === "continuous" && ordered.length > 2 && index === ordered.length - 1) {
        joints.push(standaloneJoint(current.id));
      } else {
        joints.push(standaloneJoint(current.id));
      }
    }
  }

  for (const wall of walls) {
    if (isFlipIslandWall(wall)) joints.push(standaloneJoint(wall.id));
  }
  return applyVisionCornerHints(joints, walls, ordered, vision);
}

export function collectFlipVisionCornerHints(input: {
  walls: ReadonlyArray<{
    id: number;
    detection?: {
      cornerAngleDeg?: number | null;
      adjacentWalls?: readonly FlipVisionAdjacentWallHint[] | null;
    } | null;
  }>;
  detectedWallId?: number | null;
  adjacentWalls?: readonly FlipVisionAdjacentWallHint[] | null;
  cornerAngleDeg?: number | null;
}): FlipVisionCornerHint[] {
  const byId = new Map<number, FlipVisionCornerHint>();
  for (const wall of input.walls) {
    const adjacentWalls = wall.detection?.adjacentWalls;
    const cornerAngleDeg = wall.detection?.cornerAngleDeg;
    if ((adjacentWalls && adjacentWalls.length > 0) || cornerAngleDeg != null) {
      byId.set(wall.id, {
        wallId: wall.id,
        cornerAngleDeg: cornerAngleDeg ?? null,
        adjacentWalls: adjacentWalls ?? null,
      });
    }
  }
  if (input.detectedWallId != null && ((input.adjacentWalls && input.adjacentWalls.length > 0) || input.cornerAngleDeg != null)) {
    byId.set(input.detectedWallId, {
      wallId: input.detectedWallId,
      cornerAngleDeg: input.cornerAngleDeg ?? byId.get(input.detectedWallId)?.cornerAngleDeg ?? null,
      adjacentWalls: input.adjacentWalls ?? byId.get(input.detectedWallId)?.adjacentWalls ?? null,
    });
  }
  return Array.from(byId.values());
}

export function mergeFlipVisionCornerHints(
  saved: readonly FlipVisionCornerHint[] | null | undefined,
  incoming: readonly FlipVisionCornerHint[] | null | undefined,
): FlipVisionCornerHint[] {
  const byId = new Map<number, FlipVisionCornerHint>();
  for (const hint of saved ?? []) byId.set(hint.wallId, hint);
  for (const hint of incoming ?? []) byId.set(hint.wallId, hint);
  return Array.from(byId.values());
}

export function mergeFlipWallJoints(
  walls: readonly FlipShapeWall[],
  inferred: readonly FlipWallJoint[],
  saved: readonly FlipWallJoint[] | null | undefined,
  customized: boolean,
): FlipWallJoint[] {
  if (!customized || !saved || saved.length === 0) return [...inferred];
  const ids = new Set(walls.map((wall) => wall.id));
  const kept = saved.filter((joint) => ids.has(joint.fromWallId) && (joint.toWallId == null || ids.has(joint.toWallId)));
  const covered = new Set(kept.map((joint) => joint.fromWallId));
  for (const joint of inferred) {
    if (!covered.has(joint.fromWallId)) kept.push(joint);
  }
  return kept.map((joint) => {
    const wall = walls.find((item) => item.id === joint.fromWallId);
    if (wall && isFlipIslandWall(wall)) return standaloneJoint(wall.id);
    return joint;
  });
}

export function flipWallIsConnected(wallId: number, joints: readonly FlipWallJoint[]): boolean {
  return joints.some(
    (joint) =>
      joint.angle !== "standalone" &&
      joint.toWallId != null &&
      (joint.fromWallId === wallId || joint.toWallId === wallId),
  );
}

export function disconnectedFlipPerimeterWalls(
  shape: FlipKitchenShape,
  walls: readonly FlipShapeWall[],
  joints: readonly FlipWallJoint[],
): FlipShapeWall[] {
  if (shape === "one_wall" || shape === "galley") return [];
  return flipPerimeterWalls(walls).filter((wall) => !flipWallIsConnected(wall.id, joints));
}

export function flipJointAngleLabel(angle: FlipJointAngle): string {
  return FLIP_JOINT_ANGLE_LABELS[String(angle)] ?? String(angle);
}

export function describeFlipWallJoint(
  joint: FlipWallJoint,
  walls: readonly FlipShapeWall[],
): string {
  const from = walls.find((wall) => wall.id === joint.fromWallId);
  const fromName = from ? defaultFlipWallLabel(wallKind(from), from.label) : "Wall";
  if (joint.angle === "standalone" || joint.toWallId == null) {
    return `${fromName} (${capitalize(joint.fromEnd)} end) → Standalone / Not connected`;
  }
  const to = walls.find((wall) => wall.id === joint.toWallId);
  const toName = to ? defaultFlipWallLabel(wallKind(to), to.label) : "Wall";
  const toEnd = joint.toEnd ?? "left";
  return `${fromName} (${capitalize(joint.fromEnd)} end) → connects to → ${toName} (${capitalize(toEnd)} end)`;
}

function capitalize(value: string): string {
  return value.slice(0, 1).toUpperCase() + value.slice(1);
}

export function updateFlipWallJoint(
  joints: readonly FlipWallJoint[],
  fromWallId: number,
  patch: Partial<Pick<FlipWallJoint, "toWallId" | "toEnd" | "fromEnd" | "angle">>,
): FlipWallJoint[] {
  return joints.map((joint) => {
    if (joint.fromWallId !== fromWallId) return joint;
    const next = { ...joint, ...patch };
    if (next.angle === "standalone" || next.toWallId == null || next.toWallId === fromWallId) {
      return standaloneJoint(fromWallId);
    }
    return {
      ...next,
      toEnd: next.toEnd ?? "left",
      angle: next.angle,
    };
  });
}

export function nextFlipWallForShape(
  shape: FlipKitchenShape,
  existing: readonly FlipShapeWall[],
): { kind: FlipWallKind; label: string } {
  if (shape === "continuous") {
    return { kind: "other", label: `Wall ${existing.length + 1}` };
  }
  const suggested = suggestedFlipWallsForShape(shape, existing.length);
  const used = new Set(existing.map((wall) => wallKind(wall)));
  const unused = suggested.find((item) => item.kind !== "other" && !used.has(item.kind));
  if (unused) return unused;
  if (!used.has("island")) return { kind: "island", label: "Island" };
  return { kind: "other", label: `Wall ${existing.length + 1}` };
}
