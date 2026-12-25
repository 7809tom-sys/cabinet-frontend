import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("Flip My Kitchen Phase 3 quote and designer handoff", () => {
  it("puts ADA and core intake questions at the top of Flip My Kitchen", () => {
    const page = read("client/src/pages/FlipMyKitchen.tsx");
    const intake = read("client/src/components/flip/FlipPhase3IntakeCard.tsx");
    expect(page).toContain("FlipPhase3IntakeCard");
    const body = page.slice(page.indexOf("<FlipHeader"));
    expect(body.indexOf("<FlipPhase3IntakeCard")).toBeGreaterThan(-1);
    expect(body.indexOf("<FlipPhase3IntakeCard")).toBeLessThan(body.indexOf("<FlipProjectEditor"));
    expect(body.indexOf("<FlipPhase3IntakeCard")).toBeLessThan(body.indexOf("<FlipProjectPicker"));
    expect(intake).toContain("Is this an ADA kitchen?");
    expect(intake).toContain("FLIP_ADA_NOTICE");
    expect(intake).toContain("Bathroom Vanity");
    expect(intake).toContain("Compare Reface vs. New Kitchen");
    expect(intake).toContain("Cabinet Refacing Only");
    expect(intake).toContain("Full New Kitchen");
    expect(intake).toContain("FlipRefaceMaterialSelect");
    expect(intake).toContain("refaceMaterialId");
    expect(page).toContain("refaceMaterialId");
    expect(page).toContain("flip-project-reface-material");
  });

  it("adds the side-by-side comparison under the detected layout and a 3D designer CTA", () => {
    const stage = read("client/src/components/flip/FlipLayoutStage.tsx");
    const panel = read("client/src/components/flip/FlipPhase3ComparePanel.tsx");
    const quote = read("client/src/lib/flipPhase3Quote.ts");
    expect(stage).toContain("FlipPhase3ComparePanel");
    expect(stage).toContain("isAda");
    expect(stage).toContain("detectWallInputWithAda");
    expect(quote).toContain("Reface Existing Boxes");
    expect(quote).toContain("New Kitchen (Auto Design New Construction Rules)");
    expect(panel).toContain("Open in Editable 3D Designer");
    expect(panel).toContain("RTA LTL freight");
    expect(panel).toContain("NEEDS INPUT");
    expect(panel).toContain("yourCostLabel");
    expect(panel).toContain("estimateLineLabel");
    expect(panel).toContain("Customer Price:");
    expect(panel).toContain("Wholesale Price:");
    expect(panel).toContain("Supplier:");
    expect(quote).toContain("Innovation (Eagle)");
    expect(quote).toContain("Your Cost:");
    expect(quote).toContain("Reface Estimate:");
    expect(quote).toContain("New Kitchen Estimate:");
    expect(panel).toContain("Auto Design New Construction rules");
    expect(quote).toContain("FLIP_NEW_KITCHEN_HOMEOWNER_MARKUP");
    expect(quote).toContain("55% Homeowner markup applies only to New Kitchen RTA cabinets");
  });

  it("consumes the Flip handoff in DesignTool without touching frozen 3D files", () => {
    const designer = read("client/src/pages/DesignTool.tsx");
    const mapper = read("client/src/lib/flipDesignerHandoff.ts");
    expect(designer).toContain("cabinetdealz_room_layout_handoff_v1");
    expect(designer).toContain("consumeFlipDesignerHandoff");
    expect(designer).toContain("mapFlipHandoffToDesigner");
    expect(designer).toContain("flip-ada-notice");
    expect(designer).toContain("FLIP_ADA_NOTICE");
    expect(designer).toContain("applyFlipHandoffToAutoDesignInput");
    expect(mapper).toContain("FLIP_ADA_BASE_HEIGHT_IN");
    expect(mapper).toContain("new_construction");
  });
});
