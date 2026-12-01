/**
 * Seams for the Fabricator Sheet page (Tom, Nov 30 2026): the SAME cuts the
 * cart and the seam step use, from the shared per-piece fitter, on the chosen
 * slab's real size and with the customer's seam choice. Replaces the old
 * "cut any run over 120 in at its midpoint" rule, which ignored the sink.
 */
import { buildCountertopFabricationSheet } from "@/lib/countertopFabricationSheet";
import {
  DEFAULT_COUNTERTOP_SEAM_MODE,
  countertopSlabPlan,
  isCountertopSeamMode,
  withSlabSinkZones,
  type CountertopSeamMode,
  type CountertopSlabPlan,
  type SlabFit,
} from "@/lib/countertopSlabPieces";
import type { IslandZone, PlacedCabinet, PonyWall, RoomData, SinkFixture, WallSide } from "@/lib/design";

/** Pelican Solstone standard slab, used only when the design has no countertop slab with a size. */
export const FABRICATOR_FALLBACK_SLAB = '126" x 63"';

export type FabricatorDraft = {
  room: RoomData;
  placed: PlacedCabinet[];
  island?: IslandZone | null;
  sinks?: SinkFixture[];
  ponyWalls?: PonyWall[];
  selectedSurfaces?: { category?: string | null; size?: string | null; sellPrice?: number | string | null; name?: string | null }[];
  countertopSeamMode?: unknown;
};

export type FabricatorSlabPlan = {
  plan: CountertopSlabPlan;
  fit: SlabFit;
  mode: CountertopSeamMode;
  /** True when the customer picked a seam choice (else the default, No seams). */
  modeChosen: boolean;
  slabSizeText: string;
  /** False when no countertop slab product with a size was found (fallback slab used). */
  slabFromProduct: boolean;
};

/** The countertop slab the design picked (same pick as the Designer's cart). */
export function fabricatorSlabPick(draft: FabricatorDraft) {
  return (draft.selectedSurfaces ?? []).find((surface) => {
    const category = String(surface?.category ?? "").toLowerCase();
    return (category.includes("countertop") || category.includes("quartz slab")) && surface.sellPrice != null;
  }) ?? null;
}

export function fabricatorSlabPlan(draft: FabricatorDraft | null | undefined): FabricatorSlabPlan | null {
  if (!draft?.room || !Array.isArray(draft.placed)) return null;
  const sheet = withSlabSinkZones(
    buildCountertopFabricationSheet({ room: draft.room, placed: draft.placed, island: draft.island ?? null, sinks: draft.sinks ?? [], ponyWalls: draft.ponyWalls ?? [] }),
    draft.placed,
  );
  const pickSize = fabricatorSlabPick(draft)?.size ?? null;
  let plan = pickSize ? countertopSlabPlan(sheet, pickSize) : null;
  const slabFromProduct = plan != null;
  if (!plan) plan = countertopSlabPlan(sheet, FABRICATOR_FALLBACK_SLAB);
  if (!plan) return null;
  const modeChosen = isCountertopSeamMode(draft.countertopSeamMode);
  const mode: CountertopSeamMode = modeChosen ? (draft.countertopSeamMode as CountertopSeamMode) : DEFAULT_COUNTERTOP_SEAM_MODE;
  return { plan, fit: mode === "seams" ? plan.seams : plan.noSeams, mode, modeChosen, slabSizeText: slabFromProduct ? pickSize! : FABRICATOR_FALLBACK_SLAB, slabFromProduct };
}

/** A cut drawn on one wall run of the page, in inches from the run's start. */
export type WallRunSeam = { offsetIn: number; flagged: boolean; kind: "seam" | "corner" };

/**
 * The fitter's cuts that fall square across one straight wall run (top/bottom
 * runs: an up-down cut; left/right runs: a left-right cut), in inches from the
 * run's start. Angled corner cuts are shown on the piece plan instead.
 */
export function wallRunSeams(
  fit: SlabFit,
  room: Pick<RoomData, "width" | "depth">,
  wall: WallSide,
  run: { startAlong: number; length: number; depth: number },
): WallRunSeam[] {
  const horizontal = wall === "top" || wall === "bottom";
  const band = run.depth + 6;
  const flaggedPieces = new Set((fit.flagged ?? []).map((f) => f.pieceId));
  const out: WallRunSeam[] = [];
  for (const line of fit.cutLines) {
    const dx = Math.abs(line.to.x - line.from.x);
    const dy = Math.abs(line.to.y - line.from.y);
    const midX = (line.from.x + line.to.x) / 2;
    const midY = (line.from.y + line.to.y) / 2;
    const across = horizontal ? dx < 0.5 && dy > 1 : dy < 0.5 && dx > 1;
    if (!across) continue;
    const nearWall = wall === "top" ? midY <= band : wall === "bottom" ? midY >= room.depth - band : wall === "left" ? midX <= band : midX >= room.width - band;
    if (!nearWall) continue;
    const offset = (horizontal ? midX : midY) - run.startAlong;
    if (offset <= 0.5 || offset >= run.length - 0.5) continue;
    out.push({ offsetIn: Math.round(offset * 10) / 10, flagged: flaggedPieces.has(line.pieceId), kind: line.kind });
  }
  return out.sort((a, b) => a.offsetIn - b.offsetIn);
}
