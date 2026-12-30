import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(resolve(process.cwd(), "client/src/pages/FlipMyKitchen.tsx"), "utf8");
const stage = readFileSync(resolve(process.cwd(), "client/src/components/flip/FlipLayoutStage.tsx"), "utf8");

describe("Flip My Kitchen skips empty walls and treats tape confirmation as optional", () => {
  it("partitions drafts into photographed walls and empty walls", () => {
    expect(page).toContain("const wallsWithPhotos = shapeDrafts.filter((wall) => photoByWall.has(wall.id));");
    expect(page).toContain("const emptyWalls = shapeDrafts.filter((wall) => !photoByWall.has(wall.id));");
  });

  it("never marks a wall without a photo as needing attention", () => {
    const start = page.indexOf("const needsAttention = (wall: FlipWallDraft) => {");
    const body = page.slice(start, page.indexOf("};", start));
    expect(body).toContain("if (!photoByWall.has(wall.id)) return false;");
    expect(body).not.toContain("tapeConfirmed");
  });

  it("unlocks the designer from photographed walls with a length only", () => {
    expect(page).toContain("const canOpen = wallsWithPhotos.length >= 1 && photographedWallsMissingLength.length === 0;");
    expect(page).not.toContain("drafts.length >= 2 &&");
    expect(page).not.toContain("missingPhotoWalls");
    expect(page).not.toContain("missingTapeWalls");
    expect(page).not.toContain("Add a photo for:");
    expect(page).not.toContain("Tape-measure and confirm:");
  });

  it("shows a neutral skipped-walls note and points missing lengths to 3. Layout", () => {
    expect(page).toContain("wall(s) without photos will be skipped automatically — no need to delete them.");
    expect(page).toContain("Run 3. Layout to auto-estimate wall lengths from your photos, or type a measurement.");
    expect(page).toContain('data-testid="flip-continue-layout"');
    expect(page).toContain("Continue to 3. Layout");
  });

  it("Step 3 detection only considers walls that have a photo", () => {
    expect(stage).toContain("const detectableWalls = walls.filter(wallHasPhoto);");
    expect(stage).toContain("void runDetection(missingDetectionWalls);");
  });
});
