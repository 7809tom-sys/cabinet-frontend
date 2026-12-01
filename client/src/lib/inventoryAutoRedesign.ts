/**
 * TEST ONLY (Nov 30 2026, Tom): when a SKU in the test line goes to 0, redesign
 * the plan automatically with in-stock SKUs only, keeping the layout valid.
 *
 * Nothing new is laid out here. Each out-of-stock cabinet is resolved with the
 * existing Designer/Auto-Design pieces, in this order:
 *   1. sink base  -> `applyAutomaticSinkBaseSubstitutions` (SBxx -> Bxx false front)
 *   2. same width -> the same-style one-for-one suggestion (`designInventoryFromStock`)
 *   3. rebalance  -> `suggestReadjustOptions` (slide the run within the jog limit,
 *                    or swap neighbors so the span keeps its width)
 *   4. split      -> the same-style two-cabinet combination suggestion
 *   5. rebuild    -> optional caller hook that reruns `runAutoDesignLayout`
 *                    with out-of-stock SKUs removed from the catalog
 * Anything still unresolved is reported, never forced.
 *
 * `checkLayout` is the validator the report uses: per wall and layer it lists
 * gaps and overlaps, compares them to the plan before the change, checks the
 * USCD door rule (two doors at 24" and up, one door at 21" and under), and
 * confirms corners, appliances and fillers survived.
 */
import {
  applyAutomaticSinkBaseSubstitutions,
  applyInventorySuggestion,
  designInventoryFromStock,
  type InventoryCatalogCandidate,
} from "./inventoryAlternatives";
import { suggestReadjustOptions } from "./stockPrompt";
import {
  cabinetPlacementCollisionDetail,
  cabinetWall,
  isCornerCabinet,
  isFillerItem,
  isSinkBaseCabinet,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallOpening,
} from "./design";
import type { StockStatusResult } from "./inventoryProvider";

export type AutoRedesignAction = "sink-swap" | "same-width" | "rebalance" | "split" | "rebuild" | "unresolved";

export type AutoRedesignStep = {
  uid: string;
  fromCode: string;
  action: AutoRedesignAction;
  toCodes: string[];
  message: string;
};

export type AutoRedesignResult = {
  placed: PlacedCabinet[];
  /** The plan after local repairs only, before any full rebuild. */
  localPlaced: PlacedCabinet[];
  steps: AutoRedesignStep[];
  outOfStockRemaining: string[];
};

type Input = {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  openings?: readonly WallOpening[];
  catalog: readonly InventoryCatalogCandidate[];
  stock: readonly StockStatusResult[];
  designStyleId: number | null;
  distributorId: number | null;
  makeUid?: () => string;
  /** Optional last resort: rebuild the whole plan without the out-of-stock codes. */
  rebuild?: (outOfStockCodes: readonly string[]) => PlacedCabinet[] | null;
};

function codesOf(placed: readonly PlacedCabinet[]): string {
  return placed.map((item) => `${item.uid}:${item.masterCode}`).join("|");
}

function outCodes(input: Input, placed: readonly PlacedCabinet[]) {
  return designInventoryFromStock({
    providerId: "vendor-api",
    placed,
    catalog: input.catalog,
    stock: input.stock,
    room: input.room,
    designStyleId: input.designStyleId,
    distributorId: input.distributorId,
    assumeUnlistedInStock: false,
  }).notices;
}

