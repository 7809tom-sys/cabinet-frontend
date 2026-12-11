import { describe, expect, it } from "vitest";
import { elevationDoorPaint, elevationFinishWash } from "./elevationDoorFace";

function rgb(hex: string): [number, number, number] {
  const raw = hex.replace("#", "");
  return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
}

describe("elevation door finish wash", () => {
  it("lifts Air Dawn's warm tan toward the pale beige-gray of the product photo", () => {
    const wash = elevationFinishWash("#d1ba8f");
    const [r, g, b] = rgb(wash.rail);
    // Sampled from the base-cabinet photo, away from the shop button: about (212, 197, 177).
    expect(r).toBeGreaterThanOrEqual(200);
    expect(r).toBeLessThanOrEqual(220);
    expect(g).toBeGreaterThanOrEqual(190);
    expect(b).toBeGreaterThanOrEqual(168);
    expect(b).toBeLessThanOrEqual(190);
    // Less orange than the stored hex: blue sits closer to green.
    expect(g - b).toBeLessThan(30);
    expect(r - b).toBeLessThan(40);
    const [pr, pg, pb] = rgb(wash.panel);
    expect(pr).toBeLessThan(r);
    expect(pg).toBeLessThan(g);
    expect(pb).toBeLessThan(b);
  });

  it("leaves paint colors and dark stains on their own hex", () => {
    expect(elevationFinishWash("#8faf8a").rail).toBe("#8faf8a");
    expect(elevationFinishWash("#f7f6f3").rail).toBe("#f7f6f3");
    expect(elevationFinishWash("#34363a").rail).toBe("#34363a");
    expect(elevationFinishWash("#3a2a22").rail).toBe("#3a2a22");
  });

  it("paints a fine vertical grain and refuses a framed door photograph", () => {
    const photo = elevationDoorPaint("#d1ba8f", "https://example.com/air-dawn-base-cabinet.webp");
    expect(photo.framedPhotoOmitted).toBe(true);
    expect(photo.grainSample).toBeNull();
    expect(photo.grainImage).toContain("repeating-linear-gradient(90deg");
    expect(photo.grainImage).not.toContain("air-dawn-base-cabinet");

    const grain = elevationDoorPaint("#d1ba8f", "/textures/dlc-fr26/grain/ewo.png");
    expect(grain.framedPhotoOmitted).toBe(false);
    expect(grain.grainSample).toBe("/textures/dlc-fr26/grain/ewo.png");
    expect(grain.grainImage).toContain("url(/textures/dlc-fr26/grain/ewo.png)");
  });
});
