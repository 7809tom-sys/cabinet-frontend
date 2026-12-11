/**
 * Tom, Dec 9 2026: a sink and faucet picked in the Auto-Design dialog before Build
 * place nothing on the plan; they are saved in the opening pick (fixturePickRef) and
 * the build applies them, so he is not asked again. Budget mode is unchanged.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const designTool = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");

function between(source: string, start: string, end: string): string {
  const from = source.indexOf(start);
  expect(from, `missing ${start}`).toBeGreaterThan(-1);
  const to = source.indexOf(end, from);
  expect(to, `missing ${end}`).toBeGreaterThan(from);
  return source.slice(from, to);
}

describe("Auto-Design dialog sink and faucet picks are saved until Build", () => {
  it("opens the dialog's sink picker in pre-build mode and keeps the dialog open for the faucet", () => {
    expect(designTool).toContain('setAutoDesignSinkPrompt({ mode: "replace", sinkUid: null, followWithFaucet: true, preBuild: true })');
    expect(designTool).toContain("childPickerOpen={autoDesignRangeOpen || autoDesignTallOpen || autoDesignSinkPrompt != null || autoDesignFaucetPrompt != null || autoDesignPreBuildFaucetOpen}");
  });

  it("saves a pre-build sink into the opening pick and returns before anything is placed", () => {
    const choose = between(designTool, "const chooseAutoDesignSink = useCallback", "applyOpeningSinkAfterBuildRef.current =");
    const early = between(choose, "if (prompt?.preBuild && !options?.hostUid)", "let placedSinkUid");
    expect(early).toContain("withPreBuildSink(fixturePickRef.current, product.id)");
    expect(early).toContain("fixturePickRef.current = pick");
    expect(early).toContain("setAutoDesignPreBuildFaucetOpen(true)");
    expect(early).toContain("return;");
    expect(early).not.toContain("setPlaced");
    expect(early).not.toContain("setSinks");
    expect(choose.indexOf("prompt?.preBuild")).toBeLessThan(choose.indexOf("planAutoDesignSinkPlacement"));
  });

  it("saves a pre-build faucet without touching placed sinks", () => {
    const save = between(designTool, "const savePreBuildFaucet = useCallback", "const keepAutoDesignFaucetDefault");
    expect(save).toContain("withPreBuildFaucet(fixturePickRef.current, product.id)");
    expect(save).not.toContain("setSinks");
    expect(designTool).toContain("onChoose={autoDesignPreBuildFaucetOpen ? savePreBuildFaucet : chooseAutoDesignFaucet}");
  });

  it("the build reads the same saved pick, and budget mode still picks its own sink", () => {
    expect(designTool).toContain("const openingPick = fixturePickRef.current;");
    expect(designTool).toContain("postBuildFixturePrompts(openingPick)");
    expect(designTool).toContain("if (budgetPickedSink && openingPick.sinkId == null)");
    expect(designTool).toContain("applyOpeningSinkAfterBuildRef.current(builtSinkBase, product)");
    expect(designTool).toContain("selectedSinkName={savedSinkLabel(autoDesignSinkProducts, fixturePick,");
  });
});
