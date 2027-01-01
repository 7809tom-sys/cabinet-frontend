/**
 * Owner rule: a dishwasher that ends a run, or a run that turns at an angle
 * (such as 45°) on the dishwasher, carries a dishwasher panel.
 *
 * The piece is the real DWR dishwasher return panel — a panel item, never an
 * accessory and never a cabinet box. It is placed at the dishwasher's open end
 * so the run is finished exactly the way a base cabinet end is:
 *
 *   • end of run — the DWR closes the run beside the dishwasher instead of
 *     leaving the appliance side open or trying to cover it with a 3/4" skin.
 *     Its run span is counter-bearing, so the continuous top runs over it and
 *     stops at the finished end of the run, exactly as it would past a cabinet.
 *   • 45° turn — the DWR fills the fitted corner slot at the dishwasher's end,
 *     inside the mandatory 11" hold. That pocket is already closed at counter
 *     height by the measured-wall miter and its corner infill, so the top runs
 *     continuously over the angled dishwasher and the panel from one cabinet to
 *     the next, with one real mitered seam and no gap or break.
 *
 * One panel per dishwasher end, keyed to the dishwasher, so a sync is
 * idempotent. A line that sells no dishwasher panel is reported as a
 * design-check warning; no SKU, price, or zero-dollar line is ever invented.
 *
 * A 90° corner is a flush corner already closed by the adjoining run, so a
 * dishwasher seated at one only gets this panel when its side is truly open.
 *
 * Tom (voice, Dec 16, 2026): "a dishwasher panel goes on the exposed side of a
 * dishwasher, even if it's on a 45 degree angle", and the panel is treated as a
 * cabinet, so the countertop runs over it. Three things keep that true here:
 *   - a corner on ANOTHER run only closes this side when the dishwasher sits in
 *     that corner (a dishwasher 60" out is not hidden by it);
 *   - a filler between the dishwasher and open floor never hides the side, so
 *     the panel goes beyond the filler (a filler never faces nothing);
 *   - a dishwasher on an island seats its panel on the island face.
 * An end that cannot take its panel raises a visible warning; none is skipped
 * silently.
 *
 * A side is closed when it meets a base, a tall cabinet (pantry, oven or
 * utility), a refrigerator or refrigerator panel, a filler, or the wall,
 * within the gap one filler can cover. Only a side with nothing there is open.
 *
 * Pricing (Tom, Jan 1 2027: "this is new construction, why the opening by the
 * dishwasher"): a panel is priced when its own code has a price, or when an
 * approved alias of it does (BEP(DWR)3 sells as DWR3 on some lines). Aliases
 * come from the same two-way code equivalence groups the price lookup uses
 * (`shared/codeEquivalence.ts`, built from `sku_master_aliases`); the server
 * price lookup already answers a placed code through that group. And a sync
 * never takes away a panel the layout already placed at an end that still needs
 * one unless it puts a priced panel in the same spot: with no price yet, the
 * placed panel stays (and the missing price is reported), so no open spot is
 * ever left beside the dishwasher. Nothing is priced at $0 or invented.
 */
import {
  STD,
  cabinetCollisionDetail,
  cabinetPlacementCollisionDetail,
  cabinetWall,
  DISHWASHER_FORTY_FIVE_PANEL_REASON,
  DISHWASHER_RUN_END_PANEL_REASON,
  insideCornerHoldIn,
  isBaseHeightAppliance,
  isFillerItem,
  isPanelItem,
  isRefrigerator,
  isRefrigeratorEndPanel,
  placedFootprint,
  roomWallRunFrames,
  wallPlacementAt,
  wallRunJoinAt,
  wallRunOffset,
  wallRunSpan,
  type IslandFace,
  type PlacedCabinet,
  type RoomData,
  type WallRunFrame,
  type WallSide,
} from "./design";
import { kitchenRuleNumber } from "./kitchenRuleParameters";
import { CONCEALED_SIDE_GAP_IN, sideIsConcealed, sideButtedToFinish } from "./exposedPanelRule";
import { CodeEquivalenceGroups, type CodeAliasLink } from "@shared/codeEquivalence";

/** Panel-stock fields this rule needs; the Designer passes its accessory catalog. */
export type DishwasherPanelStock = {
  id: number;
  masterCode: string;
  description?: string | null;
  category?: string | null;
  subCategory?: string | null;
  width?: number | string | null;
  height?: number | string | null;
  depth?: number | string | null;
  price: number | null;
};

export const DISHWASHER_PANEL_REASONS = {
  [DISHWASHER_RUN_END_PANEL_REASON]: "Auto-added: dishwasher panel at end of run",
  [DISHWASHER_FORTY_FIVE_PANEL_REASON]: "Auto-added: dishwasher panel at the angled turn",
} as const;

