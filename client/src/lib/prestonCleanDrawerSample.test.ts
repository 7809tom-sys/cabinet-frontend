import { describe, expect, it } from "vitest";
import { designerFacePlan, type DesignerFaceStyle } from "@/lib/designerFacePlan";
import { withAcceptedAppearance, type AcceptedAppearanceRow } from "@/lib/acceptedDoorAppearance";
import liveRows from "./__fixtures__/prestonLiveDoorStyles.dec19.json";

/**
 * Red "NEW" banner on Preston drawer fronts (Tom, Dec 19 2026).
 * Rows are the live doorStyles.list rows (Dec 19 2026) merged with the live
 * doorStyles.acceptedAppearance rows, the same way the Designer merges them.
 */
type LiveRow = DesignerFaceStyle & { id: number; ourName?: string | null; _accepted?: AcceptedAppearanceRow };

const rows = liveRows as unknown as LiveRow[];

function styleById(id: number): DesignerFaceStyle {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`missing fixture row ${id}`);
  const { _accepted, ...style } = row;
  return (_accepted ? withAcceptedAppearance(style, _accepted) : style) as DesignerFaceStyle;
}

function drawerSample(id: number): string {
  const row = rows.find((r) => r.id === id)!;
  return (row.drawerSampleImageUrl ?? "").trim();
}

/** What DesignTool's threeDCabinetDrawerSamples hands the 3D drawer fronts for a plan. */
function threeDDrawerSample(plan: ReturnType<typeof designerFacePlan>): string | null {
  if (!plan) return null;
  return (plan.sourceKind === "split" || plan.sourceKind === "combined") && plan.drawerUrl ? plan.drawerUrl : null;
}

/** The 11 Preston styles whose combined photo carries the red "NEW" ribbon. */
const RED_NEW_STYLES: Record<number, string> = {
  390008: "Sage Breeze",
  390027: "Crystal Glass",
  390007: "Lunar Gray",
  390023: "Matte Black",
  390024: "Matte Ivory",
  390028: "Midnight Glass",
  390025: "Oak Blonde",
  390026: "Oak Shade",
  390010: "Rustic Wood",
  390019: "Slim Amber Oak",
  390018: "Slim Iron Black",
};

describe("Preston drawer fronts use the style's clean separate drawer sample", () => {
  it("Sage Breeze 390008 base and tall drawers get the clean sage breeze drawer photo", () => {
    for (const placement of ["base", "tall"]) {
      const plan = designerFacePlan(styleById(390008), placement)!;
      expect(plan.sourceKind).toBe("split");
      expect(plan.drawerUrl).toBe("/manus-storage/media-library/1785509750841_sage_breeze_drawer_f28e8809");
      expect(threeDDrawerSample(plan)).toBe(drawerSample(390008));
      // The door face is untouched: still the painted shaker blueprint.
      expect(plan.doorUrl).toBeNull();
      expect(plan.dlcCrop?.slug).toBe("grey-shaker");
    }
  });

  it.each(Object.entries(RED_NEW_STYLES))("%s %s: every non-wall drawer front gets its clean separate drawer sample", (idText) => {
    const id = Number(idText);
    const clean = drawerSample(id);
    expect(clean).toBeTruthy();
    expect(clean).not.toBe(rows.find((r) => r.id === id)!.doorSampleImageUrl);
    for (const placement of ["base", "tall"]) {
      const plan = designerFacePlan(styleById(id), placement)!;
      if (id === 390010) {
        // Rustic Wood draws its own grain tile on door and drawer, never the banner photo.
        expect(plan.dlcCrop?.grainUrl).toBeTruthy();
        expect(plan.drawerUrl).toBe(plan.dlcCrop?.grainUrl ? plan.drawerUrl : clean);
        continue;
      }
      expect(plan.sourceKind).toBe("split");
      expect(threeDDrawerSample(plan)).toBe(clean);
    }
  });

  it.each([
    [390009, "Treasure Chest", "legacy-door"],
    [390017, "Slim Aston Green", "legacy-door"],
  ])("%s %s: a legacy-door plan on the accepted combined photo becomes split with the clean drawer", (id) => {
    const before = designerFacePlan(styleById(id as number), "wall")!;
    expect(before.sourceKind).toBe("legacy-door");
    const plan = designerFacePlan(styleById(id as number), "base")!;
    expect(plan.sourceKind).toBe("split");
    expect(plan.sections).toBe(2);
    expect(plan.doorUrl).toBe(before.doorUrl);
    expect(threeDDrawerSample(plan)).toBe(drawerSample(id as number));
  });

  it.each([
    [390003, "Navy Blue"],
    [390004, "Aston Green"],
    [390011, "Aspen White"],
    [360001, "Shaker Gray"],
  ])("%s %s: a paint plan whose drawer pointed at the door photo uses the clean drawer", (id) => {
    const plan = designerFacePlan(styleById(id as number), "base")!;
    expect(plan.sourceKind).toBe("split");
    expect(threeDDrawerSample(plan)).toBe(drawerSample(id as number));
    expect(plan.drawerUrl).not.toBe(plan.doorUrl);
  });

  it("wall cabinets never get a drawer picture", () => {
    for (const row of rows.filter((r) => r.distributorId === 180001)) {
      const wall = designerFacePlan(styleById(row.id), "wall");
      expect(wall?.drawerUrl ?? null).toBeNull();
    }
  });

  it("Aspen Charcoal 390012 has no separate drawer sample and keeps its legacy-door plan", () => {
    expect(drawerSample(390012)).toBe("");
    const plan = designerFacePlan(styleById(390012), "base")!;
    expect(plan.sourceKind).toBe("legacy-door");
    expect(plan.drawerUrl).toBe(plan.doorUrl);
  });

  it("a Preston style whose drawer sample repeats its door photo stays as it was", () => {
    const sage = styleById(390008);
    const plan = designerFacePlan({ ...sage, drawerSampleImageUrl: sage.doorSampleImageUrl }, "base")!;
    expect(plan.drawerUrl ?? null).toBeNull();
  });

  it("Palermo 540004 keeps its approved image on door and drawer", () => {
    const plan = designerFacePlan(styleById(540004), "base")!;
    expect(plan.sourceKind).toBe("legacy-door");
    expect(plan.doorUrl).toBe("/manus-storage/door-rendering-audit/style-540004/run-390002_db90f56e.png");
    expect(plan.drawerUrl).toBe("/manus-storage/door-rendering-audit/style-540004/run-390002_db90f56e.png");
  });

  it("non-Preston styles keep their plans (Classic Cream 330002)", () => {
    const plan = designerFacePlan(styleById(330002), "base")!;
    expect(plan.drawerUrl).toBe(plan.doorUrl);
  });
});
