/**
 * Milestone Cabinetry Crystal Glass (style 390027, code CG, distributor 180001).
 *
 * The glass type is one setting for the whole style, not per cabinet. Interior
 * lighting is a plan-wide picture of empty shelves. It is not a product and
 * never adds a SKU or takeoff line.
 */

import { matchCabinetColorName } from "./cabinetColorNames";
import { exactDoorFinishHex } from "./doorStyleAppearance";

export const MILESTONE_CRYSTAL_GLASS_STYLE_ID = 390027;
export const MILESTONE_DISTRIBUTOR_ID = 180001;
export const CRYSTAL_GLASS_STYLE_CODE = "CG";
export const MIDNIGHT_GLASS_STYLE_ID = 390028;

export const CRYSTAL_GLASS_TYPES = ["ribbed", "clear", "frosted"] as const;
export type CrystalGlassType = (typeof CRYSTAL_GLASS_TYPES)[number];
export const DEFAULT_CRYSTAL_GLASS_TYPE: CrystalGlassType = "ribbed";

/** Thin painted frame, about 0.7 in, against a 2.75 in shaker rail. */
export const CRYSTAL_GLASS_FRAME_IN = 0.7;
/** Black until a finish color is actually chosen. */
export const CRYSTAL_GLASS_UNFINISHED_FRAME = "#111111";

/**
 * Swatch-table neutrals written onto Crystal Glass while its finish is still
 * "Matching" and no one has picked a color. They are not a chosen finish.
 */
const UNCHOSEN_FINISH_HEX = new Set(["#f2f0ea", "#e1e0de", "#f6f3ed"]);

const STORAGE_KEY = "milestoneCrystalGlassType.v1";

export type CrystalGlassStyleInput = {
  id?: number | null;
  distributorId?: number | null;
  styleCode?: string | null;
  code?: string | null;
  ourName?: string | null;
  name?: string | null;
  finish?: string | null;
  color?: string | null;
  renderHex?: string | null;
  doorColorSource?: string | null;
  doorColorSourceValue?: unknown;
};

export type CrystalGlassDoorSettings = {
  glassType: CrystalGlassType;
  frameColor: string;
  interiorLight: boolean;
};

type Store = Pick<Storage, "getItem" | "setItem">;

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function browserStore(): Store | null {
  return typeof localStorage === "undefined" ? null : localStorage;
}

/** Milestone Crystal Glass only. Midnight Glass, the Drism Clear alias, and GD add-ons do not match. */
export function isMilestoneCrystalGlass(style: CrystalGlassStyleInput | null | undefined): boolean {
  if (!style) return false;
  const id = typeof style.id === "number" ? style.id : null;
  if (id === MIDNIGHT_GLASS_STYLE_ID) return false;
  if (id === MILESTONE_CRYSTAL_GLASS_STYLE_ID) return true;
  const code = text(style.styleCode || style.code).toUpperCase();
  const name = `${text(style.ourName)} ${text(style.name)}`.toLowerCase();
  if (code === "MG" || /\bmidnight\b/.test(name)) return false;
  const distributorId = typeof style.distributorId === "number" ? style.distributorId : null;
  if (distributorId !== MILESTONE_DISTRIBUTOR_ID) return false;
  return code === CRYSTAL_GLASS_STYLE_CODE || /\bcrystal glass\b/.test(name);
}

export function normalizeCrystalGlassType(value: unknown): CrystalGlassType {
  return crystalGlassTypeOrNull(value) ?? DEFAULT_CRYSTAL_GLASS_TYPE;
}

export function crystalGlassTypeOrNull(value: unknown): CrystalGlassType | null {
  const raw = text(value).toLowerCase();
  return raw === "ribbed" || raw === "clear" || raw === "frosted" ? raw : null;
}

function hexFromSourceValue(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const hex = (value as { hex?: unknown }).hex;
  return typeof hex === "string" ? exactDoorFinishHex(hex) : null;
}

function userPickedFinishHex(style: CrystalGlassStyleInput): string | null {
  const source = text(style.doorColorSource).toLowerCase();
  if (source !== "hex" && source !== "paint-brand" && source !== "sherwin-williams") return null;
  return hexFromSourceValue(style.doorColorSourceValue) ?? exactDoorFinishHex(style.renderHex, style.color);
}

