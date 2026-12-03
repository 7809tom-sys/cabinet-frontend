/**
 * Size and visibility of the stainless bottom grid drawn inside a Pelican bowl.
 *
 * The grid stays a cart line (`sinkBottomGrid.ts`). This module only decides
 * whether the 3D view should draw one, and how large it is. It never creates a
 * placed fixture, and it never reads `pelican_sink_packages` — that table has
 * no bowl dimensions.
 *
 * Double bowls: Pelican's grid SKU names the sink model, not a bowl, and no
 * verified profile publishes a second grid for the other bowl. One purchased
 * grid is therefore drawn in the larger bowl only. Equal bowls are a tie, so
 * the first bowl gets it and the grid is not drawn twice.
 */
import { verifiedPelicanSinkProfile, type VerifiedPelicanSinkProfile } from "./pelicanFixtureProfiles";
import { bottomGridSinkModels, sinkModelCode } from "./sinkBottomGrid";

/** Inset from each verified bowl wall. Halfway between the 1/2 in and 1 in bounds. */
export const SINK_BOTTOM_GRID_INSET_IN = 0.75;

export const SINK_BOTTOM_GRID_ROD_SPACING_IN = 1.25;
export const SINK_BOTTOM_GRID_ROD_DIAMETER_IN = 0.12;
export const SINK_BOTTOM_GRID_FRAME_DIAMETER_IN = 0.16;
export const SINK_BOTTOM_GRID_FOOT_DIAMETER_IN = 0.28;
export const SINK_BOTTOM_GRID_FOOT_HEIGHT_IN = 0.2;

export type BottomGridLayout = {
  /** 0-based bowl the grid sits in. */
  bowlIndex: number;
  /** Grid footprint in inches, already inset from the verified bowl walls. */
  widthIn: number;
  depthIn: number;
  insetIn: number;
  rodCount: number;
  rodSpacingIn: number;
  rodDiameterIn: number;
  frameDiameterIn: number;
  footDiameterIn: number;
  footHeightIn: number;
};

type BowlSize = { widthIn: number; depthIn: number; heightIn: number };

