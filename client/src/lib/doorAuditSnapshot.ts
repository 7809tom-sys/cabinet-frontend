/**
 * Which doors the 3D Designer draws with the Door Rendering Audit builder, and
 * with what.
 *
 * Tom, Dec 2 2026, 4:08 AM CT (final rule): a door renders through the audit
 * builder (`buildAuditDoor`, client/src/lib/doorAuditDoorRender.ts) ONLY when its
 * approved render scored 10 AND it is approved. Per door, never per line. Any
 * other door, including an approved door scored below 10 (Palermo PGW at 3) or a
 * 10 that was never approved, stays on the existing Designer code.
 *
 * The score is the approved version's `overallScore`
 * (door_rendering_versions.overallScore of door_styles.approvedVersionId). The
 * backend copies it onto the style as `approvedOverallScore` on Approve, together
 * with the construction the audit drew (`approvedRenderConstruction`, the
 * snapshot below), and doorStyles.list returns both.
 *
 * Tom, 4:11 AM CT: for a qualifying door the AI-written `profileDescription` is
 * the source of truth. Per field: description, then the structured record field,
 * then the existing rules. Tom's five-piece-flat drawer rail rule
 * (SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN) beats the description; the builder applies it.
 */
import {
  EMPTY_DOOR_DESCRIPTION_SPEC,
  parseDoorDescriptionSpec,
  type DoorDescriptionSpec,
} from "@shared/doorDescriptionSpec";
import { aiTilePicture, selectedDoorHex, selectionForStyle } from "@shared/doorColorSourceSelection";
import { findDlcFinishForStyle } from "@shared/dlcFr26Mapping";
import { hexChoiceKeepsStainedGrain } from "@shared/doorColorResolve";
import { isFrameFreeGrainTexture } from "@shared/doorFrontFinish";
import { prestonDoorFrontCopiesSample } from "@shared/prestonSampleDoorFace";

export const AUDIT_RENDER_SNAPSHOT_VERSION = 1 as const;

export type AuditSnapshotKind = "flat" | "shaker" | "raised" | "glass";

/** The door profile fields buildAuditDoor draws from. */
export type AuditSnapshotProfile = {
  doorStyle: string | null;
  doorPanelType: string | null;
  railWidth: string | number | null;
  stileWidth: string | number | null;
  panelConstruction: "raised" | "flat" | "slab" | "glass" | null;
  bevelWidth: string | number | null;
  bevelDepth: string | number | null;
  insideEdgeProfile: string | null;
  drawerFrontType: "five-piece-raised" | "five-piece-flat" | "slab" | null;
  grainDirection: "vertical-stiles-horizontal-rails" | "vertical" | "horizontal" | "none" | null;
  finishSheen: "satin" | "matte" | "gloss" | null;
};

/**
 * What the audit drew for one door, saved with the run on submit and copied onto
 * the door record on Approve. JSON-safe.
 */
export type AuditRenderSnapshot = {
  version: typeof AUDIT_RENDER_SNAPSHOT_VERSION;
  styleId: number | null;
  /** The color buildAuditDoor painted (the color gate's hex, resolved). */
  finishHex: string;
  stainedWood: boolean;
  /** The sample photo the audit textured the door with; null when it drew no photo. */
  samplePhotoUrl: string | null;
  profile: AuditSnapshotProfile;
  /** The 18 x 30 in audit door's construction, for the record. */
  construction: {
    kind: AuditSnapshotKind;
    framed: boolean;
    widthIn: number;
    heightIn: number;
    thicknessIn: number;
    railIn: number | null;
    stileIn: number | null;
    bevelWidthIn: number | null;
    bevelDepthIn: number | null;
  };
  /** profileDescription parsed at capture time. */
  descriptionSpec: DoorDescriptionSpec | null;
};

/** The door data the gate reads: the style row from doorStyles.list. */
export type AuditBuilderDoor = {
  id?: number | null;
  approvedVersionId?: number | null;
  approvedOverallScore?: number | string | null;
  approvedRenderConstruction?: unknown;
};

/** score === 10 && approved. Nothing else qualifies. */
export function usesAuditBuilder(door: AuditBuilderDoor | null | undefined): boolean {
  if (!door) return false;
  const approved = door.approvedVersionId != null && Number.isFinite(Number(door.approvedVersionId));
  if (!approved) return false;
  const raw = door.approvedOverallScore;
  if (raw == null || raw === "") return false;
  return Number(raw) === 10;
}

const KINDS = new Set(["flat", "shaker", "raised", "glass"]);
const PANEL = new Set(["raised", "flat", "slab", "glass"]);
const DRAWER = new Set(["five-piece-raised", "five-piece-flat", "slab"]);
const GRAIN = new Set(["vertical-stiles-horizontal-rails", "vertical", "horizontal", "none"]);
const SHEEN = new Set(["satin", "matte", "gloss"]);

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}
function num(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(n) ? n : null;
}
function width(value: unknown): string | number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return str(value);
}
function oneOf<T extends string>(set: Set<string>, value: unknown): T | null {
  return typeof value === "string" && set.has(value) ? (value as T) : null;
}

