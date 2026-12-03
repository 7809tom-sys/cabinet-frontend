import { describe, expect, it } from "vitest";
import { verifiedPelicanSinkProfile } from "./pelicanFixtureProfiles";
import { pelicanSinkSpecSheetUrl } from "./pelicanSinkReference";

describe("saved sink measurements", () => {
  const saved = {
    exteriorWidthIn: 30,
    exteriorDepthIn: 18,
    exteriorHeightIn: 9,
    minimumCabinetWidthIn: 30,
    bowlCount: 1,
    bowlWidthIn: 27,
    bowlDepthIn: 16,
    bowlHeightIn: 8,
  };

  it("gives an unprofiled sink a profile the Designer can draw", () => {
    expect(verifiedPelicanSinkProfile("PL-SU3018S")).toBeNull();
    expect(verifiedPelicanSinkProfile("PL-SU3018S", saved, "PL-SU3018S")).toMatchObject({
      pelicanCode: "PL-SU3018S",
      exteriorWidthIn: 30,
      bowlWidthIn: 27,
      minimumCabinetWidthIn: 30,
    });
  });

  it("overrides only the inches on a published profile and keeps its spec sheet", () => {
    const published = verifiedPelicanSinkProfile("PL-3001");
    expect(published?.bowlWidthIn).toBe(16);
    expect(pelicanSinkSpecSheetUrl("PL-3001")).toContain("PL-3001.pdf");
    const overridden = verifiedPelicanSinkProfile("PL-3001", {
      exteriorWidthIn: 16,
      exteriorDepthIn: 16,
      exteriorHeightIn: 6.25,
      minimumCabinetWidthIn: 16,
      bowlWidthIn: 14,
      bowlDepthIn: 14,
      bowlHeightIn: 5,
    });
    expect(overridden?.bowlWidthIn).toBe(14);
    expect(overridden?.vanityMount).toBe("vessel");
    expect(overridden?.specificationUrl).toContain("PL-3001.pdf");
  });

  it("ignores a bowl that is larger than the overall size", () => {
    expect(verifiedPelicanSinkProfile("PL-SU3018S", { ...saved, bowlWidthIn: 40 })).toBeNull();
  });
});
