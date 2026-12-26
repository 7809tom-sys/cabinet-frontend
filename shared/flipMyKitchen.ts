/**
 * Flip My Kitchen: shared Phase 1 rules.
 *
 * The server is the authority for access and tape confirmation. These helpers
 * keep the same switch math and inch parsing in the admin UI, the customer
 * check screen and the server so a tester cannot see a different answer from
 * the one the API enforces.
 */

export const FLIP_FEATURE_STATES = ["off", "test", "on"] as const;
export type FlipFeatureState = (typeof FLIP_FEATURE_STATES)[number];

export const FLIP_WALL_KINDS = [
  "back",
  "front",
  "left",
  "right",
  "island",
  "peninsula",
  "other",
] as const;
export type FlipWallKind = (typeof FLIP_WALL_KINDS)[number];

/** Kinds the current Flip API and `flip_walls.kind` ENUM already accept. */
export const FLIP_WALL_KINDS_DEPLOYED = ["back", "right", "front", "left", "other"] as const;
export type FlipWallKindDeployed = (typeof FLIP_WALL_KINDS_DEPLOYED)[number];

export const FLIP_WALL_KIND_LABELS: Record<FlipWallKind, string> = {
  back: "Back Wall",
  front: "Front Sink Wall",
  left: "Left Wall",
  right: "Right Wall",
  island: "Island",
  peninsula: "Peninsula",
  other: "Other",
};

/** Dropdown order on the photo-upload wall card. */
export const FLIP_WALL_TYPE_OPTIONS: ReadonlyArray<{ kind: FlipWallKind; label: string }> =
  FLIP_WALL_KINDS.map((kind) => ({ kind, label: FLIP_WALL_KIND_LABELS[kind] }));

/**
 * Sensible unused-type order when the customer taps "+ Add wall / elevation".
 * Matches a typical photo walk: back, left, right, sink wall, then island.
 */
export const FLIP_WALL_TYPE_PROGRESSION: readonly FlipWallKind[] = [
  "back",
  "left",
  "right",
  "front",
  "island",
  "peninsula",
  "other",
];

/** Neutral labels for a new Flip project. Roles stay unassigned until the user or vision sets them. */
export const FLIP_DEFAULT_WALLS: ReadonlyArray<{ label: string; kind: FlipWallKind }> = [
  { label: "Wall 1", kind: "other" },
  { label: "Wall 2", kind: "other" },
  { label: "Wall 3", kind: "other" },
  { label: "Wall 4", kind: "other" },
];

/** Older projects were created with Back / Right / Front / Left in slot order. */
export const FLIP_LEGACY_FACTORY_WALLS: ReadonlyArray<{ label: string; kind: FlipWallKind }> = [
  { label: "Back Wall", kind: "back" },
  { label: "Right Wall", kind: "right" },
  { label: "Front Sink Wall", kind: "front" },
  { label: "Left Wall", kind: "left" },
];

export type FlipWallLike = { kind: FlipWallKind };

export function isFlipWallKind(value: unknown): value is FlipWallKind {
  return typeof value === "string" && (FLIP_WALL_KINDS as readonly string[]).includes(value);
}

export function isDeployedFlipWallKind(value: unknown): value is FlipWallKindDeployed {
  return typeof value === "string" && (FLIP_WALL_KINDS_DEPLOYED as readonly string[]).includes(value);
}

function normalizeWallLabelKey(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ");
}

const LABEL_TO_KIND: Record<string, FlipWallKind> = {
  "back wall": "back",
  back: "back",
  "front sink wall": "front",
  "front wall": "front",
  front: "front",
  "left wall": "left",
  left: "left",
  "right wall": "right",
  right: "right",
  island: "island",
  peninsula: "peninsula",
  other: "other",
  "other wall": "other",
};

/**
 * Recover a wall type from a stored kind and/or label. Older backends may
 * persist Island/Peninsula as `other` with the matching label.
 */
export function normalizeFlipWallKind(
  kind: string | null | undefined,
  label?: string | null,
): FlipWallKind {
  if (isFlipWallKind(kind) && kind !== "other") return kind;
  const fromLabel = label ? LABEL_TO_KIND[normalizeWallLabelKey(label)] : undefined;
  if (fromLabel && fromLabel !== "other") return fromLabel;
  if (isFlipWallKind(kind)) return kind;
  return "other";
}

export function defaultFlipWallLabel(kind: FlipWallKind, customLabel?: string | null): string {
  if (kind === "other") {
    const custom = customLabel?.trim();
    return custom || FLIP_WALL_KIND_LABELS.other;
  }
  return FLIP_WALL_KIND_LABELS[kind];
}

export function flipWallRoleBadge(kind: FlipWallKind, label?: string | null): string {
  if (kind === "other") {
    const custom = label?.trim();
    return custom || FLIP_WALL_KIND_LABELS.other;
  }
  return FLIP_WALL_KIND_LABELS[kind];
}

export function flipNeutralWallLabel(index: number): string {
  const slot = Number.isFinite(index) && index > 0 ? Math.floor(index) : 1;
  return `Wall ${slot}`;
}

