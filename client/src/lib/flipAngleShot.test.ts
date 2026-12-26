import { describe, expect, it } from "vitest";
import {
  FLIP_ANGLE_SHOT_WARNING,
  analyzeFlipPhotoAngleFromRgba,
  detectionIndicatesAngleShot,
  detectFlipPhotoAngleShot,
  flipDetectionFailureMessage,
} from "./flipAngleShot";

function blankRgba(width: number, height: number, value = 255): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 255;
  }
  return data;
}

function setPixel(data: Uint8ClampedArray, width: number, x: number, y: number, value: number) {
  const i = (y * width + x) * 4;
  data[i] = value;
  data[i + 1] = value;
  data[i + 2] = value;
}

function drawHorizontalLines(width: number, height: number): Uint8ClampedArray {
  const data = blankRgba(width, height);
  for (let y = 8; y < height; y += 10) {
    for (let x = 0; x < width; x += 1) {
      setPixel(data, width, x, y, 0);
      if (y + 1 < height) setPixel(data, width, x, y + 1, 0);
    }
  }
  for (let x = 8; x < width; x += 16) {
    for (let y = 0; y < height; y += 1) setPixel(data, width, x, y, 20);
  }
  return data;
}

function drawDiagonalLines(width: number, height: number, slope: number): Uint8ClampedArray {
  const data = blankRgba(width, height);
  for (let offset = -height; offset < width + height; offset += 8) {
    for (let x = 0; x < width; x += 1) {
      const y = Math.round(slope * x + offset);
      if (y >= 0 && y < height) {
        setPixel(data, width, x, y, 0);
        if (y + 1 < height) setPixel(data, width, x, y + 1, 0);
      }
    }
  }
  return data;
}

describe("Flip angle-shot detection helpers", () => {
  it("uses a non-blocking wide-photo note instead of a straight-on penalty", () => {
    expect(FLIP_ANGLE_SHOT_WARNING).toBe(
      "This photo includes more than one wall or a corner. Flip can still read it.",
    );
    expect(FLIP_ANGLE_SHOT_WARNING).not.toContain("shoot straight-on");
  });

  it("flags backend angle-shot signals and ignores straight-on detections", () => {
    expect(detectionIndicatesAngleShot({ isAngleShot: true })).toBe(true);
    expect(detectionIndicatesAngleShot({ cameraAngle: "angled" })).toBe(true);
    expect(detectionIndicatesAngleShot({ angleWarning: "Angle shot" })).toBe(true);
    expect(detectionIndicatesAngleShot({ warnings: ["Angle shot: camera is oblique"] })).toBe(true);
    expect(detectionIndicatesAngleShot({ isAngleShot: false, cameraAngle: "straight", warnings: [] })).toBe(false);
    expect(detectionIndicatesAngleShot(null)).toBe(false);
  });

  it("treats axis-aligned cabinet lines as straight-on and diagonal lines as angled", () => {
    const width = 96;
    const height = 72;
    expect(analyzeFlipPhotoAngleFromRgba(drawHorizontalLines(width, height), width, height)).toBe(false);
    expect(analyzeFlipPhotoAngleFromRgba(drawDiagonalLines(width, height, 0.55), width, height)).toBe(true);
  });

  it("keeps backend timeout and error text instead of a straight-on hint", () => {
    expect(flipDetectionFailureMessage(new Error("Vision request timed out after 25000ms"))).toBe(
      "Vision request timed out after 25000ms",
    );
    expect(flipDetectionFailureMessage("The AI could not read this wall.")).toBe(
      "The AI could not read this wall.",
    );
  });

  it("never throws from the file-level perspective check", async () => {
    await expect(detectFlipPhotoAngleShot(new File([new Uint8Array(4)], "wall.jpg", { type: "image/jpeg" }))).resolves.toBe(
      false,
    );
  });
});
