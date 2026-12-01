/**
 * TEST ONLY harness for the Google Sheet inventory feed (one line, local dev).
 * Uses the real `useDesignerInventory` hook (so the real provider resolver,
 * admin guard, polling and stock evaluation run), the real stock badge and
 * toolbar control from the Designer, and `autoRedesignForStock` on a real
 * Auto-Design kitchen. DesignTool.tsx and InteractiveRoom3D are not touched.
 */
import "./index.css";
import { createRoot } from "react-dom/client";
import { useEffect, useMemo, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import { useDesignerInventory } from "@/lib/useDesignerInventory";
import { InventoryDesignStockControl, InventoryStockBadge } from "@/components/design/InventoryStockNotice";
import { autoRedesignForStock, checkLayout } from "@/lib/inventoryAutoRedesign";
import { cabinetWall, wallRunOffset, type PlacedCabinet } from "@/lib/design";
import { normalizeInventorySku } from "@/lib/inventoryProvider";
import { TEST_DISTRIBUTOR_ID, TEST_LINE_ID, TEST_LINE_NAME, buildTestKitchen, rebuildWithInStockOnly, testCatalog, testLineRows, testRoom } from "./inventorySheetKitchen";

type LogEntry = { t: string; ms: number; event: string };
const w = window as unknown as { __invLog: LogEntry[]; __invState: unknown };
w.__invLog = [];
const t0 = Date.now();
function log(event: string) {
  const entry = { t: new Date().toISOString(), ms: Date.now() - t0, event };
  w.__invLog.push(entry);
  console.log(`[inv] ${entry.t} ${event}`);
}

const built = buildTestKitchen();
const original: PlacedCabinet[] = built.ok ? built.placed : [];

function Plan({ placed, title, highlight }: { placed: readonly PlacedCabinet[]; title: string; highlight: ReadonlySet<string> }) {
  const S = 3.2;
  const rows = placed.map((item) => ({ item, wall: cabinetWall(item, testRoom), at: (() => { const wall = cabinetWall(item, testRoom); return wall ? wallRunOffset(item, wall, testRoom) : 0; })() }));
  const rect = (item: PlacedCabinet, wall: string | null, at: number) => {
    const depth = item.placement === "wall" ? 12 : 24;
    const inset = item.placement === "wall" ? 0 : 0;
    if (wall === "top") return { x: at * S, y: inset, w: Number(item.width) * S, h: depth * S };
    if (wall === "right") return { x: (testRoom.width - depth) * S, y: at * S, w: depth * S, h: Number(item.width) * S };
    return null;
  };
  const layer = (name: "base" | "wall") => rows.filter(({ item }) => name === "wall" ? item.placement === "wall" : item.placement !== "wall" && !/^MW/i.test(item.masterCode));
  return (
    <div className="rounded border bg-white p-2">
      <div className="text-xs font-semibold text-[#1a2744]">{title}</div>
      <div className="flex gap-3">
        {(["base", "wall"] as const).map((name) => (
          <svg key={name} width={testRoom.width * S + 2} height={testRoom.depth * S + 2} className="border bg-[#f8f6f1]">
            <text x={8} y={testRoom.depth * S - 8} fontSize={12} fill="#64748b">{name} layer (top view)</text>
            {layer(name).map(({ item, wall, at }) => {
              const r = rect(item, wall, at);
              if (!r) return null;
              const fill = item.placement === "appliance" ? "#9aa3ad" : highlight.has(item.uid) ? "#fcd34d" : item.fieldModificationNote ? "#fde68a" : "#e7dfcf";
              return (
                <g key={item.uid}>
                  <rect x={r.x} y={r.y} width={r.w} height={r.h} fill={fill} stroke="#1a2744" strokeWidth={1} />
                  <text x={r.x + r.w / 2} y={r.y + r.h / 2} fontSize={10} textAnchor="middle" dominantBaseline="middle" fill="#0f172a"
                    transform={wall === "right" ? `rotate(90 ${r.x + r.w / 2} ${r.y + r.h / 2})` : undefined}>{item.masterCode}</text>
                </g>
              );
            })}
          </svg>
        ))}
      </div>
    </div>
  );
}

function App() {
  const search = window.location.search;
  const inventory = useDesignerInventory({
    isAdmin: new URLSearchParams(search).get("viewer") !== "shopper",
    search,
    placed: original,
    room: testRoom,
    designStyleId: TEST_LINE_ID,
    distributorId: TEST_DISTRIBUTOR_ID,
    doorStyles: [{ id: TEST_LINE_ID, distributorId: TEST_DISTRIBUTOR_ID, ourName: TEST_LINE_NAME }],
    sameStyleCabinets: testLineRows,
  });
  const stock = inventory.stock;
  const stockKey = (stock ?? []).filter((row) => row.sku.startsWith(`${TEST_LINE_ID}:`)).map((row) => `${row.sku}=${row.qtyAvailable ?? "?"}`).sort().join(",");
  const lastKey = useRef("");
  useEffect(() => {
    if (!stock) return;
    if (stockKey !== lastKey.current) {
      log(`stock changed: ${stockKey.split(",").filter((entry) => entry.endsWith("=0")).join(" ") || "no zeros"}`);
      lastKey.current = stockKey;
    }
  }, [stock, stockKey]);
  const noticeKey = inventory.notices.map((notice) => notice.masterCode).join(",");
  useEffect(() => { log(`designer flags: ${noticeKey || "none"} (provider ${inventory.providerId})`); }, [noticeKey, inventory.providerId]);

  const redesign = useMemo(() => {
    if (!stock || inventory.providerId === "unknown") return null;
    const inStock = new Set((stock ?? []).filter((row) => row.sku.startsWith(`${TEST_LINE_ID}:`) && (row.qtyAvailable ?? 0) > 0).map((row) => normalizeInventorySku(row.sku.split(":")[1]!)));
    const result = autoRedesignForStock({
      placed: original, room: testRoom, catalog: testCatalog, stock, designStyleId: TEST_LINE_ID, distributorId: TEST_DISTRIBUTOR_ID,
      rebuild: () => rebuildWithInStockOnly(inStock),
    });
    return { result, check: checkLayout(original, result.placed, testRoom), localCheck: checkLayout(original, result.localPlaced, testRoom) };
  }, [stockKey, inventory.providerId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!redesign) return;
    log(`auto-redesign: ${redesign.result.steps.map((step) => `${step.fromCode}->${step.action}${step.toCodes.length ? `(${step.toCodes.join("+")})` : ""}`).join("; ") || "no change"} | ok=${redesign.check.ok}`);
  }, [redesign]);
  w.__invState = { providerId: inventory.providerId, notices: inventory.notices.map((n) => n.masterCode), steps: redesign?.result.steps ?? [], ok: redesign?.check.ok ?? null };

  const sheetRows = (stock ?? [])
    .filter((row) => row.sku.startsWith(`${TEST_LINE_ID}:`) && row.status !== "unknown")
    .sort((a, b) => a.sku.localeCompare(b.sku));
  const unknownCount = new Set((stock ?? []).filter((row) => row.status === "unknown").map((row) => row.sku.split(":").pop())).size;
  const changed = new Set((redesign?.result.placed ?? []).filter((item) => !original.some((o) => o.uid === item.uid && o.masterCode === item.masterCode)).map((item) => item.uid));
  const flagged = new Set(inventory.notices.map((notice) => notice.uid));
  return (
    <div className="space-y-3 p-4 text-sm text-[#0f172a]">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-semibold">TEST: Google Sheet inventory feed — {TEST_LINE_NAME} ({TEST_LINE_ID}) only</h1>
        <InventoryDesignStockControl simulationActive={inventory.simulationActive} forcedOutOfStock={inventory.forcedOutOfStock} notices={inventory.notices} onSwap={() => undefined} onSelect={() => undefined} />
      </div>
      <div id="status" className="text-xs text-slate-600">provider: <b>{inventory.providerId}</b> · sheet rows seen: {sheetRows.length} · flagged in plan: {inventory.notices.length} · last poll: {sheetRows[0]?.asOf ?? "—"}</div>
      <div className="grid grid-cols-[300px_1fr] gap-3">
        <div className="rounded border bg-white p-2">
          <div className="mb-1 text-xs font-semibold">Line catalog (what the sheet says)</div>
          <table id="picker" className="w-full text-xs"><tbody>
            {sheetRows.map((row) => (
              <tr key={row.sku} className={row.status === "out_of_stock" ? "text-red-700" : ""}>
                <td className="font-mono">{row.sku.split(":")[1]}</td><td>{row.qtyAvailable ?? "?"}</td><td>{row.status}</td>
              </tr>
            ))}
          </tbody></table>
          <div className="mt-1 text-[11px] text-slate-500">{unknownCount} other line SKUs are not in the sheet → status "unknown" (Designer shows nothing, redesign won't use them).</div>
        </div>
        <div className="space-y-2">
          <div className="rounded border bg-white p-2">
            <div className="text-xs font-semibold">Placed cabinets flagged by the Designer's badge (selected-cabinet badge, rendered per cabinet here)</div>
            <div className="flex flex-wrap gap-2">
              {original.filter((item) => flagged.has(item.uid)).map((item) => (
                <div key={item.uid} className="flex items-center gap-1 rounded border px-2 py-1"><span className="font-mono">{item.masterCode}</span>
                  <InventoryStockBadge notice={inventory.noticeFor(item.uid)} onSwap={() => undefined} /></div>
              ))}
              {flagged.size === 0 ? <span className="text-xs text-slate-500">none</span> : null}
            </div>
          </div>
          <Plan placed={original} title="Plan before (Auto-Design build, all in stock)" highlight={flagged} />
          <Plan placed={redesign?.result.placed ?? original} title={`Auto-redesign against the sheet — layout check: ${redesign?.check.ok ? "PASS" : "FAIL"}${redesign?.result.steps.some((s) => s.action === "rebuild") ? " (full rebuild)" : ""}`} highlight={changed} />
          <pre id="steps" className="whitespace-pre-wrap rounded border bg-white p-2 text-[11px]">{JSON.stringify({ steps: redesign?.result.steps, newGapsOrOverlaps: redesign?.check.newIssues, runExtentChanges: redesign?.check.extentChanges, doorRule: redesign?.check.doorRuleViolations, corners: [redesign?.check.cornersBefore, redesign?.check.cornersAfter], appliancesMoved: redesign?.check.appliancesMoved, stillOutOfStock: redesign?.result.outOfStockRemaining }, null, 1)}</pre>
        </div>
      </div>
    </div>
  );
}

const queryClient = new QueryClient();
// No backend: the hook only calls tRPC for the admin simulation stub, never for the sheet.
const trpcClient = createTRPCClient({ links: [httpBatchLink({ url: "/__no-backend__/trpc", transformer: superjson })] } as never);
createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient as never} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}><App /></QueryClientProvider>
  </trpc.Provider>,
);
