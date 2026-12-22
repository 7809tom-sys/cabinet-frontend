import { describe, expect, it } from "vitest";
import {
  designerWallCatalogSections,
  GLASS_DOOR_WALL_CABINETS_LABEL,
  isDesignerCatalogGlassChoice,
} from "./designerWallCatalogSections";

type Row = {
  masterCode: string;
  description: string;
  category: string;
  subCategory: string;
  placement: "wall";
  height: number;
  glassDoor?: boolean;
};

function wall(partial: Partial<Row> & Pick<Row, "masterCode" | "height">): Row {
  return {
    description: partial.description ?? `${partial.masterCode} wall cabinet`,
    category: "Wall",
    subCategory: "Standard Wall",
    placement: "wall",
    ...partial,
  };
}

const heightLabel = (height: number) => `${height}" High`;

const catalog: Row[] = [
  wall({ masterCode: "W3012", height: 12 }),
  wall({ masterCode: "W3015", height: 15 }),
  wall({ masterCode: "W3018", height: 18 }),
  wall({ masterCode: "W3024", height: 24 }),
  wall({ masterCode: "W3030", height: 30 }),
  wall({ masterCode: "W3036", height: 36 }),
  wall({ masterCode: "W3042", height: 42 }),
  wall({
    masterCode: "WRC3015",
    height: 15,
    description: "Wall wine rack",
    subCategory: "Wine Rack",
  }),
  wall({
    masterCode: "WXR3018",
    height: 18,
    description: "Wall wine rack",
    subCategory: "Wine Rack / Open Display",
  }),
  wall({
    masterCode: "W3030GD",
    height: 30,
    description: "30 inch Glass Door Wall Cabinet",
    subCategory: "Glass Door Wall",
    glassDoor: true,
  }),
  wall({
    masterCode: "W1542GD",
    height: 42,
    description: "15 inch Glass Door Wall Cabinet",
    subCategory: "Glass Door Wall",
  }),
];

function labels(rows: readonly Row[]) {
  return designerWallCatalogSections(rows, {
    heightOf: (cabinet) => cabinet.height,
    heightSectionLabel: heightLabel,
  }).map((section) => section.label);
}

describe("designerWallCatalogSections", () => {
  it("puts regular height groups first, wine racks next, and Glass Door Wall Cabinets last", () => {
    expect(labels(catalog)).toEqual([
      '12" High',
      '15" High',
      '18" High',
      '24" High',
      '30" High',
      '36" High',
      '42" High',
      "Wine Rack",
      "Wine Rack / Open Display",
      GLASS_DOOR_WALL_CABINETS_LABEL,
    ]);
  });

  it("keeps the same order when a height filter leaves one regular group plus matching specialty and glass rows", () => {
    const height30 = catalog.filter((cabinet) => cabinet.height === 30);
    expect(labels(height30)).toEqual([
      '30" High',
      GLASS_DOOR_WALL_CABINETS_LABEL,
    ]);

    const height15 = catalog.filter((cabinet) => cabinet.height === 15);
    expect(labels(height15)).toEqual([
      '15" High',
      "Wine Rack",
    ]);

    const height18 = catalog.filter((cabinet) => cabinet.height === 18);
    expect(labels(height18)).toEqual([
      '18" High',
      "Wine Rack / Open Display",
    ]);
  });

  it("omits empty specialty and glass sections", () => {
    const regularOnly = catalog.filter((cabinet) => /^W30\d{2}$/.test(cabinet.masterCode));
    expect(labels(regularOnly)).toEqual([
      '12" High',
      '15" High',
      '18" High',
      '24" High',
      '30" High',
      '36" High',
      '42" High',
    ]);
  });

  it("keeps glass wine racks in the glass section instead of a wine-rack group", () => {
    const glassRack = wall({
      masterCode: "WRC3018GD",
      height: 18,
      description: "Glass Door Wall wine rack",
      subCategory: "Wine Rack",
      glassDoor: true,
    });
    const sections = designerWallCatalogSections([...catalog, glassRack], {
      heightOf: (cabinet) => cabinet.height,
      heightSectionLabel: heightLabel,
    });
    expect(sections.at(-1)?.label).toBe(GLASS_DOOR_WALL_CABINETS_LABEL);
    expect(sections.at(-1)?.items.map((item) => item.masterCode)).toContain("WRC3018GD");
    expect(sections.filter((section) => section.label.toLowerCase().includes("wine")).flatMap((section) => section.items.map((item) => item.masterCode))).not.toContain("WRC3018GD");
  });
});
