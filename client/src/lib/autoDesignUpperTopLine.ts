/**
 * Tom, Dec 8 2026, 8:06 PM ET (t1174u): "the height of the wall cabinet is irrelevant, should match the heights of
 * the wall cabinets, also the bridge cabinets should follow this rule."
 *
 * Every upper in a run shares the run's top line. The widen passes already pick the width first and take the run's
 * height (autoDesignUpperBesideBridge / autoDesignUpperFillerMatch, real SKUs at the run height only). This pass is
 * the bridge half. A range bridge keeps its paired height (the hood or OTR microwave physically sits under it: the
 * 12/30, 18/36, 24/42 pairing in HANDOFF.md) AND stays on the fixed 72 in datum (Tom, Nov 15 2026; owner hood bottom
 * 54). Its top is checked against the run's top line: within 1/2 in (84 vs 84 1/4 on a frameless 30 1/4 run) it is
 * kept and noted for Tom; past 1/2 in it is a "bridge-top-line-off" finding. Nothing is moved: either move would break
 * the datum rule or open a gap over the appliance, so it is Tom's call.
 *
 * Not handled here, kept as is and reported for Tom: the refrigerator cap (its end panels are cut to the cap's top),
 * and a full-height bridge (it would collide with the hood or microwave below it).
 */
import { spanOnWall } from "./autoDesignSlideRunsToCorner";
import type { DesignerReviewFinding } from "./designerReviewFindings";
import {
  cabinetWall, isCornerCabinet, isFillerItem, isPanelItem, isRefrigerator, type PlacedCabinet, type RoomData,
} from "./design";

const EPS = 0.06;
const top = (p: PlacedCabinet): number => (Number(p.mountBottom) || 0) + (Number(p.height) || 0);
const bottom = (p: PlacedCabinet): number => Number(p.mountBottom) || 0;

function isFridgeBay(p: PlacedCabinet): boolean {
  return isRefrigerator(p) || Boolean(p.refrigeratorAssemblyId || p.refrigeratorAssemblyRole);
}

export function alignBridgeTopLines(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  wallIds: readonly string[];
  /** The run's upper height (30.25 for a frameless 30 in class). Null = no uppers. */
  heightIn: number | null;
  wallLabelOf?: (wallId: string) => string | null | undefined;
}): { placed: PlacedCabinet[]; notes: string[]; findings: DesignerReviewFinding[] } {
  const notes: string[] = [];
  const findings: DesignerReviewFinding[] = [];
  const working = [...input.placed];
  const height = input.heightIn;
  if (height == null) return { placed: working, notes, findings };
  const { room } = input;
  for (const wallId of input.wallIds) {
    const label = input.wallLabelOf?.(wallId) ?? wallId;
    const onWall = working.filter((p) => cabinetWall(p, room) === wallId);
    const plain = onWall.filter((p) => p.placement === "wall" && !isPanelItem(p) && !isFillerItem(p) && !isFridgeBay(p)
      && !p.glassDoor && !isCornerCabinet(p.masterCode, p.description, p.cornerType) && Math.abs((Number(p.height) || 0) - height) <= 0.5);
    if (!plain.length) continue;
    // The run's top line: the most common top of its full-height uppers.
    const tally = new Map<number, number>();
    for (const p of plain) { const key = Math.round(top(p) * 100) / 100; tally.set(key, (tally.get(key) ?? 0) + 1); }
    const line = Array.from(tally.entries()).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]![0];
    const bridges = onWall.filter((p) => p.placement === "wall" && !isPanelItem(p) && !isFillerItem(p) && !isFridgeBay(p) && !p.glassDoor
      && (p.overRangeMicrowaveBridge === true || (Number(p.height) || 0) < height - 0.5));
    for (const bridge of bridges) {
      const span = spanOnWall(bridge, wallId, room);
      if (!span) continue;
      // Only a bridge with an appliance (hood, OTR microwave, range) under it: a short box elsewhere is not a bridge.
      const under = onWall.filter((p) => p.placement === "appliance" && (() => {
        const s = spanOnWall(p, wallId, room);
        return s != null && s.start < span.end - EPS && s.end > span.start + EPS;
      })());
      if (!under.length && bridge.overRangeMicrowaveBridge !== true) continue;
      const delta = line - top(bridge);
      if (Math.abs(delta) <= 0.02) continue;
      // Tom, Nov 15 2026: the bridge hangs from the fixed 72 in datum (the hood's top: owner rule, hood bottom 54; the
      // OTR microwave pairing 12/30, 18/36, 24/42), and its top meets the run's line within 1/2 in. Moving it off the
      // datum would open a gap over the hood or microwave, or break the datum rule, so it is not guessed at: within
      // 1/2 in it stays (a note names the 72 in datum vs the Dec 8 top-line rule for Tom); past 1/2 in it is a finding.
      if (Math.abs(delta) <= 0.5 + 1e-6) {
        notes.push(`${bridge.masterCode} on ${label}: tops out ${Math.round(top(bridge) * 100) / 100}" vs the run's ${line}" line; it stays on the 72" bridge datum${under.some((p) => (Number(p.mountBottom) || 0) > 30 && Math.abs(top(p) - bottom(bridge)) <= 0.1) ? " flush over the appliance under it" : ""} (Tom's Nov 15 datum vs the Dec 8 top-line rule, for Tom's call).`);
        continue;
      }
      findings.push({
        ruleId: "uppers-match-bases", code: "bridge-top-line-off", severity: "warning",
        title: `${bridge.masterCode} top is ${Math.round(Math.abs(delta) * 100) / 100}" off the run's top line on ${label}`,
        detail: `The bridge over the appliance tops out at ${Math.round(top(bridge) * 100) / 100}" while the run's wall cabinets top out at ${line}". It was left as built for Tom's call: moving it would take it off the 72" bridge datum or open a gap over the hood or microwave under it.`,
        cabinetUid: bridge.uid, cabinetCode: bridge.masterCode,
      } as DesignerReviewFinding);
    }
  }
  return { placed: working, notes, findings };
}
