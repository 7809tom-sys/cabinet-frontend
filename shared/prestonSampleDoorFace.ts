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
