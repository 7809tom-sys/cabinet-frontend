import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const designTool = readFileSync(new URL("./DesignTool.tsx", import.meta.url), "utf8");
const attributes = readFileSync(new URL("../components/design/CabinetAttributesDialog.tsx", import.meta.url), "utf8");
const picker = readFileSync(new URL("../components/design/CabinetAttributeSinkFaucet.tsx", import.meta.url), "utf8");

describe("cabinet Attributes sink and faucet controls", () => {
  it("keeps the sink and faucet picker inside the cabinet Attributes dialog", () => {
    expect(attributes).toContain("<CabinetAttributeSinkFaucet");
    expect(attributes).toContain("onSelectAttributeSink");
    expect(attributes).toContain("onSelectAttributeFaucet");
    expect(attributes).toContain("onRemoveAttributeSink");
    expect(attributes).toContain("onRemoveAttributeFaucet");
    expect(picker).toContain('data-testid="cabinet-attr-sink-faucet"');
    expect(picker).toContain("sinksForCabinetAttributes");
    expect(picker).toContain("faucetsForCabinetAttributes");
  });

  it("wires Attributes to width-filtered catalog rows and existing placement", () => {
    expect(designTool).toContain("sinksForCabinetAttributes(autoDesignSinkProducts, base, roomType)");
    expect(designTool).toContain("applyAttributeSink({ cabinet, room, roomType, product, faucet, existingSink: existing })");
    expect(designTool).toContain("applyAttributeFaucet({ sink, faucet: product })");
    expect(designTool).toContain("removeAttributeSinkCabinetPatch()");
    expect(designTool).toContain("removeAttributeFaucet(sink)");
    expect(designTool).toContain("attributeSinkProducts={autoDesignSinkProducts}");
  });

  it("opens cabinet Attributes for Add sink and faucet instead of leaving that dialog", () => {
    const opener = designTool.slice(
      designTool.indexOf("const openSinkAndFaucetPicker"),
      designTool.indexOf("const setRolloutQtyFor"),
    );
    expect(opener).toContain("setAttrOpen(true)");
    expect(opener).not.toContain("setAttrOpen(false)");
  });
});
