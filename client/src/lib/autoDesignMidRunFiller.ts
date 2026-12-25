/**
 * AD-89 (Tom, Dec 24 2026): no leftover filler sits mid-run between two standard base cabinets.
 *
 * Late passes (the refrigerator panel seat, the range guard) can leave a loose base filler between two
 * plain bases, e.g. B30 | 1 1/4" filler | B12 | 1/2" filler | refrigerator panel. The filler belongs at the
 * end of that run: beside the refrigerator panel, the corner or the wall end. This pass slides the plain
 * bases between the filler and that end over by the filler width, so the bases butt and the filler lands
 * at the end, merged with a filler already there when the two together stay within 6". The upper row
 * follows: plain uppers over the slid bases move with them, and an upper filler over the old spot moves
 * to the filler's new spot. Nothing moves beside a range, and a sink base, corner, appliance or tall
 * cabinet is never crossed.
 */
import {
  COLLISION_EPSILON_IN,
  cabinetWall,
  isCornerCabinet,
  isFillerItem,
  isPanelItem,
  isRangeOrOven,
  isRefrigerator,
  isRefrigeratorEndPanel,
  isSinkBaseCabinet,
  wallPlacementAt,
  wallRunFrame,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";

const TOUCH_IN = 0.06;
const MERGE_MAX_IN = 6;

type Span = { item: PlacedCabinet; start: number; end: number };

function isPlainBase(item: PlacedCabinet): boolean {
  return item.placement === "base" && !isFillerItem(item) && !isPanelItem(item) && !isSinkBaseCabinet(item)
    && !isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)
    && /^(?:\d?DB|B|BT)\d/i.test(String(item.masterCode ?? "").replace(/[^A-Z0-9]/gi, ""));
}

function isBaseFiller(item: PlacedCabinet): boolean {
  return item.placement === "base" && isFillerItem(item) && !isPanelItem(item)
    && !item.refrigeratorAssemblyRole && !item.fillerForCabinetUid;
}

function isEndStop(item: PlacedCabinet): boolean {
  return isRefrigerator(item) || isRefrigeratorEndPanel(item) || item.placement === "tall"
    || isCornerCabinet(item.masterCode, item.description, item.cornerType ?? null)
    || (item.placement === "base" && isPanelItem(item));
}

function isRange(item: PlacedCabinet): boolean {
  return item.placement === "appliance" && isRangeOrOven(item.masterCode, item.description);
}

