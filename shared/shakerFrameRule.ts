/**
 * Regular shaker vs raised panel vs skinny frame width (Tom, voice, Nov 21 2026,
 * 3:45 PM CT and 3:51 PM CT).
 *
 * - Raised panel door: a FIXED 2.5 inch frame (`RAISED_PANEL_FRAME_IN`), with the same
 *   skinny cap: min(2.5, 25% of the face) on a face under 12 inches.
 *
 * - Regular shaker door: a FIXED 2-3/4 inch rail and stile frame. A standard shaker
 *   request (no stored width, or a stored 2.75 or 3 inch width) always means 2.75.
 * - Skinny shaker door: a door face under 12 inches wide (confirm with Tom). Its frame
 *   is min(2.75, 25% of the face width) so the recessed center stays at least half the
 *   door wide. Rails equal stiles.
 *
 * A verified non-standard width (Slim Shaker's 1 inch, for example) is kept as is and
 * gets the same skinny cap. The last clamp (half the face less 0.01 ft) only stops a
 * frame from closing the opening on a tiny front.
 *
 * Pure inches, no imports, so the 3D Designer (client/src/lib/shakerRail.ts) and the
 * admin Door Box Blueprint (shared/doorBoxBlueprint.ts) share exactly one rule.
 */
export const REGULAR_SHAKER_FRAME_IN = 2.75;
/**
 * Five-piece-flat shaker drawer top and bottom rails: 1.6 in, matching the
 * measured sample photo, Tom, Dec 2 2026, 3:47 AM CT (standing rule 3:48 AM CT).
 * Hardcoded. Not a user or admin setting, and a style's stored railWidth must
 * not replace it. No per-door override. Drawer stiles stay at
 * REGULAR_SHAKER_FRAME_IN (2.75 in). A slab drawer front has no rails.
 */
export const SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN = 1.6;
/** Raised panel doors: a 2.5 inch rail and stile frame (Tom, voice, Nov 21 2026, 3:51 PM CT). */
export const RAISED_PANEL_FRAME_IN = 2.5;
export type FramedDoorKind = "shaker" | "raised";
/** Door faces narrower than this are skinny shaker doors. Confirm with Tom. */
export const SKINNY_SHAKER_FACE_BELOW_IN = 12;
/** A skinny door's frame is never wider than this share of its face width. */
export const SKINNY_SHAKER_FRAME_MAX_FACE_SHARE = 0.25;

const FACE_MARGIN_IN = 0.12; // 0.01 ft

/** Shrink one rail or stile so two of them cannot close the opening. */
function clampOpeningMember(memberIn: number, faceIn: number): number {
  return Math.max(0, Math.min(memberIn, faceIn / 2 - FACE_MARGIN_IN));
}

/** Drawer top and bottom rail height, inches. 1.6 in, unless the front is too short to keep an opening (under 3.44 in). */
export function shakerDrawerTopBottomRailIn(faceHeightIn: number): number {
  return clampOpeningMember(SHAKER_DRAWER_TOP_BOTTOM_RAIL_IN, faceHeightIn);
}

/** Drawer stile width, inches. The regular 2.75 in frame, unless the front is too narrow to keep an opening. */
export function shakerDrawerStileIn(faceWidthIn: number): number {
  return clampOpeningMember(REGULAR_SHAKER_FRAME_IN, faceWidthIn);
}

/** True for a stored width that is the standard shaker rail (2.75 or 3 in). */
function isStandardShakerWidth(inches: number): boolean {
  return Math.abs(inches - 2.75) < 0.02 || Math.abs(inches - 3) < 0.02;
}

export function isSkinnyShakerFace(faceWidthIn: number): boolean {
  return faceWidthIn < SKINNY_SHAKER_FACE_BELOW_IN;
}

/**
 * Rail and stile width, in inches, for a framed face of this size.
 * `kind` "raised" (raised panel door) uses the 2.5 inch frame instead of 2.75; a
 * stored 2.75 or 3 (the old shared default) or no stored width means 2.5 there too.
 */
export function shakerFrameWidthIn(
  faceWidthIn: number,
  faceHeightIn: number,
  requestedIn?: string | number | null,
  kind: FramedDoorKind = "shaker",
): number {
  const requested = Number(requestedIn);
  const hasOwn = requestedIn != null && requestedIn !== "" && Number.isFinite(requested) && requested > 0;
  const base = kind === "raised" ? RAISED_PANEL_FRAME_IN : REGULAR_SHAKER_FRAME_IN;
  let frame = !hasOwn || isStandardShakerWidth(requested) ? base : requested;
  if (isSkinnyShakerFace(faceWidthIn)) frame = Math.min(frame, faceWidthIn * SKINNY_SHAKER_FRAME_MAX_FACE_SHARE);
  return Math.max(0, Math.min(frame, faceWidthIn / 2 - FACE_MARGIN_IN, faceHeightIn / 2 - FACE_MARGIN_IN));
}
