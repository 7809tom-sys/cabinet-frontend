/**
 * TEST ONLY feature (Nov 30 2026): Google Sheet stock for one line drives an
 * automatic redesign. These cases mirror the live sheet run on the box.
 */
import { describe, expect, it } from "vitest";
import { collectInventoryLookupSkus } from "./inventoryAlternatives";
import { SheetInventoryProvider, readSheetInventoryRequest, sheetSnapshotFromCsv } from "./sheetInventoryProvider";
import { autoRedesignForStock, checkLayout } from "./inventoryAutoRedesign";
import { TEST_LINE_ID, buildTestKitchen, testCatalog, testRoom } from "../inventorySheetKitchen";

const SHEET = [
  "line_id,line_name,sku,description,width_in,placement,quantity on hand,notes",
  ...Object.entries({ B12: 6, B15: 4, B18: 5, "3DB18": 3, B21: 4, B24: 6, B27: 5, "3DB27": 2, B30: 0, B33: 0, B36: 3, SB36: 3, BBC36: 2, W1230: 6, "W-15-30": 4, W1830: 8, W2430: 5, W2730: 6, WBC2730: 2, W3012: 4, W3612: 3, F342: 12 })
    .map(([sku, qty]) => `330014,Shaker White,${sku},x,0,base,${qty},`),
];
function csvWith(changes: Record<string, number>): string {
  return SHEET.map((line, index) => {
    if (index === 0) return line;
    const cells = line.split(",");
    if (cells[2]! in changes) cells[6] = String(changes[cells[2]!]);
    return cells.join(",");
  }).join("\n");
}

async function run(changes: Record<string, number>) {
  const built = buildTestKitchen();
  if (!built.ok) throw new Error(built.message);
  const provider = new SheetInventoryProvider("test", TEST_LINE_ID, 5000, async () => csvWith(changes));
  const stock = await provider.getStockStatus(collectInventoryLookupSkus(built.placed, testCatalog, TEST_LINE_ID));
  const result = autoRedesignForStock({ placed: built.placed, room: testRoom, catalog: testCatalog, stock, designStyleId: TEST_LINE_ID, distributorId: 1 });
  return { before: built.placed, result, check: checkLayout(built.placed, result.placed, testRoom) };
}

describe("sheet inventory provider", () => {
  it("scopes rows to one line and maps 0 to out of stock", () => {
    const snap = sheetSnapshotFromCsv(csvWith({ B18: 0 }), TEST_LINE_ID);
    expect(snap.byKey.get("330014:B18")?.status).toBe("out_of_stock");
    expect(snap.byKey.get("330014:B12")?.status).toBe("in_stock");
    expect(snap.byKey.has("B18")).toBe(false);
  });
  it("needs both the URL and the line, and floors the poll interval", () => {
    expect(readSheetInventoryRequest("?inventorySheet=x")).toBeNull();
    expect(readSheetInventoryRequest("?inventorySheet=x&inventorySheetLine=330014&inventorySheetPollMs=10")?.pollMs).toBe(2000);
  });
  it("keeps the last good snapshot when a poll fails", async () => {
    let fail = false;
    let now = 0;
    const provider = new SheetInventoryProvider("t", TEST_LINE_ID, 1000, async () => { if (fail) throw new Error("down"); return csvWith({ B18: 0 }); }, () => now);
    expect((await provider.getStockStatus(["330014:B18"]))[0]!.status).toBe("out_of_stock");
    fail = true;
    now = 5000;
    expect((await provider.getStockStatus(["330014:B18"]))[0]!.status).toBe("out_of_stock");
    expect(provider.lastError).toBe("down");
  });
});

describe("auto-redesign from sheet stock", () => {
  it("single base B18 at 0: same-width 3DB18, layout unchanged", async () => {
    const { result, check } = await run({ B18: 0 });
    expect(result.steps.map((step) => step.toCodes.join("+"))).toEqual(["3DB18"]);
    expect(result.outOfStockRemaining).toEqual([]);
    expect(check.ok).toBe(true);
  });
  it("sink base SB36 at 0: B36 with false front, layout unchanged", async () => {
    const { result, check } = await run({ SB36: 0 });
    expect(result.steps[0]).toMatchObject({ action: "sink-swap", toCodes: ["B36"] });
    expect(check.ok).toBe(true);
  });
  it("corner BBC36 at 0 with no other corner in stock: never split, left flagged", async () => {
    const { result, check } = await run({ BBC36: 0 });
    expect(result.steps[0]).toMatchObject({ action: "unresolved", fromCode: "BBC36" });
    expect(result.outOfStockRemaining.some((entry) => entry.endsWith(":BBC36"))).toBe(true);
    expect(check.cornersAfter).toEqual(check.cornersBefore);
  });
  it("whole 27 inch width at 0: base and uppers rebalance to the same run lengths; the 27 inch corner wall stays flagged", async () => {
    const { result, check } = await run({ B27: 0, "3DB27": 0, W2730: 0, WBC2730: 0 });
    expect(check.newIssues).toEqual([]);
    expect(check.extentChanges).toEqual([]);
    expect(check.doorRuleViolations).toEqual([]);
    expect(result.placed.some((item) => item.masterCode === "B27" || item.masterCode === "W2730")).toBe(false);
    expect(result.outOfStockRemaining.map((entry) => entry.split(":")[1])).toEqual(["WBC2730"]);
  });
});