export function autoRedesignForStock(input: Input): AutoRedesignResult {
  let placed = [...input.placed];
  const steps: AutoRedesignStep[] = [];
  let counter = 0;
  const makeUid = input.makeUid ?? (() => `inv-auto-${++counter}`);

  const sink = applyAutomaticSinkBaseSubstitutions({
    placed,
    catalog: input.catalog,
    stock: input.stock,
    room: input.room,
    designStyleId: input.designStyleId,
    distributorId: input.distributorId,
    assumeUnlistedInStock: false,
  });
  for (const swap of sink.swaps) {
    steps.push({ uid: swap.uid, fromCode: swap.fromCode, action: "sink-swap", toCodes: [swap.toCode], message: swap.orderNote });
  }
  placed = sink.placed;

  const unresolved = new Set<string>();
  for (let guard = 0; guard < 24; guard += 1) {
    const notice = outCodes(input, placed).find((entry) => !unresolved.has(entry.uid));
    if (!notice) break;
    const before = codesOf(placed);
    const sameStyle = notice.suggestions.filter((suggestion) => suggestion.tier !== "cross-style");
    const exact = sameStyle.find((suggestion) => suggestion.kind === "single");
    if (exact && exact.kind === "single") {
      const swapped = applyInventorySuggestion({ placed, uid: notice.uid, suggestion: exact, room: input.room, designStyleId: input.designStyleId, makeUid });
      if (!swapped.unchanged) {
        placed = swapped.placed;
        steps.push({ uid: notice.uid, fromCode: notice.masterCode, action: "same-width", toCodes: [exact.candidate.masterCode], message: swapped.message });
        continue;
      }
    }
    const target = placed.find((item) => item.uid === notice.uid);
    // Owner rule (docs/inventory-integration.md): a corner, sink base, filler or
    // panel is never split or rebalanced into other cabinets.
    const fixedKind = target != null && (
      isSinkBaseCabinet(target) ||
      isFillerItem(target) ||
      isCornerCabinet(target.masterCode, target.description ?? undefined, target.cornerType ?? null)
    );
    const sameHeight = (item: PlacedCabinet) => target == null || Math.abs(Number(item.height) - Number(target.height)) <= 0.5;
    const readjust = fixedKind ? undefined : suggestReadjustOptions({
      placed,
      uid: notice.uid,
      room: input.room,
      openings: input.openings ?? [],
      catalog: input.catalog,
      stock: input.stock,
      designStyleId: input.designStyleId,
      distributorId: input.distributorId,
      assumeUnlistedInStock: false,
    }).find((option) => option.placed
      .filter((item) => !placed.some((p) => p.uid === item.uid && p.masterCode === item.masterCode))
      .filter((item) => item.placement === target?.placement && !isFillerItem(item))
      .every(sameHeight) && !outCodes(input, option.placed).some((entry) => entry.uid !== notice.uid && !placed.some((p) => p.uid === entry.uid && p.masterCode === entry.masterCode)));
    if (readjust && codesOf(readjust.placed) !== before) {
      const beforeUids = new Set(placed.map((item) => item.uid));
      const added = readjust.placed.filter((item) => !beforeUids.has(item.uid) || placed.find((p) => p.uid === item.uid)?.masterCode !== item.masterCode);
      placed = readjust.placed;
      steps.push({ uid: notice.uid, fromCode: notice.masterCode, action: "rebalance", toCodes: added.map((item) => item.masterCode), message: `${readjust.label}: ${readjust.detail}` });
      continue;
    }
    const combo = fixedKind ? undefined : sameStyle.find((suggestion) => suggestion.kind === "combination");
    if (combo && combo.kind === "combination") {
      const swapped = applyInventorySuggestion({ placed, uid: notice.uid, suggestion: combo, room: input.room, designStyleId: input.designStyleId, makeUid });
      if (!swapped.unchanged) {
        placed = swapped.placed;
        steps.push({ uid: notice.uid, fromCode: notice.masterCode, action: "split", toCodes: combo.candidates.map((c) => c.masterCode), message: swapped.message });
        continue;
      }
    }
    unresolved.add(notice.uid);
    steps.push({ uid: notice.uid, fromCode: notice.masterCode, action: "unresolved", toCodes: [], message: "No in-stock same-line substitute, rebalance, or split fits this opening." });
  }

  const localPlaced = placed;
  if (unresolved.size > 0 && input.rebuild) {
    const codes = [...new Set(outCodes(input, placed).map((notice) => notice.masterCode))];
    const rebuilt = input.rebuild(codes);
    if (rebuilt) {
      steps.push({ uid: "*", fromCode: codes.join(","), action: "rebuild", toCodes: [], message: "Plan rebuilt by Auto-Design with the out-of-stock codes removed from the catalog." });
      placed = rebuilt;
    }
  }

  return {
    placed,
    localPlaced,
    steps,
    outOfStockRemaining: outCodes(input, placed).map((notice) => `${notice.uid}:${notice.masterCode}`),
  };
}

