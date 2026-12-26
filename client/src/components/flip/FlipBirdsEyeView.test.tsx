import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildFlipDesignerHandoffPayload } from "@/lib/flipPhase3Quote";
import { FlipBirdsEyeView } from "./FlipBirdsEyeView";

const c = (kind: string, label: string, leftIn: number, widthIn: number) => ({ kind, label, leftIn, widthIn, heightIn: null, bottomIn: null });
describe("Flip bird's-eye view", () => {
  it("draws an L-shaped kitchen on two walls", () => {
    const html = renderToStaticMarkup(<FlipBirdsEyeView payload={buildFlipDesignerHandoffPayload({
      walls: [
        { id: 1, label: "Back", kind: "back", lengthIn: 144, items: [c("refrigerator", "Fridge", 0, 36), c("base_cabinet", "B24", 36, 24), c("range", "Range", 60, 30), c("base_cabinet", "B18", 90, 18), c("base_cabinet", "Base 36", 108, 36), c("wall_cabinet", "W24", 36, 24), c("wall_cabinet", "W18", 90, 18)] },
        { id: 2, label: "Right", kind: "right", lengthIn: 120, items: [c("base_cabinet", "Sink base", 36, 36), c("dishwasher", "DW", 72, 24), c("base_cabinet", "B24", 96, 24), c("window", "Window", 36, 36), c("wall_cabinet", "W24", 96, 24)] },
      ], widthIn: 144, depthIn: 120, ceilingHeightIn: 96, isAda: false, mode: "reface", roomType: "kitchen" })} />);
    expect(html).toContain("DW 24 in");
    expect(html).toContain('data-corner="ERB36"');
    // Turned onto the right wall: 24 in deep from the far side.
    expect(html).toContain('x="120" y="72"');
    expect(html).toContain("door will hit the wall");
  });
});
