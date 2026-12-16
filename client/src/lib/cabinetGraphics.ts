// Pure helpers that map a cabinet record to a 2D drawing type, an SEO-friendly
// image slug, and descriptive alt text. Kept framework-free so it is unit-testable.
import { parseCatalogNomenclature } from "@shared/catalogNomenclature";
import { parsedDrawerLayoutRows, standardBaseFaceReference } from "@shared/genericCabinetDrawerReference";
import { correctTwentyFourSingleDoor } from "@shared/twentyFourDoorFace";
import { isBaseAngleEndCabinet } from "./baseAngleEndLayout";
import { isPlainBaseCode } from "./plainBaseCode";
import { isWallAngleEndCabinet } from "./wallAngleEndLayout";
import { isCurvedOpenShelfCabinet } from "./curvedOpenShelf";

export type CabinetDrawingType =
  | "standard-door" // 1+ door box (base/wall/tall)
  | "drawer-base" // stacked drawer fronts
  | "microwave-base" // microwave opening over one configured drawer
  | "sink-base" // false tilt-out top panel + sink cutout indication
  | "appliance-garage" // tambour roll-up slats
  | "blind-corner" // L-shaped footprint (blind corner cabinets)
  | "diagonal-corner" // 45° room-corner front face (DCW, WDC, DCB, AG)
  | "wall-end-angle" // WAC/AW: wall-run end with one 45° door facing the room
  | "l-corner" // L-shaped corner with doors on angled face (LS, ER, CSB)
  | "corner-drawer-base" // L-shaped corner with stacked drawers on the main face (CDB-*)
  | "vanity" // vanity door/drawer combo
  | "ada" // ADA-height unit
  | "lazy-susan-tray" // shelf-mounted Chrome Tray insert for ERB easy-reach cabinets
  | "wall-microwave-kit" // WMS: open wall microwave cabinet kit with shelf insert
  | "shelf-insert" // WMSSHELF: individual WMS kit shelf insert
  | "accessory-strip" // moldings, fillers, shelves (thin)
  | "panel" // flat panels: skin panels, end panels, plywood panels (grain direction)
  | "decorative-door" // decorative door panels: match door style, go on island backs / cabinet sides
  | "glass-door" // glass-front wall cabinet
  | "pantry" // tall pantry: 4 doors split at 54" (2 bottom, 2 top)
  | "oven-tall" // tall oven cabinet: 2 upper doors + appliance opening + drawers
  | "triangle-corner" // right-triangle corner cabinet (WTC/BTC): single door on hypotenuse face
  | "end-angle" // end-of-run cabinet with an angled outer face, not a room corner
  | "end-return" // 24x24 base end-corner with two 12-inch return faces, not a room corner
  | "range-hood-front" // RHF: shallow sloped two-door cabinet hood front, not a metal appliance
  | "face-pattern"; // specialty open-front cabinet with slats / criss-cross / lattice / open pattern

export interface CabinetLike {
  masterCode?: string | null;
  description?: string | null;
  category?: string | null;
  subCategory?: string | null;
  width?: number | string | null;
  height?: number | string | null;
  depth?: number | string | null;
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
  isCornerCabinet?: boolean | null;
  placementType?: string | null;
  catalogImageUrl?: string | null;
  /** User-toggled in the design tool: render as open box with no door panels */
  noDoor?: boolean | null;
  /** Appliance opening position set in admin: 'top' | 'middle' | 'bottom' | null */
  openingType?: string | null;
  /** Door height in inches (used with openingType to calculate opening size) */
  doorHeight?: number | string | null;
  /** Drawer height in inches (height of each drawer front) */
  drawerHeight?: number | string | null;
  /** Door orientation: 'side-by-side' | 'stacked' | null */
  doorOrientation?: string | null;
  /** Corner type from admin config: 'triangle' | 'diagonal' | 'lazy-susan' | etc. */
  cornerType?: string | null;
  /** Explicit doors-per-row count for side-by-side rendering (null = auto) */
  doorsPerRow?: number | null;
  /** Drawer layout: 'stacked' (full-width, one above another) | 'side-by-side' (next to each other) | null */
  drawerLayout?: string | null;
  /** Oven type selected by user: 'single' | 'double' | null */
  ovenType?: "single" | "double" | null;
  /** Grain direction for panels: 'vertical' | 'horizontal' | null */
  grainDirection?: string | null;
  /** Whether this panel uses the door style image (decorative door panel) */
  isDecorativeDoor?: boolean | null;
  /** Face pattern for specialty open-front cabinets: 'slats' | 'criss-cross' | 'lattice' | 'open' | null */
  facePattern?: "slats" | "criss-cross" | "lattice" | "open" | null;
  /** Cabinet Config graphic type copied into a placed cabinet as customProfile. */
  graphicType?: string | null;
  /** Placed copy of Cabinet Config graphicType. */
  customProfile?: string | null;
}

export type VanityComboFaceLayout = {
  kind: "double-drawer-stack";
  sideDrawerCount: 3;
  centerDoorCount: 2;
  hasLongDrawerFront: true;
};

/**
 * Explicit face contract for the sourced VDDB48 vanity combo. VDB48 remains a
 * different master SKU and must not inherit this combo layout.
 */
