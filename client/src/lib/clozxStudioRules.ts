/**
 * Quest CLOzX Closet Studio planning rules for doors, depth, span caps,
 * drawer-stack caps, bridged-corner rod anchoring, partition drag, and hang-rail mounting.
 */
import {
  CLOZX_CATALOG, CLOZX_DRAWER_BOX, CLOZX_HANG_RAIL_BELOW_TOP_IN, CLOZX_STANDARD_DEPTH_IN,
  type ClozxDoorStyleId,
} from "./clozxCatalog";

export const CLOZX_DEPTH_MIN_IN = CLOZX_CATALOG.dimensions.minDepthIn;
export const CLOZX_DEPTH_MAX_IN = CLOZX_CATALOG.dimensions.maxDepthIn;
export const CLOZX_DRAWER_MIN_DEPTH_IN = CLOZX_DRAWER_BOX.minDepthIn;
export const CLOZX_SPECIAL_ORDER_DEPTH_MULTIPLIER = 1.18;
export const CLOZX_SHELF_SPAN_MAX_IN = 42;
export const CLOZX_ROD_SPAN_MAX_IN = 36;
export const CLOZX_SINGLE_DOOR_MAX_IN = 21;
export const CLOZX_DOUBLE_DOOR_MIN_IN = 24;
export const CLOZX_HINGE_SKU = "CLOZX-HINGE-110-SC";
export const CLOZX_HANG_RAIL_STANDARD_AFF_IN = CLOZX_CATALOG.mounting.wallTrackHanging.standardRailBottomAboveFloorIn;
export const CLOZX_END_GAP_IN = CLOZX_CATALOG.mounting.wallTrackHanging.endGapIn as [number, number];

export type StudioDoorHinge = "left" | "right";
export type StudioDoorCount = 1 | 2;

export type ClozxDoorStyleSpec = {
  id: ClozxDoorStyleId;
  name: string;
  design: string;
  priceGroups: readonly string[];
  coreThicknessIn: number;
  construction: string;
  drawerFrontRule: string;
};

export const CLOZX_DOOR_STYLE_SPECS: readonly ClozxDoorStyleSpec[] = [
  {
    id: "quest-pure",
    name: "Quest Pure",
    design: "Contemporary Slab",
    priceGroups: ["1", "3", "5"],
    coreThicknessIn: 0.75,
    construction: "3/4 in core with 1mm PVC edgeband",
    drawerFrontRule: "Slab drawer fronts",
  },
  {
    id: "quest-profile",
    name: "Quest Profile",
    design: "Transitional 5-Piece",
    priceGroups: ["6"],
    coreThicknessIn: 0.75,
    construction: "3/4 in core, 5-piece profiled door",
    drawerFrontRule: "Slab drawer fronts up to 9 in, then profiled",
  },
  {
    id: "quest-profile-slim",
    name: "Quest Profile Slim",
    design: "Transitional 5-Piece Slim",
    priceGroups: ["6.1"],
    coreThicknessIn: 0.8125,
    construction: "13/16 in core with applied mitered molding",
    drawerFrontRule: "Slab drawer fronts up to 9 in, then profiled",
  },
  {
    id: "aluminum-af003",
    name: "Aluminum AF003",
    design: "Aluminum Frame AF003",
    priceGroups: ["aluminum"],
    coreThicknessIn: 0.75,
    construction: "2-1/8 in mitered aluminum frame",
    drawerFrontRule: "Aluminum-frame fronts with tab pull",
  },
  {
    id: "aluminum-af017",
    name: "Aluminum AF017",
    design: "Aluminum Frame AF017",
    priceGroups: ["aluminum"],
    coreThicknessIn: 0.75,
    construction: "Aluminum frame AF017",
    drawerFrontRule: "Aluminum-frame fronts with tab pull",
  },
];

export const clozxDoorStyleSpec = (doorStyle?: string): ClozxDoorStyleSpec =>
  CLOZX_DOOR_STYLE_SPECS.find((style) => style.id === doorStyle) ?? CLOZX_DOOR_STYLE_SPECS[0];

export const studioDoorCountForWidth = (widthIn: number): StudioDoorCount =>
  widthIn <= CLOZX_SINGLE_DOOR_MAX_IN ? 1 : 2;

export const studioDoorHingeForBay = (widthIn: number, hinge?: StudioDoorHinge): StudioDoorHinge | "pair" =>
  studioDoorCountForWidth(widthIn) === 2 ? "pair" : (hinge === "right" ? "right" : "left");

export const studioHingesPerDoor = (panelHeightIn: number) => panelHeightIn >= 60 ? 3 : 2;

export const studioClampPartitionDepth = (depthIn: number) => {
  if (!Number.isFinite(depthIn)) return CLOZX_STANDARD_DEPTH_IN;
  return Math.max(CLOZX_DEPTH_MIN_IN, Math.min(CLOZX_DEPTH_MAX_IN, Math.round(depthIn)));
};

export const studioIsSpecialOrderDepth = (depthIn: number) => depthIn !== CLOZX_STANDARD_DEPTH_IN;

export const studioDrawerDepthWarning = (depthIn: number, hasDrawers: boolean): string | null => {
  if (!hasDrawers || depthIn >= CLOZX_DRAWER_MIN_DEPTH_IN) return null;
  return `Quest Q-Box drawers need at least ${CLOZX_DRAWER_MIN_DEPTH_IN} in depth. This closet is ${depthIn} in, so drawers are Special Order / not Quest-standard until depth is restored to ${CLOZX_DRAWER_MIN_DEPTH_IN} in.`;
};

export const studioHangRailMount = (panelHeightIn: number, roomHeightIn = 96, closetTopIn = panelHeightIn) => {
  const topIn = closetTopIn;
  const railBottomIn = Math.abs(topIn - 86.4375) < 0.02 ? 82.5 : Math.round((topIn - CLOZX_HANG_RAIL_BELOW_TOP_IN) * 1000) / 1000;
  return {
    closetTopIn,
    railBottomIn,
    belowTopIn: CLOZX_HANG_RAIL_BELOW_TOP_IN,
    roomHeightIn,
    endGapMinIn: CLOZX_END_GAP_IN[0],
    endGapMaxIn: CLOZX_END_GAP_IN[1],
    label: Math.abs(railBottomIn - CLOZX_HANG_RAIL_STANDARD_AFF_IN) < 0.02
      ? `Hang rail bottom ${CLOZX_HANG_RAIL_STANDARD_AFF_IN}″ AFF · 3-7/8″ below the 86″ closet top`
      : `Hang rail bottom ${railBottomIn}″ AFF · 3-7/8″ below the closet top`,
  };
};

export const studioBaySpanCapIn = (hasRod: boolean) => hasRod ? CLOZX_ROD_SPAN_MAX_IN : CLOZX_SHELF_SPAN_MAX_IN;

export const studioGrainForFront = (role: "door" | "drawer") => role === "door" ? "vertical" as const : "horizontal" as const;

export function studioDrawerFrontIsSlab(doorStyle: string | undefined, frontHeightIn: number) {
  if (doorStyle === "quest-pure" || doorStyle?.startsWith("aluminum")) return true;
  return frontHeightIn <= 9;
}
