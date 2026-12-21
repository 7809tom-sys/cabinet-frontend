/**
 * Tom, voice, Dec 21 2026 (Glace Cinder L): "There's about three inches gap between the sink and the
 * refrigerator. You gotta have like a filler sitting there or something. Like a, well first a panel."
 *
 * Backstop after the refrigerator-panel passes. Where a base filler stands between a base cabinet (the sink
 * base, say) and the OUTSIDE of a refrigerator end panel, the upper run gets the matching upper filler over
 * it, so the wall cabinets line up with the bases and no blank strip is left beside the panel. The Dec 10
 * upper-match pass only copies base fillers up to seam_filler_max_in (3"), so a 3 3/4" or wider strip beside
 * the panel stayed open above. Nothing is moved; the 1/2" clearance between the panel and the refrigerator
 * is on the inside of the panel and is never touched. The strip is closed even when no wall cabinet
 * stands on its far side (for example a window over the sink).
 */
import { isBridgeAreaFiller } from "./bridgeHalfInchFillers";
import { catalogFillerForGap, fittedCatalogFillerDescription, type CatalogFillerCandidate } from "./catalogFiller";
import {
  STD,
  appendCollisionFreePlacements,
  cabinetWall,
  clampFillerExtensionIn,
  isFillerItem,
  isPanelItem,
  isRefrigerator,
  isRefrigeratorEndPanel,
  wallPlacementAt,
  wallRunOffset,
  wallRunSpan,
  type PlacedCabinet,
  type RoomData,
  type WallSide,
} from "./design";

const TOL = 0.06;
export const FRIDGE_PANEL_UPPER_MATCH_GROUP = "fridge-panel-upper-match";

type Span = { item: PlacedCabinet; start: number; end: number };

const num = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};
const band = (item: PlacedCabinet) => {
  const bottom = Number(item.mountBottom) || 0;
  return { bottom, top: bottom + num(item.height, 0) };
};

function isPlainUpper(item: PlacedCabinet): boolean {
  if (item.placement !== "wall" || isFillerItem(item) || isPanelItem(item)) return false;
  if (item.refrigeratorAssemblyId || item.refrigeratorAssemblyRole) return false;
  return num(item.width, 0) > 0;
}

