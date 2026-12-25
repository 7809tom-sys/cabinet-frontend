import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("Flip My Kitchen Phase 2 check screen", () => {
  it("has a detect stage wired to the private AI wall routes", () => {
    const page = read("client/src/pages/FlipMyKitchen.tsx");
    const stage = read("client/src/components/flip/FlipLayoutStage.tsx");
    expect(page).toContain('useState<"capture" | "check" | "layout">');
    expect(page).toContain("FlipLayoutStage");
    expect(page).toContain("3. Layout");
    expect(page).toContain("layoutDirty");
    expect(page).toContain("AI layout detection sends the photo");
    expect(stage).toContain(".projects.detectWall.useMutation()");
    expect(stage).toContain(".projects.saveDetection.useMutation()");
    expect(stage).toContain("Detect layout from photos");
    expect(stage).toContain("Detect again");
    expect(stage).toContain("data-testid=\"flip-layout-stage\"");
    expect(stage).toContain("onDirtyChange");
    expect(stage).toContain("onBusyChange");
  });

  it("shows the photo boxes and the layout together, with estimates called out", () => {
    const stage = read("client/src/components/flip/FlipLayoutStage.tsx");
    const overlay = read("client/src/components/flip/FlipDetectionPhoto.tsx");
    const elevation = read("client/src/components/flip/FlipWallElevation.tsx");
    expect(stage).toContain("FlipDetectionPhoto");
    expect(stage).toContain("FlipWallElevation");
    expect(overlay).toContain("item.bbox");
    expect(overlay).toContain("ESTIMATES");
    expect(overlay).toContain("formatInches");
    expect(overlay).toContain("FlipPhoto");
    expect(elevation).toContain("Wall layout preview");
    expect(elevation).toContain("formatInches");
    expect(elevation).toContain("No sized items yet");
  });

  it("makes every item and front editable, addable and deletable with fraction inputs", () => {
    const stage = read("client/src/components/flip/FlipLayoutStage.tsx");
    const card = read("client/src/components/flip/FlipLayoutItemCard.tsx");
    const draft = read("client/src/components/flip/flipLayoutDraft.ts");
    expect(stage).toContain("Add item");
    expect(stage).toContain("data-testid=\"flip-add-item\"");
    expect(stage).toContain("Save all changes");
    expect(stage).toContain("summarizeFlipWallRun");
    expect(stage).toContain("sortFlipLayoutItems");
    expect(stage).toContain("parseInchInput");
    expect(stage).toContain("parseDraftNumber");
    expect(stage).toContain("TYPICAL_WIDTH_RANGES");
    expect(stage).toContain("Check the typed wall length and the photo box");
    expect(card).toContain("NEEDS YOUR INPUT");
    expect(card).toContain("TAPE-CONFIRMED");
    expect(card).toContain("Still needs my input");
    expect(card).toContain("Tape-confirmed");
    expect(card).toContain("Doors &amp; drawer fronts");
    expect(card).toContain("onAddFront");
    expect(card).toContain("onDeleteFront");
    expect(card).toContain("onPatchFront");
    expect(card).toContain('inputMode="text"');
    expect(draft).toContain("serializeFlipLayoutItems");
    expect(draft).toContain("parseInchInput");
    expect(draft).toContain("readInches");
    expect(draft).toContain("fronts");
  });

  it("keeps the Phase 2 boundary honest about catalog cabinets and prices", () => {
    const stage = read("client/src/components/flip/FlipLayoutStage.tsx");
    const page = read("client/src/pages/FlipMyKitchen.tsx");
    expect(stage).toContain("No catalog cabinet sizes, prices or checkout");
    expect(stage).toContain("No prices");
    expect(stage).toContain("stay in Flip My Kitchen");
    expect(page).toContain("Detected cabinets stay in Flip");
    expect(stage).not.toContain("checkout_URL");
    expect(stage).not.toContain("placeableCabinets");
    expect(stage).not.toContain("addToCart");
  });

  it("protects a customer's unsaved corrections when navigation would unmount the check screen", () => {
    const page = read("client/src/pages/FlipMyKitchen.tsx");
    const stage = read("client/src/components/flip/FlipLayoutStage.tsx");
    expect(stage).toContain("discardAll");
    expect(stage).toContain("Discard all unsaved changes");
    expect(stage).toContain("dirtyWalls");
    expect(page).toContain("disabled={layoutBusy || layoutDirty}");
    expect(page).toContain("Save or discard the layout changes before leaving step 3.");
    expect(stage).toContain("window.confirm");
  });
});
