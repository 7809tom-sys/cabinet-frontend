import { useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleHelp, Download, FileText, Layers3, Map as MapIcon, Maximize2, Move3D, Plus, Ruler, ShoppingBag, Trash2, Undo2, WandSparkles } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ClosetStudioAccessories } from "@/components/vendor/ClosetStudioAccessories";
import { ClosetStudioGuidedFlow, ClosetStudioGuidedSummary, type GuidedRoom } from "@/components/vendor/ClosetStudioGuidedFlow";
import { VendorClosetScene } from "@/components/vendor/VendorClosetScene";
import type { ClosetCameraView } from "@/components/vendor/closetStudioCamera";
import { ClosetWallElevation } from "@/components/vendor/ClosetWallElevation";
import { CLOZX_CATALOG, CLOZX_DRAWER_BOX, CLOZX_PRICE_LABEL, CLOZX_PULL_DRILLING_NOTE, CLOZX_PULLS, clozxFinishSwatchSrc, clozxProduct, clozxPublicReferenceCatalog, type ClozxHardwareFinish, type ClozxPublicReference, type ClozxPullStyle } from "@/lib/clozxCatalog";
import {
  addStudioBay, addStudioConnectedCorner, autoBuildStudio, autoBuildStudioFromAnswers, createKidsStudioDesign, kidsGuidance, KIDS_MAX_AGE, KIDS_MAX_HEIGHT_IN, KIDS_MIN_AGE, KIDS_MIN_HEIGHT_IN, MODE_AUTO_BUILD_DEFAULTS, STUDIO_AUTO_BUILD_MAX_COUNT, STUDIO_ROOM_HEIGHT_DEFAULT_IN, STUDIO_SHELF_LADDER_MAX_COUNT, STUDIO_SHELF_LADDER_SPACING_IN, STUDIO_SHELF_LADDER_START_IN, addStudioCornerShelf, changeStudioFinish, configureStudioBayCut, createStudioDesign, createStudioReviewDemo, insertStudioBay, placeStudioShelfLadder, moveStudioBasketPlacement, moveStudioCornerShelf, moveStudioItem, removeStudioBasketPlacement, removeStudioCornerShelf, setStudioShelfHeight, studioBays, studioCenteredBayIndex, studioCornerShelfSku, studioSnapShelfHeight, updateStudioBasketPlacement,
  restoreStudioDesign, snapStudioBasketPlacement, snapStudioPart, canStageStudioPart, STUDIO_FINISHES, STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG, STUDIO_MODES, STUDIO_WALLS,
  STUDIO_BASKET_REFERENCE_OPTIONS, STUDIO_CORNER_IDS, STUDIO_FIT_CAPABILITY_REGISTRY, replaceStudioWallBays, studioBayCut, studioBasketDesignError, studioBasketPlacementsForWall, studioCollision, studioCornerIdsForWall, studioCornerMeasuredGap, studioCornerShelves, studioCornerDesignError, studioFixedBottom, studioFixedTop, studioItemHeight, studioPartReferences, studioStockWidth, studioTakeoff, studioWallLength, studioWallOccupancy, studioWidth, switchStudioWall,
  STUDIO_GUIDED_DEFAULTS, STUDIO_GUIDED_ROOM_DEFAULTS, studioGuidedSummaryLines, STUDIO_STOCK_WIDTHS, studioIsSixInchWidth, studioSnapSixInchWidth,
  STUDIO_PARTITIONS, STUDIO_THREE_INCH_WIDTHS, STUDIO_BAY_WIDTH_MIN_IN, STUDIO_BAY_WIDTH_MAX_IN, alignStudioBridgedCornerShelves, ensureStudioBridgedCorners, setStudioPartitionCode, setStudioUprightPartitionCode, setStudioWallSectionCount, setStudioBayWidth, studioPartitionCode, studioPartitionCodeAt, setStudioPartitionDepth, setStudioBayDoors, setStudioBayDoorHeight, setStudioBayDoorBottom, studioBayDoorBottomIn, studioBayDoorHeightIn, studioBayFixedBottom, studioBayFixedTop, studioDoorHeightFitsBay, moveStudioPartition, splitStudioBayWithPartition, dropStudioPartition, removeStudioPartition, addStudioPartitionBeside, studioPartitionDepthIn, studioDoorCountForWidth,
  type StudioAutoBuildOptions, type StudioBay, type StudioCornerId, type StudioCornerKind, type StudioCornerShelfMount, type StudioDesign, type StudioGuidedAnswers, type StudioItem, type StudioKind, type StudioMode, type StudioPartitionCode, type StudioStockWidth, type StudioWall,
} from "@/lib/vendorClosetStudio";
import { studioDrawerDepthWarning, studioIsSpecialOrderDepth } from "@/lib/clozxStudioRules";

const STORAGE_KEY = "vendor-closet-studio:v1";
const TAB_ID_KEY = "vendor-closet-studio:tab-id";
/** Separate from the design draft: this is a view preference, never part of a saved closet. */
const DECOR_PREF_KEY = "vendor-closet-studio:decor";
const closetStudioTabStorageKey = (storageKey: string) => {
  if (typeof window === "undefined") return `${storageKey}:tab:ssr`;
  try {
    let tabId = window.sessionStorage.getItem(TAB_ID_KEY);
    if (!tabId) {
      tabId = crypto.randomUUID();
      window.sessionStorage.setItem(TAB_ID_KEY, tabId);
    }
    return `${storageKey}:tab:${tabId}`;
  } catch {
    return `${storageKey}:tab:fallback`;
  }
};
const readStudioDraft = (storageKey: string) => {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(closetStudioTabStorageKey(storageKey)) ?? window.localStorage.getItem(storageKey);
  } catch {
    return window.localStorage.getItem(storageKey);
  }
};
const card: Record<StudioKind, { title: string; subtitle: string; icon: string }> = {
  shelf: { title: "Adjustable shelf", subtitle: "An easy place for anything", icon: "▰" },
  rod: { title: "Hanging rod", subtitle: "Hang what you reach for", icon: "─" },
  drawer: { title: "CLOzX drawer", subtitle: "Double-wall metal box · soft-close undermount", icon: "▤" },
  shoe: { title: "Shoe organizer", subtitle: "45° illustrative pitch · verify supplier fit", icon: "⌄" },
};
const SHOE_PITCH_CAVEAT = `${STUDIO_ILLUSTRATIVE_SHOE_PITCH_DEG}° illustrative shoe pitch — supplier fit and attachment must be verified.`;
const CORNER_PLANNING_CAVEAT = "29.5″ visual-planning envelope only—not a curved profile, cut, support, connector, or installation guide. Official CLOzX corner SKUs are pending the dealer sheet.";
// Operational trace only: lets release verification prove the matching lazy Studio asset reached production.
const STUDIO_RELEASE_TRACE = "corner-wall-basket-r1";
const studioFocus = "[&_a:focus-visible]:outline-[#d7a46c] [&_button:focus-visible]:outline-[#d7a46c] [&_input:focus-visible]:outline-[#d7a46c] [&_select:focus-visible]:outline-[#d7a46c] [&_a:focus-visible]:outline-2 [&_button:focus-visible]:outline-2 [&_input:focus-visible]:outline-2 [&_select:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-offset-2 [&_input:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-offset-2";
const money = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
const wallNames: Record<StudioWall, string> = { back: "Back wall", left: "Left wall", right: "Right wall", front: "Front wall" };
const modeNames: Record<StudioMode, string> = { closet: "Closet", pantry: "Pantry", mudroom: "Mudroom", kids: "Kids' closet" };
const cornerNames: Record<StudioCornerId, string> = { "back-left": "Back-left", "back-right": "Back-right", "front-left": "Front-left", "front-right": "Front-right" };
const finishSwatchSrc = (finish: StudioDesign["finish"]) => clozxFinishSwatchSrc(finish);
type StudioReference = ReturnType<typeof studioTakeoff>;
type IntroForm = { width: string; depth: string; height: string; age: string; kidsHeight: string };
type SceneTab = "3d" | "back" | "left" | "right" | "top";
const AUTO_BUILD_KINDS: { key: keyof StudioAutoBuildOptions; label: string }[] = [{ key: "rods", label: "Rods" }, { key: "shelves", label: "Shelves" }, { key: "drawers", label: "Drawers" }, { key: "shoes", label: "Shoes" }];
const pantryAutoBuildKinds: { key: keyof StudioAutoBuildOptions; label: string }[] = [{ key: "shelves", label: "Shelves" }, { key: "drawers", label: "Drawers" }];
const designHasParts = (design: StudioDesign) => STUDIO_WALLS.some((wall) => studioBays(design, wall).some((bay) => bay.items.length)) || Boolean(design.cornerShelves?.length) || Boolean(design.basketPlacements?.length);

/**
 * Scrolls the nearest scrollable ancestor only. `scrollIntoView` walks every ancestor,
 * including the document, so using it inside the Studio's dock scrolled the whole page
 * back to the top and made the lower controls unreachable.
 */
function scrollWithinScroller(element: HTMLElement, block: "start" | "center" = "start") {
  let container: HTMLElement | null = element.parentElement;
  while (container && container !== document.body && container !== document.documentElement) {
    const style = window.getComputedStyle(container);
    if (/(auto|scroll)/.test(style.overflowY) && container.scrollHeight > container.clientHeight + 1) break;
    container = container.parentElement;
  }
  if (!container || container === document.body || container === document.documentElement) {
    element.scrollIntoView?.({ block, behavior: "smooth" });
    return;
  }
  const offset = element.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
  const top = block === "center" ? Math.max(0, offset - (container.clientHeight - element.offsetHeight) / 2) : offset;
  if (typeof container.scrollTo === "function") container.scrollTo({ top, behavior: "smooth" });
  else container.scrollTop = top;
}

/** Applies new room dimensions only if everything already placed still fits; otherwise says exactly what no longer fits. */
function applyRoomSize(design: StudioDesign, room: { wallWidthIn: number; roomDepthIn: number; roomHeightIn?: number }): { ok: true; design: StudioDesign } | { ok: false; reason: string } {
  const candidate: StudioDesign = { ...design, ...room };
  for (const wallId of STUDIO_WALLS) {
    const scoped = switchStudioWall(candidate, wallId);
    if (studioWidth(scoped) > studioWallLength(scoped)) return { ok: false, reason: `That is smaller than what is already used: the ${wallNames[wallId].toLowerCase()} needs ${studioWidth(scoped)} in of connected towers but would be ${studioWallLength(scoped)} in. Remove towers first or enter a larger size.` };
  }
  const cornerError = studioCornerDesignError(candidate);
  if (cornerError) return { ok: false, reason: cornerError };
  const basketError = studioBasketDesignError(candidate);
  if (basketError) return { ok: false, reason: basketError };
  for (const wallId of STUDIO_WALLS) {
    const scoped = switchStudioWall(candidate, wallId);
    for (let i = 0; i < scoped.bays.length; i++) for (const item of scoped.bays[i].items) {
      const error = studioCollision(scoped, i, item, item.id);
      if (error) return { ok: false, reason: `That room height no longer fits your parts: ${error}` };
    }
  }
  return { ok: true, design: candidate };
}

function downloadMaterialReference(design: StudioDesign, bill: StudioReference) {
  const lines = ["CLOZX · MATERIAL REFERENCE ONLY", `${CLOZX_PRICE_LABEL} · not a checkout quote`, `${modeNames[design.mode]}${design.mode === "kids" && design.kids ? ` (age ${design.kids.ageYears}, ${design.kids.heightIn} in tall)` : ""} · ${design.finish} · ${design.mount} · all room walls aggregated`, "", "SKU,Description,Quantity,Placeholder unit,Placeholder extended"];
  bill.lines.forEach((line) => lines.push([line.sku, `"${line.label.replaceAll('"', '""')}"`, line.qty, line.unitUsd.toFixed(2), (line.qty * line.unitUsd).toFixed(2)].join(",")));
  lines.push("", `Historical List reference total,,,,${bill.subtotalUsd.toFixed(2)}`, "", "UNVERIFIED: " + bill.missing.join(" | "));
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = "clozx-placeholder-reference.csv"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

function ReferenceRows({ bill, compact = false }: { bill: StudioReference; compact?: boolean }) {
  return <>
    {(["cleat", "panel", "shelf", "accessory", "hardware"] as const).map((section) => {
      const items = bill.lines.filter((line) => line.section === section);
      if (!items.length) return null;
      const heading = { cleat: "01 · Start with the cleat", panel: "02 · Uprights / shared sides", shelf: "03 · Shelves", accessory: "04 · Placed accessories", hardware: "05 · Verified hardware" }[section];
      return <section key={section} className={compact ? "mb-4" : "mb-6"}><h3 className="mb-2 border-b border-[#eae4da] pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#837565]">{heading}</h3>
        <div className={compact ? "space-y-2" : "space-y-3"}>{items.map((item) => <div key={`${section}-${item.sku}-${item.label}`} className="flex gap-3 text-xs">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#eae7df] font-semibold text-[#5e5449]">{item.qty}×</span>
          <div className="min-w-0 flex-1"><p className="font-semibold leading-snug text-[#343b3d]">{item.label}</p><p className="text-[11px] text-[#918779]">SKU {item.sku}{item.packNote ? ` · ${item.packNote}` : ""}</p></div>
          <span className="shrink-0 font-semibold tabular-nums text-[#343b3d]">{money(item.qty * item.unitUsd)}</span>
        </div>)}</div></section>;
    })}
    <div className="rounded-xl border border-[#e6d6bd] bg-[#fff6e6] p-3 text-[11px] leading-relaxed text-[#6c5b41]"><strong>Not an installation-ready bill.</strong> {bill.missing.join(" ")}</div>
  </>;
}

const STUDIO_SOURCE_CATALOG = clozxPublicReferenceCatalog();
const STUDIO_SOURCE_CATEGORIES = Array.from(new Set(STUDIO_SOURCE_CATALOG.map((part) => part.category)));

function catalogDimensions(part: ClozxPublicReference) {
  const values = [
    part.widthIn != null ? `W ${part.widthIn}″` : null,
    part.heightIn != null ? `H ${part.heightIn}″` : null,
    part.depthIn != null ? `D ${part.depthIn}″` : null,
    part.lengthIn != null ? `L ${part.lengthIn}″` : null,
    part.thicknessIn != null ? `T ${part.thicknessIn}″` : null,
  ].filter(Boolean);
  return values.length ? values.join(" · ") : "Source dimensions not published";
}

/** Quest CLOzX source catalog for Closet Studio. Discovery only; never a placement or installation claim. */
function SourceCatalogReference({ compact = false, hiddenSkus }: { compact?: boolean; hiddenSkus?: ReadonlySet<string> }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const normalizedQuery = query.trim().toLowerCase();
  const visible = useMemo(() => STUDIO_SOURCE_CATALOG.filter((part) =>
    !hiddenSkus?.has(part.sku)
    && (category === "All" || part.category === category)
    && (!normalizedQuery || [part.sku, part.description, part.finish, part.category].some((value) => value.toLowerCase().includes(normalizedQuery))),
  ), [category, hiddenSkus, normalizedQuery]);
  const grouped = useMemo(() => STUDIO_SOURCE_CATEGORIES.map((name) => ({ name, parts: visible.filter((part) => part.category === name) })).filter((group) => group.parts.length), [visible]);
  const referenceOnlyCount = STUDIO_SOURCE_CATALOG.filter((part) => !part.placeable).length;
  const capabilityBySku = useMemo(() => new Map(STUDIO_FIT_CAPABILITY_REGISTRY.map((entry) => [entry.sku, entry])), []);

  return <section className={`border-t border-[#e8e0d6] ${compact ? "mt-4 pt-4" : "mt-6 pt-5"}`} data-testid="vendor-source-catalog">
    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">CLOzX source catalog</p>
    <h3 className="mt-1 font-serif text-lg text-[#29352f]">Quest CLOzX parts, clearly separated from placement.</h3>
    <p className="mt-2 text-[11px] leading-relaxed text-[#766f65]">{STUDIO_SOURCE_CATALOG.length} CLOzX planning records from the 2025 catalog and install sheet. {CLOZX_PRICE_LABEL}. This browser is a source reference—not a checkout quote or installation guide. {referenceOnlyCount} records are catalog-reference-only; corner and basket visuals stay restricted planning controls.</p>
    <p className="mt-2 rounded-md bg-[#fff6e7] px-2 py-2 text-[10px] leading-relaxed text-[#76563a]">Construction is 3/4″ industrial particle board with TFL and PVC face edgebanding, 5mm nickel shelf pins on 32mm centers. Standard partition depth is 14″. Prices are placeholders pending Tom’s official Quest CLOzX dealer price list, grouped by Price Group so that list can drop in later. Basket SKUs remain visual planning only until the full SKU sheet arrives. Curved corner shelves and CLOzX Revolve are not offered. L- and U-shaped closets join standard straight shelves at a 90° corner with the p. 242 color-matched H-channel Bridge; Bridge pricing is $0 / confirm with Quest dealer quote.</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
      <label className="text-[10px] font-semibold text-[#766f65]">Find a source part<input aria-label="Search CLOzX source catalog" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="SKU, partition, drawer…" className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]" /></label>
      <label className="text-[10px] font-semibold text-[#766f65]">Category<select aria-label="Filter CLOzX source catalog by category" value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 h-10 min-w-32 rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]"><option value="All">All categories</option>{STUDIO_SOURCE_CATEGORIES.map((name) => <option key={name} value={name}>{name}</option>)}</select></label>
    </div>
    <p className="mt-3 text-[10px] font-semibold text-[#766f65]">{visible.length} matching source record{visible.length === 1 ? "" : "s"}</p>
    <div className={`mt-2 ${compact ? "space-y-2" : "space-y-3"}`}>
      {grouped.map((group) => <details key={group.name} open={Boolean(normalizedQuery) || category === group.name} className="rounded-lg border border-[#e7e0d6] bg-white">
        <summary className="cursor-pointer px-3 py-2 text-xs font-bold text-[#4a554e]">{group.name} <span className="font-normal text-[#887d70]">· {group.parts.length}</span></summary>
        <div className="border-t border-[#eee8df] p-2">
          {group.parts.map((part) => { const capability = capabilityBySku.get(part.sku); return <article key={part.sku} className="border-b border-[#f0ebe3] px-1 py-2 last:border-0" data-testid={`vendor-source-part-${part.sku}`}>
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><strong className="block text-[11px] leading-snug text-[#343b3d]">{part.description}</strong><span className="text-[10px] text-[#887d70]">SKU {part.sku} · {part.finish} · {catalogDimensions(part)}</span></div><span className="shrink-0 text-[10px] font-semibold tabular-nums text-[#5c665f]">{money(part.packQty > 1 ? part.listPackUsd : part.listEachUsd)}</span></div>
            <p className="mt-1 text-[10px] leading-relaxed text-[#876a4c]">{capability?.status === "visualPlanning" ? "Visual planning only · use the Tower corner planner; not a profile, fit, or installation confirmation" : "Reference only · not a Studio placement or fit confirmation"}{part.packQty > 1 ? ` · pack of ${part.packQty}` : ""}</p>
          </article>; })}
        </div>
      </details>)}
      {!grouped.length && <p className="rounded-md border border-dashed border-[#d8cbb9] p-3 text-xs text-[#766f65]">No CLOzX source record matches that search.</p>}
    </div>
  </section>;
}

