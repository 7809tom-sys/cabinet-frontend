/**
 * TEST ONLY (Nov 30 2026): a Google Sheet as a live inventory source for ONE
 * product line, in a local dev build.
 *
 * The sheet is read as CSV (a published-to-web CSV link, or a local CSV export
 * of the same sheet) and parsed with the vendor upload parser
 * (`parseInventoryCsv`), so the columns are the same ones vendors already use:
 * `sku`, `quantity on hand`, optional `out of stock`.
 *
 * Scope: every row is keyed as `<lineStyleId>:<SKU>`, so the sheet can only
 * mark cabinets in that one door style / product line. Every other SKU stays
 * `unknown`, which the Designer ignores.
 *
 * Never selected in a production build: `resolveDesignerInventoryProvider`
 * only returns this when `import.meta.env.DEV` (or the explicit
 * VITE_INVENTORY_SHEET_TEST=1 test flag) is set AND the viewer is an admin AND
 * the URL carries `?inventorySheet=<csv url>&inventorySheetLine=<styleId>`.
 */
import { parseInventoryCsv } from "@shared/inventorySync";
import {
  normalizeInventorySku,
  stockStatusFromVendorRecord,
  type InventoryProvider,
  type StockStatusResult,
} from "./inventoryProvider";

export const INVENTORY_SHEET_QUERY = "inventorySheet";
export const INVENTORY_SHEET_LINE_QUERY = "inventorySheetLine";
export const INVENTORY_SHEET_POLL_QUERY = "inventorySheetPollMs";
export const INVENTORY_SHEET_DEFAULT_POLL_MS = 5_000;
/** Google throttles published CSV links; never poll faster than this. */
export const INVENTORY_SHEET_MIN_POLL_MS = 2_000;

export type SheetInventorySnapshot = {
  fetchedAt: string;
  rows: number;
  issues: number;
  byKey: Map<string, StockStatusResult>;
};

export function sheetSnapshotFromCsv(text: string, lineStyleId: number, fetchedAt = new Date().toISOString()): SheetInventorySnapshot {
  const parsed = parseInventoryCsv(text);
  const byKey = new Map<string, StockStatusResult>();
  for (const row of parsed.rows) {
    const status = stockStatusFromVendorRecord({
      sku: row.sku,
      quantityOnHand: row.quantityOnHand ?? null,
      outOfStock: row.outOfStock ?? null,
      vendor: "google-sheet-test",
      asOf: fetchedAt,
    });
    byKey.set(normalizeInventorySku(`${lineStyleId}:${row.sku}`), status);
  }
  return { fetchedAt, rows: parsed.rows.length, issues: parsed.issues.length, byKey };
}

export function readSheetInventoryRequest(search: string): { url: string; lineStyleId: number; pollMs: number } | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const url = params.get(INVENTORY_SHEET_QUERY)?.trim();
  const line = Number(params.get(INVENTORY_SHEET_LINE_QUERY));
  if (!url || !Number.isInteger(line) || line <= 0) return null;
  const rawPoll = Number(params.get(INVENTORY_SHEET_POLL_QUERY));
  const pollMs = Number.isFinite(rawPoll) && rawPoll > 0
    ? Math.max(INVENTORY_SHEET_MIN_POLL_MS, rawPoll)
    : INVENTORY_SHEET_DEFAULT_POLL_MS;
  return { url, lineStyleId: line, pollMs };
}

export function sheetInventoryTestEnabled(): boolean {
  return import.meta.env.DEV === true || import.meta.env.VITE_INVENTORY_SHEET_TEST === "1";
}

/**
 * Polls the CSV at most once per `pollMs`; calls inside that window reuse the
 * cached snapshot. A failed fetch keeps the last good snapshot (stale beats
 * flagging everything), and an empty first fetch reports `unknown`.
 */
export class SheetInventoryProvider implements InventoryProvider {
  readonly id = "vendor-api" as const;
  readonly configured = true;
  readonly source = "google-sheet-test" as const;
  private snapshot: SheetInventorySnapshot | null = null;
  private inflight: Promise<SheetInventorySnapshot | null> | null = null;
  private lastFetchMs = 0;
  lastError: string | null = null;

  constructor(
    readonly url: string,
    readonly lineStyleId: number,
    readonly pollMs: number = INVENTORY_SHEET_DEFAULT_POLL_MS,
    private readonly fetchText: (url: string) => Promise<string> = async (target) => {
      const sep = target.includes("?") ? "&" : "?";
      const response = await fetch(`${target}${sep}_ts=${Date.now()}`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Sheet CSV returned ${response.status}`);
      return response.text();
    },
    private readonly now: () => number = () => Date.now(),
  ) {}

  get lastSnapshot(): SheetInventorySnapshot | null {
    return this.snapshot;
  }

  async refresh(force = false): Promise<SheetInventorySnapshot | null> {
    if (!force && this.snapshot && this.now() - this.lastFetchMs < this.pollMs) return this.snapshot;
    if (this.inflight) return this.inflight;
    this.inflight = (async () => {
      try {
        const text = await this.fetchText(this.url);
        this.snapshot = sheetSnapshotFromCsv(text, this.lineStyleId, new Date(this.now()).toISOString());
        this.lastError = null;
      } catch (error) {
        this.lastError = error instanceof Error ? error.message : String(error);
      } finally {
        this.lastFetchMs = this.now();
        this.inflight = null;
      }
      return this.snapshot;
    })();
    return this.inflight;
  }

  async getStockStatus(skus: readonly string[]): Promise<readonly StockStatusResult[]> {
    const snapshot = await this.refresh();
    return skus.map((sku) => {
      const row = snapshot?.byKey.get(normalizeInventorySku(sku));
      return row ? { ...row, sku } : { sku, status: "unknown" as const };
    });
  }
}
