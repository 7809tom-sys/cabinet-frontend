// @vitest-environment jsdom
/**
 * Tom, Dec 2 2026: a score-10 approved door with no snapshot is drawn from its
 * record. The confirmed Featured Door Styles color choice decides the face:
 * a confirmed hex paints a solid (no photo) on painted doors, stained wood with
 * its own grain keeps that grain, Approved AI image is the photo, and the
 * record's raw renderHex never stands in where a choice exists.
 */
import { describe, expect, it } from "vitest";
import { auditBuilderFrontFor, featuredColorChoice } from "./doorAuditSnapshot";

const APPEARANCE = () => ({ finishHex: "#78726d", stainedWood: false, profile: { doorStyle: "Shaker", panelConstruction: "flat" } });
const PHOTO = "https://static.wixstatic.com/media/driftwood.png";

const DRIFTWOOD = {
  id: 600008, distributorId: 450001, styleCode: "DL-DW", ourName: "Driftwood",
  woodSpecies: "Birch", doorStyle: "Shaker", color: "Driftwood",
  approvedVersionId: 780020, approvedOverallScore: 10, approvedRenderConstruction: null,
  renderHex: null, doorSampleImageUrl: PHOTO, approvedReferenceImageUrl: PHOTO,
  doorColorSource: "hex", doorColorSourceValue: { hex: "#B0A8A0" }, doorColorSourceUpdatedAt: "2026-12-02T05:26:41.000Z",
  profileDescription: "1) Style: shaker\n2) Frame: present; cope-and-stick\n3) Rail width and stile width: 3 inches\n4) Panel: recessed flat",
};
const VERSA = {
  id: 600004, distributorId: 450001, styleCode: "DL-VS", ourName: "Versa Shaker",
  approvedVersionId: 780022, approvedOverallScore: 10, approvedRenderConstruction: null,
  renderHex: null, doorSampleImageUrl: "https://static.wixstatic.com/media/versa.png", approvedReferenceImageUrl: "https://static.wixstatic.com/media/versa.png",
  doorColorSource: "approved-ai-image", doorColorSourceValue: null, doorColorSourceUpdatedAt: "2026-12-02T09:42:06.000Z",
  profileDescription: null,
};

describe("featuredColorChoice", () => {
  it("a confirmed hex is a lower-case solid with no photo", () => {
    expect(featuredColorChoice(DRIFTWOOD)).toEqual({ hex: "#b0a8a0", photoUrl: null });
  });
  it("Approved AI image is the photo, no hex", () => {
    expect(featuredColorChoice(VERSA)).toEqual({ hex: null, photoUrl: VERSA.approvedReferenceImageUrl });
  });
  it("nothing chosen is null", () => {
    expect(featuredColorChoice({ ...VERSA, doorColorSource: null })).toBeNull();
  });
});

describe("auditBuilderFrontFor record branch follows the featured choice", () => {
  it("Driftwood: the picked hex tints the grain; the record renderHex is not read", () => {
    for (const renderHex of [null, "#776e65"]) {
      const front = auditBuilderFrontFor({ ...DRIFTWOOD, renderHex }, APPEARANCE)!;
      expect(front.source).toBe("record");
      expect(front.finishHex).toBe("#b0a8a0");
      expect(front.samplePhotoUrl).toBe("/textures/dlc-fr26/grain/driftwood.png");
      expect(front.stainedWood).toBe(true);
    }
  });
  it("Driftwood: the description still drives the geometry (3 in rails)", () => {
    const front = auditBuilderFrontFor(DRIFTWOOD, APPEARANCE)!;
    expect(front.profile.railWidth).toBe(3);
    expect(front.kindOverride).toBe("shaker");
  });
  it("Versa: clean built-in grain is the face; a stale renderHex is never the color", () => {
    const front = auditBuilderFrontFor({ ...VERSA, renderHex: "#e9d3ab" }, APPEARANCE)!;
    expect(front.samplePhotoUrl).toBe("/textures/dlc-fr26/grain/versa-shaker.png");
    expect(front.samplePhotoUrl).not.toBe(VERSA.approvedReferenceImageUrl);
    expect(front.finishHex).not.toBe("#e9d3ab");
  });
  it("no confirmed choice: Versa still uses its clean grain, and the raw renderHex stays the color", () => {
    const front = auditBuilderFrontFor({ ...VERSA, doorColorSource: null, renderHex: "#e9d3ab" }, APPEARANCE)!;
    expect(front.finishHex).toBe("#e9d3ab");
    expect(front.samplePhotoUrl).toBe("/textures/dlc-fr26/grain/versa-shaker.png");
  });
  it("a door that does not qualify gets nothing", () => {
    expect(auditBuilderFrontFor({ ...DRIFTWOOD, approvedOverallScore: 9 }, APPEARANCE)).toBeNull();
  });
});