export function matchUpperFillersBesideFridgePanels(input: {
  placed: PlacedCabinet[];
  room: RoomData;
  fillers: readonly CatalogFillerCandidate[];
  makeUid: () => string;
  styleId: number | null;
}): { placed: PlacedCabinet[]; notes: string[]; added: PlacedCabinet[] } {
  const { room } = input;
  let placed = [...input.placed];
  const notes: string[] = [];
  const added: PlacedCabinet[] = [];
  const panels = placed.filter((item) => isRefrigeratorEndPanel(item) && !isFillerItem(item) && !item.islandFace);
  for (const panel of panels) {
    const wall = cabinetWall(panel, room);
    if (!wall) continue;
    const spans = (): Span[] => placed
      .filter((item) => !item.islandFace && cabinetWall(item, room) === wall)
      .map((item) => { const start = wallRunOffset(item, wall, room); return { item, start, end: start + wallRunSpan(item, wall, room) }; });
    const all = spans();
    const mine = all.find((entry) => entry.item.uid === panel.uid);
    if (!mine) continue;
    const center = (mine.start + mine.end) / 2;
    const fridges = all.filter((entry) => isRefrigerator(entry.item) && !isFillerItem(entry.item));
    if (!fridges.length) continue;
    const fridge = fridges.sort((a, b) => Math.abs((a.start + a.end) / 2 - center) - Math.abs((b.start + b.end) / 2 - center))[0]!;
    // Outward: away from the refrigerator.
    const outward: 1 | -1 = (fridge.start + fridge.end) / 2 < center ? 1 : -1;
    const outerEdge = outward === 1 ? mine.end : mine.start;
    // The base filler just outside the panel.
    const baseFiller = all.find((entry) => isFillerItem(entry.item) && entry.item.placement === "base" && !isBridgeAreaFiller(entry.item)
      && (outward === 1 ? Math.abs(entry.start - outerEdge) <= TOL : Math.abs(entry.end - outerEdge) <= TOL));
    if (!baseFiller) continue;
    const farEdge = outward === 1 ? baseFiller.end : baseFiller.start;
    // A base cabinet (sink base, dishwasher, plain base) on the filler's far side: the seam Tom named.
    const baseNeighbour = all.find((entry) => entry.item.uid !== baseFiller.item.uid && !isFillerItem(entry.item) && !isRefrigeratorEndPanel(entry.item)
      && (entry.item.placement === "base" || (entry.item.placement === "appliance" && /^DW/i.test(entry.item.masterCode ?? "")))
      && (outward === 1 ? Math.abs(entry.start - farEdge) <= TOL : Math.abs(entry.end - farEdge) <= TOL));
    if (!baseNeighbour) continue;
    const from = Math.min(baseFiller.start, baseFiller.end);
    const to = Math.max(baseFiller.start, baseFiller.end);
    const width = Math.round((to - from) * 1000) / 1000;
    if (width < 0.125) continue;
    // Upper band pieces on this wall.
    const uppers = all.filter((entry) => entry.item.placement === "wall" && isPlainUpper(entry.item));
    if (!uppers.length) continue;
    const source = uppers.slice().sort((a, b) => num(b.item.height, 0) - num(a.item.height, 0))[0]!;
    const height = num(source.item.height, STD.WALL_HEIGHT);
    const mountBottom = Number(source.item.mountBottom ?? STD.WALL_MOUNT_BOTTOM) || STD.WALL_MOUNT_BOTTOM;
    const top = mountBottom + height;
    const inBand = (entry: Span) => {
      if (entry.item.placement === "base") return false;
      if (entry.item.placement === "appliance" && !isRefrigerator(entry.item)) return band(entry.item).top > mountBottom + TOL && !/^(MW-|HOOD-)/i.test(entry.item.masterCode ?? "");
      const vertical = band(entry.item);
      return vertical.bottom < top - TOL && vertical.top > mountBottom + TOL;
    };
    const bandPieces = all.filter((entry) => entry.item.uid !== baseFiller.item.uid && inBand(entry));
    // Already covered above the base filler: nothing to do.
    if (bandPieces.some((entry) => Math.min(to, entry.end) - Math.max(from, entry.start) > TOL)) continue;
    // The far side of the strip must be bounded by a wall cabinet (or a filler) so the strip is a seam, not a window or open stretch.
    // A wall cabinet on this wall means the upper run exists; the strip over the base filler is closed even when
    // the wall cabinet above the sink is missing (window), so no blank strip stands beside the panel.
    const stock = catalogFillerForGap(input.fillers, width, "wall");
    if (!stock) {
      notes.push(`The ${width}" upper strip beside the ${panel.masterCode} panel was left open: this line has no wall filler to cut.`);
      continue;
    }
    const depth = clampFillerExtensionIn(num(source.item.depth, STD.WALL_DEPTH), "wall");
    const spot = wallPlacementAt(from, width, depth, wall as WallSide, room);
    if (!spot) continue;
    const piece = {
      uid: input.makeUid(),
      cabinetId: stock.id,
      masterCode: stock.masterCode,
      description: fittedCatalogFillerDescription(stock, width),
      category: stock.category ?? "Filler",
      subCategory: stock.subCategory ?? "Filler",
      placement: "wall",
      ...spot,
      width,
      depth,
      height,
      mountBottom,
      styleId: input.styleId,
      numberOfDoors: 0,
      numberOfDrawers: 0,
      catalogImageUrl: stock.catalogImageUrl ?? null,
      fillerPieceGroupId: `${FRIDGE_PANEL_UPPER_MATCH_GROUP}-${baseFiller.item.uid}`,
      fillerBillingRole: "primary",
      fillerTotalWidth: width,
      fillerForCabinetUid: baseFiller.item.uid,
    } as PlacedCabinet;
    const accepted = appendCollisionFreePlacements(placed, [piece], room);
    if (accepted.rejected.length > 0) continue;
    placed = accepted.placed;
    added.push(piece);
    notes.push(`${stock.masterCode} cut to ${width}" closes the upper run beside the ${panel.masterCode} refrigerator panel, over the ${baseFiller.item.masterCode} base filler between ${baseNeighbour.item.masterCode} and the panel (Tom, Dec 21 2026).`);
  }
  return { placed, notes, added };
}