function parseSpec(value: unknown): DoorDescriptionSpec | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const spec: DoorDescriptionSpec = { ...EMPTY_DOOR_DESCRIPTION_SPEC };
  spec.framePresent = typeof row.framePresent === "boolean" ? row.framePresent : null;
  spec.railWidthIn = num(row.railWidthIn);
  spec.stileWidthIn = num(row.stileWidthIn);
  spec.panel = oneOf(new Set(["recessed-flat", "raised", "slab", "glass"]), row.panel);
  spec.insideEdgeProfile = oneOf(new Set(["square", "bevel", "cope-and-stick", "ogee", "bead", "cove", "roundover", "chamfer"]), row.insideEdgeProfile);
  spec.drawerFrontType = oneOf(new Set(["five-piece", "slab"]), row.drawerFrontType);
  spec.colorHex = typeof row.colorHex === "string" && /^#[0-9a-f]{6}$/i.test(row.colorHex) ? row.colorHex.toLowerCase() : null;
  spec.finishSheen = oneOf(SHEEN, row.finishSheen);
  spec.finish = str(row.finish);
  spec.statedDrawerRailIn = num(row.statedDrawerRailIn);
  return spec;
}

/** Reads a stored snapshot (object or JSON string). Anything malformed is null. */
export function parseAuditRenderSnapshot(value: unknown): AuditRenderSnapshot | null {
  let raw = value;
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { return null; }
  }
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  if (row.version !== AUDIT_RENDER_SNAPSHOT_VERSION) return null;
  const finishHex = typeof row.finishHex === "string" && /^#[0-9a-f]{6}$/i.test(row.finishHex) ? row.finishHex.toLowerCase() : null;
  const profile = row.profile && typeof row.profile === "object" ? row.profile as Record<string, unknown> : null;
  const construction = row.construction && typeof row.construction === "object" ? row.construction as Record<string, unknown> : null;
  if (!finishHex || !profile || !construction) return null;
  const kind = oneOf<AuditSnapshotKind>(KINDS, construction.kind);
  if (!kind) return null;
  return {
    version: AUDIT_RENDER_SNAPSHOT_VERSION,
    styleId: num(row.styleId),
    finishHex,
    stainedWood: row.stainedWood === true,
    samplePhotoUrl: str(row.samplePhotoUrl),
    profile: {
      doorStyle: str(profile.doorStyle),
      doorPanelType: str(profile.doorPanelType),
      railWidth: width(profile.railWidth),
      stileWidth: width(profile.stileWidth),
      panelConstruction: oneOf(PANEL, profile.panelConstruction),
      bevelWidth: width(profile.bevelWidth),
      bevelDepth: width(profile.bevelDepth),
      insideEdgeProfile: str(profile.insideEdgeProfile),
      drawerFrontType: oneOf(DRAWER, profile.drawerFrontType),
      grainDirection: oneOf(GRAIN, profile.grainDirection),
      finishSheen: oneOf(SHEEN, profile.finishSheen),
    },
    construction: {
      kind,
      framed: construction.framed === true,
      widthIn: num(construction.widthIn) ?? 18,
      heightIn: num(construction.heightIn) ?? 30,
      thicknessIn: num(construction.thicknessIn) ?? 0.75,
      railIn: num(construction.railIn),
      stileIn: num(construction.stileIn),
      bevelWidthIn: num(construction.bevelWidthIn),
      bevelDepthIn: num(construction.bevelDepthIn),
    },
    descriptionSpec: "descriptionSpec" in row ? parseSpec(row.descriptionSpec) : null,
  };
}

/** Pick only the fields buildAuditDoor reads, so a snapshot never carries extras. */
export function auditSnapshotProfile(profile: Partial<Record<keyof AuditSnapshotProfile, unknown>> | null | undefined): AuditSnapshotProfile {
  return {
    doorStyle: str(profile?.doorStyle),
    doorPanelType: str(profile?.doorPanelType),
    railWidth: width(profile?.railWidth),
    stileWidth: width(profile?.stileWidth),
    panelConstruction: oneOf(PANEL, profile?.panelConstruction),
    bevelWidth: width(profile?.bevelWidth),
    bevelDepth: width(profile?.bevelDepth),
    insideEdgeProfile: str(profile?.insideEdgeProfile),
    drawerFrontType: oneOf(DRAWER, profile?.drawerFrontType),
    grainDirection: oneOf(GRAIN, profile?.grainDirection),
    finishSheen: oneOf(SHEEN, profile?.finishSheen),
  };
}

