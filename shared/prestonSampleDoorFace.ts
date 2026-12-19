import { isFrameFreeGrainTexture } from "./doorFrontFinish";

/** Skyline / Milestone line sold as Preston. See shared/shakerDoorBlueprint.ts. */
export const PRESTON_DISTRIBUTOR_ID = 180001;

export function isPrestonDistributor(input: {
  distributorId?: number | null;
  distributorName?: string | null;
}): boolean {
  if (input.distributorId === PRESTON_DISTRIBUTOR_ID) return true;
  return /\bpreston\b/i.test(input.distributorName ?? "");
}

/**
 * A Preston door photograph already contains the finish color, the wood grain,
 * and the door profile (including a top rail when the sample has one).
 * The compare pane and the 3D cabinet fronts draw that photograph as the door.
 * Grain tiles, DLC studio crops, and every other vendor stay on their own path.
 */
export function prestonDoorFrontCopiesSample(input: {
  distributorId?: number | null;
  distributorName?: string | null;
  samplePhotoUrl?: string | null;
}): boolean {
  if (!isPrestonDistributor(input)) return false;
  const url = (input.samplePhotoUrl ?? "").trim();
  if (!url) return false;
  if (url.startsWith("blob:")) return false;
  if (isFrameFreeGrainTexture(url)) return false;
  if (/\/dlc-fr2[26]\//i.test(url)) return false;
  if (/rustic_hickory_vertical_grain/i.test(url)) return false;
  return true;
}

/**
 * Skyline Milestone sample photographs (stored under door-samples/milestone/)
 * are a base cabinet's front: a drawer front on top, a reveal, then the door.
 * Measured across every Milestone sample, the reveal sits between 21% and 25%
 * of the image height, so the door is everything below 25.5%.
 */
export const PRESTON_COMPOSITE_SWATCH_DOOR_TOP = 0.255;
/** The drawer band of the same photo ends above the earliest reveal (21%). */
export const PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM = 0.2;

/**
 * Preston sample photos stored outside door-samples/milestone/ that are still a
 * drawer front over a door (same 400x750 swatch, reveal at about 23.6%).
 * Tom, Dec 15 2026: Treasure Chest / Aurum Vault (390009) showed a drawer on
 * every 3D wall door and a double drawer on every base because its photo was
 * drawn whole. Door-only photos (e.g. Shaker Gray 360001) must not be listed.
 */
export const PRESTON_COMPOSITE_SWATCH_MEDIA_IDS: readonly string[] = [
  "1785510786737_10279_c89fe895", // Treasure Chest / Aurum Vault (390009)
];

/**
 * Accepted copies of a Milestone drawer-over-door swatch whose stored filename
 * is not the Milestone path and not a media-library id. Aspen Charcoal /
 * Carbon Frost (390012) is the live case: the catalog sample is the Milestone
 * composite, but the accepted 3D face is this reference photograph, so every
 * wall door showed the sample's drawer until the copy was recognised.
 */
export const PRESTON_COMPOSITE_SWATCH_FILE_TOKENS: readonly string[] = [
  "aspen-charcoal-ac-door-reference", // Aspen Charcoal / Carbon Frost (390012)
];

export function isPrestonCompositeSwatch(url: string | null | undefined): boolean {
  const value = url ?? "";
  if (/\/door-samples\/milestone\//i.test(value)) return true;
  if (PRESTON_COMPOSITE_SWATCH_MEDIA_IDS.some((id) => value.includes(`/media-library/${id}`))) return true;
  return PRESTON_COMPOSITE_SWATCH_FILE_TOKENS.some((token) => value.includes(token));
}

/**
 * Texture window (three.js UV, flipY on) for one face of a Skyline Milestone
 * composite sample. Door faces take only the door band and drawer faces only
 * the drawer band, so a wall door, an oven's top doors or a base door never
 * show the sample's drawer. Any other photo returns null and keeps the whole
 * picture, because it already is a single door.
 */
export function prestonCompositeSwatchWindow(
  url: string | null | undefined,
  face: "door" | "drawer",
): { offsetX: number; offsetY: number; repeatX: number; repeatY: number } | null {
  if (!isPrestonCompositeSwatch(url)) return null;
  if (face === "drawer") {
    const top = 0.01;
    return {
      offsetX: 0,
      offsetY: 1 - PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM,
      repeatX: 1,
      repeatY: PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM - top,
    };
  }
  return { offsetX: 0, offsetY: 0, repeatX: 1, repeatY: 1 - PRESTON_COMPOSITE_SWATCH_DOOR_TOP };
}
