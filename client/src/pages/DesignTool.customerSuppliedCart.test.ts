import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const designTool = read("./DesignTool.tsx");

describe("the I'm-buying-my-own choice lives in the cart, and the designer follows it", () => {
  it("builds sink and faucet lines tagged, and mirrors the cart choice onto the design's sinks for this design only", () => {
    expect(designTool).toContain("annotateSinkFaucetLines(buildSurfaceCartLines(");
    expect(designTool).toContain("syncSinkMarksFromCart(sinksRef.current, cartItems)");
    expect(designTool).toContain("if (cartSourceDesignId !== (currentSavedDesignId ?? null)) return;");
  });

  it("no longer has a switch in any sink or faucet pop-up, and the pick path carries no choice", () => {
    for (const file of [
      "../components/design/SinkAttributesDialog.tsx",
      "../components/design/FaucetAttributesDialog.tsx",
      "../components/design/AutoDesignSinkDialog.tsx",
      "../components/design/AutoDesignFaucetDialog.tsx",
      "../components/design/DesignerFixturePickPopup.tsx",
    ]) {
      expect(read(file), file).not.toMatch(/CustomerSupplied/);
    }
    expect(designTool).not.toContain("setFixtureCustomerSupplied");
    expect(designTool).not.toContain("setPickCustomerSupplied");
  });

  it("keeps the marks when a sink is re-centered or re-seated on its base", () => {
    for (const source of [read("../lib/design.ts"), read("../lib/autoDesignLayout.ts")]) {
      expect(source).toContain("customerSupplied: sink.customerSupplied,");
      expect(source).toContain("faucetCustomerSupplied: sink.faucetCustomerSupplied,");
    }
  });
});
