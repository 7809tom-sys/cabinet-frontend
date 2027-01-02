/**
 * Shared door-shape and render-color decisions.
 *
 * Precedence, highest first:
 * 1. An admin doorShape or renderHex. These are explicit corrections and win
 *    over automatic fallbacks.
 * 2. Structured catalog fields that clearly say raised (doorStyle / doorPanelType
 *    "Raised Panel", or panelConstruction raised) beat incidental "flat panel" /
 *    "recessed" wording in an AI profile description or notes. A catalog field
 *    that itself names Shaker, recessed, slab, or glass still follows that face.
 * 3. Distributor description text (raised, ogee, cathedral, arch, traditional,
 *    flat panel, recessed, slab, glass) and a stored panelConstruction other
 *    than an empty value. Distributor source beats name guesses and the
 *    Aspen hard-code.
 * 4. Glacier White (style id 600006 / code DL-GW) is a raised panel. The
 *    override is keyed by id and code only, never by the finish name.
 * 5. Aspen Charcoal / Aspen White (codes AC and AW) stay raised when no
 *    explicit shape and no distributor phrase says otherwise. The old
 *    name-wide Aspen hard-code does not run once doorShape is set.
 * 6. The word "shaker" is a distributor label, not a guess.
 * 7. Anything else is a Shaker guess and is badged in the audit.
 *
 * renderHex wins over a distributor color hex. A distributor hex wins over
 * the name map. The name map wins over the off-white default.
 */
import { CABINET_NAME_COLORS, matchCabinetColorName } from "./cabinetColorNames";
import { DEFAULT_CABINET_HEX } from "./doorRenderLights";

export const PROFILE_GUESSED_LABEL = "Profile guessed (Shaker default)";

export const DOOR_SHAPES = ["raised", "recessed-shaker", "slab", "glass"] as const;
export type DoorShape = (typeof DOOR_SHAPES)[number];
export type DoorProfileSource = "explicit" | "distributor" | "aspen-default" | "glacier-default" | "guessed";

export type DoorIdentityInput = {
  id?: number | string | null;
  styleId?: number | string | null;
  ourName?: string | null;
  aliasName?: string | null;
  name?: string | null;
  styleCode?: string | null;
  code?: string | null;
  doorStyle?: string | null;
  doorPanelType?: string | null;
  panelConstruction?: string | null;
  doorShape?: string | null;
  profileDescription?: string | null;
  profileNotes?: string | null;
  color?: string | null;
  finish?: string | null;
  woodSpecies?: string | null;
  renderHex?: string | null;
};