function TabletMaterialDisclosure({ design, expanded, onToggle, hiddenSkus }: { design: StudioDesign; expanded: boolean; onToggle: () => void; hiddenSkus?: ReadonlySet<string> }) {
  const bill = useMemo(() => studioTakeoff(design), [design]);
  return <section className="rounded-xl border border-[#e1d8ca] bg-white" data-testid="vendor-tablet-material-disclosure">
    <button type="button" aria-label="Material reference details" aria-expanded={expanded} aria-controls="vendor-tablet-material-list" onClick={onToggle} className="flex min-h-12 w-full items-center justify-between gap-3 px-3 text-left">
      <span><span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#9c7450]">Material reference</span><strong className="mt-0.5 block text-xs text-[#303934]">CLOzX placeholder · {money(bill.subtotalUsd)}</strong></span>
      <ChevronDown className={`h-4 w-4 shrink-0 text-[#6e655a] transition-transform ${expanded ? "rotate-180" : ""}`} />
    </button>
    {expanded && <div id="vendor-tablet-material-list" data-testid="vendor-tablet-material-list" className="max-h-[min(42dvh,370px)] overflow-y-auto border-t border-[#e8e0d6] px-3 py-3">
      <p className="mb-3 text-[11px] leading-relaxed text-[#776f64]">Placeholder / estimated CLOzX reference pricing pending the official Quest dealer price list. <strong>Not checkout pricing</strong>.</p>
      <ReferenceRows bill={bill} compact />
      <SourceCatalogReference compact hiddenSkus={hiddenSkus} />
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#e8e0d6] pt-3"><span className="text-[10px] font-bold uppercase tracking-wider text-[#766a5d]">CLOzX placeholder reference</span><strong className="font-serif text-xl tabular-nums text-[#24322e]" data-testid="vendor-reference-total">{money(bill.subtotalUsd)}</strong></div>
      <button type="button" onClick={() => downloadMaterialReference(design, bill)} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#244338] text-xs font-bold text-white hover:bg-[#315444]"><Download className="h-4 w-4" /> Download material reference</button>
    </div>}
  </section>;
}

function CutToFitControls({ design, bay, onApply }: { design: StudioDesign; bay: StudioBay; onApply: (stockWidthIn: StudioStockWidth, installedWidthIn: number) => void }) {
  const cut = studioBayCut(bay);
  const [stockWidthIn, setStockWidthIn] = useState<StudioStockWidth>(studioStockWidth(bay) as StudioStockWidth);
  const [installedWidth, setInstalledWidth] = useState(cut ? String(cut.installedWidthIn) : "");
  const [customOverride, setCustomOverride] = useState(Boolean(cut && !studioIsSixInchWidth(cut.installedWidthIn)));
  if (design.mount !== "floor") return <section className="mt-3 border-t border-[#e8e0d6] pt-3" data-testid="vendor-cut-to-fit"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Cut-to-fit shelves</p><p className="mt-1 text-[10px] leading-relaxed text-[#766f65]">Field-cut planning is documented here only for floor-mounted straight shelves. Hanging-panel shelf cuts are not offered.</p></section>;
  const apply = () => {
    const measured = Number(installedWidth);
    if (!Number.isFinite(measured)) return;
    onApply(stockWidthIn, customOverride ? measured : studioSnapSixInchWidth(measured, stockWidthIn));
  };
  return <section className="mt-3 border-t border-[#e8e0d6] pt-3" data-testid="vendor-cut-to-fit">
    <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Cut-to-fit shelves</p><p className="mt-1 text-[10px] leading-relaxed text-[#766f65]">Straight fixed + adjustable shelves only. Default widths snap to 6-inch CLOzX modules.</p></div>{cut && <span className="rounded-full bg-[#f9ead7] px-2 py-1 text-[10px] font-bold text-[#875c34]">Cut planned</span>}</div>
    <div className="mt-2 grid grid-cols-2 gap-2"><label className="text-[10px] text-[#766f65]">Stock shelf<select aria-label="Cut-to-fit stock shelf width" value={stockWidthIn} onChange={(event) => setStockWidthIn(Number(event.target.value) as StudioStockWidth)} className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]">{STUDIO_STOCK_WIDTHS.map((width) => <option key={width} value={width}>{width} in stock</option>)}</select></label><label className="text-[10px] text-[#766f65]">Measured opening<input aria-label="Installed clear shelf width in inches" type="number" min="12" max={stockWidthIn} step={customOverride ? "0.25" : "6"} inputMode="decimal" value={installedWidth} onChange={(event) => setInstalledWidth(event.target.value)} placeholder={cut ? String(cut.installedWidthIn) : "Enter inches"} className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]" /></label></div>
    <label className="mt-2 flex items-center gap-2 text-[10px] text-[#766f65]"><input type="checkbox" checked={customOverride} onChange={(event) => setCustomOverride(event.target.checked)} aria-label="Custom width override" /> Custom width override (non-6 in)</label>
    <div className="mt-2 flex gap-2"><button type="button" onClick={apply} disabled={!installedWidth} className="min-h-11 flex-1 rounded-md border border-[#b78151] bg-[#fff7ed] px-2 text-[11px] font-semibold text-[#6d4b2c] disabled:opacity-40">Apply measured width</button>{cut && <button type="button" onClick={() => onApply(stockWidthIn, stockWidthIn)} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-3 text-[11px] font-semibold text-[#5d655f]">Full stock</button>}</div>
    {cut ? <p className="mt-2 rounded-md bg-[#fff6e7] px-2 py-2 text-[10px] leading-relaxed text-[#6d563c]">Installed <strong>{cut.installedWidthIn}″</strong> from <strong>{cut.stockWidthIn}″</strong> stock · planning difference <strong>{cut.offcutIn}″</strong>. {studioIsSixInchWidth(cut.installedWidthIn) ? "This is a standard 6-inch module cut." : "Custom/non-6 in width from a manual override."} Full stock SKU/List remains in the reference.</p> : <p className="mt-2 text-[10px] leading-relaxed text-[#766f65]">Measure between finished uprights. Without a custom override, the opening snaps to 12, 18, 24, 30, 36 or 42 in. Adjustable shelves require the manufacturer template at the cut edge; fixed shelves require the connector-hole jig. Not a cutting or drilling guide.</p>}
  </section>;
}

/** Types an exact shelf height. The value runs through the same fit rules as a drag, so it can never overlap. */
function ExactHeightField({ item, design, onCommit }: { item: StudioItem; design: StudioDesign; onCommit: (bottomIn: number) => void }) {
  const min = studioFixedBottom(design) + 0.75;
  const max = studioFixedTop(design) - studioItemHeight(item.kind);
  const [value, setValue] = useState(String(item.bottomIn));
  useEffect(() => { setValue(String(item.bottomIn)); }, [item.id, item.bottomIn]);
  const commit = () => {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) onCommit(parsed);
    else setValue(String(item.bottomIn));
  };
  return <div className="mt-2 flex items-end gap-2" data-testid="vendor-exact-height">
    <label className="min-w-0 flex-1 text-[10px] text-[#766f65]">Exact height from the floor (in)
      <input aria-label="Exact item height from the floor in inches" type="number" inputMode="decimal" min={min} max={max} step="0.25" value={value} onChange={(event) => setValue(event.target.value)} onBlur={commit} onKeyDown={(event) => { if (event.key === "Enter") commit(); }} className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]" />
    </label>
    <button type="button" onClick={commit} className="min-h-10 shrink-0 rounded-md border border-[#b78151] bg-[#fff7ed] px-3 text-[11px] font-semibold text-[#6d4b2c]">Set height</button>
  </div>;
}

/**
 * Shelf placement tool: the user picks how many shelves, and the run starts at the 4.5-in mark then
 * steps by the spacing (10 in by default, editable). Every shelf still goes through the same fit and
 * collision rules, so a shelf that cannot fit is reported instead of forced.
 */