export function resolvedVanityComboFaceLayout(
  cabinet: Pick<CabinetLike, "masterCode">,
): VanityComboFaceLayout | null {
  const code = String(cabinet.masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code === "VDDB48"
    ? { kind: "double-drawer-stack", sideDrawerCount: 3, centerDoorCount: 2, hasLongDrawerFront: true }
    : null;
}

/**
 * Resolves face counts without ever overwriting an authored Cabinet Config value.
 * A configured zero is meaningful: it suppresses generic descriptive/width-based
 * door or drawer inference for appliance openings and custom cabinets.
 */
export function resolveConfiguredFaceCounts(input: {
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
  hasConfiguredOpening?: boolean;
  inferredDoors: number;
  inferredDrawers: number;
}) {
  return {
    doors: input.numberOfDoors != null
      ? Math.max(0, input.numberOfDoors)
      : input.hasConfiguredOpening ? 0 : Math.max(0, input.inferredDoors),
    drawers: input.numberOfDrawers != null
      ? Math.max(0, input.numberOfDrawers)
      : input.hasConfiguredOpening ? 0 : Math.max(0, input.inferredDrawers),
  };
}

function toNum(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
}

/** Standard cabinet faces wider than 21 inches are split into two equal doors. */
export function standardDoorCountForFaceWidth(width: number | string | null | undefined): number {
  const measuredWidth = toNum(width);
  return measuredWidth !== null && measuredWidth > 21 ? 2 : 1;
}

function lc(v: string | null | undefined): string {
  return (v ?? "").toLowerCase();
}

function compactCabinetCode(masterCode: string | null | undefined): string {
  return String(masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * A base whose whole face is drawer fronts: 2DB / 2-DB / 2DBID / 2VDB / RB2DB,
 * and the 3- and 4-drawer equivalents. Tall pantries such as T2DB2494 start
 * with T and stay door cabinets.
 */
export function isDrawerBaseFamilyCode(masterCode: string | null | undefined): boolean {
  return drawerBaseFamilyDrawerCount(masterCode) != null;
}

/** 2, 3, or 4 for a drawer-base family code. Tall T2DB pantries do not match. */
export function drawerBaseFamilyDrawerCount(masterCode: string | null | undefined): number | null {
  const match = compactCabinetCode(masterCode).match(/^(?:RB|ADA)?([234])(?:DB|VDB)(?:ID)?\d/);
  return match ? Number(match[1]) : null;
}

/** The 2-DB family always has exactly two equal-height drawer fronts. */
export function isEqualHeightTwoDrawerBase(
  cabinet: Pick<CabinetLike, "masterCode" | "numberOfDrawers">,
  fallbackCount = 0,
): boolean {
  const code = compactCabinetCode(cabinet.masterCode);
  const drawerCount = Math.max(0, Number(cabinet.numberOfDrawers) || fallbackCount);
  return /^(?:RB|ADA)?2(?:DB|VDB)(?:ID)?\d/.test(code) && drawerCount === 2;
}

/**
 * A two-drawer base is two full-width fronts stacked one above the other,
 * equal height. This is the shared row contract for the elevation, the
 * schematic, the island, and the 3D front, so all of them agree. A saved
 * unequal drawerLayout does not turn the pair into a short drawer over a
 * tall one, and it never puts the two fronts side by side.
 */
export function twoDrawerBaseStackedRows(
  cabinet: Pick<CabinetLike, "masterCode" | "numberOfDrawers">,
  availableFaceHeightIn: number,
  fallbackCount = 0,
): Array<{ count: number; height: number }> | null {
  if (!isEqualHeightTwoDrawerBase(cabinet, fallbackCount)) return null;
  const height = Number(availableFaceHeightIn);
  const face = Number.isFinite(height) && height > 0 ? height : 30;
  const row = face / 2;
  return [{ count: 1, height: row }, { count: 1, height: row }];
}

/** WBC is a wall blind corner. Door side is the placement's swing, not a second SKU. */
export function isWallBlindCornerCabinet(
  cabinet: Pick<CabinetLike, "masterCode" | "description">,
): boolean {
  const code = String(cabinet.masterCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^WBC\d/.test(code)) return true;
  const description = String(cabinet.description ?? "").toLowerCase();
  return /(?:wall.*blind corner|blind corner.*wall)/.test(description);
}

/**
 * Standard 3-DB bases use one 6-inch utility drawer over two equal deeper
 * drawers. Active catalog rows intentionally leave drawerLayout/drawerHeight
 * empty, so this family fallback is the shared rendering contract.
 */
export function threeDrawerBaseRowHeights(
  cabinet: Pick<CabinetLike, "masterCode" | "numberOfDrawers">,
  availableFaceHeightIn: number,
  fallbackCount = 0,
): number[] | null {
  const code = compactCabinetCode(cabinet.masterCode);
  const drawerCount = Math.max(0, Number(cabinet.numberOfDrawers) || fallbackCount);
  if (!/^(?:RB|ADA)?3(?:DB|VDB)(?:ID)?\d/.test(code) || drawerCount !== 3 || !(availableFaceHeightIn > 0)) return null;
  const top = Math.min(6, availableFaceHeightIn / 3);
  const lower = (availableFaceHeightIn - top) / 2;
  return [top, lower, lower];
}

/** A 4-drawer base is four equal full-width fronts. No catalog row uses a short top drawer. */
export function fourDrawerBaseRowHeights(
  cabinet: Pick<CabinetLike, "masterCode" | "numberOfDrawers">,
  availableFaceHeightIn: number,
  fallbackCount = 0,
): number[] | null {
  const code = compactCabinetCode(cabinet.masterCode);
  const drawerCount = Math.max(0, Number(cabinet.numberOfDrawers) || fallbackCount);
  if (!/^(?:RB|ADA)?4(?:DB|VDB)(?:ID)?\d/.test(code) || drawerCount !== 4 || !(availableFaceHeightIn > 0)) return null;
  const row = availableFaceHeightIn / 4;
  return [row, row, row, row];
}

/**
 * Drawer-only face heights, top to bottom, in inches. Two-drawer bases are
 * equal. Three-drawer bases are a 6-inch top over two equal drawers.
 * Four-drawer bases are four equal fronts. Any other drawer count splits the
 * face equally. Each height is one full-width front.
 */
export function drawerOnlyFrontRowHeightsIn(
  cabinet: Pick<CabinetLike, "masterCode" | "numberOfDrawers">,
  availableFaceHeightIn: number,
  fallbackCount = 0,
): number[] {
  const count = Math.max(0, Number(cabinet.numberOfDrawers) || fallbackCount);
  if (!count || !(availableFaceHeightIn > 0)) return [];
  const two = twoDrawerBaseStackedRows(cabinet, availableFaceHeightIn, count);
  if (two) return two.map((row) => row.height);
  const three = threeDrawerBaseRowHeights(cabinet, availableFaceHeightIn, count);
  if (three) return three;
  const four = fourDrawerBaseRowHeights(cabinet, availableFaceHeightIn, count);
  if (four) return four;
  return Array.from({ length: count }, () => availableFaceHeightIn / count);
}

const WORD_NUM: Record<string, number> = {
  single: 1, one: 1, two: 2, double: 2, three: 3, triple: 3,
  four: 4, five: 5, six: 6,
};

/**
 * Resolve how many door panels and drawer fronts a cabinet should DRAW so that
 * the picture always agrees with the visible label. The catalog's numeric
 * `numberOfDoors` / `subCategory` fields are unreliable for some rows (e.g. a
 * 12" wall tagged "Double Door Wall" / doors=1 whose description clearly says
 * "Single Door"), so the human-readable DESCRIPTION is treated as the source of
 * truth, with numeric fields and width as fallbacks.
 */
/**
 * Door and drawer counts for a cabinet, from the Cabinet Config first.
 *
 * Owner rule: the per-cabinet door/drawer settings in the cabinet edit config are
 * the single source of truth. The 3D view and the elevation must read the count
 * straight from it for EVERY cabinet and never infer one from a SKU, a name, or a
 * hardcoded type. SB30 is configured 2 doors + 1 drawer, so it renders 2 doors and
 * 1 drawer.
 *
 * A configured value wins whenever the catalog actually authored one. The type
 * rules below stay as the fallback for the rows that carry no authored count, so
 * nothing that already renders correctly changes: they are reached only when the
 * config is silent.
 *
 * `cabinetConfigAuthored` is how a caller says "this row came from a configured
 * source". It is optional because a placed cabinet that merely carries the
 * numbers is authoritative on its own.
 */
/**
 * Base microwave cabinets (BMC / MB / BMW): an open microwave shelf over one
 * bottom drawer, never a hinged door face. The MB spelling is the same cabinet
 * as BMC/BMW; only the width differs.
 */
export function isMicrowaveBaseCabinet(cab: Pick<CabinetLike, "masterCode" | "description" | "subCategory" | "graphicType" | "customProfile">): boolean {
  const desc = lc(cab.description);
  const sub = lc(cab.subCategory);
  const code = lc(cab.masterCode);
  const graphic = lc(cab.graphicType ?? cab.customProfile);
  return /microwave base|base microwave/.test(`${desc} ${sub}`)
    || /^(?:bmc|mb|bmw)[-_]?\d/.test(code)
    || graphic === "base_microwave";
}

/**
 * A microwave base's opening sits at the top when Cabinet Config left
 * openingType blank. Authored top/middle/bottom values stay as written.
 */
export function resolvedMicrowaveBaseOpeningType(
  cab: Pick<CabinetLike, "masterCode" | "description" | "subCategory" | "graphicType" | "customProfile" | "openingType">,
): "top" | "middle" | "bottom" | null {
  const opening = (cab.openingType ?? "").trim().toLowerCase();
  if (opening === "top" || opening === "middle" || opening === "bottom") return opening;
  return isMicrowaveBaseCabinet(cab) ? "top" : null;
}

function resolveDoorDrawerCountsUncorrected(cab: CabinetLike & { cabinetConfigAuthored?: boolean | null }): {
  doors: number;
  drawers: number;
} {
  // If the user explicitly marked this cabinet as "no door", render as open box.
  if (cab.noDoor) return { doors: 0, drawers: 0 };

  const familyDrawers = drawerBaseFamilyDrawerCount(cab.masterCode);
  const describedDoors = /\b(?:single|double|two|three|four|\d+)\s*[- ]?doors?\b/.test(lc(cab.description));
  // 2DB / 3DB / 4DB (and vanity, range, and inner-drawer variants) are drawer
  // fronts only. A stored numberOfDoors of 2, or a saved side-by-side
  // drawerLayout, must not turn them into a door cabinet.
  if (familyDrawers != null && !describedDoors) {
    return { doors: 0, drawers: familyDrawers };
  }

  const nomenclature = parseCatalogNomenclature(cab.masterCode ?? "");
  const desc = lc(cab.description);
  const sub = lc(cab.subCategory);
  const code = lc(cab.masterCode);
  const w = toNum(cab.width);

  // ONE authority: the cabinet edit config, but only where the config actually
  // authored the face. A stale supplier count on a plain B-18 (numberOfDrawers 2
  // on a one-drawer base) is not an authored face, and neither is a bare BEC24
  // row — the code's own contract owns those. `cabinetConfigAuthored` is the
  // explicit signal; the authored-face field set below is the implicit one.
  const configuredDoors = cab.numberOfDoors == null ? null : Math.max(0, cab.numberOfDoors);
  const configuredDrawers = cab.numberOfDrawers == null ? null : Math.max(0, cab.numberOfDrawers);
  const hasAuthoredFaceConfig = cab.cabinetConfigAuthored === true
    || cab.openingType != null
    || cab.graphicType != null
    || cab.cornerType != null
    || cab.facePattern != null
    || cab.drawerLayout != null
    || cab.doorHeight != null
    || cab.drawerHeight != null
    || cab.doorOrientation != null
    || cab.doorsPerRow != null;
  // A quarter-octagon end cabinet and the RS-suffixed roll-out families keep their
  // coded contract even when the config carries numbers.
  const codeOwnsFace = isBaseAngleEndCabinet(cab)
    || (nomenclature.family === "base" && nomenclature.rollOutShelfCount != null)
    || standardBaseFaceReference(cab.masterCode) != null;
  if (hasAuthoredFaceConfig && !codeOwnsFace) {
    const layoutRows = parsedDrawerLayoutRows(cab.drawerLayout ?? null);
    return {
      doors: configuredDoors ?? 0,
      drawers: layoutRows ? layoutRows.reduce((sum, row) => sum + row.count, 0) : configuredDrawers ?? 0,
    };
  }

  // BA-24 / BEC24 / BAC24 is a quarter-octagon end cabinet: two doors on the
  // angled faces, no drawer. Stale one-door Config metadata does not change that.
  if (isBaseAngleEndCabinet(cab)) return { doors: 2, drawers: 0 };

  // Code owns the drawer contract for roll-out-shelf base families. A full-height
  // B##FH#RS cabinet has no utility drawer; a regular B###RS base keeps its one
  // drawer while the suffix records the shelf add-on count. Never infer a drawer
  // from generic width or stale source fields for either family.
  if (nomenclature.family === "base" && nomenclature.rollOutShelfCount != null) {
    const configuredDoors = Math.max(0, cab.numberOfDoors ?? 0);
    return {
      doors: configuredDoors > 0 ? configuredDoors : standardDoorCountForFaceWidth(w ?? nomenclature.expectedWidth),
      drawers: nomenclature.expectedDrawerCount ?? 0,
    };
  }

  // Microwave bases are an explicit Cabinet Config contract, not a generic
  // door-base inference. In particular BMC30 is configured as 0 doors and 1
  // drawer; never use the width fallback to invent two doors for it.
  if (isMicrowaveBaseCabinet(cab)) {
    return {
      doors: Math.max(0, cab.numberOfDoors ?? 0),
      drawers: Math.max(0, cab.numberOfDrawers ?? 1),
    };
  }

  // Exact B09–B48 door bases (including B-18 and B21-R spellings). Door and
  // top-drawer counts come from the generic catalog reference, not from a stale
  // numberOfDoors / numberOfDrawers pair. B21 and under is one door. B24–B30
  // are two doors over one full-width drawer. B33 and wider are two doors over
  // one row of two drawers. Specialty B-prefixed families (BFH, BMC, blind,
  // sink, drawer bases) do not match this code.
  const standardFace = standardBaseFaceReference(cab.masterCode);
  if (standardFace) {
    return {
      doors: standardFace.doors,
      drawers: standardFace.drawerRows.reduce((sum, row) => sum + row.count, 0),
    };
  }

  // 1) Drawers from the description, e.g. "3 Drawer Base", "with 4 Drawers".
  let drawers = 0;
  const drawerNum = desc.match(/(\d+)\s*[- ]?drawer/);
  if (drawerNum) drawers = parseInt(drawerNum[1], 10);
  else {
    const drawerWord = desc.match(/\b(single|two|double|three|triple|four|five|six)\s*[- ]?drawer/);
    if (drawerWord) drawers = WORD_NUM[drawerWord[1]] ?? 0;
  }
  if (drawers === 0 && (cab.numberOfDrawers ?? 0) > 0 && /drawer/.test(`${desc} ${sub}`)) {
    drawers = cab.numberOfDrawers ?? 0;
  }

  // 2) Doors from the description first ("Single Door", "Double Door", "2 Door").
  let doors = 0;
  const doorNum = desc.match(/(\d+)\s*[- ]?door/);
  if (doorNum) doors = parseInt(doorNum[1], 10);
  else {
    const doorWord = desc.match(/\b(single|two|double|three|triple|four)\s*[- ]?door/);
    if (doorWord) doors = WORD_NUM[doorWord[1]] ?? 0;
  }

  // 3) If the description/subCategory clearly indicates a PURE drawer base
  //    (e.g. "Two Drawer Base", subCategory="Drawer Base"), force doors=0 so
  //    the cabinet is never mis-classified as a door box. The numberOfDoors
  //    field in the DB is sometimes wrong (e.g. 2DB24 has numberOfDoors=2).
  //    IMPORTANT: a cabinet like "Double Door Single Drawer Base Cabinet" is NOT
  //    a pure drawer base — it has both doors AND drawers. Only treat it as a
  //    pure drawer base when the description starts with a drawer count (e.g.
  //    "Two Drawer Base", "3 Drawer Base") OR the masterCode is a drawer-base
  //    code (2DB24, DB-24-3, BD-15-3) AND the description has no door mention.
  const hasDoorMentionInDesc = /\b(single|double|two|three|four|\d+)\s*[- ]?door/.test(desc);
  const isPureDrawerBase =
    drawers > 0 &&
    !hasDoorMentionInDesc &&
    (/^(?:drawer base|\d+\s*drawer base|\w+\s+drawer base)/.test(sub) ||
      /^(?:db|bd)[-_]\d/.test(lc(cab.masterCode ?? "")) ||
      /^\d+db\d/i.test(lc(cab.masterCode ?? "")) ||
      isDrawerBaseFamilyCode(cab.masterCode) ||
      /^(?:DB|BD)\d/.test(compactCabinetCode(cab.masterCode)));
  if (isPureDrawerBase) {
    return { doors: 0, drawers };
  }

  // 4) Fall back to positive numeric fields, then to the shared 21-inch standard
  // face rule. Specialty families resolve before this generic fallback.
  // A zero is not a reliable no-door flag because it is the schema default; open
  // fronts use the explicit `noDoor` signal above.
  if (doors === 0) {
    const n = cab.numberOfDoors ?? 0;
    if (n > 0) doors = n;
  }
  if (doors === 0 && drawers === 0) {
    doors = standardDoorCountForFaceWidth(w);
  }

  return { doors, drawers };
}

/**
 * Door and drawer counts the designer and the catalog drawing actually use.
 * A 24" cabinet stored as one door is a data error (Tom, Nov 9 2026: there is
 * no single-door 24" cabinet) and is drawn as two doors. The SKU is unchanged.
 */
export function resolveDoorDrawerCounts(cab: CabinetLike & { cabinetConfigAuthored?: boolean | null; turnedSideways?: boolean | null }): {
  doors: number;
  drawers: number;
} {
  return applyDesignerFrontContract(cab, correctTwentyFourSingleDoor(cab, resolveDoorDrawerCountsUncorrected(cab)));
}

/** WD18 wall countertop-drawer cabinets really do sell drawers on the face. */
const WD18_COUNTERTOP_DRAWER_FACE = /^WD18(?:48|54|60)$/i;

/** True for the cabinets that hang on a wall above the counter (uppers). */
export function isWallCabinetPlacement(placement: string | null | undefined): boolean {
  return (placement ?? "").trim().toLowerCase() === "wall";
}

/**
 * A straight wall box: W3030, the short stacked tops W3012 / W3015 / W3018,
 * and the wall corner families. Fillers, panels, open shelves, and the WD18
 * countertop-drawer cabinet are not this family.
 */
export function isOrdinaryWallBoxCode(masterCode: string | null | undefined): boolean {
  const code = compactCabinetCode(masterCode);
  if (!code || WD18_COUNTERTOP_DRAWER_FACE.test(code)) return false;
  if (/^(?:WF|WEP|WPS|WOS|WEOS|WMS)/.test(code)) return false;
  return /^W(?:DC|BC|AC|ER|LS)?\d/.test(code);
}

/** W3012 / W3015 / W3018 (and the same heights on a placed row) are door boxes stacked on a wall run. */
export function isStackedWallTopBox(input: { masterCode?: string | null; height?: number | string | null }): boolean {
  const code = compactCabinetCode(input.masterCode);
  const coded = /^W(?:DC|BC|AC|ER|LS)?(\d{2})(12|15|18)/.exec(code);
  if (coded) return true;
  const height = toNum(input.height);
  return height != null && [12, 15, 18].some((nominal) => Math.abs(height - nominal) <= 0.6) && isOrdinaryWallBoxCode(input.masterCode);
}

function isAllDrawerBaseCode(masterCode: string | null | undefined): boolean {
  const code = compactCabinetCode(masterCode);
  return isDrawerBaseFamilyCode(masterCode) || /^(?:RB|ADA)?(?:DB|BD|VDB)\d/.test(code);
}

function baseKeepsItsOwnFace(cab: CabinetLike): boolean {
  const placement = (cab.placementType ?? "").trim().toLowerCase();
  if (placement === "tall" || placement === "appliance" || placement === "vanity") return true;
  if (isAllDrawerBaseCode(cab.masterCode)) return true;
  if (isMicrowaveBaseCabinet(cab) || isOvenTallCabinet(cab) || isBaseAngleEndCabinet(cab)) return true;
  const code = compactCabinetCode(cab.masterCode);
  if (/^(?:SB|CSB|FSB|VSB|CDB|BBC|BEC|BA)\d/.test(code)) return true;
  if (/vanity|sink|oven|corner drawer/i.test(`${cab.category ?? ""} ${cab.subCategory ?? ""} ${cab.description ?? ""}`)) return true;
  return false;
}

/**
 * A base whose doors were stacked and then stored as drawers. Valid bases are
 * a drawer over side-by-side doors, an all-drawer 2/3/4 DB, or a sink false
 * front. Two door panels piled up and labeled drawers are not one of those.
 */
export function stackedDoorsMislabeledAsDrawers(
  cab: CabinetLike,
  counts: { doors: number; drawers: number },
): boolean {
  if (cab.noDoor || baseKeepsItsOwnFace(cab)) return false;
  if (isWallCabinetPlacement(cab.placementType) || isOrdinaryWallBoxCode(cab.masterCode)) return false;
  const stackedDoors = (cab.doorOrientation ?? "").trim().toLowerCase() === "stacked"
    || (cab.doorsPerRow != null && cab.doorsPerRow <= 1 && counts.doors >= 2);
  if (!stackedDoors) return false;
  return (counts.drawers >= 2 && counts.doors === 0) || (counts.doors >= 2 && counts.drawers > 0);
}

function drawerOverDoorCounts(cab: CabinetLike): { doors: number; drawers: number } {
  const face = standardBaseFaceReference(cab.masterCode);
  if (face) {
    return { doors: face.doors, drawers: face.drawerRows.reduce((sum, row) => sum + row.count, 0) };
  }
  const width = toNum(cab.width);
  return {
    doors: standardDoorCountForFaceWidth(width),
    drawers: width != null && width >= 33 ? 2 : 1,
  };
}

/**
 * The face the designer is allowed to draw.
 * Wall boxes, including a stacked W3012/W3015/W3018 top, are doors only.
 * A base that stacked two doors and called them drawers becomes a drawer over
 * side-by-side doors. Drawer bases, sinks, and WD18 are left on their own rules.
 */
export function applyDesignerFrontContract<T extends { doors: number; drawers: number }>(
  cab: CabinetLike,
  counts: T,
): T {
  if (cab.noDoor) return counts;
  const wallBox = isWallCabinetPlacement(cab.placementType) || isOrdinaryWallBoxCode(cab.masterCode);
  if (wallBox && !WD18_COUNTERTOP_DRAWER_FACE.test(compactCabinetCode(cab.masterCode))) {
    const opening = Boolean(cab.openingType && cab.openingType !== "none");
    return wallCabinetDoorOnlyFace("wall", cab.masterCode, counts, cab.width, opening);
  }
  if (stackedDoorsMislabeledAsDrawers(cab, counts)) {
    return { ...counts, ...drawerOverDoorCounts(cab) };
  }
  return counts;
}

export type DesignerFrontPlacement = {
  placement?: string | null;
  masterCode?: string | null;
  description?: string | null;
  category?: string | null;
  subCategory?: string | null;
  width?: number | string | null;
  height?: number | string | null;
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
  drawerLayout?: string | null;
  doorOrientation?: "side-by-side" | "stacked" | null;
  doorsPerRow?: number | null;
  noDoor?: boolean | null;
  openingType?: string | null;
  cabinetId?: number;
};

export type DesignerFrontCatalogRow = {
  id?: number;
  masterCode?: string | null;
  description?: string | null;
  placement?: string | null;
  width?: number | string | null;
  height?: number | string | null;
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
};

function wallDoorSubstitute<T extends DesignerFrontCatalogRow>(
  item: DesignerFrontPlacement,
  catalog: readonly T[],
): T | null {
  const width = toNum(item.width);
  if (width == null) return null;
  const height = toNum(item.height);
  const candidates = catalog.filter((row) => isWallCabinetPlacement(row.placement)
    && isOrdinaryWallBoxCode(row.masterCode)
    && !isAllDrawerBaseCode(row.masterCode)
    && Math.abs((toNum(row.width) ?? -1) - width) <= 0.5);
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => {
    const aHeight = height == null ? 0 : Math.abs((toNum(a.height) ?? 0) - height);
    const bHeight = height == null ? 0 : Math.abs((toNum(b.height) ?? 0) - height);
    return aHeight - bHeight || (toNum(a.height) ?? 0) - (toNum(b.height) ?? 0);
  })[0] ?? null;
}

/**
 * Generated placements have to obey the face rules. A drawer SKU on a wall run
 * is replaced with the same-width wall door when the line sells one, otherwise
 * its drawers are removed. A base whose doors were stacked and labeled drawers
 * is rewritten to a drawer over side-by-side doors.
 */
export function enforceDesignerCabinetFronts<T extends DesignerFrontPlacement>(
  placed: readonly T[],
  catalog: readonly DesignerFrontCatalogRow[] = [],
): { placed: T[]; notes: string[] } {
  const notes: string[] = [];
  let changed = false;
  const next = placed.map((item) => {
    if (item.noDoor) return item;
    const placement = (item.placement ?? "").trim().toLowerCase();
    if (placement === "accessory" || placement === "appliance") return item;
    const asCabinet: CabinetLike = { ...item, placementType: item.placement ?? null };
    const wall = isWallCabinetPlacement(item.placement) || isOrdinaryWallBoxCode(item.masterCode);
    const wd18 = WD18_COUNTERTOP_DRAWER_FACE.test(compactCabinetCode(item.masterCode));
    if (wall && !wd18) {
      const substitute = isAllDrawerBaseCode(item.masterCode) ? wallDoorSubstitute(item, catalog) : null;
      const face = resolveDoorDrawerCounts({
        ...asCabinet,
        masterCode: substitute?.masterCode ?? item.masterCode,
        width: substitute?.width ?? item.width,
        placementType: "wall",
        numberOfDoors: substitute?.numberOfDoors ?? item.numberOfDoors,
        numberOfDrawers: substitute ? 0 : item.numberOfDrawers,
        drawerLayout: substitute ? null : item.drawerLayout,
      });
      const dirty = (item.numberOfDrawers ?? 0) > 0
        || (parsedDrawerLayoutRows(item.drawerLayout ?? null)?.length ?? 0) > 0
        || substitute != null;
      if (!dirty) return item;
      changed = true;
      const code = item.masterCode ?? "wall cabinet";
      if (substitute) {
        notes.push(`${code} is a drawer base on the wall run, so it was replaced with ${substitute.masterCode}.`);
        return {
          ...item,
          placement: "wall",
          cabinetId: substitute.id ?? item.cabinetId,
          masterCode: substitute.masterCode ?? item.masterCode,
          description: substitute.description ?? item.description,
          width: toNum(substitute.width) ?? item.width,
          height: toNum(substitute.height) ?? item.height,
          numberOfDoors: face.doors,
          numberOfDrawers: 0,
          drawerLayout: null,
          doorOrientation: face.doors > 1 ? "side-by-side" : item.doorOrientation,
          doorsPerRow: face.doors > 1 ? face.doors : item.doorsPerRow,
        };
      }
      notes.push(`${code} is a wall cabinet, so its drawer fronts were removed. Wall cabinets are doors only.`);
      return {
        ...item,
        placement: placement === "wall" ? item.placement : "wall",
        numberOfDoors: face.doors,
        numberOfDrawers: 0,
        drawerLayout: null,
      };
    }
    if (!stackedDoorsMislabeledAsDrawers(asCabinet, {
      doors: item.numberOfDoors ?? 0,
      drawers: item.numberOfDrawers ?? 0,
    })) return item;
    const face = resolveDoorDrawerCounts(asCabinet);
    changed = true;
    notes.push(`${item.masterCode ?? "Base"} had stacked doors labeled as drawers. It is now ${face.drawers} top drawer${face.drawers === 1 ? "" : "s"} over ${face.doors} door${face.doors === 1 ? "" : "s"}.`);
    return {
      ...item,
      numberOfDoors: face.doors,
      numberOfDrawers: face.drawers,
      doorOrientation: "side-by-side",
      doorsPerRow: face.doors,
      drawerLayout: null,
    };
  });
  return { placed: changed ? next : placed as T[], notes };
}

/**
 * A WALL CABINET IS DOORS ONLY (Tom, Nov 28 2026). A wall box is one door or a
 * pair of doors from the bottom rail to the top, so a drawer count on the row
 * must never carve a drawer front out of that face — the elevation, the 3D view
 * and the catalog drawing all have to agree on it.
 *
 * Only the WD18 countertop-drawer wall cabinet (a tall door over two shallow
 * lower drawers, a real product) keeps its drawers.
 *
 * Wall cabinets are one door or two doors, never a drawer (Tom, Dec 12 2026).
 * The former "drawer bank" exception for a wall row resolved to zero doors is
 * gone: stale rows such as a wall blind corner stored as 0 doors / 1 drawer drew
 * a drawer on top of the door. Such a row now draws doors by the 21-inch rule
 * (pass `width`; without it, one door). An open wall box (0 doors, 0 drawers)
 * stays open, and a wall cabinet whose face is an appliance opening (a
 * microwave wall cabinet) loses the drawer without gaining a door over it.
 */
export function wallCabinetDoorOnlyFace<T extends { doors: number; drawers: number }>(
  placement: string | null | undefined,
  masterCode: string | null | undefined,
  counts: T,
  width?: number | string | null,
  hasConfiguredOpening = false,
): T {
  const wallBox = isWallCabinetPlacement(placement) || isOrdinaryWallBoxCode(masterCode);
  if (!wallBox) return counts;
  if (counts.drawers <= 0) return counts;
  if (WD18_COUNTERTOP_DRAWER_FACE.test((masterCode ?? "").trim())) return counts;
  return {
    ...counts,
    doors: counts.doors > 0 || hasConfiguredOpening ? counts.doors : standardDoorCountForFaceWidth(width),
    drawers: 0,
  };
}

/**
 * A tall oven cabinet: 2 upper doors + oven opening + drawers at the bottom.
 * O-code (O339624), zero-prefixed (0309024), UOC and OC codes (OC339624,
 * "OC 33 96 24"), or oven tower/pantry/cabinet wording on a tall cabinet.
 * Shared by the 2D drawing type and the 3D view so they always agree.
 * Detection is intentionally broad on category: some distributors store these
 * as "Oven Cabinets", "Tall Cabinets", or just "Tall".
 */
export function isOvenTallCabinet(cab: Pick<CabinetLike, "masterCode" | "description" | "category" | "subCategory" | "placementType">): boolean {
  const cat = lc(cab.category);
  const sub = lc(cab.subCategory);
  const code = lc(cab.masterCode);
  const hay = `${sub} ${lc(cab.description)} ${code}`;
  const placementLc = lc(cab.placementType);
  const isTallPlacement = cat === "tall" || sub.includes("oven") || sub.includes("tower") || placementLc.includes("tall") || placementLc.includes("oven") || placementLc.includes("pantry");
  const isOvenCode = /^[o0]3\d{5}/.test(code) || /^uoc\d/.test(code) || /^oc\d{4}/.test(compactCabinetCode(cab.masterCode).toLowerCase());
  const isOvenKeyword = /oven.*tower|oven.*pantry|oven.*tall|tall.*oven|oven.*cabinet/.test(hay);
  return isOvenCode || (isOvenKeyword && isTallPlacement);
}

/**
 * Single or double for an oven cabinet. The choice made in the designer wins.
 * Without one, the description decides ("Double Oven Cabinet"), and otherwise
 * it is a single. "May be removed to accommodate double ovens" in a single
 * cabinet's description does not make it a double.
 */
export function resolvedOvenCabinetType(input: { ovenType?: "single" | "double" | null; description?: string | null }): "single" | "double" {
  if (input.ovenType === "single" || input.ovenType === "double") return input.ovenType;
  return /\bdouble[\s-]+oven\s+(?:cabinet|tower|pantry)\b/i.test(input.description ?? "") ? "double" : "single";
}

/** Every oven cabinet has two doors in its top (bridge) section. */
export const OVEN_CABINET_TOP_DOOR_COUNT = 2;

/**
 * THE OVEN CABINET RULE (owner, Dec 12 2026). One cabinet, three parts:
 *   top    — the bridge: always two doors, single and double alike;
 *   middle — the oven opening: one oven for a single, two for a double;
 *   bottom — drawers: three for a single, one for a double.
 * Oven cabinets are universal, so the drawer count follows the single/double
 * choice, never the catalog row's door or drawer numbers (O339624 was stored
 * as 0 / 0). The one exception is a distributor product whose source marks a
 * fixed drawer layout of its own (`sourceOvenDrawerLayout`, e.g. AEF
 * TOS2DB3084 "tall oven single, 2 drawer"); that product keeps its layout.
 * The 3D view, the 2D elevation, and the catalog drawing all use this.
 */
export function ovenCabinetFaceCounts(input: {
  ovenType?: "single" | "double" | null;
  description?: string | null;
  sourceOvenDrawerLayout?: boolean | null;
  drawerLayout?: string | null;
  numberOfDrawers?: number | null;
}) {
  const ovenType = resolvedOvenCabinetType(input);
  const usesSourceDrawerLayout = input.sourceOvenDrawerLayout === true && Boolean(input.drawerLayout?.trim());
  const sourceRows = usesSourceDrawerLayout ? parsedDrawerLayoutRows(input.drawerLayout ?? null) : null;
  const sourceDrawers = usesSourceDrawerLayout
    ? (sourceRows ? sourceRows.reduce((sum, row) => sum + row.count, 0) : Math.max(0, Number(input.numberOfDrawers) || 0))
    : 0;
  return {
    ovenType,
    ovenCount: ovenType === "double" ? 2 : 1,
    doors: OVEN_CABINET_TOP_DOOR_COUNT,
    drawers: sourceDrawers > 0 ? sourceDrawers : ovenType === "single" ? 3 : 1,
    usesSourceDrawerLayout: sourceDrawers > 0,
  };
}

/**
 * Decide which 2D front drawing best represents this cabinet, based on the
 * real catalog data (category / subCategory / counts / corner flag).
 * Order matters: most specific specialty types are checked first.
 */
export function cabinetDrawingType(cab: CabinetLike): CabinetDrawingType {
  const cat = lc(cab.category);
  const sub = lc(cab.subCategory);
  const code = lc(cab.masterCode);
  const desc = lc(cab.description);
  const graphic = lc(cab.graphicType);
  const hay = `${sub} ${desc} ${code}`;
  const nomenclature = parseCatalogNomenclature(cab.masterCode ?? "");
  // A plain straight base (B42, SB36, DB18...) is never a corner of any family,
  // whatever its description, sub-category or saved corner flag says. Without
  // this guard a 42" base whose text mentions "corner" was drawn — and therefore
  // pooled — as a blind corner.
  const plainBaseCode = isPlainBaseCode(cab.masterCode);

  // Chrome Tray 33/36 are shelf-mounted lazy-Susan inserts for matching ERB
  // easy-reach corner cabinets. The normalized code defines the compatibility,
  // so render one neutral, reusable technical tray instead of generic trim.
  if (/^chrometray(?:33|36)$/.test(code.replace(/[^a-z0-9]/g, ""))) {
    return "lazy-susan-tray";
  }

  // WMSSHELF is the separately sold shelf insert for WMS3018. Its code is not
  // interchangeable with the full microwave cabinet kit.
  if (/^wmsshelf$/.test(code.replace(/[^a-z0-9]/g, ""))) {
    return "shelf-insert";
  }

  // WMS3018 is an open 30 × 18 × 12 wall microwave cabinet kit with an
  // individual shelf insert. It is not a two-door wall box; its code owns the
  // open frame and lower shelf platform.
  if (/^wms\d+$/.test(code.replace(/[^a-z0-9]/g, "")) || /wall microwave cabinet kit/.test(hay)) {
    return "wall-microwave-kit";
  }

  // RHF30/RHF36 are cataloged wall-cabinet hood fronts, not an appliance hood.
  // The supplied Ashford drawing defines their shallow 9/12-inch cabinet box,
  // sloped pair of wood doors, and lower fascia. Keep this distinct from a
  // stainless HOOD-* appliance and from an ordinary rectangular wall cabinet.
  if (/^rhf[-_]?\d+$/.test(code) || /range\s*hood\s*front/.test(hay)) {
    return "range-hood-front";
  }

  // A curved open end shelf (BES12, graphicType curved-open-shelf) is not a
  // BA/BEC angled end, even when its subcategory still says "Base End Cabinet".
  // Elevation already has a vector profile for `curved-open-shelf`; skip the
  // end-angle detectors so that profile can own the face.
  const curvedOpenEndShelf = isCurvedOpenShelfCabinet(cab);

  // BA-24 / BEC24 / BAC24 is the quarter-octagon end cabinet. The exact code
  // beats a stale square, diagonal, or two-face return override.
  if (!curvedOpenEndShelf && isBaseAngleEndCabinet(cab)) return "end-angle";

  // WAC1230/WAC1236/WAC1242 and AW aliases. Cabinet Config's wall_angle profile
  // is the same family. This is a wall-run end, not the BA-24 quarter-octagon.
  if (isWallAngleEndCabinet(cab)) return "wall-end-angle";
  if (graphic === "end-angle" || graphic === "base_end_angle") {
    return "end-angle";
  }
  // Canonical BEC24 is the source-specified 30 × 34½ × 24 end-of-run cabinet
  // with one 45-degree angled end and one door. Some already-saved records
  // still carry the historic `base_end_return` graphic token, which drew two
  // folded 12-inch faces. Reinterpret only this confirmed family as its one
  // physical angled end; leave generic end-return profiles for unrelated
  // Cabinet Config records.
  if (
    (/^(?:base_)?end[_-]?return$/.test(graphic) || graphic === "base_end_return")
    && (/^(?:bec|ba)[-_]?\d/.test(code) || /base end (?:cabinet|angle)/.test(`${sub} ${desc}`))
  ) {
    return "end-angle";
  }
  if (/^(?:base_)?end[_-]?return$/.test(graphic) || graphic === "base_end_return") {
    return "end-return";
  }

  // Face-pattern override: admin-set facePattern takes priority over all other detection.
  // Auto-detect by code prefix — only CONFIRMED rack/open-front codes:
  //   WRC (wine rack combo), WXR (wine cross rack), WWC (wine wall cabinet),
  //   LWR (lattice wine rack), PR (plate rack), WPR (wall plate rack).
  // NOTE: WR* is a WALL REFRIGERATOR cabinet — do NOT include it here.
  if (
    cab.facePattern ||
    /^(wrc[-_]?|wxr[-_]?|wwc[-_]?|lwr[-_]?|wpr[-_]?|pr[-_]?)\d/.test(code)
  ) {
    return "face-pattern";
  }

  // Real cabinet families are never accessory strips, even if their description
  // mentions words like "shelf" or "panel" (e.g. "...Base Cabinet with Adjustable Shelf").
  const isRealCabinetFamily = ["base", "wall", "tall", "vanity", "ada"].includes(cat);

  // Panels: skin panels, end panels, plywood panels, refrigerator panels.
  // Detected by subCategory/description keywords. Must be checked BEFORE accessory-strip.
  if (
    !isRealCabinetFamily &&
    /^(?:wsv|plyeb)[-_]?\d|skin(?:\s*\/\s*scribe)?\s*(?:veneer\s*)?panel|end panel|plywood(?:\s+edge-banded)?\s+(?:board|panel)|refrigerator panel|\bpanel\s*\d|\bwsp\b|\brsp\b|\brw\b|\bdep\b|\bbep\b/.test(hay)
  ) {
    // Check if it's a decorative door panel (has door style) vs flat plywood panel
    if (cab.isDecorativeDoor || /decorative|door panel|dec\s*end|dep-|bep-/.test(hay)) {
      return "decorative-door";
    }
    return "panel";
  }

  // Accessories: moldings, fillers, shelves, light/base rail, toe kick.
  // The keyword heuristic only applies as a fallback for items NOT already in a
  // real cabinet category; explicit category==="accessory" always wins.
  if (
    cat === "accessory" ||
    (!isRealCabinetFamily &&
      /moulding|molding|filler|shelf|light rail|base rail|toe kick|scribe|valance/.test(
        hay,
      ))
  ) {
    return "accessory-strip";
  }

  // Appliance garage (tambour roll-up). Check before generic wall/door.
  if (/appliance garage|tambour|garage/.test(hay)) {
    return "appliance-garage";
  }

  // Corner drawer base (CDB-*): L-shaped footprint with stacked drawers on the main face.
  // Must be detected BEFORE the generic blind-corner check.
  const { doors: _cdbDoors, drawers: _cdbDrawers } = resolveDoorDrawerCounts(cab);
  if (/^cdb[-_]?\d/.test(code) || (/corner.*drawer.*base|corner drawer base/.test(hay) && _cdbDrawers > 0 && _cdbDoors === 0)) {
    return "corner-drawer-base";
  }

  // BEC24 is the exact source-specified 30-inch base end cabinet. Its body
  // mates to a base run and its exposed end is one 45-degree angled panel with
  // a single 17½-inch door—never a room corner or two folded return faces.
  if (
    !curvedOpenEndShelf && (
      /base end corner|base end cabinet|end corner return|base end angle/.test(sub) ||
      /^(?:bec|ba)[-_]?\d/.test(code) ||
      /base end corner/.test(hay)
    )
  ) {
    return "end-angle";
  }
  // Other base-angle products remain a one-face end-of-run angled cabinet.
  if (!curvedOpenEndShelf && /base angle.*end of run|base end (?:angle|cabinet)/.test(hay)) {
    return "end-angle";
  }

  // Cabinet Config is the source of truth for intentionally configured corner
  // geometry. These settings must work even when a supplier uses a neutral SKU
  // or description that does not carry the usual corner prefix — except on a
  // plain straight base, which is never a corner.
  if (!plainBaseCode) {
    if (cab.cornerType === "diagonal" || cab.cornerType === "pie-cut") return "diagonal-corner";
    if (cab.cornerType === "blind-corner") return "blind-corner";
    if (cab.cornerType === "l-shape" || cab.cornerType === "lazy-susan") {
      return "l-corner";
    }
  }

  // Triangle corner cabinets: right-triangle footprint, single door on hypotenuse face (WTC/BTC)
  // Must be detected BEFORE diagonal-corner and l-corner checks.
  if (cab.cornerType === "triangle" || (!plainBaseCode && /^(wtc|btc)/.test(code))) {
    return "triangle-corner";
  }

  // Diagonal corner cabinets: 45° angled front face (DCW, WDC, KWD, DCB, DCFF, AW, AG, CAG).
  // A plain B/SB/DB/3DB code never reaches this family, even when its description
  // says "corner" or "diagonal".
  if (!plainBaseCode && (/^(dcw|wdc|kwd|dcb|dcff|aw[-\d]|ag[-\d]|cag)/.test(code) || code.includes("dcw") || code.includes("wdc") || /diagonal|angled (wall|corner)|appliance garage/.test(hay))) {
    return "diagonal-corner";
  }

  // LS lazy-Susan cabinets use the confirmed two-leg L-corner form: 36-inch
  // wall sides with one 12-inch return front on each exposed side. Easy-reach
  // cabinets use the same L-corner elevation contract.
  const isBlind = !plainBaseCode && (/^(bbc|wbc|bbl|bbr|wbl|wbr)/.test(code) || /-blind|blind/.test(code) || /blind\s*corner/.test(hay));
  // Explicit code-prefix detection for LS## (e.g. LS3612, LS3312), BER## (e.g. BER33, BER36),
  // and ERB## (e.g. ERB33, ERB36). These may not have isCornerCabinet=true in the DB.
  const isLazySusan = !plainBaseCode && (/^(lsb?)\d/.test(code) || /lazy\s*susan/.test(hay));
  if (isLazySusan) return "l-corner";
  const isBerOrErb = !plainBaseCode && /^(ber|erb)\d/.test(code);
  if (!isBlind && (isBerOrErb || (!plainBaseCode && cab.isCornerCabinet) || (!plainBaseCode && /corner|easy reach/.test(hay)))) {
    return "l-corner";
  }

  // Blind corner cabinets: standard rectangular footprint with hidden portion
  if (isBlind || (!plainBaseCode && /blind corner/.test(hay))) {
    return "blind-corner";
  }

  // Sink base (false front tilt-out + sink cutout indication).
  if (/sink base|sink/.test(hay) && /base|vanity/.test(`${cat} ${sub} ${desc}`)) {
    return "sink-base";
  }

  // Microwave bases are a dedicated front: a microwave opening over the
  // configured drawer(s). They are not normal door bases, even where a supplier
  // description omits the cabinet's zero-door count.
  if (isMicrowaveBaseCabinet(cab)) {
    return "microwave-base";
  }

  // ADA is a positional accessibility modifier, not a replacement face layout.
  // ADA-3DB15 and 3DB15ADA therefore use the same three-drawer elevation;
  // generic ADA bases still retain the neutral ADA-height door-box drawing below.
  if (
    nomenclature.isAdaAccessible
    && (nomenclature.adaProductKind === "three-drawer-base" || nomenclature.adaProductKind === "three-drawer-vanity-base")
  ) {
    return "drawer-base";
  }

  // Glass-front wall cabinets.
  if (/glass/.test(hay)) {
    return "glass-door";
  }

  // ADA units (shallower / lower) — only when not already a more specific type.
  if (cat === "ada" || /\bada\b/.test(hay)) {
    return "ada";
  }

  // Vanity units.
  if (cat === "vanity" || /vanity/.test(hay)) {
    return "vanity";
  }

  // Drawer base: all-drawer fronts (no doors). Use the description-driven
  // resolver so the type matches the label (e.g. "3 Drawer Base").
  const { doors, drawers } = resolveDoorDrawerCounts(cab);
  if (/drawer base/.test(`${sub} ${desc}`) && doors === 0) {
    return "drawer-base";
  }
  if (drawers > 0 && doors === 0) {
    return "drawer-base";
  }

  // Oven tall cabinets: O-code tall cabinets (e.g. O309024) — 2 upper doors +
  // appliance opening + drawers at bottom. Must be detected BEFORE the generic
  // pantry check so they don't fall through as a plain 4-door pantry.
  // Detection is intentionally broad: O-code pattern OR oven keyword in any field,
  // regardless of category value (some distributors store these as "Oven Cabinets",
  // "Tall Cabinets", or just "Tall" — all should render as oven-tall).
  if (isOvenTallCabinet(cab)) {
    return "oven-tall";
  }

  // Tall/pantry cabinets: 4-door split at 54" (2 bottom, 2 top).
  if (cat === "tall") {
    return "pantry";
  }

  // Default: a door box (with optional top drawer handled by the renderer).
  return "standard-door";
}

/**
 * Sub-grouping used by the designer's "Base" palette tab so floor cabinets are
 * organized logically instead of one long list. Five ordered buckets:
 *   1. base       — standard door base cabinets (the most common)
 *   2. drawer     — all-drawer drawer bases
 *   3. sink       — sink/farmhouse/vanity-sink fronts
 *   4. full-height — full-height door bases (BFH/B-FH/TFHB/HB families)
 *   5. specialty  — everything else that's still a base box (blind/lazy-susan
 *                   corners that land on the Base tab, microwave/oven/trash
 *                   bases, spice pull-outs, end/wine/desk specialty units, ADA)
 *
 * Pure + framework-free so it is unit-testable. Order of checks matters: the
 * sink signals win, then full-height identity, specialty, drawer, and plain base.
 */
export type BaseSubGroup = "base" | "drawer" | "sink" | "full-height" | "specialty";

export function baseSubGroup(cab: CabinetLike): BaseSubGroup {
  const code = lc(cab.masterCode);
  const sub = lc(cab.subCategory);
  const desc = lc(cab.description);
  const hay = `${sub} ${desc} ${code}`;
  const type = cabinetDrawingType(cab);

  // The quarter-octagon end cabinet is a dedicated run end, not an ordinary base.
  if (isBaseAngleEndCabinet(cab)) return "specialty";

  // 1) Sink fronts/bases first — a sink base often also has drawers/doors, so it
  //    must be classified before the drawer/standard checks.
  if (
    type === "sink-base" ||
    /\bsink\b/.test(hay) ||
    /^(?:ada-)?f?sb[-_ ]?\d/.test(code) ||
    /^csb[-_ ]?\d/.test(code) ||
    /^(?:uv-)?sbf[-_ ]?\d/.test(code) ||
    /^(?:ada-)?vsd?[-_ ]?\d/.test(code)
  ) {
    return "sink";
  }

  // 2) Full-height door bases. The description and authored sub-category are
  // authoritative; code fallbacks cover common distributor forms including
  // BFH-12, B12FH/B12FHD/B12FHTD, TFHB-12, and HB-12. Sink stays first so a
  // full-height vanity sink cabinet remains in Sink Bases.
  if (
    /\bfull[-\s]?height\b/.test(hay) ||
    /^(?:bfh|tfhb|hb)[-_ ]?\d/.test(code) ||
    /^b\d+(?:fh|fhd|fhtd)/.test(code)
  ) {
    return "full-height";
  }

  // 3) Specialty bases: corners that fall on the Base tab, appliance bases
  //    (microwave/oven/trash/waste), spice pull-outs, blind/lazy-susan, ADA,
  //    end/wine/desk and other non-standard boxes. A plain straight base is
  //    never specialty on the strength of words in its description: a B42 whose
  //    text says "corner" or "blind" stays in the ordinary base bucket so the
  //    straight-base pool keeps it and Auto-Design cannot substitute a corner.
  const plainBaseCode = isPlainBaseCode(cab.masterCode);
  if (
    type === "blind-corner" ||
    type === "diagonal-corner" ||
    type === "l-corner" ||
    type === "corner-drawer-base" ||
    type === "appliance-garage" ||
    type === "ada" ||
    (!plainBaseCode && cab.isCornerCabinet) ||
    (!plainBaseCode && /blind|lazy susan|easy reach|diagonal|corner/.test(hay)) ||
    /microwave|\boven\b|trash|waste|recycl/.test(hay) ||
    /spice|pull[- ]?out|pullout|roll[- ]?out|tray base/.test(hay) ||
    /\bada\b/.test(hay) ||
    /end (?:shelf|panel|base)|angle|wine|desk|peninsula base|appliance base/.test(
      hay,
    )
  ) {
    return "specialty";
  }

  // 4) Drawer bases: ALL-drawer fronts only. We must NOT catch standard door
  //    bases that happen to include one drawer (e.g. B-24 = "Double Door Single
  //    Drawer Base Cabinet"): those are regular bases and belong in the "base"
  //    bucket. So classify as drawer ONLY when the drawing type is a drawer base,
  //    or the subCategory is exactly "Drawer Base" (the catalog's own all-drawer
  //    designation). The loose /drawer base/ description match is intentionally
  //    dropped because descriptions like "...Single Drawer Base Cabinet" contain
  //    that substring while still being door bases.
  //    Some catalog rows are mis-tagged subCategory="Drawer Base" while actually
  //    being single-door full-height bases (e.g. BFH-12/15/18, doors=1). A real
  //    drawer base has NO doors, so require a 0-door box before trusting the tag.
  const { doors: ddDoors, drawers: ddDrawers } = resolveDoorDrawerCounts(cab);
  if (
    type === "drawer-base" ||
    (/^drawer base$/.test(sub.trim()) && ddDoors === 0 && ddDrawers >= 1)
  ) {
    return "drawer";
  }

  // 5) Everything else is a standard door base.
  return "base";
}

/**
 * A short, shopper-facing type label that ALWAYS agrees with the drawing.
 * The catalog's `subCategory` is sometimes wrong (a single-door wall tagged
 * "Double Door Wall"), so when the description clearly states the door/drawer
 * count we derive the label from the description instead.
 */
export function cabinetTypeLabel(cab: CabinetLike): string {
  const cat = lc(cab.category);
  const sub = (cab.subCategory ?? "").trim();
  const desc = lc(cab.description);
  const type = cabinetDrawingType(cab);
  const { doors, drawers } = resolveDoorDrawerCounts(cab);

  const placement =
    cat === "wall" ? "Wall" :
    cat === "tall" ? "Tall" :
    cat === "vanity" ? "Vanity" :
    cat === "ada" ? "ADA" :
    cat === "accessory" ? "Accessory" : "Base";

  if (type === "drawer-base") {
    return drawers > 0 ? `${drawers}-Drawer ${placement}` : `Drawer ${placement}`;
  }
  if (type === "microwave-base") return "Microwave Base Cabinet";
  if (type === "wall-microwave-kit") return "Wall Microwave Cabinet Kit";
  if (type === "shelf-insert") return "Microwave Cabinet Shelf Insert";
  if (type === "range-hood-front") return "Range Hood Front";
  if (type === "sink-base") return `Sink ${placement === "Vanity" ? "Vanity" : "Base"}`;
  if (type === "blind-corner") return `Blind Corner ${placement}`;
  if (type === "wall-end-angle") return "Angled Wall End Cabinet";
  if (type === "diagonal-corner") return `Diagonal Corner ${placement}`;
  if (type === "end-angle") return "Base End Cabinet — 45° Angled End";
  if (type === "end-return") return "Base End Corner Cabinet";
  if (type === "l-corner") return /lazy susan/.test(desc) ? `Lazy Susan ${placement}` : `Corner ${placement}`;
  if (type === "corner-drawer-base") return `Corner Drawer ${placement}`;
  if (type === "appliance-garage") return "Appliance Garage";
  if (type === "glass-door") return doors >= 2 ? `Double Glass Door ${placement}` : `Single Glass Door ${placement}`;
  if (type === "accessory-strip") return sub || "Trim / Accessory";
  if (type === "panel") {
    if (/skin/.test(desc)) return "Skin Panel";
    if (/end panel/.test(desc)) return "End Panel";
    if (/refrigerator/.test(desc)) return "Refrigerator Panel";
    return sub || "Flat Panel";
  }
  if (type === "decorative-door") {
    if (/end/.test(desc)) return "Decorative End Panel";
    return sub || "Decorative Door Panel";
  }

  // Standard door box: name by door count so it matches the drawing.
  if (type === "standard-door") {
    const doorWord = doors >= 2 ? "Double Door" : "Single Door";
    if (placement === "Vanity" || placement === "ADA") return `${doorWord} ${placement}`;
    return `${doorWord} ${placement}`;
  }
  return sub || `${placement} Cabinet`;
}

/** Slugify a string into an SEO-friendly, hyphenated token. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/["'']/g, "") // drop quotes/inch marks
    .replace(/[^a-z0-9]+/g, "-") // non-alphanumerics -> hyphen
    .replace(/^-+|-+$/g, "") // trim hyphens
    .replace(/-{2,}/g, "-"); // collapse repeats
}

/**
 * SEO-friendly image slug/key for a model, e.g.
 * "Drawer Base 12" + DB-12-3  ->  "drawer-base-12-db-12-3".
 * Uses the description (truncated) plus the unique master code so it is both
 * descriptive and unique.
 */
export function cabinetImageSlug(cab: CabinetLike): string {
  const descPart = slugify((cab.description ?? "").split(/[.,;]/)[0] ?? "").slice(0, 60);
  const codePart = slugify(cab.masterCode ?? "");
  const joined = [descPart, codePart].filter(Boolean).join("-");
  return joined || codePart || "cabinet";
}

/**
 * Human-readable alt text for accessibility + SEO, e.g.
 * 'Drawer Base 12" (DB-12-3) — 3-drawer base cabinet'.
 */
export function cabinetAltText(cab: CabinetLike): string {
  const code = cab.masterCode ?? "";
  if (isBaseAngleEndCabinet(cab)) {
    return `${code} — 24 inch quarter-octagon base angle end cabinet with two angled doors`;
  }
  const w = toNum(cab.width);
  const type = cabinetDrawingType(cab);
  const nomenclature = parseCatalogNomenclature(code);
  const { doors, drawers } = resolveDoorDrawerCounts(cab);

  const widthPart = w ? `${w}"` : "";
  const namePart = (cab.description ?? "").split(/[.,;]/)[0]?.trim() || cab.subCategory || "Cabinet";

  const bits: string[] = [];
  bits.push(namePart);
  if (widthPart && !namePart.includes(widthPart)) bits.push(widthPart);
  const head = bits.join(" ").trim();

  const detailMap: Record<CabinetDrawingType, string> = {
    "standard-door": doors > 0 ? `${doors}-door cabinet` : "cabinet",
    "drawer-base": drawers > 0 ? `${drawers}-drawer base cabinet` : "drawer base cabinet",
    "microwave-base": "microwave base cabinet with appliance opening and bottom drawer",
    "sink-base": "sink base cabinet with false tilt-out front",
    "appliance-garage": "appliance garage with tambour door",
    "blind-corner": "blind corner cabinet",
    "wall-end-angle": "angled wall end cabinet with one diagonal door",
    "diagonal-corner": "diagonal corner cabinet with angled front",
    "end-angle": "base end cabinet with angled outer face",
    "end-return": "24-by-24 base end-corner cabinet with two 12-inch return faces",
    "l-corner": "L-shaped corner cabinet",
    "corner-drawer-base": "corner drawer base cabinet",
    vanity: "vanity cabinet",
    ada: "ADA-compliant cabinet",
    "lazy-susan-tray": "shelf-mounted chrome tray insert for an easy-reach corner cabinet",
    "wall-microwave-kit": "open wall microwave cabinet kit with shelf insert",
    "shelf-insert": "individual shelf insert for a wall microwave cabinet kit",
    "range-hood-front": "shallow sloped two-door range hood front with lower fascia",
    "accessory-strip": "accessory / trim",
    "panel": "flat panel (skin panel / end panel)",
    "decorative-door": "decorative door panel",
    "glass-door": "glass-front wall cabinet",
    "pantry": "tall pantry cabinet with 4 doors",
    "oven-tall": "tall oven cabinet with appliance opening",
    "triangle-corner": "right-triangle corner cabinet with single door on angled face",
    "face-pattern": "specialty open-front cabinet",
  };

  let detail = detailMap[type];
  if (nomenclature.family === "base" && nomenclature.rollOutShelfCount != null) {
    const shelfLabel = `${nomenclature.rollOutShelfCount} roll-out ${nomenclature.rollOutShelfCount === 1 ? "shelf" : "shelves"}`;
    detail = nomenclature.isFullHeightBase
      ? `full-height base cabinet with no drawer and ${shelfLabel}`
      : `base cabinet with ${drawers} drawer${drawers === 1 ? "" : "s"} and ${shelfLabel}`;
  }
  // Corner cabinets share one L-shaped drawing, but the accessible label should
  // reflect the actual mechanism (lazy-Susan / easy-reach / corner sink) rather
  // than always saying "blind corner cabinet".
  if (type === "blind-corner" || type === "l-corner" || type === "diagonal-corner") {
    const hay = `${cab.description ?? ""} ${cab.subCategory ?? ""} ${cab.masterCode ?? ""}`.toLowerCase();
    if (/lazy\s*-?\s*susan|\blsb?\d/.test(hay)) detail = "lazy-Susan corner base cabinet with diagonal front";
    else if (/easy reach|easy-reach|\berb\b/.test(hay)) detail = "easy-reach corner base cabinet";
    else if (/corner sink|sink/.test(hay)) detail = "corner sink base cabinet";
    else if (/diagonal/.test(hay)) detail = "diagonal corner cabinet";
  }
  const codePart = code ? `(${code})` : "";
  return [head, codePart, "—", detail].filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
}
