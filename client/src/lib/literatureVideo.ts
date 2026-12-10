/**
 * Affiliate literature videos.
 *
 * The admin upload stores an MP4 as `video/mp4` (even when the browser leaves
 * `file.type` empty). Affiliates and the admin Open button play it from a
 * short-lived signed URL, never from the private storage path.
 */

export const LITERATURE_VIDEO_MIME = "video/mp4";

/** Decoded file limit shared with affiliateLiterature.adminUpload. */
export const LITERATURE_MAX_BYTES = 24 * 1024 * 1024;

/**
 * Kept as a prefix of the previous document list so existing document types
 * stay accepted, with MP4 added on the end.
 */
export const LITERATURE_FILE_ACCEPT = ".pdf,.docx,.xlsx,.pptx,.txt,application/pdf,.mp4,video/mp4";

export function formatLiteratureBytes(value: number): string {
  if (!Number.isFinite(value) || value < 1024) return `${Math.max(0, Math.round(value))} bytes`;
  if (value < 1024 * 1024) return `${Math.ceil(value / 1024)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

/** True when the row or the chosen file is an MP4 the library can play. */
export function isLiteratureVideo(mimeType?: string | null, filename?: string | null): boolean {
  const base = (mimeType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === LITERATURE_VIDEO_MIME) return true;
  return (filename ?? "").trim().toLowerCase().endsWith(".mp4");
}

/**
 * MIME sent to adminUpload. An MP4 is always `video/mp4`, including when the
 * browser reports an empty type or a codec parameter (`video/mp4;codecs=avc1`).
 * Other files keep the previous fallback.
 */
export function literatureUploadMime(file: { name: string; type: string }): string {
  if (isLiteratureVideo(file.type, file.name)) return LITERATURE_VIDEO_MIME;
  const type = file.type.trim();
  return type || "application/pdf";
}

/** Why a chosen file cannot be uploaded, or null when it can. */
export function literatureChoiceMessage(file: { name: string; type: string; size: number }): string | null {
  if (!Number.isFinite(file.size) || file.size < 1) {
    return "That file is empty. Choose a file between 1 byte and 24 MB.";
  }
  if (file.size > LITERATURE_MAX_BYTES) {
    return `That file is ${formatLiteratureBytes(file.size)}. Literature files, including MP4 videos, must be 24 MB or smaller.`;
  }
  const type = (file.type || "").split(";")[0]?.trim().toLowerCase() ?? "";
  const name = file.name.toLowerCase();
  const otherVideo = (type.startsWith("video/") || name.endsWith(".webm") || name.endsWith(".mov") || name.endsWith(".m4v"))
    && !isLiteratureVideo(file.type, file.name);
  if (otherVideo) return "Choose an MP4 video. Other video types cannot be added here.";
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
