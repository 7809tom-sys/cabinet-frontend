import { formatEighthInches, type DesignCabinet } from "@/lib/design";

export type CatalogFillerCandidate = Pick<
  DesignCabinet,
  "id" | "masterCode" | "description" | "category" | "subCategory" | "width" | "height" | "depth" | "catalogImageUrl"
>;

/** Cabinet layer whose adjacent run determines the filler stock ranking. */
export type CatalogFillerPlacement = "base" | "wall" | "tall";

export type CatalogFillerSuggestion = {
  candidate: CatalogFillerCandidate;
  gapWidth: number;
  catalogWidth: number;
  installedWidth: number;
  trimAmount: number;
  description: string;
};

function numberValue(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/** A blank catalog depth or height is unknown, not zero. */
function recordedDimension(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * A recorded depth close to the layer wins. An unknown depth is next, so a
 * base filler with a blank depth column is not beaten by a 12 inch wall filler
 * and is not treated as a perfect wall filler either. A far recorded depth is last.
 */
function depthRank(value: unknown, desired: number): number {
  const recorded = recordedDimension(value);
  if (recorded == null) return 1;
  const delta = Math.abs(recorded - desired);
  return delta <= 3 ? 0 : 2 + delta;
}

/**
 * A few source catalogs label a filler by its nominal installed family but print
 * a slightly smaller finished stock width. AltaEuro's OF overlay filler is a
 * documented 3-inch family with a 2-7/8-inch physical board. It is valid stock
 * for a sub-3-inch seam; arbitrary 2-7/8-inch trim is not.
 */
function isNominalThreeInchFillerStock(candidate: CatalogFillerCandidate): boolean {
  const width = numberValue(candidate.width);
  if (Math.abs(width - 3) <= 0.001) return true;
  const text = `${candidate.masterCode} ${candidate.description ?? ""}`.toLowerCase();
  return Math.abs(width - 2.875) <= 0.001
    && /^of\d+$/i.test(String(candidate.masterCode ?? ""))
    && /3[\s"-]*(?:inch\s*)?filler\s*overlay/.test(text);
}

/** Panels are finish/cover components—not cuttable cabinet-run fillers. */
export function isCatalogPanel(candidate: Pick<CatalogFillerCandidate, "masterCode" | "description" | "category" | "subCategory">): boolean {
  const code = String(candidate.masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const text = `${candidate.masterCode} ${candidate.description ?? ""} ${candidate.category ?? ""} ${candidate.subCategory ?? ""}`.toLowerCase();
  // Source nomenclature is authoritative. REPV is a refrigerator end-panel
  // family; the other explicit families cover base, wall, tall, and decorative
  // end panels even if an imported accessory category was misclassified.
  if (/^(?:REP|REPV|BEP|WEP|TEP|DEP|IEP|PANEL)/.test(code)) return true;
  return /\b(?:panel|skin|veneer)\b/.test(text);
}

/**
 * Decorative legs are optional furniture accents, not cuttable run fillers.
 * Source descriptions are authoritative here because legacy imports have
 * occasionally put FLDL/CLDL/SCDL/SQDL into the generic Filler category. Reject the
 * known leg nomenclature and a source description that explicitly says
 * "decorative leg" before considering the imported category.
 */
export function isCatalogDecorativeLeg(candidate: Pick<CatalogFillerCandidate, "masterCode" | "description" | "category" | "subCategory">): boolean {
  const code = String(candidate.masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const text = `${candidate.masterCode} ${candidate.description ?? ""} ${candidate.category ?? ""} ${candidate.subCategory ?? ""}`.toLowerCase();
  return /^(?:FLDL|CLDL|SCDL|SQDL)$/.test(code) || /\bdecorative\s+leg\b/.test(text);
}

/**
 * PERMANENT / HIGH-PRIORITY rule (Tom, owner voice, Nov 24 2026, 11:58 AM CT): fluted fillers and
 * BFF fillers are banned from every generated Auto Design plan. They stay in the catalog for a
 * person to add on purpose; no automatic filler, panel, seam or corner pick ever returns one.
 * Supersedes the Nov 19 2026 carve-out that kept BFF3 as 330011's 3 in base filler and the
 * PR 436 wording "BFF3 / WFF342 135° fillers" at 45° corners.
 *
 * Banned: any code starting BFF or WFF, any "fluted" description, and decorative filler overlays.
 */
export function isBannedAutoDesignFiller(candidate: { masterCode?: string | null; description?: string | null }): boolean {
  const code = String(candidate.masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^(?:BFF|WFF)/.test(code)) return true;
  // A decorative filler overlay rides on a 6 in filler; it is never a standalone filler.
  if (isFillerOverlay(candidate)) return true;
  return /\bfluted\b/i.test(String(candidate.description ?? ""));
}

/**
 * Fluted fillers are decorative (Tom, voice, Nov 19 2026, 7:41 AM CT; widened to BFF on
 * Nov 24 2026, 11:58 AM CT). Kept as the historic name; same answer as isBannedAutoDesignFiller.
 */
export function isFlutedFiller(candidate: { masterCode?: string | null; description?: string | null }): boolean {
  return isBannedAutoDesignFiller(candidate);
}

/**
 * Decorative filler overlays (USCD Capital FOL630 / FOL636 / FOL642: 5-1/2" W x 29 / 35 / 41" H x 3/4",
 * "6" filler required for application (purchased separately)" — Capital spec book V8 p55,
 * https://www.uscabinetdepot.com/media/wysiwyg/PDF/sales_materials/Capital_Single_Pages_V8_DIGITAL_ONLY_1.pdf).
 * They are applied over a real filler, so the engine never uses one as a standalone filler
 * (Tom, voice, Nov 19 2026, 8:42 AM CT). AltaEuro's OF "3-inch filler overlay" is different: the
 * spec book prints it as nominal 3 in filler stock, so OF codes keep their filler job.
 */
export function isFillerOverlay(candidate: { masterCode?: string | null; description?: string | null }): boolean {
  const code = String(candidate.masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^OF\d/.test(code)) return false;
  if (/^FOL\d/.test(code)) return true;
  return /\bfiller\s+overlay\b/i.test(String(candidate.description ?? ""));
}

export function isCatalogFiller(candidate: Pick<CatalogFillerCandidate, "masterCode" | "description" | "category" | "subCategory">): boolean {
  if (isCatalogPanel(candidate) || isCatalogDecorativeLeg(candidate) || isFillerOverlay(candidate)) return false;
  const text = `${candidate.masterCode} ${candidate.description ?? ""} ${candidate.category ?? ""} ${candidate.subCategory ?? ""}`.toLowerCase();
  // Only Old Guys Cabinetry filler stock may be field-cut. Dishwasher panels and
  // toe-kick/utility trim are not filler boards and must never be substituted
  // into a measured cabinet seam, even when an import classified them as
  // "Filler".
  if (/dishwasher|dishwasher[-\s]*(?:end\s*)?panel|toe[-\s]*kick|kick[-\s]*board/.test(text)) return false;
  return /\bfiller\b|\bscribe\b|^wf|^bf|^ff/.test(text);
}

/**
 * Picks the source-priced stock filler used to cover a measured gap. Physical
 * installation always keeps the exact `gapWidth`, but every cut of 3 inches or
 * less consumes one 3-inch catalog filler in the cart, estimate, invoice, and
 * materials list. Never create a generic short-filler SKU or infer its price.
 * Placement ranking favors a 24-in deep base/tall filler or a 12-in deep wall
 * filler, then the closest cuttable height.
 */
function wrongLayerRank(masterCode: string, placement: CatalogFillerPlacement): number {
  const code = String(masterCode ?? "").toUpperCase();
  if (placement === "wall") return /^BF/.test(code) ? 1 : 0;
  if (placement === "base") return /^WF/.test(code) ? 1 : 0;
  return 0;
}

export function catalogFillerForGap(
  candidates: readonly CatalogFillerCandidate[],
  gapWidth: number,
  placement: CatalogFillerPlacement,
): CatalogFillerCandidate | null {
  if (!Number.isFinite(gapWidth) || gapWidth <= 0) return null;
  const desiredDepth = placement === "wall" ? 12 : 24;
  const desiredHeight = placement === "wall" ? 30 : placement === "tall" ? 96 : 34.5;
  const requiresThreeInchStock = gapWidth <= 3 + 0.001;

  return candidates
    .filter(isCatalogFiller)
    .filter((candidate) => !isBannedAutoDesignFiller(candidate))
    // AltaEuro's documented 2-7/8-inch "3-inch" overlay is nominal 3-inch stock, so it
    // also satisfies an exact 3-inch seam such as a blind-corner filler.
    .filter((candidate) => numberValue(candidate.width) + 0.001 >= gapWidth
      || (requiresThreeInchStock && isNominalThreeInchFillerStock(candidate)))
    // A 5/8-inch, 1-1/2-inch, or 3-inch installed seam is cut from and billed
    // as one real 3-inch stock filler. Do not silently substitute a smaller
    // accessory code or a wider filler when the line has no orderable 3-inch SKU.
    .filter((candidate) => !requiresThreeInchStock || isNominalThreeInchFillerStock(candidate))
    .sort((left, right) => {
      const widthDelta = numberValue(left.width) - numberValue(right.width);
      if (Math.abs(widthDelta) > 0.001) return widthDelta;
      // A base filler (BF..) does not go on the wall row when the line sells another board, and
      // a wall filler (WF..) not on the base row (Natura Maple report, Nov 19 2026).
      const layerDelta = wrongLayerRank(left.masterCode, placement) - wrongLayerRank(right.masterCode, placement);
      if (layerDelta !== 0) return layerDelta;
      const depthDelta = depthRank(left.depth, desiredDepth) - depthRank(right.depth, desiredDepth);
      if (Math.abs(depthDelta) > 0.001) return depthDelta;
      const leftHeight = recordedDimension(left.height) ?? desiredHeight;
      const rightHeight = recordedDimension(right.height) ?? desiredHeight;
      const leftHeightDelta = Math.abs(leftHeight - desiredHeight);
      const rightHeightDelta = Math.abs(rightHeight - desiredHeight);
      if (Math.abs(leftHeightDelta - rightHeightDelta) > 0.001) return leftHeightDelta - rightHeightDelta;
      return left.masterCode.localeCompare(right.masterCode);
    })[0] ?? null;
}

/**
 * Material-list name for a filler that is cut to the measured gap and billed as
 * its catalog stock width. The stock width is the SKU's width, never a wider
 * phrase copied from a vendor sentence (a 3" or 6" filler must not read as 12").
 */
export function fittedCatalogFillerDescription(
  candidate: Pick<CatalogFillerCandidate, "description" | "masterCode" | "width">,
  gapWidth: number,
): string {
  const stock = numberValue(candidate.width);
  const cut = formatEighthInches(gapWidth);
  const stockLabel = stock > 0 ? formatEighthInches(stock) : null;
  const base = stockLabel ? `Filler ${stockLabel} stock, cut to ${cut}` : `Filler, cut to ${cut}`;
  const miter = candidate.description?.match(/with\s+\d+(?:\.\d+)?°\s+miter.*$/i)?.[0];
  return miter ? `${base} ${miter}` : base;
}

/**
 * Complete recommendation for a measured nonstandard gap. The approved catalog
 * item remains the billing identity; only its installed width is trimmed to the
 * exact opening. Null means no active filler can cover the measured gap.
 */
export function catalogFillerSuggestion(
  candidates: readonly CatalogFillerCandidate[],
  gapWidth: number,
  placement: CatalogFillerPlacement,
): CatalogFillerSuggestion | null {
  const candidate = catalogFillerForGap(candidates, gapWidth, placement);
  if (!candidate) return null;
  const catalogWidth = numberValue(candidate.width);
  const installedWidth = Math.round(gapWidth * 1000) / 1000;
  return {
    candidate,
    gapWidth: installedWidth,
    catalogWidth,
    installedWidth,
    trimAmount: Math.max(0, Math.round((catalogWidth - installedWidth) * 1000) / 1000),
    description: fittedCatalogFillerDescription(candidate, installedWidth),
  };
}

/**
 * Legacy saved designs may contain generic FILL-* records with cabinetId=0.
 * Resolve only those filler records to the same active catalog item a new gap
 * placement would use; regular cabinets retain their persisted catalog ID.
 */
export function catalogFillerPricingId(
  cabinet: { masterCode: string; description?: string | null; category?: string | null; subCategory?: string | null; width: number; id?: number | null; cabinetId?: number | null; placement?: string | null },
  candidates: readonly CatalogFillerCandidate[],
): number | null {
  const persistedId = numberValue(cabinet.cabinetId ?? cabinet.id);
  const isFiller = isCatalogFiller({
    masterCode: cabinet.masterCode,
    description: cabinet.description ?? cabinet.masterCode,
    category: cabinet.category ?? null,
    subCategory: cabinet.subCategory ?? null,
  });
  if (!isFiller) return persistedId > 0 ? persistedId : null;
  const placement: CatalogFillerPlacement = cabinet.placement === "wall"
    ? "wall"
    : cabinet.placement === "tall" ? "tall" : "base";
  const installedWidth = numberValue(cabinet.width);
  const requiredStock = catalogFillerForGap(candidates, installedWidth, placement);
  // Rebase prior generic or smaller-stock short fillers as well: a physical
  // cut at or below 3 inches is one 3-inch catalog filler in every commerce
  // surface, even when an old saved design retained a smaller filler ID.
  if (installedWidth <= 3 + 0.001 && requiredStock) return requiredStock.id;
  const activePersisted = candidates.find((candidate) => candidate.id === persistedId);
  if (activePersisted && isCatalogFiller(activePersisted) && numberValue(activePersisted.width) + 0.001 >= installedWidth) {
    return persistedId;
  }
  return requiredStock?.id ?? null;
}
