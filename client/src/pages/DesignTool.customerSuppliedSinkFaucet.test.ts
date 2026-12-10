import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const designTool = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");
const design = readFileSync(new URL("../lib/design.ts", import.meta.url), "utf8");
const layout = readFileSync(new URL("../lib/autoDesignLayout.ts", import.meta.url), "utf8");

describe("I'm buying my own wiring in the designer", () => {
  it("has one handler that flips the mark on the selected sink and passes it to both dialogs", () => {
    expect(designTool).toContain("const setFixtureCustomerSupplied = useCallback((kind: \"sink\" | \"faucet\", next: boolean)");
    expect(designTool).toContain('onCustomerSuppliedChange={(next) => setFixtureCustomerSupplied("sink", next)}');
    expect(designTool).toContain('onCustomerSuppliedChange={(next) => setFixtureCustomerSupplied("faucet", next)}');
    expect(designTool).toContain("customerSuppliedSurfaceIds: customerSuppliedSurfaceIds");
  });

  it("keeps the marks when a sink is swapped, re-centered or re-seated on its base", () => {
    expect(designTool).toContain("customerSupplied: sink.customerSupplied, faucetCustomerSupplied:");
    for (const source of [design, layout]) {
      expect(source).toContain("customerSupplied: sink.customerSupplied,");
      expect(source).toContain("faucetCustomerSupplied: sink.faucetCustomerSupplied,");
    }
  });
});