export function moveMidRunBaseFillersToRunEnd(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  wallIds: readonly string[];
}): { placed: PlacedCabinet[]; notes: string[]; changed: boolean } {
  const { room } = input;
  let working = [...input.placed];
  // Angled-wall rooms close their 45 degree corners with mitered filler pairs; sliding bases there
  // would push into those pairs, so this pass leaves such a plan alone.
  if (working.some((item) => item.fillerTransitionKind === "front-miter-pair" || item.fillerTransitionKind === "angled-wedge")) {
    return { placed: working, notes: [], changed: false };
  }
  const notes: string[] = [];
  let changed = false;
  for (const wall of input.wallIds) {
    if (!wallRunFrame(wall, room)) continue;
    for (let guard = 0; guard < 8; guard += 1) {
      const spanOf = (item: PlacedCabinet): Span => {
        const start = wallRunOffset(item, wall, room);
        return { item, start, end: start + wallRunSpan(item, wall, room) };
      };
      const onWall = working.filter((item) => (item.wallId ?? cabinetWall(item, room)) === wall || cabinetWall(item, room) === wall);
      const baseRow = onWall
        .filter((item) => item.placement === "base" || item.placement === "appliance" || item.placement === "tall" || isRefrigeratorEndPanel(item))
        .map(spanOf)
        .filter((s) => s.end - s.start > COLLISION_EPSILON_IN)
        .sort((a, b) => a.start - b.start || a.end - b.end);
      let moved = false;
      for (let i = 1; i < baseRow.length - 1 && !moved; i += 1) {
        const filler = baseRow[i]!;
        if (!isBaseFiller(filler.item)) continue;
        const left = baseRow[i - 1]!;
        const right = baseRow[i + 1]!;
        if (!isPlainBase(left.item) || !isPlainBase(right.item)) continue;
        if (Math.abs(left.end - filler.start) > TOUCH_IN || Math.abs(right.start - filler.end) > TOUCH_IN) continue;
        const width = filler.end - filler.start;
        if (width < 0.5 - COLLISION_EPSILON_IN) continue;
        // Walk each way through plain bases (and loose fillers) to the run end.
        type End = { dir: -1 | 1; index: number; between: Span[]; stop: Span | null; score: number };
        const walk = (dir: -1 | 1): End | null => {
          const between: Span[] = [];
          let j = dir === 1 ? i + 1 : i - 1;
          while (j >= 0 && j < baseRow.length) {
            const cur = baseRow[j]!;
            const prev = baseRow[j - dir]!;
            const touching = dir === 1 ? Math.abs(cur.start - prev.end) <= TOUCH_IN : Math.abs(prev.start - cur.end) <= TOUCH_IN;
            if (!touching) return { dir, index: j, between, stop: null, score: 2 };
            if (isPlainBase(cur.item)) { between.push(cur); j += dir; continue; }
            if (isRange(cur.item)) return null;
            if (isBaseFiller(cur.item) || (cur.item.placement === "base" && isFillerItem(cur.item))) {
              // A filler already at the end: merge into it when the neighbour past it is the end stop.
              const next = baseRow[j + dir];
              if (next && isPlainBase(next.item)) return null; // another mid filler; handled on its own
              return { dir, index: j, between, stop: cur, score: 0 };
            }
            if (isEndStop(cur.item)) return { dir, index: j, between, stop: cur, score: 0 };
            return null;
          }
          return { dir, index: j, between, stop: null, score: 3 };
        };
        const ends = [walk(1), walk(-1)].filter((e): e is End => e != null && e.between.length > 0);
        if (!ends.length) continue;
        ends.sort((a, b) => a.score - b.score || a.between.length - b.between.length);
        const target = ends[0]!;
        if (target.score >= 3) continue; // open run end: leave it for the exposed-end rules
        const shift = -target.dir * width; // bases slide toward the filler's old spot
        const slide = (item: PlacedCabinet, delta: number, spanIn: number): PlacedCabinet => ({
          ...item,
          ...wallPlacementAt(wallRunOffset(item, wall, room) + delta, spanIn, Number(item.depth) || 24, wall as WallSide, room),
        });
        const movingBases = new Set(target.between.map((s) => s.item.uid));
        const baseSpanStart = Math.min(...target.between.map((s) => s.start));
        const baseSpanEnd = Math.max(...target.between.map((s) => s.end));
        // Where the filler lands.
        let newStart: number;
        let merge: Span | null = null;
        if (target.dir === 1) {
          const edge = target.stop ? target.stop.start : baseSpanEnd;
          newStart = edge - width;
          if (target.stop && isFillerItem(target.stop.item)) merge = target.stop;
        } else {
          const edge = target.stop ? target.stop.end : baseSpanStart;
          newStart = edge;
          if (target.stop && isFillerItem(target.stop.item)) merge = target.stop;
        }
        if (merge && (merge.end - merge.start) + width > MERGE_MAX_IN + COLLISION_EPSILON_IN) continue;
        const upperRow = onWall.filter((item) => item.placement === "wall").map(spanOf);
        const upperMoves = new Set(upperRow.filter((s) => !isFillerItem(s.item) && s.start >= baseSpanStart - TOUCH_IN && s.end <= baseSpanEnd + TOUCH_IN
          && /^W\d/i.test(s.item.masterCode.replace(/[^A-Z0-9]/gi, "")) && !isCornerCabinet(s.item.masterCode, s.item.description, s.item.cornerType ?? null)).map((s) => s.item.uid));
        const upperFiller = upperRow.find((s) => isFillerItem(s.item) && Math.abs(s.start - filler.start) <= TOUCH_IN && Math.abs(s.end - filler.end) <= TOUCH_IN);
        const upperMerge = merge ? upperRow.find((s) => isFillerItem(s.item) && Math.abs(s.start - merge!.start) <= TOUCH_IN && Math.abs(s.end - merge!.end) <= TOUCH_IN) : undefined;
        const drop = new Set<string>();
        working = working.flatMap((item) => {
          if (movingBases.has(item.uid) || upperMoves.has(item.uid)) return [slide(item, shift, wallRunSpan(item, wall, room))];
          if (item.uid === filler.item.uid || (upperFiller && item.uid === upperFiller.item.uid)) {
            if (merge && ((item.uid === filler.item.uid) || upperMerge)) {
              if (item.uid !== filler.item.uid && !upperMerge) return [item];
              drop.add(item.uid);
              return [];
            }
            return [slide(item, newStart - filler.start, width)];
          }
          if (merge && item.uid === merge.item.uid) {
            const merged = (merge.end - merge.start) + width;
            const start = target.dir === 1 ? merge.end - merged : merge.start;
            return [{ ...slide(item, start - merge.start, merged), width: merged, fillerTotalWidth: merged } as PlacedCabinet];
          }
          if (merge && upperMerge && item.uid === upperMerge.item.uid) {
            const merged = (upperMerge.end - upperMerge.start) + width;
            const start = target.dir === 1 ? upperMerge.end - merged : upperMerge.start;
            return [{ ...slide(item, start - upperMerge.start, merged), width: merged, fillerTotalWidth: merged } as PlacedCabinet];
          }
          return [item];
        });
        changed = true;
        moved = true;
        notes.push(`The ${Math.round(width * 100) / 100}\u2033 base filler between ${left.item.masterCode} and ${right.item.masterCode} on ${wall} moved to the end of the run beside ${target.stop ? target.stop.item.masterCode : "the run end"}, so the bases butt with no filler mid-run (Tom, Dec 24 2026).`);
      }
      if (!moved) break;
    }
  }
  return { placed: working, notes, changed };
}
