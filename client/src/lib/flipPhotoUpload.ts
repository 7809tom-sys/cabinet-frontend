/**
 * Prepare a kitchen photo in the browser before it leaves the phone.
 *
 * Re-encoding through a canvas strips EXIF (including GPS) and reduces an
 * ordinary phone photo to a manageable upload. The server repeats orientation
 * correction and metadata stripping with sharp; this is not the only line of
 * defence, but it means the original location-bearing file is never uploaded.
 */

const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;
/** Well under Vercel's 4.5 MB /api/* proxy request body limit. */
export const MAX_BASE64_BYTES = 2_800_000;
/** Raw-bytes fallback limit so the base64 form stays under MAX_BASE64_BYTES. */
const MAX_RAW_FALLBACK_BYTES = 2_000_000;

/** Step-down ladder tried in order until the encoded photo fits MAX_BASE64_BYTES. */
const ENCODE_LADDER: ReadonlyArray<{ edge: number; quality: number }> = [
  { edge: MAX_EDGE, quality: JPEG_QUALITY },
  { edge: MAX_EDGE, quality: 0.72 },
  { edge: MAX_EDGE, quality: 0.62 },
  { edge: 1280, quality: 0.72 },
  { edge: 1280, quality: 0.62 },
  { edge: 1280, quality: 0.5 },
  { edge: 1024, quality: 0.62 },
  { edge: 1024, quality: 0.5 },
];

export const HEIC_UNSUPPORTED_MESSAGE =
  "This phone saved the photo as HEIC, which this browser cannot convert. Choose a JPG photo from your gallery, or set your phone Camera Format to Most Compatible.";

export type PreparedFlipPhoto = {
  fileBase64: string;
  mimeType: "image/jpeg";
  width: number;
  height: number;
};

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("This photo could not be read."));
    reader.readAsDataURL(blob);
  });
}

function loadImage(file: File): Promise<{ image: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve({ image, cleanup: () => URL.revokeObjectURL(url) });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This photo could not be opened. Choose a JPG, PNG, or WEBP photo."));
    };
    image.src = url;
  });
}

type DecodedPhoto = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

/**
 * Decode the photo. createImageBitmap is tried first because it applies EXIF
 * orientation and, on iOS Safari, decodes HEIC natively. Falls back to an
 * <img> element when createImageBitmap is missing or fails.
 */
async function decodePhoto(file: File): Promise<DecodedPhoto> {
  if (typeof createImageBitmap === "function") {
    try {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch {
        bitmap = await createImageBitmap(file);
      }
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close?.(),
        };
      }
      bitmap.close?.();
    } catch {
      // Fall through to the <img> decoder.
    }
  }
  const { image, cleanup } = await loadImage(file);
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  if (!width || !height) {
    cleanup();
    throw new Error("This photo could not be opened. Choose a JPG, PNG, or WEBP photo.");
  }
  return { source: image, width, height, cleanup };
}

function fileExtension(file: File): string {
  const match = /\.([a-z0-9]+)$/i.exec(file.name || "");
  return match ? match[1].toLowerCase() : "";
}

function normalizedType(file: File): string {
  return (file.type || "").trim().toLowerCase();
}

/**
 * Phone cameras (Android/iOS via <input capture="environment">) often hand back
 * a file with a blank type or "application/octet-stream". Accept those, plus any
 * image/* type, and reject anything clearly non-image.
 */
export function isAcceptedFlipPhotoType(file: File): boolean {
  const type = normalizedType(file);
  if (type === "" || type === "application/octet-stream") return true;
  return type.startsWith("image/");
}

function looksLikeHeic(file: File): boolean {
  const type = normalizedType(file);
  if (type === "image/heic" || type === "image/heif" || type === "image/heic-sequence" || type === "image/heif-sequence") {
    return true;
  }
  const ext = fileExtension(file);
  return ext === "heic" || ext === "heif";
}

function looksLikeRawSafeImage(file: File): boolean {
  const type = normalizedType(file);
  if (type === "" || type === "application/octet-stream") {
    const ext = fileExtension(file);
    // Camera captures may have no extension either; only refuse known non-photo extensions.
    return ext === "" || ["jpg", "jpeg", "png", "webp"].includes(ext);
  }
  return ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(type);
}

async function encodeJpeg(
  decoded: DecodedPhoto,
  edge: number,
  quality: number,
): Promise<{ fileBase64: string; width: number; height: number }> {
  const scale = Math.min(1, edge / Math.max(decoded.width, decoded.height));
  const width = Math.max(1, Math.round(decoded.width * scale));
  const height = Math.max(1, Math.round(decoded.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not prepare the photo.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(decoded.source, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("This browser could not prepare the photo.");
  const dataUrl = await readBlobAsDataUrl(blob);
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error("This photo could not be prepared.");
  return { fileBase64: dataUrl.slice(comma + 1), width, height };
}

async function rawBytesFallback(file: File): Promise<PreparedFlipPhoto> {
  const dataUrl = await readBlobAsDataUrl(file);
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error("This photo could not be prepared.");
  const fileBase64 = dataUrl.slice(comma + 1);
  if (!fileBase64 || fileBase64.length > MAX_BASE64_BYTES) {
    throw new Error("This photo could not be opened. Choose a JPG, PNG, or WEBP photo.");
  }
  // Dimensions are unknown without decoding; the server reads them with sharp.
  return { fileBase64, mimeType: "image/jpeg", width: 0, height: 0 };
}

export async function prepareFlipPhotoUpload(
  file: File,
): Promise<PreparedFlipPhoto> {
  if (!isAcceptedFlipPhotoType(file)) {
    throw new Error("Choose a photo file such as JPG, PNG, or WEBP.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("This photo is too large. Choose one under 30 MB.");
  }

  let decoded: DecodedPhoto;
  try {
    decoded = await decodePhoto(file);
  } catch (decodeError) {
    if (looksLikeHeic(file)) {
      throw new Error(HEIC_UNSUPPORTED_MESSAGE);
    }
    if (file.size <= MAX_RAW_FALLBACK_BYTES && looksLikeRawSafeImage(file)) {
      // Let the server's sharp pipeline decode, orient and strip EXIF.
      return rawBytesFallback(file);
    }
    throw decodeError instanceof Error
      ? decodeError
      : new Error("This photo could not be opened. Choose a JPG, PNG, or WEBP photo.");
  }

  try {
    for (const step of ENCODE_LADDER) {
      const encoded = await encodeJpeg(decoded, step.edge, step.quality);
      if (encoded.fileBase64.length <= MAX_BASE64_BYTES) {
        return { ...encoded, mimeType: "image/jpeg" };
      }
    }
    throw new Error("This photo is too detailed to upload. Try taking it again or choose a smaller photo.");
  } finally {
    decoded.cleanup();
  }
}
