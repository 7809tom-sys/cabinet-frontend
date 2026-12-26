import {
  inferFlipWallJoints,
  isFlipJointAngle,
  isFlipKitchenShape,
  mergeFlipVisionCornerHints,
  mergeFlipWallJoints,
  resolveFlipKitchenShape,
  type FlipKitchenShape,
  type FlipKitchenShapeState,
  type FlipShapeWall,
  type FlipVisionCornerHint,
  type FlipWallJoint,
} from "@shared/flipKitchenShape";

export const FLIP_KITCHEN_SHAPE_KEY_PREFIX = "cabinetdealz.flipKitchenShape.v1.";
export const FLIP_VISION_CORNERS_KEY_PREFIX = "cabinetdealz.flipVisionCorners.v1.";

function storage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function flipKitchenShapeStorageKey(projectId: number): string {
  return `${FLIP_KITCHEN_SHAPE_KEY_PREFIX}${projectId}`;
}

export function flipVisionCornersStorageKey(projectId: number): string {
  return `${FLIP_VISION_CORNERS_KEY_PREFIX}${projectId}`;
}

export function readFlipKitchenShapeState(projectId: number): FlipKitchenShapeState {
  const raw = storage()?.getItem(flipKitchenShapeStorageKey(projectId));
  if (!raw) return { shape: null, joints: [], jointsCustomized: false };
  try {
    const parsed = JSON.parse(raw) as Partial<FlipKitchenShapeState>;
    const joints = Array.isArray(parsed.joints)
      ? parsed.joints.filter(isStoredJoint)
      : [];
    return {
      shape: isFlipKitchenShape(parsed.shape) ? parsed.shape : null,
      joints,
      jointsCustomized: parsed.jointsCustomized === true,
    };
  } catch {
    return { shape: null, joints: [], jointsCustomized: false };
  }
}

export function writeFlipKitchenShapeState(projectId: number, state: FlipKitchenShapeState): void {
  storage()?.setItem(flipKitchenShapeStorageKey(projectId), JSON.stringify(state));
}

function isStoredJoint(value: unknown): value is FlipWallJoint {
  if (!value || typeof value !== "object") return false;
  const joint = value as Partial<FlipWallJoint>;
  return (
    typeof joint.fromWallId === "number" &&
    (joint.fromEnd === "left" || joint.fromEnd === "right") &&
    (joint.toWallId == null || typeof joint.toWallId === "number") &&
    (joint.toEnd == null || joint.toEnd === "left" || joint.toEnd === "right") &&
    isFlipJointAngle(joint.angle)
  );
}

function isStoredVisionHint(value: unknown): value is FlipVisionCornerHint {
  if (!value || typeof value !== "object") return false;
  const hint = value as Partial<FlipVisionCornerHint>;
  return typeof hint.wallId === "number";
}

export function readFlipVisionCornerHints(projectId: number): FlipVisionCornerHint[] {
  const raw = storage()?.getItem(flipVisionCornersStorageKey(projectId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isStoredVisionHint) : [];
  } catch {
    return [];
  }
}

export function writeFlipVisionCornerHints(projectId: number, hints: readonly FlipVisionCornerHint[]): void {
  storage()?.setItem(flipVisionCornersStorageKey(projectId), JSON.stringify(hints));
}

export function rememberFlipVisionCornerHints(
  projectId: number,
  incoming: readonly FlipVisionCornerHint[],
): FlipVisionCornerHint[] {
  const merged = mergeFlipVisionCornerHints(readFlipVisionCornerHints(projectId), incoming);
  writeFlipVisionCornerHints(projectId, merged);
  return merged;
}

export function resolveFlipKitchenShapeState(
  projectId: number,
  walls: readonly FlipShapeWall[],
  stored = readFlipKitchenShapeState(projectId),
  vision = readFlipVisionCornerHints(projectId),
): FlipKitchenShapeState & { resolvedShape: FlipKitchenShape } {
  const resolvedShape = resolveFlipKitchenShape(stored.shape, walls);
  const inferred = inferFlipWallJoints(resolvedShape, walls, vision);
  return {
    shape: stored.shape,
    resolvedShape,
    joints: mergeFlipWallJoints(walls, inferred, stored.joints, stored.jointsCustomized),
    jointsCustomized: stored.jointsCustomized,
  };
}
