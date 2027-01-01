import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DesignerRefaceWall } from "@/lib/designerReface";
import { priceDesignerReface } from "@/lib/designerRefacePrice";
import { DEFAULT_FLIP_PHASE3_PRICING, normalizeFlipPhase3PricingConfig } from "@/lib/flipPhase3Quote";
import { NO_REFACE_DOOR, refaceMaterialsFor, withRefaceFinish } from "@/lib/refaceDoorChoice";
import { flipRefaceMaterialsForServer, resolveFlipRefaceMaterials } from "@shared/flipPricingConfig";
import { DesignerRefacePriceView } from "./DesignerRefacePrice";

const front = (kind: string, widthText: string, heightText: string, tapeConfirmed = true) => ({
  uid: `${kind}-${widthText}-${heightText}-${tapeConfirmed}`, kind, label: "", widthText, heightText, tapeConfirmed,
});
const walls = (...fronts: object[]) => [{
  id: 1, label: "Back", items: [{ key: "a", kind: "base_cabinet", label: "B18", fronts }],
}] as unknown as DesignerRefaceWall[];
const PAINTED = { door: "shaker", finish: "paint", materialId: "paint_grade_maple" } as const;
const show = (fronts: object[], extra: { newCabinetsUsd?: number | null; choice?: object } = {}) => renderToStaticMarkup(
  <DesignerRefacePriceView
    walls={walls(...fronts)}
    tier="homeowner"
    newCabinetsUsd={extra.newCabinetsUsd === undefined ? 4000 : extra.newCabinetsUsd}
    choice={(extra.choice ?? PAINTED) as never}
    config={DEFAULT_FLIP_PHASE3_PRICING}
  />,
);

describe("refacing price in the Designer", () => {
  it("never offers walnut for paint, and makes a person pick the wood for stain", () => {
    const materials = DEFAULT_FLIP_PHASE3_PRICING.refaceMaterials;
    expect(refaceMaterialsFor("paint", materials).map((entry) => entry.id)).toEqual(["birch", "paint_grade_maple", "mdf"]);
    expect(refaceMaterialsFor("stain", materials)[0].id).toBe("hard_maple");
    expect(refaceMaterialsFor("stain", materials).map((entry) => entry.id)).not.toContain("mdf");
    const go = (choice: object, finish: "paint" | "stain") => withRefaceFinish(choice as never, finish, materials).materialId;
    expect(go({ ...PAINTED, finish: "stain", materialId: "walnut" }, "paint")).toBe("birch");
    expect(go(PAINTED, "stain")).toBeNull();
    expect(go({ ...PAINTED, materialId: "mdf" }, "paint")).toBe("mdf");
  });

  it("gives no price until the door, the finish and the material are picked", () => {
    const done = [front("door", "18", "24")];
    expect(show(done, { choice: NO_REFACE_DOOR })).toContain("No price yet");
    expect(show(done, { choice: { ...PAINTED, finish: "stain", materialId: null } })).toContain("Pick the wood.");
    expect(show(done, { choice: { ...PAINTED, materialId: "walnut" } })).toContain("No price yet");
  });

  it("prices only measured pieces, one square foot at least, at the customer price", () => {
    const config = normalizeFlipPhase3PricingConfig({});
    const maple = config.refaceMaterials.find((entry) => entry.id === "paint_grade_maple")!;
    // 18 x 24 door is 3 sq ft at 23.50, 18 x 6 drawer bills 1 sq ft at 18: 88.50 cost, 110.63 at 20% margin.
    const priced = priceDesignerReface(
      walls(front("door", "18", "24"), front("drawer_front", "18", "6"), front("door", "18", "24", false), front("door", "", "")),
      maple, "homeowner", config,
    );
    expect(priced).toEqual({ pieces: 4, measured: 2, priceUsd: 110.63 });
  });

  it("shows a price for the measured pieces, and the cut list only when every piece is checked", () => {
    const partial = show([front("door", "24", "30"), front("door", "24", "30", false)]);
    expect(partial).toContain("1 of 2 measured");
    expect(partial).toContain("designer-reface-total");
    expect(partial).not.toContain("less.");
    expect(partial).not.toContain("Download cut list");
    const done = show([front("door", "24", "30")]);
    // 5 sq ft x $23.50 = $117.50 cost, at a 20% margin.
    expect(done).toMatch(/designer-reface-total">\$147/);
    expect(done).toContain("$4,000");
    expect(done).toContain("Download cut list");
  });

  it("says how much less only when every piece is measured and every cabinet is priced", () => {
    const done = [front("door", "18", "24"), front("drawer_front", "18", "6")];
    expect(show(done)).toContain("$3,889 less");
    const missing = show(done, { newCabinetsUsd: null });
    expect(missing).toContain("Not every cabinet has a price yet");
    expect(missing).not.toContain("less.");
    expect(missing).not.toMatch(/Innovation|WalzCraft|sq ft/);
  });

  it("sends rates to the server in its own words and reads them back", () => {
    const maple = DEFAULT_FLIP_PHASE3_PRICING.refaceMaterials.find((entry) => entry.id === "paint_grade_maple")!;
    const sent = flipRefaceMaterialsForServer([{ ...maple, drawerPerSqFtUsd: 21.25 }]);
    expect(sent[0]).toEqual({ id: "paint_grade_maple", label: maple.name, grade: "paint", doorPerSqFtUsd: 23.5, drawerFrontPerSqFtUsd: 21.25, endPanelPerSqFtUsd: 14, minPieceSqFt: 1 });
    expect(resolveFlipRefaceMaterials({ refaceMaterials: sent }).find((entry) => entry.id === maple.id)!.drawerPerSqFtUsd).toBe(21.25);
  });
});
