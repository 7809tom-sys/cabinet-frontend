/**
 * Browser-side AVIF upload conversion.
 *
 * Upload endpoints, PDFs, emails, and 3D textures already accept PNG. AVIF is
 * converted to PNG on pick so those consumers keep working without backend
 * AVIF support. JPEG, PNG, WebP, GIF, SVG, and PDF files are left unchanged.
 */

export const AVIF_MIME = "image/avif";
export const AVIF_FILE_ACCEPT = "image/avif,.avif";
export const JPEG_PNG_WEBP_AVIF_ACCEPT = `image/jpeg,image/png,image/webp,${AVIF_FILE_ACCEPT}`;
export const CONVERTED_AVIF_MIME = "image/png";

export const AVIF_CONVERT_FAILED_MESSAGE =
  "This browser could not convert that AVIF photo. Try a JPEG, PNG, or WebP file instead.";

export class AvifConversionError extends Error {
  constructor(message = AVIF_CONVERT_FAILED_MESSAGE) {
    super(message);
    this.name = "AvifConversionError";
  }
}

export type AvifUploadLike = {
  name?: string | null;
  type?: string | null;
};

export type DecodedAvifImage = {
  width: number;
  height: number;
  draw: (context: CanvasRenderingContext2D) => void;
  close?: () => void;
};

export type AvifConverterDeps = {
  decode?: (file: Blob) => Promise<DecodedAvifImage>;
  encodePng?: (canvas: HTMLCanvasElement) => Promise<Blob>;
  createCanvas?: (width: number, height: number) => HTMLCanvasElement;
};

function declaredMime(type?: string | null): string {
  return (type ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
}

function fileExtension(name?: string | null): string {
  const trimmed = (name ?? "").trim().toLowerCase();
  const slash = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  const base = slash >= 0 ? trimmed.slice(slash + 1) : trimmed;
  const dot = base.lastIndexOf(".");
  return dot >= 0 ? base.slice(dot) : "";
}

/** True when the file is AVIF by MIME type, or by `.avif` when the type is empty. */
export function isAvifUpload(file: AvifUploadLike | null | undefined): boolean {
  if (!file) return false;
  const mime = declaredMime(file.type);
  if (mime === AVIF_MIME) return true;
  if (mime && mime !== "application/octet-stream") return false;
  return fileExtension(file.name) === ".avif";
}

/** Image picker check that also treats an empty-type `.avif` file as an image. */
export function isLikelyImageUpload(file: AvifUploadLike | null | undefined): boolean {
  if (!file) return false;
  if (isAvifUpload(file)) return true;
  return declaredMime(file.type).startsWith("image/");
}

export function avifUploadErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return AVIF_CONVERT_FAILED_MESSAGE;
}

export function pngNameFromAvif(name?: string | null): string {
  const trimmed = (name ?? "").trim() || "image.avif";
  if (/\.avif$/i.test(trimmed)) return trimmed.replace(/\.avif$/i, ".png");
  const withoutExt = trimmed.replace(/\.[^.]+$/, "");
  return `${withoutExt || "image"}.png`;
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (typeof Image === "undefined") {
      reject(new AvifConversionError());
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new AvifConversionError());
    image.src = url;
  });
}

async function decodeAvifInBrowser(file: Blob): Promise<DecodedAvifImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          width: bitmap.width,
          height: bitmap.height,
          draw: (context) => context.drawImage(bitmap, 0, 0),
          close: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
      // Fall through to the Image element path.
    }
  }

  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    throw new AvifConversionError();
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await loadHtmlImage(url);
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (width < 1 || height < 1) throw new AvifConversionError();
    return {
      width,
      height,
      draw: (context) => context.drawImage(image, 0, 0),
    };
  } catch (error) {
    if (error instanceof AvifConversionError) throw error;
    throw new AvifConversionError();
  } finally {
    URL.revokeObjectURL(url);
  }
}

function defaultCreateCanvas(width: number, height: number): HTMLCanvasElement {
  if (typeof document === "undefined") throw new AvifConversionError();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function encodeCanvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== "function") {
      reject(new AvifConversionError());
      return;
    }
    canvas.toBlob((blob) => {
      if (!blob || blob.size < 1) {
        reject(new AvifConversionError());
        return;
      }
      resolve(blob);
    }, CONVERTED_AVIF_MIME);
  });
}

/** Decode an AVIF file and return a PNG `File` with a matching name and MIME type. */
export async function convertAvifToPng(file: File, deps: AvifConverterDeps = {}): Promise<File> {
  const decode = deps.decode ?? decodeAvifInBrowser;
  const encodePng = deps.encodePng ?? encodeCanvasPng;
  const createCanvas = deps.createCanvas ?? defaultCreateCanvas;

  let decoded: DecodedAvifImage | null = null;
  try {
    decoded = await decode(file);
    if (!decoded || decoded.width < 1 || decoded.height < 1) {
      throw new AvifConversionError();
    }
    const canvas = createCanvas(decoded.width, decoded.height);
    const context = canvas.getContext("2d");
    if (!context) throw new AvifConversionError();
    decoded.draw(context);
    const blob = await encodePng(canvas);
    if (!blob || blob.size < 1) throw new AvifConversionError();
    return new File([blob], pngNameFromAvif(file.name), {
      type: CONVERTED_AVIF_MIME,
      lastModified: file.lastModified,
    });
  } catch (error) {
    if (error instanceof AvifConversionError) throw error;
    throw new AvifConversionError();
  } finally {
    decoded?.close?.();
  }
}

/**
 * Convert AVIF uploads to PNG. Every other file is returned unchanged,
 * including JPEG, PNG, WebP, GIF, SVG, and PDF.
 */
export async function prepareImageUploadFile(file: File, deps?: AvifConverterDeps): Promise<File> {
  if (!isAvifUpload(file)) return file;
  return convertAvifToPng(file, deps);
}

export async function prepareImageUploadFiles(files: readonly File[], deps?: AvifConverterDeps): Promise<File[]> {
  const prepared: File[] = [];
  for (const file of files) prepared.push(await prepareImageUploadFile(file, deps));
  return prepared;
}