// ---------------------------------------------------------------- validation

export type LayoutIssue = { wall: string; layer: "base" | "wall"; kind: "gap" | "overlap"; at: number; size: number; between: string };

export type LayoutCheck = {
  runs: Array<{ wall: string; layer: "base" | "wall"; start: number; end: number; pieces: string[] }>;
  issues: LayoutIssue[];
  newIssues: LayoutIssue[];
  /** Runs whose start or end moved, or that disappeared/appeared, vs the plan before. */
  extentChanges: string[];
  collisions: string[];
  baselineCollisions: string[];
  doorRuleViolations: string[];
  cornersBefore: string[];
  cornersAfter: string[];
  appliancesMoved: string[];
  fillersBefore: number;
  fillersAfter: number;
  ok: boolean;
};

function layerOf(item: PlacedCabinet): "base" | "wall" | null {
  if (item.placement === "wall") return "wall";
  if (item.placement === "appliance") return /^(MW|HOOD)/i.test(item.masterCode) ? "wall" : "base";
  if (item.placement === "base") return "base";
  return null;
}

function runsOf(placed: readonly PlacedCabinet[], room: RoomData) {
  const groups = new Map<string, Array<{ item: PlacedCabinet; start: number; end: number }>>();
  for (const item of placed) {
    const layer = layerOf(item);
    const wall = cabinetWall(item, room);
    if (!layer || !wall) continue;
    const start = wallRunOffset(item, wall, room);
    const key = `${wall}|${layer}`;
    const list = groups.get(key) ?? [];
    list.push({ item, start, end: start + wallRunSpan(item, wall, room) });
    groups.set(key, list);
  }
  return groups;
}

function issuesOf(placed: readonly PlacedCabinet[], room: RoomData): { runs: LayoutCheck["runs"]; issues: LayoutIssue[] } {
  const runs: LayoutCheck["runs"] = [];
  const issues: LayoutIssue[] = [];
  for (const [key, list] of runsOf(placed, room)) {
    const [wall, layer] = key.split("|") as [string, "base" | "wall"];
    // An over-range microwave sits inside the bridge's span; it is not a run piece.
    const pieces = list.filter((entry) => !(layer === "wall" && entry.item.placement === "appliance")).sort((a, b) => a.start - b.start);
    for (let i = 1; i < pieces.length; i += 1) {
      const prev = pieces[i - 1]!;
      const next = pieces[i]!;
      const delta = Math.round((next.start - prev.end) * 1000) / 1000;
      const between = `${prev.item.masterCode} | ${next.item.masterCode}`;
      if (delta > 1 / 16) issues.push({ wall, layer, kind: "gap", at: prev.end, size: delta, between });
      if (delta < -1 / 16) issues.push({ wall, layer, kind: "overlap", at: next.start, size: -delta, between });
    }
    runs.push({
      wall,
      layer,
      start: pieces[0]?.start ?? 0,
      end: Math.max(...pieces.map((entry) => entry.end)),
      pieces: pieces.map((entry) => `${entry.item.masterCode}@${Math.round(entry.start * 8) / 8}(${entry.item.width})`),
    });
  }
  return { runs, issues };
}

function isDoorCabinet(item: PlacedCabinet): boolean {
  if (item.placement !== "base" && item.placement !== "wall") return false;
  if (isFillerItem(item) || isCornerCabinet(item.masterCode, item.description ?? undefined, item.cornerType ?? null)) return false;
  const code = item.masterCode.toUpperCase();
  if (/^\d?V?DB|^DB|^2DB|^3DB|DKD|BMC|^BT/.test(code)) return false;
  if (item.fieldModificationNote && /false front/i.test(item.fieldModificationNote)) return true;
  return /^(B|SB|W|FSB|LSB)/.test(code);
}

