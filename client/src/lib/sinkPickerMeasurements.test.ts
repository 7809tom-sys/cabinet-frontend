import { describe, expect, it } from "vitest";
import shotProducts from "./__fixtures__/sinkPickerShotProducts.json";
import {
  formatSinkPickerMeasurement,
  SINK_PICKER_MEASUREMENTS,
  sinkPickerMeasurement,
} from "./sinkPickerMeasurements";

const FARM_SKUS = [
  "PL-GMB135 R0 16g",
  "PL-HA118 R15 16g",
  "PL-HA122 R15 16g",
  "PL-HA124 R0 16g",
  "PL-HA125 R0 16g",
  "PL-HA128 R15 16g",
  "PL-HA130 R0 16g",
  "PL-HA135 R0 16g",
  "PL-HA139 R15 16g",
  "PL-HA144 R10 16g",
  "PL-HA148 R10 16g",
] as const;

describe("sink picker measurements", () => {
  it("lists a full size for every one of the 52 regular-base sinks", () => {
    expect(shotProducts).toHaveLength(52);
    const missing: string[] = [];
    const partial: string[] = [];
    for (const product of shotProducts) {
      const row = sinkPickerMeasurement(product.pelicanCode);
      const line = formatSinkPickerMeasurement(product.pelicanCode);
      if (!row) missing.push(product.pelicanCode);
      else if (!row.width || !row.depth || !row.bowlDepth)
        partial.push(product.pelicanCode);
      expect(line.primary).toMatch(/" W x .+" D x .+" deep bowl$/);
      expect(line.primary).not.toBe("Size not listed");
      expect(row?.sourceUrl).toMatch(/^https:\/\/cdn\.accentuate\.io\/.+\.pdf/);
      expect(FARM_SKUS).not.toContain(product.pelicanCode);
    }
    expect(missing).toEqual([]);
    expect(partial).toEqual([]);
  });

  it("keeps the ADA bowl depth from that SKU's own sheet, not the standard 10 inch bowl", () => {
    expect(formatSinkPickerMeasurement("PL-HA109 ADA R15 18g").primary).toBe(
      '30" W x 18" D x 5 1/2" deep bowl',
    );
    expect(formatSinkPickerMeasurement("pl-ha109 r0 16g").primary).toBe(
      '30" W x 18" D x 10" deep bowl',
    );
  });

  it("adds double-bowl sizes only when the spec sheet lists them", () => {
    expect(formatSinkPickerMeasurement("PL-HA126 R0 16g")).toEqual({
      primary: '31 1/4" W x 20 1/2" D x 10" deep bowl',
      secondary: 'Bowls 14" x 18" and 13 1/2" x 16"',
    });
    expect(formatSinkPickerMeasurement("PL-HA117 R0 18g").secondary).toBe(
      'Bowls 14 1/2" x 16" each',
    );
    expect(formatSinkPickerMeasurement("PL-VS4060 18g").secondary).toBe(
      'Bowls 13" x 16 1/2" x 7" and 15 7/8" x 18 5/8" x 9"',
    );
    expect(formatSinkPickerMeasurement("PL-HA104 R0 16g").secondary).toBeNull();
  });

  it("still sizes a farm sink, and says Size not listed when nothing is on file", () => {
    expect(formatSinkPickerMeasurement("PL-GMB135 R0 16g").primary).toBe(
      '35 1/2" W x 21 1/4" D x 9 3/8" deep bowl',
    );
    expect(
      formatSinkPickerMeasurement("PL-GMB135 R0 16g").secondary,
    ).toBeNull();
    expect(formatSinkPickerMeasurement("PL-FC3318SB White")).toEqual({
      primary: "Size not listed",
      secondary: null,
    });
    expect(formatSinkPickerMeasurement(null)).toEqual({
      primary: "Size not listed",
      secondary: null,
    });
    expect(Object.keys(SINK_PICKER_MEASUREMENTS)).toHaveLength(63);
  });
});
