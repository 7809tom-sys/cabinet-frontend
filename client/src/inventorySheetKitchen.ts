/**
 * TEST ONLY: the fixed kitchen the Google Sheet inventory test runs against.
 * A real Auto-Design L-shape build in Shaker White (330014) from the checked-in
 * catalog fixture. Used by dev/inventory-sheet-test.html and the case runner.
 */
import matrixCatalog from "@/lib/__fixtures__/autoDesignMatrixCatalog.json";
import { mergeAutoDesignRefrigeratorCaps, runAutoDesignLayout } from "@/lib/autoDesignLayout";
import type { DesignCabinet, PlacedCabinet, RoomData } from "@/lib/design";
import { inventoryCandidateFromDesignCabinet } from "@/lib/inventoryAlternatives";

export const TEST_LINE_ID = 330014;
export const TEST_LINE_NAME = "Shaker White";
export const TEST_DISTRIBUTOR_ID = 1;
const pack = (matrixCatalog as unknown as Record<string, { base: DesignCabinet[]; wall: DesignCabinet[]; accessory: DesignCabinet[] }>)[String(TEST_LINE_ID)]!;
const palette = [
  { id: 0, masterCode: "RANGE-30", description: "RANGE-30", category: "Appliance", subCategory: "Appliance", width: "30", depth: "25", height: "36", placement: "appliance" },
  { id: 2, masterCode: "DW-24", description: "DW-24", category: "Appliance", subCategory: "Appliance", width: "24", depth: "24", height: "34.5", placement: "appliance" },
  { id: 5, masterCode: "MW-30", description: 'Over-Range Microwave 30"', category: "Appliance", subCategory: "Appliance", width: "30", depth: "15", height: "16", placement: "appliance" },
] as unknown as DesignCabinet[];
export const testRoom: RoomData = { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
export const testLineRows: DesignCabinet[] = [...pack.base, ...pack.wall, ...pack.accessory];

export function buildTestKitchen(exclude: readonly string[] = []): { ok: true; placed: PlacedCabinet[] } | { ok: false; message: string } {
  let uid = 0;
  const drop = new Set(exclude.map((code) => code.toUpperCase()));
  const keep = (rows: DesignCabinet[]) => rows.filter((row) => !drop.has(String(row.masterCode).toUpperCase()));
  const run = runAutoDesignLayout({
    input: {
      layoutType: "l-shape", originCorner: "left", runDirection: "right", wallCabinetHeightIn: 30,
      sink: { wallLabel: "Wall 1", centerOffsetIn: 72 }, sinkBaseWidthIn: 36, sinkBaseKind: "regular",
      stove: { wallLabel: "Wall 2", centerOffsetIn: 66 },
      skipDishwasher: false, dishwasher: { wallLabel: "Wall 1", centerOffsetIn: 102 }, refrigerator: null,
    },
    room: testRoom, openings: [], baseCatalog: keep(pack.base), wallCatalog: keep(pack.wall), fillers: keep(pack.accessory),
    appliancePalette: palette, refrigeratorCaps: mergeAutoDesignRefrigeratorCaps(keep(pack.wall), []), refrigeratorEndPanels: [],
    styleId: TEST_LINE_ID, makeUid: () => `k-${++uid}`,
  } as never) as { ok: boolean; message?: string; placed?: PlacedCabinet[] };
  return run.ok ? { ok: true, placed: run.placed! } : { ok: false, message: run.message ?? "build failed" };
}

export const testCatalog = testLineRows.map((row) =>
  inventoryCandidateFromDesignCabinet(row, { styleId: TEST_LINE_ID, distributorId: TEST_DISTRIBUTOR_ID, doorStyleName: TEST_LINE_NAME }));

/** Rebuild with ONLY codes the sheet reports with qty > 0 for this line. */
export function rebuildWithInStockOnly(inStockCodes: ReadonlySet<string>): PlacedCabinet[] | null {
  const all = testLineRows.map((row) => String(row.masterCode).toUpperCase());
  const run = buildTestKitchen(all.filter((code) => !inStockCodes.has(code)));
  return run.ok ? run.placed : null;
}