/**
 * What the Designer hands the audit builder for one qualifying door: the
 * resolved appearance after the description / record / rules precedence.
 */
export type AuditBuilderFront = {
  styleId: number | null;
  finishHex: string;
  stainedWood: boolean;
  samplePhotoUrl: string | null;
  profile: AuditSnapshotProfile;
  /** Forced builder kind from the description (frame absent -> flat, glass, raised); null = the builder's own rule. */
  kindOverride: AuditSnapshotKind | null;
  spec: DoorDescriptionSpec | null;
  /** "snapshot": the approved audit snapshot; "record": approved before snapshots existed, so the live record. */
  source: "snapshot" | "record";
  /** Description values the Designer did not use, e.g. a drawer rail that Tom's 1.6 in rule overrides. */
  notes: string[];
  /**
   * Preston sample photographs are the door face. Door and drawer fronts copy
   * the photograph; finished end panels stay a flat finish slab.
   */
  copySamplePhotograph?: boolean;
};

/**
 * Description first, then the record field already on `profile`, then the rules.
 * `recordRenderHex` is the record's renderHex; `fallbackHex` the rules' color.
 */
export function applyDescriptionPrecedence(input: {
  profile: AuditSnapshotProfile;
  spec: DoorDescriptionSpec | null;
  recordRenderHex: string | null;
  fallbackHex: string;
}): { profile: AuditSnapshotProfile; kindOverride: AuditSnapshotKind | null; finishHex: string; notes: string[] } {
  const spec = input.spec;
  const profile: AuditSnapshotProfile = { ...input.profile };
  const notes: string[] = [];
  let kindOverride: AuditSnapshotKind | null = null;
  if (spec) {
    if (spec.railWidthIn != null) profile.railWidth = spec.railWidthIn;
    if (spec.stileWidthIn != null) profile.stileWidth = spec.stileWidthIn;
    if (spec.insideEdgeProfile != null) profile.insideEdgeProfile = spec.insideEdgeProfile;
    if (spec.finishSheen != null) profile.finishSheen = spec.finishSheen;
    if (spec.panel === "glass") { profile.panelConstruction = "glass"; kindOverride = "glass"; }
    else if (spec.panel === "raised") { profile.panelConstruction = "raised"; kindOverride = "raised"; }
    else if (spec.panel === "slab" || spec.framePresent === false) { profile.panelConstruction = "slab"; kindOverride = "flat"; }
    else if (spec.panel === "recessed-flat") {
      profile.panelConstruction = "flat";
      kindOverride = "shaker";
    } else if (spec.framePresent === true && (profile.panelConstruction === "slab" || profile.panelConstruction == null)) {
      // A frame with no stated panel: a five-piece door. A raised or glass record keeps its own kind.
      profile.panelConstruction = profile.panelConstruction ?? "flat";
      if (profile.panelConstruction === "slab") profile.panelConstruction = "flat";
      kindOverride = "shaker";
    }
    if (spec.drawerFrontType === "slab") profile.drawerFrontType = "slab";
    else if (spec.drawerFrontType === "five-piece") {
      profile.drawerFrontType = profile.panelConstruction === "raised" ? "five-piece-raised" : "five-piece-flat";
    }
    if (spec.statedDrawerRailIn != null) {
      notes.push(`Description states ${spec.statedDrawerRailIn} in drawer rails; five-piece-flat drawer rails stay SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN (Tom's standing rule).`);
    }
  }
  const finishHex = spec?.colorHex ?? (input.recordRenderHex && /^#[0-9a-f]{6}$/i.test(input.recordRenderHex) ? input.recordRenderHex.toLowerCase() : null) ?? input.fallbackHex;
  return { profile, kindOverride, finishHex, notes };
}

/**
 * The style row as the Designer has it (doorStyles.list) plus the record's
 * resolved appearance for the no-snapshot fallback.
 */
export type AuditBuilderStyle = AuditBuilderDoor & {
  profileDescription?: string | null;
  renderHex?: string | null;
  doorSampleImageUrl?: string | null;
  distributorId?: number | null;
  distributorName?: string | null;
  styleCode?: string | null;
  ourName?: string | null;
  aliasName?: string | null;
  name?: string | null;
  color?: string | null;
  finish?: string | null;
  woodSpecies?: string | null;
  doorStyle?: string | null;
};

/** The style fields the confirmed door color source reads (a subset of doorStyles.list). */
type FeaturedChoiceStyle = AuditBuilderStyle & {
  approvedReferenceImageUrl?: string | null;
  aiProfileImageUrl?: string | null;
  thumbnailImageUrl?: string | null;
  doorColorSource?: string | null;
  doorColorSourceValue?: unknown;
  doorColorSourceUpdatedAt?: string | Date | null;
  doorColorSourceSelection?: unknown;
};

/**
 * The door's confirmed color source (Featured Door Styles), or null when nothing
 * was chosen. `hex` is set for a confirmed Hex / Sherwin-Williams / paint-brand
 * choice (painted solid, no photo). `photoUrl` is the photo for Approved AI image
 * (the approved picture, else the door sample) and Original image (the door sample).
 */
export function featuredColorChoice(style: FeaturedChoiceStyle): { hex: string | null; photoUrl: string | null } | null {
  const selection = selectionForStyle(style as never);
  if (!selection) return null;
  const hex = selectedDoorHex(selection);
  if (hex) return { hex: hex.toLowerCase(), photoUrl: null };
  const sample = str(style.doorSampleImageUrl) ?? str(style.thumbnailImageUrl);
  if (selection.source === "approved-ai-image") return { hex: null, photoUrl: str(aiTilePicture(style).url) ?? sample };
  return { hex: null, photoUrl: sample };
}

export function auditBuilderFrontFor(
  style: AuditBuilderStyle | null | undefined,
  recordAppearance: () => { finishHex: string; stainedWood: boolean; profile: Partial<Record<keyof AuditSnapshotProfile, unknown>> },
): AuditBuilderFront | null {
  if (!style || !usesAuditBuilder(style)) return null;
  const snapshot = parseAuditRenderSnapshot(style.approvedRenderConstruction);
  if (snapshot) {
    const spec = snapshot.descriptionSpec ?? parseDoorDescriptionSpec(style.profileDescription);
    const resolved = applyDescriptionPrecedence({
      profile: snapshot.profile,
      spec,
      // The snapshot's color is the record's renderHex as the audit painted it.
      recordRenderHex: snapshot.finishHex,
      fallbackHex: snapshot.finishHex,
    });
    return withSamplePhotograph(style, {
      styleId: snapshot.styleId ?? (style.id ?? null),
      finishHex: resolved.finishHex,
      stainedWood: snapshot.stainedWood,
      samplePhotoUrl: designerAuditSampleUrl(style, snapshot.samplePhotoUrl),
      profile: resolved.profile,
      kindOverride: resolved.kindOverride,
      spec,
      source: "snapshot",
      notes: resolved.notes,
    });
  }
  const appearance = recordAppearance();
  const spec = parseDoorDescriptionSpec(style.profileDescription);
  // Tom, Dec 2 2026: the Featured Door Styles choice is the color. A confirmed hex
  // (or Sherwin-Williams / paint-brand) is painted as a solid with no photo, like the
  // Designer's own face plan; Approved AI image / Original image is the photo. The
  // record's raw renderHex and the name estimator never stand in where a choice exists.
  const choice = featuredColorChoice(style);
  const resolved = applyDescriptionPrecedence({
    profile: auditSnapshotProfile(appearance.profile),
    spec,
    recordRenderHex: choice ? choice.hex : style.renderHex ?? null,
    fallbackHex: appearance.finishHex,
  });
  const hexKeepsGrain = Boolean(choice?.hex) && hexChoiceKeepsStainedGrain(style);
  return withSamplePhotograph(style, {
    styleId: style.id ?? null,
    finishHex: resolved.finishHex,
    stainedWood: hexKeepsGrain ? true : choice?.hex ? false : appearance.stainedWood || hexChoiceKeepsStainedGrain(style),
    samplePhotoUrl: choice?.hex && !hexKeepsGrain
      ? null
      : designerAuditSampleUrl(style, choice?.photoUrl ?? str(style.doorSampleImageUrl)),
    profile: resolved.profile,
    kindOverride: resolved.kindOverride,
    spec,
    source: "record",
    notes: resolved.notes,
  });
}

/**
 * A DL finish with a clean built-in grain keeps that grain on score-10 fronts.
 * The approved Versa sample is a framed drawer-over-door photo; cropping and
 * tiling it is what split the frames from the pale center panels.
 */
function designerAuditSampleUrl(style: AuditBuilderStyle, samplePhotoUrl: string | null): string | null {
  if (!samplePhotoUrl) return samplePhotoUrl;
  if (isFrameFreeGrainTexture(samplePhotoUrl)) return samplePhotoUrl;
  const finish = findDlcFinishForStyle(style);
  if (finish?.grainFrameFree && finish.grain) return finish.grain;
  return samplePhotoUrl;
}

function withSamplePhotograph<T extends { samplePhotoUrl: string | null }>(
  style: AuditBuilderStyle,
  front: T,
): T & { copySamplePhotograph: boolean } {
  return {
    ...front,
    copySamplePhotograph: prestonDoorFrontCopiesSample({
      distributorId: style.distributorId,
      distributorName: style.distributorName,
      samplePhotoUrl: front.samplePhotoUrl,
    }),
  };
}