export { DISHWASHER_FORTY_FIVE_PANEL_REASON, DISHWASHER_RUN_END_PANEL_REASON };

export type DishwasherPanelReason = keyof typeof DISHWASHER_PANEL_REASONS;

export type DishwasherPanelWarning = {
  id: string;
  cabinetUid: string;
  reason: DishwasherPanelReason;
  message: string;
};

export type DishwasherPanelPlan = {
  placed: PlacedCabinet[];
  warnings: DishwasherPanelWarning[];
};

const EPS = 1 / 16;
/** A dishwasher panel cut narrower than this no longer covers the side. */
const MIN_CUT_PANEL_IN = 0.75;
/** DWR stock is printed as a 3-inch return (3" x 34-1/2" x 24"). */
export const DISHWASHER_PANEL_DEFAULT_WIDTH_IN = 3;
/** Wider than this and the piece is no longer a dishwasher return panel. */
export const DISHWASHER_PANEL_MAX_WIDTH_IN = 6;
/**
 * Depth a neighbouring cabinet body may reach into the fitted 45° corner slot
 * before it counts as an obstruction. At a 45° inside corner the cabinet bodies
 * legitimately reach up to three inches past the mandatory hold, so a shallow
 * contact with the finish board is the fitted condition, not an overlap.
 */
const FITTED_ANGLED_CONTACT_IN = 0.5;

