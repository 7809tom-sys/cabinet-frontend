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
    expect(panel).toContain("20% margin floor");
    expect(panel).toContain("Auto Design New Construction rules");
  });
});