function ShelfRunControls({ design, hasBay, bay, onPlace }: { design: StudioDesign; hasBay: boolean; bay: StudioBay; onPlace: (count: number, spacingIn: number) => void }) {
  const [count, setCount] = useState("5");
  const [spacing, setSpacing] = useState(String(STUDIO_SHELF_LADDER_SPACING_IN));
  const shelves = bay.items.filter((item) => item.kind === "shelf");
  if (!hasBay) return null;
  const parsedCount = Number(count);
  const parsedSpacing = Number(spacing);
  const valid = Number.isFinite(parsedCount) && parsedCount >= 1 && parsedCount <= STUDIO_SHELF_LADDER_MAX_COUNT && Number.isFinite(parsedSpacing) && parsedSpacing >= 2;
  return <section className="rounded-xl border border-[#e1d8ca] bg-white p-3" data-testid="vendor-shelf-run">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Shelf spacing tool</p>
        <p className="mt-1 text-[10px] leading-relaxed text-[#766f65]">Enter how many shelves. The first goes at the {STUDIO_SHELF_LADDER_START_IN} in mark, then every {STUDIO_SHELF_LADDER_SPACING_IN} in by default.</p>
      </div>
    </div>
    <div className="mt-2 grid grid-cols-2 gap-2">
      <label className="text-[10px] text-[#766f65]">Shelves<input aria-label="Number of shelves to add" type="number" inputMode="numeric" min={1} max={STUDIO_SHELF_LADDER_MAX_COUNT} step="1" value={count} onChange={(event) => setCount(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]" /></label>
      <label className="text-[10px] text-[#766f65]">Spacing (in)<input aria-label="Shelf spacing in inches" type="number" inputMode="decimal" min={2} max={60} step="0.5" value={spacing} onChange={(event) => setSpacing(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]" /></label>
    </div>
    <button type="button" onClick={() => { if (valid) onPlace(Math.round(parsedCount), parsedSpacing); }} disabled={!valid} className="mt-2 min-h-11 w-full rounded-md bg-[#244338] px-3 text-xs font-bold text-white hover:bg-[#315444] disabled:opacity-40">{valid ? `Add ${Math.round(parsedCount)} shelves from the bottom` : "Add shelves from the bottom"}</button>
    <p className="mt-2 text-[10px] leading-relaxed text-[#766f65]">{shelves.length ? `${shelves.length} shelf${shelves.length === 1 ? "" : "s"} in Tower ${design.bays.indexOf(bay) + 1}: ${shelves.map((item) => `${item.bottomIn} in`).join(", ")}.` : "No shelves in this tower yet."} Drag any shelf in the drawing, or type an exact height below, to fine-tune it.</p>
  </section>;
}

function BasketPlanFigure({ basket, bayIndex, testId }: { basket: { id: string; sku: string; nominalWidthIn: number; nominalHeightIn: number; bottomIn: number }; bayIndex: number; testId?: string }) {
  return <div className="mt-3 grid grid-cols-[88px_1fr] items-center gap-3 rounded-md border border-[#e4d7c5] bg-[#fffdf9] p-2" data-testid={testId}>
    <svg viewBox="0 0 88 64" role="img" aria-label={`Plan envelope for basket ${basket.sku}`} className="h-16 w-[88px]">
      <text x="4" y="8" fontSize="7" fontWeight="700" fill="#244338">Plan</text>
      <path d="M6 12H58V40H6Z" fill="#d7cfc3" fillOpacity="1" stroke="#b4b9b7" strokeWidth="2" />
      <text x="32" y="28" textAnchor="middle" fontSize="7" fill="#244338">{basket.nominalWidthIn}″ × 14″</text>
      <text x="4" y="50" fontSize="7" fontWeight="700" fill="#244338">Elevation</text>
      <path d="M6 54H58V62H6Z" fill="#d7cfc3" fillOpacity="1" stroke="#b4b9b7" strokeWidth="1.4" />
    </svg>
    <div className="text-[10px] leading-relaxed text-[#655a4e]"><strong className="block text-[#39443f]">Plan + elevation parity</strong><span className="block">Plan: {basket.nominalWidthIn}″ nominal width × 14″ conservative visual depth in Tower {bayIndex + 1}.</span><span className="block">Elevation: {basket.bottomIn}″ bottom · {basket.nominalHeightIn}″ nominal height.</span><span className="block">Visual planning only—supplier rail and clearance verification required.</span></div>
  </div>;
}

function BasketPlanningControls({ design, selectedBay, selectedBasketId, onSelect, onAdd, onMove, onUpdate, onRemove, canUndo, onUndo }: {
  design: StudioDesign;
  selectedBay: number;
  selectedBasketId: string | null;
  onSelect: (id: string | null) => void;
  onAdd: (sku: string, elevationIn: number) => void;
  onMove: (id: string, elevationIn: number) => void;
  onUpdate: (id: string, sku: string) => void;
  onRemove: (id: string) => void;
  canUndo: boolean;
  onUndo: () => void;
}) {
  const [sku, setSku] = useState(STUDIO_BASKET_REFERENCE_OPTIONS[0]?.sku ?? "");
  const [elevation, setElevation] = useState("24");
  const bay = design.bays[selectedBay];
  const baskets = studioBasketPlacementsForWall(design).filter((placement) => placement.bayId === bay?.id);
  const selected = baskets.find((placement) => placement.id === selectedBasketId) ?? null;
  const option = STUDIO_BASKET_REFERENCE_OPTIONS.find((entry) => entry.sku === sku);
  return <section className="mt-4 border-t border-[#e8e0d6] pt-3" data-testid="vendor-basket-planning-controls">
    <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Pull-out basket visual planning</p><p className="mt-1 text-[10px] leading-relaxed text-[#766f65]">Historical SKU + nominal size in this tower only. Visual planning—not a rail, slide, door, clearance, or installation claim.</p></div>{canUndo && <button type="button" onClick={onUndo} className="min-h-10 shrink-0 rounded-md border border-[#dfd8cc] bg-white px-2 text-[10px] font-semibold text-[#5d655f]">Undo basket</button>}</div>
    {!bay ? <p className="mt-2 rounded-md bg-[#f7f2e9] px-2 py-2 text-[10px] leading-relaxed text-[#6d6255]">Add a tower on this wall before placing a basket visual plan.</p> : <><label className="mt-3 block text-[10px] text-[#766f65]">Historical basket source<select aria-label="Basket visual-planning source SKU" value={sku} onChange={(event) => setSku(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]">{STUDIO_BASKET_REFERENCE_OPTIONS.map((entry) => { const product = clozxProduct(entry.sku); return <option key={entry.sku} value={entry.sku}>{entry.nominalHeightIn}″ H × {entry.nominalWidthIn}″ W · SKU {entry.sku} · {product ? money(product.listEachUsd) : "List unavailable"}</option>; })}</select></label><div className="mt-2 flex gap-2"><label className="min-w-0 flex-1 text-[10px] text-[#766f65]">Bottom elevation (in)<input aria-label="Basket visual-planning bottom elevation in inches" type="number" min={studioFixedBottom(design) + 1} max={studioFixedTop(design) - (option?.nominalHeightIn ?? 6)} step="1" inputMode="decimal" value={elevation} onChange={(event) => setElevation(event.target.value)} className="mt-1 h-10 w-full rounded-md border border-[#dfd8cc] bg-white px-2 text-xs text-[#39443f]" /></label><button type="button" onClick={() => onAdd(sku, Number(elevation))} className="mt-[18px] min-h-10 shrink-0 rounded-md border border-[#b78151] bg-[#fff7ed] px-3 text-[11px] font-semibold text-[#6d4b2c]">Place visual basket</button></div></>}
    <p className="mt-2 rounded-md bg-[#fff6e7] px-2 py-2 text-[10px] leading-relaxed text-[#76563a]" data-testid="vendor-basket-planning-caveat">Visual planning only—supplier rail and clearance verification required. The conservative envelope uses sourced nominal width/height and the Studio 14″ bay depth; outer basket dimensions, rail/slide inclusion, mounting offsets, travel, door occlusion, vertical clearance, and hardware are not verified. 2026 SKUs 446807–446815 are not substituted or priced here.</p>
    {baskets.length > 0 && <div className="mt-3 space-y-2 border-t border-[#e8e0d6] pt-3"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Placed visual envelopes</p>{baskets.map((basket) => { const product = clozxProduct(basket.sku); return <article key={basket.id} className={`rounded-md border p-2 ${selected?.id === basket.id ? "border-[#b78151] bg-[#fff8ed]" : "border-[#e6dfd5] bg-white"}`}><button type="button" onClick={() => onSelect(basket.id)} aria-pressed={selected?.id === basket.id} className="w-full text-left text-[11px] font-semibold text-[#39443f]">{basket.nominalHeightIn}″ H × {basket.nominalWidthIn}″ W basket · SKU {basket.sku} · Tower {selectedBay + 1} · {basket.bottomIn} in · {product ? money(product.listEachUsd) : "CLOzX placeholder reference"}</button>{selected?.id === basket.id && <div className="mt-2 grid gap-2"><select aria-label="Edit selected basket visual-planning SKU" value={basket.sku} onChange={(event) => onUpdate(basket.id, event.target.value)} className="min-h-10 rounded border border-[#dfd5c5] bg-white px-2 text-[10px] text-[#39443f]">{STUDIO_BASKET_REFERENCE_OPTIONS.map((entry) => <option key={entry.sku} value={entry.sku}>{entry.nominalHeightIn}″ × {entry.nominalWidthIn}″ · {entry.sku}</option>)}</select><div className="flex items-center gap-2"><button aria-label="Lower selected basket one inch" onClick={() => onMove(basket.id, basket.bottomIn - 1)} className="h-10 w-10 rounded border border-[#dfd5c5] bg-white">−</button><span className="min-w-0 flex-1 text-center text-[10px] leading-relaxed text-[#766f65]">{basket.bottomIn}″ bottom · 14″ visual depth · supplier fit to verify</span><button aria-label="Raise selected basket one inch" onClick={() => onMove(basket.id, basket.bottomIn + 1)} className="h-10 w-10 rounded border border-[#dfd5c5] bg-white">+</button><button type="button" aria-label="Remove selected basket visual plan" onClick={() => onRemove(basket.id)} className="flex h-10 w-10 items-center justify-center rounded text-[#9b674d] hover:bg-[#fff6e7]"><Trash2 className="h-4 w-4" /></button></div></div>}</article>; })}</div>}
    {baskets.map((basket) => <BasketPlanFigure key={basket.id} basket={basket} bayIndex={selectedBay} testId={basket.id === (selected?.id ?? baskets[0]?.id) ? "vendor-basket-plan-elevation" : undefined} />)}
  </section>;
}

function WallPicker({ value, onChange }: { value: StudioWall; onChange: (wall: StudioWall) => void }) {
  return <div className="relative mx-auto h-28 w-36 rounded-[5px] border border-[#bcb8ae] bg-[#f8f6f2]" role="group" aria-label="Choose a wall in the room">
    {STUDIO_WALLS.map((wall) => <button key={wall} type="button" aria-label={`Select ${wallNames[wall]}`} aria-pressed={value === wall} onClick={() => onChange(wall)}
      className={`absolute rounded-full border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b77c4b] ${value === wall ? "border-[#bd864f] bg-[#d7a46c] text-[#2d2620]" : "border-[#dfdcd4] bg-white text-[#857c70] hover:border-[#c3a47b]"} ${wall === "back" ? "left-7 right-7 top-[-6px] h-4" : wall === "front" ? "bottom-[-6px] left-7 right-7 h-4" : wall === "left" ? "left-[-7px] top-6 bottom-6 w-4" : "right-[-7px] top-6 bottom-6 w-4"}`} />)}
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-semibold tracking-[0.2em] text-[#b0aba2]">ROOM</span>
  </div>;
}

/** Compact room map: wall state comes from persisted wall layouts, never the selected-wall label alone.
 *  Tom's brief: this is a thumbnail-style room map inset over the drawing, never a large picture.
 *  The closet drawing keeps priority space. */
function RoomOccupancyOverview({ design, onSelect, large = false, compact = false, testId = "vendor-room-overview" }: { design: StudioDesign; onSelect: (wall: StudioWall) => void; large?: boolean; compact?: boolean; testId?: string }) {
  const occupancy = studioWallOccupancy(design);
  const active = occupancy[design.wall];
  const position = (wall: StudioWall) => wall === "back" ? "left-3 right-3 top-1 h-4" : wall === "front" ? "bottom-1 left-3 right-3 h-4" : wall === "left" ? "left-1 top-3 bottom-3 w-4" : "right-1 top-3 bottom-3 w-4";
  const eye = design.wall === "front"
    ? { top: "30%", left: "50%", rotate: 180 }
    : design.wall === "left"
      ? { top: "50%", left: "64%", rotate: -90 }
      : design.wall === "right"
        ? { top: "50%", left: "36%", rotate: 90 }
        : { top: "62%", left: "50%", rotate: 0 };
  return <section className="w-full bg-transparent text-[#2c3832]" data-testid={testId} aria-label="Room occupancy overview">
    {!compact && <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#997851]">Room map</p>}
    <div className={`relative mx-auto rounded border border-[#cfc6b8] bg-[#f6f3ed] ${large ? "h-24 w-full" : compact ? "mt-1 h-[62px] w-full" : "mt-1.5 h-20 w-full"}`} role="group" aria-label="Select a wall from room overview">
      {STUDIO_WALLS.map((wall) => {
        const state = occupancy[wall];
        return <button key={wall} type="button" aria-label={`${wallNames[wall]}: ${state.filled ? "filled" : "empty"}, ${state.usedSpanIn} of ${state.availableSpanIn} inches used`} aria-pressed={wall === design.wall} onClick={() => onSelect(wall)} className={`absolute rounded-sm border text-[7px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#b77c4b] ${position(wall)} ${wall === design.wall ? "border-[#754c2d] bg-[#d5a06a] text-[#30231a]" : state.filled ? "border-[#d7a46c] bg-[#f6f3ed] text-[#244338] hover:bg-[#fffdf9]" : "border-[#d5cec3] bg-white text-[#8c8478] hover:bg-[#f0ebe2]"}`}>{state.filled ? "●" : "○"}</button>;
      })}
      <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[8px] font-semibold tracking-[0.12em] text-[#a59c8e]">ROOM</span>
      <span role="img" className="pointer-events-none absolute z-10" style={{ top: eye.top, left: eye.left, transform: `translate(-50%, -50%) rotate(${eye.rotate}deg)` }} aria-label={`Camera point inside the room, looking at the ${wallNames[design.wall].toLowerCase()}`}>
        <svg width="20" height="20" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3 L23 14 H9 Z" fill="#d7a46c" /><ellipse cx="16" cy="21" rx="9" ry="5.5" fill="#fffdf9" stroke="#244338" strokeWidth="1.2" /><circle cx="16" cy="21" r="2.3" fill="#244338" /></svg>
      </span>
    </div>
    <p className="mt-1.5 text-center text-[9px] leading-3 text-[#655d53]"><strong>{wallNames[design.wall]}</strong> · {active.usedSpanIn} / {active.availableSpanIn} in {active.filled ? "used" : "empty"}</p>
  </section>;
}
function Reference({ design, onClose, hiddenSkus }: { design: StudioDesign; onClose: () => void; hiddenSkus?: ReadonlySet<string> }) {
  const bill = useMemo(() => studioTakeoff(design), [design]);
  return <aside className="flex h-full min-h-0 flex-col border-l border-[#e0dbd2] bg-[#fcfaf6]" data-testid="vendor-reference-panel">
    <div className="flex items-start justify-between gap-2 border-b border-[#e5dfd5] p-5">
      <div><p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#ae7950]">Material reference</p><h2 className="mt-1 font-serif text-2xl text-[#282e32]">Every piece, accounted for.</h2><p className="mt-2 text-xs leading-relaxed text-[#776f64]">Placeholder / estimated CLOzX reference pricing pending the official Quest dealer price list. <strong>Not checkout pricing</strong>.</p></div>
      <button type="button" onClick={onClose} aria-label="Close material reference" className="min-h-11 rounded-lg border border-[#dfd7cc] px-3 text-xs min-[1800px]:hidden">Close</button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4"><ReferenceRows bill={bill} /><SourceCatalogReference hiddenSkus={hiddenSkus} /></div>
    <div className="border-t border-[#e5dfd5] bg-white p-5"><div className="flex items-baseline justify-between gap-4"><span className="text-xs font-semibold uppercase tracking-wider text-[#766a5d]">CLOzX placeholder reference</span><strong className="font-serif text-3xl tabular-nums text-[#24322e]" data-testid="vendor-reference-total">{money(bill.subtotalUsd)}</strong></div><button type="button" onClick={() => downloadMaterialReference(design, bill)} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#244338] text-xs font-bold text-white hover:bg-[#315444]"><Download className="h-4 w-4" /> Download material reference</button></div>
  </aside>;
}

export default function VendorClosetStudio({ affiliateSlug }: { affiliateSlug?: string } = {}) {
  const hiddenCatalog = trpc.storefront.hiddenCatalogKeys.useQuery(
    { slug: affiliateSlug ?? "" },
    { enabled: Boolean(affiliateSlug) },
  );
  const hiddenClosetSkus = useMemo(() => new Set(hiddenCatalog.data?.closet ?? []), [hiddenCatalog.data]);
  const storageKey = affiliateSlug ? `${STORAGE_KEY}:${affiliateSlug}` : STORAGE_KEY;
  const [isReviewDemo] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "mixed");
  const [design, setDesign] = useState<StudioDesign>(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "mixed"
    ? createStudioReviewDemo() : restoreStudioDesign(typeof window !== "undefined" ? readStudioDraft(storageKey) : null) ?? createStudioDesign());
  const [step, setStep] = useState<"start" | "start-advanced" | "studio">(isReviewDemo ? "studio" : "start");
  const [selectedBay, setSelectedBay] = useState(isReviewDemo ? 1 : 0);
  const [selectedPartition, setSelectedPartition] = useState<number | null>(null);
  const [selectedItem, setSelectedItem] = useState<string | null>(null);
  const [selectedCornerId, setSelectedCornerId] = useState<string | null>(null);
  const [cornerUndoDesign, setCornerUndoDesign] = useState<StudioDesign | null>(null);
  const [selectedBasketId, setSelectedBasketId] = useState<string | null>(null);
  const [basketUndoDesign, setBasketUndoDesign] = useState<StudioDesign | null>(null);
  const [partToPlace, setPartToPlace] = useState<StudioKind | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showRoom, setShowRoom] = useState(false);
  const [showTabletMaterial, setShowTabletMaterial] = useState(false);
  const [phonePanel, setPhonePanel] = useState<"tower" | "parts" | "material" | null>(null);
  const [cornerPlannerRequested, setCornerPlannerRequested] = useState(false);
  const [extraPart, setExtraPart] = useState<StudioKind | "">("");
  const [savedDraft, setSavedDraft] = useState(() => typeof window !== "undefined" && Boolean(restoreStudioDesign(readStudioDraft(storageKey))));
  const [introMode, setIntroMode] = useState<StudioMode>(design.mode);
  const [introForm, setIntroForm] = useState<IntroForm>(() => ({ width: String(design.wallWidthIn), depth: String(design.roomDepthIn), height: String(design.roomHeightIn ?? STUDIO_ROOM_HEIGHT_DEFAULT_IN), age: design.kids ? String(design.kids.ageYears) : "", kidsHeight: design.kids ? String(design.kids.heightIn) : "" }));
  const [introErrors, setIntroErrors] = useState<Partial<Record<keyof IntroForm, string>>>({});
  /** The beginner flow's answers, kept after the build so "Change answers" can resume where it left off. */
  const [guidedAnswers, setGuidedAnswers] = useState<StudioGuidedAnswers>(() => ({ ...STUDIO_GUIDED_DEFAULTS }));
  /** Where the guided flow resumes: 1 after a delete, 2 after "Change answers". */
  const [guidedStartStep, setGuidedStartStep] = useState<1 | 2>(1);
  const [showGuidedSummary, setShowGuidedSummary] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);  const [introFromStudio, setIntroFromStudio] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [autoOptions, setAutoOptions] = useState<StudioAutoBuildOptions>(() => MODE_AUTO_BUILD_DEFAULTS[design.mode]);
  const [buildUndoDesign, setBuildUndoDesign] = useState<StudioDesign | null>(null);
  const [sceneTab, setSceneTab] = useState<SceneTab>("3d");
  const [partsPanelOpen, setPartsPanelOpen] = useState(false);
  /** Which sheet the parts dock shows. Accessories first, so "Edit" lands on something to add. */
  const [dockView, setDockView] = useState<"accessories" | "tower">("accessories");
  const [cameraView, setCameraView] = useState<ClosetCameraView>("angle");
  const [fitToken, setFitToken] = useState(0);
  /**
   * The tower the viewer keeps centered. A brand-new tower sets this, so adding a tower re-centers on
   * it instead of leaving the model off to one side of the panel.
   */
  const [focusBayId, setFocusBayId] = useState<string | null>(null);
  /**
   * Decorative clothes, folded stacks and shoes in the previews. Presentation only, so it is a
   * view preference rather than design state: it is persisted on its own key, never inside the
   * saved design, and toggling it cannot change a part, the material reference or a price.
   */
  const [showDecor, setShowDecor] = useState(() => typeof window === "undefined" || localStorage.getItem(DECOR_PREF_KEY) !== "off");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [roomMapOpen, setRoomMapOpen] = useState(true);
  const skipPersistRef = useRef(false);
  const fitCloset = () => setFitToken((token) => token + 1);
  const toggleDecor = () => setShowDecor((current) => {
    const next = !current;
    try { localStorage.setItem(DECOR_PREF_KEY, next ? "on" : "off"); } catch { /* storage can be unavailable in private modes */ }
    return next;
  });
  useEffect(() => { setAutoOptions(MODE_AUTO_BUILD_DEFAULTS[design.mode]); }, [design.mode]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (selectedPartition == null) return;
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      event.preventDefault();
      deleteSelectedPartition();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedPartition, design]);
  const kidsNotes = useMemo(() => kidsGuidance(design), [design]);
  const occupancy = useMemo(() => studioWallOccupancy(design), [design]);
  const viewTabs: { id: SceneTab; label: string }[] = [{ id: "3d", label: "3D" }, ...(["back", "left", "right"] as const).filter((wall) => occupancy[wall].filled).map((wall) => ({ id: wall, label: wallNames[wall].replace(" wall", "") })), { id: "top", label: "Top" }];
  const activeTab: SceneTab = viewTabs.some((tab) => tab.id === sceneTab) ? sceneTab : "3d";
  useEffect(() => {
    if (isReviewDemo) return;
    if (skipPersistRef.current) { skipPersistRef.current = false; return; }
    sessionStorage.setItem(closetStudioTabStorageKey(storageKey), JSON.stringify(design));
  }, [design, isReviewDemo, storageKey]);
  useEffect(() => {
    if (!cornerPlannerRequested) return;
    const timer = window.setTimeout(() => {
      const planners = Array.from(document.querySelectorAll<HTMLElement>("[data-corner-shelf-planner]"));
      const visiblePlanner = planners.find((planner) => {
        const { width, height } = planner.getBoundingClientRect();
        return width > 0 && height > 0;
      }) ?? planners[0];
      if (visiblePlanner) scrollWithinScroller(visiblePlanner, "center");
      setCornerPlannerRequested(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [cornerPlannerRequested, phonePanel]);
  // Keep the scroll container's position when the design re-renders; a remount of the
  // scrollable dock used to reset it to the top and hide the lower controls.
  const workspaceRef = useRef<HTMLDivElement>(null);
  const scrollSnapshotRef = useRef(0);
  useEffect(() => {
    const node = workspaceRef.current;
    if (!node) return;
    const record = () => { scrollSnapshotRef.current = node.scrollTop; };
    node.addEventListener("scroll", record, { passive: true });
    return () => node.removeEventListener("scroll", record);
  }, []);
  const deletePlan = () => {
    try { sessionStorage.removeItem(closetStudioTabStorageKey(storageKey)); localStorage.removeItem(storageKey); } catch { /* storage can be unavailable in private modes */ }
    const fresh = createStudioDesign();
    // Skip the persist effect for this transition so it cannot immediately rewrite the draft
    // that was just deleted; persistence resumes on the next real design change.
    skipPersistRef.current = true;
    setSavedDraft(false);
    setDesign(fresh);
    setSelectedBay(0); setSelectedItem(null); setSelectedCornerId(null); setSelectedBasketId(null);
    setCornerUndoDesign(null); setBasketUndoDesign(null); setBuildUndoDesign(null);
    setPartToPlace(null); setNotice(null); setRoomError(null); setIntroErrors({});
    setShowRoom(false); setShowHelp(false); setPartsPanelOpen(false);
    setShowTabletMaterial(false); setPhonePanel(null); setCornerPlannerRequested(false);
    setSceneTab("3d"); setPhonePanel(null);
    setIntroMode(fresh.mode);
    setIntroForm({ width: String(fresh.wallWidthIn), depth: String(fresh.roomDepthIn), height: String(fresh.roomHeightIn ?? STUDIO_ROOM_HEIGHT_DEFAULT_IN), age: "", kidsHeight: "" });
    setIntroFromStudio(false);
    setAutoOptions(MODE_AUTO_BUILD_DEFAULTS[fresh.mode]);
    setDeleteOpen(false);
    setGuidedStartStep(1);
    setStep("start");
    scrollSnapshotRef.current = 0;
    workspaceRef.current?.scrollTo?.({ top: 0 });
    window.scrollTo?.({ top: 0 });
  };
  const hasBay = Boolean(design.bays[selectedBay] ?? design.bays[0]);
  const bay = design.bays[selectedBay] ?? { id: "empty-wall", widthIn: 24, items: [] as StudioItem[] };
  const currentItem = bay.items.find((item) => item.id === selectedItem) ?? null;
  const updateDesign = (next: StudioDesign) => { setDesign(alignStudioBridgedCornerShelves(next)); setNotice(null); };
  const changeFinish = (finish: StudioDesign["finish"]) => {
    const result = changeStudioFinish(design, finish);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
  };
  const exitPartitionMode = () => { setSelectedPartition(null); };
  const targetBayForAccessory = (preferred: number) => {
    if (design.bays[preferred]) return preferred;
    return design.bays.length ? 0 : preferred;
  };
  const place = (bayIndex: number, bottomIn: number, kind: StudioKind) => {
    exitPartitionMode();
    let target = targetBayForAccessory(bayIndex);
    if (!design.bays[target]) { setNotice("Add a tower to this wall before placing a part."); return; }
    if (canStageStudioPart(design, target, kind)) {
      const fitting = design.bays.findIndex((_, index) => !canStageStudioPart(design, index, kind));
      if (fitting >= 0) target = fitting;
    }
    bayIndex = target;
    if (kind === "rod" && design.bays[bayIndex].widthIn > 36) {
      const split = splitStudioBayWithPartition(design, bayIndex, undefined, 3, crypto.randomUUID());
      if (split.ok) {
        const placed = snapStudioPart(split.design, bayIndex, kind, bottomIn, crypto.randomUUID());
        if (!placed.ok) { setNotice(placed.reason); return; }
        updateDesign(placed.design); setSelectedBay(bayIndex); setSelectedItem(placed.item.id); setPartToPlace(null);
        return;
      }
    }
    const result = snapStudioPart(design, bayIndex, kind, bottomIn, crypto.randomUUID());
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedBay(bayIndex); setSelectedItem(result.item.id); setPartToPlace(null);
  };
  const changeElevation = (item: StudioItem, bottomIn: number) => {
    const result = moveStudioItem(design, selectedBay, item.id, bottomIn);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
  };
  /** Exact typed height for one shelf; the same collision rules as a drag, so nothing can overlap. */
  const setShelfHeight = (item: StudioItem, bottomIn: number) => {
    const result = setStudioShelfHeight(design, selectedBay, item.id, bottomIn);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedItem(item.id);
  };
  /** How many shelves to add and how far apart; the first lands at the 4.5-in mark, then every spacing. */
  const addShelfRun = (count: number, spacingIn: number) => {
    const result = placeStudioShelfLadder(design, selectedBay, count, spacingIn);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedItem(result.placed[result.placed.length - 1]?.id ?? null);
    const placed = result.placed.map((item) => `${item.bottomIn} in`).join(", ");
    setNotice(result.skipped.length
      ? `Added ${result.placed.length} ${result.placed.length === 1 ? "shelf" : "shelves"} at ${placed}. Shelf ${result.skipped.join(", ")} did not fit under the fixed top shelf and ${result.skipped.length === 1 ? "was" : "were"} left out.`
      : `Added ${result.placed.length} ${result.placed.length === 1 ? "shelf" : "shelves"} at ${placed}. Drag any shelf to fine-tune it.`);
  };
  const removeItem = (item: StudioItem) => { updateDesign(replaceStudioWallBays(design, design.wall, design.bays.map((b, index) => index === selectedBay ? { ...b, items: b.items.filter((part) => part.id !== item.id) } : b))); setSelectedItem(null); };
  const addCornerShelf = (cornerId: StudioCornerId, mount: StudioCornerShelfMount, elevationIn: number, kind: StudioCornerKind = "curvedShelf") => {
    const result = addStudioCornerShelf(design, cornerId, mount, elevationIn, crypto.randomUUID(), kind);
    if (!result.ok) { setNotice(result.reason); return; }
    setCornerUndoDesign(design); updateDesign(result.design); setSelectedCornerId(result.shelf.id); setSelectedItem(null);
  };
  const buildConnectedCorner = (cornerId: StudioCornerId, mount: StudioCornerShelfMount, elevationIn: number, kind: StudioCornerKind = "curvedShelf") => {
    const result = addStudioConnectedCorner(design, cornerId, mount, elevationIn, crypto.randomUUID(), kind);
    if (!result.ok) { setNotice(result.reason); return; }
    const primaryWall: StudioWall = cornerId.startsWith("back") ? "back" : "front";
    setCornerUndoDesign(design); updateDesign(switchStudioWall(result.design, primaryWall)); setSelectedBay(0); setSelectedCornerId(result.shelf.id); setSelectedItem(null);
  };
  const moveCornerShelf = (id: string, elevationIn: number) => {
    const result = moveStudioCornerShelf(design, id, elevationIn);
    if (!result.ok) { setNotice(result.reason); return; }
    setCornerUndoDesign(design); updateDesign(result.design); setSelectedCornerId(id);
  };
  const removeCornerShelf = (id: string) => { setCornerUndoDesign(design); updateDesign(removeStudioCornerShelf(design, id)); setSelectedCornerId(null); };
  const undoCorner = () => { if (!cornerUndoDesign) return; setDesign(cornerUndoDesign); setCornerUndoDesign(null); setNotice("Corner planning change undone."); setSelectedCornerId(null); };
  const addBasket = (sku: string, elevationIn: number) => {
    const result = snapStudioBasketPlacement(design, selectedBay, sku, elevationIn, crypto.randomUUID());
    if (!result.ok) { setNotice(result.reason); return; }
    setBasketUndoDesign(design); updateDesign(result.design); setSelectedBasketId(result.placement.id); setSelectedItem(null);
  };
  const moveBasket = (id: string, elevationIn: number) => {
    const result = moveStudioBasketPlacement(design, id, elevationIn);
    if (!result.ok) { setNotice(result.reason); return; }
    setBasketUndoDesign(design); updateDesign(result.design); setSelectedBasketId(result.placement.id); setSelectedItem(null);
  };
  const updateBasket = (id: string, sku: string) => {
    const result = updateStudioBasketPlacement(design, id, sku);
    if (!result.ok) { setNotice(result.reason); return; }
    setBasketUndoDesign(design); updateDesign(result.design); setSelectedBasketId(result.placement.id); setSelectedItem(null);
  };
  const removeBasket = (id: string) => { setBasketUndoDesign(design); updateDesign(removeStudioBasketPlacement(design, id)); setSelectedBasketId(null); };
  const undoBasket = () => { if (!basketUndoDesign) return; setDesign(basketUndoDesign); setBasketUndoDesign(null); setNotice("Basket visual-planning change undone."); setSelectedBasketId(null); };
  /**
   * A new tower is inserted after the selected tower, so it lands beside what the user was looking at
   * and everything to its left keeps its parts (only its on-wall position moves over). The scene
   * re-centers on the new tower, which keeps the model centered in the viewer.
   */
  const addNeighbor = () => {
    const result = insertStudioBay(design, 24, hasBay ? selectedBay + 1 : undefined, crypto.randomUUID());
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedBay(result.index); setSelectedItem(null);
    setFocusBayId(result.design.bays[result.index]?.id ?? null);
    setNotice(result.index === 0
      ? "Added Tower 1 at the left edge of this wall. Everything to its right moved over one panel."
      : `Added Tower ${result.index + 1}. Towers to its left kept their parts and moved over one panel.`);
  };
  const pickPart = (kind: StudioKind) => { if (!hasBay) { setNotice("Add a tower to this wall before choosing a part."); return; } setPartToPlace(kind); setSelectedItem(null); setPhonePanel(null); setNotice(`Now tap Tower ${selectedBay + 1} in 3D, or drag the part into any tower bay. Its height will snap to a free position.`); };
  const openCornerShelfPlanner = () => {
    setPartToPlace(null); setSelectedItem(null); setPhonePanel("tower"); setDockView("tower"); setPartsPanelOpen(true); setCornerPlannerRequested(true);
  };
  const placeBasketInBay = (bayIndex: number, sku: string, bottomIn?: number) => {
    if (!design.bays[bayIndex]) { setNotice("Add a tower to this wall before placing a basket."); return; }
    const result = snapStudioBasketPlacement(design, bayIndex, sku, bottomIn, crypto.randomUUID());
    if (!result.ok) { setNotice(result.reason); return; }
    setBasketUndoDesign(design); updateDesign(result.design); setSelectedBay(bayIndex); setSelectedBasketId(result.placement.id); setSelectedItem(null); setPartToPlace(null);
    setNotice(result.placement.bottomIn === Math.round(bottomIn ?? result.placement.bottomIn)
      ? `Placed the ${result.placement.nominalHeightIn} in basket at ${result.placement.bottomIn} in.`
      : `The ${result.placement.nominalHeightIn} in basket has to fit between the fixed shelves without overlapping another part, so it snapped to ${result.placement.bottomIn} in instead of the crowded top.`);
  };
  const selectedWidth = (widthIn: number, stepIn: 1 | 3 = 3) => {
    if (!hasBay) { setNotice("Add a tower to this wall before changing its width."); return; }
    const result = setStudioBayWidth(design, selectedBay, widthIn, stepIn);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
  };
  const changePartition = (code: StudioPartitionCode) => {
    const result = setStudioPartitionCode(design, code);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
  };
  const changeSelectedPartition = (code: StudioPartitionCode) => {
    if (selectedPartition == null) { changePartition(code); return; }
    const result = setStudioUprightPartitionCode(design, selectedPartition, code);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
  };
  const addPartitionAtHeight = (code: StudioPartitionCode) => {
    exitPartitionMode();
    if (!design.bays.length) {
      const added = dropStudioPartition({ ...design, partitionCode: code }, 12, 3, code);
      if (!added.ok) { setNotice(added.reason); return; }
      updateDesign(added.design); setSelectedBay(added.index); setNotice(`Added a ${code} partition.`);
      return;
    }
    const bayIndex = design.bays[selectedBay] ? selectedBay : 0;
    const result = splitStudioBayWithPartition(design, bayIndex, undefined, 3, crypto.randomUUID(), code);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedBay(result.index); setNotice(`Added a ${code} partition at that height.`);
  };
  const deleteSelectedPartition = () => {
    if (selectedPartition == null) return;
    const result = removeStudioPartition(design, selectedPartition);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedPartition(null); setSelectedBay(0); setNotice("Removed that partition.");
  };
  const changeSectionCount = (count: number) => {
    const result = setStudioWallSectionCount(design, count);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedBay(0); setSelectedItem(null);
  };
  const changeDepth = (depthIn: number) => {
    const result = setStudioPartitionDepth(design, depthIn);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
    if (result.warning) setNotice(result.warning);
  };
  const toggleBayDoors = (enabled: boolean) => {
    exitPartitionMode();
    const bayIndex = targetBayForAccessory(selectedBay);
    if (!design.bays[bayIndex]) return;
    const result = setStudioBayDoors(design, bayIndex, enabled, design.bays[bayIndex].doorHinge ?? "left");
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design); setSelectedBay(bayIndex);
  };
  const changeDoorHinge = (hinge: "left" | "right") => {
    if (!hasBay) return;
    const result = setStudioBayDoors(design, selectedBay, true, hinge);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
  };
  const changeCutToFit = (stockWidthIn: StudioStockWidth, installedWidthIn: number) => {
    const result = configureStudioBayCut(design, selectedBay, stockWidthIn, installedWidthIn);
    if (!result.ok) { setNotice(result.reason); return; }
    updateDesign(result.design);
  };
  const setMount = (mount: StudioDesign["mount"]) => {
    if (design.mount === mount) return;
    const candidate: StudioDesign = { ...design, mount };
    const cornerError = studioCornerDesignError(candidate);
    if (cornerError) { setNotice(cornerError); return; }
    const basketError = studioBasketDesignError(candidate);
    if (basketError) { setNotice(basketError); return; }
    for (const wallId of STUDIO_WALLS) {
      const scoped = switchStudioWall(candidate, wallId);
      for (let i = 0; i < scoped.bays.length; i++) for (const item of scoped.bays[i].items) {
        const error = studioCollision(scoped, i, item, item.id);
        if (error) { setNotice(`Move your placed items first: ${error}`); return; }
      }
    }
    updateDesign(candidate); setSelectedItem(null);
  };
  const onChangeWall = (wall: StudioWall) => {
    updateDesign(switchStudioWall(design, wall)); setSelectedBay(0); setSelectedPartition(null); setSelectedItem(null); setPartToPlace(null); setSelectedCornerId(null); setShowRoom(false);
  };
  const changeRoomDimension = (field: "wallWidthIn" | "roomDepthIn", value: number) => {
    const label = field === "wallWidthIn" ? "Room width" : "Room depth";
    if (!Number.isFinite(value) || value < 24 || value > 360) { setRoomError(`${label} must be 24–360 in.`); return; }
    const result = applyRoomSize(design, { wallWidthIn: field === "wallWidthIn" ? value : design.wallWidthIn, roomDepthIn: field === "roomDepthIn" ? value : design.roomDepthIn });
    if (!result.ok) { setRoomError(`${label} stays at ${design[field]} in. ${result.reason}`); return; }
    setRoomError(null); updateDesign(ensureStudioBridgedCorners(result.design));
  };
  const scrollToSection = (id: string) => { const target = document.getElementById(id); if (target) scrollWithinScroller(target, "start"); };
  const openIntro = (fromStudio = false, mode: StudioMode = design.mode) => {
    setIntroMode(mode); setIntroFromStudio(fromStudio); setIntroErrors({});
    setIntroForm({ width: String(design.wallWidthIn), depth: String(design.roomDepthIn), height: String(design.roomHeightIn ?? STUDIO_ROOM_HEIGHT_DEFAULT_IN), age: design.kids ? String(design.kids.ageYears) : "", kidsHeight: design.kids ? String(design.kids.heightIn) : "" });
    setStep("start");
  };
  /** Header and mobile mode buttons. A design with no child on file is sent to the age and height step first. */
  const selectMode = (mode: StudioMode) => {
    // A kids' closet needs the child's age and height, which the simple start does not ask for.
    if (mode === "kids" && !design.kids) { openAdvancedStart("kids"); return; }
    updateDesign({ ...design, mode });
  };
  const chooseIntroMode = (mode: StudioMode) => { setIntroMode(mode); setIntroErrors({}); if (mode !== "kids") updateDesign({ ...design, mode }); };
  const parseIntro = () => {
    const errors: Partial<Record<keyof IntroForm, string>> = {};
    const read = (value: string) => value.trim() === "" ? NaN : Number(value);
    const width = read(introForm.width), depth = read(introForm.depth), height = read(introForm.height), age = read(introForm.age), kidsHeight = read(introForm.kidsHeight);
    if (!(width >= 36 && width <= 240)) errors.width = "Enter a width from 36 to 240 in.";
    if (!(depth >= 24 && depth <= 240)) errors.depth = "Enter a depth from 24 to 240 in.";
    if (!(height >= 72 && height <= 120)) errors.height = "Enter a height from 72 to 120 in.";
    if (introMode === "kids") {
      if (!(Number.isInteger(age) && age >= KIDS_MIN_AGE && age <= KIDS_MAX_AGE)) errors.age = `Enter an age from ${KIDS_MIN_AGE} to ${KIDS_MAX_AGE}.`;
      if (!(kidsHeight >= KIDS_MIN_HEIGHT_IN && kidsHeight <= KIDS_MAX_HEIGHT_IN)) errors.kidsHeight = `Enter a height from ${KIDS_MIN_HEIGHT_IN} to ${KIDS_MAX_HEIGHT_IN} in.`;
    }
    setIntroErrors(errors);
    return Object.keys(errors).length ? null : { room: { wallWidthIn: width, roomDepthIn: depth, roomHeightIn: height }, kids: introMode === "kids" ? { ageYears: age, heightIn: kidsHeight } : undefined };
  };
  const enterStudio = (next: StudioDesign, notices: string[] = []) => {
    updateDesign(next); setSelectedBay(0); setSelectedItem(null); setPartToPlace(null); setSelectedCornerId(null);
    setCornerUndoDesign(null); setBasketUndoDesign(null); setBuildUndoDesign(null); setRoomError(null); setIntroFromStudio(false); setSceneTab("3d"); setStep("studio");
    if (notices.length) setNotice(notices.join(" "));
  };
  const startIntro = (auto: boolean) => {
    const parsed = parseIntro();
    if (!parsed) return;
    const { room, kids } = parsed;
    if (auto) {
      const result = autoBuildStudio({ mode: introMode, mount: design.mount, finish: design.finish, ...room, kids, options: MODE_AUTO_BUILD_DEFAULTS[introMode] });
      enterStudio(result.design, result.notices); return;
    }
    const sameRoom = room.wallWidthIn === design.wallWidthIn && room.roomDepthIn === design.roomDepthIn && room.roomHeightIn === (design.roomHeightIn ?? STUDIO_ROOM_HEIGHT_DEFAULT_IN);
    if (kids) {
      if (design.mode === "kids" && design.kids?.ageYears === kids.ageYears && design.kids.heightIn === kids.heightIn && sameRoom && !introFromStudio) { enterStudio(design); return; }
      enterStudio(createKidsStudioDesign(kids.ageYears, kids.heightIn, room)); return;
    }
    const base: StudioDesign = { ...design, mode: introMode };
    if (sameRoom) { enterStudio(base); return; }
    const applied = applyRoomSize(base, room);
    if (!applied.ok) { setIntroErrors({ width: applied.reason }); return; }
    enterStudio(applied.design);
  };
  /** The beginner flow's finish line: answers in, a built closet plus a plain-language summary out. */
  const startGuided = (answers: StudioGuidedAnswers, room: GuidedRoom) => {
    const result = autoBuildStudioFromAnswers({ answers, mount: design.mount, finish: design.finish, room });
    setGuidedAnswers(answers);
    enterStudio(result.design, []);
    setShowGuidedSummary(true);
    setAdvancedOpen(false);
    if (result.notices.length) setNotice(result.notices.join(" "));
  };
  /** "Start with an empty tower instead" keeps the old blank-draft entry point, without the jargon. */
  const startBlank = (room: GuidedRoom) => {
    const applied = applyRoomSize({ ...design, mode: "closet", kids: undefined }, room);
    enterStudio(applied.ok ? applied.design : { ...design, ...room });
  };
  /** Pantry, mudroom and kids closets keep their original setup screen, one click from the guided flow. */
  const openAdvancedStart = (mode: StudioMode = introMode) => {
    setIntroMode(mode);
    setIntroFromStudio(true);
    setIntroErrors({});
    setIntroForm({ width: String(design.wallWidthIn), depth: String(design.roomDepthIn), height: String(design.roomHeightIn ?? STUDIO_ROOM_HEIGHT_DEFAULT_IN), age: design.kids ? String(design.kids.ageYears) : "", kidsHeight: design.kids ? String(design.kids.heightIn) : "" });
    setStep("start-advanced");
  };
  const changeGuidedAnswers = () => {
    setShowGuidedSummary(false);
    setAdvancedOpen(false);
    setGuidedStartStep(2);
    setStep("start");
  };
  const guidedLines = useMemo(() => studioGuidedSummaryLines(design, guidedAnswers), [design, guidedAnswers]);
  /** The room the guided flow opens with: typed sizes from the last build, else the type's default. */
  const guidedRoom = useMemo<GuidedRoom>(() => {
    const source = guidedAnswers.closetType === "walkIn" && design.mode !== "closet" ? STUDIO_GUIDED_ROOM_DEFAULTS.walkIn : STUDIO_GUIDED_ROOM_DEFAULTS[guidedAnswers.closetType];
    return { wallWidthIn: source.wallWidthIn, roomDepthIn: source.roomDepthIn, roomHeightIn: source.roomHeightIn };
  }, [guidedAnswers.closetType, design.mode]);
  const openAdvanced = () => {
    setShowGuidedSummary(false);
  };
  const rebuild = () => {
    if (designHasParts(design) && !confirm("Rebuild replaces your current parts. Continue?")) return;
    // Keep the customer's corner choice across a slider rebuild: dropping it silently would be a
    // design change they did not ask for. The builder still refuses it where it is not offered.
    const result = autoBuildStudio({ mode: design.mode, mount: design.mount, finish: design.finish, wallWidthIn: design.wallWidthIn, roomDepthIn: design.roomDepthIn, roomHeightIn: design.roomHeightIn ?? STUDIO_ROOM_HEIGHT_DEFAULT_IN, kids: design.kids, options: autoOptions, cornerShelves: studioCornerShelves(design).length > 0 });
    const previous = design;
    updateDesign(result.design); setBuildUndoDesign(previous); setSelectedBay(0); setSelectedItem(null); setPartToPlace(null); setSelectedCornerId(null); setCornerUndoDesign(null); setBasketUndoDesign(null);
    setNotice(result.notices.length ? result.notices.join(" ") : "Auto-build complete. Every part can still be moved or removed.");
  };
  const undoBuild = () => { if (!buildUndoDesign) return; setDesign(buildUndoDesign); setBuildUndoDesign(null); setNotice("Auto-build undone."); setSelectedBay(0); setSelectedItem(null); setSelectedCornerId(null); };

  if (step === "start") return <div data-studio-release={STUDIO_RELEASE_TRACE} className="contents">
    <ClosetStudioGuidedFlow
      initialAnswers={guidedAnswers}
      initialRoom={guidedRoom}
      savedDraft={savedDraft}
      onStartGuided={startGuided}
      onStartBlank={startBlank}
      onContinueDraft={() => { enterStudio(design); }}
      onMoreSetups={() => openAdvancedStart(introMode)}
      introMode={introMode}
      onChooseMode={chooseIntroMode}
      onChooseKids={() => openAdvancedStart("kids")}
      initialStep={guidedStartStep}
      onCancelStart={introFromStudio ? () => { setIntroFromStudio(false); setIntroMode(design.mode); setStep("studio"); } : undefined}
    />
  </div>;
  if (step === "start-advanced") return <div className={`flex h-full min-h-0 flex-col overflow-y-auto overscroll-contain bg-[#f2f0ea] text-[#26332d] ${studioFocus}`} data-testid="vendor-mode-gate" data-studio-release={STUDIO_RELEASE_TRACE}>
    <div className="border-b border-[#e2dcd0] bg-[#fbfaf7] px-5 py-2 sm:px-9">
      <button type="button" onClick={() => setStep("start")} data-testid="vendor-back-to-guided" className={`flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[#5f665f] hover:bg-[#f0ede6] ${studioFocus}`}><ArrowLeft className="h-4 w-4" />Back to the simple start</button>
    </div>
    <header className="flex items-center justify-between gap-2 border-b border-[#dfded6] bg-[#fbfaf7] px-5 py-4 sm:px-9"><a href="/" aria-label="Old Guys Cabinetry home" className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#244338] text-lg font-semibold text-[#f2e3c3]">M</span><span><strong className="block font-serif text-lg leading-none">CLOzX Studio</strong><span className="text-[10px] uppercase tracking-[0.21em] text-[#8a8276]">Old Guys Cabinetry closet program</span></span></a><a href="/design" data-testid="closet-to-kitchen" aria-label="Kitchen Designer" className="flex h-11 shrink-0 items-center rounded-lg border border-[#d7d0c5] bg-white px-3 text-xs font-bold text-[#244338] hover:bg-[#f0ede6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244338]">Kitchen<span className="hidden sm:inline"> Designer</span></a></header>
    <main className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1fr_0.92fr] lg:px-12">
      <div><div className="mb-8 inline-flex items-center gap-2 rounded-full border border-[#d7c8ae] bg-[#f9f4e9] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#97734a]"><WandSparkles className="h-4 w-4" /> Make room for real life</div><h1 className="max-w-xl font-serif text-5xl leading-[1.08] text-[#253c32] sm:text-6xl">Your space. <em className="font-normal text-[#b88151]">Your way.</em></h1><p className="mt-6 max-w-lg text-base leading-7 text-[#716e64]">Build a beautiful closet one tower at a time. Choose what the room is for; then place shelves, rods, drawers, and shoe organizers right where you want them.</p>
      <h2 className="mb-3 mt-10 text-xs font-bold uppercase tracking-[0.2em] text-[#60594e]">First, what are we designing?</h2><div className="grid max-w-lg grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">{STUDIO_MODES.map((mode) => <button key={mode} type="button" onClick={() => chooseIntroMode(mode)} aria-pressed={introMode === mode} className={`min-h-24 rounded-xl border p-3 text-left transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba8351] ${introMode === mode ? "border-[#ba8351] bg-[#fffbf4] shadow-md" : "border-[#d9d5cb] bg-[#f9f8f4] hover:bg-white"}`}><span className="block text-lg">{mode === "closet" ? "◧" : mode === "pantry" ? "▧" : mode === "kids" ? "◨" : "⌂"}</span><strong className="mt-2 block text-xs sm:text-sm">{modeNames[mode]}</strong>{introMode === mode && <Check className="float-right mt-[-18px] h-4 w-4 text-[#9e683a]" />}</button>)}</div>
        <form noValidate onSubmit={(event) => { event.preventDefault(); startIntro(true); }} className="mt-6 max-w-lg" data-testid="vendor-room-size-step">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-[#60594e]">Room size</h2>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">{([["width", "Width (in)", "36–240"], ["depth", "Depth (in)", "24–240"], ["height", "Height (in)", "72–120"]] as const).map(([key, label, range]) => <label key={key} className="block text-[11px] font-semibold text-[#716e64]">{label}<input type="number" inputMode="decimal" value={introForm[key]} onChange={(event) => setIntroForm({ ...introForm, [key]: event.target.value })} aria-invalid={Boolean(introErrors[key])} placeholder={range} className="mt-1 h-11 w-full rounded-md border border-[#d9d5cb] bg-white px-3 text-sm font-normal normal-case tracking-normal text-[#364039] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba8351]" />{introErrors[key] && <span role="alert" className="mt-1 block text-[11px] font-normal text-[#9b4a2f]">{introErrors[key]}</span>}</label>)}</div>
          {introMode === "kids" && <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3" data-testid="vendor-kids-step">
            <label className="block text-xs font-bold uppercase tracking-[0.2em] text-[#60594e]">How old is the child?<input type="number" inputMode="numeric" min={KIDS_MIN_AGE} max={KIDS_MAX_AGE} step="1" value={introForm.age} onChange={(event) => setIntroForm({ ...introForm, age: event.target.value })} aria-invalid={Boolean(introErrors.age)} placeholder={`${KIDS_MIN_AGE}–${KIDS_MAX_AGE}`} className="mt-1 h-11 w-full rounded-md border border-[#d9d5cb] bg-white px-3 text-sm font-normal normal-case tracking-normal text-[#364039] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba8351]" />{introErrors.age && <span role="alert" className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-[#9b4a2f]">{introErrors.age}</span>}</label>
            <label className="block text-xs font-bold uppercase tracking-[0.2em] text-[#60594e]">How tall?<input type="number" inputMode="decimal" min={KIDS_MIN_HEIGHT_IN} max={KIDS_MAX_HEIGHT_IN} value={introForm.kidsHeight} onChange={(event) => setIntroForm({ ...introForm, kidsHeight: event.target.value })} aria-invalid={Boolean(introErrors.kidsHeight)} placeholder={`${KIDS_MIN_HEIGHT_IN}–${KIDS_MAX_HEIGHT_IN} in`} className="mt-1 h-11 w-full rounded-md border border-[#d9d5cb] bg-white px-3 text-sm font-normal normal-case tracking-normal text-[#364039] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ba8351]" />{introErrors.kidsHeight ? <span role="alert" className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-[#9b4a2f]">{introErrors.kidsHeight}</span> : <span className="mt-1 block text-[11px] font-normal normal-case tracking-normal text-[#868278]">{"Rod goes at about the child's height"}</span>}</label>
          </div>}
          {introFromStudio && introMode === "kids" && <p className="mt-3 text-[11px] leading-relaxed text-[#868278]">Starting a kids' closet builds a new layout and replaces the parts in your current draft.</p>}
          <button type="submit" className="mt-5 flex h-13 min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#244338] px-5 font-bold text-white shadow-lg shadow-[#244338]/15 transition-transform hover:bg-[#315444] active:scale-[0.98]"><WandSparkles className="h-4 w-4" />Auto-build my closet</button>
          <button type="button" onClick={() => startIntro(false)} className="mt-3 flex h-13 min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-[#244338] bg-white px-5 font-bold text-[#244338] transition-transform hover:bg-[#f0ede6] active:scale-[0.98]">{savedDraft && !introFromStudio ? "Continue my local draft" : "Start with one tower"}<ArrowRight className="h-4 w-4" /></button>
          {introFromStudio && <button type="button" onClick={() => { setIntroFromStudio(false); setIntroMode(design.mode); setStep("studio"); }} className="mt-3 w-full text-center text-xs font-semibold text-[#716e64] underline underline-offset-2">Cancel</button>}
        </form><p className="mt-3 max-w-lg text-[11px] leading-relaxed text-[#868278]">Shown parts use Quest CLOzX 2025 construction and install specs. Prices are placeholders pending the official dealer list; no checkout quote is implied.</p></div>
      <div>
        <div className="relative min-h-[360px] overflow-hidden rounded-3xl bg-[#9b8978] shadow-[0_30px_90px_-50px_#43423a] lg:min-h-[560px]">
          <img src="/clozx/brand/closet-inspiration.webp" alt="Quest CLOzX closet inspiration; this is not the configured 3D design" className="absolute inset-0 h-full w-full object-cover object-center" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#17241e]/75 via-transparent to-[#17241e]/5" />
          <div className="absolute bottom-0 left-0 right-0 p-7 text-white"><span className="rounded-full border border-white/60 bg-black/30 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] backdrop-blur">Brochure inspiration · not your configured design</span><p className="mt-5 max-w-sm font-serif text-3xl leading-tight">Beautifully organized, one tower at a time.</p></div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2" data-testid="vendor-closet-inspiration-strip">
          <img src="/clozx/brand/closet-room-kw1.webp" alt="Quest closet with hanging and shelving" className="h-20 w-full rounded-xl object-cover" />
          <img src="/clozx/brand/closet-room-kw2.webp" alt="Quest closet with drawers, doors, and hanging" className="h-20 w-full rounded-xl object-cover" />
          <img src="/clozx/brand/closet-room-shoes.webp" alt="Quest closet shoe shelves" className="h-20 w-full rounded-xl object-cover" />
        </div>
      </div>
    </main>
  </div>;
  return <div className={`flex h-full min-h-0 flex-col overflow-hidden bg-[#e9e5dc] text-[#29352f] ${studioFocus}`} data-testid="vendor-closet-studio" data-studio-release={STUDIO_RELEASE_TRACE}>
    {/* Essentials only: back, title, delete plan, undo, fit/zoom, one edit toggle, help. Secondary tools live in the drawers/tabs. */}
    <header data-testid="vendor-studio-toolbar" className="z-30 flex min-h-14 shrink-0 flex-wrap items-center gap-1 border-b border-[#ded8cd] bg-[#fbfaf7] px-2 py-1.5 sm:h-16 sm:flex-nowrap sm:gap-2 sm:px-3 min-[1280px]:px-5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2"><button type="button" aria-label="Back to room choice" title="Back to room choice" onClick={() => openIntro()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-[#f0ede6]"><ArrowLeft className="h-5 w-5" /></button><a href="/" aria-label="Old Guys Cabinetry home" className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#244338] text-[#f2e3c3] sm:flex">M</a><div className="min-w-0"><strong className="block truncate font-serif text-sm leading-none sm:text-base min-[1280px]:text-lg">{modeNames[design.mode]} Studio</strong><span className="mt-1 block truncate text-[10px] text-[#897f73]"><span className="min-[1280px]:hidden">{design.finish} · </span>One tower at a time<span className="hidden min-[1280px]:inline"> · {design.finish}</span></span></div></div>
      <div className="hidden shrink-0 items-center gap-1 rounded-full bg-[#eeeae1] p-1 min-[1280px]:flex">{STUDIO_MODES.map((mode) => <button type="button" key={mode} aria-pressed={mode === design.mode} onClick={() => selectMode(mode)} className={`rounded-full px-3 py-2 text-xs font-semibold ${mode === design.mode ? "bg-white text-[#314739] shadow-sm" : "text-[#81766a]"}`}>{modeNames[mode]}</button>)}</div>
      <div className="flex shrink-0 items-center gap-1">
        <button type="button" onClick={changeGuidedAnswers} aria-label="Change answers" title="Go back to the questions" data-testid="vendor-change-answers" className="flex h-11 items-center gap-1 rounded-lg border border-[#c3a882] bg-white px-2.5 text-xs font-bold text-[#6b4c2c] hover:bg-[#fff8ed]"><ArrowLeft className="h-4 w-4" /><span className="hidden sm:inline">Change answers</span></button>
        <button type="button" onClick={() => setDeleteOpen(true)} aria-label="Delete plan" title="Delete this closet plan" data-testid="vendor-delete-plan" className="flex h-11 items-center gap-1.5 rounded-lg border border-[#c25b48] bg-[#fff4f1] px-2.5 text-xs font-bold text-[#9c3524] hover:bg-[#ffe7e1] active:bg-[#ffd9d0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9c3524]"><Trash2 className="h-4 w-4" />Delete plan</button>
        {buildUndoDesign && <button type="button" onClick={undoBuild} aria-label="Undo auto-build" title="Undo auto-build" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#eeeae1]"><Undo2 className="h-5 w-5" /></button>}
        <button type="button" onClick={fitCloset} aria-label="Zoom to fit the closet" title="Zoom to fit" data-testid="vendor-toolbar-fit" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#eeeae1]"><Maximize2 className="h-5 w-5" /></button>
        <button type="button" onClick={() => { setShowRoom(false); setShowTabletMaterial(false); setPartsPanelOpen(true); setDockView("accessories"); setPhonePanel("parts"); }} aria-label="Edit parts" aria-pressed={partsPanelOpen} aria-controls="vendor-phone-options-dock" data-testid="vendor-toolbar-edit" className="flex h-11 items-center gap-1 rounded-lg bg-[#244338] px-3 text-xs font-bold text-white hover:bg-[#315444]"><Plus className="h-4 w-4" />Edit</button>
        <button type="button" onClick={() => setShowHelp(!showHelp)} aria-label="How to use the Studio" title="How to use the Studio" className="hidden h-11 w-11 items-center justify-center rounded-lg hover:bg-[#eeeae1] sm:flex"><CircleHelp className="h-5 w-5" /></button>
      </div>
    </header>
    <nav aria-label="Designer navigation" className="flex min-h-10 shrink-0 flex-wrap items-center gap-2 border-b border-[#ded8cd] bg-[#fbfaf7] px-3 text-xs sm:px-5"><label className="flex min-w-0 items-center gap-2 text-[#766f65]"><span className="hidden shrink-0 font-semibold min-[520px]:inline">Finish</span><select aria-label="Available CLOzX finish" value={design.finish} onChange={(event) => changeFinish(event.target.value as StudioDesign["finish"])} className="h-9 min-w-0 w-full max-w-40 rounded-md border border-[#d8cdbc] bg-white px-2 text-xs font-semibold text-[#39443f]" data-testid="vendor-finish-picker">{STUDIO_FINISHES.map((finish) => <option key={finish} value={finish}>{finish}</option>)}</select></label><span className="hidden text-[10px] font-semibold text-[#766f65] min-[720px]:inline" data-testid="vendor-partition-picker-note">Partition heights · drag a card onto the hang rail</span><label className="flex items-center gap-2 text-[#766f65]"><span className="hidden shrink-0 font-semibold min-[720px]:inline">Sections</span><select aria-label="Side partition section count on this wall" value={design.bays.length} onChange={(event) => changeSectionCount(Number(event.target.value))} className="h-9 rounded-md border border-[#d8cdbc] bg-white px-2 text-xs font-semibold text-[#39443f]" data-testid="vendor-section-count">{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((count) => <option key={count} value={count}>{count}</option>)}</select></label><label className="flex items-center gap-2 text-[#766f65]"><span className="hidden shrink-0 font-semibold min-[720px]:inline">Depth</span><select aria-label="Quest CLOzX partition depth" value={studioPartitionDepthIn(design)} onChange={(event) => changeDepth(Number(event.target.value))} className="h-9 rounded-md border border-[#d8cdbc] bg-white px-2 text-xs font-semibold text-[#39443f]" data-testid="vendor-depth-picker">{Array.from({ length: 17 }, (_, index) => index + 8).map((depth) => <option key={depth} value={depth}>{depth}″{depth === 14 ? " standard" : " Special Order / Premium"}</option>)}</select></label>{studioIsSpecialOrderDepth(studioPartitionDepthIn(design)) && <span data-testid="vendor-depth-special-order" className="rounded-full bg-[#fff3dc] px-2 py-1 text-[10px] font-bold text-[#8a5a2b]">Special Order / Premium</span>}<button type="button" onClick={() => { setPartsPanelOpen(false); setShowTabletMaterial(false); setShowRoom(true); }} aria-label="Room and wall settings" aria-expanded={showRoom} aria-controls="vendor-room-panel" className="hidden h-9 shrink-0 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-[#eeeae1] min-[1280px]:flex"><Ruler className="h-4 w-4" /><span>Room</span></button><span className="hidden min-w-0 truncate text-[#766f65] min-[900px]:inline">Building a kitchen instead?</span><a href="/design" data-testid="closet-to-kitchen" className="flex h-9 shrink-0 items-center rounded-lg px-3 font-bold text-[#244338] underline underline-offset-2 hover:bg-[#f0ede6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#244338]">Kitchen<span className="hidden sm:inline"> Designer</span> <ArrowRight className="ml-1 h-3.5 w-3.5" /></a></nav>
    {/* Everything fiddly lives here, collapsed by default, so the simple path stays the whole screen. */}
    <div className="shrink-0 border-b border-[#e5dfd5] bg-[#fbfaf7] px-3 sm:px-5" data-testid="vendor-more-options">
      <button type="button" onClick={() => setAdvancedOpen((open) => !open)} aria-expanded={advancedOpen} aria-controls="vendor-advanced-options" data-testid="vendor-more-options-toggle" className={`flex min-h-11 w-full items-center gap-2 text-left text-[12px] font-semibold text-[#5f665f] hover:text-[#244338] ${studioFocus}`}>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[#997851] transition-transform ${advancedOpen ? "rotate-180" : ""}`} />
        <span>More options</span>
        <span className="hidden truncate font-normal text-[#8d857a] sm:inline">Design it yourself: pick each part and move towers</span>
      </button>
      {advancedOpen && <div id="vendor-advanced-options" data-testid="vendor-advanced-options" className="grid gap-2 pb-3 sm:grid-cols-2 min-[1280px]:grid-cols-4">
        <button type="button" onClick={() => { setShowGuidedSummary(false); setPartsPanelOpen(true); setDockView("tower"); setPhonePanel("tower"); }} className={`flex min-h-11 items-center gap-2 rounded-lg border border-[#dfd8cc] bg-white px-3 text-left text-[12px] font-semibold text-[#39443f] hover:border-[#c3a882] ${studioFocus}`}><Layers3 className="h-4 w-4 shrink-0 text-[#997851]" />Towers, sizes and shelves</button>
        <button type="button" onClick={() => { setShowGuidedSummary(false); setPartsPanelOpen(true); setDockView("accessories"); setPhonePanel("parts"); }} className={`flex min-h-11 items-center gap-2 rounded-lg border border-[#dfd8cc] bg-white px-3 text-left text-[12px] font-semibold text-[#39443f] hover:border-[#c3a882] ${studioFocus}`}><ShoppingBag className="h-4 w-4 shrink-0 text-[#997851]" />Add a part yourself</button>
        <button type="button" onClick={() => { setShowGuidedSummary(false); setPartsPanelOpen(false); setShowTabletMaterial(false); setShowRoom(true); }} className={`flex min-h-11 items-center gap-2 rounded-lg border border-[#dfd8cc] bg-white px-3 text-left text-[12px] font-semibold text-[#39443f] hover:border-[#c3a882] ${studioFocus}`}><Ruler className="h-4 w-4 shrink-0 text-[#997851]" />Exact room sizes</button>
        <button type="button" onClick={() => setShowGuidedSummary(true)} className={`flex min-h-11 items-center gap-2 rounded-lg border border-[#dfd8cc] bg-white px-3 text-left text-[12px] font-semibold text-[#39443f] hover:border-[#c3a882] sm:col-span-2 min-[1280px]:col-span-4 ${studioFocus}`}><FileText className="h-4 w-4 shrink-0 text-[#997851]" />Show my plain-language summary again</button>
      </div>}
    </div>
    {isReviewDemo && <div className="z-20 flex min-h-9 shrink-0 items-center justify-between gap-2 border-b border-[#d5c5a8] bg-[#fff3dc] px-3 py-1 text-[11px] font-semibold text-[#6d4d27] sm:px-5" data-testid="vendor-review-demo-banner"><span>Review example · 2 towers · matching CLOzX drawer front · not your saved design</span><a href="/closet" className="shrink-0 underline underline-offset-2">Start my own</a></div>}
    <div className="relative flex min-h-0 flex-1 overflow-hidden pb-16 min-[1280px]:pb-0">
      {showRoom && <button type="button" aria-label="Close room settings" onClick={() => setShowRoom(false)} className="fixed inset-0 z-30 bg-black/30 min-[1280px]:absolute min-[1800px]:hidden" />}
      <aside id="vendor-room-panel" className={`${showRoom ? "flex" : "hidden"} absolute inset-x-0 bottom-0 top-11 z-40 max-h-none flex-col overflow-y-auto rounded-t-2xl border-r border-[#dfd8cc] bg-[#faf9f5] p-4 shadow-2xl min-[1280px]:static min-[1280px]:inset-auto min-[1280px]:z-auto min-[1280px]:max-h-none min-[1280px]:rounded-none min-[1280px]:shadow-none`} data-testid="vendor-controls">
        <button type="button" onClick={() => setShowRoom(false)} className="mb-3 min-h-11 self-end rounded-md border border-[#ded8cd] px-3 text-xs min-[1800px]:hidden">Close room settings</button>
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#ad784d]">01 / Set the room</p><h2 className="mt-2 font-serif text-2xl">A place for everything.</h2><p className="mb-5 mt-2 text-xs leading-5 text-[#82796c]">Pick a wall, then build one tower. The shared side appears automatically when you add the next one.</p>
        <div className="mb-5 grid grid-cols-4 gap-1 rounded-lg bg-[#eeeae1] p-1 md:hidden" role="group" aria-label="Room mode">{STUDIO_MODES.map((mode) => <button type="button" key={mode} aria-pressed={mode === design.mode} onClick={() => selectMode(mode)} className={`h-10 rounded-md text-[11px] font-semibold ${mode === design.mode ? "bg-white text-[#314739] shadow-sm" : "text-[#81766a]"}`}>{modeNames[mode]}</button>)}</div>
        <div className="mb-5 rounded-xl border border-[#e5dfd5] bg-white p-4"><WallPicker value={design.wall} onChange={onChangeWall} /><p className="mt-4 text-center text-xs font-semibold">{wallNames[design.wall]} <span className="font-normal text-[#857e73]">· {studioWallLength(design)} in available</span></p><div className="mt-3 grid grid-cols-2 gap-2"><label className="text-[10px] text-[#81786d]">Room width (in)<input type="number" min="30" max="360" step="1" value={design.wallWidthIn} onChange={(e) => changeRoomDimension("wallWidthIn", Number(e.target.value))} className="mt-1 h-9 w-full rounded border border-[#e1dbd1] bg-white px-2 text-sm text-[#364039]" /></label><label className="text-[10px] text-[#81786d]">Room depth (in)<input type="number" min="30" max="360" step="1" value={design.roomDepthIn} onChange={(e) => changeRoomDimension("roomDepthIn", Number(e.target.value))} className="mt-1 h-9 w-full rounded border border-[#e1dbd1] bg-white px-2 text-sm text-[#364039]" /></label></div>{roomError && <p role="alert" data-testid="vendor-room-error" className="mt-2 rounded-md bg-[#fff6e5] px-2 py-2 text-[11px] leading-relaxed text-[#73543a]">{roomError}</p>}</div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#827b70]">How it mounts</p><div className="mb-5 grid grid-cols-3 gap-2">{(["floor", "hanging", "cleat"] as const).map((mount) => <button key={mount} type="button" aria-pressed={design.mount === mount} onClick={() => setMount(mount)} className={`min-h-11 rounded-md border px-2 text-xs font-semibold ${design.mount === mount ? "border-[#b78151] bg-[#f6ebda]" : "border-[#e4dfd6] bg-white"}`}>{mount === "floor" ? "Wall Track Floor" : mount === "cleat" ? "Wall Cleat" : "Wall Track Hanging"}</button>)}</div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#827b70]">Door styles</p>
        <div className="mb-5 grid grid-cols-2 gap-2" data-testid="vendor-door-style-gallery">{CLOZX_CATALOG.doorStyles.map((style) => <button type="button" key={style.id} aria-pressed={(design.doorStyle ?? "quest-pure") === style.id} onClick={() => updateDesign({ ...design, doorStyle: style.id, pullStyle: style.id.startsWith("aluminum") ? "tab" : (design.pullStyle ?? "standard") })} className={`overflow-hidden rounded-md border bg-white text-left ${(design.doorStyle ?? "quest-pure") === style.id ? "border-[#b78151]" : "border-[#e4dfd6]"}`}><img src={style.imageSrc} alt={`${style.name} · ${style.design}`} className="h-20 w-full object-cover" /><span className="block px-2 py-1 text-[10px] font-semibold text-[#39443f]">{style.name}<span className="block font-normal text-[#766f65]">{style.design}</span></span></button>)}</div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#827b70]">Hardware finishes</p>
        <div className="mb-3 grid grid-cols-3 gap-2" data-testid="vendor-hardware-gallery">{CLOZX_CATALOG.hardwareFinishes.map((hw) => <button type="button" key={hw.id} aria-pressed={(design.hardwareFinish ?? "Matte Nickel") === hw.name} onClick={() => updateDesign({ ...design, hardwareFinish: hw.name as ClozxHardwareFinish })} className={`overflow-hidden rounded-md border bg-white ${(design.hardwareFinish ?? "Matte Nickel") === hw.name ? "border-[#b78151]" : "border-[#e4dfd6]"}`}><img src={hw.imageSrc} alt={hw.name} className="h-12 w-full object-contain bg-[#f7f4ee]" /><span className="block px-1 py-1 text-center text-[10px] font-semibold text-[#39443f]">{hw.name}</span></button>)}</div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#827b70]">Pulls</p>
        <div className="mb-2 grid grid-cols-3 gap-2" data-testid="vendor-pull-style">{CLOZX_PULLS.styles.map((style) => <button type="button" key={style.id} aria-pressed={(design.pullStyle ?? "standard") === style.id} onClick={() => updateDesign({ ...design, pullStyle: style.id as ClozxPullStyle })} className={`min-h-11 rounded-md border px-2 text-[10px] font-semibold ${(design.pullStyle ?? "standard") === style.id ? "border-[#b78151] bg-[#f6ebda]" : "border-[#e4dfd6] bg-white"}`}>{style.name}</button>)}</div>
        <p className="mb-3 text-[10px] leading-relaxed text-[#766f65]" data-testid="vendor-pull-drilling-note">{CLOZX_PULL_DRILLING_NOTE} Aluminum-framed doors default to a tab pull. Handleless is also available.</p>
        <p className="mb-5 rounded-md bg-[#f7f2e9] px-2 py-2 text-[10px] leading-relaxed text-[#6d6255]" data-testid="vendor-drawer-box-specs" title={`${CLOZX_DRAWER_BOX.construction}; ${CLOZX_DRAWER_BOX.slides}`}>Q-Box drawer: {CLOZX_DRAWER_BOX.bottomAndBack}. Min {CLOZX_DRAWER_BOX.minWidthIn}″ × {CLOZX_DRAWER_BOX.minDepthIn}″, max depth {CLOZX_DRAWER_BOX.maxDepthIn}″, max box height {CLOZX_DRAWER_BOX.maxBoxHeightIn}″. Fronts {CLOZX_DRAWER_BOX.frontHeightsIn.join("⁄")}″. {CLOZX_DRAWER_BOX.frontNote}. {CLOZX_DRAWER_BOX.grain}.</p>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#827b70]">Finish</p><div className="mb-5 space-y-1">{STUDIO_FINISHES.map((finish) => <button type="button" key={finish} aria-pressed={design.finish === finish} onClick={() => changeFinish(finish)} className={`flex h-10 w-full items-center gap-3 rounded-md px-2 text-left text-xs ${finish === design.finish ? "bg-[#eee8dd] font-bold" : "hover:bg-[#f0ede6]"}`}><span className="h-6 w-6 rounded border border-black/15" style={{ backgroundImage: `url(${finishSwatchSrc(finish)})`, backgroundSize: "cover", backgroundPosition: "center" }} />{finish}{finish === design.finish && <Check className="ml-auto h-4 w-4" />}</button>)}</div>
        <section className="mb-5 rounded-xl border border-[#e5dfd5] bg-white p-4" data-testid="vendor-auto-build"><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#827b70]">Auto-build</p><p className="mt-1 text-[11px] leading-relaxed text-[#81786d]">Pick how many of each part, then rebuild the room from {modeNames[design.mode].toLowerCase()} defaults.</p>
          {(design.mode === "pantry" ? pantryAutoBuildKinds : AUTO_BUILD_KINDS).map(({ key, label }) => <label key={key} className="mt-3 flex items-center gap-3 text-xs font-semibold text-[#39443f]"><span className="w-16 shrink-0">{label}</span><input type="range" min={0} max={STUDIO_AUTO_BUILD_MAX_COUNT} step={1} value={autoOptions[key]} aria-label={label} onChange={(event) => setAutoOptions({ ...autoOptions, [key]: Number(event.target.value) })} className="min-w-0 flex-1 accent-[#9b6b3e]" /><span className="w-5 text-right tabular-nums">{autoOptions[key]}</span></label>)}
          <div className="mt-4 flex gap-2"><button type="button" onClick={rebuild} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#244338] px-3 text-xs font-bold text-white hover:bg-[#315444]"><WandSparkles className="h-4 w-4" />Rebuild</button>{buildUndoDesign && <button type="button" onClick={undoBuild} className="min-h-11 rounded-md border border-[#d6c3a6] bg-[#fff8ed] px-3 text-xs font-bold text-[#72563b]">Undo rebuild</button>}</div></section>
        <div className="mt-auto border-t border-[#e6e0d6] pt-4"><p className="text-[11px] leading-5 text-[#81776a]">Real catalog parts, rendered as an inviting room preview. Finish and dimensions are source-based; connections, accessories and lighting are illustrative.</p></div>
      </aside>
      {/* Desktop: one controls sidebar on the LEFT, viewer centered in the remaining space.
          Tablet and phone use the canvas as the primary surface, with the dock, room panel and
          Material List as closed-by-default sheets the user explicitly opens. */}
      <div ref={workspaceRef} data-dock={partsPanelOpen ? "open" : "closed"} className={`relative flex min-h-0 min-w-0 flex-1 overflow-hidden min-[1280px]:grid ${partsPanelOpen ? "min-[1280px]:grid-cols-[minmax(320px,360px)_minmax(0,1fr)]" : "min-[1280px]:grid-cols-[minmax(0,1fr)]"}`} data-testid="vendor-workspace">
      {/* The viewer is the first grid cell, so it always starts at the top-left of the workspace and the
          model is centered inside it. The controls sidebar comes after it and only ever sits beside it. */}
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#e9e5dc] min-[1280px]:order-2">
        <div role="tablist" aria-label="Studio view" className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-[#ded7cb] bg-[#faf9f5] px-3 py-1.5" data-testid="vendor-view-tabs">{viewTabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => { setSceneTab(tab.id); if (tab.id === "3d") fitCloset(); }} className={`min-h-11 shrink-0 rounded-md px-3 text-xs font-semibold ${activeTab === tab.id ? "bg-[#244338] text-white" : "border border-[#dfd8cc] bg-white text-[#5d665f]"}`}>{tab.label}</button>)}<span className="ml-auto hidden truncate pl-2 text-xs font-semibold text-[#5c564c] sm:inline">{hasBay ? `Tower ${selectedBay + 1} of ${design.bays.length} · ${bay.widthIn} in` : `Empty ${wallNames[design.wall].toLowerCase()}`}</span>{design.mode !== "pantry" && <button type="button" aria-pressed={showDecor} onClick={toggleDecor} data-testid="vendor-decor-toggle" title="Show clothes and shoes in the preview. They are not parts and never change the material reference." className={`ml-1 flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold ${showDecor ? "border-[#7d9a86] bg-[#eef3ee] text-[#2f4b3b]" : "border-[#dfd8cc] bg-white text-[#7d7469]"}`}><span aria-hidden="true">{showDecor ? "◉" : "○"}</span>Clothes</button>}</div>
        <p className="shrink-0 bg-[#faf9f5] px-3 py-1 text-[10px] font-medium text-[#5c564c]">{partToPlace && hasBay ? `Tap the ${bay.widthIn} in bay to place ${card[partToPlace].title.toLowerCase()}` : selectedPartition != null ? `Partition ${selectedPartition + 1} selected · change height, drag along the rail, add beside, or remove` : hasBay ? "Drag to rotate · tap a tower or a vertical partition" : "This wall is empty · add a tower in Parts"}</p>
        <div className="relative min-h-0 w-full flex-1 bg-[#e7e2d8]" data-testid="vendor-scene-panel">
          <div className={`absolute inset-0 ${activeTab === "3d" ? "" : "invisible pointer-events-none"}`}><VendorClosetScene design={design} selectedBay={studioCenteredBayIndex(design, selectedBay, focusBayId)} selectedPartition={selectedPartition} selectedCornerId={selectedCornerId} partToPlace={partToPlace} cameraView={cameraView} fitToken={fitToken} decor={showDecor} onSelectBay={(index) => { setSelectedBay(index); setSelectedPartition(null); setSelectedItem(null); setSelectedCornerId(null); setPartsPanelOpen(true); }} onSelectPartition={(index) => { setSelectedPartition(index); if (index != null) setSelectedItem(null); }} onPlace={place} onPlaceBasket={(index, bottom, sku) => placeBasketInBay(index, sku, bottom)} onMoveShelf={(index, itemId, bottomIn) => { const result = moveStudioItem(design, index, itemId, Math.round(bottomIn * 4) / 4); if (!result.ok) setNotice(result.reason); else updateDesign(result.design); }} onMovePartition={(partitionIndex, alongWallIn, stepIn) => { const result = moveStudioPartition(design, partitionIndex, alongWallIn, stepIn); if (!result.ok) setNotice(result.reason); else updateDesign(result.design); }} onSplitBay={(bayIndex, alongBayIn, stepIn) => { const result = splitStudioBayWithPartition(design, bayIndex, alongBayIn, stepIn, crypto.randomUUID()); if (!result.ok) setNotice(result.reason); else { updateDesign(result.design); setSelectedBay(result.index); setNotice("Split that bay in place. The wall measurement stayed the same."); } }} onDropPartition={(alongWallIn, stepIn, partitionCode) => { const result = dropStudioPartition(design, alongWallIn, stepIn, partitionCode); if (!result.ok) setNotice(result.reason); else { updateDesign(result.design); setSelectedBay(result.index); setSelectedPartition(null); setNotice(partitionCode ? `${partitionCode} partition snapped into place at that height.` : "Partition snapped into place and split the span without overflowing the wall."); } }} onError={setNotice} /></div>
          {activeTab === "3d" && selectedPartition != null && <div className="pointer-events-auto absolute left-2 top-2 z-20 w-[220px] rounded-xl border border-[#d8d0c3] bg-[#fffdf9]/95 p-2.5 shadow-md backdrop-blur" data-testid="vendor-partition-inspector">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#997851]">Partition {selectedPartition + 1}</p>
            <label className="mt-2 block text-[10px] font-semibold text-[#766f65]">Height<select aria-label="Selected partition height" value={studioPartitionCodeAt(design, selectedPartition)} onChange={(event) => changeSelectedPartition(event.target.value as StudioPartitionCode)} className="mt-1 h-9 w-full rounded-md border border-[#d8cdbc] bg-white px-2 text-xs">{STUDIO_PARTITIONS.map((part) => <option key={part.code} value={part.code}>{part.code} · {part.label}</option>)}</select></label>
            <p className="mt-2 text-[10px] leading-4 text-[#6d6255]">Drag this partition along the hang rail. Shift snaps to 1 in.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button type="button" className="min-h-9 rounded-md border border-[#d6c3a6] bg-[#fff8ed] px-2 text-[11px] font-semibold text-[#72563b]" onClick={() => { const result = addStudioPartitionBeside(design, selectedPartition, crypto.randomUUID()); if (!result.ok) setNotice(result.reason); else { updateDesign(result.design); setSelectedBay(result.index); setNotice("Added a partition beside the selected one and split that bay in place."); } }}>Add beside</button>
              <button type="button" className="min-h-9 rounded-md border border-[#c25b48] bg-[#fff4f1] px-2 text-[11px] font-semibold text-[#9c3524]" onClick={deleteSelectedPartition}>Remove</button>
            </div>
          </div>}
          {activeTab === "3d" && <div className="pointer-events-auto absolute bottom-2 left-2 z-20 sm:bottom-3 sm:left-3" data-testid="vendor-room-minimap">
            {roomMapOpen
              ? <div className="w-[116px] rounded-lg border border-[#d8d0c3] bg-[#fffdf9]/95 p-1.5 shadow-md backdrop-blur">
                <div className="flex items-center justify-between gap-1"><span className="text-[8px] font-bold uppercase tracking-[0.14em] text-[#997851]">Room</span><button type="button" aria-label="Collapse room map" aria-expanded="true" onClick={() => setRoomMapOpen(false)} className="flex h-7 w-7 items-center justify-center rounded text-[#8a8276] hover:bg-[#f0ede6]"><ChevronDown className="h-3.5 w-3.5" /></button></div>
                <RoomOccupancyOverview design={design} onSelect={onChangeWall} compact testId="vendor-room-overview" />
              </div>
              : <button type="button" aria-label="Show room map" aria-expanded="false" onClick={() => setRoomMapOpen(true)} className="flex min-h-11 items-center gap-1.5 rounded-lg border border-[#d8d0c3] bg-[#fffdf9]/95 px-2.5 text-[10px] font-bold text-[#5c564c] shadow-md backdrop-blur hover:bg-white"><MapIcon className="h-3.5 w-3.5" />Room</button>}
          </div>}
          {activeTab === "3d" && <button type="button" data-testid="vendor-fit-view" onClick={fitCloset} className="absolute bottom-3 right-3 z-20 min-h-11 rounded-md border border-[#d7a46c] bg-[#fffdf9] px-3 text-xs font-bold text-[#244338] shadow-md hover:bg-[#f6f3ed]">Fit</button>}
          {showHelp && <div className="absolute right-3 top-3 z-20 max-w-[250px] rounded-xl border border-[#e1d7c6] bg-[#fffdf9] p-4 text-xs leading-5 shadow-xl"><button className="float-right font-semibold" aria-label="Close help" onClick={() => setShowHelp(false)}>✕</button><strong>Three simple moves</strong><ol className="mt-2 list-inside list-decimal space-y-1"><li>Choose a room mode and wall.</li><li>Choose an accessory on the left, or open Parts for the tower.</li><li>Slide the height until it locks clear of other parts.</li></ol></div>}
          {showGuidedSummary && <div className="pointer-events-none absolute inset-0 z-30 flex items-end justify-center p-2 sm:items-center sm:p-4" data-testid="guided-summary-layer">
            <ClosetStudioGuidedSummary lines={guidedLines} onChangeAnswers={changeGuidedAnswers} onMoreOptions={openAdvanced} />
          </div>}
          {activeTab === "top" && <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 overflow-auto bg-[#f4f1ea] p-3" data-testid="vendor-top-view"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Room map · tap a wall</p><div className="w-full max-w-[280px] rounded-xl border border-[#d8d0c3] bg-[#fffdf9] p-2.5 shadow-sm"><RoomOccupancyOverview design={design} onSelect={onChangeWall} large testId="vendor-top-room-overview" /></div><p className="max-w-[280px] text-center text-[10px] leading-4 text-[#6d6255]">The gold eye is the 3D camera, inside the room, looking at the active wall.</p></div>}
          {(activeTab === "back" || activeTab === "left" || activeTab === "right") && <div className="absolute inset-0 z-10 overflow-auto bg-[#f4f1ea] p-2" data-testid="vendor-elevation-view"><ClosetWallElevation design={design} wall={activeTab} decor={showDecor} /></div>}
        </div>
      </main>
      <aside id="vendor-phone-options-dock" data-testid="vendor-tablet-options-dock" data-open={partsPanelOpen ? "true" : "false"} className={`${partsPanelOpen ? "flex" : "hidden"} absolute inset-x-0 bottom-0 top-auto z-40 max-h-[55%] min-h-0 w-full min-w-0 flex-col overflow-hidden rounded-t-2xl border-[#dfd8cc] bg-[#faf9f5] shadow-[0_-18px_50px_-20px_rgba(38,51,45,0.45)] min-[1280px]:relative min-[1280px]:inset-auto min-[1280px]:z-auto min-[1280px]:order-1 min-[1280px]:max-h-none min-[1280px]:min-h-0 min-[1280px]:rounded-none min-[1280px]:border-r min-[1280px]:shadow-none`} aria-label="Parts panel">
        <div className="flex items-center justify-between gap-2 border-b border-[#e6dfd4] px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="h-1 w-8 shrink-0 rounded-full bg-[#d8d0c3] min-[1280px]:hidden" />
            <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Add accessories</p><p className="truncate text-xs text-[#5c564c]">Shelf, rod, drawer, shoe basket</p></div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => { setDockView("tower"); setPhonePanel("tower"); }} className="min-h-11 rounded-md bg-[#244338] px-3 text-xs font-bold text-white hover:bg-[#315444]">Parts</button>
            <button type="button" aria-label="Close accessories panel" onClick={() => { setPartsPanelOpen(false); setPhonePanel(null); setDockView("accessories"); }} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-3 text-xs font-bold text-[#244338] min-[1280px]:hidden">Close</button>
          </div>
        </div>
        {/* One live region for the whole sidebar, so a shelf-run result is announced once whichever sheet is open. */}
        {notice && <div role="status" data-testid="vendor-studio-notice" className="shrink-0 border-b border-[#eacb9a] bg-[#fff6e5] px-3 py-2 text-xs text-[#73543a]">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice(null)} className="float-right font-bold">✕</button></div>}
        <div id="vendor-section-parts" className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 ${dockView === "tower" ? "hidden" : ""}`}>
          <ClosetStudioAccessories design={design} selectedBay={selectedBay} hasBay={hasBay} partToPlace={partToPlace} onPlaceKind={(kind) => { exitPartitionMode(); place(targetBayForAccessory(selectedBay), kind === "rod" ? 64 : kind === "shoe" ? 24 : kind === "drawer" ? 20 : 42, kind); }} onPlaceBasket={(sku) => { exitPartitionMode(); placeBasketInBay(targetBayForAccessory(selectedBay), sku); }} onAddDoors={() => toggleBayDoors(true)} onDropPartitionCode={addPartitionAtHeight} />
          <p className="mt-3 rounded-md bg-[#fff6e7] px-2 py-2 text-[10px] leading-relaxed text-[#76563a]" data-testid="vendor-shoe-pitch-caveat">{SHOE_PITCH_CAVEAT}</p>
          <p className="mt-2 text-[10px] leading-relaxed text-[#6d6255]">A pull-out basket keeps its listed width and height. It is placed in the nearest open inch between the fixed shelves, never cut down and never forced into the top if the fixed top shelf is too close.</p>
          {kidsNotes.length > 0 && <div role="note" className="mt-3 rounded-lg border border-[#eacb9a] bg-[#fff6e5] px-3 py-2 text-xs text-[#73543a]" data-testid="vendor-kids-guidance"><ul className="list-disc space-y-1 pl-4">{kidsNotes.map((line) => <li key={line}>{line}</li>)}</ul></div>}
        </div>
        {partsPanelOpen && <button type="button" aria-label="Close tower parts" onClick={() => { setPartsPanelOpen(false); setPhonePanel(null); }} className="absolute inset-0 z-20 bg-black/20 min-[1280px]:hidden" />}
        {/* Scoped to the sidebar itself. This used to be inset-0 on the whole workspace, so on desktop it
            covered the drawing and the viewer looked like it had disappeared after adding a tower. */}
        <div data-testid="vendor-part-selector" className={`${dockView === "tower" ? "flex" : "hidden"} absolute inset-0 z-30 flex-col bg-[#faf9f5] min-[1280px]:static min-[1280px]:z-auto`}>
          <div className="flex items-center gap-2 border-b border-[#e4ddd2] px-3 py-2">
            <button type="button" onClick={() => { setDockView("accessories"); setPhonePanel("parts"); }} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-3 text-xs font-bold text-[#244338]">Back to accessories</button>
            <strong className="text-sm text-[#2c3832]">Tower parts</strong>
          </div>
          <div id="vendor-section-tower-panel" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
            <ShelfRunControls design={design} hasBay={hasBay} bay={bay} onPlace={addShelfRun} />
            <section id="vendor-section-tower" className="mt-3 rounded-xl border border-[#e1d8ca] bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Tower & size</p>{hasBay ? <CutToFitControls key={`${bay.id}:${bay.widthIn}:${studioStockWidth(bay)}`} design={design} bay={bay} onApply={changeCutToFit} /> : <p className="mt-2 rounded-md bg-[#f7f2e9] px-2 py-2 text-[11px] leading-relaxed text-[#6d6255]">This wall is empty. Add its first 24 in tower below; other walls remain unchanged.</p>}<div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Select a tower">{design.bays.map((b, index) => <button type="button" key={b.id} onClick={() => { if (partToPlace) place(index, partToPlace === "rod" ? 64 : partToPlace === "shoe" ? 24 : partToPlace === "drawer" ? 20 : 42, partToPlace); else { setSelectedBay(index); setSelectedItem(null); } }} aria-label={partToPlace ? `Place ${card[partToPlace].title.toLowerCase()} in Tower ${index + 1}` : `Select Tower ${index + 1}`} aria-pressed={selectedBay === index} className={`min-h-11 rounded-md px-3 text-xs font-semibold ${selectedBay === index ? "bg-[#244338] text-white" : "border border-[#dfd8cc] bg-white"}`}>Tower {index + 1}</button>)}</div><div className="mt-3 flex items-center gap-2">{hasBay && <><label className="sr-only" htmlFor="vendor-bay-width-dock">Selected tower clear width</label><select id="vendor-bay-width-dock" aria-label="Selected tower clear width" value={bay.widthIn} onChange={(event) => selectedWidth(Number(event.target.value), 3)} className="min-h-11 flex-1 rounded-md border border-[#dfd8cc] bg-white px-2 text-xs">{(STUDIO_THREE_INCH_WIDTHS.includes(bay.widthIn as typeof STUDIO_THREE_INCH_WIDTHS[number]) ? STUDIO_THREE_INCH_WIDTHS : [...STUDIO_THREE_INCH_WIDTHS, bay.widthIn].sort((a, b) => a - b)).map((width) => <option key={width} value={width}>{width} in</option>)}</select><button type="button" aria-label="Narrow selected tower by 3 inches" onClick={() => selectedWidth(bay.widthIn - 3, 3)} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-2 text-xs font-semibold">−3″</button><button type="button" aria-label="Widen selected tower by 3 inches" onClick={() => selectedWidth(bay.widthIn + 3, 3)} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-2 text-xs font-semibold">+3″</button><button type="button" aria-label="Fine-tune selected tower 1 inch narrower" onClick={() => selectedWidth(bay.widthIn - 1, 1)} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-2 text-xs font-semibold">−1″</button><button type="button" aria-label="Fine-tune selected tower 1 inch wider" onClick={() => selectedWidth(bay.widthIn + 1, 1)} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-2 text-xs font-semibold">+1″</button></>}<button type="button" onClick={addNeighbor} disabled={design.bays.length >= 4} className="flex min-h-11 shrink-0 items-center gap-1 rounded-md border border-[#d6c3a6] bg-[#fff8ed] px-3 text-[11px] font-semibold text-[#72563b] disabled:opacity-40"><Plus className="h-4 w-4" /> {hasBay ? "Add" : "Add first tower"}</button></div><p className="mt-2 text-[10px] text-[#766f65]"><Ruler className="mr-1 inline h-3 w-3" /> {studioWidth(design)} of {studioWallLength(design)} in on {wallNames[design.wall].toLowerCase()}</p>{hasBay && <div className="mt-2 flex flex-wrap gap-2" data-testid="vendor-split-bay"><button type="button" onClick={() => { const result = splitStudioBayWithPartition(design, selectedBay, undefined, 3, crypto.randomUUID()); if (!result.ok) setNotice(result.reason); else { updateDesign(result.design); setSelectedBay(result.index); setNotice("Split this bay in place. The wall measurement stayed the same."); } }} className="min-h-11 rounded-md border border-[#d6c3a6] bg-[#fff8ed] px-3 text-[11px] font-semibold text-[#72563b]">Split bay with partition</button><button type="button" onClick={() => { setPartToPlace(null); setNotice("Click a partition side or drop a partition into a bay. It snaps in place and splits that span without overflowing the wall."); }} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-3 text-[11px] font-semibold">Add partition</button></div>}{hasBay && <div className="mt-3 flex flex-wrap items-center gap-2" data-testid="vendor-bay-doors"><button type="button" aria-pressed={Boolean(bay.doors)} onClick={() => toggleBayDoors(!bay.doors)} className={`min-h-11 rounded-md px-3 text-xs font-semibold ${bay.doors ? "bg-[#244338] text-white" : "border border-[#dfd8cc] bg-white"}`}>{bay.doors ? "Doors on" : "Add doors"}</button>{bay.doors && studioDoorCountForWidth(bay.widthIn) === 1 && <><button type="button" aria-pressed={(bay.doorHinge ?? "left") === "left"} onClick={() => changeDoorHinge("left")} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-3 text-xs font-semibold">Left hinge</button><button type="button" aria-pressed={bay.doorHinge === "right"} onClick={() => changeDoorHinge("right")} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-3 text-xs font-semibold">Right hinge</button></>}{bay.doors && studioDoorCountForWidth(bay.widthIn) === 2 && <span className="text-[11px] text-[#655a4e]">Double-door pair</span>}{bay.doors && <label className="flex items-center gap-2 text-[11px] font-semibold text-[#766f65]">Door height<select aria-label="Selected bay door height" data-testid="vendor-door-height" value={bay.doorHeightCode ?? "P_24"} onChange={(event) => { const result = setStudioBayDoorHeight(design, selectedBay, event.target.value as StudioPartitionCode); if (!result.ok) setNotice(result.reason); else updateDesign(result.design); }} className="h-9 rounded-md border border-[#d8cdbc] bg-white px-2 text-xs">{STUDIO_PARTITIONS.filter((part) => studioDoorHeightFitsBay(design, selectedBay, part.code)).map((part) => <option key={part.code} value={part.code}>{part.code} · {part.label}</option>)}</select></label>}{bay.doors && <label className="flex min-w-[180px] flex-1 items-center gap-2 text-[11px] font-semibold text-[#766f65]">Slide door<input aria-label="Slide selected bay door vertically" data-testid="vendor-door-slide" type="range" min={studioBayFixedBottom(design, selectedBay)} max={Math.max(studioBayFixedBottom(design, selectedBay), studioBayFixedTop(design, selectedBay) - studioBayDoorHeightIn(design, bay, selectedBay))} step="0.25" value={studioBayDoorBottomIn(design, bay, selectedBay)} onChange={(event) => { const result = setStudioBayDoorBottom(design, selectedBay, Number(event.target.value)); if (!result.ok) setNotice(result.reason); else updateDesign(result.design); }} className="min-w-0 flex-1 accent-[#9b6b3e]" /></label>}</div>}{design.bays.length > 1 && <div className="mt-2 flex flex-wrap gap-2" data-testid="vendor-partition-drag">{design.bays.slice(0, -1).map((_, index) => <button type="button" key={`partition-${index + 1}`} aria-label={`Nudge partition ${index + 1} right 3 inches`} onClick={() => { const result = moveStudioPartition(design, index + 1, (index + 1) * 3, 3); if (!result.ok) setNotice(result.reason); else updateDesign(result.design); }} className="min-h-11 rounded-md border border-[#dfd8cc] bg-white px-2 text-[11px] font-semibold">Drag partition {index + 1}</button>)}</div>}{bay.items.length > 0 && <div className="mt-3 border-t border-[#e8e0d6] pt-3"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Placed items</p><div className="mt-2 flex flex-wrap gap-2">{bay.items.map((item) => <button type="button" key={item.id} onClick={() => { setSelectedItem(item.id); setPartToPlace(null); }} aria-pressed={selectedItem === item.id} className={`min-h-10 rounded-md px-3 text-[11px] font-semibold ${selectedItem === item.id ? "bg-[#ede0c8] text-[#4f3a22]" : "border border-[#e5ded4] bg-white text-[#6f655a]"}`}>{card[item.kind].title} · {item.bottomIn} in</button>)}</div></div>}{currentItem && <div className="mt-3 border-t border-[#e8e0d6] pt-3" data-testid="vendor-tablet-height-control"><div className="flex items-center gap-2"><Move3D className="h-4 w-4 text-[#94734c]" /><strong className="text-xs">Adjust {card[currentItem.kind].title.toLowerCase()}</strong></div><div className="mt-3 flex items-center gap-2"><button aria-label="Lower selected item one inch" onClick={() => changeElevation(currentItem, currentItem.bottomIn - 1)} className="h-11 w-11 rounded-md border border-[#dfd5c5] bg-white">−</button><input aria-label="Selected item bottom height in inches" type="range" min={studioFixedBottom(design) + 1} max={studioFixedTop(design) - studioItemHeight(currentItem.kind)} step="1" value={currentItem.bottomIn} onChange={(event) => changeElevation(currentItem, Number(event.target.value))} className="min-w-0 flex-1 accent-[#9b6b3e]" /><button aria-label="Raise selected item one inch" onClick={() => changeElevation(currentItem, currentItem.bottomIn + 1)} className="h-11 w-11 rounded-md border border-[#dfd5c5] bg-white">+</button><span className="w-12 text-center text-xs font-bold tabular-nums">{currentItem.bottomIn} in</span><button type="button" aria-label={`Remove ${card[currentItem.kind].title.toLowerCase()}`} onClick={() => removeItem(currentItem)} className="flex h-11 w-11 items-center justify-center rounded text-[#9b674d] hover:bg-[#fff6e7]"><Trash2 className="h-4 w-4" /></button></div>
            <ExactHeightField item={currentItem} design={design} onCommit={(bottomIn) => setShelfHeight(currentItem, bottomIn)} />
          </div>}</section>
            <BasketPlanningControls design={design} selectedBay={selectedBay} selectedBasketId={selectedBasketId} onSelect={setSelectedBasketId} onAdd={addBasket} onMove={moveBasket} onUpdate={updateBasket} onRemove={removeBasket} canUndo={Boolean(basketUndoDesign)} onUndo={undoBasket} />
          </div>
        </div>
      </aside>
      {/* On desktop the material list is a summary card in the viewer's top-right corner, so the drawing
          keeps the rest of the panel and the total price is always visible without a sidebar on the right.
          It starts below the view-tab strip so it can never cover the Decor toggle that lives in that row. */}
      <aside data-testid="vendor-blueprint-column" className={`${showTabletMaterial || phonePanel === "material" ? "flex" : "hidden"} absolute inset-x-0 bottom-0 top-11 z-40 min-h-0 w-full min-w-0 max-w-full flex-col overflow-x-hidden overflow-y-auto border-t border-[#dfd8cc] bg-[#faf9f5] shadow-2xl min-[1280px]:absolute min-[1280px]:inset-auto min-[1280px]:right-3 min-[1280px]:top-16 min-[1280px]:z-30 min-[1280px]:flex min-[1280px]:max-h-[calc(100%-4.5rem)] min-[1280px]:w-[250px] min-[1280px]:max-w-[250px] min-[1280px]:rounded-xl min-[1280px]:border min-[1280px]:border-[#dfd8cc] min-[1280px]:shadow-lg`}>
        <button type="button" onClick={() => { setShowTabletMaterial(false); setPhonePanel(null); }} className="min-h-11 shrink-0 border-b border-[#e6dfd4] bg-white px-3 text-left text-xs font-bold text-[#244338] min-[1280px]:hidden">Close material list</button>
        <div className="min-h-0 min-w-0 px-3 pt-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#997851]">Closet camera</p>
          <p className="mt-1 text-[10px] leading-relaxed text-[#766f65]">The room map stays a small inset on the drawing so the closet keeps the space.</p>
        </div>
        <div role="group" aria-label="Closet camera" className="mt-2 grid grid-cols-3 gap-1 bg-[#fffdf9] px-3 pb-3">
          {([["angle", "Angle"], ["front", "Front"], ["overhead", "Overhead"]] as const).map(([id, label]) => <button key={id} type="button" aria-pressed={cameraView === id} onClick={() => { setCameraView(id); setSceneTab("3d"); fitCloset(); }} className={`min-h-11 min-w-0 rounded-md px-1 text-[11px] font-bold ${cameraView === id ? "bg-[#244338] text-white" : "border border-[#dfd8cc] bg-white text-[#244338]"}`}>{label}</button>)}
        </div>
        <div id="vendor-section-material" data-testid="vendor-reference-panel" className="border-t border-[#dfd8cc] p-3">
          <TabletMaterialDisclosure design={design} expanded={showTabletMaterial || phonePanel === "material"} onToggle={() => setShowTabletMaterial((open) => !open)} hiddenSkus={hiddenClosetSkus} />
        </div>
      </aside>
      </div>
      <nav aria-label="Closet Studio action strip" className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch border-t border-[#ded7cb] bg-[#fcfaf6]/95 px-1 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur min-[1280px]:hidden" data-testid="vendor-phone-action-strip">
        <button type="button" onClick={() => { setPartsPanelOpen(false); setShowTabletMaterial(false); setShowRoom(true); setPhonePanel(null); }} aria-label="Room settings" className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${showRoom ? "text-[#a16d3f]" : "text-[#3f4a43]"}`}><Ruler className="h-5 w-5" />Room</button>
        <button type="button" onClick={() => { setPartsPanelOpen(true); setDockView("tower"); setPhonePanel("tower"); setShowRoom(false); setShowTabletMaterial(false); scrollToSection("vendor-section-tower"); }} aria-label="Tower controls" className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${phonePanel === "tower" ? "text-[#a16d3f]" : "text-[#3f4a43]"}`}><Layers3 className="h-5 w-5" />Tower</button>
        <button type="button" onClick={() => { setPartsPanelOpen(true); setDockView("accessories"); setPhonePanel("parts"); setShowRoom(false); setShowTabletMaterial(false); scrollToSection("vendor-section-parts"); }} aria-label="Add closet parts" className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${phonePanel === "parts" ? "text-[#a16d3f]" : "text-[#3f4a43]"}`}><ShoppingBag className="h-5 w-5" />Parts</button>
        <button type="button" onClick={() => { setPhonePanel("material"); setShowRoom(false); setPartsPanelOpen(false); setShowTabletMaterial(true); scrollToSection("vendor-section-material"); }} aria-label="Material reference" className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${phonePanel === "material" ? "text-[#a16d3f]" : "text-[#3f4a43]"}`}><FileText className="h-5 w-5" />List</button>
      </nav>
    </div>
    <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
      <AlertDialogContent data-testid="vendor-delete-plan-dialog" className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete plan</AlertDialogTitle>
          <AlertDialogDescription>Delete this closet plan and start over? This can&apos;t be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="vendor-delete-plan-cancel">Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={deletePlan} data-testid="vendor-delete-plan-confirm" className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete plan</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