export type DoorShapeDecision = {
  shape: DoorShape;
  source: DoorProfileSource;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numericId(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

/** DL Cabinetry Glacier White. Catalog id and style code only — never the finish name. */
export const GLACIER_WHITE_STYLE_ID = 600006;
export const GLACIER_WHITE_STYLE_CODE = "DL-GW";

/**
 * Glacier White is DL's transitional raised panel (design catalog p.25). The
 * live row can still say Shaker, so the designer keys the raised face on the
 * catalog id and style code. A finish named Glacier White with another id is
 * left alone.
 */
export function isGlacierWhiteRaisedPanel(style: DoorIdentityInput | null | undefined): boolean {
  const id = numericId(style?.id) ?? numericId(style?.styleId);
  if (id === GLACIER_WHITE_STYLE_ID) return true;
  const code = text(style?.styleCode || style?.code).toUpperCase();
  return code === GLACIER_WHITE_STYLE_CODE;
}

function exactHex(value: unknown): string | null {
  const match = /^#([0-9a-f]{6})$/i.exec(text(value));
  return match ? `#${match[1].toLowerCase()}` : null;
}

export function isAspenRaisedDefault(style: DoorIdentityInput | null | undefined): boolean {
  const name = [style?.ourName, style?.aliasName, style?.name].map(text).join(" ").toLowerCase();
  const code = text(style?.styleCode || style?.code).toUpperCase();
  if (code === "AC" || code === "AW") return true;
  return /\baspen\b/.test(name) && /\b(?:charcoal|white)\b/.test(name);
}

export function isAspenCharcoalIdentity(style: DoorIdentityInput | null | undefined): boolean {
  const name = [style?.ourName, style?.aliasName, style?.name].map(text).join(" ").toLowerCase();
  const code = text(style?.styleCode || style?.code).toUpperCase();
  if (/\baspen\b/.test(name) && /\bcharcoal\b/.test(name)) return true;
  return code === "AC" && /\b(?:aspen|charcoal)\b/.test(name);
}

/** Distributor phrases. "Flat panel" and "recessed" are shaker, not slab. The bare word "flat" is not slab. */
export function parseDistributorDoorShape(description: string): DoorShape | null {
  const source = description.toLowerCase();
  if (!source.trim()) return null;
  if (/\bglass\b/.test(source)) return "glass";
  if (/flat[\s-]?panel|\brecessed\b/.test(source)) return "recessed-shaker";
  if (/\braised\b|\bogee\b|\bcathedral\b|\barch(?:ed)?\b|\btraditional\b/.test(source)) return "raised";
  if (/\bslab\b/.test(source)) return "slab";
  return null;
}

/**
 * Catalog fields that name the face. AI descriptions often mention a "flat
 * panel center" or a generic Shaker essay even when the stored door is raised.
 */
function structuredCatalogFace(input: DoorIdentityInput | null | undefined): string {
  return [input?.doorStyle, input?.doorPanelType].map(text).join(" ").toLowerCase();
}

function catalogFaceNamesOtherShape(face: string): boolean {
  if (!face.trim()) return false;
  if (/\braised\b/.test(face)) return false;
  return /\bshaker\b/.test(face)
    || /flat[\s-]?panel|\brecessed\b/.test(face)
    || /\bslab\b/.test(face)
    || /\bglass\b/.test(face);
}

/**
 * True when the stored catalog row clearly says this door is raised.
 * Incidental wording in profileDescription / profileNotes does not count.
 */
export function structuredFieldsSayRaised(input: DoorIdentityInput | null | undefined): boolean {
  const face = structuredCatalogFace(input);
  if (catalogFaceNamesOtherShape(face)) return false;
  if (/\braised\b/.test(face)) return true;
  return text(input?.panelConstruction).toLowerCase() === "raised";
}

export function resolveDoorShapeDecision(input: DoorIdentityInput | null | undefined): DoorShapeDecision {
  const explicit = text(input?.doorShape).toLowerCase();
  if ((DOOR_SHAPES as readonly string[]).includes(explicit)) {
    return { shape: explicit as DoorShape, source: "explicit" };
  }
  // Trust a structured Raised Panel / raised construction over AI notes that
  // happen to say "flat panel" or "recessed". An explicit doorShape still wins.
  if (structuredFieldsSayRaised(input)) return { shape: "raised", source: "distributor" };
  const description = [input?.doorStyle, input?.doorPanelType, input?.profileDescription, input?.profileNotes].map(text).join(" ");
  // A phrase that names the shape wins, whichever field it came from.
  const parsed = parseDistributorDoorShape(description);
  if (parsed) return { shape: parsed, source: "distributor" };
  // Glacier White is keyed by catalog id / DL-GW. A Shaker label on that row
  // must not flatten the raised panel the sample and DL catalog describe.
  if (isGlacierWhiteRaisedPanel(input)) return { shape: "raised", source: "glacier-default" };
  // The Aspen raised family is deliberate: its records say "Shaker" and build a
  // square raised panel (AW/AC), so it is settled before the shaker text below.
  if (isAspenRaisedDefault(input)) return { shape: "raised", source: "aspen-default" };
  const stored = text(input?.panelConstruction).toLowerCase();
  // A glass or slab build is never a shaker, whatever the door text says.
  if (stored === "glass" || stored === "slab") return { shape: stored, source: "distributor" };
  // A door whose own text says shaker is a shaker: the DL shaker firm rule (Tom,
  // Nov 21 2026) says every shaker door uses the DL shaker style, so a raised
  // count left on the row by an older import cannot turn that face into a raised
  // panel (Tom, Nov 28 2026: "not falling the DL shaker rule").
  if (/\bshaker\b/.test(description.toLowerCase())) return { shape: "recessed-shaker", source: "distributor" };
  if (stored === "raised") return { shape: "raised", source: "distributor" };
  if (stored === "flat") return { shape: "recessed-shaker", source: "distributor" };
  return { shape: "recessed-shaker", source: "guessed" };
}

/** renderHex, then a distributor hex, then the Aspen Charcoal sample, then the name map. */
export function resolveRenderHex(input: DoorIdentityInput | null | undefined): string | null {
  const override = exactHex(input?.renderHex);
  if (override) return override;
  const supplied = exactHex(input?.color);
  if (supplied) return supplied;
  if (isAspenCharcoalIdentity(input)) return "#2a211c";
  const named = matchCabinetColorName([input?.ourName, input?.name, input?.color, input?.finish, input?.woodSpecies].map(text).join(" "));
  return named;
}

export function resolvedDoorColorHex(input: DoorIdentityInput | null | undefined): string {
  return resolveRenderHex(input) ?? DEFAULT_CABINET_HEX;
}

export function doorRenderFingerprint(input: {
  version: string;
  source: DoorProfileSource;
  panel: string | null;
  doorStyle: string | null;
  finishHex: string | null;
  renderHex: string | null;
}): string {
  return [
    input.version,
    input.source,
    input.panel ?? "none",
    (input.doorStyle ?? "none").replace(/\|/g, "/"),
    (input.finishHex ?? "none").toLowerCase(),
    (input.renderHex ?? "none").toLowerCase(),
  ].join("|").slice(0, 128);
}

export function doorAuditFingerprintForStyle(input: DoorIdentityInput & { version: string }): string {
  const decision = resolveDoorShapeDecision(input);
  const panel = decision.shape === "recessed-shaker" ? "flat" : decision.shape;
  const renderHex = resolveRenderHex(input);
  return doorRenderFingerprint({
    version: input.version,
    source: decision.source,
    panel,
    doorStyle: text(input.doorStyle) || decision.shape,
    finishHex: resolvedDoorColorHex(input),
    renderHex,
  });
}

export const GRAY_CABINET_HEX = CABINET_NAME_COLORS.gray;
