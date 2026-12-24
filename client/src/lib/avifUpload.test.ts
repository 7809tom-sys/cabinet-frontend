import { describe, expect, it } from "vitest";
import {
  AVIF_CONVERT_FAILED_MESSAGE,
  AVIF_FILE_ACCEPT,
  CONVERTED_AVIF_MIME,
  JPEG_PNG_WEBP_AVIF_ACCEPT,
  convertAvifToPng,
  isAvifUpload,
  isLikelyImageUpload,
  pngNameFromAvif,
  prepareImageUploadFile,
  prepareImageUploadFiles,
  type AvifConverterDeps,
} from "./avifUpload";

function avifFile(name = "finish.avif", type = "image/avif") {
  return new File(["avif-bytes"], name, { type, lastModified: 1_700_000_000_000 });
}

function fakeCanvas(width: number, height: number): HTMLCanvasElement {
  return {
    width,
    height,
    getContext: () => ({
      drawImage: () => undefined,
    }),
  } as unknown as HTMLCanvasElement;
}

const successfulDeps: AvifConverterDeps = {
  decode: async () => ({
    width: 4,
    height: 3,
    draw: () => undefined,
  }),
  createCanvas: (width, height) => fakeCanvas(width, height),
  encodePng: async () => new Blob(["png-bytes"], { type: "image/png" }),
};

describe("AVIF upload detection", () => {
  it("detects image/avif and an empty type with a .avif extension", () => {
    expect(isAvifUpload({ name: "door.avif", type: "image/avif" })).toBe(true);
    expect(isAvifUpload({ name: "door.AVIF", type: "" })).toBe(true);
    expect(isAvifUpload({ name: "door.avif", type: "application/octet-stream" })).toBe(true);
    expect(isAvifUpload({ name: "door.avif", type: "image/avif;codecs=av01" })).toBe(true);
    expect(isAvifUpload({ name: "door.jpg", type: "image/jpeg" })).toBe(false);
    expect(isAvifUpload({ name: "door.png", type: "" })).toBe(false);
    expect(isAvifUpload({ name: "notes.pdf", type: "application/pdf" })).toBe(false);
    expect(isLikelyImageUpload({ name: "door.avif", type: "" })).toBe(true);
    expect(isLikelyImageUpload({ name: "door.jpg", type: "image/jpeg" })).toBe(true);
    expect(isLikelyImageUpload({ name: "notes.pdf", type: "application/pdf" })).toBe(false);
  });

  it("rewrites the converted filename to .png", () => {
    expect(pngNameFromAvif("Showroom Finish.AVIF")).toBe("Showroom Finish.png");
    expect(pngNameFromAvif("photo")).toBe("photo.png");
    expect(JPEG_PNG_WEBP_AVIF_ACCEPT).toContain(AVIF_FILE_ACCEPT);
  });
});

describe("AVIF upload conversion", () => {
  it("leaves JPEG, PNG, WebP, GIF, SVG, and PDF files untouched", async () => {
    const files = [
      new File(["jpeg"], "door.jpg", { type: "image/jpeg" }),
      new File(["png"], "door.png", { type: "image/png" }),
      new File(["webp"], "door.webp", { type: "image/webp" }),
      new File(["gif"], "door.gif", { type: "image/gif" }),
      new File(["svg"], "logo.svg", { type: "image/svg+xml" }),
      new File(["pdf"], "guide.pdf", { type: "application/pdf" }),
    ];
    for (const file of files) {
      expect(await prepareImageUploadFile(file, successfulDeps)).toBe(file);
    }
    expect(await prepareImageUploadFiles(files, successfulDeps)).toEqual(files);
  });

  it("converts AVIF to a PNG file with a .png name and image/png type", async () => {
    const source = avifFile("showroom-finish.avif", "");
    const converted = await prepareImageUploadFile(source, successfulDeps);
    expect(converted).not.toBe(source);
    expect(converted.name).toBe("showroom-finish.png");
    expect(converted.type).toBe(CONVERTED_AVIF_MIME);
    expect(converted.size).toBeGreaterThan(0);
    expect(converted.lastModified).toBe(source.lastModified);
  });

  it("fails with a clear message when the AVIF cannot be decoded", async () => {
    await expect(convertAvifToPng(avifFile(), {
      decode: async () => {
        throw new Error("decode failed");
      },
    })).rejects.toThrow(AVIF_CONVERT_FAILED_MESSAGE);

    await expect(prepareImageUploadFile(avifFile("broken.avif", "image/avif"), {
      decode: async () => ({ width: 0, height: 0, draw: () => undefined }),
      createCanvas: (width, height) => fakeCanvas(width, height),
      encodePng: async () => new Blob(["png-bytes"], { type: "image/png" }),
    })).rejects.toThrow(/could not convert that AVIF photo/i);
  });

  it("fails with a clear message when PNG encoding returns nothing", async () => {
    await expect(convertAvifToPng(avifFile(), {
      ...successfulDeps,
      encodePng: async () => new Blob([], { type: "image/png" }),
    })).rejects.toThrow(AVIF_CONVERT_FAILED_MESSAGE);
  });
});
