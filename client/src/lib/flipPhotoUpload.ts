/**
 * Prepare a kitchen photo in the browser before it leaves the phone.
 *
 * Re-encoding through a canvas strips EXIF (including GPS) and reduces an
 * ordinary phone photo to a manageable upload. The server repeats orientation
 * correction and metadata stripping with sharp; this is not the only line of
 * defence, but it means the original location-bearing file is never uploaded.
 */

const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const MAX_EDGE = 2400;
const JPEG_QUALITY = 0.86;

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

export async function prepareFlipPhotoUpload(
  file: File,
): Promise<PreparedFlipPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a photo file such as JPG, PNG, or WEBP.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("This photo is too large. Choose one under 30 MB.");
  }

  const { image, cleanup } = await loadImage(file);
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the photo.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
    if (!blob) throw new Error("This browser could not prepare the photo.");
    const dataUrl = await readBlobAsDataUrl(blob);
    const comma = dataUrl.indexOf(",");
    if (comma < 0) throw new Error("This photo could not be prepared.");
    return {
      fileBase64: dataUrl.slice(comma + 1),
      mimeType: "image/jpeg",
      width,
      height,
    };
  } finally {
    cleanup();
  }
}
