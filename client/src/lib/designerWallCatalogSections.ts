/**
 * Wall-tab catalog sections for the 3D kitchen designer.
 *
 * Regular non-glass wall cabinets stay grouped by height and lead the list.
 * Specialty non-glass sections (wine racks) follow those height groups.
 * Glass-door wall cabinets stay in their own section at the bottom so a
 * shopper opening the Wall tab, or a height filter, reaches solid-door
 * cabinets first.
 */
import { designerWallWineRackSections, isWallWineRackCabinet, type WallWineRackFields } from "@shared/wallWineRack";

export const GLASS_DOOR_WALL_CABINETS_LABEL = "Glass Door Wall Cabinets";

export type DesignerWallCatalogCabinet = WallWineRackFields & {
  glassDoor?: boolean | null;
};

export type DesignerWallCatalogSection<T> = {
  label: string;
  items: T[];
};

export function isDesignerCatalogGlassChoice(cabinet: DesignerWallCatalogCabinet): boolean {
  return (
    cabinet.glassDoor === true
    || /(?:PG|GD)(?:\d|$)/i.test(cabinet.masterCode ?? "")
    || /glass[- ]?door|glass front/i.test(cabinet.description ?? "")
  );
}

export function designerWallCatalogSections<T extends DesignerWallCatalogCabinet>(
  cabinets: readonly T[],
  options: {
    isGlass?: (cabinet: T) => boolean;
    heightOf: (cabinet: T) => number;
    heightSectionLabel: (height: number) => string;
  },
): DesignerWallCatalogSection<T>[] {
  const isGlass = options.isGlass ?? isDesignerCatalogGlassChoice;
  const glass: T[] = [];
  const standard: T[] = [];
  const nonGlass: T[] = [];

  for (const cabinet of cabinets) {
    if (isGlass(cabinet)) {
      glass.push(cabinet);
      continue;
    }
    nonGlass.push(cabinet);
    if (!isWallWineRackCabinet(cabinet)) standard.push(cabinet);
  }

  const byHeight = new Map<number, T[]>();
  for (const cabinet of standard) {
    const height = options.heightOf(cabinet);
    const items = byHeight.get(height) ?? [];
    items.push(cabinet);
    byHeight.set(height, items);
  }

  const sections: DesignerWallCatalogSection<T>[] = [];
  for (const [height, items] of Array.from(byHeight.entries()).sort((a, b) => a[0] - b[0])) {
    sections.push({ label: options.heightSectionLabel(height), items });
  }
  sections.push(...designerWallWineRackSections(nonGlass));
  if (glass.length > 0) {
    sections.push({ label: GLASS_DOOR_WALL_CABINETS_LABEL, items: glass });
  }
  return sections;
}