function finitePositive(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Parallel rods across the grid's width. At least three when the span allows it. */
export function bottomGridRodCount(widthIn: number, frameDiameterIn = SINK_BOTTOM_GRID_FRAME_DIAMETER_IN): number {
  const inner = widthIn - frameDiameterIn;
  if (!(inner > 1)) return 0;
  return Math.max(3, Math.round(inner / SINK_BOTTOM_GRID_ROD_SPACING_IN));
}

function bowlsOf(profile: VerifiedPelicanSinkProfile): BowlSize[] {
  const count = profile.bowlCount === 2 ? 2 : 1;
  return Array.from({ length: count }, (_, index) => ({
    widthIn: profile.bowlWidthsIn?.[index] ?? profile.bowlWidthIn,
    depthIn: profile.bowlDepthsIn?.[index] ?? profile.bowlDepthIn,
    heightIn: profile.bowlHeightsIn?.[index] ?? profile.bowlHeightIn,
  }));
}

/**
 * The one bowl that receives the single published grid. The larger floor area
 * wins. A tie keeps the first bowl.
 */
export function bottomGridBowlIndex(bowls: readonly { widthIn: number; depthIn: number }[]): number {
  let chosen = 0;
  let chosenArea = -1;
  bowls.forEach((bowl, index) => {
    const area = bowl.widthIn * bowl.depthIn;
    if (area > chosenArea + 1e-6) {
      chosen = index;
      chosenArea = area;
    }
  });
  return chosen;
}

function layoutForBowl(bowl: BowlSize, bowlIndex: number): BottomGridLayout | null {
  if (!finitePositive(bowl.widthIn) || !finitePositive(bowl.depthIn) || !finitePositive(bowl.heightIn)) return null;
  const widthIn = bowl.widthIn - SINK_BOTTOM_GRID_INSET_IN * 2;
  const depthIn = bowl.depthIn - SINK_BOTTOM_GRID_INSET_IN * 2;
  if (widthIn < 2 || depthIn < 2) return null;
  return {
    bowlIndex,
    widthIn,
    depthIn,
    insetIn: SINK_BOTTOM_GRID_INSET_IN,
    rodCount: bottomGridRodCount(widthIn),
    rodSpacingIn: SINK_BOTTOM_GRID_ROD_SPACING_IN,
    rodDiameterIn: SINK_BOTTOM_GRID_ROD_DIAMETER_IN,
    frameDiameterIn: SINK_BOTTOM_GRID_FRAME_DIAMETER_IN,
    footDiameterIn: SINK_BOTTOM_GRID_FOOT_DIAMETER_IN,
    footHeightIn: SINK_BOTTOM_GRID_FOOT_HEIGHT_IN,
  };
}

/**
 * Grid footprints for a verified sink. `selected` is false when the design's
 * surfaces do not include this sink's matching grid, and the result is empty.
 * A missing profile is the caller's responsibility: pass null and nothing is drawn.
 */
export function bottomGridLayoutsForProfile(
  profile: VerifiedPelicanSinkProfile | null | undefined,
  selected: boolean,
): BottomGridLayout[] {
  if (!selected || !profile) return [];
  const bowls = bowlsOf(profile);
  const bowlIndex = bottomGridBowlIndex(bowls);
  const layout = layoutForBowl(bowls[bowlIndex]!, bowlIndex);
  return layout ? [layout] : [];
}

/** True when one of the selected surface labels is a bottom grid for this sink model. */
export function sinkBottomGridSelected(
  pelicanCode: string | null | undefined,
  surfaceLabels: readonly string[],
): boolean {
  const model = sinkModelCode(pelicanCode);
  if (!model) return false;
  return surfaceLabels.some((label) => (bottomGridSinkModels(label) ?? []).includes(model));
}

/**
 * Labels on the design's selected surfaces that are bottom-grid accessories.
 * A sink code or a faucet name is ignored, so the 3D view cannot mistake
 * another surface for a grid.
 */
export function selectedBottomGridLabels(
  surfaces: readonly { name?: string | null; pelicanCode?: string | null }[],
): string[] {
  const labels: string[] = [];
  for (const surface of surfaces) {
    for (const label of [surface.name, surface.pelicanCode]) {
      if (label && bottomGridSinkModels(label)) labels.push(label);
    }
  }
  return labels;
}

/**
 * The grid to draw for one placed sink.
 *
 * Returns nothing when the sink has no verified profile, even if the fixture
 * carries bowl numbers from an older save. Dimensions come from the verified
 * profile, not from the package table.
 */
export function bottomGridsForPlacedSink(
  sink: { pelicanCode?: string | null },
  surfaceLabels: readonly string[],
): BottomGridLayout[] {
  const profile = verifiedPelicanSinkProfile(sink.pelicanCode);
  if (!profile) return [];
  return bottomGridLayoutsForProfile(profile, sinkBottomGridSelected(sink.pelicanCode, surfaceLabels));
}

/**
 * Keep a grid that was sized from the verified bowl inside the rendered bowl
 * floor. The procedural bowl narrows as it drops, so the floor can be smaller
 * than the published bowl opening. The grid is never enlarged.
 */
export function fitBottomGridToOpening(
  layout: BottomGridLayout,
  openingWidthIn: number,
  openingDepthIn: number,
  marginIn = 0.12,
): BottomGridLayout | null {
  if (!Number.isFinite(openingWidthIn) || !Number.isFinite(openingDepthIn)) return null;
  const maxWidth = openingWidthIn - marginIn * 2;
  const maxDepth = openingDepthIn - marginIn * 2;
  if (!(maxWidth > 1) || !(maxDepth > 1)) return null;
  const widthIn = Math.min(layout.widthIn, maxWidth);
  const depthIn = Math.min(layout.depthIn, maxDepth);
  if (widthIn < 2 || depthIn < 2) return null;
  return {
    ...layout,
    widthIn,
    depthIn,
    rodCount: bottomGridRodCount(widthIn),
  };
}