function codeKey(value: string | null | undefined): string {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function numeric(value: number | string | null | undefined, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** True for a panel this rule auto-placed. */
export function isDishwasherPanelPlacement(item: Pick<PlacedCabinet, "autoPlacedReason">): boolean {
  return item.autoPlacedReason === DISHWASHER_RUN_END_PANEL_REASON
    || item.autoPlacedReason === DISHWASHER_FORTY_FIVE_PANEL_REASON;
}

/** A floor-standing dishwasher: base-height appliance under the finished counter. */
export function isDishwasherItem(item: PlacedCabinet): boolean {
  if (isPanelItem(item)) return false;
  const code = codeKey(item.masterCode);
  const text = `${item.description ?? ""} ${item.subCategory ?? ""}`.toLowerCase();
  const named = /^DW(?:[-_]?\d|$)/.test(code) || /\bdishwasher\b/.test(text);
  if (!named) return false;
  if (/range|fridge|refrigerator|hood|wine|microwave/.test(text)) return false;
  if (item.placement !== "appliance" && item.placement !== "base") return false;
  return isBaseHeightAppliance(item);
}

/**
 * A side is finished when a base, tall cabinet, refrigerator, refrigerator
 * panel, filler, or other base-height appliance stands there. A wall cabinet
 * does not finish the dishwasher's side.
 */
function closesDishwasherSide(item: PlacedCabinet): boolean {
  if (isFillerItem(item) || isPanelItem(item) || isRefrigeratorEndPanel(item) || isRefrigerator(item)) return true;
  if (item.placement === "tall" || item.placement === "base") return true;
  return item.placement === "appliance" && isBaseHeightAppliance(item);
}

/** A seam no wider than a filler is still a closed side, on a straight run and at a corner. */
function closedSideGapIn(): number {
  return Math.max(EPS, CONCEALED_SIDE_GAP_IN);
}

/**
 * A dishwasher return panel (DWR) or a base panel board (BP / BEP). The owner
 * named DWR as the dishwasher panel and BP as a panel too; a refrigerator,
 * wall, or tall panel is never substituted here.
 */
export function isDishwasherPanelStock(item: {
  masterCode?: string | null;
  description?: string | null;
  subCategory?: string | null;
  category?: string | null;
}): boolean {
  const code = codeKey(item.masterCode);
  const text = `${item.category ?? ""} ${item.subCategory ?? ""} ${item.description ?? ""}`.toLowerCase();
  if (/refrigerator|fridge|\bwall\b|\btall\b/.test(text)) return false;
  return /DWR/i.test(code)
    || /dishwasher\s*(?:return|end|side)?\s*panel/.test(text)
    || /^(?:BP|BEP)\d/.test(code);
}

function panelWidthIn(stock: DishwasherPanelStock): number {
  const faces = [numeric(stock.width), numeric(stock.depth)]
    .filter((value) => value > 0 && value <= DISHWASHER_PANEL_MAX_WIDTH_IN);
  if (faces.length === 0) return DISHWASHER_PANEL_DEFAULT_WIDTH_IN;
  return Math.round(Math.min(...faces) * 8) / 8;
}

/** The priced dishwasher panel stock for this line, or null when the line sells none. */
export function dishwasherPanelStock(catalog: readonly DishwasherPanelStock[]): DishwasherPanelStock | null {
  const usable = catalog.filter(isDishwasherPanelStock);
  if (usable.length === 0) return null;
  // Prefer the printed DWR family, then any other priced board, then anything.
  const isDwr = (item: DishwasherPanelStock) => /dwr/i.test(codeKey(item.masterCode));
  return [...usable.filter(isDwr), ...usable.filter((item) => !isDwr(item) && item.price != null && item.price > 0), ...usable][0] ?? null;
}

function hasPositivePrice(stock: Pick<DishwasherPanelStock, "price"> | null | undefined): boolean {
  return stock != null && stock.price != null && Number.isFinite(Number(stock.price)) && Number(stock.price) > 0;
}

/**
 * The price of a dishwasher panel: its own price, or else the lowest price of
 * an approved alias of it in the same catalog (BEP(DWR)3 -> DWR3). Aliases are
 * the two-way equivalence groups built from the catalog's alias rows; no price
 * is invented and no code is renamed. Null when neither the code nor any alias
 * is priced.
 */
export function resolveDishwasherPanelPrice(
  stock: DishwasherPanelStock | null,
  catalog: readonly DishwasherPanelStock[],
  aliasLinks?: readonly CodeAliasLink[] | null,
): number | null {
  if (!stock) return null;
  if (hasPositivePrice(stock)) return Number(stock.price);
  if (!aliasLinks || aliasLinks.length === 0) return null;
  const groups = new CodeEquivalenceGroups().addLinks(aliasLinks);
  const aliasPrices = catalog
    .filter((item) => item !== stock && hasPositivePrice(item) && groups.sameGroup(item.masterCode, stock.masterCode))
    .map((item) => Number(item.price));
  return aliasPrices.length > 0 ? Math.min(...aliasPrices) : null;
}

/** Panel stock rebuilt from a panel already placed, so the same SKU stays in the same spot. */
function stockFromPlacedPanel(panel: PlacedCabinet, catalog: readonly DishwasherPanelStock[]): DishwasherPanelStock {
  const row = catalog.find((item) => item.id === panel.cabinetId && codeKey(item.masterCode) === codeKey(panel.masterCode));
  if (row) return { ...row, price: null };
  return {
    id: panel.cabinetId,
    masterCode: panel.masterCode,
    description: panel.description ?? null,
    category: panel.category ?? null,
    subCategory: panel.subCategory ?? null,
    width: DISHWASHER_PANEL_DEFAULT_WIDTH_IN,
    height: panel.nominalHeight ?? panel.height,
    depth: panel.nominalDepth ?? panel.depth,
    price: null,
  };
}

type RunEdge = "start" | "end";

function runSpanOf(item: PlacedCabinet, wallId: string, room: RoomData): { start: number; end: number } {
  const start = wallRunOffset(item, wallId, room);
  return { start, end: start + wallRunSpan(item, wallId, room) };
}

function edgePoint(frame: WallRunFrame, edge: RunEdge): { x: number; y: number } {
  return edge === "start" ? frame.start : frame.end;
}

function framesMeetingAt(room: RoomData, frame: WallRunFrame, edge: RunEdge): WallRunFrame[] {
  const point = edgePoint(frame, edge);
  return roomWallRunFrames(room).filter((other) => other.id !== frame.id
    && (Math.hypot(other.start.x - point.x, other.start.y - point.y) <= 0.5
      || Math.hypot(other.end.x - point.x, other.end.y - point.y) <= 0.5));
}

function interiorTurnDeg(a: WallRunFrame, b: WallRunFrame): number {
  const raw = Math.abs(((a.angle - b.angle + Math.PI) % (Math.PI * 2)) - Math.PI);
  const interior = Math.min(raw, Math.abs(Math.PI - raw));
  return Math.round((interior * 180) / Math.PI);
}

/**
 * The interior turn at a run edge, or null when the run simply ends there.
 * Custom and cardinal vertices report through `wallRunJoinAt`; a peninsula has
 * two usable faces, so its turn is read from the frames meeting at the endpoint.
 * A turn only counts when the edge actually reaches that shared vertex: a
 * cabinet in the middle of a wall is not sitting at the room's corner.
 */
function turnAtEdge(
  room: RoomData,
  frame: WallRunFrame,
  edge: RunEdge,
  distanceToVertex: number,
  holdIn: number,
): number | null {
  if (distanceToVertex > holdIn + DISHWASHER_PANEL_MAX_WIDTH_IN) return null;
  const join = frame.kind === "peninsula" ? null : wallRunJoinAt(frame, edge, room);
  if (join) return join.turnDeg;
  const turns = framesMeetingAt(room, frame, edge).map((other) => interiorTurnDeg(frame, other));
  if (turns.length === 0) return null;
  return turns.includes(45) ? 45 : turns[0]!;
}

/** An adjoining run whose cabinets reach the shared vertex closes the corner. */
function adjoiningRunReachesVertex(
  room: RoomData,
  frame: WallRunFrame,
  edge: RunEdge,
  placed: readonly PlacedCabinet[],
): boolean {
  const point = edgePoint(frame, edge);
  return framesMeetingAt(room, frame, edge).some((other) => {
    const atOtherStart = Math.hypot(other.start.x - point.x, other.start.y - point.y) <= 0.5;
    return placed.some((item) => {
      if (!closesDishwasherSide(item) || cabinetWall(item, room) !== other.id) return false;
      const span = runSpanOf(item, other.id, room);
      const distance = atOtherStart ? Math.abs(span.start) : Math.abs(other.length - span.end);
      return distance <= insideCornerHoldIn(45, Number(item.depth) || STD.BASE_DEPTH) + DISHWASHER_PANEL_MAX_WIDTH_IN;
    });
  });
}

/**
 * True when the run edge ends at a closed corner: a perpendicular perimeter wall joins the vertex and
 * the dishwasher's own side is seated against it (within 1/2").
 */
function wallEndClosedByCorner(room: RoomData, frame: WallRunFrame, edge: RunEdge, distanceToVertex: number): boolean {
  if (frame.kind === "peninsula") return false;
  const joined = wallRunJoinAt(frame, edge, room) != null || framesMeetingAt(room, frame, edge).length > 0;
  return joined && distanceToVertex <= 0.5;
}

/** A user-chosen panel already covers this dishwasher edge. */
function edgeAlreadyFinished(
  placed: readonly PlacedCabinet[],
  dishwasher: PlacedCabinet,
  wallId: string,
  room: RoomData,
  edge: RunEdge,
): boolean {
  const own = runSpanOf(dishwasher, wallId, room);
  return placed.some((item) => {
    if (!isPanelItem(item) || isDishwasherPanelPlacement(item)) return false;
    if (cabinetWall(item, room) !== wallId) return false;
    const span = runSpanOf(item, wallId, room);
    const touching = edge === "end"
      ? Math.abs(span.start - own.end) <= EPS
      : Math.abs(span.end - own.start) <= EPS;
    return touching;
  });
}

function sameSignature(left: readonly PlacedCabinet[], right: readonly PlacedCabinet[]): boolean {
  if (left.length !== right.length) return false;
  const key = (items: readonly PlacedCabinet[]) => items
    .map((item) => `${item.uid}:${item.autoPlacedReason ?? ""}:${Math.round(item.x * 8)}:${Math.round(item.y * 8)}:${item.wallOffset ?? ""}`)
    .sort()
    .join("|");
  return key(left) === key(right);
}

/**
 * Places one dishwasher panel per open dishwasher end. An end is open when
 * nothing that finishes a side — a base, tall cabinet, refrigerator, panel,
 * filler, or the wall — stands within a filler gap, and no adjoining run
 * closes the corner. A 45° join at that end uses the angled-turn reason;
 * every other open end is the end-of-run reason.
 */
export function syncDishwasherPanels(input: {
  placed: readonly PlacedCabinet[];
  room: RoomData;
  catalog: readonly DishwasherPanelStock[];
  /**
   * Approved alias rows (aliasCode -> masterCode), when the caller has them.
   * A panel whose own code has no price is priced through a priced alias in
   * `catalog`. The Designer's price lookup already resolves aliases on the
   * server once the panel is placed, so this is optional.
   */
  aliasLinks?: readonly CodeAliasLink[] | null;
}): DishwasherPanelPlan {
  const { placed, room, catalog, aliasLinks } = input;
  const warnings: DishwasherPanelWarning[] = [];
  const hadOwnPanels = placed.some(isDishwasherPanelPlacement);
  const withoutPanels = placed.filter((item) => !isDishwasherPanelPlacement(item));
  const unchanged = (): DishwasherPanelPlan => ({
    placed: hadOwnPanels ? withoutPanels : (placed as PlacedCabinet[]),
    warnings,
  });
  // The owner's switch unpublishes the rule without disturbing any other panel.
  if (kitchenRuleNumber("dishwasher_panel_enabled") === 0) return unchanged();
  const dishwashers = withoutPanels.filter(isDishwasherItem);
  if (dishwashers.length === 0) return unchanged();

  const chosenStock = dishwasherPanelStock(catalog);
  // Priced through its own code or an approved alias (BEP(DWR)3 -> DWR3).
  const stock: DishwasherPanelStock | null = chosenStock
    ? { ...chosenStock, price: resolveDishwasherPanelPrice(chosenStock, catalog, aliasLinks) }
    : null;
  const stockPriced = hasPositivePrice(stock);
  const width = stock ? panelWidthIn(stock) : DISHWASHER_PANEL_DEFAULT_WIDTH_IN;
  /**
   * The panel the layout already placed at this dishwasher end. With no priced
   * panel to put in its spot, it stays: removing it would leave an open spot
   * beside the dishwasher (Tom, Jan 1 2027).
   */
  const placedPanelAt = (dishwasherUid: string, edge: RunEdge): PlacedCabinet | null => placed.find((item) => (
    isDishwasherPanelPlacement(item) && item.autoPlacedForUid === dishwasherUid && (item.autoPlacedSide ?? "end") === edge
  )) ?? null;
  const keptUnpricedWarning = (dishwasher: PlacedCabinet, edge: RunEdge, reason: DishwasherPanelReason, kept: PlacedCabinet): DishwasherPanelWarning => ({
    id: `missing-price:dw-panel:${dishwasher.uid}:${edge}`,
    cabinetUid: dishwasher.uid,
    reason,
    message: `${dishwasher.masterCode} ends here and keeps its ${kept.masterCode} dishwasher panel so the side is not left open, but the selected line shows no price for it or its approved alias yet. Nothing was priced at $0.`,
  });
  const occupants: PlacedCabinet[] = [...withoutPanels];
  const panels: PlacedCabinet[] = [];
  // Base fillers between a dishwasher and an open wall end that its panel replaces.
  const replacedFillers = new Set<string>();

  /**
   * Collision for a thin finish board. Cabinet bodies reach up to three inches
   * past the mandatory hold at a 45° join (design.ts
   * `FITTED_FORTY_FIVE_CORNER_FILLER_MAX_IN`), so the angled slot tolerates that
   * fitted contact. Every other end uses the normal placement collision, and a
   * deeper angled conflict still refuses the panel and warns.
   */
  const collides = (panel: PlacedCabinet, atAngledTurn: boolean, among: PlacedCabinet[] = occupants): boolean => {
    if (!atAngledTurn) return cabinetPlacementCollisionDetail(panel, among, room) != null;
    return occupants.some((other) => {
      if (other.uid === panel.uid) return false;
      const detail = cabinetCollisionDetail(panel, [other]);
      return detail != null && detail.penetration > FITTED_ANGLED_CONTACT_IN;
    });
  };

  /**
   * An island dishwasher has no wall to measure along, so its run is the island
   * face it sits on. Each open end gets the panel on that face (Tom, Dec 16 2026:
   * the exposed side of a dishwasher, on an island too). A side is closed when a
   * base, tall cabinet, appliance, refrigerator, filler or panel stands within a
   * filler gap of it, including a cabinet on the island's adjoining face.
   */
  const faceRotationDeg: Record<IslandFace, number> = { front: 0, back: 180, left: 90, right: 270 };
  const islandPanels = (dishwasher: PlacedCabinet, face: IslandFace) => {
    const rotation = Number(dishwasher.rotation) || 0;
    const islandRad = ((((rotation - faceRotationDeg[face]) % 360) + 360) % 360) * Math.PI / 180;
    // Offsets along a face grow with plan x on front/back and with plan y on left/right, in the island's own frame.
    const axis = face === "front" || face === "back"
      ? { x: Math.cos(islandRad), y: Math.sin(islandRad) }
      : { x: -Math.sin(islandRad), y: Math.cos(islandRad) };
    const rotRad = rotation * Math.PI / 180;
    const front = { x: -Math.sin(rotRad), y: Math.cos(rotRad) };
    const foot = placedFootprint(dishwasher);
    const center = { x: dishwasher.x + foot.w / 2, y: dishwasher.y + foot.d / 2 };
    const dwWidth = numeric(dishwasher.width, 24) || 24;
    const dwDepth = numeric(dishwasher.depth, STD.BASE_DEPTH) || STD.BASE_DEPTH;
    const closeGap = closedSideGapIn();
    const closers = withoutPanels.filter((other) => other.uid !== dishwasher.uid && closesDishwasherSide(other));
    const seat = (item: PlacedCabinet, centerPoint: { x: number; y: number }): PlacedCabinet => {
      const box = placedFootprint(item);
      return { ...item, x: centerPoint.x - box.w / 2, y: centerPoint.y - box.d / 2 };
    };
    for (const edge of ["start", "end"] as const) {
      const sign = edge === "end" ? 1 : -1;
      const probe = seat({
        ...dishwasher,
        uid: `probe:dw-panel:${dishwasher.uid}:${edge}`,
        width: closeGap,
        wallId: undefined,
        wallOffset: undefined,
      } as PlacedCabinet, { x: center.x + axis.x * sign * (dwWidth / 2 + closeGap / 2), y: center.y + axis.y * sign * (dwWidth / 2 + closeGap / 2) });
      const closed = closers.some((other) => {
        const detail = cabinetCollisionDetail(probe, [other]);
        return detail != null && detail.penetration > EPS;
      });
      if (closed) continue;
      let panelStock: DishwasherPanelStock | null = stockPriced ? stock : null;
      if (!panelStock) {
        const kept = placedPanelAt(dishwasher.uid, edge);
        if (!kept) {
          warnings.push({
            id: `missing-price:dw-panel:${dishwasher.uid}:${edge}`,
            cabinetUid: dishwasher.uid,
            reason: DISHWASHER_RUN_END_PANEL_REASON,
            message: `${dishwasher.masterCode} ends here and needs a dishwasher panel (DWR), and the selected line sells no priced dishwasher panel. Nothing was added at $0.`,
          });
          continue;
        }
        warnings.push(keptUnpricedWarning(dishwasher, edge, DISHWASHER_RUN_END_PANEL_REASON, kept));
        panelStock = stockFromPlacedPanel(kept, catalog);
      }
      const depth = numeric(panelStock.depth, STD.BASE_DEPTH) || STD.BASE_DEPTH;
      const height = numeric(panelStock.height, STD.BASE_HEIGHT) || STD.BASE_HEIGHT;
      // The panel shares the dishwasher's rear plane, like every other island piece.
      const shift = (depth - dwDepth) / 2;
      const along = dwWidth / 2 + width / 2;
      const draft: PlacedCabinet = {
        uid: `auto-dw-panel:${dishwasher.uid}:${edge}`,
        cabinetId: panelStock.id,
        masterCode: panelStock.masterCode,
        description: panelStock.description?.trim() || `${panelStock.masterCode} dishwasher return panel`,
        category: "Panels",
        subCategory: "Dishwasher Return Panel",
        placement: "base",
        x: 0,
        y: 0,
        width,
        depth,
        height,
        nominalWidth: width,
        nominalHeight: height,
        nominalDepth: depth,
        rotation: dishwasher.rotation,
        mountBottom: 0,
        numberOfDoors: 0,
        numberOfDrawers: 0,
        fieldModificationNote: `${DISHWASHER_PANEL_REASONS[DISHWASHER_RUN_END_PANEL_REASON]}. Cut from ${panelStock.masterCode}.`,
        autoPlacedReason: DISHWASHER_RUN_END_PANEL_REASON,
        autoPlacedForUid: dishwasher.uid,
        autoPlacedSide: edge,
        islandFace: face,
        ...(Number.isFinite(Number(dishwasher.islandOffset))
          ? { islandOffset: Number(dishwasher.islandOffset) + (edge === "end" ? dwWidth : -width) }
          : {}),
      } as PlacedCabinet;
      const panel = seat(draft, {
        x: center.x + axis.x * sign * along + front.x * shift,
        y: center.y + axis.y * sign * along + front.y * shift,
      });
      const clash = occupants.some((other) => {
        if (other.uid === dishwasher.uid) return false;
        const detail = cabinetCollisionDetail(panel, [other]);
        return detail != null && detail.penetration > FITTED_ANGLED_CONTACT_IN;
      });
      if (clash) {
        warnings.push({
          id: `no-room:dw-panel:${dishwasher.uid}:${edge}`,
          cabinetUid: dishwasher.uid,
          reason: DISHWASHER_RUN_END_PANEL_REASON,
          message: `${dishwasher.masterCode} ends here and needs a ${width}" dishwasher panel (DWR) that has no clear ${width}" of run.`,
        });
        continue;
      }
      occupants.push(panel);
      panels.push(panel);
    }
  };

  for (const dishwasher of dishwashers) {
    if (dishwasher.islandFace) {
      islandPanels(dishwasher, dishwasher.islandFace);
      continue;
    }
    const wallId = cabinetWall(dishwasher, room) as string | null;
    if (!wallId) continue;
    const frame = roomWallRunFrames(room).find((candidate) => candidate.id === wallId) ?? null;
    if (!frame) continue;
    if (dishwasher.wallOffset == null || !Number.isFinite(Number(dishwasher.wallOffset))) continue;

    const own = runSpanOf(dishwasher, wallId, room);
    const closeGap = closedSideGapIn();
    const wallBase = withoutPanels.filter((other) => (
      other.uid !== dishwasher.uid && other.placement !== "wall" && other.fillerTransitionKind !== "front-miter-pair" && closesDishwasherSide(other) && cabinetWall(other, room) === wallId
    ));
    // Fillers are looked through: a filler that leads to open floor is not a finish.
    const fillerPeers = wallBase.filter((other) => isFillerItem(other) && !isPanelItem(other) && other.placement !== "wall" && other.fillerTransitionKind !== "front-miter-pair");
    const peers = wallBase.filter((other) => !fillerPeers.includes(other));
    const chainFor = (edge: RunEdge): { far: number; fillers: PlacedCabinet[] } => {
      const fillers: PlacedCabinet[] = [];
      let far = edge === "end" ? own.end : own.start;
      for (;;) {
        const next = fillerPeers.find((filler) => {
          if (fillers.includes(filler)) return false;
          const span = runSpanOf(filler, wallId, room);
          return edge === "end" ? Math.abs(span.start - far) <= 0.25 : Math.abs(span.end - far) <= 0.25;
        });
        if (!next) break;
        fillers.push(next);
        const span = runSpanOf(next, wallId, room);
        far = edge === "end" ? span.end : span.start;
      }
      return { far, fillers };
    };
    const neighbourAt = (edge: RunEdge, from: number): boolean => peers.some((peer) => {
      const span = runSpanOf(peer, wallId, room);
      const gap = edge === "end" ? span.start - from : from - span.end;
      return gap >= -closeGap && gap <= closeGap;
    });

    for (const edge of ["start", "end"] as const) {
      const chain = chainFor(edge);
      const chainWidth = Math.abs(chain.far - (edge === "end" ? own.end : own.start));
      if (neighbourAt(edge, chain.far)) continue;
      if (edgeAlreadyFinished(withoutPanels, dishwasher, wallId, room, edge)) continue;
      const hold = insideCornerHoldIn(45, Number(dishwasher.depth) || STD.BASE_DEPTH);
      const distanceToVertex = edge === "start" ? own.start : Math.max(0, frame.length - own.end);
      const turn = turnAtEdge(room, frame, edge, distanceToVertex, hold);
      // Same rule as the exposed-side check: a wall, a tall cabinet, a
      // refrigerator, a panel, a base, or a filler closes this side, including
      // around a square corner. A 45° turn keeps its fitted return panel.
      // A filler chain hides the side only when it leads to a wall or a cabinet.
      const seen = chain.fillers.length === 0 ? withoutPanels : withoutPanels.filter((other) => !chain.fillers.includes(other));
      if (turn !== 45 && sideIsConcealed(dishwasher, edge, seen, room) && sideButtedToFinish(dishwasher, edge, seen, room)) continue;
      if (turn === 45 && chain.fillers.length > 0) continue;
      // A run on another wall only hides this side when this dishwasher sits in
      // that corner; one 60 inches out is not covered by it.
      if (turn !== 45 && distanceToVertex <= STD.BASE_DEPTH + closeGap
        && adjoiningRunReachesVertex(room, frame, edge, withoutPanels)) continue;
      // Reaching the end of the wall only closes this side when that end is a closed corner: a
      // perpendicular wall joins there and the dishwasher itself is seated against it. An open wall
      // end, or a filler between the dishwasher and the wall end, leaves the side exposed (Tom,
      // Dec 20 2026: "an open end needs a panel").
      if (turn !== 45 && distanceToVertex - chainWidth <= closeGap
        && wallEndClosedByCorner(room, frame, edge, distanceToVertex)) continue;
      // The owner's switches unpublish a rule without disturbing any other panel.
      // The run-end and the 45 degree turn are separate rules, so one can be
      // turned off without losing the other.
      if (turn === 45 && kitchenRuleNumber("dishwasher_panel_forty_five_enabled") === 0) continue;
      if (turn !== 45 && kitchenRuleNumber("dishwasher_panel_enabled") === 0) continue;
      const reason: DishwasherPanelReason = turn === 45
        ? DISHWASHER_FORTY_FIVE_PANEL_REASON
        : DISHWASHER_RUN_END_PANEL_REASON;
      if (turn === 45) {
        // The panel fills only the fitted corner slot inside the 11" hold; a
        // wider piece would reach across the mitered front.
        if (hold <= 0 || width > hold + EPS) continue;
      }

      // At the open end of the wall, a gap narrower than the stock panel still takes the panel, cut
      // to the space left between the dishwasher (past any filler) and the wall end.
      // A filler chain that runs from the dishwasher to the open wall end is replaced by the panel
      // (the panel cannot go beyond the wall), so the panel starts at the dishwasher's own side.
      const chainToOpenWallEnd = turn !== 45 && chain.fillers.length > 0
        && (edge === "end" ? chain.far >= frame.length - 0.5 : chain.far <= 0.5);
      const panelStart = chainToOpenWallEnd ? (edge === "end" ? own.end : own.start) : chain.far;
      const spaceToEnd = edge === "end" ? frame.length - panelStart : panelStart;
      const panelWidth = turn !== 45 && spaceToEnd + EPS < width && spaceToEnd >= MIN_CUT_PANEL_IN
        ? Math.round(spaceToEnd * 8) / 8
        : width;
      const along = edge === "end" ? panelStart : panelStart - panelWidth;
      if (along < -EPS || along + panelWidth > frame.length + EPS) {
        // A dishwasher seated in the corner itself is closed by that corner, not exposed.
        if (distanceToVertex <= closeGap) continue;
        warnings.push({
          id: `no-room:dw-panel:${dishwasher.uid}:${edge}`,
          cabinetUid: dishwasher.uid,
          reason,
          message: `${dishwasher.masterCode} ends here and needs a ${width}" dishwasher panel (DWR) that has no clear ${width}" of run.`,
        });
        continue;
      }

      // Never take away a panel the layout placed here unless a priced panel
      // goes in the same spot: with no price, the placed panel stays.
      let panelStock: DishwasherPanelStock | null = stockPriced ? stock : null;
      if (!panelStock) {
        const kept = placedPanelAt(dishwasher.uid, edge);
        if (!kept) {
          warnings.push({
            id: `missing-price:dw-panel:${dishwasher.uid}:${edge}`,
            cabinetUid: dishwasher.uid,
            reason,
            message: `${dishwasher.masterCode} ends here and needs a dishwasher panel (DWR), and the selected line sells no priced dishwasher panel. Nothing was added at $0.`,
          });
          continue;
        }
        warnings.push(keptUnpricedWarning(dishwasher, edge, reason, kept));
        panelStock = stockFromPlacedPanel(kept, catalog);
      }

      const depth = numeric(panelStock.depth, STD.BASE_DEPTH) || STD.BASE_DEPTH;
      const height = numeric(panelStock.height, STD.BASE_HEIGHT) || STD.BASE_HEIGHT;
      const spot = wallPlacementAt(along, panelWidth, depth, wallId as WallSide, room, dishwasher.peninsulaSide ?? null, false);
      if (Math.abs(numeric(spot.wallOffset, along) - along) > 0.2) {
        warnings.push({
          id: `no-room:dw-panel:${dishwasher.uid}:${edge}`,
          cabinetUid: dishwasher.uid,
          reason,
          message: `${dishwasher.masterCode} ends here and needs a ${width}" dishwasher panel (DWR) that has no clear ${width}" of run.`,
        });
        continue;
      }
      const panel: PlacedCabinet = {
        uid: `auto-dw-panel:${dishwasher.uid}:${edge}`,
        cabinetId: panelStock.id,
        masterCode: panelStock.masterCode,
        description: panelStock.description?.trim() || `${panelStock.masterCode} dishwasher return panel`,
        category: "Panels",
        subCategory: "Dishwasher Return Panel",
        placement: "base",
        x: spot.x,
        y: spot.y,
        width: panelWidth,
        depth,
        height,
        nominalWidth: panelWidth,
        nominalHeight: height,
        nominalDepth: depth,
        rotation: spot.rotation,
        wallId: spot.wallId ?? wallId,
        wallOffset: spot.wallOffset ?? along,
        mountBottom: 0,
        numberOfDoors: 0,
        numberOfDrawers: 0,
        fieldModificationNote: `${DISHWASHER_PANEL_REASONS[reason]}. Cut from ${panelStock.masterCode}.`,
        autoPlacedReason: reason,
        autoPlacedForUid: dishwasher.uid,
        autoPlacedSide: edge,
        islandFace: dishwasher.islandFace ?? null,
      };
      // The fillers this panel replaces no longer occupy the run.
      const standing: PlacedCabinet[] = chainToOpenWallEnd ? occupants.filter((other) => !chain.fillers.includes(other)) : occupants;
      if (collides(panel, turn === 45, standing)) {
        warnings.push({
          id: `no-room:dw-panel:${dishwasher.uid}:${edge}`,
          cabinetUid: dishwasher.uid,
          reason,
          message: `${dishwasher.masterCode} ends here and needs a ${width}" dishwasher panel (DWR) that has no clear ${width}" of run.`,
        });
        continue;
      }
      if (chainToOpenWallEnd) {
        for (const filler of chain.fillers) replacedFillers.add(filler.uid);
        for (let i = occupants.length - 1; i >= 0; i -= 1) if (chain.fillers.includes(occupants[i]!)) occupants.splice(i, 1);
      }
      occupants.push(panel);
      panels.push(panel);
    }
  }

  if (panels.length === 0) return unchanged();
  const next = [...withoutPanels.filter((item) => !replacedFillers.has(item.uid)), ...panels];
  if (sameSignature(next, placed)) return { placed: placed as PlacedCabinet[], warnings };
  return { placed: next, warnings };
}
