/**
 * Affiliate literature files.
 *
 * The admin upload stores an MP4 as `video/mp4`, and a PNG, JPG/JPEG, or WebP
 * as `image/png`, `image/jpeg`, or `image/webp`, even when the browser leaves
 * `file.type` empty or reports `image/jpg`. AVIF is accepted in the picker and
 * converted to PNG before upload. Affiliates and the admin Open, View, and
 * Play buttons use a short-lived signed URL, never the private storage path.
 */

import { isAvifUpload } from "./avifUpload";

export const LITERATURE_VIDEO_MIME = "video/mp4";
export const LITERATURE_PNG_MIME = "image/png";
export const LITERATURE_JPEG_MIME = "image/jpeg";
export const LITERATURE_WEBP_MIME = "image/webp";

/** Shown when the chosen file is an image this library cannot store. */
export const LITERATURE_UNSUPPORTED_IMAGE_MESSAGE =
  "Choose a PNG, JPG, WebP, or AVIF image. SVG, HEIC, and other image types cannot be added here.";

/** Decoded file limit shared with affiliateLiterature.adminUpload. */
export const LITERATURE_MAX_BYTES = 24 * 1024 * 1024;

/**
 * Document types stay at the front and MP4 follows them, so existing document
 * and video acceptance is unchanged. PNG, JPG/JPEG, and WebP are added after.
 */
export const LITERATURE_FILE_ACCEPT = ".pdf,.docx,.xlsx,.pptx,.txt,application/pdf,.mp4,video/mp4,.png,.jpg,.jpeg,.webp,.avif,image/png,image/jpeg,image/webp,image/avif";