function factoryLabelKey(label: string | null | undefined): string {
  return (label ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function matchesFactoryWall(
  wall: { kind: string; label?: string | null },
  expected: { label: string; kind: FlipWallKind },
): boolean {
  const kind = normalizeFlipWallKind(wall.kind, wall.label);
  const label = factoryLabelKey(wall.label);
  if (expected.kind === "other") {
    return kind === "other" && (label === factoryLabelKey(expected.label) || label === "");
  }
  if (kind !== expected.kind) return false;
  if (expected.kind === "front") {
    return label === "front wall" || label === "front sink wall" || label === "front";
  }
  if (expected.kind === "back") return label === "back wall" || label === "back";
  if (expected.kind === "right") return label === "right wall" || label === "right";
  if (expected.kind === "left") return label === "left wall" || label === "left";
  return label === factoryLabelKey(expected.label);
}

/**
 * True when a brand-new project still has unused factory slot labels and no
 * photos. Saved projects that already photographed or renamed walls stay as-is.
 */
export function shouldNeutralizeFactoryFlipWalls(
  walls: ReadonlyArray<{ kind: string; label?: string | null; photos?: readonly unknown[] | null }>,
): boolean {
  if (walls.length === 0) return false;
  if (walls.some((wall) => (wall.photos?.length ?? 0) > 0)) return false;
  const alreadyNeutral = walls.every((wall, index) =>
    matchesFactoryWall(wall, { kind: "other", label: flipNeutralWallLabel(index + 1) }),
  );
  if (alreadyNeutral) return false;
  if (walls.length !== FLIP_LEGACY_FACTORY_WALLS.length) return false;
  return walls.every((wall, index) => matchesFactoryWall(wall, FLIP_LEGACY_FACTORY_WALLS[index]!));
}

export function neutralizeFactoryFlipWalls<T extends { kind: string; label: string }>(
  walls: readonly T[],
): T[] {
  return walls.map((wall, index) => ({
    ...wall,
    kind: "other",
    label: flipNeutralWallLabel(index + 1),
  }));
}

/** Next unused wall type for a newly added elevation. Neutral until the user assigns a role. */
export function nextUnusedFlipWallType(
  existing: ReadonlyArray<{ kind: string; label?: string | null }>,
): { kind: FlipWallKind; label: string } {
  return { kind: "other", label: flipNeutralWallLabel(existing.length + 1) };
}

export type FlipWallPersistPayload = {
  kind: FlipWallKind;
  label: string;
};

/**
 * Payload for a wall identity save. Prefer the real kind; if the backend has
 * not deployed island/peninsula yet, callers retry with `kind: "other"` and
 * the matching label.
 */
export function flipWallPersistPayload(
  kind: FlipWallKind,
  label?: string | null,
): FlipWallPersistPayload {
  return {
    kind,
    label: defaultFlipWallLabel(kind, label),
  };
}

export function flipWallPersistFallback(
  kind: FlipWallKind,
  label?: string | null,
): FlipWallPersistPayload | null {
  if (isDeployedFlipWallKind(kind)) return null;
  return { kind: "other", label: defaultFlipWallLabel(kind, label) };
}

export type FlipAccessDecision = {
  /** The feature screen itself is visible to this viewer. */
  canUseFeature: boolean;
  /** The reface path is visible to this viewer. */
  canUseReface: boolean;
  /** The feature is in Test mode for this viewer, so every screen gets TEST. */
  testLabel: boolean;
  /** Owner or an owner-added tester. */
  testAudience: boolean;
};

/**
 * Off is hidden from everyone, including the owner's customer-facing entry.
 * Test is visible only to the owner and owner-added testers by login. On is
 * visible to everyone. Reface cannot be live unless Flip My Kitchen is On.
 */
export function resolveFlipAccess(input: {
  featureState: FlipFeatureState;
  refaceState: FlipFeatureState;
  isOwner: boolean;
  isTester: boolean;
}): FlipAccessDecision {
  const testAudience = input.isOwner || input.isTester;
  const canUseFeature =
    input.featureState === "on" ||
    (input.featureState === "test" && testAudience);
  const refaceLive = input.featureState === "on" && input.refaceState === "on";
  const refaceTest =
    input.featureState !== "off" &&
    input.refaceState === "test" &&
    testAudience;
  return {
    canUseFeature,
    canUseReface: canUseFeature && (refaceLive || refaceTest),
    testLabel: canUseFeature && input.featureState === "test",
    testAudience,
  };
}

/**
 * Reface may never be stronger than Flip My Kitchen. Turning the feature Off
 * turns Reface Off; putting the feature into Test clamps a live Reface path to
 * Test so it cannot stay live behind a private feature.
 */
export function clampFlipRefaceForFeature(
  nextFeature: FlipFeatureState,
  currentReface: FlipFeatureState,
): FlipFeatureState {
  if (nextFeature === "off") return "off";
  if (nextFeature === "test" && currentReface === "on") return "test";
  return currentReface;
}

/**
 * A rectangle needs two distinct measurements. The back wall supplies width;
 * the left wall (or right, if left is absent) supplies depth. The Phase 2
 * detector replaces this provisional outline with the measured wall shape.
 */
export function flipRoomDimensionWalls<T extends FlipWallLike>(
  walls: readonly T[],
): { widthWall: T | null; depthWall: T | null } {
  const structural = walls.filter((wall) => wall.kind !== "island" && wall.kind !== "peninsula");
  const pool = structural.length > 0 ? structural : walls;
  const widthWall = pool.find((wall) => wall.kind === "back") ?? pool[0] ?? null;
  const depthWall =
    pool.find((wall) => wall.kind === "left" && wall !== widthWall) ??
    pool.find((wall) => wall.kind === "right" && wall !== widthWall) ??
    pool.find((wall) => wall !== widthWall) ??
    null;
  return { widthWall, depthWall };
}

const UNICODE_FRACTIONS: Record<string, string> = {
  "¼": " 1/4",
  "½": " 1/2",
  "¾": " 3/4",
  "⅛": " 1/8",
  "⅜": " 3/8",
  "⅝": " 5/8",
  "⅞": " 7/8",
};

function parseSimpleInches(raw: string): number | null {
  const value = raw
    .trim()
    .toLowerCase()
    .replace(/[”"]/g, "")
    .replace(/\s+/g, " ");
  if (!value) return null;
  if (/^\d+(?:\.\d+)?$/.test(value)) return Number(value);

  const mixed = value.match(/^(\d+)(?:[-\s]+)(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    if (!Number.isInteger(denominator) || denominator <= 0) return null;
    return Number(mixed[1]) + Number(mixed[2]) / denominator;
  }

  const fraction = value.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (!Number.isInteger(denominator) || denominator <= 0) return null;
    return Number(fraction[1]) / denominator;
  }

  return null;
}

/**
 * Accepts whole inches, decimals, fractions and mixed numbers the way a
 * customer writes them: "70", "70.25", "70 1/4", "70-1/4", "70¼", and feet
 * with inches such as "5' 10 1/2".
 */
export function parseInchInput(raw: string): number | null {
  let value = raw.trim().toLowerCase();
  if (!value) return null;
  value = value.replace(/[¼½¾⅛⅜⅝⅞]/g, (fraction) => UNICODE_FRACTIONS[fraction] ?? fraction);
  value = value.replace(/[”"]/g, "");

  const feet = value.match(/^(\d+(?:\.\d+)?)\s*'\s*(.*)$/);
  if (feet) {
    const feetValue = Number(feet[1]);
    const rest = feet[2].trim();
    if (!Number.isFinite(feetValue)) return null;
    if (!rest) return feetValue * 12;
    const inches = parseSimpleInches(rest);
    return inches == null ? null : feetValue * 12 + inches;
  }

  return parseSimpleInches(value);
}

/** Display inches as a practical mixed number rounded to the nearest 1/8. */
export function formatInches(value: number): string {
  if (!Number.isFinite(value)) return "";
  const sign = value < 0 ? "-" : "";
  const absolute = Math.abs(value);
  let whole = Math.floor(absolute + 1e-9);
  let eighths = Math.round((absolute - whole) * 8);
  if (eighths === 8) {
    whole += 1;
    eighths = 0;
  }
  if (eighths === 0) return `${sign}${whole}`;
  const divisor = eighths % 4 === 0 ? 4 : eighths % 2 === 0 ? 2 : 1;
  const numerator = eighths / divisor;
  const denominator = 8 / divisor;
  return `${sign}${whole > 0 ? `${whole} ` : ""}${numerator}/${denominator}`;
}

/**
 * Room size for the designer. Facing walls are often different lengths, so each
 * side uses the longer one; otherwise cabinets on the longer wall do not fit.
 * Neutral walls fill back, right, front, left in order, so 1 faces 3 and 2 faces 4.
 */
export function flipDesignerRoomSize(
  walls: readonly (FlipWallLike & { lengthIn: number | null })[],
): { width: number | null; depth: number | null } {
  const { widthWall, depthWall } = flipRoomDimensionWalls(walls);
  const kinds = walls.map((wall) => normalizeFlipWallKind(wall.kind, wall.label));
  const usable = (length: number | null | undefined): length is number =>
    length != null && Number.isFinite(length) && length > 0;
  const longest = (base: number | null | undefined, sides: readonly string[], offset: number): number | null => {
    const neutral = kinds.every((kind) => kind === "other");
    const lengths = walls
      .filter((_, index) => (neutral ? index < 4 && index % 2 === offset : sides.includes(kinds[index]!)))
      .map((wall) => wall.lengthIn)
      .concat(base ?? null)
      .filter(usable);
    return lengths.length > 0 ? Math.max(...lengths) : null;
  };
  return {
    width: longest(widthWall?.lengthIn, ["back", "front"], 0),
    depth: longest(depthWall?.lengthIn, ["left", "right"], 1),
  };
}
