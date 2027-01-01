import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DesignerRefaceWall } from "@/lib/designerReface";
import { DEFAULT_FLIP_PHASE3_PRICING } from "@/lib/flipPhase3Quote";
import { DesignerRefacePriceView } from "./DesignerRefacePrice";

const wall = (checked: boolean) => [{
  id: 1, label: "Back", items: [{
    key: "a", kind: "wall_cabinet", label: "W2430", leftText: "0", widthText: "24", heightText: "30", bottomText: "54",
    fronts: [{ uid: "f", kind: "door", label: "Door", widthText: "24", heightText: "30", tapeConfirmed: checked, needsInput: !checked }],
  }],
}] as unknown as DesignerRefaceWall[];
const show = (checked: boolean, newCabinetsUsd: number | null = 1234) => renderToStaticMarkup(
  <DesignerRefacePriceView walls={wall(checked)} tier="homeowner" newCabinetsUsd={newCabinetsUsd} config={DEFAULT_FLIP_PHASE3_PRICING} />,
);

describe("refacing price in the Designer", () => {
  it("stays locked while a piece is red, even with its size filled in", () => {
    const html = show(false);
    expect(html).toContain("0 of 1 done");
    expect(html).not.toContain("designer-reface-total");
    expect(html).not.toContain("Download cut list");
  });
  it("prices the checked sizes at the saved rates and margin", () => {
    // 5 sq ft x $23.50 + one $18 pull = $135.50 cost, at a 20% margin.
    expect(show(true)).toMatch(/designer-reface-total">\$169/);
    expect(show(true)).toContain("$1,234");
    expect(show(true)).toContain("Download cut list");
  });
  it("does not show a new-cabinet total while a cabinet has no price", () => {
    expect(show(true, null)).toContain("Not every cabinet has a price yet");
  });
});