export function formatLiteratureBytes(value: number): string {
  if (!Number.isFinite(value) || value < 1024) return `${Math.max(0, Math.round(value))} bytes`;
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

/** True when the row or the chosen file is an MP4 the library can play. */
export function isLiteratureVideo(mimeType?: string | null, filename?: string | null): boolean {
  const base = declaredLiteratureMime(mimeType);
  if (base === LITERATURE_VIDEO_MIME) return true;
  return literatureExtension(filename) === ".mp4";
}

/**
 * PNG, JPG/JPEG, or WebP stored for this row or file.
 * `.jpg` and `.jpeg` both become `image/jpeg`. `image/jpg` does too.
 * An explicit unsupported image type (SVG, HEIC, GIF) stays null so the
 * caller can reject it instead of guessing from the filename.
 */
export function literatureImageMime(mimeType?: string | null, filename?: string | null): string | null {
  const base = declaredLiteratureMime(mimeType);
  if (base === LITERATURE_PNG_MIME) return LITERATURE_PNG_MIME;
  if (base === LITERATURE_WEBP_MIME) return LITERATURE_WEBP_MIME;
  if (base === LITERATURE_JPEG_MIME || base === "image/jpg") return LITERATURE_JPEG_MIME;
  if (base.startsWith("image/")) return null;
  if (base !== "" && base !== "application/octet-stream") return null;
  const ext = literatureExtension(filename);
  if (ext === ".png") return LITERATURE_PNG_MIME;
  if (ext === ".jpg" || ext === ".jpeg") return LITERATURE_JPEG_MIME;
  if (ext === ".webp") return LITERATURE_WEBP_MIME;
  return null;
}

/** True when the row or the chosen file is a PNG, JPG/JPEG, or WebP image. */
export function isLiteratureImage(mimeType?: string | null, filename?: string | null): boolean {
  return literatureImageMime(mimeType, filename) != null;
}

/** Label in front of a chosen filename: "MP4 video · ", "PNG image · ", or "". */
export function literatureSelectionPrefix(file: { name: string; type: string }): string {
  if (isLiteratureVideo(file.type, file.name)) return "MP4 video · ";
  const mime = literatureImageMime(file.type, file.name);
  if (mime === LITERATURE_PNG_MIME) return "PNG image · ";
  if (mime === LITERATURE_JPEG_MIME) return "JPG image · ";
  if (mime === LITERATURE_WEBP_MIME) return "WebP image · ";
  return "";
}

/**
 * MIME sent to adminUpload. An MP4 is always `video/mp4`, including when the
 * browser reports an empty type or a codec parameter (`video/mp4;codecs=avc1`).
 * A supported image is always `image/png`, `image/jpeg`, or `image/webp`.
 * Other files keep the previous fallback.
 */
export function literatureUploadMime(file: { name: string; type: string }): string {
  if (isLiteratureVideo(file.type, file.name)) return LITERATURE_VIDEO_MIME;
  const image = literatureImageMime(file.type, file.name);
  if (image) return image;
  const type = file.type.trim();
  return type || "application/pdf";
}

function declaredLiteratureMime(mimeType?: string | null): string {
  return (mimeType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
}

function literatureExtension(filename?: string | null): string {
  const name = (filename ?? "").trim().toLowerCase();
  const slash = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  const base = slash >= 0 ? name.slice(slash + 1) : name;
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? base.slice(dot) : "";
}

const UNSUPPORTED_IMAGE_EXTENSIONS = new Set([
  ".svg", ".svgz", ".heic", ".heif", ".gif", ".bmp", ".tif", ".tiff", ".ico", ".jfif",
]);

function isUnsupportedLiteratureImage(file: { name: string; type: string }): boolean {
  if (isLiteratureVideo(file.type, file.name) || literatureImageMime(file.type, file.name)) return false;
  if (isAvifUpload(file)) return false;
  const base = declaredLiteratureMime(file.type);
  if (base.startsWith("image/")) return true;
  return UNSUPPORTED_IMAGE_EXTENSIONS.has(literatureExtension(file.name));
}

/** Why a chosen file cannot be uploaded, or null when it can. */
export function literatureChoiceMessage(file: { name: string; type: string; size: number }): string | null {
  if (!Number.isFinite(file.size) || file.size < 1) {
    return "That file is empty. Choose a file between 1 byte and 24 MB.";
  }
  if (file.size > LITERATURE_MAX_BYTES) {
    return `That file is ${formatLiteratureBytes(file.size)}. Literature files, including PNG, JPG, WebP, and AVIF images and MP4 videos, must be 24 MB or smaller.`;
  }
  const type = declaredLiteratureMime(file.type);
  const name = file.name.toLowerCase();
  const otherVideo = (type.startsWith("video/") || name.endsWith(".webm") || name.endsWith(".mov") || name.endsWith(".m4v"))
    && !isLiteratureVideo(file.type, file.name);
  if (otherVideo) return "Choose an MP4 video. Other video types cannot be added here.";
  if (isUnsupportedLiteratureImage(file)) return LITERATURE_UNSUPPORTED_IMAGE_MESSAGE;
  return null;
}

type CodedError = { message?: string; data?: { code?: string } | null };

/**
 * Copy for a failed open or play.
 * NOT_FOUND is the unavailable document, UNAUTHORIZED is signed out, and
 * FORBIDDEN is someone who is not an affiliate.
 */
export function literatureOpenMessage(error: unknown, fallback: string): string {
  const coded = (error ?? null) as CodedError | null;
  const code = coded?.data?.code;
  const message = error instanceof Error
    ? error.message
    : typeof coded?.message === "string"
      ? coded.message
      : "";
  if (code === "NOT_FOUND" || message === "That document is not available.") return "That document is not available.";
  if (code === "UNAUTHORIZED") return "You are signed out. Sign in to open this.";
  if (code === "FORBIDDEN") return "Only affiliates can open this.";
  return message || fallback;
}

/** Read a file as a data URL, reporting 0–100 while the bytes are loaded. */
export function readLiteratureDataUrl(file: Blob, onProgress?: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    };
    reader.onload = () => {
      onProgress?.(100);
      const result = reader.result;
      if (typeof result !== "string" || result.length === 0) {
        reject(new Error("Could not read the selected file."));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}
