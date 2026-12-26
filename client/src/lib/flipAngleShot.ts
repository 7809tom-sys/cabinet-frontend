/**
 * Flip My Kitchen angle-shot helpers.
 *
 * Backend detection can flag an oblique wall photo. A lightweight canvas
 * edge-slope check can also flag the uploaded file before detection. Neither
 * path blocks upload, detection, or layout review.
 */

/** Soft note only. Wide and corner photos are auto-sliced; this never blocks upload or detection. */
export const FLIP_ANGLE_SHOT_WARNING =
  "This photo includes more than one wall or a corner. Flip can still read it.";

export const FLIP_STRAIGHT_ON_SHOOTING_TIP =
  "A wide or corner photo is fine. Flip slices multi-wall shots automatically.";

export const FLIP_ANGLE_SHOT_REUPLOAD_HINT =
  "You can keep this photo. Detection still runs, and you can replace it later if you want a closer shot of one wall.";

/** Show the backend detection error as-is. Never replace a timeout with a straight-on hint. */
export function flipDetectionFailureMessage(error: unknown, fallback = "The AI could not read this wall."): string {
  if (error instanceof Error && error.message.trim()) return error.message.trim();
  if (typeof error === "string" && error.trim()) return error.trim();
  return fallback;
}

export type FlipAngleShotDetectionLike = {
  isAngleShot?: boolean | null;
  cameraAngle?: string | null;
  angleWarning?: string | boolean | null;
  warnings?: unknown;
} | null | undefined;

function warningMentionsAngleShot(value: unknown): boolean {
  return typeof value === "string" && value.includes("Angle shot");
}

/** True when the backend detection result itself indicates an angle shot. */
export function detectionIndicatesAngleShot(detection: FlipAngleShotDetectionLike): boolean {
  if (!detection || typeof detection !== "object") return false;
  if (detection.isAngleShot === true) return true;
  if (detection.cameraAngle === "angled") return true;
  if (detection.angleWarning === true) return true;
  if (typeof detection.angleWarning === "string" && detection.angleWarning.trim()) return true;
  if (Array.isArray(detection.warnings) && detection.warnings.some(warningMentionsAngleShot)) {
    return true;
  }
  return false;
}

function foldEdgeAngleDegrees(angle: number): number {
  let folded = angle;
  if (folded > 90) folded -= 180;
  if (folded < -90) folded += 180;
  return folded;
}

/**
 * Pure edge-slope heuristic. Straight-on cabinet photos are dominated by
 * near-horizontal and near-vertical lines. Strong oblique structure, or
 * "horizontal" cabinet/wall lines that are actually tilted, flag an angle shot.
 */
export function analyzeFlipPhotoAngleFromRgba(
  data: ArrayLike<number>,
  width: number,
  height: number,
): boolean {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 16 || height < 16) {
    return false;
  }
  const pixelCount = width * height;
  if (data.length < pixelCount * 4) return false;

  const gray = new Float32Array(pixelCount);
  for (let i = 0, p = 0; i < pixelCount; i += 1, p += 4) {
    gray[i] = 0.299 * data[p]! + 0.587 * data[p + 1]! + 0.114 * data[p + 2]!;
  }

  let strong = 0;
  let nearHorizontal = 0;
  let tiltedHorizontal = 0;
  let oblique = 0;
  const magnitudeThreshold = 48;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const gx =
        -gray[i - width - 1]! +
        gray[i - width + 1]! +
        -2 * gray[i - 1]! +
        2 * gray[i + 1]! +
        -gray[i + width - 1]! +
        gray[i + width + 1]!;
      const gy =
        -gray[i - width - 1]! +
        -2 * gray[i - width]! +
        -gray[i - width + 1]! +
        gray[i + width - 1]! +
        2 * gray[i + width]! +
        gray[i + width + 1]!;
      const magnitude = Math.hypot(gx, gy);
      if (magnitude < magnitudeThreshold) continue;
      strong += 1;

      // Edge direction is perpendicular to the gradient.
      const edgeAngle = foldEdgeAngleDegrees((Math.atan2(gx, -gy) * 180) / Math.PI);
      const fromHorizontal = Math.abs(edgeAngle);
      const fromVertical = 90 - fromHorizontal;
      if (fromHorizontal <= 35) {
        nearHorizontal += 1;
        if (fromHorizontal >= 12) tiltedHorizontal += 1;
      } else if (fromHorizontal > 18 && fromVertical > 18) {
        oblique += 1;
      }
    }
  }

  if (strong < 40) return false;
  const tiltedShare = nearHorizontal > 0 ? tiltedHorizontal / nearHorizontal : 0;
  const obliqueShare = oblique / strong;
  return (nearHorizontal >= 20 && tiltedShare >= 0.55) || obliqueShare >= 0.42;
}

function loadImageFromFile(file: File): Promise<{ image: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve({ image, cleanup: () => URL.revokeObjectURL(url) });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("angle-check-decode-failed"));
    };
    image.src = url;
  });
}

/**
 * Client-side perspective check on the uploaded photo. Always resolves; any
 * decode/canvas failure returns false so upload and tests keep going.
 */
export async function detectFlipPhotoAngleShot(file: File): Promise<boolean> {
  try {
    if (typeof document === "undefined") return false;
    const { image, cleanup } = await loadImageFromFile(file);
    try {
      const sourceWidth = image.naturalWidth || image.width;
      const sourceHeight = image.naturalHeight || image.height;
      if (!sourceWidth || !sourceHeight) return false;
      const maxEdge = 192;
      const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
      const width = Math.max(16, Math.round(sourceWidth * scale));
      const height = Math.max(16, Math.round(sourceHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return false;
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height);
      return analyzeFlipPhotoAngleFromRgba(pixels.data, width, height);
    } finally {
      cleanup();
    }
  } catch {
    return false;
  }
}