export function doorRuleViolations(placed: readonly PlacedCabinet[]): string[] {
  const out: string[] = [];
  for (const item of placed) {
    if (!isDoorCabinet(item)) continue;
    const doors = item.numberOfDoors;
    if (doors == null) continue;
    const width = Number(item.width);
    if (width >= 24 - 0.01 && doors < 2) out.push(`${item.masterCode} (${width}" has ${doors} door; 24" and up needs 2)`);
    if (width <= 21 + 0.01 && doors > 1) out.push(`${item.masterCode} (${width}" has ${doors} doors; 21" and under needs 1)`);
  }
  return out;
}

export function checkLayout(before: readonly PlacedCabinet[], after: readonly PlacedCabinet[], room: RoomData): LayoutCheck {
  const base = issuesOf(before, room);
  const now = issuesOf(after, room);
  const sig = (issue: LayoutIssue) => `${issue.wall}|${issue.layer}|${issue.kind}|${Math.round(issue.at * 8)}|${Math.round(issue.size * 8)}`;
  const baseline = new Set(base.issues.map(sig));
  const collisionsOf = (list: readonly PlacedCabinet[]) => {
    const found: string[] = [];
    for (const item of list) {
      const detail = cabinetPlacementCollisionDetail(item, list.filter((other) => other.uid !== item.uid), room) as unknown;
      if (!detail) continue;
      const other = (detail as { other?: PlacedCabinet; with?: PlacedCabinet }).other ?? (detail as { with?: PlacedCabinet }).with;
      found.push(`${item.masterCode} x ${other?.masterCode ?? (typeof detail === "string" ? detail : "?")}`);
    }
    return found;
  };
  const baselineCollisions = new Set(collisionsOf(before));
  const allCollisions = collisionsOf(after);
  const collisions = allCollisions.filter((entry) => !baselineCollisions.has(entry));
  const corner = (list: readonly PlacedCabinet[]) => list
    .filter((item) => isCornerCabinet(item.masterCode, item.description ?? undefined, item.cornerType ?? null))
    .map((item) => `${item.masterCode}@${cabinetWall(item, room)}`);
  const appliancesMoved = before
    .filter((item) => item.placement === "appliance")
    .filter((item) => {
      const match = after.find((other) => other.uid === item.uid);
      return !match || Math.abs((match.x ?? 0) - (item.x ?? 0)) > 0.05 || Math.abs((match.y ?? 0) - (item.y ?? 0)) > 0.05;
    })
    .map((item) => item.masterCode);
  const fillers = (list: readonly PlacedCabinet[]) => list.filter((item) => isFillerItem(item)).length;
  const newIssues = now.issues.filter((issue) => !baseline.has(sig(issue)));
  const extentChanges: string[] = [];
  for (const run of base.runs) {
    const match = now.runs.find((other) => other.wall === run.wall && other.layer === run.layer);
    if (!match) extentChanges.push(`${run.wall} ${run.layer} run is gone (was ${run.start}-${run.end})`);
    else if (Math.abs(match.start - run.start) > 1 / 16 || Math.abs(match.end - run.end) > 1 / 16) {
      extentChanges.push(`${run.wall} ${run.layer} run ${run.start}-${run.end} -> ${match.start}-${match.end}`);
    }
  }
  const cornersBefore = corner(before);
  const cornersAfter = corner(after);
  const doorRule = doorRuleViolations(after);
  const sinkBefore = before.filter((item) => isSinkBaseCabinet(item)).length;
  void sinkBefore;
  return {
    runs: now.runs,
    issues: now.issues,
    newIssues,
    extentChanges,
    collisions,
    baselineCollisions: [...baselineCollisions],
    doorRuleViolations: doorRule,
    cornersBefore,
    cornersAfter,
    appliancesMoved,
    fillersBefore: fillers(before),
    fillersAfter: fillers(after),
    ok: newIssues.length === 0 && extentChanges.length === 0 && collisions.length === 0 && doorRule.length === 0 && appliancesMoved.length === 0 && cornersAfter.length >= cornersBefore.length,
  };
}
