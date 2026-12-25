// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  HEIC_UNSUPPORTED_MESSAGE,
  MAX_BASE64_BYTES,
  isAcceptedFlipPhotoType,
  prepareFlipPhotoUpload,
} from "./flipPhotoUpload";

type DecodeMode = "ok" | "fail";

let decodeMode: DecodeMode = "ok";
/** Base64 payload length produced for a given canvas edge + quality. */
let encodedLengthFor: (edge: number, quality: number) => number = () => 1000;
const encodeCalls: Array<{ edge: number; quality: number }> = [];

function fakeFile(name: string, type: string, bytes = 64): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

function base64OfLength(length: number): string {
  return "A".repeat(length);
}

beforeEach(() => {
  decodeMode = "ok";
  encodedLengthFor = () => 1000;
  encodeCalls.length = 0;

  vi.stubGlobal("createImageBitmap", vi.fn(async () => {
    if (decodeMode === "fail") throw new Error("decode failed");
    return { width: 4032, height: 3024, close: () => {} };
  }));

  vi.stubGlobal("URL", Object.assign(URL, {
    createObjectURL: vi.fn(() => "blob:fake"),
    revokeObjectURL: vi.fn(),
  }));

  class FakeImage {
    decoding = "async";
    naturalWidth = 4032;
    naturalHeight = 3024;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) {
      queueMicrotask(() => {
        if (decodeMode === "fail") this.onerror?.();
        else this.onload?.();
      });
    }
  }
  vi.stubGlobal("Image", FakeImage);

  let lastEdge = 0;
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    lastEdge = Math.max(this.width, this.height);
    return {
      fillStyle: "",
      fillRect: () => {},
      drawImage: () => {},
    } as unknown as CanvasRenderingContext2D;
  });
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
    _type?: string,
    quality?: number,
  ) {
    const edge = Math.max(this.width, this.height) || lastEdge;
    encodeCalls.push({ edge, quality: quality ?? 0 });
    (this as HTMLCanvasElement & { __edge?: number; __quality?: number }).__edge = edge;
    (this as HTMLCanvasElement & { __quality?: number }).__quality = quality ?? 0;
    callback(new Blob([new Uint8Array(8)], { type: "image/jpeg" }));
  });

  vi.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(function (this: FileReader, blob: Blob) {
    const reader = this as FileReader & { result: string | null };
    queueMicrotask(() => {
      if (blob instanceof File) {
        // Raw-bytes fallback path: encode the file itself.
        const length = Math.ceil(blob.size / 3) * 4;
        Object.defineProperty(reader, "result", { configurable: true, value: "data:application/octet-stream;base64," + base64OfLength(length) });
      } else {
        const canvas = document.querySelector("canvas") as (HTMLCanvasElement & { __edge?: number; __quality?: number }) | null;
        const last = encodeCalls[encodeCalls.length - 1];
        const length = encodedLengthFor(last?.edge ?? canvas?.__edge ?? 0, last?.quality ?? 0);
        Object.defineProperty(reader, "result", { configurable: true, value: "data:image/jpeg;base64," + base64OfLength(length) });
      }
      reader.onload?.({} as ProgressEvent<FileReader>);
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("prepareFlipPhotoUpload mobile camera files", () => {
  it("accepts a blank file.type from a phone camera capture", async () => {
    const file = fakeFile("image", "");
    expect(isAcceptedFlipPhotoType(file)).toBe(true);
    const prepared = await prepareFlipPhotoUpload(file);
    expect(prepared.mimeType).toBe("image/jpeg");
    expect(prepared.fileBase64.length).toBe(1000);
    expect(encodeCalls[0]).toEqual({ edge: 1600, quality: 0.82 });
  });

  it("accepts application/octet-stream from a phone camera capture", async () => {
    const prepared = await prepareFlipPhotoUpload(fakeFile("IMG_0001", "application/octet-stream"));
    expect(prepared.mimeType).toBe("image/jpeg");
  });

  it("rejects a clearly non-image file.type such as application/pdf", async () => {
    const file = fakeFile("plan.pdf", "application/pdf");
    expect(isAcceptedFlipPhotoType(file)).toBe(false);
    await expect(prepareFlipPhotoUpload(file)).rejects.toThrow("Choose a photo file such as JPG, PNG, or WEBP.");
    expect(encodeCalls).toHaveLength(0);
  });

  it("gives the clear HEIC message when the browser cannot decode a HEIC photo", async () => {
    decodeMode = "fail";
    await expect(prepareFlipPhotoUpload(fakeFile("IMG_1234.HEIC", "image/heic", 1_500_000)))
      .rejects.toThrow(HEIC_UNSUPPORTED_MESSAGE);
    await expect(prepareFlipPhotoUpload(fakeFile("IMG_1234.heic", "", 1_500_000)))
      .rejects.toThrow("set your phone Camera Format to Most Compatible.");
  });

  it("falls back to the raw bytes for a small undecodable JPG/blank-type camera photo", async () => {
    decodeMode = "fail";
    const prepared = await prepareFlipPhotoUpload(fakeFile("photo.jpg", "", 3000));
    expect(prepared.mimeType).toBe("image/jpeg");
    expect(prepared.fileBase64.length).toBe(4000);
    expect(prepared.fileBase64.length).toBeLessThanOrEqual(MAX_BASE64_BYTES);
  });

  it("does not send raw bytes for an undecodable photo over 2 MB", async () => {
    decodeMode = "fail";
    await expect(prepareFlipPhotoUpload(fakeFile("photo.jpg", "image/jpeg", 2_500_000)))
      .rejects.toThrow("This photo could not be opened.");
  });

  it("steps quality and size down until the base64 payload fits under 2,800,000 bytes", async () => {
    // Detailed photos stay too big until the edge drops to 1280 at quality 0.62.
    encodedLengthFor = (edge, quality) => (edge <= 1280 && quality <= 0.62 ? 2_000_000 : 3_500_000);
    const prepared = await prepareFlipPhotoUpload(fakeFile("IMG_0002.jpg", "image/jpeg"));
    expect(prepared.fileBase64.length).toBeLessThanOrEqual(MAX_BASE64_BYTES);
    expect(encodeCalls[0]).toEqual({ edge: 1600, quality: 0.82 });
    expect(encodeCalls.length).toBeGreaterThan(1);
    expect(encodeCalls.at(-1)).toEqual({ edge: 1280, quality: 0.62 });
  });

  it("throws a clear error when even the smallest step cannot fit under the cap", async () => {
    encodedLengthFor = () => MAX_BASE64_BYTES + 1;
    await expect(prepareFlipPhotoUpload(fakeFile("IMG_0003.jpg", "image/jpeg")))
      .rejects.toThrow("too detailed to upload");
    expect(encodeCalls.at(-1)).toEqual({ edge: 1024, quality: 0.5 });
  });

  it("uses the <img> decoder when createImageBitmap is unavailable", async () => {
    vi.stubGlobal("createImageBitmap", undefined);
    const prepared = await prepareFlipPhotoUpload(fakeFile("photo.png", "image/png"));
    expect(prepared.width).toBe(1600);
    expect(prepared.height).toBe(1200);
  });
});