/**
 * The door frame follows a chosen finish. "Matching" with no color, and the
 * automatic off-white swatch, stay black.
 */
export function crystalGlassFrameColor(style: CrystalGlassStyleInput | null | undefined): string {
  if (!style) return CRYSTAL_GLASS_UNFINISHED_FRAME;
  const picked = userPickedFinishHex(style);
  if (picked) return picked;
  const finish = text(style.finish);
  const matching = finish.length === 0 || /^matching$/i.test(finish);
  const explicit = exactDoorFinishHex(style.renderHex, style.color);
  if (explicit && !(matching && UNCHOSEN_FINISH_HEX.has(explicit.toLowerCase()))) return explicit;
  if (!matching) {
    const named = matchCabinetColorName(finish) ?? matchCabinetColorName(style.color);
    if (named) return named;
  }
  return CRYSTAL_GLASS_UNFINISHED_FRAME;
}

/** Empty shelves behind the glass. No dishes. Taller wall doors get more shelves. */
export function crystalGlassEmptyShelfCount(heightIn: number): number {
  if (!Number.isFinite(heightIn) || heightIn < 12) return 0;
  if (heightIn < 21) return 1;
  if (heightIn < 33) return 2;
  return 3;
}

export function planUsesMilestoneCrystalGlass(
  styleIds: readonly (number | null | undefined)[],
  styles?: readonly CrystalGlassStyleInput[] | null,
): boolean {
  const byId = new Map<number, CrystalGlassStyleInput>();
  for (const style of styles ?? []) {
    if (typeof style.id === "number") byId.set(style.id, style);
  }
  for (let index = 0; index < styleIds.length; index += 1) {
    const id = styleIds[index];
    if (typeof id !== "number") continue;
    if (isMilestoneCrystalGlass({ ...byId.get(id), id })) return true;
  }
  return false;
}

export function withCrystalGlassDoorProfile<T extends object | null | undefined>(
  style: CrystalGlassStyleInput | null | undefined,
  profile: T,
  settings: { glassType?: unknown; interiorLight?: boolean },
): T {
  if (!profile || !isMilestoneCrystalGlass(style)) return profile;
  const crystalGlass: CrystalGlassDoorSettings = {
    glassType: normalizeCrystalGlassType(settings.glassType),
    frameColor: crystalGlassFrameColor(style),
    interiorLight: settings.interiorLight === true,
  };
  return { ...(profile as object), crystalGlass } as T;
}

export function readCrystalGlassPlanSettings(source: unknown): {
  glassType: CrystalGlassType | null;
  interiorLight: boolean | null;
} {
  if (!source || typeof source !== "object") return { glassType: null, interiorLight: null };
  const record = source as Record<string, unknown>;
  return {
    glassType: crystalGlassTypeOrNull(record.crystalGlassType),
    interiorLight: typeof record.crystalGlassInteriorLight === "boolean" ? record.crystalGlassInteriorLight : null,
  };
}

export function readCrystalGlassType(
  styleId: number | string = MILESTONE_CRYSTAL_GLASS_STYLE_ID,
  store: Store | null = browserStore(),
): CrystalGlassType {
  try {
    const all = JSON.parse(store?.getItem(STORAGE_KEY) ?? "{}") as Record<string, unknown>;
    return normalizeCrystalGlassType(all[String(styleId)]);
  } catch {
    return DEFAULT_CRYSTAL_GLASS_TYPE;
  }
}

export function saveCrystalGlassType(
  styleId: number | string,
  glassType: CrystalGlassType,
  store: Store | null = browserStore(),
) {
  if (!store) return;
  let all: Record<string, CrystalGlassType> = {};
  try {
    all = JSON.parse(store.getItem(STORAGE_KEY) ?? "{}") as Record<string, CrystalGlassType>;
  } catch {
    all = {};
  }
  all[String(styleId)] = normalizeCrystalGlassType(glassType);
  store.setItem(STORAGE_KEY, JSON.stringify(all));
}

/** Interior lighting is visual only. It never becomes a priced line. */
export function crystalGlassInteriorLightTakeoff(): null {
  return null;
}
