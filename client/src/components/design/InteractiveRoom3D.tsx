import { woodGrainTileForFront } from "@shared/woodGrainTiles";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTabletWorkspace } from "@/hooks/useTabletWorkspace";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { attachPelicanManufacturerSink } from "@/lib/pelicanCadSinkMesh";
import { attachPelicanFaucetMesh } from "@/lib/pelicanFaucetMesh";
import { deckPlateForPlacedSink } from "@/lib/faucetDeckPlate";
import {
  bottomGridRodCount,
  bottomGridsForPlacedSink,
  fitBottomGridToOpening,
  type BottomGridLayout,
} from "@/lib/sinkBottomGridGeometry";
import { THREE_D_BLOCKED_MESSAGE, THREE_D_RECONNECTING_MESSAGE, THREE_D_STARTING_MESSAGE, THREE_D_UNAVAILABLE_MESSAGE, ThreeDRendererHost, sizeThreeDRenderer } from "./threeDRendererHost";
import { useThreeDRendererRecovery } from "./useThreeDRendererRecovery";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { DenoiseMaterial, WebGLPathTracer } from "three-gpu-pathtracer";
import { buildPublicDesignViewUrl } from "@/lib/designShare";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera, CheckCircle2, ChevronDown, Download, Eye, FileDown, Info, LoaderCircle, Magnet, Mail, Maximize2, Minimize2, Minus, Move3D, Palette, PanelTop, Plus, Printer, RefreshCw, Rotate3D, Save, Share2, Sparkles, Trash2 } from "lucide-react";
import { immersiveToggleLabel } from "@/lib/designerImmersive";
import {
  THREE_D_FLOATING_COLUMN_TEST_ID,
  THREE_D_VIEWER_COLUMN_CLASS,
  FloatingColumnButton,
} from "./floatingColumn";
import { Button } from "@/components/ui/button";
import { FlooringRotationControl } from "./FlooringLayoutPicker";
import { MosaicFloorPatternControl } from "./MosaicFloorPatternDialog";
import {
  isMosaicFloorProduct,
  mosaicFloorPatternOrStraight,
  mosaicFloorUv,
  type MosaicFloorPattern,
} from "@/lib/mosaicFloorTile";
import { PlacedItemContextMenu, type PlacedItemContextMenuState } from "./PlacedItemContextMenu";
import { ColorStyleQuickPicker } from "./ColorStyleQuickPicker";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { APPLIANCES, BLIND_CORNER_FILLER_WIDTH_IN, COUNTERTOP_DEPTH_IN, FURNITURE_CATALOG, STD, applianceAppearanceImage, bearsCountertop, isBaseHeightAppliance, blindCornerRearCountertopExtensionIn, blindPullRange, cabinetWall, cabinetWallDragPreview, cornerLegRatioForPlaced, cornerRotationForPlaced, countertopRunFaceNormal, countertopSurfacePlanPolygon, countertopSurfaces, crownBlockingCabinets, crownEligibleCabinets, customWallCabinetSide, drywallPonyWallAppearance, DESK_TOP_HEIGHT_IN, elevationBox, formatEighthInches, formatInches, glassDoorShelfCount, isKneeDrawerItem, isAgainstWall, isBaseEndCornerCabinet, isCustomRoomWall, isFillerItem, fillerWidthRange, isGlassDoorCabinet, isMicrowaveOverRangePair, isRangeHoodPlacement, isRangeOrOven, isRefrigerator, isStacker, isWallRunDraggable, isWd18CountertopDrawerCabinet, kitchenCrestGenericOpenEndShelfCount, normalizeInstalledFillersToAdjacentCabinets, peninsulaCountertopPonyWallBackExtensionIn, peninsulaCountertopPonyWallBarOverhang, peninsulaCountertopSeatingOverhang, peninsulaCountertopWaterfallEnd, peninsulaLowerWorktopOppositeSideExtensionIn, peninsulaRunEndpoints, placedCornerGeometryKind, placedFootprint, ponyWallMiteredFootprint, ponyWallPlanFrame, potFillerMountedRange, rangeVisualAppearance, refrigeratorBayVerificationMetrics, resolveCabinetHardwarePosition, resolveSwing, roomWallAppearance, seatedWallRunFrame, wallRunFrame, wallAngleEndHandForPlacement, wallOpenShelfExposedHand, curvedOpenShelfExposedHand, normalizeWallOpenShelfMounts, selectedLowerCabinetWallPlacement, sinkPlanDimensions, usesRaisedFloorWallDoorPull, wallCabinetFitMeasure, wallGapFitPreview, wallGapFreehandPreview, wallGaps, wallPlacementAt, wallRunOffset, wallRunSpan, wallSpanMeasure, wallLength, wd18CountertopFaceLayout, type CabinetWallDragPreview, type CountertopSurface, type IslandZone, type PlacedCabinet, type PlacedCornerGeometryKind, type PlacedFurniture, type PonyWall, type PotFillerFixture, rotatedSize, type RoomData, type SinkFixture, type WallCabinetFitMeasure, type WallGapFitPreview, type WallOpening, type WallSide, type WallSpanMeasure, wallTopLimit, wallCabinetTopLine, } from "@/lib/design";
import { refrigeratorEndPanelCutDownNote } from "@/lib/refrigeratorEndPanelCut";
import { roomWallRunFrames } from "@/lib/design";
import { removeIllegalFillers } from "@/lib/fillerPlacementRule";
import {
  baseboardSpans, mosaicFinishedEdges, mosaicInterlockSpecForKey, mosaicSheetSpecFor, mosaicInterlockUnitPlan, mosaicPhaseAnchorEdge, mosaicPitchIn,
  clampMosaicGroutIn, isMosaicPatternKind, type MosaicInterlockSpec,
} from "@/lib/backsplashMosaic";
import { flooringRotationRadians, type FlooringRotationDegrees } from "@/lib/flooringLayout";
import { threeDLatticeRackLayout } from "@/lib/latticeRackLayout";
import { PLATE_RACK_FRAME_IN, plateRackDividerLayout } from "@/lib/plateRackLayout";
import { cornerDrawerFrontLayout, isCornerDrawerBaseCabinet } from "@/lib/cornerDrawerLayout";
import { baseAngleEndPlan, isBaseAngleEndCabinet, type BaseAngleEndHand, type PlanPoint } from "@/lib/baseAngleEndLayout";
import { isWallAngleEndCabinet, normalizedWallAngleEndGraphic, wallAngleEndPlan, type WallAngleEndHand } from "@/lib/wallAngleEndLayout";
import {
  isOpenEndShelfWallCabinet,
  isWallEndOpenShelfCode,
  isWallOpenShelfCabinet,
  wallOpenShelfShelfCenters,
  wallOpenShelfShelfCount,
  wallOpenShelfShelfRadius,
} from "@/lib/wallOpenShelf";
import {
  curvedOpenShelfRadiusIn,
  curvedOpenShelfShelfCount,
  isCurvedOpenShelfCabinet,
} from "@/lib/curvedOpenShelf";
export { threeDLatticeRackLayout };
import { islandCountertopRects, islandCountertopVisibleRects, islandRaisedBarRects, islandFaceFitMeasure } from "@/lib/islandScene";
import { furniturePlanFrame, resolvedFurnitureDimensions } from "@/lib/design";
import { farmhouseSinkBaseFaceLayout, FARMHOUSE_SINK_APRON_PROUD_IN } from "@/lib/farmhouseSinkBaseFace";
import { applyApronFrontCountertopNotches } from "@/lib/farmSinkCountertopNotch";
import { angledWallTransitionFootprint } from "@/lib/angledWallFiller";
import { miteredWallOutlinesFromInteriorFaces, ROOM_WALL_THICKNESS_IN, roomShellVertices, wallAngle as polygonWallAngle } from "@/lib/polygonRoom";
import { deckFaucetWindowWarning, resolveDeckFaucetPlacement, type DeckFaucetPlacement } from "@/lib/faucetPlacement";
import { ColorTracePanel } from "./ColorTracePanel";
import { colorTraceToText } from "@/lib/colorTrace";
import { cabinetDrawingType, fourDrawerBaseRowHeights, isEqualHeightTwoDrawerBase as isEqualHeightTwoDrawerBaseFamily, isMicrowaveBaseCabinet, isWallBlindCornerCabinet, resolveDoorDrawerCounts, resolvedMicrowaveBaseOpeningType, resolvedVanityComboFaceLayout, standardDoorCountForFaceWidth, threeDrawerBaseRowHeights, twoDrawerBaseStackedRows, wallCabinetDoorOnlyFace } from "@/lib/cabinetGraphics";
import { correctTwentyFourSingleDoor } from "@shared/twentyFourDoorFace";
import { sinkBaseFalseFrontColumns, standardBaseFaceReference } from "@/lib/genericCabinetDrawerReference";
import { designerCabinetName } from "@/lib/designerCabinetNames";
import { isShowerSystemTubCombo, verifiedPelicanBathroomFixtureProfile, type VerifiedPelicanBathroomFixtureProfile } from "@/lib/pelicanBathroomFixtureProfiles";
import { makePelicanTubFillerGroup } from "@/lib/pelicanTubFillerMesh";
import { makePelicanToiletGroup, pelicanChinaMaterial } from "@/lib/pelicanToiletMesh";
import { doorOpeningAppearance, roomDoorSwing } from "@/lib/doorOpeningAppearance";
import { catalogHardwareFinishSurface, doorHardwareOffsetFromFaceCenterIn, doorPullCenterOffsetFromFaceCenterIn, hardwareStyle, normalizeDoorHardwareFramePosition, type DoorPullVerticalAnchor, type HardwareStyleId } from "@/lib/hardware";
import { catalogPullIsBlocked } from "@/lib/pullLengthRule";
import { ovenOpeningGeometry } from "@/lib/ovenOpening";
import { trpc } from "@/lib/trpc";
import { buildMosaicUnitImage } from "@/lib/mosaicUnitImage";
import { imageHasMeaningfulTransparency, sampleSheetTileHex } from "@/lib/mosaicPhotoAnalysis";
import { canvasWithoutBakedCheckerboard } from "@/lib/mosaicCheckerboard";
import { useAuth } from "@/_core/hooks/useAuth";
import { searchCatalogItems } from "@shared/catalogCodeSearch";
import { AEF_PRINTED_GEOMETRY_MARKER } from "@shared/aefFramelessGeometry";
import { DLC_FRAME_DETAIL, dlcFaceGrainRepeat, dlcFaceTextureWindow, dlcFrameStrips, dlcPhotoCompensationApplies, dlcPhotoLightCompensation, type DlcFaceCrop } from "@shared/dlcFr26Textures";
import { isDlStyle } from "@shared/dlcFr26Mapping";
import { dlShakerDoorBox } from "@shared/doorBoxBlueprint";
import { shakerDoorFamily } from "@shared/shakerDoorBlueprint";
import { SHAKER_NOTCH_THICKNESS, shakerNotchMaterial, shakerNotchPieces } from "./shakerNotch";
import { attachShakerFrameOutline } from "@/lib/shakerFrameOutline";
import { exposedSideSolidHex } from "@shared/exposedSideFinish";
import { rememberDoorPanelHex } from "@/lib/doorPanelColor";
import { DARK_STAIN_DOOR_LIGHTS, RESTORED_DOOR_LIGHTS, isVeryDarkCabinetStain, relativeLuminance } from "@shared/doorRenderLights";
import { combinedSwatchTextureWindow, type FaceSourceKind, type FaceTextureWindow } from "@shared/doorFaceRecognition";
import { RAISED_PANEL_BEVEL_DEPTH_IN, RAISED_PANEL_BEVEL_WIDTH_IN, resolveDoorProfile } from "@shared/doorStyleAppearance";
import { auditBuilderFrontFor, type AuditBuilderFront, type AuditBuilderStyle } from "@/lib/doorAuditSnapshot";
import { buildAuditFront, cachedAuditSampleTexture, type AuditDoorRole } from "@/lib/doorAuditDoorRender";
import { resolveDoorStyleAppearance } from "@/lib/doorStyleAppearance";
import { isRaisedPanelFrontSurface, raisedPanelApplicationForStyle } from "@shared/raisedPanelDoorBlueprint";
import { doorFrontTextureMapping, isFrameFreeGrainTexture, prefersSolidPaintedFace } from "@shared/doorFrontFinish";
import { largeFaceGrainCanvas, largeFacePositionUvs, largeWoodFaceGrain, pieceGrainCanvas, WOOD_LARGE_FACE_ANISOTROPY, woodPanelPieceUv, woodPanelPreviewUv, woodPanelSampleInches } from "@/lib/woodPanelGrain";
import { isPaintedFinish } from "@shared/paintedFinish";
import { attachSlopedRaisedPanel, effectiveRaisedBevelDepthIn, threeDFaceUsesRaisedPanelBevel } from "./raisedPanelBevel";
import { disposeApplianceFrontTextureCache, isCachedApplianceFrontTexture, loadApplianceFrontTexture, refrigeratorBodyMaterialParams } from "./applianceFinishTint";
import { matchCabinetColorName } from "@shared/cabinetColorNames";
import { runColorGate, type ColorGateResult } from "@shared/colorGate";
import { doorLightsForFinish, type DoorLightRig } from "@shared/doorRenderLights";
import { probeFlatPatchHex } from "@/lib/doorColorProbe";
import { toast } from "sonner";
import { pantryDrawerFrontLayout } from "@/lib/pantryDrawerLayout";
import { masterTracProduct, masterTracFinishColor } from "@/lib/closet";
import { geminiHardwareReference, type GeminiMaterialManifestEntry } from "@/lib/geminiHardwareReference";
import { geminiMaterialReference, geminiInferredMaterialLabels } from "@/lib/geminiMaterialReference";
import { buildRenderApplianceFacing } from "@/lib/renderApplianceFacing";
import type { ApplianceFacingFacts } from "@shared/applianceFacing";
import { GEMINI_MATERIAL_MANIFEST_WIRE_VERSION, geminiMaterialManifestWireValidationIssues, serializeGeminiImageTestProvenanceForWire, serializeGeminiMaterialManifestForWire } from "@shared/geminiMaterialManifest";
import { resolvePelicanDesignerMaterial } from "@/lib/pelicanQuartzMaterialMaps";
import { resolveSinkFinish } from "@/lib/bathroomSinkFinish";
import { applyThreeDCabinetPieceGrain, threeDPieceGrainTransform } from "@/lib/woodGrainVariation";
import { isSlipperTub, makeFreestandingTubParts } from "./freestandingTubGeometry";
import { makeAlcoveTubParts } from "./alcoveTubGeometry";
import {
  SHOWER_PANEL_THICKNESS_IN,
  makeShowerNicheParts,
  makeShowerPanParts,
  makeShowerSurroundParts,
  makeShowerSystemParts,
  makeShowerWetWallParts,
  nicheDepthForWallThickness,
  SHOWER_WET_WALL_THICKNESS_IN,
} from "./showerFixtureGeometry";
import {
  showerFinishFromCode,
  showerGlassMaterial,
  showerMetalMaterial,
  showerPanTexture,
  showerSurroundFinish,
  showerSurroundTexture,
} from "./showerFinishes";
import {
  BACKSPLASH_ROOM_SCENE_FIDELITY,
  backsplashTextureWarningMessage,
  parseBacksplashSheetInches,
  absoluteApprovedMaterialUrl,
  resolveDesignerMaterialUrl,
} from "@/lib/backsplashProductMaterial";
import {
  THREE_D_NEUTRAL_FLOOR_COLOR,
  threeDAverageMaterialHex,
  threeDCuratedIdentityMatches,
  threeDFlooringFallbackColor,
  preferredDesignerMosaicUrl,
  threeDRetailContentBounds,
  threeDTextureUrlIsColorMap,
} from "@/lib/flooringMaterialAppearance";
import {
  mosaicCatalogFor,
  mosaicCatalogSheetSpec,
  mosaicFinishProfile,
  nonMosaicTileRowFor,
  type MosaicSurfaceFinish,
} from "@/lib/mosaicCatalog";

export { applyThreeDCabinetPieceGrain, threeDPieceGrainTransform };

/**
 * The in-house browser path tracer is switched off: it opens a second WebGL
 * context that can leave the interactive 3D Designer unable to start, and the
 * Google (Gemini) render test produces the photo-quality image instead.
 */
export const IN_HOUSE_PATH_TRACE_ENABLED = false;
export const THREE_D_PATH_TRACE_PREVIEW = {
  width: 1920,
  height: 1080,
  samples: 256,
  bounces: 5,
  denoise: { sigma: 2.1, kSigma: 1, threshold: 0.055 },
} as const;

/**
 * CC0 Poly Haven Photo Studio 01 (1K HDR) used only as an invisible lighting and
 * reflection environment for the cloned production-render scene. It never becomes
 * kitchen geometry, a room backdrop, or a substitute for the selected room scene.
 */
export const THREE_D_PRODUCTION_HDRI_URL = "/manus-storage/photo_studio_01_1k_5f7e3d4e.hdr";

/**
 * Returns a stable UV offset for the curated Hickory material assigned to one
 * saved cabinet placement. A placement UID is durable through save/load and
 * moves, so a cabinet keeps its own wood figure without render-time randomness.
 *
 * This shifts the shared repeating board for the whole cabinet. Each door,
 * drawer, panel, and box face then takes its own window from that board via
 * threeDPieceGrainTransform, so two doors on the cabinet do not share a knot.
 *
 * The curated asset remains vertical at a 1:1 repeat. Only the source crop is
 * shifted; cabinet geometry, door construction, and rail direction are not
 * changed.
 */
/**
 * True when a door/drawer sample is a curated wood-grain photo rather than a
 * framed-door picture. Those tile: one real board, repeated with a per-cabinet
 * phase so neighbouring doors never show the same knot. The rule used to name
 * rustic hickory only, which left every other real wood rendering as a flat
 * single-copy door photo.
 */
export function isCuratedCabinetGrainSample(url: string | null | undefined): boolean {
  const name = (url ?? "").trim().toLowerCase();
  if (!name) return false;
  return /(?:^|[/_-])(?:vertical|horizontal)[_-]?grain(?:[./_-]|$)/.test(name)
    || /(?:^|[/_-])grain[_-](?:vertical|horizontal)(?:[./_-]|$)/.test(name);
}

export function threeDCabinetGrainTransform(
  placementUid: string | null | undefined,
  doorSampleUrl: string | null | undefined,
): { offsetX: number; offsetY: number } {
  const source = `${placementUid?.trim() || "legacy-cabinet"}|${doorSampleUrl?.trim() || "curated-grain"}`;
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  const primary = hash >>> 0;
  const secondary = Math.imul(primary ^ 0x9e3779b9, 2246822519) >>> 0;
  // Keep both values away from an exact wrap seam. Hickory needs stronger
  // horizontal variation and only a modest vertical shift to retain its grain
  // direction and recognizable character.
  return {
    offsetX: 0.035 + (primary / 0xffffffff) * 0.93,
    offsetY: 0.015 + (secondary / 0xffffffff) * 0.31,
  };
}

/** Room wall meshes are Designer context only. They must never become part of
 * the locked cabinet-image crop that Gemini uses as its product-layout source. */
export function photoReferenceRoomWallMeshes(scene: THREE.Scene): THREE.Mesh[] {
  const walls: THREE.Mesh[] = [];
  scene.traverse((node) => {
    if (node instanceof THREE.Mesh && node.userData.roomWall === true) walls.push(node);
  });
  return walls;
}

/** Temporarily remove all architectural room walls during a photo reference
 * capture. This restores each wall exactly as found, including hidden walls.
 * Cabinets and surfaces the live dollhouse cutaway has hidden are shown for
 * the capture, then returned to that cutaway state, so the locked cabinet
 * crop stays complete instead of dropping the near wall's run.
 */
export function captureWithRoomWallsHidden<T>(scene: THREE.Scene, capture: () => T): T {
  const walls = photoReferenceRoomWallMeshes(scene);
  const visibility = walls.map((wall) => wall.visible);
  const cutawayHidden: Array<{ node: THREE.Object3D; visible: boolean }> = [];
  scene.traverse((node) => {
    if (node.userData?.dollhouseHidden !== true || node.userData?.roomWall === true) return;
    cutawayHidden.push({ node, visible: node.visible });
    node.visible = node.userData.dollhousePreviousVisible !== false;
  });
  try {
    walls.forEach((wall) => { wall.visible = false; });
    return capture();
  } finally {
    walls.forEach((wall, index) => { wall.visible = visibility[index] ?? true; });
    cutawayHidden.forEach(({ node, visible }) => { node.visible = visible; });
  }
}

export function pathTraceCompatibleMaterial(material: THREE.Material) {
  const source = material as THREE.MeshPhysicalMaterial;
  const hasMaterialMap = Boolean(source.map);
  const converted = new THREE.MeshPhysicalMaterial({
    color: source.color?.clone() ?? new THREE.Color("#ffffff"),
    map: source.map ?? null,
    normalMap: source.normalMap ?? null,
    normalScale: source.normalScale?.clone(),
    bumpMap: source.bumpMap ?? (hasMaterialMap ? source.map : null),
    bumpScale: source.bumpMap ? source.bumpScale : (hasMaterialMap ? 0.008 : 0),
    roughnessMap: source.roughnessMap ?? null,
    metalnessMap: source.metalnessMap ?? null,
    aoMap: source.aoMap ?? null,
    aoMapIntensity: source.aoMapIntensity,
    alphaMap: source.alphaMap ?? null,
    emissive: source.emissive?.clone() ?? new THREE.Color("#000000"),
    emissiveMap: source.emissiveMap ?? null,
    emissiveIntensity: source.emissiveIntensity,
    roughness: typeof source.roughness === "number" ? source.roughness : 0.72,
    metalness: typeof source.metalness === "number" ? source.metalness : 0,
    clearcoat: source.clearcoat ?? 0,
    clearcoatMap: source.clearcoatMap ?? null,
    clearcoatRoughness: source.clearcoatRoughness ?? 0,
    clearcoatRoughnessMap: source.clearcoatRoughnessMap ?? null,
    ior: source.ior,
    transmission: source.transmission,
    transmissionMap: source.transmissionMap ?? null,
    thickness: source.thickness,
    thicknessMap: source.thicknessMap ?? null,
    attenuationDistance: source.attenuationDistance,
    attenuationColor: source.attenuationColor?.clone(),
    specularIntensity: source.specularIntensity,
    specularIntensityMap: source.specularIntensityMap ?? null,
    specularColor: source.specularColor?.clone(),
    specularColorMap: source.specularColorMap ?? null,
    sheen: source.sheen,
    sheenRoughness: source.sheenRoughness,
    sheenColor: source.sheenColor?.clone(),
    sheenColorMap: source.sheenColorMap ?? null,
    sheenRoughnessMap: source.sheenRoughnessMap ?? null,
    envMapIntensity: source.envMapIntensity ?? 1,
    transparent: source.transparent,
    opacity: source.opacity,
    alphaTest: source.alphaTest,
    side: source.side,
  });
  converted.name = `path-trace:${source.name || source.type}`;
  converted.userData = {
    ...source.userData,
    productionRenderMaterial: true,
    reusedApprovedTextureMap: hasMaterialMap,
  };
  return converted;
}

/**
 * One light color for every wall's cabinets (Tom, Nov 14 2026). The room rig used
 * to light the left-facing wall with a warm key from +X and the right-facing wall
 * with a cool blue fill from -X, so one off-white door line rendered cream on one
 * wall and bright white on the other. Every room light now shares one neutral
 * color, and the two directional lights are a mirrored pair whose angle gives the
 * back wall (+Z facing) the same direct light as each side wall, so a cabinet's
 * rendered shade comes from its material color, not from the wall it hangs on.
 */
export const THREE_D_ROOM_LIGHT_COLOR = "#ffffff";

/** Mirrored key direction (x, y, z) before scaling by the room span. |x| = 2z keeps back and side walls equal. */
export const THREE_D_ROOM_KEY_DIRECTION = [2, 1.8, 1] as const;

/**
 * The designer's reflection/ambient environment, built to be identical in every
 * compass direction. Three's `RoomEnvironment` has its light boxes on one side of
 * the room, and because `scene.environment` drives cabinets at full strength (the
 * material's own envMapIntensity is ignored for a scene environment), a back-wall
 * cabinet received noticeably more of it than a left- or right-wall cabinet. This
 * scene varies only with height: a soft ceiling, a bright ring band (so metal and
 * gloss still pick up a highlight streak), a mid-grey horizon and a darker floor.
 * Any vertical face therefore sees the same environment whichever wall it is on.
 */
export const THREE_D_ROOM_ENVIRONMENT_LEVELS = {
  ceiling: 1.55,
  ring: 3.2,
  horizon: 0.78,
  floor: 0.34,
} as const;

export function createThreeDDesignerRoomEnvironment(): { scene: THREE.Scene; dispose: () => void } {
  const scene = new THREE.Scene();
  const levels = THREE_D_ROOM_ENVIRONMENT_LEVELS;
  const shell = new THREE.SphereGeometry(20, 48, 32);
  const position = shell.getAttribute("position");
  const colors = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index += 1) {
    // Elevation only, never azimuth: every wall facing sees the same shell.
    const elevation = position.getY(index) / 20;
    const level = elevation >= 0
      ? levels.horizon + (levels.ceiling - levels.horizon) * elevation
      : levels.horizon + (levels.floor - levels.horizon) * Math.min(1, -elevation * 1.6);
    colors[index * 3] = level;
    colors[index * 3 + 1] = level;
    colors[index * 3 + 2] = level;
  }
  shell.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const shellMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false });
  scene.add(new THREE.Mesh(shell, shellMaterial));
  const ring = new THREE.CylinderGeometry(18.5, 18.5, 2.4, 64, 1, true);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(levels.ring, levels.ring, levels.ring), side: THREE.BackSide, toneMapped: false });
  const ringMesh = new THREE.Mesh(ring, ringMaterial);
  ringMesh.position.y = 7;
  scene.add(ringMesh);
  return {
    scene,
    dispose: () => {
      shell.dispose();
      ring.dispose();
      shellMaterial.dispose();
      ringMaterial.dispose();
    },
  };
}

/**
 * The light the designer room rig (`addThreeDDesignerRoomLights`) actually puts on
 * a cabinet front, in the shape `dlcPhotoLightCompensation` reads: the hemisphere,
 * and the mirrored white key pair at its real angle. Both pair lights reach a
 * back-wall front at the same angle and one of them reaches a side-wall front
 * head-on at the same total, so this sum holds on every wall.
 *
 * Faces drawn with tone mapping off (DLC solid fronts, DLC/listed photo faces and
 * their sides) are divided by this sum. Compensating against the door-sample studio
 * rig instead (key above-front at 1.5, a different angle from any room light) left
 * those faces with the wrong brightness in the room.
 */
export function threeDDesignerRoomCompensationRig(studioLights: DoorLightRig): DoorLightRig {
  const pairIntensity = (studioLights.key.intensity + studioLights.fill.intensity) / 2;
  const pairLight = { color: THREE_D_ROOM_LIGHT_COLOR, intensity: pairIntensity, position: THREE_D_ROOM_KEY_DIRECTION };
  return { ...studioLights, key: pairLight, fill: pairLight };
}

/** DLC / photo-face light compensation for a finish, against the room rig that finish is lit by. */
export function threeDDesignerRoomPhotoCompensation(finishHex: string | null | undefined) {
  const studioLights = isVeryDarkCabinetStain(finishHex ?? "") ? DARK_STAIN_DOOR_LIGHTS : RESTORED_DOOR_LIGHTS;
  return dlcPhotoLightCompensation(threeDDesignerRoomCompensationRig(studioLights), relativeLuminance(finishHex ?? null));
}

/**
 * Tint for a wood door photograph so the room lights do not turn it dark brown.
 *
 * The catalog hex must not multiply the photo. The pale-finish cut is for flat
 * paint that the room environment washes out, not for a photograph that should
 * come back at its own brightness. Tone mapping stays off on these materials.
 */
export function woodDoorPhotoMaterialColor(): string {
  return dlcPhotoLightCompensation(threeDDesignerRoomCompensationRig(RESTORED_DOOR_LIGHTS), null).hex;
}

/**
 * Front-face gain for a wood photograph under the designer room lights.
 * Tone mapping stays off. This scale keeps a front-facing sample near the
 * photo's own center while sides and rails still fall off with the light.
 * Tuned against Oxford Toffee's panel center #9b7e5e.
 */
export const WOOD_PHOTO_LIGHT_GAIN = 0.74;

export function applyWoodDoorPhotoFidelity(material: THREE.MeshStandardMaterial): void {
  // Lit, not a flat unlit photo. The gain puts a front face back near the
  // photograph. Paint with no photo never calls this.
  material.color.set("#ffffff");
  material.toneMapped = false;
  material.envMapIntensity = 0;
  material.roughness = Math.max(material.roughness ?? 0.5, 0.78);
  material.metalness = 0;
  if ("clearcoat" in material) (material as THREE.MeshPhysicalMaterial).clearcoat = 0;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `gl_FragColor = vec4( outgoingLight * ${WOOD_PHOTO_LIGHT_GAIN.toFixed(3)}, diffuseColor.a );`,
    );
  };
  material.customProgramCacheKey = () => "wood-door-photo";
  material.userData = { ...material.userData, woodPhotoFidelity: true, woodPhotoLightGain: WOOD_PHOTO_LIGHT_GAIN };
  material.needsUpdate = true;
}

/**
 * Put a front slab on the back plane of its rail. A slab whose front sits in
 * the rail's thickness draws a second edge on the rail.
 */
export function recessedWoodFrontZ(frameZ: number, frontThickness: number, railDepth = DLC_FRAME_DETAIL.standardRailDepth): number {
  return frameZ - railDepth / 2 - frontThickness / 2;
}

/**
 * The constructed face-frame rail draws a second line just under the door's
 * top edge, and its ends read as ticks in the stile gaps and on the side.
 * Wall cabinets also drop the bottom rail; the door grows to the cabinet edge
 * instead, so a stacker still meets the cabinet below. Painted cabinets keep
 * every rail.
 */
export function hideDuplicateFaceFrameRail(edge: "top" | "bottom" | "left" | "right", placement: string, woodDoorPhotograph: boolean): boolean {
  if (!woodDoorPhotograph) return false;
  // Top rail: the second line under every door top. Stiles: their tops are the
  // short ticks in the gaps. Wall bottom rail: the extra band at a stacker.
  // The shaker door frame stays. Painted cabinets keep this carcass frame.
  if (edge === "top" || edge === "left" || edge === "right") return true;
  return edge === "bottom" && placement === "wall";
}

/**
 * A wood pantry shell grows forward over the door. The side lip is the corner,
 * so the upper/lower split cannot notch it and the door side cannot z-fight it.
 * The door sits just inside that lip.
 */
export const PANTRY_SIDE_LIP = 0.008;
export const PANTRY_CORNER_INSET = 0.01;
/** Covers the door top, which stops 0.001 under the cabinet top. */
export const PANTRY_TOP_LIP = 0.008;
/** The shell leads the door by this much so their front faces do not share a plane. */
export const PANTRY_FRONT_LEAD = 0.002;

/** How far a wood front may grow to reach the cabinet edge. A real door split is larger. */
export const WOOD_FRONT_EDGE_EXTEND_MAX = 0.12;

/** Signed growth toward `target`. Zero when the edge is already there or the gap is a real split. */
export function woodOuterEdgeDelta(current: number, target: number): number {
  const delta = target - current;
  const gap = Math.abs(delta);
  if (gap < 0.008 || gap > WOOD_FRONT_EDGE_EXTEND_MAX) return 0;
  return delta;
}

function growFrontBox(mesh: THREE.Mesh, delta: number) {
  const params = (mesh.geometry as THREE.BoxGeometry).parameters;
  if (!params || typeof params.height !== "number" || typeof params.width !== "number") return;
  const next = new THREE.BoxGeometry(params.width, params.height + Math.abs(delta), params.depth ?? 0.02);
  mesh.geometry.dispose();
  mesh.geometry = next;
  mesh.position.y += delta / 2;
}

/**
 * Grow the outer rail, the stiles, and the door slab to the cabinet edge.
 * The inner recess stays where it is. Only the edge within a small reveal moves.
 */
export function extendWoodFrontFrame(frame: THREE.Object3D, delta: number, edge: "top" | "bottom") {
  if (!delta) return;
  const rails = frame.children.filter((child) => (child as THREE.Mesh).isMesh && child.userData?.grainPiece === "rail") as THREE.Mesh[];
  const rail = edge === "top"
    ? rails.reduce((best, item) => (item.position.y > best.position.y ? item : best), rails[0])
    : rails.reduce((best, item) => (item.position.y < best.position.y ? item : best), rails[0]);
  if (!rail) return;
  const faceHalf = Math.abs(rail.position.y) + (rail.geometry as THREE.BoxGeometry).parameters.height / 2;
  growFrontBox(rail, delta);
  for (const child of frame.children) {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || child.userData?.grainPiece !== "stile") continue;
    growFrontBox(mesh, delta);
  }
  for (const child of frame.children) {
    if (!child.userData?.shakerFrameOutline) continue;
    const lines = child as THREE.LineSegments;
    const position = lines.geometry.getAttribute("position");
    if (!position) continue;
    for (let index = 0; index < position.count; index += 1) {
      const y = position.getY(index);
      const outer = edge === "top" ? y > faceHalf - 0.02 : y < -faceHalf + 0.02;
      if (outer) position.setY(index, y + delta);
    }
    position.needsUpdate = true;
  }
  const parent = frame.parent;
  if (!parent) return;
  for (const child of parent.children) {
    const mesh = child as THREE.Mesh;
    if (child === frame || !mesh.isMesh) continue;
    if (Math.abs(child.position.x - frame.position.x) > 0.03 || Math.abs(child.position.y - frame.position.y) > 0.03) continue;
    if (!child.userData?.cabinetFront && !child.userData?.cabinetFaceShadowGap) continue;
    growFrontBox(mesh, delta);
  }
  frame.userData = { ...frame.userData, woodFrontExtended: edge, woodFrontExtendDelta: delta };
}

export function extendWoodFrontsToCabinetEdges(frontGroup: THREE.Object3D, bodyHeight: number, extendBottom: boolean) {
  const topTarget = bodyHeight / 2 - 0.001;
  const bottomTarget = -bodyHeight / 2 + 0.001;
  const frames = frontGroup.children.filter((child) => child.userData?.physicalRails);
  for (const frame of frames) {
    const rails = frame.children.filter((child) => child.userData?.grainPiece === "rail") as THREE.Mesh[];
    if (!rails.length) continue;
    const topRail = rails.reduce((best, item) => (item.position.y > best.position.y ? item : best));
    const bottomRail = rails.reduce((best, item) => (item.position.y < best.position.y ? item : best));
    const top = frame.position.y + topRail.position.y + (topRail.geometry as THREE.BoxGeometry).parameters.height / 2;
    const bottom = frame.position.y + bottomRail.position.y - (bottomRail.geometry as THREE.BoxGeometry).parameters.height / 2;
    const topDelta = woodOuterEdgeDelta(top, topTarget);
    if (topDelta) extendWoodFrontFrame(frame, topDelta, "top");
    if (!extendBottom) continue;
    const bottomDelta = woodOuterEdgeDelta(bottom, bottomTarget);
    if (bottomDelta) extendWoodFrontFrame(frame, bottomDelta, "bottom");
  }
}

function woodFrameOuterSpan(frame: THREE.Object3D) {
  const rails = frame.children.filter((child) => (child as THREE.Mesh).isMesh && child.userData?.grainPiece === "rail") as THREE.Mesh[];
  if (!rails.length) return null;
  let top = -Infinity;
  let bottom = Infinity;
  for (const rail of rails) {
    const height = (rail.geometry as THREE.BoxGeometry).parameters?.height;
    if (typeof height !== "number") continue;
    const y = frame.position.y + rail.position.y;
    top = Math.max(top, y + height / 2);
    bottom = Math.min(bottom, y - height / 2);
  }
  return Number.isFinite(top) && top > bottom ? { top, bottom } : null;
}

/**
 * The door leaves grow to the cabinet edge after the gap fill is built, so the
 * fill used to stop short and the light shell showed at the top and at a stacker
 * joint. Stretch each fill to the box edge the leaves grew toward. Width and
 * depth stay put, so an Oxford pair keeps the same split.
 */
export function extendWoodDoorSeams(frontGroup: THREE.Object3D, bodyHeight: number, extendBottom: boolean) {
  const seams = frontGroup.children.filter((child) => child.userData?.cabinetDoorSeam) as THREE.Mesh[];
  const frames = frontGroup.children.filter((child) => child.userData?.physicalRails);
  const boxTop = bodyHeight / 2;
  const boxBottom = -bodyHeight / 2;
  for (const seam of seams) {
    const spans = frames
      .map((frame) => ({ span: woodFrameOuterSpan(frame), dx: Math.abs(frame.position.x - seam.position.x) }))
      .filter((item): item is { span: { top: number; bottom: number }; dx: number } => {
        if (!item.span || item.dx >= 0.85) return false;
        return item.span.bottom - 0.05 < seam.position.y && item.span.top + 0.05 > seam.position.y;
      })
      .sort((a, b) => a.dx - b.dx)
      .slice(0, 2);
    if (!spans.length) continue;
    let top = Math.max(...spans.map((item) => item.span.top));
    let bottom = Math.min(...spans.map((item) => item.span.bottom));
    if (boxTop - top < 0.02) top = boxTop;
    if (extendBottom && bottom - boxBottom < 0.02) bottom = boxBottom;
    const height = top - bottom;
    if (height < 0.02) continue;
    const params = (seam.geometry as THREE.BoxGeometry).parameters;
    // Overlap the stile edges by a hair so the rail corner does not read as a
    // light tick beside the gap. The door opening itself stays 1/8 inch.
    const cover = 0.002;
    const next = new THREE.BoxGeometry((params.width ?? 0.01) + cover * 2, height, params.depth ?? 0.012);
    seam.geometry.dispose();
    seam.geometry = next;
    seam.position.y = (top + bottom) / 2;
    seam.userData = { ...seam.userData, woodDoorSeamFullHeight: true };
  }
}

function concatGeometries(parts: THREE.BufferGeometry[]) {
  const names = ["position", "normal", "uv"] as const;
  let count = 0;
  for (const part of parts) count += part.getAttribute("position").count;
  const merged = new THREE.BufferGeometry();
  for (const name of names) {
    const itemSize = parts[0]?.getAttribute(name)?.itemSize ?? (name === "uv" ? 2 : 3);
    const array = new Float32Array(count * itemSize);
    let offset = 0;
    for (const part of parts) {
      const attribute = part.getAttribute(name);
      if (!attribute) continue;
      array.set(attribute.array as Float32Array, offset * itemSize);
      offset += attribute.count;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, itemSize));
  }
  return merged;
}

/** Drop triangles whose average normal matches. The geometry is non-indexed. */
function withoutFaces(geometry: THREE.BufferGeometry, reject: (normal: THREE.Vector3) => boolean) {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  const kept: number[] = [];
  const face = new THREE.Vector3();
  for (let index = 0; index < position.count; index += 3) {
    face.set(0, 0, 0);
    for (let corner = 0; corner < 3; corner += 1) {
      face.x += normal.getX(index + corner);
      face.y += normal.getY(index + corner);
      face.z += normal.getZ(index + corner);
    }
    if (reject(face.multiplyScalar(1 / 3))) continue;
    kept.push(index, index + 1, index + 2);
  }
  const next = new THREE.BufferGeometry();
  for (const [name, source, itemSize] of [["position", position, 3], ["normal", normal, 3], ["uv", uv, 2]] as const) {
    if (!source) continue;
    const array = new Float32Array(kept.length * itemSize);
    kept.forEach((vertex, offset) => {
      for (let component = 0; component < itemSize; component += 1) array[offset * itemSize + component] = source.getComponent(vertex, component);
    });
    next.setAttribute(name, new THREE.BufferAttribute(array, itemSize));
  }
  return next;
}

/**
 * Continue the pantry side and top forward to the door front, as part of the
 * shell. One mesh means one grain and one corner: the upper/lower split cannot
 * notch the edge, the door side is not on that plane, and the top has no groove
 * in front of it. The box's original width, height and depth stay on `parameters`.
 */
export function extendPantryShellToDoorFront(shell: THREE.Mesh, doorFrontZ: number) {
  const geometry = shell.geometry as THREE.BoxGeometry;
  const params = geometry.parameters;
  if (!params || typeof params.width !== "number" || typeof params.height !== "number" || typeof params.depth !== "number") return null;
  const carcassFront = params.depth / 2;
  const lipDepth = doorFrontZ + PANTRY_FRONT_LEAD - carcassFront;
  if (!(lipDepth > 0.004)) return null;
  const side = Math.min(PANTRY_SIDE_LIP, params.width / 4);
  const top = Math.min(PANTRY_TOP_LIP, params.height / 4);
  const frontZ = carcassFront + lipDepth;
  const extendedDepth = params.depth + lipDepth;
  const extendedCenterZ = (-params.depth / 2 + frontZ) / 2;
  const owned: THREE.BufferGeometry[] = [];
  const shellCopy = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  // One top face from the back of the cabinet to the door, and one side face
  // on each side. Separate lips left a seam across the top.
  owned.push(withoutFaces(shellCopy, (normal) => normal.y > 0.5 || Math.abs(normal.x) > 0.5 || normal.z > 0.5));
  shellCopy.dispose();
  const cap = new THREE.BoxGeometry(params.width, top, extendedDepth);
  cap.translate(0, params.height / 2 - top / 2, extendedCenterZ);
  owned.push(cap.toNonIndexed());
  cap.dispose();
  for (const sign of [-1, 1] as const) {
    const lip = new THREE.BoxGeometry(side, params.height - top, extendedDepth);
    lip.translate(sign * (params.width / 2 - side / 2), -top / 2, extendedCenterZ);
    owned.push(lip.toNonIndexed());
    lip.dispose();
  }
  const merged = concatGeometries(owned);
  (merged as THREE.BoxGeometry).parameters = {
    width: params.width,
    height: params.height,
    depth: params.depth,
    widthSegments: params.widthSegments ?? 1,
    heightSegments: params.heightSegments ?? 1,
    depthSegments: params.depthSegments ?? 1,
  };
  shell.geometry = merged;
  geometry.dispose();
  for (const part of owned) part.dispose();
  shell.userData = { ...shell.userData, pantryFrontExtended: true, pantryFrontZ: frontZ };
  return { lipDepth, frontZ };
}

function pantryDoorFrontZ(frontGroup: THREE.Object3D, fallback: number) {
  let front = fallback;
  frontGroup.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || (node.userData?.grainPiece !== "rail" && node.userData?.grainPiece !== "stile")) return;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box) return;
    let z = box.max.z;
    let current: THREE.Object3D | null = mesh;
    while (current && current !== frontGroup) {
      z += current.position.z;
      current = current.parent;
    }
    front = Math.max(front, frontGroup.position.z + z);
  });
  return front;
}

/** One clamped copy of the center grain, aspect-matched to the piece. Never tiled. */
export function pieceGrainTexture(
  source: THREE.Texture,
  widthIn: number,
  heightIn: number,
  grain: "vertical" | "horizontal",
  salt = 0,
): THREE.Texture {
  const uv = woodPanelPieceUv(widthIn, heightIn, grain, salt);
  const map = source.clone();
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.repeat.set(uv.repeatX, uv.repeatY);
  map.offset.set(uv.offsetX, uv.offsetY);
  map.center.set(uv.offsetX + uv.repeatX / 2, uv.offsetY + uv.repeatY / 2);
  map.rotation = uv.rotation;
  map.needsUpdate = true;
  return map;
}

function configureLargeFaceGrainMap(map: THREE.Texture): THREE.Texture {
  map.colorSpace = THREE.SRGBColorSpace;
  // Across the grain is one crop. Along the grain the canvas is already a
  // mirrored pair, so a repeat meets the same pixels and does not draw a line.
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = Math.max(map.anisotropy || 1, WOOD_LARGE_FACE_ANISOTROPY);
  map.repeat.set(1, 1);
  map.offset.set(0, 0);
  map.rotation = 0;
  map.center.set(0, 0);
  map.needsUpdate = true;
  return map;
}

/** Real-inch UVs for one large face. Door pieces never call this. */
export function applyLargeFaceWoodUv(
  geometry: THREE.BufferGeometry,
  grain: "vertical" | "along-length",
  sample: { width: number; height: number },
  salt = 0,
): THREE.BufferGeometry {
  const source = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const position = source.getAttribute("position");
  if (!position) return source;
  const points: Array<{ x: number; y: number; z: number }> = [];
  for (let index = 0; index < position.count; index += 1) {
    points.push({ x: position.getX(index) * 12, y: position.getY(index) * 12, z: position.getZ(index) * 12 });
  }
  const mapped = largeFacePositionUvs(points, grain, sample, salt);
  const uv = new THREE.Float32BufferAttribute(mapped.length * 2, 2);
  mapped.forEach((point, index) => uv.setXY(index, point.u, point.v));
  source.setAttribute("uv", uv);
  uv.needsUpdate = true;
  source.userData = { ...source.userData, largeFaceWoodUv: true, woodPanelSampleIn: sample, woodPanelGrain: grain };
  return source;
}

/**
 * Replace a framed door photograph with one copy of center-panel grain per piece.
 * The copy is cropped to the piece's aspect (rails are turned first). It is
 * clamped, never repeated, so a door cannot show a seam. Large faces (sides,
 * ends, tops, fillers, toe kicks) instead use one fixed real-inch scale.
 * Painted materials are not marked and are skipped.
 */
export function applyLoadedWoodPanelGrain(
  root: THREE.Object3D,
  image: CanvasImageSource & { width: number; height: number },
  options?: { drawersOnly?: boolean },
): boolean {
  const sample = woodPanelSampleInches(image.width, image.height);
  const largeBoard = largeFaceGrainCanvas(image);
  const largeMap = largeBoard ? configureLargeFaceGrainMap(new THREE.CanvasTexture(largeBoard)) : null;
  let applied = false;
  let index = 0;
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const material = mesh.material as THREE.MeshStandardMaterial;
    if (!material?.userData?.centerPanelGrain || typeof material.clone !== "function") return;
    const largeGrain = largeWoodFaceGrain(mesh.userData as Record<string, unknown>);
    if (largeGrain && largeMap && !options?.drawersOnly) {
      const salt = (index * 0.37 + mesh.position.x * 1.7 + mesh.position.y * 0.9 + mesh.position.z * 1.3) % 1;
      index += 1;
      const previousGeometry = mesh.geometry;
      mesh.geometry = applyLargeFaceWoodUv(previousGeometry, largeGrain, sample, salt);
      if (previousGeometry !== mesh.geometry) previousGeometry.dispose();
      const next = material.clone();
      next.map = largeMap;
      next.userData = {
        ...material.userData,
        centerPanelGrain: true,
        largeFaceWoodUv: true,
        woodPanelGrain: largeGrain,
        woodPanelSampleIn: sample,
        woodPanelGrainSalt: salt,
      };
      applyWoodDoorPhotoFidelity(next);
      mesh.material = next;
      applied = true;
      return;
    }
    const drawer = Boolean(mesh.userData?.cabinetDrawerFront);
    if (options?.drawersOnly && !drawer) return;
    if (!options?.drawersOnly && drawer && mesh.userData?.drawerGrain) return;
    const params = (mesh.geometry as THREE.BoxGeometry).parameters;
    let widthIn = typeof params?.width === "number" ? params.width * 12 : 0;
    let heightIn = typeof params?.height === "number" ? params.height * 12 : 0;
    if (widthIn < 0.5 || heightIn < 0.5) {
      mesh.geometry.computeBoundingBox();
      const size = new THREE.Vector3();
      mesh.geometry.boundingBox?.getSize(size);
      widthIn = Math.max(widthIn, size.x * 12);
      heightIn = Math.max(heightIn, size.y * 12);
    }
    const horizontal = mesh.userData?.grainPiece === "rail";
    const grain = horizontal ? "horizontal" : "vertical";
    const salt = (index * 0.37 + widthIn * 0.013 + heightIn * 0.021) % 1;
    index += 1;
    const board = pieceGrainCanvas(image, widthIn || 12, heightIn || 12, grain, salt);
    const map = board
      ? new THREE.CanvasTexture(board)
      : material.map
        ? pieceGrainTexture(material.map, widthIn || 12, heightIn || 12, grain, salt)
        : null;
    if (!map) return;
    if (board) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = THREE.ClampToEdgeWrapping;
      map.wrapT = THREE.ClampToEdgeWrapping;
      map.repeat.set(1, 1);
      map.offset.set(0, 0);
      map.rotation = 0;
    }
    map.needsUpdate = true;
    const next = material.clone();
    next.map = map;
    next.userData = {
      ...material.userData,
      centerPanelGrain: true,
      woodPanelGrain: grain,
      woodPanelGrainSalt: salt,
    };
    applyWoodDoorPhotoFidelity(next);
    mesh.material = next;
    applied = true;
  });
  return applied;
}

/**
 * The live designer room lights: hemisphere, a mirrored neutral key pair and the
 * room point light. Room width/depth are in inches; `wallHeight` is in scene units.
 * The pair splits the rig's key + fill energy, so overall brightness is unchanged.
 */
export function addThreeDDesignerRoomLights(
  scene: THREE.Scene,
  studioLights: DoorLightRig,
  roomWidthIn: number,
  roomDepthIn: number,
  wallHeight: number,
): THREE.Light[] {
  const maxSpan = Math.max(roomWidthIn, roomDepthIn) * INCH;
  const hemisphere = new THREE.HemisphereLight(studioLights.hemisphere.sky, studioLights.hemisphere.ground, studioLights.hemisphere.intensity);
  const pairIntensity = (studioLights.key.intensity + studioLights.fill.intensity) / 2;
  const [dx, dy, dz] = THREE_D_ROOM_KEY_DIRECTION;
  const centerX = roomWidthIn * INCH * 0.5;
  const centerZ = roomDepthIn * INCH * 0.5;
  const keyPair = ([1, -1] as const).map((side) => {
    const light = new THREE.DirectionalLight(THREE_D_ROOM_LIGHT_COLOR, pairIntensity);
    light.position.set(centerX + side * dx * maxSpan, dy * maxSpan, centerZ + dz * maxSpan);
    light.target.position.set(centerX, 0, centerZ);
    light.castShadow = false;
    light.userData = { designerRoomLight: side > 0 ? "key-east" : "key-west" };
    return light;
  });
  const roomLight = new THREE.PointLight(THREE_D_ROOM_LIGHT_COLOR, 2.8, maxSpan * 3.2, 2);
  roomLight.position.set(roomWidthIn * INCH * 0.5, wallHeight * 0.76, roomDepthIn * INCH * 0.5);
  roomLight.userData = { designerRoomLight: "room" };
  hemisphere.userData = { designerRoomLight: "hemisphere" };
  scene.add(hemisphere, ...keyPair, ...keyPair.map((light) => light.target), roomLight);
  return [hemisphere, ...keyPair, roomLight];
}

export function addThreeDProductionLightRig(
  scene: THREE.Scene,
  roomWidth: number,
  roomDepth: number,
  wallHeight: number,
): THREE.Light[] {
  const target = new THREE.Vector3(roomWidth * 0.5, wallHeight * 0.44, roomDepth * 0.47);
  const daylight = new THREE.RectAreaLight("#fff5e6", 4.5, Math.max(2.6, roomWidth * 0.72), Math.max(2.2, wallHeight * 0.38));
  daylight.position.set(roomWidth * 0.16, wallHeight * 0.84, roomDepth * 0.05);
  daylight.lookAt(target);
  daylight.userData = { productionRenderLight: true, rig: "daylight", cloneOnly: true };

  const ceiling = new THREE.RectAreaLight("#fff1db", 3.1, Math.max(2.7, roomWidth * 0.55), Math.max(2.4, roomDepth * 0.45));
  ceiling.position.set(roomWidth * 0.52, wallHeight * 0.94, roomDepth * 0.47);
  ceiling.lookAt(target);
  ceiling.userData = { productionRenderLight: true, rig: "ceiling", cloneOnly: true };

  const softFill = new THREE.PointLight("#f3efe8", 1.05, Math.max(roomWidth, roomDepth) * 2.4, 2);
  softFill.position.set(roomWidth * 0.88, wallHeight * 0.56, roomDepth * 0.82);
  softFill.userData = { productionRenderLight: true, rig: "soft-fill", cloneOnly: true };

  scene.add(daylight, ceiling, softFill);
  return [daylight, ceiling, softFill];
}

type SceneSku = {
  /** Stable source ID for a cabinet that came from the authoritative 2D design. */
  placementUid?: string | null;
  /**
   * A single-door wall cabinet hung turned horizontal as a range bridge. width
   * and height here are the UPRIGHT catalog box (W1836: 18 x 36); the scene
   * turns the whole case a quarter about its front normal, so it stands 36
   * wide x 18 tall with the door hinge on top or bottom.
   */
  turnedSideways?: boolean;
  distributorSkuId: number;
  cabinetId: number;
  masterCode: string;
  description: string | null;
  category?: string | null;
  subCategory?: string | null;
  applianceRole?: "base-height" | "countertop-opening" | "freestanding" | null;
  applianceProductId?: number | null;
  applianceCatalogCode?: string | null;
  applianceCatalogName?: string | null;
  applianceCatalogPrice?: number | null;
  rangeTopImageUrl?: string | null;
  rangeTopFinish?: "stainless" | "black-glass" | null;
  /** Distributor-specific construction marker retained from the placed cabinet. */
  constructionMethod?: string | null;
  placementType: string | null;
  width: unknown;
  height: unknown;
  depth: unknown;
  mountBottom?: number | null;
  numberOfDoors: number | null;
  numberOfDrawers: number | null;
  fixedShelfCount?: number | null;
  adjustableShelfCount?: number | null;
  glassDoor?: boolean | null;
  doorOrientation?: "side-by-side" | "stacked" | null;
  swing?: "left" | "right" | "double" | "none" | null;
  /** Open-end hand for a WAC/AW wall angle cabinet. Right tapers toward +X. */
  wallAngleEndHand?: "left" | "right" | null;
  /**
   * Exposed run end of a wall open shelf, as a viewer hand. The rounded shelf
   * front sits on this end; null means both ends butt a neighbour.
   */
  openShelfExposedHand?: "left" | "right" | null;
  /** Stamped neighbour side from the wall-run commit. Rendering uses wallAngleEndHand. */
  angleEndHand?: "left" | "right" | null;
  handleSide?: "left" | "right" | null;
  hardwarePosition?: "auto" | "left" | "center" | "right" | "paired" | "top-center" | null;
  openingType?: string | null;
  openingWidth?: number | null;
  openingHeight?: number | null;
  doorHeight?: number | null;
  drawerHeight?: number | null;
  drawerLayout?: string | null;
  layoutSpec?: string | null;
  ovenType?: "single" | "double" | null;
  /** A distributor source record has verified that its drawer rows are exterior faces. */
  sourceOvenDrawerLayout?: boolean | null;
  graphicType?: string | null;
  customProfile?: string | null;
  facePattern?: "slats" | "criss-cross" | "lattice" | "open" | null;
  cornerType?: string | null;
  cornerGeometryKind?: PlacedCornerGeometryKind;
  /** Original product visual selected in the 2D appliance palette. */
  catalogImageUrl?: string | null;
  /** Appliance package color; the 3D view recolors the stainless catalog photo and fridge body to match. */
  applianceFinish?: PlacedCabinet["applianceFinish"];
  decorativeEnd?: "none" | "left" | "right" | "both";
  masterTracShelfCut?: PlacedCabinet["masterTracShelfCut"];
	  fillerPieceGroupId?: string | null;
		  fillerTotalWidth?: number | null;
			  fillerPlacementMode?: "left" | "right" | "split" | null;
			  fillerMatchesFullOwnerEnvelope?: boolean | null;
		  fillerMiterAngle?: 22.5 | 45 | null;
		  fillerMiteredEnd?: "start" | "end" | null;
		  fillerTransitionKind?: "angled-wedge" | "corner-provisional" | "front-miter-pair" | null;
		  fillerTransitionPiece?: "owner" | "neighbor" | null;
	  fillerTransitionNeighborUid?: string | null;
	  fillerTransitionRearWidthIn?: number | null;
	  fillerTransitionFrontWidthIn?: number | null;
	  fillerTransitionStockWidthIn?: number | null;
	  fillerIndependentCabinetSupport?: boolean | null;
	  fillerTransitionFootprint?: Array<{ x: number; y: number }> | null;
		  countertopRearExtensionIn?: number | null;
	  islandFace?: PlacedCabinet["islandFace"];
	  islandCounterHeightWallCabinet?: boolean | null;
	  islandWallCabinetBaseTreatment?: "toe-kick" | "base-molding" | null;
	  waterfallLeft?: boolean | null;
	  waterfallRight?: boolean | null;
};

export type VanityFaceLayout = { drawerSide: 'left' | 'right'; drawerCount: number; drawerBankRatio: number };
/** Catalog-backed visual construction for a door style; never infer it from a finish name. */
export type ThreeDDoorProfile = {
  doorStyle: string | null;
  doorPanelType: string | null;
  railWidth?: string | number | null;
  stileWidth?: string | number | null;
  panelConstruction?: "raised" | "flat" | "slab" | "glass" | null;
  bevelWidth?: string | number | null;
  bevelDepth?: string | number | null;
  insideEdgeProfile?: string | null;
  drawerFrontType?: "five-piece-raised" | "five-piece-flat" | "slab" | null;
  grainDirection?: "vertical-stiles-horizontal-rails" | "vertical" | "horizontal" | "none" | null;
  finishSheen?: "satin" | "matte" | "gloss" | null;
  /**
   * AltaEuro slab whose catalog color is a style code, not a hex. Sides, tops,
   * and end panels use the door-face sample and this profile's sheen.
   */
  exposedSidesMatchDoorFace?: boolean;
  /** Catalog identity for per-style photo-face treatments. Not door geometry. */
  styleId?: number | null;
  styleCode?: string | null;
  distributorId?: number | null;
  /**
   * Painted / HDF / MDF finish. A painted face is a solid of the resolved color:
   * no door photo, no grain tile, no per-piece wood grain. See
   * `shared/paintedFinish.ts`.
   */
  paintedFinish?: boolean;
  /**
   * Which raised-panel profile is in force, from
   * `raisedPanelApplicationForStyle`. "library" is the default for a raised style
   * the WalzCraft wizard never dressed; "wizard" means the wizard's own profile
   * wins and the library entry is not applied.
   */
  raisedPanelSource?: "wizard" | "library" | "none";
  /**
   * Set only for a door whose approved render scored 10 (usesAuditBuilder). Every
   * front, drawer front and finished end panel of such a door is drawn by the
   * Door Rendering Audit builder from this, and the Designer's own face layers
   * (face frame, reveal, shadow gap, rails) are not drawn. Absent for every other
   * door, which keeps the existing Designer code unchanged.
   */
  auditBuilder?: AuditBuilderFront;
};

/**
 * Photo door faces whose mids ACES tone mapping lifts toward orange under the
 * studio rig. Each entry matches by catalog id, or by style code plus
 * distributor, so another style can be added without a special case.
 * Forest Rust (Ashford) / Rustic Hickory is 330011, code RH, distributor 210001.
 */
export const PHOTO_FACE_TONE_MAP_OFF_STYLES: readonly {
  id?: number;
  styleCode?: string;
  distributorId?: number;
}[] = [
  { id: 330011, styleCode: "RH", distributorId: 210001 },
];

export function photoFaceSkipsToneMapping(style: {
  id?: number | null;
  styleCode?: string | null;
  distributorId?: number | null;
} | null | undefined): boolean {
  if (!style) return false;
  const code = (style.styleCode ?? "").trim().toUpperCase();
  const distributorId = style.distributorId ?? null;
  const id = style.id ?? null;
  return PHOTO_FACE_TONE_MAP_OFF_STYLES.some((entry) => {
    if (entry.id != null && id === entry.id) return true;
    if (!entry.styleCode || entry.distributorId == null) return false;
    return code === entry.styleCode.trim().toUpperCase() && distributorId === entry.distributorId;
  });
}

/** Copies catalog id, style code, and distributor onto the 3D door profile the renderer matches. */
export function withCatalogDoorStyleIdentity<T extends object>(
  style: ({ id: number; styleCode?: string | null; distributorId?: number | null } & AuditBuilderStyle) | null | undefined,
  profile: T | null,
): T | (T & { styleId: number; styleCode: string | null; distributorId: number | null; auditBuilder?: AuditBuilderFront }) | null {
  if (!profile) return null;
  if (!style) return profile;
  // Score 10 AND approved, this door only (never its line-mates). Every other
  // door gets exactly the object it got before.
  const auditBuilder = auditBuilderFrontFor(style, () => {
    const appearance = resolveDoorStyleAppearance({
      ...(style as object),
      ...(style.renderHex ? { color: style.renderHex } : {}),
    } as never);
    return { finishHex: appearance.finishHex, stainedWood: appearance.stainedWood, profile: appearance.profile };
  });
  return {
    ...profile,
    styleId: style.id,
    styleCode: style.styleCode ?? null,
    distributorId: style.distributorId ?? null,
    ...(auditBuilder ? { auditBuilder } : {}),
  };
}

export function resolvedThreeDVanityFaceLayout(layoutSpec: string | null | undefined): VanityFaceLayout | null {
  if (!layoutSpec) return null;
  try {
    const parsed = JSON.parse(layoutSpec) as { vanity?: Partial<VanityFaceLayout> };
    if (!parsed.vanity || (parsed.vanity.drawerSide !== 'left' && parsed.vanity.drawerSide !== 'right')) return null;
    return {
      drawerSide: parsed.vanity.drawerSide,
      drawerCount: Math.max(1, Math.min(8, Number(parsed.vanity.drawerCount) || 1)),
      drawerBankRatio: Math.min(0.55, Math.max(0.28, Number(parsed.vanity.drawerBankRatio) || 0.4)),
    };
  } catch {
    return null;
  }
}

export type InteractiveRoomScene = {
  roomShape: { id: string; name: string; defaultDimensions: unknown; geometryTemplate: unknown } | null;
  layout: { id: string; name: string } | null;
  suggestions: Array<{
    zone: { zoneKey: string; label: string; wallKey: string | null; sequence: number; placementType: string | null; required: boolean };
    sku: SceneSku | null;
  }>;
  materials: {
    cabinet: { publicName: string | null; name: string; color: string | null; finish: string | null; doorStyle: string | null; doorPanelType: string | null };
    defaults: { floor: string; countertop: string; backsplash: string; wall: string };
  } | null;
};

export type InteractiveRoomOrderSummary = {
  itemCount: number;
  pricedLineCount: number;
  unpricedLineCount: number;
  subtotal: number;
};

export type InteractiveRoomOrderLine = {
  id: string;
  label: string;
  detail?: string | null;
  quantity: number;
  unitPrice: number | null;
  lineTotal: number | null;
  /** Exact saved-plan cabinet UIDs represented by this order line. */
  placementUids?: string[];
};

export function threeDOrderLineForSelectedCabinet(
  orderLines: readonly InteractiveRoomOrderLine[],
  selectedCabinet: Pick<ThreeDCabinetHit, "uid" | "masterCode">,
): InteractiveRoomOrderLine | null {
  if (selectedCabinet.uid) {
    const exactLine = orderLines.find((entry) => entry.placementUids?.includes(selectedCabinet.uid!));
    if (exactLine) return exactLine;
  }
  return orderLines.find((entry) => `${entry.label} ${entry.detail ?? ""}`.toUpperCase().includes(selectedCabinet.masterCode.toUpperCase())) ?? null;
}

export type InteractiveRoomCatalogItem = {
	  id: number;
	  sourceCabinetId?: number;
	  masterCode: string;
  description: string | null;
  category: "Cabinet" | "Accessory" | "Appliance";
  catalogGroup?: ThreeDCatalogGroup;
  placement?: string | null;
  width?: number | null;
  height?: number | null;
	  depth?: number | null;
	  glassDoor?: boolean;
	  glassDoorAddonCode?: string | null;
  replacementMasterCode?: string | null;
  aliases?: readonly string[] | string | null;
  sku?: string | null;
  vendorSku?: string | null;
  altSku1?: string | null;
  altSku2?: string | null;
  altSku3?: string | null;
};

export function threeDCatalogDragFitText(item: Pick<InteractiveRoomCatalogItem, "masterCode">, fit: WallGapFitPreview): string {
  if (fit.status === "invalid") {
    if (!fit.containsTarget) return `${item.masterCode} uses ${formatEighthInches(fit.requiredSpan)} · pointer is outside the nearest ${formatEighthInches(fit.availableSpan)} opening at ${formatEighthInches(fit.gap.start)}–${formatEighthInches(fit.gap.start + fit.gap.length)}`;
    return `${item.masterCode} uses ${formatEighthInches(fit.requiredSpan)} · opening ${formatEighthInches(fit.availableSpan)} · short ${formatEighthInches(fit.shortage)}`;
  }
  return `${item.masterCode} uses ${formatEighthInches(fit.requiredSpan)} of ${formatEighthInches(fit.availableSpan)} · snap ${formatEighthInches(fit.snapStart)}–${formatEighthInches(fit.snapEnd)} · left ${formatEighthInches(fit.before)} · right ${formatEighthInches(fit.after)}`;
}

export const THREE_D_CATALOG_GROUPS = ["All", "Base", "Corner", "Wall", "Tall", "Appliances", "Accessories"] as const;
export type ThreeDCatalogGroup = (typeof THREE_D_CATALOG_GROUPS)[number];

export function filteredThreeDCatalogItems(items: InteractiveRoomCatalogItem[], group: ThreeDCatalogGroup, search: string): InteractiveRoomCatalogItem[] {
  const query = search.trim();
  const grouped = items.filter((item) => {
    const itemGroup = item.catalogGroup ?? (item.category === "Appliance" ? "Appliances" : item.category === "Accessory" ? "Accessories" : "Base");
    return group === "All" || itemGroup === group;
  });
  if (!query) return grouped;
  return searchCatalogItems(grouped, query, (item, raw) => `${item.description ?? ""} ${item.category}`.toLowerCase().includes(raw.toLowerCase()))
    .map((hit) => hit.item);
}

/** Core 2D-style capabilities preserved in the compact, canvas-first 3D toolbar. */
export const THREE_D_WORKSPACE_ACTIONS = ["catalog", "view", "finish", "room", "output"] as const;

/** The add-from-catalog strip remains available for both starter rooms and saved 2D plans. */
export function shouldShowThreeDCatalog(catalogItems: InteractiveRoomCatalogItem[]): boolean {
  return catalogItems.length > 0;
}

/** The manual cart sync is meaningful only when the current 3D order has cabinet lines. */
export function canSyncThreeDOrderToCart(orderLines: readonly InteractiveRoomOrderLine[]): boolean {
  return orderLines.length > 0;
}

/** Exact remaining room from the selected cabinet to its immediate neighbors or wall edges. */
export function threeDWallClearanceText(measurement: Pick<WallSpanMeasure, "before" | "after" | "beforeIsCabinet" | "afterIsCabinet"> | null): string | null {
  if (!measurement) return null;
  const beforeBoundary = measurement.beforeIsCabinet ? "previous cabinet" : "wall edge";
  const afterBoundary = measurement.afterIsCabinet ? "next cabinet" : "wall edge";
  return `Open space: ${formatInches(measurement.before)} to ${beforeBoundary} · ${formatInches(measurement.after)} to ${afterBoundary}`;
}

/** Live 3D fit text derived from the same plan coordinates used by collision validation. */
export function threeDWallFitGuideText(measurement: WallCabinetFitMeasure | null): string | null {
  if (!measurement) return null;
  const required = exactFittedFillerInches(measurement.requiredSpan);
  const available = exactFittedFillerInches(measurement.availableSpan);
  const boundaries = `${measurement.beforeBoundary} to ${measurement.afterBoundary}`;
  const snap = `${exactFittedFillerInches(measurement.snapStart)}–${exactFittedFillerInches(measurement.snapEnd)}`;
  if (!measurement.seated) {
    return `Placement guide: cabinet uses ${required} · not seated on the ${measurement.side} wall · snap to a wall to measure available space`;
  }
  if (measurement.status === "overlap") {
    const overlaps = [
      measurement.leftOverlap > 0 ? `left overlap ${exactFittedFillerInches(measurement.leftOverlap)}` : null,
      measurement.rightOverlap > 0 ? `right overlap ${exactFittedFillerInches(measurement.rightOverlap)}` : null,
    ].filter((value): value is string => value != null);
    return `Used ${required} · available opening ${available} (${boundaries}) · ${overlaps.join(" · ")} · valid snap target ${snap}`;
  }
  if (measurement.status === "insufficient") {
    return `Used ${required} · available opening ${available} (${boundaries}) · short ${exactFittedFillerInches(measurement.shortage)} · choose a smaller cabinet`;
  }
  return `Used ${required} · available opening ${available} (${boundaries}) · snap target ${snap} · left remaining ${exactFittedFillerInches(measurement.snapBefore)} · right remaining ${exactFittedFillerInches(measurement.snapAfter)} · 0\" overlap`;
}

export function exactFittedFillerInches(width: number): string {
  return formatEighthInches(width);
}

/** Automatic gap fillers retain a source-catalog description marked "cut to". */
export function threeDFittedFillerWidthText(cabinet: Pick<PlacedCabinet, "masterCode" | "description" | "category" | "subCategory" | "width">): string | null {
  const identity = `${cabinet.masterCode} ${cabinet.description ?? ""} ${cabinet.category ?? ""} ${cabinet.subCategory ?? ""}`.toLowerCase();
  const isFiller = /\bfiller\b|\bscribe\b/.test(identity);
  const isAutomaticFit = /\bcut to\b/.test(cabinet.description ?? "");
  if (!isFiller || !isAutomaticFit || !Number.isFinite(cabinet.width) || cabinet.width <= 0) return null;
  return `Filler cut: ${exactFittedFillerInches(cabinet.width)}`;
}

/**
 * One compact 3D notice replaces the former separate fitted-cut and maximum
 * panels. Identical stock fillers with the same installed measurement are
 * grouped, but every installed piece remains represented in `quantity` and
 * every over-maximum condition remains visible.
 */
export type ThreeDFillerMeasurementNoticeEntry = {
  masterCode: string;
  installedWidth: number;
  maximum: number;
  over: boolean;
  quantity: number;
};

export function threeDFillerMeasurementNoticeEntries(placed: readonly PlacedCabinet[]): ThreeDFillerMeasurementNoticeEntry[] {
  const grouped = new Map<string, ThreeDFillerMeasurementNoticeEntry>();
  for (const cabinet of placed) {
    if (!isFillerItem(cabinet)) continue;
    const installedWidth = Math.min(Math.abs(Number(cabinet.width)), Math.abs(Number(cabinet.depth)));
    if (!Number.isFinite(installedWidth) || installedWidth <= 0) continue;
    const range = fillerWidthRange(cabinet);
    const maximum = range == null ? 3 : range.max;
    const over = installedWidth > maximum + 0.001;
    const key = `${cabinet.masterCode}|${installedWidth}|${maximum}|${over}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.quantity += 1;
      continue;
    }
    grouped.set(key, { masterCode: cabinet.masterCode, installedWidth, maximum, over, quantity: 1 });
  }
  return Array.from(grouped.values());
}

/** A complete two-piece 45° front miter confirms a physical cabinet-front datum in the 3D planner. */
export type ThreeDFrontDatumSnap = {
  groupId: string;
  datumIn: 12 | 24;
  placement: "base" | "wall" | "tall";
  cabinetCodes: [string, string];
};

/**
 * Only show a green 3D datum confirmation when the saved design carries both
 * source-priced front-miter boards and both supporting cabinets. A loose,
 * legacy wedge or a one-sided filler must never claim an aligned 24″/12″ face.
 */
export function threeDFrontDatumSnapIndicators(placed: readonly PlacedCabinet[]): ThreeDFrontDatumSnap[] {
  const byUid = new Map(placed.map((cabinet) => [cabinet.uid, cabinet]));
  const groups = new Map<string, PlacedCabinet[]>();
  for (const cabinet of placed) {
    if (cabinet.fillerTransitionKind !== "front-miter-pair" || !cabinet.fillerPieceGroupId) continue;
    const members = groups.get(cabinet.fillerPieceGroupId) ?? [];
    members.push(cabinet);
    groups.set(cabinet.fillerPieceGroupId, members);
  }

  return Array.from(groups.entries()).flatMap(([groupId, fillers]): ThreeDFrontDatumSnap[] => {
    if (fillers.length !== 2) return [];
    const [first, second] = fillers;
    if (!first || !second || first.placement !== second.placement) return [];
    if (first.placement !== "base" && first.placement !== "wall" && first.placement !== "tall") return [];
    const placement: ThreeDFrontDatumSnap["placement"] = first.placement;
    const pieces = new Set(fillers.map((filler) => filler.fillerTransitionPiece));
    if (!pieces.has("owner") || !pieces.has("neighbor")) return [];
    if (!fillers.every((filler) => filler.fillerIndependentCabinetSupport === true && (filler.fillerTransitionPlanFootprint?.length ?? 0) >= 3)) return [];

    const ownerUid = first.fillerForCabinetUid ?? second.fillerTransitionNeighborUid;
    const neighborUid = first.fillerTransitionNeighborUid ?? second.fillerForCabinetUid;
    const owner = ownerUid ? byUid.get(ownerUid) : null;
    const neighbor = neighborUid ? byUid.get(neighborUid) : null;
    if (!owner || !neighbor || owner.placement !== placement || neighbor.placement !== placement) return [];
    const datumIn: ThreeDFrontDatumSnap["datumIn"] = placement === "wall" ? 12 : 24;

    return [{
      groupId,
      datumIn,
      placement,
      cabinetCodes: [owner.masterCode, neighbor.masterCode] as [string, string],
    }];
  }).sort((left, right) => left.groupId.localeCompare(right.groupId));
}

export type InteractiveRoomPresentation = {
  cabinetFinish: string;
  countertopFinish: string;
  windowScene?: WindowSceneKind;
  windowFrameStyle?: WindowFrameStyle;
};

export type WindowSceneKind = "daylight" | "garden" | "woodland" | "coastal" | "urban" | "mountain" | "night" | "city-skyline" | "desert" | "snow" | "seasonal-garden" | "autumn-woodland" | "suburban" | "privacy";
export type WindowFrameStyle = "white" | "black" | "wood";
export type WindowConstructionStyle = "picture" | "double-hung" | "casement" | "slider" | "french-cottage";
export type WindowGridStyle = "scene-default" | "none" | "1x0" | "2x0" | "3x0" | "0x1" | "0x2" | "0x3" | "1x1" | "2x1" | "2x2" | "3x2";
export const DEFAULT_WINDOW_SCENE_KIND: WindowSceneKind = "garden";

export function windowFrameColor(style: WindowFrameStyle): string {
  if (style === "black") return "#20252b";
  if (style === "wood") return "#8a5a35";
  return "#f4f0e8";
}
export function windowConstructionGrid(style: WindowConstructionStyle = "picture"): { columns: number; rows: number } {
  if (style === "double-hung") return { columns: 0, rows: 1 };
  if (style === "casement" || style === "slider") return { columns: 1, rows: 0 };
  if (style === "french-cottage") return { columns: 1, rows: 1 };
  return { columns: 0, rows: 0 };
}

/** Real reference photographs used behind architectural window openings. */
export const WINDOW_SCENE_ASSETS: Partial<Record<WindowSceneKind, string>> = {
  // Outdoor-only photos: the Designer supplies the architectural frame and
  // glass, so these assets must not contain a second window or interior room.
  garden: "/manus-storage/garden-outdoor_99c686e1.jpg",
  woodland: "/manus-storage/woodland-outdoor_a7243038.jpg",
  coastal: "/manus-storage/coastal-outdoor_a5ed6982.jpg",
  urban: "/manus-storage/window-urban_617d07dc.jpg",
  mountain: "/manus-storage/window-mountain_2ede9ff2.jpg",
  night: "/manus-storage/window-night_0bb50bde.jpg",
  "city-skyline": "/manus-storage/city-skyline-window_f7ff8dee.jpg",
  desert: "/manus-storage/desert-landscape_64300d12.jpg",
  snow: "/manus-storage/snowy-mountain-window_37b56d4c.jpeg",
  "seasonal-garden": "/manus-storage/seasonal-garden_a6dc49d7.jpg",
  "autumn-woodland": "/manus-storage/autumn-woodland_eed9c157.jpg",
};

/** Source and license notes for the photographic presets shown in the Designer. */
export const WINDOW_SCENE_SOURCES = {
  garden: { photographer: "Karl432", license: "CC BY-SA 4.0", source: "Wikimedia Commons — View into a garden through an open ground floor window in Germany" },
  woodland: { photographer: "Johannes Plenio", license: "CC0 1.0", source: "Wikimedia Commons — Pexels-photo-1114896.jpg" },
  coastal: { photographer: "Peter Toporowski", license: "CC BY-SA 2.0", source: "Wikimedia Commons — Sylt: Window With A View" },
  "city-skyline": { photographer: "Clark Gu", license: "Unsplash License", source: "Unsplash — A view of a city from a window in a building" },
  desert: { photographer: "NEOM", license: "Unsplash License", source: "Unsplash — A desert landscape with mountains in the background" },
  snow: { photographer: "Chris F", license: "Pexels License", source: "Pexels — Serene snowy mountain landscape in winter" },
  "seasonal-garden": { photographer: "Manus image generation", license: "Original generated asset", source: "Manus-generated outdoor seasonal garden background" },
  "autumn-woodland": { photographer: "Manus image generation", license: "Original generated asset", source: "Manus-generated outdoor autumn woodland background" },
} as const;

export function windowSceneAssetUrl(kind: WindowSceneKind): string | null {
  return WINDOW_SCENE_ASSETS[kind] ?? null;
}

export type ThreeDCabinetFinishPreviewOption = {
  id: string;
  name: string;
  color: string;
};

/** Cycles Plan colors → each real selected catalog finish → Plan colors. */
export function nextThreeDCabinetFinishPreviewId(
  options: readonly ThreeDCabinetFinishPreviewOption[],
  currentId: string | null,
): string | null {
  if (options.length === 0) return null;
  if (currentId == null) return options[0]!.id;
  const currentIndex = options.findIndex((option) => option.id === currentId);
  return currentIndex >= 0 && currentIndex < options.length - 1 ? options[currentIndex + 1]!.id : null;
}

export type ThreeDCabinetMoveDirection = "up" | "down" | "left" | "right" | "in" | "out";

export type ThreeDPlanMoveDelta = { x: number; y: number };

export type ThreeDCabinetMoveResult = {
  status: "moved" | "blocked";
  message: string;
};

export function ThreeDCabinetMoveButton({ testId, direction, title, className, onMove, children }: {
  testId: string;
  direction: ThreeDCabinetMoveDirection;
  title: string;
  className: string;
  onMove: (direction: ThreeDCabinetMoveDirection) => void;
  children: ReactNode;
}) {
  const claimPointer = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.nativeEvent.stopImmediatePropagation?.();
    if (event.button === 0 && event.isPrimary !== false) onMove(direction);
  };
  const activateFromKeyboard = (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (event.detail === 0) onMove(direction);
  };
  return <button data-testid={testId} type="button" onPointerDownCapture={claimPointer} onClick={activateFromKeyboard} className={className} title={title}>{children}</button>;
}

/** Converts a screen-left/right request into the selected wall's horizontal plan axis. */
export function threeDScreenHorizontalPlanDelta(
  side: WallSide,
  direction: "left" | "right",
  incrementIn: number,
  cameraRight: Pick<THREE.Vector3, "x" | "z">,
): ThreeDPlanMoveDelta {
  const step = Math.max(0.125, Math.min(24, Number(incrementIn) || 1));
  const run = side === "top" || side === "bottom" ? { x: 1, y: 0 } : { x: 0, y: 1 };
  const runPointsScreenRight = run.x * cameraRight.x + run.y * cameraRight.z >= 0;
  const screenRight = runPointsScreenRight ? run : { x: -run.x, y: -run.y };
  const sign = direction === "right" ? 1 : -1;
  const x = screenRight.x * step * sign;
  const y = screenRight.y * step * sign;
  return { x: Math.abs(x) < 1e-9 ? 0 : x, y: Math.abs(y) < 1e-9 ? 0 : y };
}
export type ThreeDCatalogDropTarget = { x: number; y: number; wall?: WallSide; placementUid?: string | null };
export const THREE_D_MIN_MOVE_INCREMENT_IN = 0.125;
export const THREE_D_MAX_MOVE_INCREMENT_IN = 24;
const THREE_D_FRACTION_GLYPHS: Record<string, number> = {
  "⅛": 0.125,
  "¼": 0.25,
  "⅜": 0.375,
  "½": 0.5,
  "⅝": 0.625,
  "¾": 0.75,
  "⅞": 0.875,
};

export function parsedThreeDCabinetMoveIncrement(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const text = value.trim().replace(/(?:in(?:ches?)?|["″])$/i, "").trim();
  if (!text) return null;
  const glyph = text.match(/^(\d+(?:\.\d+)?)?\s*([⅛¼⅜½⅝¾⅞])$/);
  if (glyph) return Number(glyph[1] || 0) + THREE_D_FRACTION_GLYPHS[glyph[2]];
  const mixed = text.match(/^(\d+(?:\.\d+)?)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    return denominator > 0 ? Number(mixed[1]) + Number(mixed[2]) / denominator : null;
  }
  const fraction = text.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    return denominator > 0 ? Number(fraction[1]) / denominator : null;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : null;
}

export function normalizedThreeDCabinetMoveIncrement(value: unknown): number {
  const parsed = parsedThreeDCabinetMoveIncrement(value);
  if (parsed == null) return 1;
  const bounded = Math.min(THREE_D_MAX_MOVE_INCREMENT_IN, Math.max(THREE_D_MIN_MOVE_INCREMENT_IN, parsed));
  return Math.round(bounded * 8) / 8;
}
export const THREE_D_EMBEDDED_TOOLBAR_CLASS = "absolute right-3 top-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-wrap justify-end gap-1 rounded-lg border bg-background/95 p-1.5 shadow-sm backdrop-blur";
export function threeDPreviewFadeAllowed(prefersReducedMotion: boolean): boolean {
  return !prefersReducedMotion;
}
export function threeDTemporaryPreviewCounterText(counter?: { current: number; total: number }): string | null {
  return counter && counter.total > 1 ? `Suggestion ${counter.current} of ${counter.total}` : null;
}

/** Cabinet attributes stay locked until an intentional click or context-menu action picks another cabinet. */
export function threeDPointerSelectsCabinet(gesture: "move" | "up" | "context", travelPx = 0): boolean {
  return gesture === "context" || (gesture === "up" && travelPx < 6);
}

  /** Touch and pen devices open Window Attributes on a stationary tap; mouse keeps right-click. */
export function threeDTouchTapOpensWindow(
  pointerType: string,
  travelPx: number,
  openingKind: WallOpening["kind"] | null | undefined,
): boolean {
  return pointerType !== "mouse"
    && openingKind === "window"
    && threeDPointerSelectsCabinet("up", travelPx);
}

export type ThreeDRightPointerGesture = "none" | "context" | "drag";
export function threeDRightPointerGesture(button: number, travelPx: number, hasMovableCabinet: boolean): ThreeDRightPointerGesture {
  if (button !== 2 || !hasMovableCabinet) return "none";
  return travelPx >= 6 ? "drag" : "context";
}

export function threeDCabinetWallDragText(cabinet: Pick<PlacedCabinet, "masterCode">, preview: CabinetWallDragPreview): string {
  const code = cabinet.masterCode || "Cabinet";
  if (!preview.fit.containsTarget) {
    return `${code} · pointer is outside the nearest ${formatEighthInches(preview.fit.availableSpan)} opening`;
  }
  if (preview.fit.status !== "valid") {
    return `${code} uses ${formatEighthInches(preview.fit.requiredSpan)} · opening ${formatEighthInches(preview.fit.availableSpan)} · ${formatEighthInches(preview.fit.shortage)} too small`;
  }
  if (!preview.candidate) return `${code} · selected seam is blocked by another item`;
  if (!preview.snapped) {
    return `${code} · position ${formatEighthInches(preview.fit.snapStart)}–${formatEighthInches(preview.fit.snapEnd)} · left clearance ${formatEighthInches(preview.fit.before)} · right clearance ${formatEighthInches(preview.fit.after)} · 0" overlap`;
  }
  const contact = preview.fit.before <= 1e-9 ? "touching previous edge" : "touching next edge";
  return `${code} · snap ${formatEighthInches(preview.fit.snapStart)}–${formatEighthInches(preview.fit.snapEnd)} · ${contact} · 0" gap · 0" overlap`;
}

export function ThreeDRemainingSpaceLine({ before, after }: { before: number; after: number }) {
  const safeBefore = Math.max(0, before);
  const safeAfter = Math.max(0, after);
  return <div data-testid="three-d-drag-remaining-line" aria-hidden="true" className="pointer-events-none absolute left-3 right-3 top-28 z-30 flex items-center gap-1 rounded-md bg-white/90 px-2 py-2 shadow-sm backdrop-blur">
    <div data-testid="three-d-drag-remaining-before" className="relative min-w-0 border-t-2 border-[#1a2744]" style={{ flexGrow: Math.max(safeBefore, 0.01) }}><span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded bg-[#1a2744] px-1 py-0.5 text-[9px] font-bold leading-none text-white">{formatEighthInches(safeBefore)}</span></div>
    <div className="shrink-0 rounded border border-dashed border-emerald-700 bg-emerald-100 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide text-emerald-900">Cabinet</div>
    <div data-testid="three-d-drag-remaining-after" className="relative min-w-0 border-t-2 border-[#1a2744]" style={{ flexGrow: Math.max(safeAfter, 0.01) }}><span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded bg-[#1a2744] px-1 py-0.5 text-[9px] font-bold leading-none text-white">{formatEighthInches(safeAfter)}</span></div>
  </div>;
}

interface Props {
  scene: InteractiveRoomScene;
  /** Current 2D design items take precedence over starter-layout suggestions. */
  placed?: PlacedCabinet[];
  /** Draw crown rails around the exposed tops of upper cabinets. */
  crown?: boolean;
  /** Apply the selected finished toe-kick skin to every eligible floor cabinet. */
  toeKick?: boolean;
  roomOverride?: RoomData;
  /** Doors, cased openings, and windows from the current 2D plan. */
  openings?: WallOpening[];
  /** Countertop sink fixtures from the current 2D plan. */
  sinks?: SinkFixture[];
  /**
   * Bottom-grid accessory labels already on this design. A matching placed
   * Pelican sink draws the grid in its bowl. The grid is not a placed fixture.
   */
  bottomGridSurfaceNames?: readonly string[];
  /** Source-measured wall pot-fillers attached to valid range/cooktop walls. */
  potFillers?: PotFillerFixture[];
  /** Island zone, movable furniture, and half walls from the current 2D plan. */
	  island?: IslandZone | null;
	  /** A host-issued one-shot request to rotate the camera toward an island face. */
	  islandFocusRequest?: { face: "front" | "back"; key: number } | null;
  furniture?: PlacedFurniture[];
  /** Host furniture selection synchronized into the 3D fixture action card. */
  selectedFurnitureUid?: string | null;
  /** Selects the same movable fixture in the host 2D designer. */
  onSelectFurniture?: (uid: string | null) => void;
  /** Removes a movable fixture through the authoritative plan state. */
  onRemoveFurniture?: (uid: string) => void;
  /** Uses the same 90-degree rotation action as Floor Plan furniture controls. */
  onRotateFurniture?: (uid: string) => void;
  ponyWalls?: PonyWall[];
  orderSummary?: InteractiveRoomOrderSummary;
  orderLines?: InteractiveRoomOrderLine[];
  initialPresentation?: InteractiveRoomPresentation;
  /** Active design-tool finish derived from the chosen catalog door style. */
  catalogFinishOverride?: string | null;
  /** Admin render exposure shared with the door audit. Null keeps the style rig. */
  renderExposure?: number | null;
  /** CIEDE2000 pass limit. Null uses the default of 3. */
  colorDeltaEMax?: number | null;
  /** Approved render hex. Missing does not block photo renders. */
  doorRenderHex?: string | null;
  /** Real selected catalog finishes available for a temporary whole-room color check. */
  cabinetFinishPreviewOptions?: ThreeDCabinetFinishPreviewOption[];
  /** Door styles the owner can apply from the 3D front view on every screen size. */
  doorStyleChoices?: { id: number; name: string }[];
  selectedDoorStyleId?: number | null;
  onDoorStyleChange?: (styleId: number) => void;
  /** Exact resolved 2D finish color for each placed cabinet, keyed by placement UID. */
  cabinetFinishOverrides?: Record<string, string>;
  /** Exact saved 2D door profile for each placed cabinet, keyed by placement UID. */
  cabinetDoorProfiles?: Record<string, ThreeDDoorProfile>;
  /** Exact admin door-sample URL for each placed cabinet's effective saved style. */
  cabinetDoorSampleUrls?: Record<string, string>;
  /** Drawer-front sample for meshes marked cabinetDrawerFront. Wall cabinets ignore it. */
  cabinetDrawerSampleUrls?: Record<string, string>;
  /** Combined swatches are suppressed so a wall stays one solid face. */
  cabinetFaceSourceKinds?: Record<string, FaceSourceKind>;
  /** Processed DLC_FR26 crop sizes per placed cabinet (door/drawer fit without stretching). */
  cabinetFaceCrops?: Record<string, DlcFaceCrop>;
  /** Same, for catalog-finish mode. */
  catalogFaceCrop?: DlcFaceCrop | null;
  /** Live Cabinet Config product visual for each placed cabinet, keyed by placement UID. */
  cabinetFrontVisuals?: Record<string, string>;
  /** Exact selected 2D door sample applied to 3D cabinet faces in catalog-finish mode. */
  catalogDoorSampleUrl?: string | null;
  /** Drawer-front sample for the active style. Ignored on wall cabinets. */
  catalogDrawerSampleUrl?: string | null;
  /** Active style face class. Combined swatches are not mapped onto faces. */
  catalogFaceSourceKind?: FaceSourceKind;
  /** Administration room scene is a visual target reference only; it never replaces saved plan geometry. */
  catalogRoomSceneUrl?: string | null;
  /** Visual-only scene shown through architectural windows in 3D. */
  windowSceneKind?: WindowSceneKind;
  /** Architectural frame finish applied to window trim and mullions. */
  windowFrameStyle?: WindowFrameStyle;
  /** Active 2D style geometry; required when a persisted saved-room scene has sparse material metadata. */
  catalogDoorProfile?: ThreeDDoorProfile | null;
  /** The exact design-level hardware choice; `none` deliberately renders no pulls. */
  hardwareStyleId?: HardwareStyleId;
  /** Optional real catalog finish tint for the existing selected hardware proxy. */
  hardwareAccent?: string;
  /** Published finish name. Drives the 3D metal response; the accent is only the color. */
  hardwareFinish?: string | null;
  /** Measured catalog pull length. Oversized pulls are not drawn on cabinets they do not fit. */
  hardwarePullLengthIn?: number | null;
  /** Regular Designer-owned saved choice. Absent in read-only/other-tool viewers. */
  /** Human-readable catalog selections used in PDF and account-email output. */
  catalogFinishName?: string | null;
  /** Exact selected catalog identities retained with a final render for audit. */
  catalogFinishProductId?: number | null;
  /** Independent island cabinet finish/style used by the finished-photo prompt. */
  catalogIslandCabinetName?: string | null;
  catalogIslandCabinetColor?: string | null;
  catalogIslandCabinetProductId?: number | null;
  catalogIslandDoorSampleUrl?: string | null;
  catalogCountertopName?: string | null;
  catalogCountertopProductId?: number | null;
  catalogCountertopReferenceUrl?: string | null;
  catalogIslandCountertopName?: string | null;
  catalogIslandCountertopProductId?: number | null;
  catalogIslandCountertopReferenceUrl?: string | null;
  catalogFlooringName?: string | null;
  catalogFlooringProductId?: number | null;
  catalogFlooringReferenceUrl?: string | null;
  catalogFlooringCategory?: string | null;
  catalogFlooringSubCategory?: string | null;
  catalogFlooringSize?: string | null;
  catalogBacksplashName?: string | null;
  catalogBacksplashProductId?: number | null;
  catalogBacksplashReferenceUrl?: string | null;
  catalogHardwareReferenceUrl?: string | null;
  /** Exact selected hardware name/finish/SKU for the saved material manifest. */
  catalogHardwareName?: string | null;
  /** Saved-design identity anchors a manual final render to an auditable record. */
  savedDesignId?: number | null;
  savedDesignRevision?: string | null;
  /** Server-verified affiliate Designer access for the active storefront. */
  canAffiliateGeminiImageTest?: boolean;
  /** True only when the active 3D plan matches the persisted Save Plan payload. */
  isCurrentPlanSaved?: boolean;
  /** Canonical JSON used by Save Plan; hashed locally only to bind the capture to that same persisted plan. */
  savedPlanFingerprintPayload?: string | null;
  /** Standard stops at the upper cabinet; full-height continues to the ceiling on the same supported run. */
  backsplashHeightMode?: BacksplashHeightMode;
  /** Optional physical countertop rear upstand; wall tile begins above this strip. */
  countertopBacksplashHeightIn?: 0 | 2.5 | 3;
  /** Exact selected 2D countertop fill used when no presentation-only override exists. */
  catalogCountertopColor?: string | null;
  /** Independent island countertop fill; null/undefined follows the perimeter countertop. */
  catalogIslandCountertopColor?: string | null;
  /** Exact selected website product images used only as material maps. */
  catalogCountertopImageUrl?: string | null;
  catalogIslandCountertopImageUrl?: string | null;
  catalogFlooringImageUrl?: string | null;
  /** Saved plank or tile direction for the room floor. 0 keeps the product's native direction. */
  flooringRotationDeg?: FlooringRotationDegrees;
  onFlooringRotationChange?: (degrees: FlooringRotationDegrees) => void;
  /** Mosaic floor pattern for this room. Absent designs are Straight (90°). */
  mosaicFloorPattern?: MosaicFloorPattern | null;
  onMosaicFloorPatternChange?: (pattern: MosaicFloorPattern) => void;
  /** Catalog card photo used only to sample a floor color when no swatch exists. */
  catalogFlooringCardImageUrl?: string | null;
  catalogBacksplashImageUrl?: string | null;
  /** Catalog card photo. Not a tile texture; a room photo must not be repeated as the sheet. */
  catalogBacksplashCardImageUrl?: string | null;
  /** Uploaded Designer sheet (`materialImageUrl`). This is the mosaic texture when it exists. */
  catalogBacksplashMaterialImageUrl?: string | null;
  catalogFlooringMaterialImageUrl?: string | null;
  /** Catalog size string for the selected tile or mosaic sheet, when the product has one. */
  catalogBacksplashSize?: string | null;
  catalogBacksplashCategory?: string | null;
  catalogBacksplashSubCategory?: string | null;
  shareContext?: { layoutPresetId: string; distributorId: number; styleId: number };
  catalogItems?: InteractiveRoomCatalogItem[];
  /** Reactive left-panel drag item used when browsers protect DataTransfer reads during dragover. */
  catalogDragItem?: InteractiveRoomCatalogItem | null;
  /** Active designer wall used to project explicit 3D catalog drops onto the correct wall plane. */
  catalogDropWall?: WallSide;
	  onAddCatalogItem?: (item: InteractiveRoomCatalogItem, dropTarget?: ThreeDCatalogDropTarget, freehand?: boolean) => void;
  /** Adds the matching hood to the editable 2D range position when one is absent. */
  onAddRangeHood?: () => void;
  onSaveToAccount?: () => void;
  /** Explicitly refreshes the main cart from the current authoritative design lines. */
  onSyncCart?: () => void;
  onPresentationChange?: (presentation: InteractiveRoomPresentation) => void;
  /** Fires once the rebuilt scene has painted its first countertop frame. */
  onGeometryRendered?: () => void;
  /** True while a GPU reset has paused the 3D view, so the page can hold back dialogs that would cover the notice. */
  onGraphicsPausedChange?: (paused: boolean) => void;
  /** Chrome blocked WebGL for the site; only a reload by the customer brings the 3D view back. */
  onWebglBlocked?: () => void;
  /** Persists an interactive wall-height adjustment back to the current 2D room. */
  onRoomWallHeightChange?: (heightIn: number) => void;
  /** Persists individual back, left, right, and front wall heights. */
  onRoomWallHeightsChange?: (heights: Record<WallSide, number>) => void;
  /** Applies a 3D attributes movement to the matching authoritative 2D placement. */
  onMoveCabinet?: (uid: string, direction: ThreeDCabinetMoveDirection, incrementIn: number, planDelta?: ThreeDPlanMoveDelta) => ThreeDCabinetMoveResult;
  /** Commits an absolute same-wall position and preserves its measured opening for the filler prompt. */
  onMoveCabinetTo?: (uid: string, x: number, y: number, preview: NonNullable<ReturnType<typeof cabinetWallDragPreview>>) => void;
  /** Host selection synchronized into the 3D action card so a second scene click is unnecessary. */
  selectedCabinetUid?: string | null;
  /** Cabinet currently controlled by the host Cabinet Attributes panel. */
  attributesTargetUid?: string | null;
  /** Part 1: placed cabinets flagged with no price on the active line (red outline). */
  missingPriceUids?: ReadonlySet<string>;
  /** Selects the same saved placement in the host 2D designer after a 3D hit. */
  onSelectCabinet?: (uid: string) => void;
  /** Opens the selected cabinet’s standard edit controls without leaving the 3D workspace. */
  onOpenCabinetEditor?: (uid: string) => void;
  /** Selects an architectural opening in the authoritative host plan. */
  onSelectOpening?: (uid: string) => void;
  /** Opens the selected window's exact attributes controls. */
  onOpenWindowEditor?: (uid: string) => void;
  /** Room door attributes use the same saved opening identity in plan and 3D. */
  onOpenDoorEditor?: (uid: string) => void;
  /** Opens the host Designer's measured, catalog-backed add or edit filler choices. */
  onRequestFiller?: (uid: string) => void;
  /** Moves an eligible glass stacker flush with the front of its deeper parent cabinet. */
  onSnapGlassCabinetToFront?: (uid: string) => ThreeDCabinetMoveResult;
  /** Uses the same 90-degree cabinet rotation action as the 2D planner. */
  onRotateCabinet?: (uid: string) => void;
  /** Removes the selected cabinet through the designer's authoritative cleanup path. */
  onRemoveCabinet?: (uid: string) => void;
  /** Keeps the primary 3D toolbar in control of wall-cabinet visibility. */
  showWallLayer?: boolean;
  onToggleWallLayer?: () => void;
  /** Non-destructive Smart Gap visual layer supplied by the designer host. */
  temporaryPreviewMessage?: string;
  onClearTemporaryPreview?: () => void;
  temporaryPreviewCounter?: { current: number; total: number };
  /** Changes whenever the host swaps a temporary preview recommendation. */
  temporaryPreviewTransitionKey?: string | null;
  /** One-shot visual cue for catalog fillers safely inserted into a measured seam. */
  fillerInsertionTransition?: { uids: string[]; key: number } | null;
  /**
   * Admin color debug (`?colorTrace=1`): the recorded pipeline for this scene.
   * Drawn as a small read-only panel beside the view. Null keeps it off entirely.
   */
  colorTrace?: import("@/lib/colorTrace").ColorTrace | null;
  /** Renders directly inside the main designer canvas rather than a standalone preview shell. */
  embedded?: boolean;
  /** Hides each room wall, and everything mounted on it, while the camera is outside that wall. */
  cutawayRoomWalls?: boolean;
  /** Draws the complete authoritative 2D plan as a subdued floor reference beneath full-opacity 3D geometry. */
  hybridPlanUnderlay?: boolean;
  /** Exact admin-only Cabinet Config destination for a selected 3D cabinet. */
  cabinetConfigHref?: (cabinet: PlacedCabinet) => string | null;
  /**
   * Canvas-only mode owned by the Designer page. True hides every surrounding
   * bar and lets this stage fill the viewport. The toggle lives in this viewer's
   * top-right corner, so the way out is always on screen.
   */
  immersive?: boolean;
  /** Toggles `immersive`. Rendered as the first button in the floating column when provided. */
  onToggleImmersive?: () => void;
  /**
   * The page's own quick adds (Add cabinet, Add hardware), rendered in the same
   * floating column right after the zoom pair. The page passes the same buttons
   * and handlers it uses elsewhere, so nothing about adding changes.
   */
  floatingQuickActions?: ReactNode;
  /**
   * The page's Auto-Design action, rendered in the same column just above the
   * PAN pad so it stays reachable in fullscreen on a tablet.
   */
  floatingAutoDesignAction?: ReactNode;
  /**
   * The bathroom setup checklist button. Rendered inside the one floating column,
   * after the Auto-Design action, so it lines up with every other canvas control and
   * its popover can open to the left of the column.
   */
  floatingChecklistAction?: ReactNode;
  className?: string;
}

export type ThreeDPhysicalSurfaceRole =
  | "cabinet"
  | "countertop"
  | "flooring"
  | "backsplash"
  | "metal"
  | "glass"
  | "wall";

export function threeDPhysicalSurfaceProfile(role: ThreeDPhysicalSurfaceRole, hasTexture = false) {
  const profiles: Record<ThreeDPhysicalSurfaceRole, {
    roughness: number;
    metalness: number;
    clearcoat: number;
    clearcoatRoughness: number;
    envMapIntensity: number;
  }> = {
    cabinet: { roughness: hasTexture ? 0.44 : 0.5, metalness: 0, clearcoat: 0.06, clearcoatRoughness: 0.56, envMapIntensity: 0.42 },
    countertop: { roughness: hasTexture ? 0.32 : 0.36, metalness: 0, clearcoat: 0.24, clearcoatRoughness: 0.3, envMapIntensity: 0.62 },
    flooring: { roughness: hasTexture ? 0.58 : 0.64, metalness: 0, clearcoat: 0.04, clearcoatRoughness: 0.7, envMapIntensity: 0.34 },
    backsplash: { roughness: hasTexture ? 0.42 : 0.52, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.48, envMapIntensity: 0.46 },
    metal: { roughness: 0.22, metalness: 0.82, clearcoat: 0.08, clearcoatRoughness: 0.28, envMapIntensity: 1.12 },
    glass: { roughness: 0.07, metalness: 0, clearcoat: 0.32, clearcoatRoughness: 0.14, envMapIntensity: 1.06 },
    wall: { roughness: 0.82, metalness: 0, clearcoat: 0, clearcoatRoughness: 1, envMapIntensity: 0.35 },
  };
  return profiles[role];
}

/**
 * Mosaic sheen comes from the distributor's own finish word for that product (polished,
 * honed marble; gloss glass; pearlescent shell), so a honed Carrara never renders with the
 * mirror highlight of polished glass. `mosaicFinishProfile` owns the numbers.
 */
export function threeDMosaicSurfaceProfile(
  finish: "polished" | "honed" | "satin" | "gloss" | "iridescent" | null | undefined,
  hasTexture = true,
) {
  const base = threeDPhysicalSurfaceProfile("backsplash", hasTexture);
  const profile = mosaicFinishProfile(finish ?? "polished");
  return {
    ...base,
    roughness: profile.roughness,
    metalness: profile.metalness,
    clearcoat: profile.clearcoat,
    clearcoatRoughness: profile.clearcoatRoughness,
    // A glossy glass or pearlescent sheet picks up more of the room than honed stone.
    envMapIntensity: finish === "gloss" || finish === "iridescent" ? 0.86 : base.envMapIntensity,
  };
}

/** Door sheen is catalog data, not an assumed glossy or glass-like reflection. */
export function threeDDoorFinishSurfaceProfile(
  finishSheen: ThreeDDoorProfile["finishSheen"] | undefined,
  hasTexture = false,
) {
  const base = threeDPhysicalSurfaceProfile("cabinet", hasTexture);
  if (finishSheen === "matte") return { ...base, roughness: hasTexture ? 0.56 : 0.6, clearcoat: 0.02, clearcoatRoughness: 0.78 };
  if (finishSheen === "gloss") return { ...base, roughness: hasTexture ? 0.25 : 0.3, clearcoat: 0.28, clearcoatRoughness: 0.22 };
  // Satin is the honest default for a wood cabinet profile: a controlled soft
  // highlight, never the transmission/reflection behavior reserved for glass.
  return { ...base, roughness: hasTexture ? 0.4 : 0.44, clearcoat: 0.1, clearcoatRoughness: 0.46 };
}

export function threeDSurfaceTextureTransform(
  role: "cabinet" | "countertop" | "flooring" | "backsplash",
  widthIn = 24,
  depthIn = 24,
) {
  if (role === "flooring") {
    return { wrap: "repeat" as const, repeatX: Math.max(1, widthIn / 24), repeatY: Math.max(1, depthIn / 24), offsetX: 0, offsetY: 0 };
  }
  if (role === "backsplash") {
    return { wrap: "repeat" as const, repeatX: Math.max(1, widthIn / 12), repeatY: Math.max(1, depthIn / 12), offsetX: 0, offsetY: 0 };
  }
  if (role === "countertop") {
    // Website slab photography commonly includes a display background. Use the
    // material-bearing center of that authoritative image instead of projecting
    // its showroom frame onto the modeled countertop.
    return { wrap: "clamp" as const, repeatX: 0.62, repeatY: 0.52, offsetX: 0.19, offsetY: 0.24 };
  }
  return { wrap: "clamp" as const, repeatX: 1, repeatY: 1, offsetX: 0, offsetY: 0 };
}

export function threeDSurfaceImageCrop(role: "countertop" | "flooring" | "backsplash") {
  if (role === "countertop") return { x: 0.28, y: 0.3, width: 0.44, height: 0.4 };
  if (role === "flooring") return { x: 0.035, y: 0.035, width: 0.93, height: 0.93 };
  return { x: 0.08, y: 0.08, width: 0.84, height: 0.84 };
}

/**
 * Rectangular crop (0–1 fractions) that excludes the retail photo's white border.
 *
 * Flooring and tile catalog photos are product shots on a white background, and
 * the margin is not a fixed share of the image: on Pelican's 200×200 flooring
 * photos it runs from about 2% to over 20%. Tiling that photo directly paints a
 * white band at every repeat, which reads as broken flooring in plan and 3D.
 *
 * This measures how far the near-white border extends on each edge and returns
 * the crop just inside it, leaving a small safety inset. A photo that is
 * material edge to edge returns the neutral crop unchanged.
 */
export function threeDTrimmedPhotoCrop(
  image: { naturalWidth?: number; naturalHeight?: number; width?: number; height?: number } & Partial<CanvasImageSource>,
  fallback: { x: number; y: number; width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const width = Number(image.naturalWidth ?? image.width ?? 0);
  const height = Number(image.naturalHeight ?? image.height ?? 0);
  if (!width || !height || typeof document === "undefined") return fallback;
  let pixels: Uint8ClampedArray;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return fallback;
    context.drawImage(image as CanvasImageSource, 0, 0, width, height);
    pixels = context.getImageData(0, 0, width, height).data;
  } catch {
    // A cross-origin photo without CORS headers taints the canvas. Keep the
    // neutral crop rather than failing the whole floor.
    return fallback;
  }
  const isNearWhite = (x: number, y: number): boolean => {
    const index = (y * width + x) * 4;
    return pixels[index]! > 240 && pixels[index + 1]! > 240 && pixels[index + 2]! > 240;
  };
  // A row or column counts as margin only when it is near-white along most of its
  // length, so a light plank with a white highlight is not mistaken for border.
  const rowIsWhite = (y: number): boolean => {
    const step = Math.max(1, Math.floor(width / 40));
    let white = 0;
    let total = 0;
    for (let x = 0; x < width; x += step) {
      total += 1;
      if (isNearWhite(x, y)) white += 1;
    }
    return total > 0 && white / total >= 0.9;
  };
  const columnIsWhite = (x: number): boolean => {
    const step = Math.max(1, Math.floor(height / 40));
    let white = 0;
    let total = 0;
    for (let y = 0; y < height; y += step) {
      total += 1;
      if (isNearWhite(x, y)) white += 1;
    }
    return total > 0 && white / total >= 0.9;
  };
  const limit = Math.floor(Math.min(width, height) * 0.35);
  let top = 0;
  while (top < limit && rowIsWhite(top)) top += 1;
  let bottom = 0;
  while (bottom < limit && rowIsWhite(height - 1 - bottom)) bottom += 1;
  let left = 0;
  while (left < limit && columnIsWhite(left)) left += 1;
  let right = 0;
  while (right < limit && columnIsWhite(width - 1 - right)) right += 1;
  if (top + bottom + left + right === 0) return fallback;
  // One pixel of safety, so the outermost anti-aliased white pixel is excluded too.
  const inset = 1;
  const x0 = Math.min(left + inset, Math.floor(width / 2) - 1);
  const y0 = Math.min(top + inset, Math.floor(height / 2) - 1);
  const x1 = Math.max(width - right - inset, x0 + 1);
  const y1 = Math.max(height - bottom - inset, y0 + 1);
  return { x: x0 / width, y: y0 / height, width: (x1 - x0) / width, height: (y1 - y0) / height };
}

export type ThreeDProductSurfaceRole = "countertop" | "flooring" | "backsplash";

export type ThreeDProductMaterialSource = {
  url: string;
  key: string | null;
  curated: boolean;
  /** Deterministic no-photo preview used while an exact product awaits an approved swatch. */
  proceduralFallback: boolean;
  physicalWidthIn: number | null;
  physicalDepthIn: number | null;
  sourceProductName: string | null;
  flooringPatternKind: ThreeDFlooringPatternKind | null;
  plankWidthIn: number | null;
  plankLengthIn: number | null;
  staggerOffsetsIn: number[] | null;
  backsplashPatternKind?: "field-tile" | "interlocking-mosaic" | "subway-mosaic" | null;
  backsplashModuleIn?: number | null;
  backsplashModuleHeightIn?: number | null;
  backsplashGroutJointIn?: number | null;
  /** Selected product has no usable image. Do not paint a generic tile. */
  textureUnavailable?: boolean;
  /** Flat tint for a missing swatch. Real photos stay white so the map is not recolored. */
  materialColor?: string | null;
  /** Drop the white retail field so mosaic chips fill the sheet. */
  cropRetailBackground?: boolean;
  /** Verified catalog mosaic key, so the loader finds this product's own sheet spec. */
  backsplashMosaicKey?: string | null;
  /** Surface finish from the distributor's product record; drives roughness and sheen. */
  mosaicFinish?: MosaicSurfaceFinish | null;
};

export type ThreeDFlooringPatternKind = "plank" | "tile" | "sheet" | "unknown";

export const THREE_D_PLANK_STAGGER_FRACTIONS = [0, 1 / 3, 2 / 3, 1 / 6, 1 / 2, 5 / 6, 1 / 4, 7 / 12, 11 / 12, 1 / 12, 5 / 12, 3 / 4] as const;

export function threeDFlooringPatternProfile(input: {
  name?: string | null;
  category?: string | null;
  subCategory?: string | null;
  size?: string | null;
}) {
  const identity = `${input.name ?? ""} ${input.category ?? ""} ${input.subCategory ?? ""}`.toLowerCase();
  const kind: ThreeDFlooringPatternKind = /\b(?:sheet|roll|linoleum|broadloom)\b/.test(identity)
    ? "sheet"
    : /\b(?:tile|porcelain|ceramic|mosaic)\b/.test(identity)
      ? "tile"
      : /\b(?:planks?|lvp|luxury vinyl|vinyl flooring|hardwood|engineered wood|laminate)\b/.test(identity)
        ? "plank"
        : "unknown";
  const sizeMatch = `${input.size ?? ""} ${input.name ?? ""}`.match(/(\d+(?:\.\d+)?)\s*(?:in(?:ch(?:es)?)?|["”])?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:in(?:ch(?:es)?)?|["”])?/i);
  const first = Number(sizeMatch?.[1]);
  const second = Number(sizeMatch?.[2]);
  const measured = Number.isFinite(first) && Number.isFinite(second) && first > 0 && second > 0;
  const plankWidthIn = kind === "plank" ? (measured ? Math.min(first, second) : 7) : null;
  const plankLengthIn = kind === "plank" ? (measured ? Math.max(first, second) : 48) : null;
  return {
    kind,
    plankWidthIn,
    plankLengthIn,
    staggerOffsetsIn: plankLengthIn
      ? THREE_D_PLANK_STAGGER_FRACTIONS.map((fraction) => Math.round(plankLengthIn * fraction * 8) / 8)
      : null,
  };
}

const THREE_D_AVELINE_20MIL_FLOOR_URL = "/manus-storage/aveline_20mil_7x48_staggered_floor_2675d409.webp";
const THREE_D_BAHIA_12MIL_FLOOR_URL = "/manus-storage/bahia_12mil_7x48_staggered_floor_551c6d5b.webp";
const THREE_D_ACORN_20MIL_FLOOR_URL = "/manus-storage/acorn_20mil_7_5x48_staggered_floor_3dbd212f.webp";
const THREE_D_ASTORIA_22MIL_FLOOR_URL = "/manus-storage/astoria_22mil_9x60_staggered_floor_cd0a1cf7.webp";

/**
 * Exact selected products may provide retail thumbnails that are unsuitable as
 * tileable maps. These two curated assets are deterministic crops/assemblies of
 * the manufacturers' own source photography at documented physical scale.
 */
export function threeDProductMaterialSource(
	role: ThreeDProductSurfaceRole,
	productName: string | null | undefined,
	originalUrl: string | null | undefined,
	surfaceMetadata?: { productId?: number | null; category?: string | null; subCategory?: string | null; size?: string | null; cardImageUrl?: string | null; materialImageUrl?: string | null; sampledColor?: string | null },
): ThreeDProductMaterialSource | null {
	const normalizedName = (productName ?? "").trim().toLowerCase();
	const productId = surfaceMetadata?.productId ?? null;
	const designerUpload = preferredDesignerMosaicUrl(originalUrl, surfaceMetadata?.cardImageUrl, surfaceMetadata?.materialImageUrl);
	const mosaicOnFloor = role === "flooring" && isMosaicFloorProduct({
	  name: productName,
	  category: surfaceMetadata?.category,
	  subCategory: surfaceMetadata?.subCategory,
	});
	const flooringProfile = role === "flooring"
		? threeDFlooringPatternProfile({ name: productName, ...surfaceMetadata })
		: null;
	const tileSheet = role === "flooring" && flooringProfile?.kind === "tile"
		? parseBacksplashSheetInches({ name: productName, size: surfaceMetadata?.size, category: surfaceMetadata?.category, subCategory: surfaceMetadata?.subCategory })
		: null;
	const flooringMaterialColor = role === "flooring"
		? threeDFlooringFallbackColor(surfaceMetadata?.sampledColor)
		: null;
	if (role === "flooring" && threeDCuratedIdentityMatches(productName, productId, "bahia 12mil vinyl flooring", 82)) {
    return {
      url: THREE_D_BAHIA_12MIL_FLOOR_URL,
      key: "bahia-12mil-7x48",
      curated: true,
      proceduralFallback: false,
      physicalWidthIn: 192,
      physicalDepthIn: 84,
      sourceProductName: productName ?? null,
      flooringPatternKind: "plank",
      plankWidthIn: 7,
      plankLengthIn: 48,
      staggerOffsetsIn: THREE_D_PLANK_STAGGER_FRACTIONS.map((fraction) => Math.round(48 * fraction * 8) / 8),
    };
  }
	if (role === "flooring" && threeDCuratedIdentityMatches(productName, productId, "acorn 20mil dryback planks", 40)) {
	  return {
      url: THREE_D_ACORN_20MIL_FLOOR_URL,
      key: "acorn-20mil-7.5x48",
      curated: true,
      proceduralFallback: false,
      physicalWidthIn: 192,
      physicalDepthIn: 90,
      sourceProductName: productName ?? null,
      flooringPatternKind: "plank",
      plankWidthIn: 7.5,
      plankLengthIn: 48,
	    staggerOffsetsIn: THREE_D_PLANK_STAGGER_FRACTIONS.map((fraction) => Math.round(48 * fraction * 8) / 8),
	  };
	}
	if (role === "flooring" && threeDCuratedIdentityMatches(productName, productId, "astoria 22mil vinyl flooring", 54)) {
	  return {
	    url: THREE_D_ASTORIA_22MIL_FLOOR_URL,
	    key: "astoria-22mil-9x60",
	    curated: true,
	    proceduralFallback: false,
	    physicalWidthIn: 240,
	    physicalDepthIn: 108,
	    sourceProductName: productName ?? null,
	    flooringPatternKind: "plank",
	    plankWidthIn: 9,
	    plankLengthIn: 60,
	    staggerOffsetsIn: THREE_D_PLANK_STAGGER_FRACTIONS.map((fraction) => Math.round(60 * fraction * 8) / 8),
	  };
	}
  const designerMaterial = role === "countertop" ? resolvePelicanDesignerMaterial(productName, originalUrl) : null;
  if (designerMaterial) {
    return {
      url: designerMaterial.url,
      key: designerMaterial.key,
      curated: true,
      proceduralFallback: false,
      physicalWidthIn: designerMaterial.physicalWidthIn,
      physicalDepthIn: designerMaterial.physicalDepthIn,
      sourceProductName: productName ?? null,
      flooringPatternKind: null,
      plankWidthIn: null,
      plankLengthIn: null,
      staggerOffsetsIn: null,
    };
  }
	if (role === "flooring" && threeDCuratedIdentityMatches(productName, productId, "aveline 20mil vinyl flooring", 73)) {
    return {
      url: THREE_D_AVELINE_20MIL_FLOOR_URL,
      key: "aveline-20mil-7x48",
      curated: true,
      proceduralFallback: false,
      physicalWidthIn: 192,
      physicalDepthIn: 84,
      sourceProductName: productName ?? null,
      flooringPatternKind: "plank",
      plankWidthIn: 7,
      plankLengthIn: 48,
      staggerOffsetsIn: THREE_D_PLANK_STAGGER_FRACTIONS.map((fraction) => Math.round(48 * fraction * 8) / 8),
    };
  }
	// Every Designer Tile & Mosaic sheet that the distributor actually publishes renders from its
	// own product record (lib/mosaicCatalog.ts): the sheet size, pattern, grout and chip colours
	// come from that product's storefront data and its own product photo. One branch for all of
	// them, so a newly listed mosaic renders correctly without another hand-coded case.
	if (role === "backsplash" || mosaicOnFloor) {
	  const catalogMosaic = mosaicCatalogFor({
	    name: productName,
	    pelicanCode: productName,
	    category: surfaceMetadata?.category,
	    subCategory: surfaceMetadata?.subCategory,
	    size: surfaceMetadata?.size,
	  });
	  // A Tile & Mosaic row that is not a mosaic sheet (vanity top, prefab slab) must never
	  // pick up a mosaic texture, even though it sits in the same category.
	  const nonMosaicTileRow = nonMosaicTileRowFor({ name: productName, sku: productName });
	  if (catalogMosaic && !nonMosaicTileRow) {
	    const spec = mosaicCatalogSheetSpec(catalogMosaic);
	    // A vendor-approved Designer swatch (materialImageUrl) still wins, and keeps its own
	    // photo-derived scale. Otherwise the product's own baked texture is the only source: a
	    // catalog card is often a staged room photo and must never tile across a wall.
	    const approvedSwatch = (surfaceMetadata?.materialImageUrl ?? "").trim();
	    const usingApprovedSwatch = Boolean(approvedSwatch) && threeDTextureUrlIsColorMap(approvedSwatch);
	    const textureUrl = usingApprovedSwatch ? approvedSwatch : catalogMosaic.texture;
	    return {
	      url: textureUrl,
	      key: spec.key,
	      curated: true,
	      proceduralFallback: false,
	      physicalWidthIn: usingApprovedSwatch ? (surfaceMetadata?.size ? catalogMosaic.sizeIn[0] : catalogMosaic.moduleIn[0]) : catalogMosaic.moduleIn[0],
	      physicalDepthIn: usingApprovedSwatch ? (surfaceMetadata?.size ? catalogMosaic.sizeIn[1] : catalogMosaic.moduleIn[1]) : catalogMosaic.moduleIn[1],
	      sourceProductName: productName ?? null,
	      flooringPatternKind: null,
	      plankWidthIn: null,
	      plankLengthIn: null,
	      staggerOffsetsIn: null,
	      backsplashPatternKind: "interlocking-mosaic",
	      backsplashModuleIn: catalogMosaic.moduleIn[0],
	      backsplashModuleHeightIn: catalogMosaic.moduleIn[1],
	      backsplashGroutJointIn: spec.groutIn,
	      backsplashMosaicKey: spec.key,
	      mosaicFinish: catalogMosaic.finish,
	    };
	  }
	}
	// Countertops still use a neutral preview until an approved slab swatch
	// exists. Flooring reaches this branch only when the selected product has
	// no swatch and no catalog photo. A selected backsplash uses its own
	// picture; with no picture it stays unlabeled instead of becoming a generic tile.
	if ((role === "backsplash" || mosaicOnFloor) && productName?.trim()) {
		const sheet = parseBacksplashSheetInches({
			name: productName,
			size: surfaceMetadata?.size,
			category: surfaceMetadata?.category,
			subCategory: surfaceMetadata?.subCategory,
		});
		const backsplashUrl = originalUrl?.trim() && threeDTextureUrlIsColorMap(originalUrl) ? originalUrl.trim() : "";
		if (!backsplashUrl) {
			return {
				url: "",
				key: "backsplash-image-unavailable",
				curated: false,
				proceduralFallback: false,
				textureUnavailable: true,
				physicalWidthIn: sheet.widthIn,
				physicalDepthIn: sheet.heightIn,
				sourceProductName: productName,
				flooringPatternKind: null,
				plankWidthIn: null,
				plankLengthIn: null,
				staggerOffsetsIn: null,
				backsplashPatternKind: sheet.patternKind,
				backsplashModuleIn: sheet.widthIn,
				backsplashModuleHeightIn: sheet.heightIn,
			};
		}
		return {
			url: backsplashUrl,
			key: productId != null ? `catalog-backsplash:${productId}` : `catalog-backsplash:${normalizedName || "selected"}`,
			curated: false,
			proceduralFallback: false,
			textureUnavailable: false,
			cropRetailBackground: true,
			physicalWidthIn: sheet.widthIn,
			physicalDepthIn: sheet.heightIn,
			sourceProductName: productName,
			flooringPatternKind: null,
			plankWidthIn: null,
			plankLengthIn: null,
			staggerOffsetsIn: null,
			backsplashPatternKind: sheet.patternKind,
			backsplashModuleIn: sheet.widthIn,
			backsplashModuleHeightIn: sheet.heightIn,
		};
	}
	const usableUrl = originalUrl && threeDTextureUrlIsColorMap(originalUrl) ? originalUrl.trim() : "";
	if (!usableUrl) {
		if (!productName?.trim()) return null;
		return {
			url: "",
			key: `representative-${role}`,
			curated: false,
			proceduralFallback: true,
			materialColor: flooringMaterialColor,
			physicalWidthIn: role === "countertop" ? 138 : tileSheet?.widthIn ?? null,
			physicalDepthIn: role === "countertop" ? 79 : tileSheet?.heightIn ?? null,
			sourceProductName: productName,
			flooringPatternKind: flooringProfile?.kind ?? null,
			plankWidthIn: flooringProfile?.plankWidthIn ?? null,
			plankLengthIn: flooringProfile?.plankLengthIn ?? null,
			staggerOffsetsIn: flooringProfile?.staggerOffsetsIn ?? null,
		};
	}
	return {
	  url: usableUrl,
	  key: null,
	  curated: false,
	  proceduralFallback: false,
	  cropRetailBackground: role === "flooring" && flooringProfile?.kind === "tile",
	  physicalWidthIn: tileSheet?.widthIn ?? null,
    physicalDepthIn: tileSheet?.heightIn ?? null,
    sourceProductName: productName ?? null,
    flooringPatternKind: flooringProfile?.kind ?? null,
    plankWidthIn: flooringProfile?.plankWidthIn ?? null,
    plankLengthIn: flooringProfile?.plankLengthIn ?? null,
    staggerOffsetsIn: flooringProfile?.staggerOffsetsIn ?? null,
	};
}

/**
 * Grayscale stand-in while a selected product awaits an approved swatch.
 * The mesh color supplies the product tint. This canvas must not invent a
 * green, blue, purple, or black hue from the product name.
 */
function threeDRepresentativeSurfaceTexture(role: ThreeDProductSurfaceRole, source: ThreeDProductMaterialSource): THREE.CanvasTexture | null {
	if (typeof document === "undefined") return null;
	const canvas = document.createElement("canvas");
	const context = canvas.getContext("2d");
	if (!context) return null;

	if (role === "flooring" && source.flooringPatternKind === "plank") {
		const profile = threeDPlankAtlasProfile(source.plankWidthIn ?? 7, source.plankLengthIn ?? 48);
		canvas.width = 768;
		canvas.height = Math.max(180, Math.round(canvas.width * profile.physicalDepthIn / profile.physicalWidthIn));
		const rowHeight = canvas.height / profile.rows;
		const boardWidth = canvas.width / profile.columns;
		for (let row = 0; row < profile.rows; row += 1) {
			const shade = 214 + (row % 3) * 8;
			context.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
			context.fillRect(0, row * rowHeight, canvas.width, rowHeight);
			const offset = (profile.staggerOffsetsIn[row] / (source.plankLengthIn ?? 48)) * boardWidth;
			context.strokeStyle = "rgba(48,35,24,0.48)";
			context.lineWidth = 1.2;
			context.beginPath();
			context.moveTo(0, row * rowHeight + 0.6);
			context.lineTo(canvas.width, row * rowHeight + 0.6);
			for (let x = -offset; x <= canvas.width + boardWidth; x += boardWidth) {
				context.moveTo(x, row * rowHeight + 1);
				context.lineTo(x, (row + 1) * rowHeight - 1);
			}
			context.stroke();
		}
	} else if (role === "flooring" && source.flooringPatternKind === "tile") {
		// The standard flooring texture transform represents a 24-inch field.
		// Draw four 12-inch cells in that field so selected tile keeps its real
		// construction rhythm without turning into a plank or a blank color.
		canvas.width = 240;
		canvas.height = 240;
		context.fillStyle = "#e4e0d8";
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.strokeStyle = "rgba(83,78,71,0.5)";
		context.lineWidth = 4;
		context.beginPath();
		context.moveTo(canvas.width / 2, 0);
		context.lineTo(canvas.width / 2, canvas.height);
		context.moveTo(0, canvas.height / 2);
		context.lineTo(canvas.width, canvas.height / 2);
		context.stroke();
		context.strokeStyle = "rgba(255,255,255,0.18)";
		context.lineWidth = 1.2;
		context.strokeRect(2, 2, canvas.width / 2 - 4, canvas.height / 2 - 4);
		context.strokeRect(canvas.width / 2 + 2, 2, canvas.width / 2 - 4, canvas.height / 2 - 4);
		context.strokeRect(2, canvas.height / 2 + 2, canvas.width / 2 - 4, canvas.height / 2 - 4);
		context.strokeRect(canvas.width / 2 + 2, canvas.height / 2 + 2, canvas.width / 2 - 4, canvas.height / 2 - 4);
	} else if (role === "backsplash") {
		canvas.width = 240;
		canvas.height = 240;
		context.fillStyle = "#efeae3";
		context.fillRect(0, 0, canvas.width, canvas.height);
		context.strokeStyle = "rgba(91,86,79,0.46)";
		context.lineWidth = 5;
		context.strokeRect(2.5, 2.5, canvas.width - 5, canvas.height - 5);
		context.strokeStyle = "rgba(255,255,255,0.22)";
		context.lineWidth = 2;
		context.beginPath();
		context.moveTo(10, 14);
		context.lineTo(canvas.width - 14, 10);
		context.stroke();
	} else if (role === "countertop") {
		canvas.width = 690;
		canvas.height = 395;
		context.fillStyle = "#e7e2da";
		context.fillRect(0, 0, canvas.width, canvas.height);
		for (let vein = 0; vein < 7; vein += 1) {
			const y = 30 + ((vein * 47) % Math.max(1, canvas.height - 60));
			context.strokeStyle = vein % 2 ? "rgba(121,111,99,0.26)" : "rgba(255,255,255,0.46)";
			context.lineWidth = 1.2 + (vein % 3);
			context.beginPath();
			context.moveTo(-30, y);
			context.bezierCurveTo(canvas.width * 0.24, y - 44, canvas.width * 0.66, y + 48, canvas.width + 30, y + ((vein % 3) - 1) * 32);
			context.stroke();
		}
	} else {
		canvas.width = 320;
		canvas.height = 320;
		context.fillStyle = "#e6e1d8";
		context.fillRect(0, 0, canvas.width, canvas.height);
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.userData = { representativePreview: true, materialOnlyNoGeometryChange: true };
	return texture;
}

export function threeDProductSurfaceTextureTransform(
  role: ThreeDProductSurfaceRole,
  source: ThreeDProductMaterialSource,
  widthIn: number,
  depthIn: number,
) {
  if (source.curated && source.physicalWidthIn && source.physicalDepthIn) {
    const rotateForLongRoom = role === "flooring" && depthIn > widthIn;
    return {
      wrap: "repeat" as const,
      repeatX: Math.max(0.01, (rotateForLongRoom ? depthIn : widthIn) / source.physicalWidthIn),
      repeatY: Math.max(0.01, (rotateForLongRoom ? widthIn : depthIn) / source.physicalDepthIn),
      offsetX: 0,
      offsetY: 0,
      rotation: rotateForLongRoom ? Math.PI / 2 : 0,
    };
  }
  if (role === "flooring" && source.flooringPatternKind === "tile" && source.physicalWidthIn && source.physicalDepthIn) {
    return {
      wrap: "repeat" as const,
      repeatX: Math.max(0.01, widthIn / source.physicalWidthIn),
      repeatY: Math.max(0.01, depthIn / source.physicalDepthIn),
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
    };
  }
  if (role === "flooring" && source.flooringPatternKind === "plank" && source.plankWidthIn && source.plankLengthIn) {
    const atlas = threeDPlankAtlasProfile(source.plankWidthIn, source.plankLengthIn);
    const rotateForLongRoom = depthIn > widthIn;
    return {
      wrap: "repeat" as const,
      repeatX: Math.max(0.01, (rotateForLongRoom ? depthIn : widthIn) / atlas.physicalWidthIn),
      repeatY: Math.max(0.01, (rotateForLongRoom ? widthIn : depthIn) / atlas.physicalDepthIn),
      offsetX: 0,
      offsetY: 0,
      rotation: rotateForLongRoom ? Math.PI / 2 : 0,
    };
  }
  return { ...threeDSurfaceTextureTransform(role, widthIn, depthIn), rotation: 0 };
}

export function threeDPlankAtlasProfile(plankWidthIn = 7, plankLengthIn = 48) {
  const safeWidth = Math.max(1, plankWidthIn);
  const safeLength = Math.max(safeWidth * 2, plankLengthIn);
  return {
    plankWidthIn: safeWidth,
    plankLengthIn: safeLength,
    rows: THREE_D_PLANK_STAGGER_FRACTIONS.length,
    columns: 4,
    physicalWidthIn: safeLength * 4,
    physicalDepthIn: safeWidth * THREE_D_PLANK_STAGGER_FRACTIONS.length,
    staggerOffsetsIn: THREE_D_PLANK_STAGGER_FRACTIONS.map((fraction) => Math.round(safeLength * fraction * 8) / 8),
  };
}

function normalizedThreeDPlankImage(
  source: HTMLImageElement,
  plankWidthIn: number,
  plankLengthIn: number,
  maxDimension: number,
): HTMLImageElement | HTMLCanvasElement {
  const sourceWidth = Number(source.naturalWidth ?? source.width ?? 0);
  const sourceHeight = Number(source.naturalHeight ?? source.height ?? 0);
  if (!sourceWidth || !sourceHeight || typeof document === "undefined") return source;
  const profile = threeDPlankAtlasProfile(plankWidthIn, plankLengthIn);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(512, Math.min(2048, maxDimension * 2));
  const boardLengthPx = canvas.width / profile.columns;
  const rowHeightPx = Math.max(12, Math.round(boardLengthPx * profile.plankWidthIn / profile.plankLengthIn));
  canvas.height = rowHeightPx * profile.rows;
  const context = canvas.getContext("2d");
  if (!context) return source;
  // Trim the retail photo's white border before sampling boards, so the margin
  // never becomes a white seam between planks.
  const crop = threeDTrimmedPhotoCrop(source, threeDSurfaceImageCrop("flooring"));
  const cropX = sourceWidth * crop.x;
  const cropY = sourceHeight * crop.y;
  const cropWidth = sourceWidth * crop.width;
  const cropHeight = sourceHeight * crop.height;
  const sourceAspect = profile.plankLengthIn / profile.plankWidthIn;
  let sampleWidth = cropWidth;
  let sampleHeight = sampleWidth / sourceAspect;
  if (sampleHeight > cropHeight) {
    sampleHeight = cropHeight;
    sampleWidth = sampleHeight * sourceAspect;
  }
  const joint = Math.max(1, Math.round(canvas.width / 1024));
  for (let row = 0; row < profile.rows; row++) {
    const y = row * rowHeightPx;
    const offsetPx = profile.staggerOffsetsIn[row] / profile.plankLengthIn * boardLengthPx;
    let x = -offsetPx;
    let boardIndex = 0;
    while (x < canvas.width) {
      const variation = (row * 5 + boardIndex * 3) % 11;
      const sxRange = Math.max(0, cropWidth - sampleWidth);
      const syRange = Math.max(0, cropHeight - sampleHeight);
      const sx = cropX + sxRange * ((variation % 5) / 4);
      const sy = cropY + syRange * (((variation * 7) % 11) / 10);
      context.save();
      if ((row + boardIndex) % 2 === 1) {
        context.translate(x + boardLengthPx, 0);
        context.scale(-1, 1);
        context.drawImage(source, sx, sy, sampleWidth, sampleHeight, 0, y, boardLengthPx, rowHeightPx);
      } else {
        context.drawImage(source, sx, sy, sampleWidth, sampleHeight, x, y, boardLengthPx, rowHeightPx);
      }
      context.restore();
      if (x > 0) {
        context.fillStyle = "rgba(70, 58, 42, 0.42)";
        context.fillRect(Math.round(x), y + 1, joint, Math.max(1, rowHeightPx - 2));
      }
      x += boardLengthPx;
      boardIndex += 1;
    }
    if (row > 0) {
      context.fillStyle = "rgba(78, 65, 48, 0.32)";
      context.fillRect(0, y, canvas.width, joint);
    }
  }
  return canvas;
}

export function threeDCountertopSlabTextureTransform(input: {
  centerXIn: number;
  centerZIn: number;
  localWidthIn: number;
  localDepthIn: number;
  rotation: number;
  slabWidthIn?: number;
  slabDepthIn?: number;
}) {
  const slabWidthIn = input.slabWidthIn ?? 138;
  const slabDepthIn = input.slabDepthIn ?? 79;
  return {
    repeatX: Math.max(0.01, input.localWidthIn / slabWidthIn),
    repeatY: Math.max(0.01, input.localDepthIn / slabDepthIn),
    offsetX: ((input.centerXIn - input.localWidthIn / 2) / slabWidthIn) % 1,
    offsetY: ((input.centerZIn - input.localDepthIn / 2) / slabDepthIn) % 1,
    rotation: input.rotation === 0 ? 0 : -input.rotation,
  };
}

function threeDTextureForCountertopMesh(
  source: THREE.Texture | null,
  input: Parameters<typeof threeDCountertopSlabTextureTransform>[0],
) {
  if (!source || !String(source.userData?.curatedSurfaceKey ?? "").startsWith("pelican-quartz:")) return source;
  const texture = source.clone();
  const transform = threeDCountertopSlabTextureTransform(input);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(transform.repeatX, transform.repeatY);
  texture.offset.set(transform.offsetX, transform.offsetY);
  texture.center.set(0.5, 0.5);
  texture.rotation = transform.rotation;
  texture.needsUpdate = true;
  texture.userData = { ...source.userData, worldSlabMapped: true };
  return texture;
}

function normalizedThreeDSurfaceImage(
  source: HTMLImageElement,
  role: "countertop" | "flooring" | "backsplash",
  maxDimension: number,
): HTMLImageElement | HTMLCanvasElement {
  const dimensions = source as HTMLImageElement & {
    naturalWidth?: number;
    naturalHeight?: number;
    videoWidth?: number;
    videoHeight?: number;
    width?: number;
    height?: number;
  };
  const sourceWidth = Number(dimensions.naturalWidth ?? dimensions.videoWidth ?? dimensions.width ?? 0);
  const sourceHeight = Number(dimensions.naturalHeight ?? dimensions.videoHeight ?? dimensions.height ?? 0);
  if (!sourceWidth || !sourceHeight || typeof document === "undefined") return source;
  // A retail photo's white border would repeat as a white band on every tile of
  // the floor. Trim to the material itself first.
  const crop = role === "flooring"
    ? threeDTrimmedPhotoCrop(dimensions, threeDSurfaceImageCrop("flooring"))
    : threeDSurfaceImageCrop(role);
  const cropWidth = Math.max(1, sourceWidth * crop.width);
  const cropHeight = Math.max(1, sourceHeight * crop.height);
  const scale = Math.min(1, maxDimension / Math.max(cropWidth, cropHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(cropWidth * scale));
  canvas.height = Math.max(1, Math.round(cropHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) return source;
  context.drawImage(
    source,
    sourceWidth * crop.x,
    sourceHeight * crop.y,
    cropWidth,
    cropHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return canvas;
}

/**
 * Backsplash catalog images are product swatches, not a wall mural. Crop their
 * material-bearing center once, then repeat that single selected tile on a real
 * 12-inch module so white retail-photo surrounds cannot become empty field gaps.
 */
function normalizedThreeDBacksplashTileImage(
  source: HTMLImageElement,
  maxDimension: number,
): HTMLImageElement | HTMLCanvasElement {
  const sourceWidth = Number(source.naturalWidth ?? source.width ?? 0);
  const sourceHeight = Number(source.naturalHeight ?? source.height ?? 0);
  if (!sourceWidth || !sourceHeight || typeof document === "undefined") return source;
  const sourceSide = Math.min(sourceWidth, sourceHeight);
  const cropSide = Math.max(1, sourceSide * 0.76);
  const canvasSide = Math.max(96, Math.min(maxDimension, Math.round(cropSide)));
  const canvas = document.createElement("canvas");
  canvas.width = canvasSide;
  canvas.height = canvasSide;
  const context = canvas.getContext("2d");
  if (!context) return source;
  context.drawImage(
    source,
    (sourceWidth - cropSide) / 2,
    (sourceHeight - cropSide) / 2,
    cropSide,
    cropSide,
    0,
    0,
    canvasSide,
    canvasSide,
  );
  return canvas;
}

function imagePixelSize(source: CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number }) {
  const width = Number(source.naturalWidth || source.width || 0);
  const height = Number(source.naturalHeight || source.height || 0);
  return { width, height };
}

function readImagePixels(source: CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number }) {
  const { width, height } = imagePixelSize(source);
  if (!width || !height || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(source, 0, 0, width, height);
  return { width, height, data: context.getImageData(0, 0, width, height).data, canvas, context };
}

/** Sample a product picture for the floor tint. The picture itself is not tiled. */
function sampleThreeDImageColor(source: CanvasImageSource & { width?: number; height?: number; naturalWidth?: number; naturalHeight?: number }): string | null {
  const pixels = readImagePixels(source);
  if (!pixels) return null;
  return threeDAverageMaterialHex(pixels.data, pixels.width, pixels.height);
}

/**
 * Cut the white retail field off a mosaic or tile photo so the chips fill the
 * sheet. A full-bleed sheet is left alone.
 */
function croppedThreeDRetailImage(
  source: HTMLImageElement,
  maxDimension: number,
): HTMLImageElement | HTMLCanvasElement {
  const pixels = readImagePixels(source);
  if (!pixels) return source;
  const bounds = threeDRetailContentBounds(pixels.data, pixels.width, pixels.height);
  if (!bounds) return source;
  const scale = Math.min(1, maxDimension / Math.max(bounds.width, bounds.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bounds.width * scale));
  canvas.height = Math.max(1, Math.round(bounds.height * scale));
  const context = canvas.getContext("2d");
  if (!context) return source;
  context.drawImage(source, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * One repeating unit of an interlocking mosaic: the photo cropped to the interlock pitch, with one even grout line
 * along its top and right edge so every joint, including the joints between sheets, carries the same line.
 */
function interlockedMosaicUnitImage(
  source: HTMLImageElement | HTMLCanvasElement,
  item: MosaicInterlockSpec,
  maxUnitPx: number,
): HTMLImageElement | HTMLCanvasElement {
  if (typeof document === "undefined") return source;
  const prepared = canvasWithoutBakedCheckerboard(source) ?? source;
  const width = (prepared as HTMLImageElement).naturalWidth || prepared.width;
  const height = (prepared as HTMLImageElement).naturalHeight || prepared.height;
  if (!width || !height) return source;
  const pixels = readImagePixels(prepared);
  const transparentSheet = pixels ? imageHasMeaningfulTransparency(pixels.data, pixels.width, pixels.height) : false;
  const plan = mosaicInterlockUnitPlan(item, width, height, maxUnitPx);
  const canvas = document.createElement("canvas");
  canvas.width = plan.width;
  canvas.height = plan.height;
  const context = canvas.getContext("2d");
  if (!context) return source;
  context.imageSmoothingQuality = "high";
  if (transparentSheet && pixels) {
    const tileFill = sampleSheetTileHex(pixels.data, pixels.width, pixels.height);
    const blocked = tileFill?.toLowerCase() === "#8a8782" || tileFill?.toLowerCase() === (item.groutColor ?? "").toLowerCase();
    if (tileFill && !blocked) {
      context.fillStyle = tileFill;
      context.fillRect(0, 0, plan.width, plan.height);
    }
  }
  context.drawImage(prepared, plan.source.x, plan.source.y, plan.source.width, plan.source.height, 0, 0, plan.width, plan.height);
  context.fillStyle = item.groutColor ?? "#8a8782";
  context.fillRect(0, 0, plan.width, plan.groutYPx);
  context.fillRect(plan.width - plan.groutXPx, 0, plan.groutXPx, plan.height);
  return canvas;
}

export type ThreeDRenderQualityTier = "mobile" | "balanced" | "high";

export function threeDRenderQualityProfile(input: {
  canvasWidth: number;
  canvasHeight: number;
  devicePixelRatio: number;
  coarsePointer?: boolean;
  hardwareConcurrency?: number | null;
  deviceMemoryGb?: number | null;
}) {
  const constrainedHardware = (input.hardwareConcurrency ?? 8) <= 4 || (input.deviceMemoryGb ?? 8) <= 4;
  const mobileViewport = input.coarsePointer === true || input.canvasWidth <= 640;
  const tier: ThreeDRenderQualityTier = mobileViewport
    ? "mobile"
    : constrainedHardware || input.canvasWidth < 1100 || input.canvasHeight < 620
      ? "balanced"
      : "high";
  if (tier === "mobile") {
    return { tier, pixelRatioCap: 1.25, maxAnisotropy: 4, environmentEnabled: true };
  }
  if (tier === "balanced") {
    return { tier, pixelRatioCap: 1.5, maxAnisotropy: 6, environmentEnabled: true };
  }
  return { tier, pixelRatioCap: 1.75, maxAnisotropy: 8, environmentEnabled: true };
}

export type HybridPlanUnderlayModel = {
  room: { width: number; depth: number };
  cabinets: Array<{ uid: string; masterCode: string; placement: PlacedCabinet["placement"]; x: number; y: number; width: number; depth: number }>;
  openings: Array<{ uid: string; side: WallSide; offset: number; width: number; kind: WallOpening["kind"] }>;
};

/** The hybrid reference is derived from the same saved objects rendered in 3D. */
export function hybridPlanUnderlayModel(room: RoomData, placed: PlacedCabinet[], openings: WallOpening[]): HybridPlanUnderlayModel {
  return {
    room: { width: room.width, depth: room.depth },
    cabinets: placed.map((cabinet) => {
      const footprint = placedFootprint(cabinet);
      return { uid: cabinet.uid, masterCode: cabinet.masterCode, placement: cabinet.placement, x: cabinet.x, y: cabinet.y, width: footprint.w, depth: footprint.d };
    }),
    openings: openings.map((opening) => ({ uid: opening.uid, side: opening.side, offset: opening.offset, width: opening.width, kind: opening.kind })),
  };
}

function hybridPlanTexture(model: HybridPlanUnderlayModel): THREE.CanvasTexture {
  const longest = Math.max(model.room.width, model.room.depth, 1);
  const pixelsPerInch = Math.max(3, Math.min(8, 1536 / longest));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(384, Math.round(model.room.width * pixelsPerInch));
  canvas.height = Math.max(384, Math.round(model.room.depth * pixelsPerInch));
  const context = canvas.getContext("2d")!;
  const sx = canvas.width / model.room.width;
  const sy = canvas.height / model.room.depth;
  context.fillStyle = "rgba(255,255,255,0.88)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.lineWidth = 1;
  context.strokeStyle = "rgba(77,92,112,0.17)";
  for (let inch = 12; inch < model.room.width; inch += 12) {
    context.beginPath(); context.moveTo(inch * sx, 0); context.lineTo(inch * sx, canvas.height); context.stroke();
  }
  for (let inch = 12; inch < model.room.depth; inch += 12) {
    context.beginPath(); context.moveTo(0, inch * sy); context.lineTo(canvas.width, inch * sy); context.stroke();
  }
  for (const cabinet of model.cabinets) {
    const palette = cabinet.placement === "appliance"
      ? ["rgba(71,85,105,0.18)", "rgba(51,65,85,0.58)"]
      : cabinet.placement === "wall"
        ? ["rgba(212,167,90,0.16)", "rgba(138,101,31,0.58)"]
        : ["rgba(26,39,68,0.11)", "rgba(26,39,68,0.50)"];
    const x = cabinet.x * sx;
    const y = cabinet.y * sy;
    const width = cabinet.width * sx;
    const depth = cabinet.depth * sy;
    context.fillStyle = palette[0];
    context.strokeStyle = palette[1];
    context.lineWidth = Math.max(1, pixelsPerInch * 0.22);
    context.fillRect(x, y, width, depth);
    context.strokeRect(x, y, width, depth);
    if (width >= 34 && depth >= 16) {
      context.fillStyle = "rgba(26,39,68,0.70)";
      context.font = `600 ${Math.max(9, Math.round(pixelsPerInch * 1.25))}px system-ui, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(cabinet.masterCode, x + width / 2, y + depth / 2, Math.max(0, width - 6));
    }
  }
  context.lineCap = "square";
  for (const opening of model.openings) {
    context.lineWidth = Math.max(4, pixelsPerInch * 0.75);
    context.strokeStyle = opening.kind === "door" ? "rgba(180,83,9,0.75)" : opening.kind === "window" ? "rgba(2,132,199,0.72)" : "rgba(124,58,237,0.68)";
    context.beginPath();
    if (opening.side === "top") { context.moveTo(opening.offset * sx, 0); context.lineTo((opening.offset + opening.width) * sx, 0); }
    else if (opening.side === "bottom") { context.moveTo(opening.offset * sx, canvas.height); context.lineTo((opening.offset + opening.width) * sx, canvas.height); }
    else if (opening.side === "left") { context.moveTo(0, opening.offset * sy); context.lineTo(0, (opening.offset + opening.width) * sy); }
    else { context.moveTo(canvas.width, opening.offset * sy); context.lineTo(canvas.width, (opening.offset + opening.width) * sy); }
    context.stroke();
  }
  context.strokeStyle = "rgba(26,39,68,0.88)";
  context.lineWidth = Math.max(3, pixelsPerInch * 0.55);
  context.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3);
  context.fillStyle = "rgba(26,39,68,0.78)";
  context.font = `700 ${Math.max(10, Math.round(pixelsPerInch * 1.35))}px system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "top";
  context.fillText(`${model.room.width}\"`, canvas.width / 2, 8);
  context.save();
  context.translate(8, canvas.height / 2);
  context.rotate(-Math.PI / 2);
  context.fillText(`${model.room.depth}\"`, 0, 0);
  context.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const INCH = 1 / 12;
export const THREE_D_WALL_SIDES: WallSide[] = ["top", "left", "right", "bottom"];
const BASE_DEPTH = 24;
const WALL_DEPTH = 12;
const THREE_D_TOE_KICK = 4.5;
const THREE_D_TOE_KICK_RECESS_IN = 3;
const THREE_D_SIDE_THICKNESS_IN = 0.75;

/**
 * Side panels of a toe-kick cabinet run to the floor. The front 3 inches stay
 * open so the kick recess is only behind the front, between the two sides.
 */
export function addThreeDSidePanelsToFloor(
  cabinet: THREE.Group,
  material: THREE.Material,
  bodyMeshes: THREE.Mesh[],
  size: {
    bodyWidth: number;
    bodyDepth: number;
    bodyHeight: number;
    toeKickHeight: number;
    frontFlushBoard?: boolean;
    boardDepth?: number;
  },
) {
  const depth = size.frontFlushBoard ? Math.min(size.bodyDepth, size.boardDepth ?? size.bodyDepth) : size.bodyDepth;
  const sideThickness = Math.min(THREE_D_SIDE_THICKNESS_IN * INCH, Math.max(0.02, size.bodyWidth / 2));
  const recess = THREE_D_TOE_KICK_RECESS_IN * INCH;
  const sideDepth = Math.max(sideThickness, depth - recess);
  const sideY = -size.bodyHeight / 2 - size.toeKickHeight / 2;
  const sideZ = -depth / 2 + sideDepth / 2 + (size.frontFlushBoard ? (size.bodyDepth / 2 - depth / 2) : 0);
  for (const side of [-1, 1] as const) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(sideThickness, size.toeKickHeight, sideDepth), material);
    panel.position.set(side * (size.bodyWidth / 2 - sideThickness / 2), sideY, sideZ);
    panel.userData = {
      cabinetSideToFloor: true,
      toeKickNotchIn: THREE_D_TOE_KICK_RECESS_IN,
      side: side === -1 ? "left" : "right",
    };
    cabinet.add(panel);
    bodyMeshes.push(panel);
  }
}
export const THREE_D_CABINET_FRONT_OUTER_REVEAL_IN = 1 / 16;
export const THREE_D_CABINET_FRONT_CENTER_GAP_IN = 1 / 8;

export function threeDCabinetFrontColumnLayout(
  bodyWidth: number,
  count: number,
  flush: boolean | { flushOuter?: boolean; flushCenter?: boolean } = false,
) {
  const columnCount = Math.max(1, Math.round(count));
  // Wood doors stay flush with the cabinet edge. Paired doors still keep the
  // 1/8 inch center split, so two leaves do not read as one wide door.
  const flushOuter = typeof flush === "boolean" ? flush : Boolean(flush.flushOuter);
  const flushCenter = typeof flush === "boolean" ? flush : Boolean(flush.flushCenter);
  const outerReveal = (flushOuter ? 0 : THREE_D_CABINET_FRONT_OUTER_REVEAL_IN) * INCH;
  const centerGap = (flushCenter ? 0 : THREE_D_CABINET_FRONT_CENTER_GAP_IN) * INCH;
  const availableWidth = Math.max(
    0.08,
    bodyWidth - outerReveal * 2 - centerGap * Math.max(0, columnCount - 1),
  );
  const columnWidth = availableWidth / columnCount;
  return {
    columnCount,
    columnWidth,
    centerGap,
    outerReveal,
    centerX(index: number) {
      return -bodyWidth / 2 + outerReveal + columnWidth / 2 + index * (columnWidth + centerGap);
    },
  };
}
// A 1½-inch countertop sits directly on the 34½-inch base cabinet, so its
// center is 35¼ inches—not the 37½-inch finished-counter height. Keeping this
// as the slab center prevents a visible vertical gap above every base run.
const COUNTERTOP_H = 35.25;
const COUNTERTOP_TOP = 36;
// The shared 2D plan, material takeoff, and cabinet standards all use a
// 25½-inch top over a standard 24-inch base: exactly 1½ inches at the front
// and no invented rear projection. Keep this explicit 3D placement constant
// in lockstep so the rendered cabinet edge cannot look deeper or shallower
// than its measured plan surface.
const COUNTERTOP_FRONT_OVERHANG = 1.5 * INCH;
const WALL_BOTTOM = 54;
const CABINET_FINISHES = [
  { name: "Catalog finish", color: "catalog" },
  { name: "Soft White", color: "#f2f0ea" },
  { name: "Sage", color: "#78826b" },
  { name: "Navy", color: "#435b77" },
  { name: "Walnut", color: "#75523e" },
  { name: "Charcoal", color: "#34363a" },
] as const;
const COUNTERTOP_FINISHES = [
  { name: "Quartz", color: "#e9e7e2" },
  { name: "Carrara", color: "#d7d7d3" },
  { name: "Soapstone", color: "#3d4245" },
  { name: "Sand", color: "#c9b8a1" },
  { name: "Black", color: "#202124" },
] as const;
export const THREE_D_EXPORT_SIZE = { width: 2000, height: 1400 } as const;

/** Keeps the selected 3D cabinet card informative even for sparse legacy records. */
export function threeDSelectedCabinetDescription(cabinet: Pick<PlacedCabinet, "masterCode" | "fillerPieceGroupId" | "fillerPlacementMode"> & { description?: string | null }): string {
  const description = cabinet.description?.trim();
  if (description) {
    // Preserve legacy SCR source rows and their SKU for ordering, but call an
    // installed, linked cut what it is in the design: a cabinet filler.
    if (cabinet.fillerPieceGroupId && cabinet.fillerPlacementMode && /\bscribe\b/i.test(description)) {
      const cut = description.match(/(?:[AB]\s+front\s+)?filler\s+cut\s+to\s+.+$/i)?.[0]
        ?? description.match(/cut\s+to\s+.+$/i)?.[0];
      return cut ? `Filler — ${cut}` : "Filler";
    }
    // Issue #354 item 1 (Tom): the designer never shows the RB prefix or the
    // words "range base" on a cabinet. The stored description and the order
    // code are untouched; only this designer-facing label changes.
    return designerCabinetName({ masterCode: cabinet.masterCode, description });
  }

  const code = cabinet.masterCode?.trim();
  return code ? `${code} cabinet` : "Catalog cabinet";
}

/** Converts the host designer selection into the data shown by the 3D action card. */
export function threeDSelectionFromPlaced(uid: string | null | undefined, placed: PlacedCabinet[]): ThreeDCabinetHit | null {
  if (!uid) return null;
  const cabinet = placed.find((item) => item.uid === uid);
  return cabinet
    ? { uid: cabinet.uid, masterCode: cabinet.masterCode, description: cabinet.description, distributorSkuId: null }
    : null;
}

/** Keeps selected-cabinet details in document flow below the drawing instead of covering the 3D canvas. */
export function threeDSelectedCabinetDockClass(): string {
	return "relative mt-1 max-h-[min(18dvh,132px)] w-full shrink-0 overflow-y-auto overscroll-contain rounded-md border bg-background px-2 py-1 text-[11px] shadow-sm";
}

export type ThreeDCabinetHit = {
  uid: string | null;
  masterCode: string;
  description: string | null;
  distributorSkuId: number | null;
};

/** Exact saved furniture identity resolved from a visible 3D fixture child. */
export type ThreeDFurnitureHit = {
  uid: string;
  defId: string;
  pelicanCode: string | null;
  fixtureKind: string | null;
};

export function threeDFurnitureHitFromObject(object: THREE.Object3D): ThreeDFurnitureHit | null {
  let node: THREE.Object3D | null = object;
  while (node) {
    if (typeof node.userData.furnitureUid === "string" && typeof node.userData.furnitureDefId === "string") {
      return {
        uid: node.userData.furnitureUid,
        defId: node.userData.furnitureDefId,
        pelicanCode: typeof node.userData.pelicanCode === "string" ? node.userData.pelicanCode : null,
        fixtureKind: typeof node.userData.fixtureKind === "string" ? node.userData.fixtureKind : null,
      };
    }
    node = node.parent;
  }
  return null;
}

/** Select only a fixture that is actually visible before cabinet, opening, or room geometry. */
export function threeDFurnitureHitFromIntersections(
  intersections: Array<Pick<THREE.Intersection, "object">>,
): ThreeDFurnitureHit | null {
  for (const intersection of intersections) {
    if (threeDCabinetHitFromObject(intersection.object)?.uid || threeDOpeningHitFromObject(intersection.object)) return null;
    const hit = threeDFurnitureHitFromObject(intersection.object);
    if (hit) return hit;
  }
  return null;
}

/**
 * A raycast can first hit a decorative child mesh. Continue to the placement
 * root so selected 3D cabinets always retain their saved plan identity rather
 * than losing the description and exact configuration record on a child face.
 */
export function threeDCabinetHitFromObject(object: THREE.Object3D): ThreeDCabinetHit | null {
  let node: THREE.Object3D | null = object;
  let masterCode: string | null = null;
  let uid: string | null = null;
  let description: string | null = null;
  let distributorSkuId: number | null = null;

  while (node) {
    if (!masterCode && node.userData.masterCode) masterCode = String(node.userData.masterCode);
    if (!uid && typeof node.userData.placedUid === "string") uid = node.userData.placedUid;
    if (!description && typeof node.userData.label === "string") description = node.userData.label;
    if (distributorSkuId == null && typeof node.userData.distributorSkuId === "number") {
      distributorSkuId = node.userData.distributorSkuId;
    }
    node = node.parent;
  }

  return masterCode ? { uid, masterCode, description, distributorSkuId } : null;
}

/**
 * A visible operating door is the clearest selection target. In particular, an
 * ERB/BER L-corner has two narrow room-facing door planes that can sit beside
 * full-depth cabinet skins and countertops in a perspective view. Favor that
 * actual face only when the ray reaches it; otherwise retain nearest-hit order.
 */
export function threeDCabinetSelectionPriority(object: THREE.Object3D): number {
  let node: THREE.Object3D | null = object;
  let priority = 0;
  while (node) {
    if (node.userData?.lCornerDoor) return 30;
    if (node.userData?.cabinetFront || node.userData?.cabinetDrawerFront) priority = Math.max(priority, 20);
    node = node.parent;
  }
  return priority;
}

/** Select the first actual placed-cabinet hit, skipping room/countertop decoration with no placement identity. */
export function threeDCabinetHitFromIntersections(
  intersections: Array<Pick<THREE.Intersection, "object">>,
): ThreeDCabinetHit | null {
  const candidates = intersections
    .map((intersection, index) => ({
      hit: threeDCabinetHitFromObject(intersection.object),
      priority: threeDCabinetSelectionPriority(intersection.object),
      index,
    }))
    .filter((candidate): candidate is { hit: ThreeDCabinetHit; priority: number; index: number } => Boolean(candidate.hit?.uid));
  if (candidates.length === 0) return null;
  candidates.sort((left, right) => right.priority - left.priority || left.index - right.index);
  return candidates[0]!.hit;
}

export type ThreeDOpeningHit = {
  uid: string;
  kind: WallOpening["kind"];
  label: string | null;
};

/** Resolve any visible opening mesh back to its saved architectural opening. */
export function threeDOpeningHitFromObject(object: THREE.Object3D): ThreeDOpeningHit | null {
  let node: THREE.Object3D | null = object;
  while (node) {
    if (typeof node.userData.openingUid === "string") {
      return {
        uid: node.userData.openingUid,
        kind: node.userData.kind as WallOpening["kind"],
        label: typeof node.userData.label === "string" ? node.userData.label : null,
      };
    }
    node = node.parent;
  }
  return null;
}

export function threeDOpeningHitFromIntersections(
  intersections: Array<Pick<THREE.Intersection, "object">>,
): ThreeDOpeningHit | null {
  for (const intersection of intersections) {
    const hit = threeDOpeningHitFromObject(intersection.object);
    if (hit) return hit;
    // Stop at the first tagged physical object. A visible cabinet must keep
    // its own context action rather than selecting a window behind it.
    if (threeDCabinetHitFromObject(intersection.object)?.uid) return null;
  }
  return null;
}

/** Stamp exact saved-placement identity onto every visible part of a generated cabinet assembly. */
export function applyThreeDPlacementIdentity(
  object: THREE.Object3D,
  identity: Pick<ThreeDCabinetHit, "uid" | "masterCode" | "description" | "distributorSkuId">,
): void {
  object.traverse((child) => {
    child.userData = {
      ...child.userData,
      placedUid: identity.uid,
      masterCode: identity.masterCode,
      label: identity.description,
      distributorSkuId: identity.distributorSkuId,
    };
  });
}

/** Projects explicit 3D catalog drops onto the active designer wall rather than the floor. */
export function threeDCatalogDropPlane(
  wall: WallSide | undefined,
  room: Pick<RoomData, "width" | "depth">,
): THREE.Plane {
  if (wall === "left") return new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  if (wall === "right") return new THREE.Plane(new THREE.Vector3(-1, 0, 0), room.width * INCH);
  if (wall === "top") return new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  if (wall === "bottom") return new THREE.Plane(new THREE.Vector3(0, 0, -1), room.depth * INCH);
  return new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
}

/**
 * Uses the first visible saved-placement hit for a catalog drop. Projecting the
 * same screen point all the way back to the physical wall can shift the run-axis
 * coordinate in an angled camera view because cabinets and countertops stand in
 * front of that wall. The tagged placement hit preserves the position the user
 * actually pointed at; the active-wall plane remains the deterministic fallback
 * when the ray crosses only open wall/floor geometry.
 */
export function threeDCatalogDropTargetFromIntersections(
  intersections: Array<Pick<THREE.Intersection<THREE.Object3D>, "object" | "point">>,
  wallPlaneHit: THREE.Vector3,
  room: Pick<RoomData, "width" | "depth">,
  fallbackWall?: WallSide,
): ThreeDCatalogDropTarget {
  const placedIntersection = intersections.find((intersection) => Boolean(threeDCabinetHitFromObject(intersection.object)));
  const placedHit = placedIntersection ? threeDCabinetHitFromObject(placedIntersection.object) : null;
  const wallIntersection = intersections.find((intersection) => threeDRoomWallSideFromObject(intersection.object) != null);
  const point = placedIntersection?.point ?? wallPlaneHit;
  return {
    x: Math.max(0, Math.min(room.width, point.x / INCH)),
    y: Math.max(0, Math.min(room.depth, point.z / INCH)),
    wall: wallIntersection ? threeDRoomWallSideFromObject(wallIntersection.object) ?? fallbackWall : fallbackWall,
    placementUid: placedHit?.uid ?? null,
  };
}

export function threeDRoomWallSideFromObject(object: THREE.Object3D | null | undefined): WallSide | null {
  let current: THREE.Object3D | null | undefined = object;
  while (current) {
    const side = current.userData?.physicalWallSide;
    if (current.userData?.roomWall === true && (side === "top" || side === "bottom" || side === "left" || side === "right")) return side;
    current = current.parent;
  }
  return null;
}
// Drawer reveals must sit behind the physical front. Keeping this near the
// carcass face avoids line geometry projecting through painted door panels.
export const THREE_D_DRAWER_REVEAL_DEPTH = 0.002;
export const THREE_D_WALL_OPACITY = 0.72;
export const THREE_D_CUTAWAY_WALL_OPACITY = 0.025;
// Regular Designer: retain visible walls, not opaque screens or invisible walls.
export const THREE_D_DESIGNER_WALL_OPACITY = 0.28;
export const THREE_D_DESIGNER_FOREGROUND_WALL_OPACITY = 0.14;
export const THREE_D_WALL_DEPTH_WRITE = false;
// A window pane is a transparent surface, so it draws after every opaque
// surface (the room shell, the cabinets, the exterior view) or the cabinet
// behind it would be blended against an unwritten depth buffer. The highlight
// strip sits one step later so it layers over the pane it belongs to.
export const THREE_D_WINDOW_GLASS_RENDER_ORDER = 2;
// A kitchen is placed in a room, not on an empty stage. Show the drawn walls on
// first load so the customer can immediately see cabinet-to-wall relationships.
// The control still offers a deliberate clear-stage view for close inspection.
export const THREE_D_ROOM_CONTEXT_DEFAULT = true;

export type ThreeDDollhouseWall = {
  side: string;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  inwardX: number;
  inwardZ: number;
};

/**
 * Polygon wall vertices are stored with Y = −world Z. The inward normal points
 * from the wall into the room so a camera outside that wall can be detected
 * from any orbit angle, including corners where more than one wall is in front.
 */
export function threeDDollhouseWallFrames(
  segments: Array<{ start: { x: number; y: number }; end: { x: number; y: number }; side?: string }>,
): ThreeDDollhouseWall[] {
  if (segments.length === 0) return [];
  let sumX = 0;
  let sumZ = 0;
  for (const segment of segments) {
    sumX += segment.start.x + segment.end.x;
    sumZ += -segment.start.y - segment.end.y;
  }
  const interiorX = sumX / (segments.length * 2);
  const interiorZ = sumZ / (segments.length * 2);
  return segments.flatMap((segment) => {
    const startX = segment.start.x;
    const startZ = -segment.start.y;
    const endX = segment.end.x;
    const endZ = -segment.end.y;
    const dx = endX - startX;
    const dz = endZ - startZ;
    const length = Math.hypot(dx, dz);
    if (length < 1e-6) return [];
    const leftX = -dz / length;
    const leftZ = dx / length;
    const midX = (startX + endX) / 2;
    const midZ = (startZ + endZ) / 2;
    const towardInterior = leftX * (interiorX - midX) + leftZ * (interiorZ - midZ) >= 0;
    return [{
      side: segment.side ?? "",
      startX,
      startZ,
      endX,
      endZ,
      inwardX: towardInterior ? leftX : -leftX,
      inwardZ: towardInterior ? leftZ : -leftZ,
    }];
  });
}

/** True when the camera is on the exterior side of the wall, looking at its back. */
export function threeDDollhouseWallHidesFromCamera(
  wall: ThreeDDollhouseWall,
  camera: { x: number; z: number },
): boolean {
  const midX = (wall.startX + wall.endX) / 2;
  const midZ = (wall.startZ + wall.endZ) / 2;
  return (camera.x - midX) * wall.inwardX + (camera.z - midZ) * wall.inwardZ < -0.02;
}

/** Cabinets and surfaces within this depth of a wall are mounted on it and hide with it. */
export const THREE_D_DOLLHOUSE_MOUNT_DEPTH_IN = 32;

/**
 * The nearest wall within mount depth owns the object. A corner cabinet whose
 * center is essentially equidistant is mounted on both walls so it cannot
 * float when either wall is cut away. A backsplash tight against one wall
 * stays with that wall only.
 */
export function threeDDollhouseMountWalls(
  point: { x: number; z: number },
  walls: ThreeDDollhouseWall[],
  maxDepth = THREE_D_DOLLHOUSE_MOUNT_DEPTH_IN * INCH,
): string[] {
  const hits: Array<{ side: string; distance: number }> = [];
  for (const wall of walls) {
    if (!wall.side) continue;
    const dx = wall.endX - wall.startX;
    const dz = wall.endZ - wall.startZ;
    const lengthSq = dx * dx + dz * dz;
    if (lengthSq < 1e-8) continue;
    const px = point.x - wall.startX;
    const pz = point.z - wall.startZ;
    const along = (px * dx + pz * dz) / lengthSq;
    const margin = (2 * INCH) / Math.sqrt(lengthSq);
    if (along < -margin || along > 1 + margin) continue;
    const distance = px * wall.inwardX + pz * wall.inwardZ;
    if (distance < -0.5 * INCH || distance > maxDepth) continue;
    hits.push({ side: wall.side, distance });
  }
  if (hits.length === 0) return [];
  hits.sort((left, right) => left.distance - right.distance);
  const nearest = hits[0]!.distance;
  const tie = 1 * INCH;
  return hits.filter((hit) => hit.distance <= nearest + tie).map((hit) => hit.side);
}

function threeDDollhouseObjectCenter(node: THREE.Object3D, box: THREE.Box3, target: THREE.Vector3): THREE.Vector3 | null {
  const key = [
    node.position.x, node.position.y, node.position.z,
    node.rotation.x, node.rotation.y, node.rotation.z,
    node.scale.x, node.scale.y, node.scale.z,
    node.children.length,
  ].join("|");
  const cached = node.userData.dollhouseCenter as { key: string; x: number; y: number; z: number } | undefined;
  if (cached?.key === key) return target.set(cached.x, cached.y, cached.z);
  box.makeEmpty();
  box.setFromObject(node);
  if (box.isEmpty()) return null;
  box.getCenter(target);
  node.userData.dollhouseCenter = { key, x: target.x, y: target.y, z: target.z };
  return target;
}

/**
 * When the camera-facing wall is cut away, only what is part of that wall goes
 * with it: its windows and doors and its backsplash tile, which would otherwise
 * float in mid-air. Cabinets, countertops, sinks, appliances, fillers, and
 * everything else on that wall stay visible (owner request, 2026-10-28).
 */
export function threeDDollhouseHidesWithWall(node: THREE.Object3D): boolean {
  return node.userData.openingUid != null || node.userData.measuredBacksplash === true || node.userData.baseboard === true;
}

function setThreeDDollhouseHidden(node: THREE.Object3D, hide: boolean) {
  if (hide) {
    if (node.userData.dollhouseHidden !== true) {
      node.userData.dollhousePreviousVisible = node.visible;
      node.userData.dollhouseHidden = true;
    }
    node.visible = false;
    return;
  }
  if (node.userData.dollhouseHidden === true) {
    node.visible = node.userData.dollhousePreviousVisible !== false;
    node.userData.dollhouseHidden = false;
  }
}

/** A wall only becomes a visual cutaway if the sightline to the orbit target crosses its finite span. */
export function threeDWallObscuresOrbitTarget(
  start: { x: number; y: number },
  end: { x: number; y: number },
  camera: { x: number; z: number },
  target: { x: number; z: number },
): boolean {
  const cameraX = camera.x, cameraY = -camera.z;
  const rayX = target.x - cameraX, rayY = -target.z - cameraY;
  const wallX = end.x - start.x, wallY = end.y - start.y;
  const cross = (ax: number, ay: number, bx: number, by: number) => ax * by - ay * bx;
  const denominator = cross(rayX, rayY, wallX, wallY);
  if (Math.abs(denominator) < 1e-9) return false;
  const alongSightline = cross(start.x - cameraX, start.y - cameraY, wallX, wallY) / denominator;
  const alongWall = cross(start.x - cameraX, start.y - cameraY, rayX, rayY) / denominator;
  return alongSightline > 0 && alongSightline < 1 && alongWall >= -0.03 && alongWall <= 1.03;
}

/** Keeps the orbit camera outside the furnished room envelope at every supported room size. */
export function threeDCameraDistanceLimits(maxSpan: number) {
  return {
    minDistance: Math.max(5.5, maxSpan * 0.55),
    maxDistance: Math.max(14, maxSpan * 3.4),
  };
}

/** One click makes a useful close-inspection change without skipping past the selected cabinet face. */
export const THREE_D_VIEWER_ZOOM_FACTOR = 0.76;

/** Directional pan remains proportional to the active camera distance, with a comfortable control range. */
export function threeDViewerPanStep(distance: number): number {
  return Math.max(0.35, Math.min(1.2, distance * 0.12));
}

/** Clamps button-driven zoom to the same safe OrbitControls range used for wheel and pinch input. */
export function threeDViewerZoomDistance(
  distance: number,
  limits: Pick<ReturnType<typeof threeDCameraDistanceLimits>, "minDistance" | "maxDistance">,
  direction: "in" | "out",
): number {
  const current = Math.min(limits.maxDistance, Math.max(limits.minDistance, distance));
  const requested = direction === "in" ? current * THREE_D_VIEWER_ZOOM_FACTOR : current / THREE_D_VIEWER_ZOOM_FACTOR;
  return Math.min(limits.maxDistance, Math.max(limits.minDistance, requested));
}

export type ThreeDCameraPreset = "presentation" | "front" | "wide" | "detail";

export type ThreeDCameraViewSnapshot = {
  preset: ThreeDCameraPreset;
  resetKey: number;
  /** The measured room outline used when this local orbit view was captured. */
  roomFrameKey?: string;
  position: THREE.Vector3;
  target: THREE.Vector3;
  zoom: number;
};

export type ThreeDCameraShareView = Pick<ThreeDCameraViewSnapshot, "position" | "target" | "zoom">;
export const THREE_D_CAMERA_VIEW_QUERY_PARAM = "view";

/** Encodes only transient camera state. The saved 2D plan and secure-share token are never included or altered here. */
export function serializeThreeDCameraShareView(view: ThreeDCameraShareView): string {
  const values = [view.position.x, view.position.y, view.position.z, view.target.x, view.target.y, view.target.z, view.zoom];
  if (!values.every((value) => Number.isFinite(value))) return "";
  return `1,${values.map((value) => value.toFixed(3)).join(",")}`;
}

/** Rejects malformed or extreme URL input before it reaches the Three.js camera. */
export function parseThreeDCameraShareView(value: string | null | undefined): ThreeDCameraShareView | null {
  if (!value) return null;
  const parts = value.split(",");
  if (parts.length !== 8 || parts[0] !== "1") return null;
  const values = parts.slice(1).map(Number);
  if (!values.every((entry) => Number.isFinite(entry) && Math.abs(entry) <= 1000)) return null;
  const [x, y, z, targetX, targetY, targetZ, zoom] = values;
  const position = new THREE.Vector3(x, y, z);
  const target = new THREE.Vector3(targetX, targetY, targetZ);
  if (position.distanceToSquared(target) < 0.0001 || zoom <= 0 || zoom > 4) return null;
  return { position, target, zoom };
}

/** Keeps a shared perspective within the same supported OrbitControls distance range as a local wheel or pinch gesture. */
export function constrainedThreeDCameraShareView(
  view: ThreeDCameraShareView,
  limits: Pick<ReturnType<typeof threeDCameraDistanceLimits>, "minDistance" | "maxDistance">,
): ThreeDCameraShareView {
  const offset = view.position.clone().sub(view.target);
  const distance = offset.length();
  const clampedDistance = Math.max(limits.minDistance, Math.min(limits.maxDistance, distance));
  return {
    position: view.target.clone().add(offset.normalize().multiplyScalar(clampedDistance)),
    target: view.target.clone(),
    zoom: Math.max(0.5, Math.min(2, view.zoom)),
  };
}

/**
 * A local orbit is useful while cabinet/material data refreshes, but it becomes
 * unsafe when a customer applies a different measured room outline. The camera
 * needs to reframe that new room rather than retaining a viewpoint sized for
 * the previous outline and leaving the kitchen tiny in a blank canvas.
 */
export function threeDCameraRoomFrameKey(room: Pick<RoomData, "width" | "depth" | "vertices" | "openWallPath">): string {
  const vertices = (room.vertices ?? []).map((vertex) => `${Number(vertex.x).toFixed(3)},${Number(vertex.y).toFixed(3)}`).join(";");
  return `${Number(room.width).toFixed(3)}x${Number(room.depth).toFixed(3)}|${room.openWallPath ? "open" : "closed"}|${vertices}`;
}

/** Scene rebuilds preserve the user's view; explicit camera resets and preset changes do not. */
export function threeDShouldRestoreCameraView(
  snapshot: Pick<ThreeDCameraViewSnapshot, "preset" | "resetKey" | "roomFrameKey"> | null | undefined,
  preset: ThreeDCameraPreset,
  resetKey: number,
  roomFrameKey?: string,
): boolean {
  return Boolean(
    snapshot
    && snapshot.preset === preset
    && snapshot.resetKey === resetKey
    && (roomFrameKey == null || snapshot.roomFrameKey === roomFrameKey),
  );
}

/** Stable framing presets keep 3D reviews clear without changing the active 2D design. */
export function threeDCameraPresetPosition(preset: ThreeDCameraPreset, maxSpan: number) {
  switch (preset) {
    case "front": return new THREE.Vector3(maxSpan * 0.5, maxSpan * 0.72, maxSpan * 1.8);
    case "wide": return new THREE.Vector3(maxSpan * 1.5, maxSpan * 1.22, maxSpan * 1.58);
    case "detail": return new THREE.Vector3(maxSpan * 0.98, maxSpan * 0.66, maxSpan * 0.96);
    default: return new THREE.Vector3(maxSpan * 1.15, maxSpan * 0.92, maxSpan * 1.25);
  }
}

export function threeDDoorMaterialFallback(color: string) {
  return { color, map: null as null };
}

/** A provided sample map carries the exact finish; tinting would darken or alter it. */
export function threeDFaceMaterialColor(color: string, hasProvidedDoorSample: boolean) {
  return hasProvidedDoorSample ? "#ffffff" : color;
}

/**
 * The colour a solid (untextured) door or drawer face is drawn in.
 *
 * DLC faces are drawn with tone mapping off (`toneMapped = false`), so the
 * renderer writes albedo x light straight to the screen with no ACES shoulder.
 * Their drawers and exposed sides already multiply their colour by the DLC light
 * compensation for that reason; the door face did not, so a pale door reached
 * the screen at its full light sum. That clips to pure white on any wall facing
 * the room's key light and stays cream on a wall facing away from it: one finish,
 * two colours, with a hard seam at the corner where the wall facing turns.
 * Passing the same compensation hex the drawers use keeps every front of one
 * finish on one colour. `null` (tone-mapped faces) returns the colour unchanged.
 */
export function threeDCompensatedSolidFaceColor(color: string, compensationHex: string | null): string {
  if (!compensationHex) return color;
  return `#${new THREE.Color(color).multiply(new THREE.Color(compensationHex)).getHexString()}`;
}

/**
 * Carcass, toe kick, crown, and end skins follow the SAME door appearance the
 * fronts use.
 *
 * Restored (owner-approved, Nov 5 2026): before PR #123 (`dc65100`, Oct 30 2026)
 * this returned the door sample and `#ffffff` tint exactly like
 * `threeDFaceMaterialColor`, so box, sides, and toe kick were shaded from the
 * same authoritative door appearance as the fronts. PR #123 deliberately split
 * them — structural surfaces got the flat catalog hex while fronts kept the
 * photo — which is the "same cabinet, two colours" report. This restores the
 * matched behaviour without reverting any other PR #123 change.
 *
 * The colour source itself is unchanged and still resolved by `applyStructuralFinishBase`
 * (accepted render -> record image -> saved catalog colour). Nothing is snapped
 * to a brand palette.
 */
export function threeDStructuralFinish(color: string, hasProvidedDoorSample: boolean) {
  return {
    color: hasProvidedDoorSample ? "#ffffff" : color,
    usesDoorSample: hasProvidedDoorSample,
  };
}

/** Decorative end panels are finish skins. Only an end that is itself a door keeps the door sample. */
export function threeDDecorativeEndIsDoor(sku: { decorativeEndIsDoor?: boolean | null }): boolean {
  return sku.decorativeEndIsDoor === true;
}

/**
 * Kept for a fixed center crop of a door photograph. Cabinet boxes do not use
 * it: a per-cabinet slide of that crop can land on the door frame. Structural
 * surfaces use the solid finish color from threeDStructuralFinish instead.
 */
export function threeDStructuralSampleTexture(texture: THREE.Texture) {
  const structural = texture.clone();
  if (texture.userData?.combinedFaceWindow) {
    structural.wrapS = THREE.ClampToEdgeWrapping;
    structural.wrapT = THREE.ClampToEdgeWrapping;
    structural.needsUpdate = true;
    return structural;
  }
  const curatedCabinetGrain = texture.userData?.curatedCabinetFinish === true;
  structural.wrapS = curatedCabinetGrain ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  structural.wrapT = curatedCabinetGrain ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  structural.repeat.set(curatedCabinetGrain ? 1 : 0.42, curatedCabinetGrain ? 1 : 0.42);
  structural.offset.set(curatedCabinetGrain ? 0 : 0.29, curatedCabinetGrain ? 0 : 0.29);
  structural.needsUpdate = true;
  return structural;
}

export function applyThreeDStructuralFinishMaterials(
  materials: THREE.MeshStandardMaterial[],
  finishColor: string,
  sampleTexture: THREE.Texture | null = null,
) {
  // Restored matched behaviour: when the cabinet has a door appearance (an
  // approved accepted render or the record's own door image), every structural
  // surface is shaded from that same appearance, exactly as the fronts are —
  // `#ffffff` tint over the shared sample, so no second solid colour appears.
  // A center-panel crop keeps the framed-door photo off flat box/side faces.
  // Wood fronts use that same panel grain, not the full photograph.
  const structuralTexture = sampleTexture ? threeDStructuralSampleTexture(sampleTexture) : null;
  for (const material of materials) {
    material.color.set(structuralTexture ? "#ffffff" : finishColor);
    material.map = structuralTexture;
    material.roughness = structuralTexture ? 0.48 : 0.5;
    material.needsUpdate = true;
    material.userData = {
      ...material.userData,
      selectedFinishStructuralSurface: true,
      usesDoorSample: Boolean(structuralTexture),
      usesDoorImage: Boolean(structuralTexture),
      framelessDoorFaceSide: false,
    };
  }
  return { color: structuralTexture ? "#ffffff" : finishColor, texture: structuralTexture };
}

/**
 * AltaEuro sides and end panels that have no hex finish. The door sample is the
 * color (LSA green). Sheen comes from the door profile, which is the catalog
 * column or the AltaEuro spec (Luxe is gloss). Framed lines do not call this.
 */
export function applyThreeDDoorFaceStructuralFinish(
  materials: THREE.MeshStandardMaterial[],
  texture: THREE.Texture,
  finishSheen: ThreeDDoorProfile["finishSheen"] | undefined,
) {
  const surface = threeDDoorFinishSurfaceProfile(finishSheen, true);
  for (const material of materials) {
    material.color.set("#ffffff");
    material.map = texture;
    material.roughness = surface.roughness;
    material.metalness = surface.metalness;
    material.envMapIntensity = surface.envMapIntensity;
    if ("clearcoat" in material) {
      const physical = material as THREE.MeshPhysicalMaterial;
      physical.clearcoat = surface.clearcoat;
      physical.clearcoatRoughness = surface.clearcoatRoughness;
    }
    material.needsUpdate = true;
    material.userData = {
      ...material.userData,
      selectedFinishStructuralSurface: true,
      framelessDoorFaceSide: true,
      usesDoorSample: true,
      usesDoorImage: true,
      finishSheen: finishSheen ?? "satin",
    };
  }
  return { color: "#ffffff", texture, finishSheen: finishSheen ?? "satin" };
}

/** Decorative end panels are opt-in; normal cabinet ends are plain finished skins. */
export function threeDDecorativeEndSides(treatment: SceneSku["decorativeEnd"] | undefined): Array<-1 | 1> {
  if (treatment === "left") return [-1];
  if (treatment === "right") return [1];
  return treatment === "both" ? [-1, 1] : [];
}

/** 1/2 inch finished end board, seated just outside the carcass face. */
const DECORATIVE_END_THICKNESS = 0.042;
const DECORATIVE_END_OUTSET = 0.022;
const DECORATIVE_END_INSET = 0.05;

export type DecorativeEndBoard = {
  x: number;
  y: number;
  z: number;
  rotationY: number;
  sizeX: number;
  sizeY: number;
  sizeZ: number;
};

/**
 * Cabinet-local pose for one decorative end. A rectangular cabinet wears the
 * board on the full side of the box. An L-corner or diagonal corner wears it
 * on the exposed end of that side's leg or return, so it does not hang off
 * the square bounding box.
 *
 * Right is the end along +X (the back-wall leg). Left is the end along +Z
 * (the return leg). Both match the faces already used by the carcass.
 */
export function threeDDecorativeEndBoards(input: {
  side: -1 | 1;
  profile: "box" | "corner-return";
  bodyWidth: number;
  bodyDepth: number;
  bodyHeight: number;
  /** Leg length as a fraction of the square. Diagonal corners use 1/2. */
  legRatio?: number;
  includeFloorStub: boolean;
  toeKickHeight: number;
  toeKickRecess: number;
}): { panel: DecorativeEndBoard; stub: DecorativeEndBoard | null } {
  const height = Math.max(0.12, input.bodyHeight - DECORATIVE_END_INSET);
  const y = 0;
  if (input.profile === "corner-return") {
    const ratio = Math.max(0.3, Math.min(0.95, input.legRatio ?? 0.5));
    const alongX = input.side === 1;
    const span = alongX ? input.bodyDepth * ratio : input.bodyWidth * ratio;
    const boardSpan = Math.max(0.12, span - DECORATIVE_END_INSET);
    const panel: DecorativeEndBoard = alongX
      ? {
        x: input.bodyWidth / 2 + DECORATIVE_END_OUTSET,
        y,
        z: -input.bodyDepth / 2 + span / 2,
        rotationY: 0,
        sizeX: DECORATIVE_END_THICKNESS,
        sizeY: height,
        sizeZ: boardSpan,
      }
      : {
        x: -input.bodyWidth / 2 + span / 2,
        y,
        z: input.bodyDepth / 2 + DECORATIVE_END_OUTSET,
        rotationY: 0,
        sizeX: boardSpan,
        sizeY: height,
        sizeZ: DECORATIVE_END_THICKNESS,
      };
    if (!input.includeFloorStub) return { panel, stub: null };
    const stubSpan = Math.max(0.04, span - DECORATIVE_END_INSET - Math.max(0, input.toeKickRecess));
    const stub: DecorativeEndBoard = alongX
      ? {
        x: panel.x,
        y: -input.bodyHeight / 2 - input.toeKickHeight / 2,
        z: -input.bodyDepth / 2 + DECORATIVE_END_INSET / 2 + stubSpan / 2,
        rotationY: 0,
        sizeX: DECORATIVE_END_THICKNESS,
        sizeY: input.toeKickHeight,
        sizeZ: stubSpan,
      }
      : {
        x: -input.bodyWidth / 2 + DECORATIVE_END_INSET / 2 + stubSpan / 2,
        y: -input.bodyHeight / 2 - input.toeKickHeight / 2,
        z: panel.z,
        rotationY: 0,
        sizeX: stubSpan,
        sizeY: input.toeKickHeight,
        sizeZ: DECORATIVE_END_THICKNESS,
      };
    return { panel, stub };
  }
  const depth = Math.max(0.12, input.bodyDepth - DECORATIVE_END_INSET);
  const panel: DecorativeEndBoard = {
    x: input.side * (input.bodyWidth / 2 + DECORATIVE_END_OUTSET),
    y,
    z: 0,
    rotationY: 0,
    sizeX: DECORATIVE_END_THICKNESS,
    sizeY: height,
    sizeZ: depth,
  };
  if (!input.includeFloorStub) return { panel, stub: null };
  const stubSpan = Math.max(0.04, input.bodyDepth - DECORATIVE_END_INSET - Math.max(0, input.toeKickRecess));
  return {
    panel,
    stub: {
      x: panel.x,
      y: -input.bodyHeight / 2 - input.toeKickHeight / 2,
      z: -input.bodyDepth / 2 + DECORATIVE_END_INSET / 2 + stubSpan / 2,
      rotationY: 0,
      sizeX: DECORATIVE_END_THICKNESS,
      sizeY: input.toeKickHeight,
      sizeZ: stubSpan,
    },
  };
}

export function shouldRenderCountertopOverSceneItem(
	  placementOrItem: string | Pick<PlacedCabinet,
	    "placement" | "masterCode" | "description" | "subCategory" |
	    "category" | "height" | "mountBottom" | "applianceRole" |
	    "fillerPieceGroupId" | "fillerTotalWidth" | "fillerPlacementMode" | "islandFace"
	  >,
  masterCode = "",
  description: string | null = null,
) {
	  const item = typeof placementOrItem === "string"
	    ? { placement: placementOrItem as PlacedCabinet["placement"], masterCode, description, islandFace: null }
	    : placementOrItem;
	  if (item.islandFace) return false;
  // Keep 3D counter coverage identical to ElevationView: a counter sits over a
  // genuine counter-bearing base, plus a dishwasher or wine opening. Master
  // code is deliberately considered even on stale placements, so an appliance
  // accidentally persisted as "base" can never receive a false counter slab.
  if (isRangeOrOven(item.masterCode, item.description)) return false;
  if (isBaseHeightAppliance(item)) return true;
  return bearsCountertop(item);
}

/** A standard 24-inch base run receives the required 1½-inch front countertop overhang. */
export function threeDCountertopDepthIn(cabinetDepthIn: number) {
  return cabinetDepthIn + 1.5;
}

/**
 * Installed base fillers continue the countertop of the cabinet they butt.
 * A shallow 3/4-inch stock record still stands in for a standard 24-inch base.
 * A filler already matched to its cabinet (a 21-inch vanity, for example) keeps
 * that depth plus the same 1½-inch front overhang, so the top cannot step out
 * past the filler or the rest of the run.
 */
export function threeDSceneCountertopDepthIn(
  item: Pick<SceneSku, "fillerPieceGroupId" | "fillerTotalWidth" | "fillerPlacementMode">,
  cabinetDepthIn: number,
) {
  const installedFiller = Boolean(
    item.fillerPieceGroupId &&
    item.fillerPlacementMode &&
    Number.isFinite(Number(item.fillerTotalWidth)) &&
    Number(item.fillerTotalWidth) > 0,
  );
  const runDepth = installedFiller && cabinetDepthIn < 12 ? BASE_DEPTH : cabinetDepthIn;
  return threeDCountertopDepthIn(runDepth);
}

export function rangeOvenFrontLayout(bodyHeight: number) {
  const drawerHeight = Math.max(0.12, bodyHeight * 0.14);
  const openingHeight = Math.max(0.2, bodyHeight * 0.54);
  return {
    openingHeight,
    openingCenterY: drawerHeight * 0.42,
    drawerHeight,
    drawerCenterY: -bodyHeight / 2 + drawerHeight / 2 + 0.04,
  };
}

/** The upper bridge grows with the total 84/90/96-inch single-oven tower. */
export function singleOvenTowerAssembly(totalHeightIn: number) {
  const baseHeightIn = 34.5;
  const ovenHeightIn = 27;
  const fillerHeightIn = 3;
  return {
    baseHeightIn,
    ovenHeightIn,
    fillerHeightIn,
    bridgeHeightIn: Math.max(0, totalHeightIn - baseHeightIn - ovenHeightIn - fillerHeightIn),
  };
}

export function rangeCooktopLayout(bodyWidth: number, bodyDepth: number, bodyHeight: number, mountBottomIn = 0, controlPosition: "front" | "rear" = "rear") {
  // A front-control range has one continuous, full-depth cooking surface. Rear
  // control ranges reserve a slightly larger perimeter for their backguard.
  const perimeterInset = controlPosition === "front" ? 0.04 : 0.12;
  const cooktopWidth = Math.max(0.2, bodyWidth - perimeterInset);
  const cooktopDepth = Math.max(0.2, bodyDepth - perimeterInset);
  const cooktopThickness = 0.045;
  const burnerRadius = Math.max(0.06, Math.min(cooktopWidth, cooktopDepth) * 0.105);
  const xOffset = cooktopWidth * 0.24;
  const zOffset = cooktopDepth * 0.23;
  // A freestanding range's cooktop follows the 34½-inch base-cabinet line. The
  // countertop slab may sit above this line, but only the rear range controls
  // rise higher than the adjacent cabinet faces.
  const cookingSurfaceY = (STD.RANGE_COOKING_SURFACE_HEIGHT - mountBottomIn) * INCH - bodyHeight / 2;
  return {
    cooktopWidth,
    cooktopDepth,
    cooktopThickness,
    topY: cookingSurfaceY - cooktopThickness / 2,
    cookingSurfaceY,
    controlPosition,
    flatFrontControlTop: controlPosition === "front",
    burnerRadius,
    burnerCenters: [
      { x: -xOffset, z: -zOffset },
      { x: xOffset, z: -zOffset },
      { x: -xOffset, z: zOffset },
      { x: xOffset, z: zOffset },
    ],
  };
}

/** Shared freestanding-range vertical profile, measured from finished floor. */
export function freestandingRangeHeightProfile(mountBottomIn = 0, bodyHeight = 0) {
  const cookingSurfaceIn = STD.RANGE_COOKING_SURFACE_HEIGHT;
  const backguardTopIn = STD.RANGE_BACKGUARD_TOP;
  const backguardHeight = Math.max(0, (backguardTopIn - cookingSurfaceIn) * INCH);
  const cookingSurfaceY = (cookingSurfaceIn - mountBottomIn) * INCH - bodyHeight / 2;
  const backguardTopY = (backguardTopIn - mountBottomIn) * INCH - bodyHeight / 2;
  return { cookingSurfaceIn, backguardTopIn, backguardHeight, cookingSurfaceY, backguardTopY };
}

/** The 3D selling preview uses original product imagery only on catalog-backed appliance fronts. */
export function threeDApplianceFrontVisualUrl(sku: Pick<SceneSku, "masterCode" | "catalogImageUrl">): string | null {
  if (!/^(?:RANGE|HOOD|FRIDGE|DW|MW)[-_]?/i.test(sku.masterCode ?? "")) return null;
  return applianceAppearanceImage(sku.masterCode, sku.catalogImageUrl ?? null);
}

type EnclosedWallMicrowaveCandidate = Pick<SceneSku, "masterCode" | "placementType"> & Partial<Pick<SceneSku, "description" | "numberOfDoors" | "openingType">>;

/**
 * The MW3030/MW3036/MW3042 family is an enclosed wall cabinet with two upper
 * doors and a lower microwave bay. It is neither a standalone MW appliance nor
 * the separate open WMS wall-microwave kit, so it needs a constructed appliance
 * face only inside its existing Cabinet Config opening envelope.
 */
export function isEnclosedWallMicrowaveCabinet(sku: EnclosedWallMicrowaveCandidate): boolean {
  if ((sku.placementType ?? "").trim().toLowerCase() !== "wall") return false;
  if ((sku.openingType ?? "").trim().toLowerCase() !== "bottom") return false;
  if (Number(sku.numberOfDoors ?? 0) < 1) return false;

  const code = (sku.masterCode ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();
  const description = (sku.description ?? "").toLowerCase();
  const isEnclosedWallMicrowaveCode = /^(?:MW|MO)\d{4}$/.test(code) && !code.startsWith("WMS");
  const isExplicitWallMicrowaveDescription = /(?:microwave\s+wall\s+cabinet|wall\s+microwave\s+cabinet|microwave\s+oven\s+cabinet)/.test(description);
  return isEnclosedWallMicrowaveCode || isExplicitWallMicrowaveDescription;
}

/** A supplied Cabinet Config product visual is authoritative for a cabinet front. */
export function threeDCabinetFrontVisualUrl(sku: EnclosedWallMicrowaveCandidate & Pick<SceneSku, "catalogImageUrl">): string | null {
  if ((sku.placementType ?? "").toLowerCase() === "appliance") return null;
  // BAC24 / BEC24 is built from real quarter-octagon geometry. Its catalog
  // picture is a reference only and must never be mapped onto a front plane.
  if (isBaseAngleEndCabinet(sku)) return null;
  // The actual enclosed wall-microwave family receives a modeled stainless
  // appliance face inside its configured bay. Its cabinet-card diagram is not
  // an appliance finish and must never cover the upper doors or microwave face.
  if (isEnclosedWallMicrowaveCabinet(sku)) return null;
  // CDB36 is built from real right-angle drawer meshes. Its catalog line
  // drawing must never be pasted onto a flat plane over the cabinet front.
  if (isCornerDrawerBaseCabinet({ masterCode: sku.masterCode, description: sku.description })) return null;
  return sku.catalogImageUrl?.trim() || null;
}

/**
 * A Door Style sample supplies finish/color—not a cabinet's complete physical
 * construction. Shaker selections therefore always receive real raised rails
 * and stiles around a recessed center panel. This keeps a cropped sample from
 * flattening every door and drawer in the 3D Designer.
 */
export function threeDUsesPhysicalShakerRails(profileKind: string, hasSuppliedDoorSample: boolean): boolean {
  // A supplied sample changes only the material map, never the frame geometry.
  // Raised is checked before shaker so a raised panel is not dropped as a slab.
  void hasSuppliedDoorSample;
  if (profileKind === "raised") return true;
  return profileKind === "shaker";
}

export function threeDVisibleMaterialMode(doorSampleUrl: string | null | undefined, textureState: "not-requested" | "loading" | "loaded" | "failed") {
  if (doorSampleUrl && textureState === "loaded") return "selected-texture" as const;
  if (doorSampleUrl && textureState === "loading") return "selected-texture-loading" as const;
  return "calibrated-fallback" as const;
}

/**
 * A selected door sample is authoritative Cabinet Config information when the
 * style does not supply an explicit finish color. Apply that supplied material
 * to the actual door and drawer panels only; never substitute a generic color.
 */
export function threeDUsesDoorSampleTexture(doorSampleUrl?: string | null) {
  return Boolean(doorSampleUrl);
}

/**
 * Window used for a framed door photo: the whole photo (repeat 1, offset 0).
 * Door and drawer photos are already cropped inside the door edge, so no
 * further center crop is applied. A combined swatch uses a vertical band instead.
 */
export const THREE_D_PHOTO_SAMPLE_FRAME: FaceTextureWindow = {
  offsetX: 0,
  offsetY: 0,
  repeatX: 1,
  repeatY: 1,
};

/**
 * Filtering for door and drawer photo textures so they stay sharp at an angle:
 * mipmaps on, trilinear minification, and the renderer's maximum anisotropy.
 * three.js clamps anisotropy to the GPU limit, so passing the cap is safe.
 */
export function applyThreeDFaceTextureFiltering(texture: THREE.Texture, maxAnisotropy?: number | null) {
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  if (typeof maxAnisotropy === "number" && Number.isFinite(maxAnisotropy) && maxAnisotropy > 0) {
    texture.anisotropy = maxAnisotropy;
  }
}

/**
 * Door faces of a combined swatch sample the door band. Drawer faces sample the
 * drawer band. Split and legacy photos use the whole photo.
 */
export function threeDSampleTextureFrame(
  faceSourceKind: FaceSourceKind | null | undefined,
  face: "door" | "drawer",
): FaceTextureWindow {
  if (faceSourceKind === "combined") return combinedSwatchTextureWindow(face);
  return THREE_D_PHOTO_SAMPLE_FRAME;
}

/** A combined swatch still needs its own drawer crop even when both URLs match. */
export function threeDUsesSeparateDrawerTexture(input: {
  isWall: boolean;
  doorSampleUrl?: string | null;
  drawerSampleUrl?: string | null;
  faceSourceKind?: FaceSourceKind | null;
  /** DLC grain faces: the drawer is its own texture object even when it shares the grain file with the door. */
  separateFace?: boolean;
}) {
  if (input.isWall) return false;
  const drawer = input.drawerSampleUrl?.trim() ?? "";
  if (!drawer) return false;
  if (input.separateFace) return true;
  if (input.faceSourceKind === "combined") return true;
  return drawer !== (input.doorSampleUrl?.trim() ?? "");
}

/** Exact supplied samples must not be altered by scene lighting or generic tinting. */
export function threeDUsesExactDoorSampleMaterial(hasProvidedDoorSample: boolean) {
  return hasProvidedDoorSample;
}

export function threeDMaterialStatusText(mode: ReturnType<typeof threeDVisibleMaterialMode>, textureState: "not-requested" | "loading" | "loaded" | "failed") {
  const textureLabel = textureState === "not-requested" ? "not selected" : textureState;
  return `Cabinet material: ${mode.replaceAll("-", " ")} · Door sample texture: ${textureLabel}`;
}

/** A locked final capture must never race ahead of the selected cabinet sample. */
export function threeDPhotoRenderDoorReferenceStatus(
  doorSampleUrl: string | null | undefined,
  textureState: "not-requested" | "loading" | "loaded" | "failed",
) {
  if (!doorSampleUrl) return { ready: true, message: "No selected door sample is available; calibrated cabinet finish remains in use." };
  if (textureState === "loading") return { ready: false, message: "The selected cabinet door sample is still loading. Wait until it is visible in the 3D kitchen before creating the exact render." };
  if (textureState === "failed") return { ready: false, message: "The selected cabinet door sample could not be loaded. Reopen the 3D view after the sample is available; the exact render will not substitute a generic door finish." };
  if (textureState === "loaded") return { ready: true, message: "The selected cabinet door sample is loaded on the 3D cabinet faces." };
  return { ready: false, message: "The selected cabinet door sample has not started loading. Reopen the 3D view before creating the exact render." };
}

function numberValue(value: unknown, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function isEqualHeightTwoDrawerBase(
  sku: Pick<SceneSku, "drawerLayout"> & Partial<Pick<SceneSku, "masterCode" | "numberOfDoors" | "numberOfDrawers">>,
  fallbackCount: number,
) {
  return isEqualHeightTwoDrawerBaseFamily(sku, fallbackCount);
}

export function resolvedThreeDDrawerRows(
  sku: Pick<SceneSku, "drawerLayout"> & Partial<Pick<SceneSku, "masterCode" | "numberOfDoors" | "numberOfDrawers">>,
  availableHeight: number,
  fallbackCount: number,
  useShallowTopDrawer = false,
) {
  const count = Math.max(0, fallbackCount);
  if (isEqualHeightTwoDrawerBase(sku, fallbackCount)) {
    // A two-drawer base is two equal full-width fronts, one above the other.
    const faceIn = availableHeight / INCH;
    const rows = twoDrawerBaseStackedRows(sku, faceIn, fallbackCount)
      ?? [{ count: 1, height: faceIn / 2 }, { count: 1, height: faceIn / 2 }];
    return rows.map((row) => ({ count: row.count, height: row.height * INCH }));
  }
  const verifiedFourDrawerRows = fourDrawerBaseRowHeights(sku, availableHeight / INCH, count);
  if (verifiedFourDrawerRows) {
    return verifiedFourDrawerRows.map((heightIn) => ({ count: 1, height: heightIn * INCH }));
  }
  const verifiedThreeDrawerRows = threeDrawerBaseRowHeights(sku, availableHeight / INCH, count);
  if (verifiedThreeDrawerRows) {
    return verifiedThreeDrawerRows.map((heightIn) => ({ count: 1, height: heightIn * INCH }));
  }
  try {
    const parsed = JSON.parse(sku.drawerLayout ?? "null");
    if (Array.isArray(parsed) && parsed.length) {
      const rows = parsed
        .map((row) => ({
          count: Math.max(1, Number((row as Record<string, unknown>).count) || 1),
          height: Math.max(0.12, Number((row as Record<string, unknown>).height) * INCH || availableHeight / parsed.length),
        }))
        .filter((row) => Number.isFinite(row.count) && Number.isFinite(row.height));
      if (rows.length) return rows;
    }
  } catch {
    // Older placements may not have a valid JSON drawer layout. Use counts.
  }
  // Standard door bases with no usable drawerLayout follow the generic catalog
  // reference: one top row, full width under 33 inches and two columns from 33
  // inches up. The 6-inch zone height is chosen by the caller. Saved JSON above
  // already returned. Drawer-only and specialty codes do not match.
  const sinkBaseColumns = sinkBaseFalseFrontColumns(
    sku.masterCode,
    Math.max(0, Number(sku.numberOfDoors) || 0),
    count,
  );
  if (sinkBaseColumns != null) {
    // A sink base's false fronts are one row over its doors, never a stack.
    return sinkBaseColumns > 0 ? [{ count: sinkBaseColumns, height: availableHeight }] : [];
  }
  const standardBaseFace = standardBaseFaceReference(sku.masterCode);
  if (standardBaseFace) {
    if (!standardBaseFace.drawerRows.length || !(availableHeight > 0)) return [];
    const rowHeight = availableHeight / standardBaseFace.drawerRows.length;
    return standardBaseFace.drawerRows.map((row) => ({ count: row.count, height: rowHeight }));
  }
  if (useShallowTopDrawer && count > 1 && availableHeight > 6 * INCH) {
    const topHeight = 6 * INCH;
    const remainingHeight = (availableHeight - topHeight) / (count - 1);
    return [{ count: 1, height: topHeight }, ...Array.from({ length: count - 1 }, () => ({ count: 1, height: remainingHeight }))];
  }
  return count ? Array.from({ length: count }, () => ({ count: 1, height: availableHeight / count })) : [];
}

export function threeDDrawerZoneHeight(input: {
  availableHeight: number;
  drawerCount: number;
  doorCount: number;
  configuredDrawerHeight?: number | null;
  hasConfiguredOpening: boolean;
  placement: string;
  masterCode?: string | null;
}) {
  if (!input.drawerCount) return 0;
  if (isEqualHeightTwoDrawerBase({ masterCode: input.masterCode ?? undefined, numberOfDrawers: input.drawerCount }, input.drawerCount)) {
    return input.configuredDrawerHeight && input.configuredDrawerHeight > 0
      ? Math.min(input.availableHeight, input.configuredDrawerHeight * input.drawerCount)
      : input.availableHeight;
  }
  if (input.configuredDrawerHeight && input.configuredDrawerHeight > 0) {
    return Math.min(input.availableHeight, input.configuredDrawerHeight);
  }
  // Standard base cabinets with both drawers and doors use a shallow, six-inch
  // utility drawer by default. This matches the supplied Honey Shaker reference
  // and leaves the larger lower opening for the doors.
  if (input.placement === "base" && input.doorCount > 0) {
    return Math.min(input.availableHeight, 6 * INCH);
  }
  return input.doorCount === 0 && !input.hasConfiguredOpening
    ? input.availableHeight
    : input.availableHeight * 0.35;
}

export function threeDTallPantryDoorsPerRow(input: Pick<SceneSku, "numberOfDoors" | "width" | "doorOrientation">) {
  const configuredDoorCount = Math.max(0, Math.round(Number(input.numberOfDoors) || 0));
  if (configuredDoorCount === 2 && input.doorOrientation === "stacked") return 1;
  if (configuredDoorCount === 2) return 1;
  if (configuredDoorCount >= 4) return 2;
  // Older placements without door metadata follow the standard narrow pantry
  // convention: an 18-inch pantry has one upper and one lower door.
  return numberValue(input.width, 18) <= 18.5 ? 1 : 2;
}

export function threeDHasVerifiedDoorLayout(input: Pick<SceneSku, "numberOfDoors" | "numberOfDrawers" | "doorOrientation" | "drawerLayout" | "layoutSpec" | "openingType">) {
  return (Number(input.numberOfDoors) || 0) > 0
    || (Number(input.numberOfDrawers) || 0) > 0
    || Boolean(input.doorOrientation)
    || Boolean(input.drawerLayout)
    || Boolean(input.layoutSpec)
    // An authored appliance opening is itself a verified cabinet-front layout.
    // Never replace MW3042/BMC-style constructed geometry with a catalog/spec
    // diagram image merely because the legacy row has zero door/drawer counts.
    || Boolean(input.openingType);
}

export function threeDUsesCatalogFrontVisual(input: {
  hasCatalogFrontVisual: boolean;
  hasDoorSample: boolean;
  hasDoorTexture: boolean;
  specialtyKind: string;
  isRefrigeratorEndPanel: boolean;
  hasVerifiedDoorLayout: boolean;
  masterCode?: string | null;
  description?: string | null;
  graphicType?: string | null;
  customProfile?: string | null;
}) {
  if (isCornerDrawerBaseCabinet(input) || input.specialtyKind === "corner-drawer") return false;
  if (isFillerItem({ masterCode: input.masterCode, description: input.description })) return false;
  return input.hasCatalogFrontVisual
    && input.specialtyKind !== "base-angle-end"
    && !input.hasDoorSample
    && !input.hasDoorTexture
    && input.specialtyKind === "standard"
    && !input.isRefrigeratorEndPanel
    && !input.hasVerifiedDoorLayout;
}

export function describedOvenSpecification(description: string | null | undefined) {
  const source = description ?? "";
  const opening = source.match(/(\d+(?:\.\d+)?)\s*(?:["″]|in)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:["″]|in)?\s*oven\s+opening/i);
  const doors = source.match(/(\d+)\s*doors?/i);
  const drawers = source.match(/(\d+)\s*drawers?/i);
  return {
    openingWidth: opening ? Number(opening[1]) : null,
    openingHeight: opening ? Number(opening[2]) : null,
    doorCount: doors ? Number(doors[1]) : null,
    drawerCount: drawers ? Number(drawers[1]) : null,
  };
}

export function resolvedThreeDOvenLayout(input: {
  height: unknown;
  description?: string | null;
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
  doorHeight?: number | null;
  drawerHeight?: number | null;
  drawerLayout?: string | null;
  openingType?: string | null;
  ovenType?: "single" | "double" | null;
  sourceOvenDrawerLayout?: boolean | null;
}) {
  const totalHeight = numberValue(input.height, 84) * INCH;
  const usableHeight = Math.max(0.2, totalHeight - 0.08);
  const described = describedOvenSpecification(input.description);
  const ovenCount = input.ovenType === "double" ? 2 : 1;
  // A single oven tower has a fixed two-door upper bridge. Older saved records
  // can carry `numberOfDoors: 0` even though the visible 2D assembly includes
  // the bridge, so normalize that stale metadata before building the 3D face.
  const enforcedDoorCount = input.ovenType === "single" ? 2 : null;
  const doorCount = enforcedDoorCount ?? (input.numberOfDoors != null && input.numberOfDoors > 0
    ? input.numberOfDoors
    : described.doorCount ?? (input.numberOfDoors === 0 ? 0 : 2));
  // Generic legacy oven towers retain their established one-/three-drawer
  // fallback. Only an explicit distributor source marker can authorize a
  // supplied row layout to replace it; a stale generic saved drawerLayout must
  // not silently change a non-AEF tower's established visible face.
  const hasSourceDrawerLayout = input.sourceOvenDrawerLayout === true && Boolean(input.drawerLayout?.trim());
  const enforcedDrawerCount = hasSourceDrawerLayout
    ? null
    : input.ovenType === "single" ? 3 : input.ovenType === "double" ? 1 : null;
  const drawerCount = enforcedDrawerCount ?? (
    input.numberOfDrawers != null && input.numberOfDrawers > 0
      ? input.numberOfDrawers
      : described.drawerCount ?? (input.numberOfDrawers === 0 ? 0 : ovenCount === 2 ? 1 : 3)
  );
  const requestedDrawerHeight = input.drawerHeight != null
    ? Math.max(0, Number(input.drawerHeight) * INCH)
    : enforcedDrawerCount != null ? drawerCount * 11 * INCH : drawerCount * 5 * INCH;
  const requestedRows = enforcedDrawerCount != null
    ? Array.from({ length: drawerCount }, () => ({ count: 1, height: 11 * INCH }))
    : resolvedThreeDDrawerRows({ drawerLayout: input.drawerLayout ?? null }, requestedDrawerHeight, drawerCount);
  const measuredOpeningHeight = described.openingHeight != null ? described.openingHeight * INCH : null;
  let doorZone = doorCount
    ? input.doorHeight != null
      ? Math.min(usableHeight * 0.7, Math.max(0, Number(input.doorHeight) * INCH))
      : measuredOpeningHeight != null
        ? Math.max(0, usableHeight - measuredOpeningHeight - requestedRows.reduce((sum, row) => sum + row.height, 0))
        : usableHeight * 0.2
    : 0;
  const fixedSingleOvenOpening = input.ovenType === "single" ? 27 * INCH : null;
  if (input.ovenType === "single" && doorCount) {
    doorZone = singleOvenTowerAssembly(numberValue(input.height, 84)).bridgeHeightIn * INCH;
  }
  const requestedDrawerZone = requestedRows.reduce((sum, row) => sum + row.height, 0);
  const availableDrawerZone = Math.max(0, usableHeight - doorZone - (fixedSingleOvenOpening ?? measuredOpeningHeight ?? usableHeight * 0.15));
  const drawerScale = requestedDrawerZone > availableDrawerZone && requestedDrawerZone > 0 ? availableDrawerZone / requestedDrawerZone : 1;
  const drawerRows = requestedRows.map((row) => ({ ...row, height: row.height * drawerScale }));
  const drawerZone = drawerRows.reduce((sum, row) => sum + row.height, 0);
  return {
    usableHeight,
    doorCount,
    doorZone,
    drawerRows,
    drawerZone,
    openingHeight: fixedSingleOvenOpening ?? Math.max(0.12, usableHeight - doorZone - drawerZone),
    openingPosition: input.openingType === "top" || input.openingType === "bottom" ? input.openingType : "middle" as const,
    ovenCount,
  };
}

export function rangeHoodGeometry(widthIn: number, heightIn: number, depthIn: number) {
  const width = widthIn * INCH;
  const height = heightIn * INCH;
  const depth = depthIn * INCH;
  const canopyHeight = Math.max(0.14, Math.min(height * 0.34, 0.46));
  const chimneyWidth = Math.max(0.18, width * 0.42);
  const chimneyDepth = Math.max(0.12, depth * 0.46);
  return {
    width,
    depth,
    height,
    canopyHeight,
    canopyLowerWidth: width * 0.96,
    canopyLowerDepth: depth * 0.92,
    canopyUpperWidth: Math.max(chimneyWidth * 1.08, width * 0.34),
    canopyUpperDepth: Math.max(chimneyDepth * 1.08, depth * 0.34),
    chimneyWidth,
    chimneyDepth,
    chimneyHeight: Math.max(0.1, height - canopyHeight),
    controlRailWidth: width * 0.38,
    filterWidth: width * 0.31,
    filterDepth: depth * 0.46,
  };
}

/**
 * RHF30/RHF36 are wood cabinet hood fronts, as shown in the source catalog—not
 * appliance hoods. Their shallow cabinet box ends in a lower fascia; the two
 * decorative doors rake backward from that front rail toward the wall.
 */
export function rangeHoodFrontGeometry(widthIn: number, heightIn: number, depthIn: number) {
  const width = widthIn * INCH;
  const height = heightIn * INCH;
  const depth = depthIn * INCH;
  const fasciaHeight = Math.max(0.16, Math.min(height * 0.28, 0.32));
  const doorHeight = Math.max(0.12, height - fasciaHeight - 0.08);
  // Keep the top door rail visibly inside the shallow 9- or 12-inch cabinet
  // depth while leaving the lower rail flush at the physical cabinet face.
  const rakeDepth = Math.min(Math.max(0.13, depth * 0.42), Math.max(0.13, depth - 0.11));
  return {
    width,
    height,
    depth,
    fasciaHeight,
    doorHeight,
    rakeDepth,
    doorTiltRadians: -Math.atan2(rakeDepth, doorHeight),
    doorWidth: Math.max(0.08, (width - 0.1) / 2),
  };
}

function taperedRangeHoodCanopyGeometry(
  lowerWidth: number,
  lowerDepth: number,
  upperWidth: number,
  upperDepth: number,
  height: number,
) {
  const lx = lowerWidth / 2;
  const lz = lowerDepth / 2;
  const ux = upperWidth / 2;
  const uz = upperDepth / 2;
  const y0 = -height / 2;
  const y1 = height / 2;
  const vertices = new Float32Array([
    -lx, y0, -lz,  lx, y0, -lz,  lx, y0, lz, -lx, y0, lz,
    -ux, y1, -uz,  ux, y1, -uz,  ux, y1, uz, -ux, y1, uz,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
    0, 4, 5, 0, 5, 1,
    1, 5, 6, 1, 6, 2,
    2, 6, 7, 2, 7, 3,
    3, 7, 4, 3, 4, 0,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The physical L-corner footprint shared by the 2D plan and 3D CDB36 carcass.
 * With a 36-inch bounding square, the 24-inch legs leave a 12-inch interior notch.
 */
export function lCornerCarcassParts(bodyWidth: number, bodyDepth: number, legRatio = 2 / 3) {
  const boundedLegRatio = Math.max(0.3, Math.min(0.95, legRatio));
  const legWidth = bodyWidth * boundedLegRatio;
  const legDepth = bodyDepth * boundedLegRatio;
  return {
    legWidth,
    legDepth,
    backLeg: { width: bodyWidth, depth: legDepth, x: 0, z: -(bodyDepth - legDepth) / 2 },
    sideLeg: { width: legWidth, depth: bodyDepth - legDepth, x: -(bodyWidth - legWidth) / 2, z: (legDepth) / 2 },
  };
}

type ThreeDPlanRect = { x: number; y: number; width: number; depth: number };

function threeDPlanRect(cabinet: Pick<PlacedCabinet, "x" | "y" | "width" | "depth" | "rotation">): ThreeDPlanRect {
  const quarterTurn = Math.abs(Math.round((cabinet.rotation ?? 0) / 90)) % 2 === 1;
  return {
    x: cabinet.x,
    y: cabinet.y,
    width: Math.max(0, quarterTurn ? cabinet.depth : cabinet.width),
    depth: Math.max(0, quarterTurn ? cabinet.width : cabinet.depth),
  };
}

function threeDPlanRectsShareEdge(first: ThreeDPlanRect, second: ThreeDPlanRect, toleranceIn = 0.08): boolean {
  const xOverlap = Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x);
  const yOverlap = Math.min(first.y + first.depth, second.y + second.depth) - Math.max(first.y, second.y);
  const touchesVertically = Math.abs(first.x + first.width - second.x) <= toleranceIn || Math.abs(second.x + second.width - first.x) <= toleranceIn;
  const touchesHorizontally = Math.abs(first.y + first.depth - second.y) <= toleranceIn || Math.abs(second.y + second.depth - first.y) <= toleranceIn;
  return (touchesVertically && yOverlap > toleranceIn) || (touchesHorizontally && xOverlap > toleranceIn);
}

/** A base filler cannot add a cabinet toe kick into a dishwasher opening. */
export function threeDFittedFillerToeKickSuppressionUids(placed: PlacedCabinet[]): Set<string> {
  const dishwashers = placed.filter((cabinet) => (
    cabinet.placement === "appliance"
    && /(?:^|[-_])DW(?:[-_]|\d|$)|dishwasher/i.test(`${cabinet.masterCode ?? ""} ${cabinet.description ?? ""}`)
  ));
  const suppressed = new Set<string>();
  for (const filler of placed) {
    const isBaseFiller = filler.placement === "base" && (
      Boolean(filler.fillerPieceGroupId && filler.fillerPlacementMode && Number(filler.fillerTotalWidth) > 0)
      || /^(?:FILL|F\d{1,4})(?:[-_]|$)|\bfiller\b/i.test(`${filler.masterCode ?? ""} ${filler.description ?? ""}`)
    );
    if (!isBaseFiller) continue;
    if (dishwashers.some((dishwasher) => threeDPlanRectsShareEdge(threeDPlanRect(filler), threeDPlanRect(dishwasher)))) {
      suppressed.add(filler.uid);
    }
  }
  return suppressed;
}

/**
 * Plan-space vertices for a true diagonal-corner cabinet. The saved 2D plan
 * stores the enclosing square, but the cabinet occupies the wall-side triangle
 * behind its 45-degree face rather than a full rectangular box.
 */
export function diagonalCornerFootprintVertices(bodyWidth: number, bodyDepth: number, legRatio = 0.5) {
  const cutX = -bodyWidth / 2 + bodyWidth * legRatio;
  const cutZ = -bodyDepth / 2 + bodyDepth * legRatio;
  return [
    { x: -bodyWidth / 2, z: -bodyDepth / 2 },
    { x: bodyWidth / 2, z: -bodyDepth / 2 },
    { x: bodyWidth / 2, z: cutZ },
    { x: cutX, z: bodyDepth / 2 },
    { x: -bodyWidth / 2, z: bodyDepth / 2 },
  ];
}

/**
 * The diagonal-corner countertop is the cabinet's exact pentagon, with its
 * wall-side returns held flush and its single 45-degree door edge carried out
 * by the finished front overhang. Expanding the whole square would push stone
 * through the two walls; expanding only the diagonal face keeps the top seated
 * on the same corner cabinet geometry used by the plan and 3D carcass.
 */
export function diagonalCornerCountertopFootprintVertices(
  bodyWidth: number,
  bodyDepth: number,
  frontOverhang = COUNTERTOP_FRONT_OVERHANG,
) {
  const vertices = diagonalCornerFootprintVertices(bodyWidth, bodyDepth);
  const frontStart = vertices[2]!;
  const frontEnd = vertices[3]!;
  const edgeX = frontEnd.x - frontStart.x;
  const edgeZ = frontEnd.z - frontStart.z;
  const length = Math.hypot(edgeX, edgeZ);
  if (!Number.isFinite(frontOverhang) || frontOverhang <= 0 || length <= 1e-8) return vertices;
  // The local pentagon is counter-clockwise; the right-hand normal of its
  // diagonal edge points into the room, away from the two wall-side returns.
  const outward = { x: edgeZ / length, z: -edgeX / length };
  return vertices.map((vertex, index) => (
    index === 2 || index === 3
      ? { x: vertex.x + outward.x * frontOverhang, z: vertex.z + outward.z * frontOverhang }
      : vertex
  ));
}

/**
 * A Lazy Susan / Easy Reach / corner-drawer base has two actual room-facing
 * cabinet fronts: the short front of its back leg and the long front of its
 * side leg. The countertop carries the same finished 1½-inch projection over
 * each of those faces. Moving the side-leg rectangle in only one direction
 * would put the projection along its end instead, leaving an uneven point and
 * making the top miss the adjacent base-run front line.
 */
export function lCornerCountertopFootprintVertices(
  bodyWidth: number,
  bodyDepth: number,
  legRatio = 2 / 3,
  frontOverhang = COUNTERTOP_FRONT_OVERHANG,
) {
  const lShape = lCornerCarcassParts(bodyWidth, bodyDepth, legRatio);
  const left = -bodyWidth / 2;
  const right = bodyWidth / 2;
  const back = -bodyDepth / 2;
  const front = bodyDepth / 2;
  const insideX = left + lShape.sideLeg.width;
  const insideZ = back + lShape.backLeg.depth;
  const projection = Math.max(0, Math.min(
    Number.isFinite(frontOverhang) ? frontOverhang : 0,
    Math.max(0, right - insideX),
    Math.max(0, front - insideZ),
  ));
  return [
    { x: left, z: back },
    { x: right, z: back },
    { x: right, z: insideZ + projection },
    { x: insideX + projection, z: insideZ + projection },
    { x: insideX + projection, z: front },
    { x: left, z: front },
  ];
}

/**
 * A WDC's diagonal is the hypotenuse of its two 12-inch returns within the
 * 24-by-24 footprint: √(12² + 12²) ≈ 17 inches. This is the total two-door
 * front, not the diagonal across the full enclosing square.
 */
export function diagonalCornerFrontWidth(bodyWidth: number, bodyDepth: number) {
  return Math.hypot(bodyWidth / 2, bodyDepth / 2);
}

/** The full diagonal of a right-triangle corner is its actual angled front. */
export function triangleCornerFrontWidth(bodyWidth: number, bodyDepth: number) {
  return Math.hypot(bodyWidth, bodyDepth);
}

/** The exposed hypotenuse plane of a triangular angled-wall cabinet. */
export function triangleCornerFrontPose(bodyWidth: number, bodyDepth: number, outwardOffset = 0.029, hand: "left" | "right" = "right") {
  // The hypotenuse runs corner to corner of the body box, so its angle follows
  // the box: 45 degrees only when width equals depth. A WTC2430 keeps its
  // 24-by-12 catalog footprint, and a fixed 45-degree pose turned its doors
  // about 18 degrees off the carcass face and pushed their ends out of the box.
  const width = bodyWidth > 0 ? bodyWidth : 1;
  const depth = bodyDepth > 0 ? bodyDepth : width;
  const theta = Math.atan2(depth, width);
  const rotation = hand === "left" ? theta : -theta;
  const normalX = Math.sin(rotation);
  const normalZ = Math.cos(rotation);
  return {
    x: normalX * outwardOffset,
    z: normalZ * outwardOffset,
    rotation,
    normalX,
    normalZ,
    /** Unit vector along the face (the door's local +x). */
    tangentX: Math.cos(rotation),
    tangentZ: -Math.sin(rotation),
  };
}

/**
 * The local triangle keeps its square corner at the back-right (wall + right
 * neighbour); `hand: "left"` mirrors it to the back-left for an AW whose
 * neighbour is on its left. Shared rotation orients it on the wall.
 */
export function triangleCornerFootprintVertices(bodyWidth: number, bodyDepth: number, hand: "left" | "right" = "right") {
  const vertices = [
    { x: -bodyWidth / 2, z: -bodyDepth / 2 },
    { x: bodyWidth / 2, z: -bodyDepth / 2 },
    { x: bodyWidth / 2, z: bodyDepth / 2 },
  ];
  // Mirroring flips winding; reverse so the extrusion keeps outward normals.
  return hand === "left" ? vertices.map((vertex) => ({ x: -vertex.x, z: vertex.z })).reverse() : vertices;
}

/** Builds the vertical pentagonal extrusion defined by the shared 2D diagonal footprint. */
function diagonalCornerWedgeGeometry(
  bodyWidth: number,
  bodyDepth: number,
  height: number,
  frontOverhang = 0,
) {
  const vertices = frontOverhang > 0
    ? diagonalCornerCountertopFootprintVertices(bodyWidth, bodyDepth, frontOverhang)
    : diagonalCornerFootprintVertices(bodyWidth, bodyDepth);
  const shape = new THREE.Shape();
  shape.moveTo(vertices[0]!.x, -vertices[0]!.z);
  for (const vertex of vertices.slice(1)) shape.lineTo(vertex.x, -vertex.z);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}

/** Builds the one non-self-intersecting L top from both finished front edges. */
function lCornerCountertopWedgeGeometry(
  bodyWidth: number,
  bodyDepth: number,
  height: number,
  legRatio: number,
) {
  const vertices = lCornerCountertopFootprintVertices(
    bodyWidth,
    bodyDepth,
    legRatio,
    COUNTERTOP_FRONT_OVERHANG,
  );
  const shape = new THREE.Shape();
  shape.moveTo(vertices[0]!.x, -vertices[0]!.z);
  for (const vertex of vertices.slice(1)) shape.lineTo(vertex.x, -vertex.z);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}

/**
 * BEC-24 follows its Cabinet Config diagram: two 24-inch cabinet sides run
 * from one rear apex to the two front ends, and its door faces meet at the
 * shared exterior apex. Its plan is therefore a diamond, not a 24×24 box.
 */
export function baseEndAttachedFrontLayout(bodyWidth: number, bodyDepth: number) {
  const sideLength = Math.min(bodyWidth, bodyDepth);
  // The diagram shows two short fronts at the exterior apex. The 24-inch
  // dimensions label the two rear construction sides, never the door spans.
  const doorWidth = Math.min(sideLength, 8.45 * INCH);
  const doorFaceOffset = 0.029;
  const halfDiagonal = sideLength / Math.SQRT2;
  const rearApex = { x: 0, z: -halfDiagonal };
  const apex = { x: 0, z: halfDiagonal };
  return {
    apex,
    rearApex,
    sideLength,
    doorWidth,
    footprint: [rearApex, { x: -halfDiagonal, z: 0 }, apex, { x: halfDiagonal, z: 0 }],
    faces: [
      { side: "left" as const, x: -doorWidth * Math.SQRT1_2 / 2 - doorFaceOffset * Math.SQRT1_2, z: halfDiagonal - doorWidth * Math.SQRT1_2 / 2 + doorFaceOffset * Math.SQRT1_2, rotation: -Math.PI / 4 },
      { side: "right" as const, x: doorWidth * Math.SQRT1_2 / 2 + doorFaceOffset * Math.SQRT1_2, z: halfDiagonal - doorWidth * Math.SQRT1_2 / 2 + doorFaceOffset * Math.SQRT1_2, rotation: Math.PI / 4 },
    ],
    supportFaces: [
      { side: "left" as const, x: -halfDiagonal / 2, z: halfDiagonal / 2, rotation: -Math.PI / 4 },
      { side: "right" as const, x: halfDiagonal / 2, z: halfDiagonal / 2, rotation: Math.PI / 4 },
    ],
  };
}

/** Extrudes BEC's diagram-defined diamond plan into a vertical cabinet body or top support. */
function baseEndDiagramGeometry(sideLength: number, height: number) {
  const layout = baseEndAttachedFrontLayout(sideLength, sideLength);
  const shape = new THREE.Shape();
  const [first, ...rest] = layout.footprint;
  shape.moveTo(first!.x, -first!.z);
  for (const point of rest) shape.lineTo(point.x, -point.z);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}

/** Extrudes a quarter-octagon plan (inches already converted to scene feet). */
function quarterOctagonExtrusion(points: PlanPoint[], height: number) {
  // Shape space is (x, -z), which mirrors a counterclockwise plan. Reverse when
  // that mirror would leave the extrusion inside-out.
  let signedArea = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index]!;
    const next = points[(index + 1) % points.length]!;
    signedArea += current.x * -next.z - -current.z * next.x;
  }
  const ordered = signedArea < 0 ? points.slice().reverse() : points;
  const [first, ...rest] = ordered;
  const shape = new THREE.Shape();
  shape.moveTo(first!.x, -first!.z);
  for (const point of rest) shape.lineTo(point.x, -point.z);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}

/** Places the wall-angle triangle in the cabinet's local inch box, centered. */
function wallAngleEndFeet(widthIn: number, depthIn: number, hand: WallAngleEndHand) {
  const plan = wallAngleEndPlan({ widthIn, depthIn, hand });
  const toFeet = (point: { x: number; z: number }): PlanPoint => ({
    x: point.x * INCH,
    z: point.z * INCH,
  });
  return { plan, toFeet };
}

/** Places the 24" quarter-octagon in the back corner that touches the neighbor. */
function baseAngleEndFeet(widthIn: number, depthIn: number, hand: BaseAngleEndHand) {
  const sideIn = Math.min(widthIn, depthIn);
  const plan = baseAngleEndPlan({ sideIn, hand });
  const shiftX = hand === "right" ? (-widthIn / 2) - (-sideIn / 2) : (widthIn / 2) - (sideIn / 2);
  const shiftZ = (-depthIn / 2) - (-sideIn / 2);
  const toFeet = (point: PlanPoint): PlanPoint => ({
    x: (point.x + shiftX) * INCH,
    z: (point.z + shiftZ) * INCH,
  });
  return { plan, toFeet };
}

/** Builds the vertical triangular extrusion defined by the shared 2D triangle footprint. */
function triangleCornerWedgeGeometry(bodyWidth: number, bodyDepth: number, height: number, hand: "left" | "right" = "right") {
  const vertices = triangleCornerFootprintVertices(bodyWidth, bodyDepth, hand);
  const shape = new THREE.Shape();
  shape.moveTo(vertices[0]!.x, -vertices[0]!.z);
  for (const vertex of vertices.slice(1)) shape.lineTo(vertex.x, -vertex.z);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}

export function dimensions(value: unknown) {
  const object = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return {
    width: numberValue(object.width, 144),
    depth: numberValue(object.depth, 120),
    ceilingHeight: numberValue(object.ceilingHeight, 96),
  };
}

/** Wall context can be hidden down to one inch or shown up to a ten-foot room. */
export function constrainedThreeDWallHeight(value: unknown, fallback = 96) {
  const parsed = typeof value === "number" ? value : Number(value);
  const safe = Number.isFinite(parsed) ? parsed : fallback;
  return Math.min(120, Math.max(1, Math.round(safe)));
}

export function sceneCabinetColor(scene: InteractiveRoomScene) {
  const color = scene.materials?.cabinet.color?.trim() ?? "";
  if (/^#[0-9a-f]{6}$/i.test(color)) return color;
  const renderHex = scene.materials?.cabinet && "renderHex" in scene.materials.cabinet
    ? (scene.materials.cabinet as { renderHex?: string | null }).renderHex
    : null;
  if (renderHex && /^#[0-9a-f]{6}$/i.test(renderHex.trim())) return renderHex.trim().toLowerCase();
  const source = `${scene.materials?.cabinet.name ?? ""} ${scene.materials?.cabinet.finish ?? ""} ${color}`;
  return matchCabinetColorName(source) ?? "#f2f0ea";
}

export function resolvedCatalogFinish(scene: InteractiveRoomScene, catalogFinishOverride?: string | null) {
  const override = catalogFinishOverride?.trim() ?? "";
  return /^#[0-9a-f]{6}$/i.test(override) ? override : sceneCabinetColor(scene);
}

/** Resolves one 3D cabinet's exact saved 2D finish before using the design default. */
export function resolvedPlacedCabinetFinish(
  cabinet: Pick<PlacedCabinet, "uid">,
  cabinetFinishOverrides: Record<string, string> | undefined,
  designDefault: string,
) {
  return cabinetFinishOverrides?.[cabinet.uid] ?? designDefault;
}

/** Resolves a placed cabinet's own saved 2D feature style before the plan default. */
export function resolvedPlacedCabinetDoorProfile(
  cabinet: Pick<PlacedCabinet, "uid">,
  cabinetDoorProfiles: Record<string, ThreeDDoorProfile> | undefined,
  planDefault: ThreeDDoorProfile | null | undefined,
) {
  const placedProfile = cabinetDoorProfiles?.[cabinet.uid];
  const placedIdentity = `${placedProfile?.doorStyle ?? ""} ${placedProfile?.doorPanelType ?? ""}`.trim();
  return placedIdentity ? placedProfile : planDefault ?? null;
}

/** Resolves a live Cabinet Config product visual when older saved placements omitted it. */
export function resolvedPlacedCabinetFrontVisual(
  cabinet: Pick<PlacedCabinet, "uid">,
  cabinetFrontVisuals: Record<string, string> | undefined,
  fallback: string | null | undefined,
) {
  return cabinetFrontVisuals?.[cabinet.uid] ?? fallback ?? null;
}

/** Resolves a placed cabinet's saved admin door sample before the design default sample. */
export function resolvedPlacedCabinetDoorSampleUrl(
  cabinet: Pick<PlacedCabinet, "uid">,
  cabinetDoorSampleUrls: Record<string, string> | undefined,
  catalogDoorSampleUrl?: string | null,
  preferSelectedPlanSample = false,
) {
  return resolvedThreeDDoorSampleUrl(
    "catalog",
    cabinetDoorSampleUrls?.[cabinet.uid] ?? catalogDoorSampleUrl,
    preferSelectedPlanSample,
  );
}

export function resolvedThreeDDoorSampleUrl(cabinetFinish: string, catalogDoorSampleUrl?: string | null, preferSelectedPlanSample = false) {
  const sample = catalogDoorSampleUrl?.trim() ?? "";
  return (preferSelectedPlanSample || cabinetFinish === "catalog") && sample ? sample : null;
}

export function resolvedThreeDDoorProfile(
  scene: InteractiveRoomScene,
  catalogDoorProfile?: ThreeDDoorProfile | null,
) {
  const selectedProfile = `${catalogDoorProfile?.doorStyle ?? ""} ${catalogDoorProfile?.doorPanelType ?? ""}`.trim();
  const fallback = scene.materials?.cabinet ?? null;
  const source = selectedProfile ? catalogDoorProfile : fallback;
  if (!source) return null;
  const merged = {
    ...source,
    ourName: scene.materials?.cabinet.name ?? null,
    name: scene.materials?.cabinet.publicName ?? scene.materials?.cabinet.name ?? null,
    color: scene.materials?.cabinet.color ?? null,
    finish: scene.materials?.cabinet.finish ?? null,
  };
  const resolved = resolveDoorProfile(merged);
  // Carry the two renderer facts even when the caller did not already put them on
  // the profile: a painted finish renders solid, and the raised-panel source names
  // whether the WalzCraft wizard's profile or the shared library entry is in force.
  return {
    ...source,
    ...resolved,
    paintedFinish: catalogDoorProfile?.paintedFinish ?? (isPaintedFinish(merged) || prefersSolidPaintedFace(merged)),
    raisedPanelSource: catalogDoorProfile?.raisedPanelSource ?? raisedPanelApplicationForStyle(merged).source,
  };
}

export function shouldRenderPlacedDesign(placed: PlacedCabinet[]) {
  return placed.length > 0;
}

export function quoteMaterialDetails(input: {
  cabinetPreview: string;
  countertopPreview: string;
  catalogFinishName?: string | null;
  catalogCountertopName?: string | null;
}) {
  return {
    cabinet: input.cabinetPreview === "Catalog finish" ? input.catalogFinishName?.trim() || "Catalog finish" : input.cabinetPreview,
    countertop: input.countertopPreview === "Quartz" ? input.catalogCountertopName?.trim() || "Quartz" : input.countertopPreview,
  };
}

export function doorProfileKind(doorStyle: string | null | undefined, doorPanelType: string | null | undefined) {
  const profile = `${doorStyle ?? ""} ${doorPanelType ?? ""}`.toLowerCase();
  // Raised is checked before shaker. "Flat panel" and "recessed" are shaker, not a slab.
  if (/raised|bevel|cathedral|\bogee\b|\barch(?:ed)?\b|traditional/.test(profile)) return "raised" as const;
  if (/flat[\s-]?panel|recessed|shaker|\bframe\b/.test(profile)) return "shaker" as const;
  if (/\bslab\b|contemporary|euro|modern|\bflat\b/.test(profile)) return "flat" as const;
  return "flat" as const;
}

import { threeDShakerFramePose, threeDShakerRailThickness } from "@/lib/shakerRail";
export { threeDShakerFramePose, threeDShakerRailThickness };

function roomPolygon(geometryTemplate: unknown, width: number, depth: number) {
  const geometry = geometryTemplate && typeof geometryTemplate === "object" && !Array.isArray(geometryTemplate)
    ? geometryTemplate as Record<string, unknown>
    : {};
  const raw = Array.isArray(geometry.vertices) ? geometry.vertices : [];
  const points = raw
    .map((vertex) => vertex && typeof vertex === "object" ? vertex as Record<string, unknown> : {})
    .map((vertex) => new THREE.Vector2(
      Math.max(0, Math.min(width, numberValue(vertex.x, 0) * width)) * INCH,
      -Math.max(0, Math.min(depth, numberValue(vertex.y, 0) * depth)) * INCH,
    ));
  return points.length >= 3
    ? points
    : [new THREE.Vector2(0, 0), new THREE.Vector2(width * INCH, 0), new THREE.Vector2(width * INCH, -depth * INCH), new THREE.Vector2(0, -depth * INCH)];
}

/**
 * Converts the saved measured-plan vertices directly into the Three.js X/Z
 * plane.  Saved RoomData vertices are already inches; unlike a starter-layout
 * geometry template they must never be multiplied by room width/depth again.
 */
export function threeDMeasuredRoomPolygon(room: RoomData | undefined, fallbackWidth: number, fallbackDepth: number) {
  const vertices = roomShellVertices(room?.vertices ?? [], room?.customWalls ?? []);
  if (vertices.length >= 3 && !room?.openWallPath && !room?.preserveCardinalWalls) {
    return vertices.map((vertex) => new THREE.Vector2(vertex.x * INCH, -vertex.y * INCH));
  }
  return [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(fallbackWidth * INCH, 0),
    new THREE.Vector2(fallbackWidth * INCH, -fallbackDepth * INCH),
    new THREE.Vector2(0, -fallbackDepth * INCH),
  ];
}

export type ThreeDMeasuredWallSegment = {
  id: string;
  start: THREE.Vector2;
  end: THREE.Vector2;
  length: number;
  /** Local +X follows the saved plan tangent under the shared Three.js transform. */
  rotationY: number;
  heightIn?: number;
};

/**
 * One authoritative transform for user-measured walls.  Plan Y points down;
 * Three.js wall positions use the same saved plan coordinates as cabinet
 * positions. A local PlaneGeometry +X axis maps to world `(cos θ, -sin θ)`,
 * so its Y rotation must mirror the plan's clockwise angle. This avoids a
 * diagonal wall being placed correctly but rotated across its own endpoints.
 */
export function threeDMeasuredWallSegments(room: RoomData | undefined): ThreeDMeasuredWallSegment[] {
  if (!room?.vertices?.length || !room.customWalls?.length) return [];
  return room.customWalls.flatMap((customWall) => {
    const startVertex = room.vertices!.find((vertex) => vertex.id === customWall.startVertexId);
    const endVertex = room.vertices!.find((vertex) => vertex.id === customWall.endVertexId);
    if (!startVertex || !endVertex) return [];
    const planDx = endVertex.x - startVertex.x;
    const planDy = endVertex.y - startVertex.y;
    const lengthIn = Math.hypot(planDx, planDy);
    if (lengthIn <= 0.001) return [];
    return [{
      id: customWall.id,
      start: new THREE.Vector2(startVertex.x * INCH, -startVertex.y * INCH),
      end: new THREE.Vector2(endVertex.x * INCH, -endVertex.y * INCH),
      length: lengthIn * INCH,
      rotationY: threeDPlanRotation(Math.atan2(planDy, planDx)),
      // Wall plane never rises above the room ceiling; a shorter drawn wall
      // (half / pony wall) renders at its own height.
      heightIn: wallTopLimit(room, customWall.id as WallSide),
    }];
  });
}

/**
 * The plane, its baseboard, and its ceiling edge must use one transform. This
 * is intentionally exported so a regression can assert the actual renderer
 * placement rather than merely checking the source vertices.
 */
export function threeDMeasuredWallTransform(
  segment: Pick<ThreeDMeasuredWallSegment, "start" | "end" | "rotationY">,
  heightIn: number,
) {
  return {
    x: (segment.start.x + segment.end.x) / 2,
    y: Math.max(0, heightIn) * INCH / 2,
    // Wall vertices are stored with negative Y so the floor polygon can be
    // drawn directly in X/Z. The live cabinet and opening scene convention is
    // positive-Z plan Y, so convert once here—exactly as openingTransform does.
    z: -(segment.start.y + segment.end.y) / 2,
    rotationY: segment.rotationY,
  };
}

/**
 * Converts authored room-facing wall surfaces—classic or Continuous Wall
 * Builder—into one finished-thickness mitered footprint. The saved-plan
 * Vector2 uses negative Y for Three.js Z, so convert it once before the shared
 * 2D outline routine. A cabinet back is seated on the authored face, and the
 * 4½-inch wall body extends outward from it; free ends remain square and every
 * connected joint is mitered on both faces.
 */
export function threeDMiteredRoomWallOutlines(
  segments: Array<Pick<ThreeDMeasuredWallSegment, "id" | "start" | "end"> & { interiorOnLeft?: boolean }>,
  closed: boolean,
) {
  return miteredWallOutlinesFromInteriorFaces(
    segments.map((segment) => ({
      id: segment.id,
      start: { x: segment.start.x, y: -segment.start.y },
      end: { x: segment.end.x, y: -segment.end.y },
      // Standard rooms and the normally clockwise measured path keep usable
      // room space left of each directed segment. Counter-clockwise/open paths
      // explicitly provide the mirrored side from customWallCabinetSide.
      interiorOnLeft: segment.interiorOnLeft ?? true,
    })),
    ROOM_WALL_THICKNESS_IN * INCH,
    closed,
  );
}

/**
 * A window cut through a wall. The horizontal edges are fractions of the wall
 * face length so the same opening lines up on the room face and the exterior
 * face; the vertical edges are measured in inches above the floor.
 */
export type ThreeDWallOpeningHole = {
  startFraction: number;
  endFraction: number;
  bottomIn: number;
  topIn: number;
};

/**
 * Projects each saved window onto one rendered wall face. A window is an
 * aperture, so the wall body must not cover it: the returned fractions are the
 * exact cut the wall builder removes. `faceStart`/`faceEnd` are the finished
 * room-facing corners of that wall body in the same plan space
 * `openingTransform` reports, and a mitered corner therefore never shifts a
 * measured opening offset.
 */
export function threeDWallOpeningHoles(
  openings: readonly WallOpening[],
  wall: {
    side: WallSide;
    customWallId?: string | null;
    faceStart: { x: number; y: number };
    faceEnd: { x: number; y: number };
  },
  room: RoomData,
): ThreeDWallOpeningHole[] {
  const spanX = wall.faceEnd.x - wall.faceStart.x;
  const spanY = wall.faceEnd.y - wall.faceStart.y;
  const lengthIn = Math.hypot(spanX, spanY);
  if (!(lengthIn > 0.5)) return [];
  const tangentX = spanX / lengthIn;
  const tangentY = spanY / lengthIn;
  return openings.flatMap((opening) => {
    // Doors keep their existing planning slab and backing; only a window is an
    // opening you are meant to see through.
    if (opening.kind !== "window") return [];
    if (opening.side !== wall.side && opening.side !== wall.customWallId) return [];
    const placed = openingTransform(opening, room);
    const centerIn = (placed.x - wall.faceStart.x) * tangentX + (placed.z - wall.faceStart.y) * tangentY;
    const startIn = Math.max(0, Math.min(lengthIn, centerIn - opening.width / 2));
    const endIn = Math.max(0, Math.min(lengthIn, centerIn + opening.width / 2));
    if (endIn - startIn < 0.5) return [];
    return [{
      startFraction: startIn / lengthIn,
      endFraction: endIn / lengthIn,
      bottomIn: Math.max(0, opening.sill),
      topIn: Math.max(0, opening.sill + opening.height),
    } satisfies ThreeDWallOpeningHole];
  });
}

type ThreeDWallPlanPoint = { x: number; y: number };
type ThreeDWallSpacePoint = { x: number; y: number; z: number };

/**
 * A full-height wall mesh with sharp mitered plan corners and no end caps.
 * Rectangular `holes` are removed from both faces and closed with real reveal
 * (jamb) surfaces, so a window is a hole through the wall rather than a panel
 * painted onto it.
 */
export function threeDMiteredRoomWallGeometry(
  corners: Array<{ x: number; y: number }>,
  height: number,
  holes: readonly ThreeDWallOpeningHole[] = [],
) {
  const [startLeft, endLeft, endRight, startRight] = corners;
  if (!startLeft || !endLeft || !endRight || !startRight) return new THREE.BufferGeometry();
  const wallHeight = Math.max(0, Number(height) || 0);
  const cuts = holes
    .map((hole) => ({
      startFraction: Math.max(0, Math.min(1, hole.startFraction)),
      endFraction: Math.max(0, Math.min(1, hole.endFraction)),
      bottom: Math.max(0, Math.min(wallHeight, hole.bottomIn * INCH)),
      top: Math.max(0, Math.min(wallHeight, hole.topIn * INCH)),
    }))
    .filter((hole) => hole.endFraction - hole.startFraction > 1e-6 && hole.top - hole.bottom > 1e-6);
  if (cuts.length === 0) {
    const positions = new Float32Array([
      startLeft.x, 0, startLeft.y,
      endLeft.x, 0, endLeft.y,
      endRight.x, 0, endRight.y,
      startRight.x, 0, startRight.y,
      startLeft.x, height, startLeft.y,
      endLeft.x, height, endLeft.y,
      endRight.x, height, endRight.y,
      startRight.x, height, startRight.y,
    ]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setIndex([
      0, 2, 1, 0, 3, 2,
      4, 5, 6, 4, 6, 7,
      0, 1, 5, 0, 5, 4,
      1, 2, 6, 1, 6, 5,
      2, 3, 7, 2, 7, 6,
      3, 0, 4, 3, 4, 7,
    ]);
    geometry.computeVertexNormals();
    return geometry;
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  // Both finished faces share the authored start/end direction; only their plan
  // offset differs, so one fraction cuts the same slot on each face.
  const roomFace: [ThreeDWallPlanPoint, ThreeDWallPlanPoint] = [startLeft, endLeft];
  const exteriorFace: [ThreeDWallPlanPoint, ThreeDWallPlanPoint] = [startRight, endRight];
  const onFace = (
    face: [ThreeDWallPlanPoint, ThreeDWallPlanPoint],
    fraction: number,
    y: number,
  ): ThreeDWallSpacePoint => ({
    x: face[0].x + (face[1].x - face[0].x) * fraction,
    y,
    z: face[0].y + (face[1].y - face[0].y) * fraction,
  });
  const pushTriangle = (
    a: ThreeDWallSpacePoint, b: ThreeDWallSpacePoint, c: ThreeDWallSpacePoint,
    ua: [number, number], ub: [number, number], uc: [number, number],
  ) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };
  const pushQuad = (
    a: ThreeDWallSpacePoint, b: ThreeDWallSpacePoint, c: ThreeDWallSpacePoint, d: ThreeDWallSpacePoint,
    uvA: [number, number], uvB: [number, number], uvC: [number, number], uvD: [number, number],
  ) => {
    pushTriangle(a, b, c, uvA, uvB, uvC);
    pushTriangle(a, c, d, uvA, uvC, uvD);
  };
  const uniqueEdges = (values: number[]) => values
    .slice()
    .sort((left, right) => left - right)
    .filter((value, index, sorted) => index === 0 || value - sorted[index - 1]! > 1e-6);
  const wallCenter = {
    x: (startLeft.x + endLeft.x + endRight.x + startRight.x) / 4,
    z: (startLeft.y + endLeft.y + endRight.y + startRight.y) / 4,
  };
  const faceNormal = (face: [ThreeDWallPlanPoint, ThreeDWallPlanPoint]): ThreeDWallPlanPoint => {
    const dx = face[1].x - face[0].x;
    const dz = face[1].y - face[0].y;
    const length = Math.hypot(dx, dz);
    if (!(length > 1e-9)) return { x: 0, y: 0 };
    return { x: -dz / length, y: dx / length };
  };
  /** Winds one quad so its normal leaves the wall body through that face. */
  const pushOutwardQuad = (
    quad: [ThreeDWallSpacePoint, ThreeDWallSpacePoint, ThreeDWallSpacePoint, ThreeDWallSpacePoint],
    quadUvs: Array<[number, number]>,
    face: [ThreeDWallPlanPoint, ThreeDWallPlanPoint],
  ) => {
    const normal = faceNormal(face);
    const faceMidX = (face[0].x + face[1].x) / 2 - wallCenter.x;
    const faceMidZ = (face[0].y + face[1].y) / 2 - wallCenter.z;
    const outwardSign = normal.x * faceMidX + normal.y * faceMidZ >= 0 ? 1 : -1;
    const cross = (a: ThreeDWallSpacePoint, b: ThreeDWallSpacePoint, c: ThreeDWallSpacePoint) => ({
      x: (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y),
      z: (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x),
    });
    const candidate = cross(quad[0], quad[1], quad[2]);
    const order = candidate.x * normal.x * outwardSign + candidate.z * normal.y * outwardSign >= 0
      ? [0, 1, 2, 3]
      : [3, 2, 1, 0];
    pushQuad(
      quad[order[0]!]!, quad[order[1]!]!, quad[order[2]!]!, quad[order[3]!]!,
      quadUvs[order[0]!]!, quadUvs[order[1]!]!, quadUvs[order[2]!]!, quadUvs[order[3]!]!,
    );
  };
  const fractionCuts = uniqueEdges([0, 1, ...cuts.flatMap((hole) => [hole.startFraction, hole.endFraction])]);
  const heightCuts = uniqueEdges([0, wallHeight, ...cuts.flatMap((hole) => [hole.bottom, hole.top])]);
  const insideHole = (fraction: number, y: number) => cuts.some((hole) => (
    fraction > hole.startFraction && fraction < hole.endFraction && y > hole.bottom && y < hole.top
  ));

  for (let column = 0; column < fractionCuts.length - 1; column += 1) {
    const left = fractionCuts[column]!;
    const right = fractionCuts[column + 1]!;
    for (let row = 0; row < heightCuts.length - 1; row += 1) {
      const bottom = heightCuts[row]!;
      const top = heightCuts[row + 1]!;
      if (insideHole((left + right) / 2, (bottom + top) / 2)) continue;
      const uvFor = (fraction: number, y: number): [number, number] => [fraction, wallHeight > 0 ? y / wallHeight : 0];
      // Both finished faces are emitted. Each quad is wound so its normal points
      // out of the wall body (into the room on one face, outdoors on the other),
      // so a cut wall never renders inside out.
      for (const face of [roomFace, exteriorFace]) {
        const quad: [ThreeDWallSpacePoint, ThreeDWallSpacePoint, ThreeDWallSpacePoint, ThreeDWallSpacePoint] = [
          onFace(face, left, bottom), onFace(face, right, bottom), onFace(face, right, top), onFace(face, left, top),
        ];
        const uvs: Array<[number, number]> = [uvFor(left, bottom), uvFor(right, bottom), uvFor(right, top), uvFor(left, top)];
        pushOutwardQuad(quad, uvs, face);
      }
    }
  }

  // The reveal: four jamb surfaces spanning the wall thickness around each hole.
  for (const hole of cuts) {
    const revealUv = (depth: number, y: number): [number, number] => [depth, wallHeight > 0 ? y / wallHeight : 0];
    pushQuad(
      onFace(roomFace, hole.startFraction, hole.bottom), onFace(exteriorFace, hole.startFraction, hole.bottom),
      onFace(exteriorFace, hole.startFraction, hole.top), onFace(roomFace, hole.startFraction, hole.top),
      revealUv(0, hole.bottom), revealUv(1, hole.bottom), revealUv(1, hole.top), revealUv(0, hole.top),
    );
    pushQuad(
      onFace(roomFace, hole.endFraction, hole.bottom), onFace(roomFace, hole.endFraction, hole.top),
      onFace(exteriorFace, hole.endFraction, hole.top), onFace(exteriorFace, hole.endFraction, hole.bottom),
      revealUv(0, hole.bottom), revealUv(0, hole.top), revealUv(1, hole.top), revealUv(1, hole.bottom),
    );
    pushQuad(
      onFace(roomFace, hole.startFraction, hole.bottom), onFace(roomFace, hole.endFraction, hole.bottom),
      onFace(exteriorFace, hole.endFraction, hole.bottom), onFace(exteriorFace, hole.startFraction, hole.bottom),
      revealUv(hole.startFraction, 0), revealUv(hole.endFraction, 0), revealUv(hole.endFraction, 1), revealUv(hole.startFraction, 1),
    );
    pushQuad(
      onFace(roomFace, hole.startFraction, hole.top), onFace(exteriorFace, hole.startFraction, hole.top),
      onFace(exteriorFace, hole.endFraction, hole.top), onFace(roomFace, hole.endFraction, hole.top),
      revealUv(hole.startFraction, 0), revealUv(hole.startFraction, 1), revealUv(hole.endFraction, 1), revealUv(hole.endFraction, 0),
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function normalizeThreeDPlanarUv<T extends THREE.BufferGeometry>(geometry: T): T {
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const positions = geometry.getAttribute("position");
  const uvs = geometry.getAttribute("uv");
  if (!bounds || !positions || !uvs) return geometry;
  const spanX = Math.max(bounds.max.x - bounds.min.x, 0.0001);
  const spanY = Math.max(bounds.max.y - bounds.min.y, 0.0001);
  for (let index = 0; index < positions.count; index++) {
    uvs.setXY(
      index,
      (positions.getX(index) - bounds.min.x) / spanX,
      (positions.getY(index) - bounds.min.y) / spanY,
    );
  }
  uvs.needsUpdate = true;
  return geometry;
}

/**
 * The currently edited 2D room is authoritative. A normal 2D room has no
 * polygon vertices and must stay rectangular rather than inheriting an older
 * L-shaped starter-layout template.
 */
export function activeThreeDRoomGeometry(
  roomOverride: RoomData | undefined,
  sceneRoomShape: InteractiveRoomScene["roomShape"] | undefined,
) {
  if (roomOverride) {
    if (roomOverride.openWallPath) return null;
    return roomOverride.vertices?.length ? { vertices: roomOverride.vertices } : null;
  }
  return sceneRoomShape?.geometryTemplate ?? null;
}

function disposeObject(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  const disposeMaterial = (material: THREE.Material) => {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture && !isCachedApplianceFrontTexture(value)) textures.add(value);
    }
    material.dispose();
  };
  const sharedRaisedPanelResource = (resource: { userData?: { sharedRaisedPanelBevel?: boolean } } | null | undefined) =>
    resource?.userData?.sharedRaisedPanelBevel === true;
  root.traverse((child) => {
    // The renderer outlives every rebuild, so a discarded light's shadow map is
    // not freed by a lost context any more. Release it with the light itself.
    const lightShadow = (child as { shadow?: THREE.LightShadow }).shadow;
    const shadowMap = lightShadow?.map;
    if (lightShadow && shadowMap) {
      shadowMap.depthTexture?.dispose();
      shadowMap.dispose();
      lightShadow.map = null;
    }
    const mesh = child as THREE.Mesh;
    if (mesh.geometry && !sharedRaisedPanelResource(mesh.geometry)) mesh.geometry.dispose?.();
    const material = mesh.material;
    if (Array.isArray(material)) material.forEach((entry) => { if (!sharedRaisedPanelResource(entry)) disposeMaterial(entry); });
    else if (material && !sharedRaisedPanelResource(material)) disposeMaterial(material);
  });
  textures.forEach((texture) => texture.dispose());
}

export function resolvedThreeDFaceLayout(input: {
  masterCode?: string | null;
  placementType?: string | null;
  width?: unknown;
  description?: string | null;
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
  openingType?: string | null;
  graphicType?: string | null;
  customProfile?: string | null;
  cornerType?: string | null;
  facePattern?: "slats" | "criss-cross" | "lattice" | "open" | null;
  drawerLayout?: string | null;
  doorHeight?: number | null;
  drawerHeight?: number | null;
}) {
  const hasProvidedFaceDescription = /\b(?:door|drawer|opening)\b/i.test(input.description ?? "");
  const isExactStandardBase = standardBaseFaceReference(input.masterCode) != null;
  const descriptionFaceCounts = resolveDoorDrawerCounts({
    masterCode: input.masterCode ?? undefined,
    description: input.description ?? null,
    placementType: input.placementType ?? null,
    width: typeof input.width === "number" || typeof input.width === "string" ? input.width : null,
    numberOfDoors: input.numberOfDoors ?? null,
    numberOfDrawers: input.numberOfDrawers ?? null,
    openingType: input.openingType ?? null,
    graphicType: input.graphicType ?? input.customProfile ?? null,
    cornerType: input.cornerType ?? null,
    facePattern: input.facePattern ?? null,
    drawerLayout: input.drawerLayout ?? null,
    doorHeight: input.doorHeight ?? null,
    drawerHeight: input.drawerHeight ?? null,
  });
  // A description that names doors, drawers, or openings is authoritative.
  // A generic label such as "Base Cabinet" has no face facts, so retain its
  // explicit Cabinet Config counts instead of discarding them. When neither
  // source specifies a count, use the shared 21-inch standard-face rule.
  const configuredFaceCounts = isExactStandardBase
    ? descriptionFaceCounts
    : hasProvidedFaceDescription
    ? descriptionFaceCounts
    : {
      doors: input.numberOfDoors == null
        ? standardDoorCountForFaceWidth(typeof input.width === "number" || typeof input.width === "string" ? input.width : null)
        : Math.max(0, input.numberOfDoors),
      drawers: Math.max(0, input.numberOfDrawers ?? 0),
    };
  if (isWd18CountertopDrawerCabinet({ masterCode: input.masterCode, placement: input.placementType })) {
    return { hasConfiguredOpening: false, doorCount: 1, drawerCount: 2 };
  }
  // A stored count of one door on a standard 24" cabinet is drawn as two doors
  // even when the description never says "door", so each door gets a pull.
  const correctedFace = correctTwentyFourSingleDoor({
    masterCode: input.masterCode,
    description: input.description,
    width: typeof input.width === "number" || typeof input.width === "string" ? input.width : null,
    graphicType: input.graphicType ?? input.customProfile,
    cornerType: input.cornerType,
    facePattern: input.facePattern,
    openingType: input.openingType,
  }, {
    doors: configuredFaceCounts.doors,
    drawers: configuredFaceCounts.drawers,
  });
  const openingType = resolvedMicrowaveBaseOpeningType(input) ?? input.openingType;
  return {
    hasConfiguredOpening: Boolean(openingType && openingType !== "none"),
    doorCount: correctedFace.doors,
    drawerCount: correctedFace.drawers,
  };
}

export function resolvedThreeDSpecialtyProfile(sku: Pick<SceneSku, "graphicType" | "customProfile" | "facePattern" | "cornerType" | "cornerGeometryKind" | "masterCode" | "description" | "subCategory">) {
  const graphic = `${sku.graphicType ?? ""} ${sku.customProfile ?? ""}`.toLowerCase();
  // Honour Cabinet Config `curved-open-shelf` (BES12) before any "base end
  // cabinet" text can route it to the BA/BEC angled-end mesh.
  if (isCurvedOpenShelfCabinet(sku)) return { kind: "curved-open-shelf" as const, pattern: null };
  // BA-24 / BEC24 / BAC24 is a quarter-octagon end cabinet. Its mesh is real
  // geometry, not the retired square box and not the generic end-return diamond.
  if (isBaseAngleEndCabinet(sku)) return { kind: "base-angle-end" as const, pattern: null };
  if (cabinetDrawingType({
    masterCode: sku.masterCode,
    description: sku.description,
    graphicType: sku.graphicType ?? sku.customProfile ?? null,
  }) === "range-hood-front") return { kind: "range-hood-front" as const, pattern: null };
  if (/^(?:ada[-_])?fsb[-_]?\d/i.test(sku.masterCode) || /farm(?:house|er)?'?s?\s+sink|apron[-\s]?front/i.test(sku.description ?? "")) return { kind: "farmhouse-sink" as const, pattern: null };
  // WAC1230/WAC1236/WAC1242 and AW aliases are one angled wall-END family.
  // They are not room-corner cabinets and they do not share the BA-24
  // quarter-octagon. The triangle's hypotenuse is the room-facing door.
  if (isAngledWallProfile(sku)) return { kind: "wall-angle-end" as const, pattern: null };
  if (/corner-drawer-base/.test(graphic) || /^cdb[-_]?\d/.test(sku.masterCode) || /corner drawer base/i.test(sku.description ?? "")) return { kind: "corner-drawer" as const, pattern: null };
  if (sku.cornerGeometryKind === "base-end" || /end-angle|base_end_angle|end-return|base_end_return/.test(graphic) || /^(?:bec|ba)[-_]?\d/i.test(sku.masterCode) || /base end (?:corner|cabinet|return)/i.test(sku.description ?? "")) return { kind: "end-return" as const, pattern: null };
  if (sku.cornerGeometryKind === "triangle" || sku.cornerType === "triangle" || /^(?:wtc|btc)[-_]?\d/i.test(sku.masterCode)) return { kind: "triangle-corner" as const, pattern: null };
  if (sku.cornerGeometryKind === "blind-corner" || sku.cornerType === "blind-corner" || /^(?:bbc|wbc|bbl|bbr|wbl|wbr)[-_]?\d/i.test(sku.masterCode)) return { kind: "blind-corner" as const, pattern: null };
  if (sku.cornerGeometryKind === "l-shape" || sku.cornerType === "l-shape" || /^(?:LSB?)[-_]?\d/i.test(sku.masterCode) || /lazy\s*susan/i.test(sku.description ?? "")) {
    return { kind: "l-corner" as const, pattern: null };
  }
  if (sku.cornerGeometryKind === "diagonal" || sku.cornerType === "diagonal" || /^wdc[-_]?\d/i.test(sku.masterCode) || /diagonal wall corner/i.test(sku.description ?? "")) {
    return { kind: "diagonal-corner" as const, pattern: null };
  }
  if (sku.facePattern) return { kind: "face-pattern" as const, pattern: sku.facePattern };
  // Plate racks hold plates on edge between vertical dividers; only wine and
  // lattice racks get the diamond bottle lattice. Matches the elevation, which
  // draws an unset rack pattern as slats.
  if (/\bplate\b/i.test(`${sku.masterCode} ${sku.description ?? ""}`)) return { kind: "face-pattern" as const, pattern: "slats" as const };
  if (/\b(?:wine|lattice)\b/i.test(`${sku.masterCode} ${sku.description ?? ""}`)) return { kind: "face-pattern" as const, pattern: "lattice" as const };
  return { kind: "standard" as const, pattern: null };
}

function isAngledWallProfile(sku: Pick<SceneSku, "graphicType" | "customProfile" | "masterCode" | "description">) {
  return isWallAngleEndCabinet(sku);
}

/**
 * A 45-degree mitered filler is not a rectangular filler merely rotated on the
 * plan. Its visible width terminates on a diagonal cut at the continuous-wall
 * vertex, while the rear remains full depth for a practical install piece.
 */
export function miteredFillerPrismGeometry(
  width: number,
  height: number,
  depth: number,
  miteredEnd: "start" | "end",
): THREE.BufferGeometry {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const halfDepth = depth / 2;
  const cut = Math.min(width, depth);
  const startCut = miteredEnd === "start";
  const footprint: Array<[number, number]> = startCut
    ? [[-halfWidth + cut, halfDepth], [halfWidth, halfDepth], [halfWidth, -halfDepth], [-halfWidth, -halfDepth]]
    : [[-halfWidth, halfDepth], [halfWidth - cut, halfDepth], [halfWidth, -halfDepth], [-halfWidth, -halfDepth]];
  const vertices = [
    ...footprint.flatMap(([x, z]) => [x, -halfHeight, z]),
    ...footprint.flatMap(([x, z]) => [x, halfHeight, z]),
  ];
  const indices = [
    0, 2, 1, 0, 3, 2,
    4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4,
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 0, 4, 3, 4, 7,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

/** Extrudes the exact convex Plan footprint of a measured angled transition vertically. */
export function angledTransitionFillerPrismGeometry(
  footprint: Array<{ x: number; y: number }>,
  height: number,
): THREE.BufferGeometry {
  const points = footprint.length >= 3 ? footprint : [{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: 0, y: 0.1 }];
  const halfHeight = height / 2;
  const count = points.length;
  const vertices = [
    ...points.flatMap((point) => [point.x, -halfHeight, point.y]),
    ...points.flatMap((point) => [point.x, halfHeight, point.y]),
  ];
  const indices: number[] = [];
  for (let index = 1; index < count - 1; index += 1) {
    indices.push(0, index + 1, index);
    indices.push(count, count + index, count + index + 1);
  }
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    indices.push(index, next, count + next, index, count + next, count + index);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

/** Converts world-plan inches into one cabinet group's local Three.js X/Z frame. */
export function angledTransitionLocalFootprint(
  footprint: Array<{ x: number; y: number }>,
  transform: { x: number; z: number; rotation: number },
): Array<{ x: number; y: number }> {
  const cosine = Math.cos(transform.rotation);
  const sine = Math.sin(transform.rotation);
  return footprint.map((point) => {
    const dx = point.x - transform.x;
    const dz = point.y - transform.z;
    return {
      x: (cosine * dx - sine * dz) * INCH,
      y: (sine * dx + cosine * dz) * INCH,
    };
  });
}

/**
 * One fixed shelf board for a wall open shelf. The board fills the inside width
 * and depth of the carcass. Its front edge is straight, and the front corner on
 * the exposed run end carries a radius — the wall-end form in the source
 * drawing is a solid shelf with a rounded front corner, not a bowed centre.
 *
 * `roundedCorner` is -1 for the viewer's left end, +1 for the right end,
 * "both" for the OE open-end-shelf line art (rounded front corners), and
 * null when both ends butt a neighbour (a mid-run open shelf keeps two square
 * corners). The board is centred on its own thickness so the caller positions it
 * by shelf centre.
 */
export function openShelfBoardGeometry(
  width: number,
  depth: number,
  thickness: number,
  roundedCorner: -1 | 1 | "both" | null,
  radiusIn: number,
) {
  if (roundedCorner == null) return new THREE.BoxGeometry(width, thickness, depth);
  const halfWidth = Math.max(0.02, width / 2);
  const halfDepth = Math.max(0.02, depth / 2);
  const radius = Math.max(0.01, Math.min(radiusIn * INCH, halfWidth * 0.9, halfDepth * 0.9));
  const shape = new THREE.Shape();
  // Trace the plan outline counter-clockwise, starting at the wall side.
  shape.moveTo(-halfWidth, -halfDepth);
  if (roundedCorner === "both") {
    shape.lineTo(halfWidth, -halfDepth);
    shape.lineTo(halfWidth, halfDepth - radius);
    shape.quadraticCurveTo(halfWidth, halfDepth, halfWidth - radius, halfDepth);
    shape.lineTo(-halfWidth + radius, halfDepth);
    shape.quadraticCurveTo(-halfWidth, halfDepth, -halfWidth, halfDepth - radius);
  } else if (roundedCorner > 0) {
    shape.lineTo(halfWidth, -halfDepth);
    shape.lineTo(halfWidth, halfDepth - radius);
    shape.quadraticCurveTo(halfWidth, halfDepth, halfWidth - radius, halfDepth);
    shape.lineTo(-halfWidth, halfDepth);
  } else {
    shape.lineTo(halfWidth, -halfDepth);
    shape.lineTo(halfWidth, halfDepth);
    shape.lineTo(-halfWidth + radius, halfDepth);
    shape.quadraticCurveTo(-halfWidth, halfDepth, -halfWidth, halfDepth - radius);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1, curveSegments: 12 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -thickness / 2, 0);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Plan outline for a base end open shelf: a rectangle with a true quarter-round
 * on the exposed front corner. Unlike wall-end shelves, the radius may equal
 * the cabinet width, so BES12's 12" × 24" plan is a 12" straight run plus a
 * 12" quarter circle.
 */
export function curvedOpenEndShelfBoardGeometry(
  width: number,
  depth: number,
  thickness: number,
  exposedHand: -1 | 1,
  radiusIn: number,
) {
  const halfWidth = Math.max(0.02, width / 2);
  const halfDepth = Math.max(0.02, depth / 2);
  const radius = Math.max(0.01, Math.min(radiusIn * INCH, width, depth));
  const shape = new THREE.Shape();
  // Shape Y becomes local -Z after rotateX(-π/2), and local +Z is the
  // cabinet front (the same side as frontGroup / the room). Put the
  // quarter-round on that front exposed corner so the shelves sweep into
  // the room, not back toward the wall.
  if (exposedHand > 0) {
    const cx = halfWidth - radius;
    const cz = -halfDepth + radius;
    shape.moveTo(-halfWidth, halfDepth);
    shape.lineTo(halfWidth, halfDepth);
    shape.lineTo(halfWidth, cz);
    shape.absarc(cx, cz, radius, 0, -Math.PI / 2, true);
    shape.lineTo(-halfWidth, -halfDepth);
  } else {
    const cx = -halfWidth + radius;
    const cz = -halfDepth + radius;
    shape.moveTo(halfWidth, halfDepth);
    shape.lineTo(-halfWidth, halfDepth);
    shape.lineTo(-halfWidth, cz);
    shape.absarc(cx, cz, radius, Math.PI, -Math.PI / 2, false);
    shape.lineTo(halfWidth, -halfDepth);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1, curveSegments: 24 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -thickness / 2, 0);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * @deprecated Kept for saved call sites. A wall-end shelf board is now
 * `openShelfBoardGeometry` with a radius on the exposed end corner.
 */
export function wallEndOpenShelfBoardGeometry(
  width: number,
  depth: number,
  thickness: number,
  bowedFront = true,
) {
  return openShelfBoardGeometry(width, depth, thickness, bowedFront ? 1 : null, 2);
}

/** Manufacturer-photo-informed preview only. These shapes have NO published
 * box envelope, rail side clearance, fence section, or drilled-hole pitch.
 * Their 2022 SKU references and actual List prices live on the bay anchor;
 * this group's visual dimensions are deliberately never presented as specs. */
export function addMasterTracConceptStorage(root: THREE.Group, anchor: PlacedCabinet, room: RoomData, currentFixedTopIn?: number) {
  if (anchor.masterTracTowerRole === "fixed-bottom" && anchor.masterTracStorageItems) {
    for (const item of anchor.masterTracStorageItems) {
      if (item.kind === "shelf") continue; // Actual adjustable board rendered independently.
      if (item.kind === "rod") {
        const transform = existingCabinetTransform(anchor, room);
        const group = new THREE.Group();
        group.position.set(transform.x * INCH, 0, transform.z * INCH);
        group.rotation.y = transform.rotation;
        const material = new THREE.MeshStandardMaterial({ color: item.rodFinish === "Chrome" ? 0xa7a8aa : 0x747574, metalness: 0.7, roughness: 0.3 });
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * INCH, 0.42 * INCH, anchor.width * INCH, 12), material);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(0, item.elevationIn * INCH, 0);
        bar.userData = { masterTracRodIllustration: true, notInstallationGeometry: true };
        group.add(bar);
        for (const end of [-1, 1]) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * INCH, 0.55 * INCH, 0.12 * INCH, 12), material);
          cup.rotation.z = Math.PI / 2;
          cup.position.set(end * anchor.width / 2 * INCH, item.elevationIn * INCH, 0);
          cup.userData = { masterTracCupIllustration: true, notInstallationGeometry: true };
          group.add(cup);
        }
        root.add(group);
      } else if (item.kind === "shoe") {
        const transform = existingCabinetTransform(anchor, room);
        const group = new THREE.Group();
        group.position.set(transform.x * INCH, 0, transform.z * INCH);
        group.rotation.y = transform.rotation;
        const board = new THREE.Mesh(new THREE.BoxGeometry((anchor.width - 0.4) * INCH, 0.75 * INCH, (anchor.depth - 0.6) * INCH),
          new THREE.MeshStandardMaterial({ color: masterTracFinishColor(masterTracProduct(anchor.masterCode)?.finish ?? "Glacier White") }));
        board.position.y = (item.elevationIn + 0.375) * INCH;
        board.userData = { masterTracConceptComponent: "shoe-board-illustration", notInstallationGeometry: true };
        group.add(board);
        const fence = new THREE.Mesh(new THREE.BoxGeometry((anchor.width - 0.5) * INCH, 0.15 * INCH, 0.15 * INCH),
          new THREE.MeshStandardMaterial({ color: item.fenceFinish === "Chrome" ? "#95938e" : "#74736f", metalness: 0.58 }));
        fence.position.set(0, item.elevationIn * INCH, anchor.depth * 0.45 * INCH);
        fence.userData = { masterTracConceptComponent: "shoe-fence-illustration", notInstallationGeometry: true };
        group.add(fence);
        root.add(group);
      } else {
        const storage = { kind: "drawers" as const, count: 1, drawerSize: item.drawerSize, frontStyle: item.frontStyle, skuReferences: [] };
        addMasterTracConceptStorage(root, { ...anchor, masterTracStorageItems: undefined, masterTracConceptStorage: storage,
          mountBottom: item.elevationIn - 1.25 }, room, currentFixedTopIn);
      }
    }
    return;
  }
  const storage = anchor.masterTracConceptStorage;
  if (!storage || anchor.masterTracTowerRole !== "fixed-bottom") return;
  const transform = existingCabinetTransform(anchor, room);
  const group = new THREE.Group();
  group.position.set(transform.x * INCH, 0, transform.z * INCH);
  group.rotation.y = transform.rotation;
  group.userData.masterTracIllustration = { kind: storage.kind, skuReferences: storage.skuReferences, notInstallationGeometry: true };
  const span = anchor.width * INCH;
  const depth = anchor.depth * INCH;
  const bottom = anchor.mountBottom ?? 6;
  const frontZ = depth / 2 + 0.045 * INCH;
  const boardFinish = masterTracProduct(anchor.masterCode)?.finish ?? "Glacier White";
  const colored = new THREE.MeshStandardMaterial({ color: masterTracFinishColor(boardFinish), roughness: 0.78 });
  const maple = new THREE.MeshStandardMaterial({ color: "#c9a77b", roughness: 0.79 });
  const metal = new THREE.MeshStandardMaterial({ color: storage.fenceFinish === "Matt Nickel" ? "#74736f" : "#95938e", metalness: 0.58, roughness: 0.37 });
  function part(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, component: string) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x * INCH, y * INCH, z * INCH);
    mesh.userData.masterTracConceptComponent = component;
    mesh.castShadow = false;
    if (component === "drawer-front-illustration" || component === "shoe-board-illustration") {
      const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: "#68635d", transparent: true, opacity: 0.8 }));
      outline.userData.masterTracConceptOutline = true;
      mesh.add(outline);
    }
    group.add(mesh);
    return mesh;
  }
  if (storage.kind === "drawers") {
    const small = storage.drawerSize !== "large";
    const faceH = small ? 5 : 10; // Nominal catalog family; not an actual envelope.
    const gap = small ? 7 : 12; // Visual spacing only; rail hole pitch is unpublished.
    for (let i = 0; i < storage.count; i++) {
      const faceY = bottom + 1.25 + faceH / 2 + i * gap;
      part(new THREE.BoxGeometry(span - 0.5 * INCH, faceH * INCH, 0.45 * INCH), colored, 0, faceY, frontZ / INCH, "drawer-front-illustration");
      part(new THREE.BoxGeometry(span - 1.6 * INCH, 0.28 * INCH, depth * 0.72), maple, 0, faceY - faceH / 2 + 0.2, -0.35, "drawer-tray-bottom-illustration");
      for (const edge of [-1, 1]) part(new THREE.BoxGeometry(0.33 * INCH, (faceH - 0.9) * INCH, depth * 0.72), maple, edge * (anchor.width / 2 - 0.9), faceY - 0.3, -0.35, "drawer-tray-side-illustration");
      part(new THREE.BoxGeometry(Math.min(4.5, anchor.width / 4) * INCH, 0.16 * INCH, 0.2 * INCH), metal, 0, faceY, frontZ / INCH + 0.33, "drawer-pull-illustration");
    }
  } else if (storage.kind === "shoe") {
    const tilt = 11 * Math.PI / 180; // Preview inclination only, NOT a drilling instruction.
    // Manual p. 38 references hole 6/8 BELOW the fixed top shelf; absolute
    // pitch is unpublished. Use only a visually plausible, labeled offset.
    for (let i = 0; i < storage.count; i++) {
      const shelfY = (currentFixedTopIn ?? storage.fixedTopIn ?? 60) - 10 - i * 12;
      const shelf = part(new THREE.BoxGeometry(span, 0.75 * INCH, depth * 0.97), colored, 0, shelfY, 0, "shoe-board-illustration");
      shelf.rotation.x = tilt;
      const frontHeight = shelfY - Math.sin(tilt) * anchor.depth * 0.485;
      part(new THREE.BoxGeometry(span - 0.4 * INCH, 0.14 * INCH, 0.14 * INCH), metal, 0, frontHeight + 0.65, anchor.depth * 0.47, "shoe-fence-illustration");
    }
  }
  applyThreeDPlacementIdentity(group, { uid: anchor.uid, masterCode: anchor.masterCode, description: `${storage.kind === "shoe" ? "Shoe organizer" : "Drawers"} · illustrative 3D, confirm manufacturer fit`, distributorSkuId: null });
  root.add(group);
}

const AUDIT_FRONT_EXCLUDED = ["plateRackFaceFrame", "farmhouseApronFront", "selectionOnly", "rangeHoodFrontLowerFascia", "decorativeEndPanel"] as const;

/**
 * Put an audit-builder front where a Designer front box was: same size, same
 * pose, the audit slab's front face on the Designer slab's front face, so pulls
 * and the carcass stay where they are. The audit sample texture arrives later;
 * the front is then rebuilt with it.
 */
function placeAuditFront(
  parent: THREE.Object3D,
  source: THREE.Mesh,
  build: (texture: THREE.Texture | null) => THREE.Group,
  pose: (group: THREE.Group) => void,
  front: AuditBuilderFront,
  onTexture: () => void,
) {
  const userData = { ...source.userData, auditBuilderFront: true, auditBuilderSource: front.source };
  const make = (texture: THREE.Texture | null) => {
    const group = build(texture);
    // A wood photo face gets the same light handling the Designer's own photo faces and
    // side panels get (tone mapping off, WOOD_PHOTO_LIGHT_GAIN), so a door and its sides
    // match. A solid painted face has no map and is left alone.
    if (texture) {
      const seen = new Set<THREE.Material>();
      group.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          const standard = material as THREE.MeshStandardMaterial;
          if (standard.map && !seen.has(standard)) {
            seen.add(standard);
            applyWoodDoorPhotoFidelity(standard);
          }
        }
      });
    }
    pose(group);
    group.userData = { ...group.userData, ...userData };
    group.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.isMesh) { mesh.castShadow = false; mesh.receiveShadow = false; }
    });
    return group;
  };
  // The audit sample is a small tile that each piece samples a window of; plain repeat
  // shows a hard seam wherever a window crosses the tile edge. Mirrored repeat is
  // continuous across it, so no streak or block edge appears inside a piece.
  const mirrored = (texture: THREE.Texture | null) => {
    if (texture && texture.wrapS === THREE.RepeatWrapping && texture.wrapT === THREE.RepeatWrapping) {
      texture.wrapS = THREE.MirroredRepeatWrapping;
      texture.wrapT = THREE.MirroredRepeatWrapping;
      texture.needsUpdate = true;
    }
    return texture;
  };
  let current = make(mirrored(cachedAuditSampleTexture(front.samplePhotoUrl, (texture) => {
    if (!current.parent) return;
    mirrored(texture);
    const next = make(texture);
    current.parent.add(next);
    current.parent.remove(current);
    current = next;
    onTexture();
  })));
  const index = parent.children.indexOf(source);
  parent.remove(source);
  parent.add(current);
  // Keep child order stable so pulls and fronts keep their draw order.
  if (index >= 0) {
    parent.children.splice(parent.children.indexOf(current), 1);
    parent.children.splice(index, 0, current);
  }
  source.geometry.dispose();
}

/** Every door and drawer front box of a score-10 door becomes the audit builder's front. */
export function replaceFrontsWithAuditBuilder(frontGroup: THREE.Group, front: AuditBuilderFront, glassSku: boolean, onTexture: () => void) {
  const sources = frontGroup.children.filter((node): node is THREE.Mesh => {
    const mesh = node as THREE.Mesh;
    return Boolean(mesh.isMesh && mesh.userData?.cabinetFront && mesh.geometry?.type === "BoxGeometry"
      && !AUDIT_FRONT_EXCLUDED.some((key) => mesh.userData?.[key]));
  });
  for (const mesh of sources) {
    const box = (mesh.geometry as THREE.BoxGeometry).parameters;
    const widthFt = box.width * Math.abs(mesh.scale.x);
    const heightFt = box.height * Math.abs(mesh.scale.y);
    const depthFt = box.depth * Math.abs(mesh.scale.z);
    const role: AuditDoorRole = mesh.userData?.cabinetDrawerFront ? "drawer" : "door";
    const glass = role === "door" && (glassSku || mesh.userData?.glassCabinetDoor === true);
    placeAuditFront(frontGroup, mesh, (texture) => buildAuditFront(front, texture, {
      widthIn: widthFt * 12,
      heightIn: heightFt * 12,
      role,
      glass,
    }), (group) => {
      const thicknessFt = 0.75 / 12;
      const offset = new THREE.Vector3(0, 0, depthFt / 2 - thicknessFt / 2).applyQuaternion(mesh.quaternion);
      group.position.copy(mesh.position).add(offset);
      group.quaternion.copy(mesh.quaternion);
    }, front, onTexture);
  }
}

/**
 * A finished end panel of a score-10 door: the audit builder at the panel's own
 * size, turned to face out of the cabinet side, its slab's outer face on the
 * Designer board's outer face. A rotated board keeps the Designer skin.
 */
export function auditBuilderEndPanel(frontGroup: THREE.Group, panel: THREE.Mesh, side: -1 | 1, front: AuditBuilderFront, onTexture: () => void) {
  if (Math.abs(panel.rotation.y) > 1e-9 || panel.geometry?.type !== "BoxGeometry") return;
  const box = (panel.geometry as THREE.BoxGeometry).parameters;
  const facesSide = box.width <= box.depth;
  const widthFt = facesSide ? box.depth : box.width;
  const thinFt = facesSide ? box.width : box.depth;
  const normal = facesSide ? side : (panel.position.z >= 0 ? 1 : -1);
  const thicknessFt = 0.75 / 12;
  // A finished end is one clean flat slab in the door's finish: no rail and stile boxes
  // standing proud of it, which read as ledges and stray lines from the side.
  const flatEnd: AuditBuilderFront = { ...front, kindOverride: "flat" };
  placeAuditFront(frontGroup, panel, (texture) => buildAuditFront(flatEnd, texture, {
    widthIn: widthFt * 12,
    heightIn: box.height * 12,
    role: "panel",
  }), (group) => {
    group.position.copy(panel.position);
    if (facesSide) {
      group.rotation.y = normal * Math.PI / 2;
      group.position.x += normal * (thinFt / 2 - thicknessFt / 2);
    } else {
      group.rotation.y = normal === 1 ? 0 : Math.PI;
      group.position.z += normal * (thinFt / 2 - thicknessFt / 2);
    }
  }, front, onTexture);
}

export function addCabinet(
  root: THREE.Group,
  sku: SceneSku,
  wallKey: string | null,
  cursor: Record<string, number>,
  roomWidth: number,
  roomDepth: number,
  color: string,
  counterColor: string,
  doorProfile?: ThreeDDoorProfile,
  transform?: { x: number; z: number; rotation: number; bottom?: number },
  doorSampleUrl?: string | null,
  onDoorTextureState?: (state: "loading" | "loaded" | "failed") => void,
  surfaceTextures?: { countertop?: THREE.Texture | null; suppressCountertop?: boolean; suppressFittedFillerToeKick?: boolean; suppressContinuousBaseToeKick?: boolean; suppressFarmhouseSinkPlaceholder?: boolean; selectedToeKick?: boolean; hardwareStyleId?: HardwareStyleId; hardwareAccent?: string; hardwareFinish?: string | null; pullBlocked?: boolean; drawerSampleUrl?: string | null; faceSourceKind?: FaceSourceKind; faceCrop?: DlcFaceCrop | null; maxAnisotropy?: number },
) {
  // A microwave base with a blank openingType is still an open shelf over a
  // bottom drawer (BMC-27's face). Fill that in so every later layout check
  // sees the same constructed opening as an authored `openingType: "top"`.
  if (isMicrowaveBaseCabinet(sku) && (!sku.openingType || sku.openingType === "none")) {
    sku = { ...sku, openingType: "top" };
  }
  // DLC_FR26 styles: every exposed side, end panel, skin and carcass surface uses the door finish
  // colour (never the door photo with its frame lines). Only Hickory Shaker and the US Cabinet
  // Depot frameless lines get separate skins, and they do not go through this path.
  const dlcDoorFinish = surfaceTextures?.faceCrop?.solidColor ?? null;
  if (dlcDoorFinish) color = dlcDoorFinish;
  // A door whose approved render scored 10: every front is the audit builder's
  // (see replaceFrontsWithAuditBuilder below). Null for every other door.
  const auditFront = doorProfile?.auditBuilder ?? null;
  // Painted / HDF / MDF finishes render solid in the resolved door color: no door
  // photo, no grain tile, and no per-piece wood grain. Stained wood keeps its grain.
  // The flag comes from the door style (`shared/paintedFinish.ts`); the renderer
  // never guesses paint from a color.
  const paintedFinish = doorProfile?.paintedFinish === true;
  // Only a positive paint classification drops the door photograph. A shaker
  // crop often carries a solid hex and no grain file even for a wood tone such
  // as Warm Toffee. That crop must not flatten the photo.
  const renderSolidFace = paintedFinish;
  // Wood grain tile set (approved in the door style editor, browser draft only): each front gets a tile
  // picked deterministically from its uid, with flip + small UV offset. No set → the single door photo.
  const woodGrainTile = renderSolidFace ? null : woodGrainTileForFront(doorProfile?.styleId ?? null, sku.placementUid ?? `${sku.masterCode}@${transform?.x ?? 0},${transform?.z ?? 0}`, undefined, { horizontal: doorProfile?.grainDirection === "horizontal" });
  if (woodGrainTile) doorSampleUrl = woodGrainTile.url;
  if (renderSolidFace) doorSampleUrl = null;
  // A score-10 door whose Featured color choice is a confirmed hex is one solid color
  // (auditBuilderFrontFor gave it no photo). Its case sides, toe kick, skins and finished
  // ends take that same solid instead of the old dark door photo.
  if (auditFront && !auditFront.samplePhotoUrl) {
    doorSampleUrl = null;
    color = auditFront.finishHex;
  }
  const placement = (sku.placementType ?? "base").toLowerCase();
  const isKneeDrawer = isKneeDrawerItem(sku);
  const isWall = placement === "wall";
  const isTall = placement === "tall";
  const isBaseCabinet = placement === "base";
  const isPlacedAppliance = placement === "appliance";
  const isCountertopOpeningAppliance = isPlacedAppliance && sku.applianceRole === "countertop-opening";
  const isRefrigeratorAppliance = isPlacedAppliance && /FRIDGE/i.test(sku.masterCode);
  const isPanelReadyAppliance = /panel[-\s]?ready|integrated appliance/i.test(sku.description ?? "");
  const isFloorDishwasher = placement === "appliance" && /(?:^|[-_])DW(?:[-_]|\d|$)|dishwasher/i.test(`${sku.masterCode} ${sku.description ?? ""}`);
  const isPlacedHood = placement === "appliance" && /HOOD/i.test(sku.masterCode);
  const rangeOrStoveCode = /^(?:RANGE|RNG|STOVE|STV)[\s_-]*(?:\d+)?$/i.test(sku.masterCode);
  const nonRangeApplianceCode = /^(?:FRIDGE|HOOD|DW|DISHWASHER|WINE|MW|MICROWAVE|OVEN)[\s_-]*/i.test(sku.masterCode);
  const rangeOrStoveDescription = /\b(?:freestanding\s+)?(?:range|stove)\b/i.test(sku.description ?? "")
    && !nonRangeApplianceCode
    // A range TOP or a range BASE is not a freestanding range: both are cabinet
    // products, and the range-top wording must never draw a range chassis.
    && !/\brange\s*top\b|\brange\s*base\b|\bcooktop\b/i.test(sku.description ?? "")
    && !/\b(?:wall|built[-\s]?in|single|double)\s+oven\b/i.test(sku.description ?? "");
  const isFreestandingRange = placement === "appliance" && !isCountertopOpeningAppliance && !isPlacedHood && (rangeOrStoveCode || rangeOrStoveDescription);
  const rangeAppearance = isFreestandingRange ? rangeVisualAppearance(sku) : null;
  const isFarmhouseSinkBase = placement === "base" && (/^(?:ada[-_])?fsb[-_]?\d/i.test(sku.masterCode) || /farm(?:house|er)?'?s?\s+sink|apron[-\s]?front/i.test(sku.description ?? ""));
  const isRefrigeratorEndPanel = /refrigerator[-\s]?end[-\s]?panel|refrigerator-end-panel|\brepv\b/i.test(`${sku.description ?? ""} ${sku.masterCode ?? ""} ${sku.customProfile ?? ""}`);
  const openShelfCode = `${sku.masterCode ?? ""}`.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  const kitchenCrestGenericShelfCount = kitchenCrestGenericOpenEndShelfCount(sku);
  const isOpenEndShelfWall = isOpenEndShelfWallCabinet(sku);
  const isWallOpenShelf = isWallOpenShelfCabinet(sku)
    || /^W(?:E)?OS\d{4}$/.test(openShelfCode)
    || kitchenCrestGenericShelfCount != null
    || isOpenEndShelfWall
    || /\bwall\s+(?:end\s+)?open\s+shelf\b|\bwall\s+end\s+shelf\b|\bopen\s+end\s+shelf\s+wall\b/i.test(`${sku.subCategory ?? ""} ${sku.description ?? ""}`);
  const isWallEndOpenShelf = isWallEndOpenShelfCode(openShelfCode)
    || /\bwall\s+end\s+(?:open\s+)?shelf\b/i.test(`${sku.subCategory ?? ""} ${sku.description ?? ""}`);
  // OE line art rounds both front corners of each shelf, even when the row
  // still carries a stale wall_0door graphic.
  const openEndShelfFrontCorners: "both" | null = isOpenEndShelfWall || kitchenCrestGenericShelfCount != null ? "both" : null;
  // The radiused shelf-front corner belongs on the exposed run end only. A
  // saved placement supplies its measured hand; a standalone wall-end shelf has
  // no neighbour to butt, so its end form faces the viewer's right.
  const openShelfRoundedCorner: -1 | 1 | null = !isWallEndOpenShelf
    ? null
    : sku.openShelfExposedHand === "left"
      ? -1
      : sku.openShelfExposedHand === "right"
        ? 1
        : sku.openShelfExposedHand === null
          ? null
          : 1;
  // A WOS/WEOS is a full-height wall cabinet with an open, curved-shelf
  // carcass. Only explicit FS/floating-shelf items use the thin-shelf path.
  const isCurvedOpenShelf = !isWallOpenShelf && isCurvedOpenShelfCabinet(sku);
  const curvedOpenShelfHand: -1 | 1 = sku.openShelfExposedHand === "left" ? -1 : 1;
  const isFloatingShelf = !isWallOpenShelf && !isCurvedOpenShelf && (/^FS[-_ ]?\d+(?:\.\d+)?$/i.test(sku.masterCode ?? "") || /floating\s*shelf/i.test(`${sku.description ?? ""} ${sku.masterCode ?? ""}`));
  const floatingShelfWidth = Number(/^FS[-_ ]?(\d+(?:\.\d+)?)$/i.exec(sku.masterCode ?? "")?.[1]);
  const widthIn = isFloatingShelf && Number.isFinite(floatingShelfWidth) && floatingShelfWidth > 0
    ? floatingShelfWidth
    : numberValue(sku.width, 24);
  const depthIn = isFloatingShelf ? WALL_DEPTH : numberValue(sku.depth, isWall ? WALL_DEPTH : BASE_DEPTH);
  // Base L-corners keep their actual 24-inch legs inside their square plan
  // envelope. That produces 24/33 for ERB33 and retains the existing 24/36
  // result for every 36-inch corner. Wall L-corners intentionally keep their
  // present 12/24 fixed ratio until their source audit is separately approved.
  const lCornerLegRatio = isWall
    ? 0.5
    : cornerLegRatioForPlaced({ width: widthIn, placement: "base" });
  const configuredHeightIn = isFloatingShelf ? 2.06 : numberValue(sku.height, isWall ? 30 : isTall ? 84 : 34.5);
  const resolvedHeightIn = isFreestandingRange
    ? Math.max(STD.RANGE_COOKING_SURFACE_HEIGHT, configuredHeightIn)
    : configuredHeightIn;
  const catalogMountBottom = isKneeDrawer
    ? Math.max(0, DESK_TOP_HEIGHT_IN - resolvedHeightIn)
    : sku.mountBottom != null
    ? numberValue(sku.mountBottom, 0)
    : (isWd18CountertopDrawerCabinet({ masterCode: sku.masterCode, placement })
      ? STD.COUNTERTOP_HEIGHT
      : isWall ? WALL_BOTTOM : isBaseCabinet ? THREE_D_TOE_KICK : 0);
  const requestedMountBottom = transform?.bottom ?? catalogMountBottom;
  // A cabinet that physically stands on the floor always has a recessed 4½in
  // kick. This includes tall cabinets and a wall profile deliberately dropped
  // to floor level; wall cabinets mounted above the floor are excluded.
  const isCounterHeightIslandWallCabinet = isWall && Boolean(sku.islandFace) && sku.islandCounterHeightWallCabinet === true;
  const hasFurnitureBaseMolding = isCounterHeightIslandWallCabinet && sku.islandWallCabinetBaseTreatment === "base-molding";
  const hasSelectedToeKickFinish = Boolean(surfaceTextures?.selectedToeKick)
    || (isCounterHeightIslandWallCabinet && !hasFurnitureBaseMolding);
  const isInstalledFillerPiece = Boolean(
    sku.fillerPieceGroupId &&
    sku.fillerPlacementMode &&
    Number.isFinite(Number(sku.fillerTotalWidth)) &&
    Number(sku.fillerTotalWidth) > 0,
  );
  const isBaseFillerPiece = isBaseCabinet && (
    isInstalledFillerPiece
    || /^(?:FILL|F\d{1,4})(?:[-_]|$)|\bfiller\b/i.test(`${sku.masterCode ?? ""} ${sku.description ?? ""}`)
  );
  const isAngledTransitionFiller = (sku.fillerTransitionKind === "angled-wedge" || sku.fillerTransitionKind === "front-miter-pair")
    && Array.isArray(sku.fillerTransitionFootprint)
    && sku.fillerTransitionFootprint.length >= 3;
  const isFrontMiterPair = isAngledTransitionFiller && sku.fillerTransitionKind === "front-miter-pair";
  const isMiteredWallFiller = (isWall || isBaseCabinet)
    && !isAngledTransitionFiller
    && sku.fillerMiterAngle === 45
    && (sku.fillerMiteredEnd === "start" || sku.fillerMiteredEnd === "end");
  const isFrontFlushFillerBoard = isFrontMiterPair || (!isAngledTransitionFiller && (isBaseFillerPiece || isMiteredWallFiller));
  // A base filler is a cabinet-face board, not a cabinet support. Its stored
  // catalog height includes the 4½-inch base toe kick so its top agrees with
  // the adjoining cabinet, but its visible board starts above that kick. This
  // applies equally to straight, split, and 45-degree miter filler pieces.
  const usesBaseFillerFaceElevation = isBaseFillerPiece && sku.fillerMatchesFullOwnerEnvelope !== true;
  // Refrigerator-side fillers are full-height architectural strips. They
  // follow the refrigerator from the finished floor to its top—never the
  // neighboring base's face elevation or toe-kick construction.
  const isFullOwnerEnvelopeFiller = isBaseFillerPiece && sku.fillerMatchesFullOwnerEnvelope === true;
  // A knee drawer is only the hanging drawer box. Classifying it as a floor
  // base would add a toe kick and a carcass through the knee space.
  const isFloorStandingCabinet = !isKneeDrawer
    && placement !== "appliance"
    && !isRefrigeratorEndPanel
    && !usesBaseFillerFaceElevation
    && !isFullOwnerEnvelopeFiller
    && (isBaseCabinet || isTall || isCounterHeightIslandWallCabinet
      || (isWall && requestedMountBottom <= 0.001));
  // The saved 2D base height is 34½ inches inclusive of the 4½-inch recessed
  // toe kick. Build only the upper carcass over that kick so every floor run
  // keeps its measured top while exposing the proper floor recess in 3D.
  const heightIn = usesBaseFillerFaceElevation
    ? Math.max(0.1, resolvedHeightIn - THREE_D_TOE_KICK)
    : isFloorStandingCabinet && !isCounterHeightIslandWallCabinet
    ? Math.max(0.1, resolvedHeightIn - THREE_D_TOE_KICK)
    : isFloorDishwasher
      ? 34.5
      : resolvedHeightIn;
  const key = wallKey === "left" ? "left" : wallKey === "right" ? "right" : wallKey === "front" ? "front" : "back";
  const along = cursor[key] ?? 3;
  // A 1½-inch countertop overhang belongs only at the exposed cabinet front.
  // It is not a gap in a cabinet run. In the suggestion/fallback scene this
  // cursor is the placement authority, so adding the historical 1½-inch step
  // here left every base appliance seam visibly open (for example DB18 beside
  // a 30-inch range) even though the Plan's snap rule correctly allows a flush
  // edge. Advance by the actual measured box width only.
  cursor[key] = along + widthIn;

  let x = along + widthIn / 2;
  let z = depthIn / 2;
  let rotation = 0;
  if (key === "front") { z = roomDepth - depthIn / 2; rotation = Math.PI; }
  if (key === "left") { x = depthIn / 2; z = along + widthIn / 2; rotation = Math.PI / 2; }
  if (key === "right") { x = roomWidth - depthIn / 2; z = along + widthIn / 2; rotation = -Math.PI / 2; }
  if (transform) ({ x, z, rotation } = transform);

	  // Cabinet dimensions always remain in the cabinet's own local frame:
	  // X is the face/run width and Z is the wall-to-front depth. The group rotation
	  // maps that frame onto left/right walls. Swapping width and depth here *and*
	  // then rotating the group double-swapped every non-square side-wall cabinet,
	  // so its 25½-inch countertop could appear beside the 24-inch-deep box instead
	  // of sitting on it.
	  const bodyWidth = widthIn * INCH;
	  const bodyDepth = depthIn * INCH;
  const bodyHeight = heightIn * INCH;
  // A base filler is a finished face above the shared run's toe-kick opening;
  // it must never manufacture a narrow toe-kick block of its own.
  const suppressInstalledFillerToeKick = usesBaseFillerFaceElevation
    || isFullOwnerEnvelopeFiller
    || Boolean(surfaceTextures?.suppressFittedFillerToeKick);
	  const installedFillerBoardDepth = Math.min(bodyDepth, 0.75 * INCH);
  const installedFillerFrontOffset = isFrontFlushFillerBoard ? bodyDepth / 2 - installedFillerBoardDepth / 2 : 0;
  const bottom = usesBaseFillerFaceElevation
    // Base cabinet catalog records can preserve either 0 or the historical
    // 4½-inch toe datum as mountBottom; in both cases their visible face begins
    // above the shared recessed kick. Match that physical face—not stock height.
    ? THREE_D_TOE_KICK
    : isFloorStandingCabinet && !isCounterHeightIslandWallCabinet
      ? THREE_D_TOE_KICK
      : requestedMountBottom;
  const countertopCenterY = (bottom + heightIn + 0.75) * INCH;
  const cabinet = new THREE.Group();
  const turnedSideways = isWall && sku.turnedSideways === true;
  // A turned bridge is built upright and then turned 90 degrees about its own
  // front normal (applied before the wall-facing turn), so it stands as wide as
  // the upright box is tall and as tall as it is wide.
  cabinet.position.set(x * INCH, (bottom + (turnedSideways ? widthIn : heightIn) / 2) * INCH, z * INCH);
  cabinet.rotation.order = "YXZ";
  cabinet.rotation.y = rotation;
  if (turnedSideways) cabinet.rotation.z = Math.PI / 2;
  cabinet.userData = {
    placedUid: sku.placementUid ?? null,
    distributorSkuId: sku.distributorSkuId,
    masterCode: sku.masterCode,
    label: sku.description ?? sku.masterCode,
    cornerGeometryKind: sku.cornerGeometryKind ?? "standard",
    ...(isFloorStandingCabinet ? { floorStandingCabinet: true, toeKickHeightIn: THREE_D_TOE_KICK, islandWallCabinetBaseTreatment: isCounterHeightIslandWallCabinet ? (hasFurnitureBaseMolding ? "base-molding" : "toe-kick") : null } : {}),
    ...(usesBaseFillerFaceElevation ? { baseFillerFace: true, fillerFaceBottomIn: bottom, fillerFaceHeightIn: heightIn } : {}),
    ...(isFullOwnerEnvelopeFiller ? { fullOwnerEnvelopeFiller: true, fillerFaceBottomIn: bottom, fillerFaceHeightIn: heightIn } : {}),
    ...(placement === "appliance" ? {
      catalogApplianceEnvelope: {
        widthIn,
        heightIn,
        depthIn,
        mountBottomIn: bottom,
        rotation,
      },
    } : {}),
    ...(isPlacedHood ? { wallMountedAppliance: true, noCabinetBacking: true } : {}),
  };
  // MasterTrac sells distinct ¾-inch board SKUs, not kitchen cabinet boxes.
  // The workbook supplies their physical dimensions; render only the verified
  // rectangular panel/shelf families and never invent a door, drawer, rod,
  // toe-kick, countertop, or attachment detail for an order-only SKU.
  const masterTrac = masterTracProduct(sku.masterCode);
  if (masterTrac?.placeable && masterTrac.shape) {
    const finish = new THREE.Color(masterTracFinishColor(masterTrac.finish));
    const boardMaterial = new THREE.MeshStandardMaterial({ color: finish, roughness: 0.77 });
    const edgeMaterial = new THREE.MeshStandardMaterial({ color: finish.clone().offsetHSL(0, 0, 0.06), roughness: 0.73 });
    cabinet.position.y = (requestedMountBottom + resolvedHeightIn / 2) * INCH;
    cabinet.userData.masterTracBoard = { sku: sku.masterCode, shape: masterTrac.shape, finish: masterTrac.finish, thicknessIn: masterTrac.thicknessIn, bottomIn: requestedMountBottom, ...(sku.masterTracShelfCut ? { cut: sku.masterTracShelfCut } : {}) };
    const board = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, resolvedHeightIn * INCH, bodyDepth), boardMaterial);
    board.castShadow = false;
    board.receiveShadow = false;
    board.userData.masterTracBoardSurface = true;
    const boardOutline = new THREE.LineSegments(
      new THREE.EdgesGeometry(board.geometry),
      new THREE.LineBasicMaterial({ color: "#655e55", transparent: true, opacity: 0.5 }),
    );
    boardOutline.userData.masterTracBoardOutline = true;
    board.add(boardOutline);
    cabinet.add(board);
    const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, resolvedHeightIn * INCH, 0.04 * INCH), edgeMaterial);
    frontEdge.position.z = bodyDepth / 2 + 0.02 * INCH;
    frontEdge.userData.masterTracEdgeBand = true;
    cabinet.add(frontEdge);
    applyThreeDPlacementIdentity(cabinet, { uid: sku.placementUid ?? null, masterCode: sku.masterCode, description: sku.description ?? null, distributorSkuId: sku.distributorSkuId });
    root.add(cabinet);
    return;
  }
  // FSB catalog rows can carry generic base metadata, so recognize their
  // code/description at scene construction as well as in profile resolution.
  const specialty = isFarmhouseSinkBase
    ? { kind: "farmhouse-sink" as const, pattern: null }
    : resolvedThreeDSpecialtyProfile(sku);
  const angledWallProfile = isAngledWallProfile(sku);
  // Wine/lattice racks are open-front boxes with real crossing slats (not a
  // solid box with a decal). Appliances such as a wine cooler never qualify.
  const isLatticeRack = specialty.kind === "face-pattern" && specialty.pattern === "lattice" && placement !== "appliance";

	  const cabinetPbr = threeDPhysicalSurfaceProfile("cabinet", Boolean(doorSampleUrl));
	  const hardwareSurface = catalogHardwareFinishSurface(surfaceTextures?.hardwareFinish);
	  // The old #c6b9a7 placeholder was a pale cream that leaked onto sides of
	  // every finish. Start from the active finish; the door photo replaces it
	  // once that image is readable (see exposedSideSolidHex).
	  const bodyMaterial = new THREE.MeshPhysicalMaterial(isRefrigeratorAppliance
	    ? refrigeratorBodyMaterialParams(sku.applianceFinish)
	    : { color, ...cabinetPbr });
  const structuralFinishMaterials: THREE.MeshStandardMaterial[] = isRefrigeratorAppliance ? [] : [bodyMaterial];
  const flatExposedFinishMaterials: THREE.MeshStandardMaterial[] = [];
  let applyPlainStructuralFinish: ((finishColor: string, sampleTexture?: THREE.Texture | null) => void) | null = null;
  const bodyMeshes: THREE.Mesh[] = [];
  if (isFloorStandingCabinet && !isCurvedOpenShelf) {
    const toeKickHeight = THREE_D_TOE_KICK * INCH;
    const toeKickMaterial = new THREE.MeshStandardMaterial({
      color: hasSelectedToeKickFinish ? color : "#211f1c",
      roughness: hasSelectedToeKickFinish ? 0.48 : 0.82,
      metalness: 0.01,
    });
    if (hasSelectedToeKickFinish) structuralFinishMaterials.push(toeKickMaterial);
    if (hasFurnitureBaseMolding) {
      const baseMolding = new THREE.Mesh(
        new THREE.BoxGeometry(bodyWidth + 0.02, toeKickHeight, Math.max(0.12, bodyDepth - 0.04)),
        toeKickMaterial,
      );
      baseMolding.position.set(0, -bodyHeight / 2 - toeKickHeight / 2, 0);
      baseMolding.userData = {
        islandWallCabinetBaseMolding: true,
        furnitureBaseFinish: true,
        floorStandingBaseTreatment: true,
        baseMoldingHeightIn: THREE_D_TOE_KICK,
        baseMoldingDepthIn: bodyDepth / INCH,
      };
      cabinet.add(baseMolding);
      bodyMeshes.push(baseMolding);
    } else {
    const lCornerKind = specialty.kind === "corner-drawer" || specialty.kind === "l-corner";
    if (lCornerKind) {
      // ERB/BER/LSB and corner-drawer bases have two exposed room-facing legs.
      // Build only two thin strips immediately behind those faces, not deep
      // carcass-leg blocks that extend into the corner or dishwasher opening.
      const lShape = lCornerCarcassParts(bodyWidth, bodyDepth, lCornerLegRatio);
      const exposedBackWidth = Math.max(0.12, bodyWidth - lShape.sideLeg.width - 0.06);
      const exposedBackX = bodyWidth / 2 - exposedBackWidth / 2;
      const exposedBackZ = lShape.backLeg.z + lShape.backLeg.depth / 2 + 0.03;
      const exposedSideLength = Math.max(0.12, lShape.sideLeg.depth - 0.06);
      const exposedSideX = lShape.sideLeg.x + lShape.sideLeg.width / 2 + 0.03;
      const exposedSideZ = lShape.sideLeg.z;
      const toeKickRecess = 3 * INCH;
      const toeKickThickness = 0.08;
      const backKickZ = exposedBackZ - toeKickRecess - toeKickThickness / 2;
      const sideKickX = exposedSideX - toeKickRecess - toeKickThickness / 2;
      const backKickOuterX = exposedBackX + exposedBackWidth / 2;
      const sideKickOuterZ = exposedSideZ + exposedSideLength / 2;
      // Extend each thin recessed leg only to the other leg's centreline. Their
      // thicknesses overlap in one small right-angle joint, so the toe kick is
      // continuous without the old 4-inch square block protruding into the
      // visible inside corner.
      const joinedBackWidth = Math.max(0.12, backKickOuterX - sideKickX);
      const joinedSideLength = Math.max(0.12, sideKickOuterZ - backKickZ);
      const exposedKicks = [
        {
          side: "back-leg" as const,
          geometry: new THREE.BoxGeometry(joinedBackWidth, toeKickHeight, toeKickThickness),
          x: sideKickX + joinedBackWidth / 2,
          z: backKickZ,
        },
        {
          side: "side-leg" as const,
          geometry: new THREE.BoxGeometry(toeKickThickness, toeKickHeight, joinedSideLength),
          x: sideKickX,
          z: backKickZ + joinedSideLength / 2,
        },
      ];
      for (const exposedKick of exposedKicks) {
        const legKick = new THREE.Mesh(exposedKick.geometry, toeKickMaterial);
        legKick.position.set(exposedKick.x, -bodyHeight / 2 - toeKickHeight / 2, exposedKick.z);
        legKick.userData = {
          baseToeKick: true,
          lCornerToeKick: true,
          floorStandingToeKick: true,
          lCornerExposedFaceToeKick: true,
          lCornerToeKickSide: exposedKick.side,
          toeKickHeightIn: THREE_D_TOE_KICK,
          toeKickRecessIn: 3,
          selectedToeKickFinishSkin: hasSelectedToeKickFinish,
          visibleToeKickFrontPlane: hasSelectedToeKickFinish,
          doesNotReplacePhysicalSupport: true,
        };
        cabinet.add(legKick);
        bodyMeshes.push(legKick);
      }
    } else if (specialty.kind === "base-angle-end") {
      const hand: BaseAngleEndHand = sku.swing === "left" ? "left" : "right";
      const { plan, toFeet } = baseAngleEndFeet(widthIn, depthIn, hand);
      const toeKick = new THREE.Mesh(
        quarterOctagonExtrusion(plan.toeKickVertices.map(toFeet), toeKickHeight),
        toeKickMaterial,
      );
      toeKick.position.y = -bodyHeight / 2 - toeKickHeight / 2;
      toeKick.userData = {
        baseToeKick: true,
        floorStandingToeKick: true,
        baseAngleEndToeKick: true,
        toeKickHeightIn: THREE_D_TOE_KICK,
        toeKickRecessIn: plan.toeRecessIn,
        quarterOctagon: true,
        selectedToeKickFinishSkin: hasSelectedToeKickFinish,
        visibleToeKickFrontPlane: hasSelectedToeKickFinish,
      };
      cabinet.add(toeKick);
      bodyMeshes.push(toeKick);
    } else if (specialty.kind === "end-return") {
      const attachedFronts = baseEndAttachedFrontLayout(bodyWidth, bodyDepth);
      const toeKickRecess = 3 * INCH;
      const toeKickThickness = 0.08;
      for (const face of attachedFronts.supportFaces) {
        const toeKick = new THREE.Mesh(
          new THREE.BoxGeometry(attachedFronts.sideLength, toeKickHeight, toeKickThickness),
          toeKickMaterial,
        );
        const normalX = Math.sin(face.rotation);
        const normalZ = Math.cos(face.rotation);
        // The decorative face belongs at the cabinet boundary; the 4½-inch
        // support begins three inches behind that boundary, not flush with it.
        toeKick.position.set(
          face.x - normalX * (toeKickRecess + 0.028 + toeKickThickness / 2),
          -bodyHeight / 2 - toeKickHeight / 2,
          face.z - normalZ * (toeKickRecess + 0.028 + toeKickThickness / 2),
        );
        toeKick.rotation.y = face.rotation;
        toeKick.userData = {
          baseToeKick: true,
          floorStandingToeKick: true,
          toeKickHeightIn: THREE_D_TOE_KICK,
          endReturnToeKick: true,
          nonCornerEndReturnToeKick: true,
          attachedEndFrontToeKick: face.side,
          toeKickFaceWidthIn: attachedFronts.sideLength / INCH,
          toeKickRecessIn: 3,
          selectedToeKickFinishSkin: hasSelectedToeKickFinish,
          visibleToeKickFrontPlane: hasSelectedToeKickFinish,
          doesNotReplacePhysicalSupport: true,
        };
        cabinet.add(toeKick);
        bodyMeshes.push(toeKick);
      }
    } else if (!suppressInstalledFillerToeKick && !surfaceTextures?.suppressContinuousBaseToeKick) {
      const sideThickness = Math.min(0.75 * INCH, Math.max(0.02, bodyWidth / 2));
      const toeKick = new THREE.Mesh(
		        new THREE.BoxGeometry(Math.max(0.02, bodyWidth - sideThickness * 2), toeKickHeight, isFrontFlushFillerBoard ? installedFillerBoardDepth : Math.max(0.12, bodyDepth - 0.25)),
	        toeKickMaterial,
	      );
      // Recess the toe-kick three inches from the cabinet face, matching the
      // shared 2D base-cabinet convention rather than drawing a floor-to-front box.
	      toeKick.position.set(
	        0,
	        -bodyHeight / 2 - toeKickHeight / 2,
		        isFrontFlushFillerBoard ? installedFillerFrontOffset - 3 * INCH : -0.125,
	      );
	      toeKick.userData = {
	        baseToeKick: true,
	        continuousRunOverlap: true,
        floorStandingToeKick: true,
        toeKickHeightIn: THREE_D_TOE_KICK,
	        toeKickRecessIn: 3,
		        ...(isFrontFlushFillerBoard ? { installedFillerToeKickRecessed: true, installedFillerVisibleDepthIn: installedFillerBoardDepth / INCH } : {}),
      };
      cabinet.add(toeKick);
      bodyMeshes.push(toeKick);
      addThreeDSidePanelsToFloor(cabinet, bodyMaterial, bodyMeshes, {
        bodyWidth,
        bodyDepth,
        bodyHeight,
        toeKickHeight,
        frontFlushBoard: isFrontFlushFillerBoard,
        boardDepth: installedFillerBoardDepth,
      });
      if (hasSelectedToeKickFinish && !isFrontFlushFillerBoard) {
        const finishSkinThickness = 0.035;
        const finishSkin = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.02, bodyWidth - Math.min(0.75 * INCH, bodyWidth / 2) * 2), toeKickHeight, finishSkinThickness),
          toeKickMaterial,
        );
        finishSkin.position.set(
          0,
          -bodyHeight / 2 - toeKickHeight / 2,
          bodyDepth / 2 - 3 * INCH + finishSkinThickness / 2 + 0.002,
        );
        finishSkin.userData = {
          selectedToeKickFinishSkin: true,
          floorStandingToeKick: true,
          toeKickHeightIn: THREE_D_TOE_KICK,
          toeKickRecessIn: 3,
          visibleToeKickFrontPlane: true,
          doesNotReplacePhysicalSupport: true,
        };
        cabinet.add(finishSkin);
        bodyMeshes.push(finishSkin);
      }
    } else if (!suppressInstalledFillerToeKick && surfaceTextures?.suppressContinuousBaseToeKick) {
      addThreeDSidePanelsToFloor(cabinet, bodyMaterial, bodyMeshes, {
        bodyWidth,
        bodyDepth,
        bodyHeight,
        toeKickHeight,
      });
    }
    }
  }
  if (isFloorDishwasher) {
    // A built-in dishwasher is a floor appliance inside a base opening: its
    // appliance face begins above the same 4½-inch recessed kick as adjacent
    // base cabinets, while its full catalog envelope remains authoritative.
    const toeKickHeight = THREE_D_TOE_KICK * INCH;
    const dishwasherKick = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.12, bodyWidth - 0.08), toeKickHeight, Math.max(0.12, bodyDepth - 0.25)),
      new THREE.MeshStandardMaterial({ color: "#302820", roughness: 0.78 }),
    );
    // Unlike a base carcass, a dishwasher's 34½-inch envelope already starts
    // at floor level, so its recessed support is positioned inside that full
    // appliance height and still spans exactly floor-to-4½ inches.
    dishwasherKick.position.set(0, -bodyHeight / 2 + toeKickHeight / 2, -0.125);
    dishwasherKick.userData = { dishwasherToeKick: true, toeKickHeightIn: THREE_D_TOE_KICK, floorApplianceSupport: true };
    cabinet.add(dishwasherKick);
    bodyMeshes.push(dishwasherKick);
  }
  if (specialty.kind === "corner-drawer" || specialty.kind === "l-corner") {
    const lShape = lCornerCarcassParts(bodyWidth, bodyDepth, lCornerLegRatio);
    for (const part of [lShape.backLeg, lShape.sideLeg]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(part.width, bodyHeight, part.depth), bodyMaterial);
      leg.position.set(part.x, 0, part.z);
      leg.userData = { specialtyProfile: specialty.kind, lCornerCarcass: true, selectedStyleSideSkin: true };
      cabinet.add(leg);
      bodyMeshes.push(leg);
      if (isFloorStandingCabinet && !hasFurnitureBaseMolding) {
        const recess = THREE_D_TOE_KICK_RECESS_IN * INCH;
        const exposedOnZ = part === lShape.backLeg;
        const dropWidth = exposedOnZ ? part.width : Math.max(0.04, part.width - recess);
        const dropDepth = exposedOnZ ? Math.max(0.04, part.depth - recess) : part.depth;
        const drop = new THREE.Mesh(new THREE.BoxGeometry(dropWidth, THREE_D_TOE_KICK * INCH, dropDepth), bodyMaterial);
        drop.position.set(
          part.x + (exposedOnZ ? 0 : -recess / 2),
          -bodyHeight / 2 - (THREE_D_TOE_KICK * INCH) / 2,
          part.z + (exposedOnZ ? -recess / 2 : 0),
        );
        drop.userData = { cabinetSideToFloor: true, lCornerSideToFloor: true, toeKickNotchIn: THREE_D_TOE_KICK_RECESS_IN };
        cabinet.add(drop);
        bodyMeshes.push(drop);
      }
    }
  } else if (specialty.kind === "end-return") {
    const diagram = baseEndAttachedFrontLayout(bodyWidth, bodyDepth);
    const clippedBody = new THREE.Mesh(baseEndDiagramGeometry(diagram.sideLength, bodyHeight), bodyMaterial);
    clippedBody.userData = {
      specialtyProfile: "end-return",
      nonCornerEndReturnBody: true,
      diagramDefinedRearApexBody: true,
      sideLengthIn: diagram.sideLength / INCH,
      rearApex: diagram.rearApex,
      exteriorApex: diagram.apex,
    };
    cabinet.add(clippedBody);
    bodyMeshes.push(clippedBody);
  } else if (specialty.kind === "base-angle-end") {
    const hand: BaseAngleEndHand = sku.swing === "left" ? "left" : "right";
    const { plan, toFeet } = baseAngleEndFeet(widthIn, depthIn, hand);
    const clippedBody = new THREE.Mesh(
      quarterOctagonExtrusion(plan.vertices.map(toFeet), bodyHeight),
      bodyMaterial,
    );
    clippedBody.userData = {
      specialtyProfile: "base-angle-end",
      baseAngleEndBody: true,
      quarterOctagon: true,
      sideIn: plan.sideIn,
      faceIn: plan.faceIn,
      doorPitchDegrees: plan.doorPitchDegrees,
      selectedStyleSideSkin: true,
    };
    cabinet.add(clippedBody);
    bodyMeshes.push(clippedBody);
  } else if (specialty.kind === "wall-angle-end") {
    const hand: WallAngleEndHand = sku.wallAngleEndHand === "left" ? "left" : "right";
    const { plan, toFeet } = wallAngleEndFeet(widthIn, depthIn, hand);
    const wedge = new THREE.Mesh(quarterOctagonExtrusion(plan.vertices.map(toFeet), bodyHeight), bodyMaterial);
    wedge.userData = {
      specialtyProfile: "angled-wall",
      angledWallWedge: true,
      wallAngleEndHand: hand,
      selectedStyleSideSkin: true,
    };
    cabinet.add(wedge);
    bodyMeshes.push(wedge);
  } else if (specialty.kind === "diagonal-corner") {
    const wedge = new THREE.Mesh(
      diagonalCornerWedgeGeometry(bodyWidth, bodyDepth, bodyHeight),
      bodyMaterial,
    );
    wedge.userData = { specialtyProfile: "diagonal-corner", diagonalCornerWedge: true, selectedStyleSideSkin: true };
    cabinet.add(wedge);
    bodyMeshes.push(wedge);
    // The extruded pentagon's two short return faces inherit directional light
    // differently from its door planes, which made one WDC side look gray or
    // like a different finish. Add flush finish skins on only those two exposed
    // returns and update them from the same selected finish/door-sample crop.
    const rightReturnMaterial = new THREE.MeshPhysicalMaterial({ color, ...cabinetPbr });
    const leftReturnMaterial = new THREE.MeshPhysicalMaterial({ color, ...cabinetPbr });
    flatExposedFinishMaterials.push(rightReturnMaterial, leftReturnMaterial);
    const rightReturn = new THREE.Mesh(new THREE.PlaneGeometry(bodyDepth / 2, bodyHeight), rightReturnMaterial);
    rightReturn.position.set(bodyWidth / 2 + 0.006, 0, -bodyDepth / 4);
    rightReturn.rotation.y = Math.PI / 2;
    rightReturn.userData = { diagonalCornerFinishedReturn: "right", selectedFinishSideSkin: true, selectedFinishStructuralSurface: true };
    cabinet.add(rightReturn);
    const leftReturn = new THREE.Mesh(new THREE.PlaneGeometry(bodyWidth / 2, bodyHeight), leftReturnMaterial);
    leftReturn.position.set(-bodyWidth / 4, 0, bodyDepth / 2 + 0.006);
    leftReturn.userData = { diagonalCornerFinishedReturn: "left", selectedFinishSideSkin: true, selectedFinishStructuralSurface: true };
    cabinet.add(leftReturn);
  } else if (specialty.kind === "triangle-corner") {
    const wedge = new THREE.Mesh(triangleCornerWedgeGeometry(bodyWidth, bodyDepth, bodyHeight), bodyMaterial);
    wedge.userData = { specialtyProfile: "triangle-corner", triangleCornerWedge: true, selectedStyleSideSkin: true };
    cabinet.add(wedge);
    bodyMeshes.push(wedge);
  } else if (isFreestandingRange) {
    // A range is a floor appliance, not a cabinet carcass. A dedicated chassis,
    // lower recess, and four feet keep the product front from reading as a box.
    // Its body must still occupy the exact approved 30-inch placement width:
    // shrinking the chassis created a visible gap beside an edge-snapped DB18
    // even though the plan, collision model, and order takeoff were flush.
    const footHeight = Math.min(0.12, bodyHeight * 0.06);
    const topClearance = 0.06;
    const chassisHeight = Math.max(0.2, bodyHeight - footHeight - topClearance);
    const chassisMaterial = new THREE.MeshStandardMaterial({ color: rangeAppearance?.bodyColor ?? "#1b2026", roughness: 0.34, metalness: 0.58 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, chassisHeight, bodyDepth), chassisMaterial);
    chassis.position.y = -bodyHeight / 2 + footHeight + chassisHeight / 2;
    chassis.userData = { applianceCode: sku.masterCode, freestandingRangeChassis: true, rangeFloorClearanceIn: footHeight / INCH, rangeFinish: rangeAppearance?.finish, rangeFuel: rangeAppearance?.fuel };
    cabinet.add(chassis);

    const footWidth = Math.max(0.07, Math.min(0.11, bodyWidth * 0.055));
    const footDepth = Math.max(0.09, Math.min(0.14, bodyDepth * 0.07));
    for (const xSign of [-1, 1] as const) {
      for (const zSign of [-1, 1] as const) {
        const foot = new THREE.Mesh(new THREE.BoxGeometry(footWidth, footHeight, footDepth), chassisMaterial);
        const isFrontFoot = zSign === 1;
        foot.position.set(
          xSign * (bodyWidth / 2 - footWidth * 0.8),
          -bodyHeight / 2 + footHeight / 2,
          isFrontFoot ? bodyDepth / 2 + 0.12 : -bodyDepth / 2 + footDepth * 0.8,
        );
        foot.userData = { applianceCode: sku.masterCode, freestandingRangeFoot: true, visibleFreestandingRangeFoot: isFrontFoot, floorApplianceSupport: true };
        cabinet.add(foot);
      }
    }
    const toeRecess = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth * 0.72, Math.max(0.06, footHeight * 0.78), 0.028),
      new THREE.MeshStandardMaterial({ color: "#080b0e", roughness: 0.5, metalness: 0.28 }),
    );
    toeRecess.position.set(0, -bodyHeight / 2 + footHeight * 0.72, bodyDepth / 2 + 0.122);
    toeRecess.userData = { applianceCode: sku.masterCode, freestandingRangeToeRecess: true };
    cabinet.add(toeRecess);
  } else if (isCountertopOpeningAppliance) {
    // A built-in cooktop is a thin opening appliance on a standard base box,
    // not a sink-base fixture and not a freestanding range chassis.
    const surfaceMaterial = new THREE.MeshStandardMaterial({
      color: sku.rangeTopFinish === "black-glass" || /induction|smooth|electric/i.test(sku.description ?? "") ? "#151a20" : "#b9c0c7",
      roughness: sku.rangeTopFinish === "black-glass" ? 0.18 : 0.28,
      metalness: sku.rangeTopFinish === "black-glass" ? 0.42 : 0.72,
    });
    const surface = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.94, 0.06, bodyDepth * 0.92), surfaceMaterial);
    // Keep the appliance top slightly above the finished slab so WebGL depth
    // testing cannot bury the cooktop in a coplanar countertop surface.
    const cooktopReveal = 0.035 * INCH;
    surface.position.set(0, bodyHeight / 2 - 0.03 + cooktopReveal, 0);
    surface.userData = { applianceCode: sku.masterCode, countertopOpeningCooktop: true, cooktopProductId: sku.applianceProductId ?? null };
    cabinet.add(surface);
    const gas = /gas/i.test(sku.description ?? "");
    const induction = /induction/i.test(sku.description ?? "");
    for (const center of [[-0.27, -0.2], [0.27, -0.2], [-0.27, 0.2], [0.27, 0.2]] as const) {
      const burner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.025, 24),
        new THREE.MeshStandardMaterial({ color: gas ? "#171b20" : "#3b4148", roughness: 0.24, metalness: 0.55 }),
      );
      burner.position.set(center[0] * bodyWidth, bodyHeight / 2 + 0.006 + cooktopReveal, center[1] * bodyDepth);
      burner.userData = { applianceCode: sku.masterCode, countertopOpeningBurner: true, fuel: gas ? "gas" : "electric" };
      cabinet.add(burner);
      if (gas) {
        for (const rotation of [0, Math.PI / 2]) {
          const grate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.026), new THREE.MeshStandardMaterial({ color: "#11151a", roughness: 0.32, metalness: 0.58 }));
          grate.rotation.y = rotation;
          grate.position.set(burner.position.x, bodyHeight / 2 + 0.025 + cooktopReveal, burner.position.z);
          grate.userData = { applianceCode: sku.masterCode, countertopOpeningGasGrate: true };
          cabinet.add(grate);
        }
      } else if (induction) {
        const zone = new THREE.Mesh(
          new THREE.TorusGeometry(0.15, 0.012, 10, 32),
          new THREE.MeshStandardMaterial({ color: "#7e8c9b", roughness: 0.2, metalness: 0.5, emissive: "#263747", emissiveIntensity: 0.25 }),
        );
        zone.rotation.x = Math.PI / 2;
        zone.position.set(burner.position.x, bodyHeight / 2 + 0.02 + cooktopReveal, burner.position.z);
        zone.userData = { applianceCode: sku.masterCode, countertopOpeningInductionZone: true };
        cabinet.add(zone);
      }
    }
  } else if (isWallOpenShelf) {
    // A wall open shelf is a finished, doorless box: solid top, bottom, back and
    // two finished sides, an open front, and the shelf count from its own edit
    // config. Nothing here draws a door, a drawer, a face frame, or a stile.
    //
    // The panel sizes come from the cabinet's physical envelope, so the same
    // renderer serves WEOS0930 (9x30x12) and every other open-shelf size; only
    // the shelf count and the exposed-end corner radius change.
    const panelThickness = Math.min(0.06, Math.max(0.035, Math.min(bodyWidth, bodyDepth) * 0.075));
    const shelfThickness = Math.min(0.052, Math.max(0.028, bodyHeight * 0.022));
    const interiorWidth = Math.max(0.08, bodyWidth - panelThickness * 2);
    const interiorDepth = Math.max(0.08, bodyDepth - panelThickness);
    const interiorHeight = Math.max(0.08, bodyHeight - shelfThickness * 2);
    const addOpenShelfPart = (mesh: THREE.Mesh, data: Record<string, unknown>) => {
      mesh.userData = {
        wallOpenShelf: true,
        wallEndOpenShelf: isWallEndOpenShelf,
        selectedStyleSideSkin: true,
        noCabinetFronts: true,
        ...data,
      };
      cabinet.add(mesh);
      bodyMeshes.push(mesh);
    };
    const top = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, shelfThickness, bodyDepth), bodyMaterial);
    top.position.y = bodyHeight / 2 - shelfThickness / 2;
    addOpenShelfPart(top, { wallOpenShelfPart: "top" });
    const bottomShelf = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, shelfThickness, bodyDepth), bodyMaterial);
    bottomShelf.position.y = -bodyHeight / 2 + shelfThickness / 2;
    addOpenShelfPart(bottomShelf, { wallOpenShelfPart: "bottom" });
    const back = new THREE.Mesh(new THREE.BoxGeometry(interiorWidth, interiorHeight, panelThickness), bodyMaterial);
    back.position.z = -bodyDepth / 2 + panelThickness / 2;
    addOpenShelfPart(back, { wallOpenShelfPart: "back" });
    for (const side of [-1, 1] as const) {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(panelThickness, interiorHeight, bodyDepth), bodyMaterial);
      sidePanel.position.x = side * (bodyWidth / 2 - panelThickness / 2);
      addOpenShelfPart(sidePanel, { wallOpenShelfPart: side === -1 ? "left-side" : "right-side" });
    }
    // Shelf count comes from the cabinet's edit config; the named families fall
    // back to their own source drawing only when no count is configured.
    const shelfPlan = wallOpenShelfShelfCount(sku);
    const fixedShelfCount = shelfPlan.count;
    const openShelfInteriorHeightIn = interiorHeight / INCH;
    const shelfCenters = wallOpenShelfShelfCenters(openShelfInteriorHeightIn, fixedShelfCount);
    for (const [index, centerIn] of shelfCenters.map((center, position) => [position, center] as const)) {
      const shelf = new THREE.Mesh(
        openShelfBoardGeometry(
          interiorWidth,
          interiorDepth,
          shelfThickness,
          openEndShelfFrontCorners ?? (isWallEndOpenShelf ? openShelfRoundedCorner : null),
          wallOpenShelfShelfRadius(interiorWidth / INCH, interiorDepth / INCH),
        ),
        bodyMaterial,
      );
      shelf.position.set(0, -bodyHeight / 2 + shelfThickness + centerIn * INCH, panelThickness / 2);
      addOpenShelfPart(shelf, {
        wallOpenShelfPart: "fixed-shelf",
        wallOpenShelfFixedShelf: index + 1,
        sourceFixedShelfCount: fixedShelfCount,
        shelfCountSource: shelfPlan.source,
        shelfCenterAboveInteriorBottomIn: centerIn,
        roundedExposedCorner: openEndShelfFrontCorners ?? (isWallEndOpenShelf ? openShelfRoundedCorner : null),
        kitchenCrestGenericOpenEndShelf: kitchenCrestGenericShelfCount != null,
        openEndShelfWall: isOpenEndShelfWall || kitchenCrestGenericShelfCount != null,
      });
    }
  } else if (isFloatingShelf) {
    const shelfBody = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth, Math.max(0.05, bodyHeight), bodyDepth),
      bodyMaterial,
    );
    shelfBody.userData = {
      floatingShelf: true,
      thinWallShelf: true,
      noCabinetCarcass: true,
      selectedStyleSideSkin: true,
    };
    cabinet.add(shelfBody);
    bodyMeshes.push(shelfBody);
  } else if (isCurvedOpenShelf) {
    // BES12 / curved-open-shelf: doorless floor-standing end unit with a
    // quarter-round open front corner, a finished closed side, a top, a bottom
    // deck, the configured interior shelves, and a recessed curved toe kick.
    const panelThickness = Math.min(0.06, Math.max(0.035, Math.min(bodyWidth, bodyDepth) * 0.075));
    const shelfThickness = Math.min(0.052, Math.max(0.028, bodyHeight * 0.022));
    const radiusIn = curvedOpenShelfRadiusIn(widthIn, depthIn);
    const addCurvedPart = (mesh: THREE.Mesh, data: Record<string, unknown>) => {
      mesh.userData = {
        curvedOpenShelf: true,
        noCabinetFronts: true,
        selectedStyleSideSkin: true,
        quarterRoundRadiusIn: radiusIn,
        roundedExposedCorner: curvedOpenShelfHand,
        ...data,
      };
      cabinet.add(mesh);
      bodyMeshes.push(mesh);
    };
    const top = new THREE.Mesh(
      curvedOpenEndShelfBoardGeometry(bodyWidth, bodyDepth, shelfThickness, curvedOpenShelfHand, radiusIn),
      bodyMaterial,
    );
    top.position.y = bodyHeight / 2 - shelfThickness / 2;
    addCurvedPart(top, { curvedOpenShelfPart: "top" });
    const bottomDeck = new THREE.Mesh(
      curvedOpenEndShelfBoardGeometry(bodyWidth, bodyDepth, shelfThickness, curvedOpenShelfHand, radiusIn),
      bodyMaterial,
    );
    bottomDeck.position.y = -bodyHeight / 2 + shelfThickness / 2;
    addCurvedPart(bottomDeck, { curvedOpenShelfPart: "bottom" });
    const back = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.08, bodyWidth - panelThickness * 0.5), Math.max(0.08, bodyHeight - shelfThickness * 2), panelThickness), bodyMaterial);
    back.position.z = -bodyDepth / 2 + panelThickness / 2;
    addCurvedPart(back, { curvedOpenShelfPart: "back" });
    const closedSide = new THREE.Mesh(new THREE.BoxGeometry(panelThickness, Math.max(0.08, bodyHeight - shelfThickness * 2), bodyDepth), bodyMaterial);
    closedSide.position.x = -curvedOpenShelfHand * (bodyWidth / 2 - panelThickness / 2);
    addCurvedPart(closedSide, { curvedOpenShelfPart: "closed-side" });
    const shelfPlan = curvedOpenShelfShelfCount(sku);
    const interiorHeight = Math.max(0.08, bodyHeight - shelfThickness * 2);
    const shelfCenters = wallOpenShelfShelfCenters(interiorHeight / INCH, shelfPlan.count);
    const interiorWidth = Math.max(0.08, bodyWidth - panelThickness);
    const interiorDepth = Math.max(0.08, bodyDepth - panelThickness);
    const interiorRadiusIn = curvedOpenShelfRadiusIn(interiorWidth / INCH, interiorDepth / INCH);
    for (const [index, centerIn] of shelfCenters.map((center, position) => [position, center] as const)) {
      const shelf = new THREE.Mesh(
        curvedOpenEndShelfBoardGeometry(interiorWidth, interiorDepth, shelfThickness, curvedOpenShelfHand, interiorRadiusIn),
        bodyMaterial,
      );
      // Nudge the interior boards toward the back and the closed side so they
      // sit inside the finished panels, keeping the quarter-round on the open end.
      shelf.position.set(
        -curvedOpenShelfHand * (panelThickness / 2),
        -bodyHeight / 2 + shelfThickness + centerIn * INCH,
        panelThickness / 2,
      );
      addCurvedPart(shelf, {
        curvedOpenShelfPart: "fixed-shelf",
        curvedOpenShelfFixedShelf: index + 1,
        sourceFixedShelfCount: shelfPlan.count,
        shelfCountSource: shelfPlan.source,
        shelfCenterAboveInteriorBottomIn: centerIn,
      });
    }
    if (isFloorStandingCabinet) {
      const toeKickHeight = THREE_D_TOE_KICK * INCH;
      const recess = THREE_D_TOE_KICK_RECESS_IN * INCH;
      const kickWidth = Math.max(0.12, bodyWidth - recess);
      const kickDepth = Math.max(0.12, bodyDepth - recess);
      const kickRadiusIn = curvedOpenShelfRadiusIn(kickWidth / INCH, kickDepth / INCH);
      const toeKickMaterial = new THREE.MeshStandardMaterial({
        color: hasSelectedToeKickFinish ? color : "#211f1c",
        roughness: hasSelectedToeKickFinish ? 0.48 : 0.82,
        metalness: 0.01,
      });
      if (hasSelectedToeKickFinish) structuralFinishMaterials.push(toeKickMaterial);
      const toeKick = new THREE.Mesh(
        curvedOpenEndShelfBoardGeometry(kickWidth, kickDepth, toeKickHeight, curvedOpenShelfHand, kickRadiusIn),
        toeKickMaterial,
      );
      toeKick.position.set(
        -curvedOpenShelfHand * (recess / 2),
        -bodyHeight / 2 - toeKickHeight / 2,
        -recess / 2,
      );
      toeKick.userData = {
        curvedOpenShelf: true,
        curvedOpenShelfPart: "toe-kick",
        floorStandingToeKick: true,
        baseToeKick: true,
        toeKickHeightIn: THREE_D_TOE_KICK,
        toeKickRecessIn: THREE_D_TOE_KICK_RECESS_IN,
        quarterRoundRadiusIn: kickRadiusIn,
        roundedExposedCorner: curvedOpenShelfHand,
      };
      cabinet.add(toeKick);
      bodyMeshes.push(toeKick);
    }
  } else if (isLatticeRack) {
    // Open-front carcass: painted top/bottom/sides in the cabinet finish, a
    // natural-wood back and liner, and two layers of diagonal wood slats (one
    // behind the face frame, one at the back) that the bottles rest in.
    const panel = Math.min(0.045, Math.max(0.03, Math.min(bodyWidth, bodyHeight) * 0.05));
    const interiorWidth = Math.max(0.08, bodyWidth - panel * 2);
    const interiorHeight = Math.max(0.08, bodyHeight - panel * 2);
    const addRackPart = (mesh: THREE.Mesh, data: Record<string, unknown>, structural = true) => {
      mesh.userData = { wineRackLattice: true, ...(structural ? { selectedStyleSideSkin: true } : {}), ...data };
      cabinet.add(mesh);
      if (structural) bodyMeshes.push(mesh);
    };
    const top = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, panel, bodyDepth), bodyMaterial);
    top.position.y = bodyHeight / 2 - panel / 2;
    addRackPart(top, { wineRackPart: "top" });
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, panel, bodyDepth), bodyMaterial);
    bottom.position.y = -bodyHeight / 2 + panel / 2;
    addRackPart(bottom, { wineRackPart: "bottom" });
    for (const side of [-1, 1] as const) {
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(panel, interiorHeight, bodyDepth), bodyMaterial);
      sidePanel.position.x = side * (bodyWidth / 2 - panel / 2);
      addRackPart(sidePanel, { wineRackPart: side === -1 ? "left-side" : "right-side" });
    }
    // Natural (unpainted) wood inside, like the manufacturer photo.
    const rackWood = new THREE.MeshStandardMaterial({ color: "#d9b97f", roughness: 0.62, metalness: 0 });
    const rackBackWood = new THREE.MeshStandardMaterial({ color: "#c4a06a", roughness: 0.7, metalness: 0 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(interiorWidth, interiorHeight, panel), rackBackWood);
    back.position.z = -bodyDepth / 2 + panel / 2;
    addRackPart(back, { wineRackPart: "back" }, false);
    const linerThickness = 0.008;
    const linerDepth = bodyDepth - panel;
    const linerZ = panel / 2;
    for (const edge of [-1, 1] as const) {
      const horizontalLiner = new THREE.Mesh(new THREE.BoxGeometry(interiorWidth, linerThickness, linerDepth), rackWood);
      horizontalLiner.position.set(0, edge * (interiorHeight / 2 - linerThickness / 2), linerZ);
      addRackPart(horizontalLiner, { wineRackPart: "liner" }, false);
      const verticalLiner = new THREE.Mesh(new THREE.BoxGeometry(linerThickness, interiorHeight, linerDepth), rackWood);
      verticalLiner.position.set(edge * (interiorWidth / 2 - linerThickness / 2), 0, linerZ);
      addRackPart(verticalLiner, { wineRackPart: "liner" }, false);
    }
    const layout = threeDLatticeRackLayout(interiorWidth, interiorHeight);
    const slatThickness = 0.045;
    const layerDepth = Math.min(0.25, Math.max(0.08, linerDepth / 3));
    const frontLayerZ = bodyDepth / 2 - 0.014 - layerDepth / 2;
    const rearLayerZ = -bodyDepth / 2 + panel + layerDepth / 2;
    // The falling family sits 1/4in behind the rising family so each crossing
    // reads as an overlap instead of a flat sheet.
    const weaveOffset = 0.02;
    for (const [layerName, layerZ] of [["front", frontLayerZ], ["rear", rearLayerZ]] as const) {
      for (const slat of layout.slats) {
        const depth = slat.family === "rising" ? layerDepth : layerDepth - weaveOffset;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(slat.length, slatThickness, depth), rackWood);
        mesh.position.set(slat.x, slat.y, layerZ - (slat.family === "rising" ? 0 : weaveOffset / 2));
        mesh.rotation.z = slat.family === "rising" ? Math.PI / 4 : -Math.PI / 4;
        addRackPart(mesh, { wineRackSlat: true, latticeLayer: layerName, latticeFamily: slat.family }, false);
      }
    }
  } else if (isFloorDishwasher) {
    // A fitted dishwasher holds the same measured 24-inch opening as a base
    // cabinet, but it is an appliance—not a cabinet-finish side panel. The
    // former generic body used bodyMaterial here, leaving a visible door-style
    // strip at the dishwasher edge even after neighboring filler toe kicks
    // were correctly suppressed. Only an explicitly panel-ready appliance may
    // inherit the selected cabinet finish.
    const dishwasherChassisMaterial = isPanelReadyAppliance
      ? bodyMaterial
      : new THREE.MeshStandardMaterial({ color: "#59616a", roughness: 0.34, metalness: 0.58 });
    const dishwasherChassis = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth, bodyHeight, bodyDepth),
      dishwasherChassisMaterial,
    );
    dishwasherChassis.userData = {
      applianceCode: sku.masterCode,
      dishwasherChassis: true,
      floorApplianceEnvelope: true,
      ...(isPanelReadyAppliance
        ? { selectedFinishSideSkin: true }
        : { neutralApplianceSidesAndTop: true, usesDoorImage: false }),
    };
    cabinet.add(dishwasherChassis);
    bodyMeshes.push(dishwasherChassis);
	  } else if (!isPlacedHood) {
		    const fillerBodyDepth = isFrontFlushFillerBoard ? installedFillerBoardDepth : bodyDepth;
		    const transitionFootprint = isAngledTransitionFiller
		      ? angledTransitionLocalFootprint(sku.fillerTransitionFootprint!, { x, z, rotation })
		      : null;
		    const body = new THREE.Mesh(
		      transitionFootprint
		        ? angledTransitionFillerPrismGeometry(transitionFootprint, bodyHeight)
		        : isMiteredWallFiller
		        ? miteredFillerPrismGeometry(bodyWidth, bodyHeight, fillerBodyDepth, sku.fillerMiteredEnd!)
		        : new THREE.BoxGeometry(bodyWidth, bodyHeight, fillerBodyDepth),
			      bodyMaterial,
		    );
		    // The front-miter pair arrives as an exact world-plan footprint in this
		    // group's local frame. Do not apply the generic filler front shift a
		    // second time or the board becomes a detached leg in front of the run.
		    if (isFrontFlushFillerBoard && !isAngledTransitionFiller) body.position.z = installedFillerFrontOffset;
		    body.userData = {
		...(isRefrigeratorAppliance
        ? { refrigeratorNeutralShell: true, neutralApplianceSidesAndTop: true }
        : { selectedStyleSideSkin: true, carcassShell: true }),
	      ...(specialty.kind === "blind-corner" ? { specialtyProfile: "blind-corner", blindCornerBody: true } : {}),
      ...(isFrontFlushFillerBoard ? { installedFillerFrontAligned: true, installedFillerVisibleDepthIn: installedFillerBoardDepth / INCH, fullDepthReservedForCountertop: true } : {}),
      ...(usesBaseFillerFaceElevation ? { baseFillerFace: true, fillerFaceBottomIn: THREE_D_TOE_KICK, fillerFaceHeightIn: heightIn } : {}),
		      ...(isMiteredWallFiller ? { angledWallMiteredFiller: true, miterAngle: 45, miteredEnd: sku.fillerMiteredEnd } : {}),
		      ...(isAngledTransitionFiller ? {
		        angledWallTransitionFiller: true,
		        ...(sku.fillerTransitionKind === "front-miter-pair"
		          ? { frontOnlyMiterPair: true, miterPairPiece: sku.fillerTransitionPiece ?? null, visibleDepthIn: 0.75 }
		          : { fullDepthMeasuredFootprint: true }),
		        rearWidthIn: sku.fillerTransitionRearWidthIn,
		        frontWidthIn: sku.fillerTransitionFrontWidthIn,
		        stockWidthIn: sku.fillerTransitionStockWidthIn,
		        cabinetsIndependentlySupported: sku.fillerIndependentCabinetSupport === true,
		      } : {}),
		    };
    cabinet.add(body);
    bodyMeshes.push(body);
  }

	  const textureMaterials: THREE.MeshStandardMaterial[] = [];
  const applyDoorTextureFallback = () => {
    const fallback = threeDDoorMaterialFallback(color);
    for (const material of textureMaterials) {
      material.map = fallback.map;
      material.color.set(fallback.color);
      // A failed sample falls back to the solid finish, which stays on the scene tone map.
      if (material.userData?.photoFaceToneMapOff) {
        material.toneMapped = true;
        material.userData = { ...material.userData, photoFaceToneMapOff: false };
      }
      material.needsUpdate = true;
    }
  };
	  // Tom's paint rule: a painted / HDF / MDF face is a solid of the resolved color.
	  // No door photo, no grain tile, and no per-piece wood-grain crop. Stained wood
	  // keeps its grain. `doorSampleUrl` is already cleared for a painted style above.
	  const useDoorTexture = !renderSolidFace && threeDUsesDoorSampleTexture(doorSampleUrl);
	  // Assigned just below, once the curated-grain check exists. The texture
	  // callback can run before that assignment, so this starts false.
	  let woodDoorPhotograph = false;
	  const usesCuratedCabinetGrain = !renderSolidFace && isCuratedCabinetGrainSample(doorSampleUrl);
	  // Assigned once the texture exists. The loader callback runs after the
	  // face meshes are built, which is when box skins receive the sample.
	  let stampCabinetWoodGrain = () => {};
	  const doorTexture = useDoorTexture && doorSampleUrl
    ? new THREE.TextureLoader().load(doorSampleUrl, (loaded) => {
      // One appearance for every finish: the loaded door image is what the fronts
      // and the structural surfaces both shade from, so a cabinet cannot show two
      // shades. The fronts take the photo directly; the box, sides and toe kick
      // take it through the shared structural pass below.
      rememberDoorPanelHex(loaded);
      applyPlainStructuralFinish?.(color, loaded);
      stampCabinetWoodGrain();
      // The full door photo includes its own frame. Once the pixels are here,
      // every framed piece switches to grain from the flat center panel.
      if (loaded.image) {
        setTimeout(() => applyLoadedWoodPanelGrain(cabinet, loaded.image as CanvasImageSource & { width: number; height: number }), 0);
      }
      onDoorTextureState?.("loaded");
    }, undefined, () => {
      // A failed sample falls back to the resolved solid finish everywhere.
      applyDoorTextureFallback();
      applyPlainStructuralFinish?.(color, null);
      onDoorTextureState?.("failed");
    })
    : null;
  if (doorTexture) onDoorTextureState?.("loading");
	  // A framed door photograph is clamped to one copy. Grain boards keep the tile below.
	  let doorPhotographMappedOnce = false;
	  if (doorTexture) {
	    doorTexture.colorSpace = THREE.SRGBColorSpace;
	    applyThreeDFaceTextureFiltering(doorTexture, surfaceTextures?.maxAnisotropy);
	    // Processed DLC_FR26 crops: centre-crop to the front's real proportions (never stretched, never repeated).
	    // DLC grain faces tile the frame-free grain at its physical size (mirrored, no photo frame lines).
	    const dlcDoorGrain = surfaceTextures?.faceCrop
	      ? dlcFaceGrainRepeat("door", surfaceTextures.faceCrop, { widthIn, heightIn, isWall })
	      : null;
	    const doorFrame = dlcDoorGrain ?? (surfaceTextures?.faceCrop
	      ? dlcFaceTextureWindow("door", surfaceTextures.faceCrop, { widthIn, heightIn, isWall })
	      : null) ?? threeDSampleTextureFrame(surfaceTextures?.faceSourceKind, "door");
	    const grainTransform = usesCuratedCabinetGrain
	      ? threeDCabinetGrainTransform(sku.placementUid, doorSampleUrl)
	      : null;
	    const doorMapping = doorFrontTextureMapping({
	      sampleUrl: doorSampleUrl,
	      curatedGrain: usesCuratedCabinetGrain || Boolean(woodGrainTile),
	      grainRepeat: dlcDoorGrain,
	    });
	    doorPhotographMappedOnce = doorMapping.wrap === "clamp";
	    if (doorPhotographMappedOnce) {
	      // One copy of the door photograph. faceTileIn must not reprint its frame.
	      doorTexture.wrapS = THREE.ClampToEdgeWrapping;
	      doorTexture.wrapT = THREE.ClampToEdgeWrapping;
	      doorTexture.repeat.set(1, 1);
	      doorTexture.offset.set(0, 0);
	    } else {
	      doorTexture.wrapS = dlcDoorGrain ? THREE.MirroredRepeatWrapping : usesCuratedCabinetGrain ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
	      doorTexture.wrapT = dlcDoorGrain ? THREE.MirroredRepeatWrapping : usesCuratedCabinetGrain ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
	      // Door photos are already cropped inside the door edge, so the whole photo
	      // is the finish. A combined door+drawer swatch instead uses only the
	      // lower door band on door faces.
	      doorTexture.repeat.set(
	        usesCuratedCabinetGrain ? 1 : doorFrame.repeatX,
	        usesCuratedCabinetGrain ? 1 : doorFrame.repeatY,
	      );
	      // DL grain faces: each cabinet starts its grain at a different phase, so neighbouring doors do not band
	      // at the same spot (mirrored tiles make any offset seamless).
	      const dlcStagger = dlcDoorGrain ? threeDCabinetGrainTransform(sku.placementUid, doorSampleUrl) : null;
	      doorTexture.offset.set(grainTransform?.offsetX ?? dlcStagger?.offsetX ?? doorFrame.offsetX, grainTransform?.offsetY ?? dlcStagger?.offsetY ?? doorFrame.offsetY);
	      if (woodGrainTile) {
	        doorTexture.wrapS = THREE.RepeatWrapping;
	        doorTexture.wrapT = THREE.RepeatWrapping;
	        doorTexture.repeat.set(woodGrainTile.flipX ? -1 : 1, woodGrainTile.flipY ? -1 : 1);
	        doorTexture.offset.set((woodGrainTile.flipX ? 1 : 0) + woodGrainTile.offsetU, (woodGrainTile.flipY ? 1 : 0) + woodGrainTile.offsetV);
	        doorTexture.center.set(0.5, 0.5);
	        doorTexture.rotation = woodGrainTile.rotation;
	      }
	    }
	    doorTexture.userData = {
	      ...doorTexture.userData,
	      curatedCabinetFinish: usesCuratedCabinetGrain,
	      doorPhotographMappedOnce,
	      ...(surfaceTextures?.faceSourceKind === "combined" && !doorPhotographMappedOnce ? { combinedFaceWindow: doorFrame } : {}),
	      ...(grainTransform && !doorPhotographMappedOnce ? { cabinetGrainTransform: grainTransform, grainPlacementUid: sku.placementUid ?? "legacy-cabinet" } : {}),
	      materialOnlyNoDoorGeometry: true,
	    };
	  }
	  stampCabinetWoodGrain = () => {
	    // A painted face is solid. A framed door photograph is already one copy:
	    // a per-piece window would crop a different part of its frame onto each board.
	    if (renderSolidFace || doorPhotographMappedOnce) return;
	    applyThreeDCabinetPieceGrain(cabinet, {
	      placementUid: sku.placementUid,
	      sampleUrl: doorSampleUrl,
	      grainDirection: doorProfile?.grainDirection ?? null,
	      curated: usesCuratedCabinetGrain,
	      sourceTexture: doorTexture,
	    });
	  };
  // Door faces use the door sample. Drawer meshes (cabinetDrawerFront) get the
  // drawer-front sample below. A wall cabinet never receives that drawer texture.
  // A painted drawer front is solid, so it gets neither sample.
  const drawerSampleUrl = !isWall && !renderSolidFace ? surfaceTextures?.drawerSampleUrl?.trim() || null : null;
  const useDrawerTexture = !renderSolidFace && threeDUsesSeparateDrawerTexture({
    isWall,
    doorSampleUrl,
    drawerSampleUrl,
    faceSourceKind: surfaceTextures?.faceSourceKind,
    separateFace: Boolean(surfaceTextures?.faceCrop?.faceTileDrawerIn),
  });
  const usesCuratedDrawerGrain = !renderSolidFace && isCuratedCabinetGrainSample(drawerSampleUrl);
  const drawerTexture = useDrawerTexture && drawerSampleUrl
    ? new THREE.TextureLoader().load(drawerSampleUrl, (loaded) => {
      if (loaded.image) {
        setTimeout(() => applyLoadedWoodPanelGrain(cabinet, loaded.image as CanvasImageSource & { width: number; height: number }, { drawersOnly: true }), 0);
      }
    })
    : null;
  if (drawerTexture) {
    const dlcDrawerGrain = surfaceTextures?.faceCrop
      ? dlcFaceGrainRepeat("drawer", surfaceTextures.faceCrop, { widthIn, heightIn, isWall })
      : null;
    const drawerFrame = dlcDrawerGrain ?? (surfaceTextures?.faceCrop
      ? dlcFaceTextureWindow("drawer", surfaceTextures.faceCrop, { widthIn, heightIn, isWall })
      : null) ?? threeDSampleTextureFrame(surfaceTextures?.faceSourceKind, "drawer");
    drawerTexture.colorSpace = THREE.SRGBColorSpace;
    applyThreeDFaceTextureFiltering(drawerTexture, surfaceTextures?.maxAnisotropy);
    const drawerMapping = doorFrontTextureMapping({
      sampleUrl: drawerSampleUrl,
      curatedGrain: usesCuratedDrawerGrain,
      grainRepeat: dlcDrawerGrain,
    });
    if (drawerMapping.wrap === "clamp") {
      drawerTexture.wrapS = THREE.ClampToEdgeWrapping;
      drawerTexture.wrapT = THREE.ClampToEdgeWrapping;
      drawerTexture.repeat.set(1, 1);
      drawerTexture.offset.set(0, 0);
    } else {
      drawerTexture.wrapS = dlcDrawerGrain ? THREE.MirroredRepeatWrapping : usesCuratedDrawerGrain ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      drawerTexture.wrapT = dlcDrawerGrain ? THREE.MirroredRepeatWrapping : usesCuratedDrawerGrain ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      drawerTexture.repeat.set(
        usesCuratedDrawerGrain ? 1 : drawerFrame.repeatX,
        usesCuratedDrawerGrain ? 1 : drawerFrame.repeatY,
      );
      const dlcDrawerStagger = dlcDrawerGrain ? threeDCabinetGrainTransform(sku.placementUid, drawerSampleUrl) : null;
      drawerTexture.offset.set(
        usesCuratedDrawerGrain ? 0 : dlcDrawerStagger?.offsetX ?? drawerFrame.offsetX,
        usesCuratedDrawerGrain ? 0 : dlcDrawerStagger?.offsetY ?? drawerFrame.offsetY,
      );
    }
    drawerTexture.userData = {
      ...drawerTexture.userData,
      drawerFrontSample: true,
      grainRotation: 0,
      doorPhotographMappedOnce: drawerMapping.wrap === "clamp",
      ...(surfaceTextures?.faceSourceKind === "combined" && drawerMapping.wrap !== "clamp" ? { combinedFaceWindow: drawerFrame } : {}),
    };
  }
  // A DLC finish whose photo has no drawer front: the drawer gets a solid finish colour,
  // never the door photo.
  const drawerSolidColor = !isWall && !drawerTexture ? surfaceTextures?.faceCrop?.drawerSolidColor ?? null : null;
  // The drawer's own normal map (its repeat differs from the door's).
  let dlcDrawerNormal: THREE.Texture | null = null;
  const dlcDrawerRepeat = dlcDoorFinish && surfaceTextures?.faceCrop
    ? dlcFaceGrainRepeat("drawer", surfaceTextures.faceCrop, { widthIn, heightIn, isWall })
    : null;
  const dlcDrawerNormalUrl = !isWall && dlcDrawerRepeat ? surfaceTextures?.faceCrop?.normalUrl ?? null : null;
  if (dlcDrawerNormalUrl && dlcDrawerRepeat) {
    new THREE.TextureLoader().load(dlcDrawerNormalUrl, (normal) => {
      normal.wrapS = THREE.MirroredRepeatWrapping;
      normal.wrapT = THREE.MirroredRepeatWrapping;
      normal.repeat.set(dlcDrawerRepeat.repeatX, dlcDrawerRepeat.repeatY);
      if (drawerTexture) normal.offset.copy(drawerTexture.offset);
      dlcDrawerNormal = normal;
      const apply = (node: THREE.Object3D) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh || !mesh.userData?.cabinetDrawerFront || Array.isArray(mesh.material)) return;
        const material = mesh.material as THREE.MeshPhysicalMaterial;
        material.normalMap = normal;
        material.normalScale.set(0.6, 0.6);
        material.needsUpdate = true;
      };
      cabinet.traverse(apply);
    });
  }
  const applyDrawerFrontTextures = (root: THREE.Object3D) => {
    if (!drawerTexture && drawerSolidColor) {
      root.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh || !mesh.userData?.cabinetDrawerFront || Array.isArray(mesh.material)) return;
        const source = mesh.material as THREE.MeshPhysicalMaterial;
        if (!source || typeof source.clone !== "function") return;
        const material = source.clone();
        material.map = null;
        // The drawer's own solid, unless the crop reports a substituted grain:
        // then the door's resolved colour is the appearance, not the template's.
        material.color.set(surfaceTextures?.faceCrop?.grainSubstituted ? color : drawerSolidColor);
        if (dlcPhotoComp) {
          material.color.multiply(new THREE.Color(dlcPhotoComp.hex));
          material.toneMapped = false;
        }
        material.needsUpdate = true;
        material.userData = { ...material.userData, drawerFrontSolidColor: drawerSolidColor };
        mesh.material = material;
      });
      return;
    }
    if (!drawerTexture) return;
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh || !mesh.userData?.cabinetDrawerFront || Array.isArray(mesh.material)) return;
      const source = mesh.material as THREE.MeshPhysicalMaterial;
      if (!source || typeof source.clone !== "function") return;
      const material = source.clone();
      // A wood drawer or false front never receives the tall door photograph.
      // That photo, squeezed into a short rectangle, is the stacked stripes.
      // The drawer's own picture, cropped to its center panel, or the door's
      // center grain when there is no drawer picture.
      if (woodDoorPhotograph) {
        // Keep the door's center-panel grain. The drawer photograph is another
        // framed front; putting it on this short rectangle is the stacked stripe,
        // and its panel crop is a pale sideways patch.
        material.map = source.map;
        material.userData = { ...source.userData, centerPanelGrain: true };
        matchWoodPhotoBrightness(material);
        mesh.material = material;
        textureMaterials.push(material);
        return;
      }
      material.map = drawerTexture;
      material.color.set(dlcPhotoTint);
      if (dlcPhotoComp) material.toneMapped = false;
      // A drawer front is the same wood as the door beside it.
      if (!dlcPhotoComp) applyGrainTemplateTint(material);
      markPhotoFaceToneMapOff(material);
      matchWoodPhotoBrightness(material);
      if (dlcDrawerNormalUrl && dlcDrawerNormal) {
        material.normalMap = dlcDrawerNormal;
        material.normalScale.set(0.6, 0.6);
      }
      material.needsUpdate = true;
      material.userData = { ...material.userData, drawerFrontSample: true };
      mesh.material = material;
      textureMaterials.push(material);
    });
  };
  // The active catalog sample is applied to actual door faces.
  // Shaker rails and stiles remain physical meshes over those faces, preserving
  // the selected Door Style's recessed-panel construction in the 3D Designer.
  // DLC photo textures: cancel the scene rig's brightening so the render matches the sample photo.
  // These materials are drawn with tone mapping off (see dlcPhotoLightCompensation): light finishes keep
  // their grain contrast and their true brightness.
  //
  // Only a real DL finish has that studio photo behind its crop. A 2.75/3 inch
  // shaker from any other distributor borrows Versa or Espresso grain as a
  // template (`grainSubstituted`), so compensating against a photo it never had
  // darkened it: Natura Maple measured ΔE2000 26.7 from its own recorded colour.
  const dlcPhotoComp = dlcPhotoCompensationApplies(surfaceTextures?.faceCrop)
    ? threeDDesignerRoomPhotoCompensation(dlcDoorFinish)
    : null;
  const dlcPhotoTint = dlcPhotoComp
    ? (surfaceTextures?.faceCrop?.tintHex
      ? `#${new THREE.Color(dlcPhotoComp.hex).multiply(new THREE.Color(surfaceTextures.faceCrop.tintHex)).getHexString()}`
      : dlcPhotoComp.hex)
    : "#ffffff";
  // A substituted grain has no photo to compensate, so it is multiplied in linear
  // light until it reaches the door's own recorded colour. A hex cannot express a
  // brightening, which is why the tint ships both forms.
  const grainTemplateTint = !dlcPhotoComp && surfaceTextures?.faceCrop?.grainSubstituted === true
    ? surfaceTextures.faceCrop.tintLinear ?? null
    : null;
  const applyGrainTemplateTint = (material: THREE.MeshStandardMaterial) => {
    if (!grainTemplateTint) return false;
    material.color.setRGB(grainTemplateTint[0], grainTemplateTint[1], grainTemplateTint[2]);
    material.needsUpdate = true;
    return true;
  };
  // Listed photo styles (Forest Rust / Rustic Hickory) use the same face compensation as DLC:
  // tone mapping off, and the light-sum tint so the studio rig does not wash the photo out.
  // Skins and the Driftwood shaker shadow strips are not part of this path.
  const photoFaceComp = !dlcDoorFinish && Boolean(doorTexture || drawerTexture) && photoFaceSkipsToneMapping({
    id: doorProfile?.styleId,
    styleCode: doorProfile?.styleCode,
    distributorId: doorProfile?.distributorId,
  })
    ? threeDDesignerRoomPhotoCompensation(color)
    : null;
  const markPhotoFaceToneMapOff = (material: THREE.MeshStandardMaterial) => {
    if (!photoFaceComp || !material.map) return;
    material.color.set(photoFaceComp.hex);
    material.toneMapped = false;
    material.userData = { ...material.userData, photoFaceToneMapOff: true };
    material.needsUpdate = true;
  };
  // A solid-colour DLC door face is drawn with tone mapping off like its drawers and sides,
  // so it takes the same light compensation they do (threeDCompensatedSolidFaceColor).
  const faceColor = threeDFaceMaterialColor(color, Boolean(doorTexture)) === "#ffffff"
    ? dlcPhotoTint
    : threeDCompensatedSolidFaceColor(threeDFaceMaterialColor(color, Boolean(doorTexture)), dlcPhotoComp?.hex ?? null);
	  const doorFinishSurface = threeDDoorFinishSurfaceProfile(doorProfile?.finishSheen, Boolean(doorTexture));
	  const faceMaterial = new THREE.MeshPhysicalMaterial({
	    color: faceColor,
	    map: doorTexture,
	    ...doorFinishSurface,
	    ...(dlcPhotoComp ? { toneMapped: false } : {}),
	  });
  // A borrowed grain keeps the scene tone map (no photo compensation) and is
  // multiplied in linear light to the door's own recorded colour.
  if (!dlcPhotoComp && doorTexture) applyGrainTemplateTint(faceMaterial);
  markPhotoFaceToneMapOff(faceMaterial);
  // A catalog wood photo is not a DL studio crop. Cancel the room lights without
  // the pale-paint cut and without multiplying by the catalog hex, or oak renders
  // as dark walnut. Painted faces never reach this: they have no photo map.
  woodDoorPhotograph = !paintedFinish
    && !usesCuratedCabinetGrain
    && !isFrameFreeGrainTexture(doorSampleUrl)
    && surfaceTextures?.faceCrop?.grainSubstituted !== true;
  // The full door photograph includes stiles, rails and a bevel. The 3D frame
  // is already those boards, so the face texture is only the flat center panel.
  const centerPanelPreview = (source: THREE.Texture | null | undefined) => {
    if (!source || !woodDoorPhotograph) return source ?? null;
    const uv = woodPanelPreviewUv();
    const map = source.clone();
    map.wrapS = THREE.ClampToEdgeWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.repeat.set(uv.repeatX, uv.repeatY);
    map.offset.set(uv.offsetX, uv.offsetY);
    map.needsUpdate = true;
    return map;
  };
  const matchWoodPhotoBrightness = (material: THREE.MeshStandardMaterial | null | undefined) => {
    if (!woodDoorPhotograph || !material?.map) return;
    material.userData = { ...material.userData, centerPanelGrain: true };
    applyWoodDoorPhotoFidelity(material);
  };
  if (woodDoorPhotograph && doorTexture) faceMaterial.map = centerPanelPreview(doorTexture);
  matchWoodPhotoBrightness(faceMaterial);
  const structuralFinish = threeDStructuralFinish(color, Boolean(doorTexture));
  let plainStructuralColor = structuralFinish.color;
  let structuralSampleTexture: THREE.Texture | null = null;
  // Frameless AltaEuro lines project the door photograph onto their own exposed
  // sides; that is the only style family allowed to do it, and it sets this flag.
  const exposedSidesMatchDoorFace = doorProfile?.exposedSidesMatchDoorFace === true && Boolean(doorTexture) && !dlcDoorFinish;
  // DLC styles: sides, end panels, skins and carcass carry the door's grain (a frame-free patch, tiled
  // mirrored so seams do not show) in the door's colour. Never the door photo with its frame lines.
  let dlcGrainTexture: THREE.Texture | null = null;
  const applyDlcGrain = () => {
    if (!dlcDoorFinish) return;
    for (const material of [...structuralFinishMaterials, ...flatExposedFinishMaterials]) {
      // Same light handling as the doors, grain patch or not, so sides and doors always match.
      if (dlcPhotoComp) {
        material.toneMapped = false;
        if (dlcGrainTexture) {
          material.map = dlcGrainTexture;
          material.color.set(dlcPhotoTint);
          material.userData = { ...material.userData, dlcSideGrain: true, usesDoorImage: false, framelessDoorFaceSide: false };
        } else {
          material.color.multiply(new THREE.Color(dlcPhotoComp.hex));
        }
      } else if (grainTemplateTint) {
        // A borrowed grain keeps the scene tone map, and reaches the door's own
        // colour through the linear-light multiplier instead of a hex.
        if (dlcGrainTexture) {
          material.map = dlcGrainTexture;
          material.userData = { ...material.userData, dlcSideGrain: true, usesDoorImage: false, framelessDoorFaceSide: false };
        }
        material.color.setRGB(grainTemplateTint[0], grainTemplateTint[1], grainTemplateTint[2]);
      }
      material.needsUpdate = true;
    }
  };
  const applyStructuralFinish = (finishColor: string, _sampleTexture: THREE.Texture | null = null) => {
    applyStructuralFinishBase(finishColor, _sampleTexture);
    applyDlcGrain();
    for (const material of [...structuralFinishMaterials, ...flatExposedFinishMaterials]) {
      matchWoodPhotoBrightness(material);
      // The 0.42 crop can still include the door's bevel. Wood photos use the
      // flat center panel, the same window as the fronts.
      if (woodDoorPhotograph && material.map) {
        const uv = woodPanelPreviewUv();
        material.map.wrapS = THREE.ClampToEdgeWrapping;
        material.map.wrapT = THREE.ClampToEdgeWrapping;
        material.map.repeat.set(uv.repeatX, uv.repeatY);
        material.map.offset.set(uv.offsetX, uv.offsetY);
        material.map.needsUpdate = true;
      }
    }
  };
  const applyStructuralFinishBase = (finishColor: string, sampleTexture: THREE.Texture | null = null) => {
    // ONE authoritative door appearance for every visible surface of a cabinet.
    // When the door has an image — an approved accepted render, or, with no
    // approval, the record's own door photo — the box, sides, panels and toe kick
    // are shaded from that same appearance, so they cannot show a second shade
    // beside the fronts. The resolved colour behind it is still whichever layer
    // won: accepted render -> record image -> saved catalog colour. Nothing is
    // snapped to a brand palette.
    //
    // Only the frameless family whose catalog says so (AltaEuro Luxe/Zenit)
    // projects the photo itself onto an exposed side; every other style shades
    // its structural surfaces from the shared sample at a neutral crop, so the
    // framed-door photo and its raised profile stay on the front faces.
    if (doorTexture && exposedSidesMatchDoorFace) {
      const applied = applyThreeDDoorFaceStructuralFinish(
        [...structuralFinishMaterials, ...flatExposedFinishMaterials],
        doorTexture,
        doorProfile?.finishSheen,
      );
      for (const material of [...structuralFinishMaterials, ...flatExposedFinishMaterials]) {
        markPhotoFaceToneMapOff(material);
      }
      plainStructuralColor = applied.color;
      structuralSampleTexture = applied.texture;
      return;
    }
    // The shared door appearance to shade structural surfaces from, when there is
    // one. `sampleTexture` is the loaded door image the fronts use.
    const sharedAppearance = sampleTexture ?? doorTexture;
    // When there is no usable sample, the structural surfaces still prefer the
    // door record's own panel colour over an unrelated catalog/keyword value. PR
    // #234 hardcoded this to `null`, which silently dropped that layer.
    const doorPanelHex = typeof sharedAppearance?.userData?.doorPanelHex === "string"
      ? sharedAppearance.userData.doorPanelHex
      : null;
    const sideColor = exposedSideSolidHex({
      catalogHex: finishColor,
      doorPanelHex,
      useDoorPhotoOnSides: false,
      dlcSolidHex: dlcDoorFinish,
    }) ?? finishColor;
    const applied = applyThreeDStructuralFinishMaterials(structuralFinishMaterials, sideColor, sharedAppearance);
    for (const material of flatExposedFinishMaterials) {
      material.color.set(applied.texture ? "#ffffff" : sideColor);
      material.map = applied.texture;
      material.needsUpdate = true;
      material.userData = {
        ...material.userData,
        selectedFinishStructuralSurface: true,
        usesDoorSample: Boolean(applied.texture),
        usesDoorImage: Boolean(applied.texture),
        framelessDoorFaceSide: false,
      };
    }
    plainStructuralColor = applied.color;
    structuralSampleTexture = applied.texture;
  };
  applyPlainStructuralFinish = applyStructuralFinish;
  applyStructuralFinish(color, doorTexture);
  if (dlcDoorFinish && surfaceTextures?.faceCrop?.grainUrl) {
    new THREE.TextureLoader().load(surfaceTextures.faceCrop.grainUrl, (texture) => {
      texture.colorSpace = THREE.SRGBColorSpace;
      applyThreeDFaceTextureFiltering(texture, surfaceTextures?.maxAnisotropy);
      // Mirrored tiles, about one door-panel per tile; grain runs vertically like the doors.
      texture.wrapS = THREE.MirroredRepeatWrapping;
      texture.wrapT = THREE.MirroredRepeatWrapping;
      const tile = surfaceTextures?.faceCrop?.faceTileIn;
      // Sides tile the grain at its physical size (about one cabinet depth wide, one height tall).
      if (tile && tile[0] > 0 && tile[1] > 0) texture.repeat.set(Math.max(0.1, 24 / tile[0]), Math.max(0.1, heightIn / tile[1]));
      else texture.repeat.set(2, 1.5);
      dlcGrainTexture = texture;
      applyStructuralFinish(color, doorTexture);
    });
  }
	  const trimMaterial = new THREE.MeshPhysicalMaterial({ color: faceColor, map: woodDoorPhotograph ? centerPanelPreview(doorTexture) : doorTexture, ...doorFinishSurface, ...(dlcPhotoComp ? { toneMapped: false } : {}) });
  if (!dlcPhotoComp && doorTexture) applyGrainTemplateTint(trimMaterial);
  markPhotoFaceToneMapOff(trimMaterial);
  matchWoodPhotoBrightness(trimMaterial);
	  // A per-host Door Style sample can fail to load. Faces and their physical
	  // rails must then fall back together to the chosen style color instead of
	  // leaving the rails with an unresolved (black) texture map.
	  textureMaterials.push(faceMaterial, trimMaterial);
	  // European White Oak ships a normal map for its grain; faces, rails and stiles get it (grain depth).
	  const dlcNormalUrl = dlcDoorFinish ? surfaceTextures?.faceCrop?.normalUrl ?? null : null;
	  const dlcDoorRepeat = dlcDoorFinish && surfaceTextures?.faceCrop
	    ? dlcFaceGrainRepeat("door", surfaceTextures.faceCrop, { widthIn, heightIn, isWall })
	    : null;
	  if (dlcNormalUrl && dlcDoorRepeat) {
	    new THREE.TextureLoader().load(dlcNormalUrl, (normal) => {
	      normal.wrapS = THREE.MirroredRepeatWrapping;
	      normal.wrapT = THREE.MirroredRepeatWrapping;
	      normal.repeat.set(dlcDoorRepeat.repeatX, dlcDoorRepeat.repeatY);
	      if (doorTexture) normal.offset.copy(doorTexture.offset); // relief stays aligned with the staggered grain
	      for (const material of [faceMaterial, trimMaterial]) {
	        material.normalMap = normal;
	        material.normalScale.set(0.6, 0.6);
	        material.needsUpdate = true;
	      }
	    });
	  }
	  const frameMaterialFor = (piece: "rail" | "stile" | "panel") => {
	    // A photographed wood door keeps the 3D frame and textures it with center
	    // grain only. Rails run that grain horizontally. Stiles stay vertical.
	    if (woodDoorPhotograph && doorTexture && piece === "rail") {
	      const map = centerPanelPreview(doorTexture);
	      if (map) {
	        map.center.set(0.5, 0.5);
	        map.rotation = Math.PI / 2;
	        map.needsUpdate = true;
	      }
	      const material = new THREE.MeshPhysicalMaterial({ color: faceColor, map, ...doorFinishSurface, ...(dlcPhotoComp ? { toneMapped: false } : {}) });
	      if (!dlcPhotoComp) applyGrainTemplateTint(material);
	      markPhotoFaceToneMapOff(material);
	      material.userData = { ...material.userData, centerPanelGrain: true, grainPiece: piece };
	      matchWoodPhotoBrightness(material);
	      textureMaterials.push(material);
	      return material;
	    }
	    // The catalog profile can explicitly request traditional frame grain: rails
	    // run horizontally, stiles and center panels vertically. A cloned material
	    // keeps this UV orientation local to the physical board rather than rotating
	    // the whole cabinet texture or any glass surface.
	    if (!doorTexture || doorProfile?.grainDirection !== "vertical-stiles-horizontal-rails" || piece === "panel") return trimMaterial;
	    const map = doorTexture.clone();
	    map.center.set(0.5, 0.5);
	    map.rotation = piece === "rail" ? Math.PI / 2 : 0;
	    map.needsUpdate = true;
	    const material = new THREE.MeshPhysicalMaterial({ color: dlcPhotoTint, map, ...doorFinishSurface, ...(dlcPhotoComp ? { toneMapped: false } : {}) });
	    // A borrowed grain keeps the scene tone map here too, so a rail cannot sit
	    // at a different shade than the panel it frames.
	    if (!dlcPhotoComp) applyGrainTemplateTint(material);
	    markPhotoFaceToneMapOff(material);
	    material.userData = { ...material.userData, grainPiece: piece, grainDirection: doorProfile.grainDirection };
	    textureMaterials.push(material);
	    return material;
	  };
	  const drawerRevealMaterial = new THREE.LineBasicMaterial({ color: "#302a24", transparent: true, opacity: 0.58 });
	  const hardwareMaterial = new THREE.MeshPhysicalMaterial({
	    color: surfaceTextures?.hardwareAccent ?? hardwareSurface.color,
	    roughness: hardwareSurface.roughness,
	    metalness: hardwareSurface.metalness,
	    envMapIntensity: hardwareSurface.envMapIntensity,
	    clearcoat: hardwareSurface.clearcoat,
	    clearcoatRoughness: hardwareSurface.clearcoatRoughness,
	  });
	  const oversizedCatalogPull = (piece: string | null | undefined) =>
	    surfaceTextures?.pullBlocked === true && (piece === "pull" || piece === "cup");
	  const glassDoorMaterial = new THREE.MeshPhysicalMaterial({
	    color: "#b8d4dc",
	    ...threeDPhysicalSurfaceProfile("glass"),
	    transmission: 0.48,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
	    side: THREE.DoubleSide,
	  });
	  const glassInteriorMaterial = new THREE.MeshStandardMaterial({ color: plainStructuralColor, roughness: 0.58, metalness: 0.01 });
	  structuralFinishMaterials.push(glassInteriorMaterial);
  const shadowRevealMaterial = new THREE.MeshStandardMaterial({ color: "#1c1814", roughness: 0.78, metalness: 0.02, transparent: true, opacity: 0.52 });
  // Side skins inherit the selected finish color but must never project the door
  // sample image or Shaker panel layout onto a cabinet end. The actual door sample
  // is reserved for true front meshes above; the carcass gets a flush finish skin.
  bodyMaterial.userData = isRefrigeratorAppliance
    ? { ...bodyMaterial.userData, refrigeratorNeutralShell: true, neutralApplianceSidesAndTop: true, usesDoorImage: false }
    : { ...bodyMaterial.userData, selectedFinishSideSkin: true, usesDoorImage: Boolean(bodyMaterial.map) };
  // Every decorative standard front must remain on the physical exterior of the
  // carcass. The former 0.015-ft group offset placed the inner face of a 0.045-
  // or 0.052-ft door mesh inside the box. Seat the deepest supported front just
  // beyond the box plane, leaving a small deterministic clearance while keeping
  // its left/right edges constrained by the configured cabinet width below.
  const faceDepth = bodyDepth / 2 + 0.052 / 2 + 0.004;
  // A verified Cabinet Config product visual carries the supplied cabinet's
  // actual front layout. Keep the measured 3D carcass behind it, but place the
  // provided visual on the visible face instead of inventing a generic panel.
  const catalogFrontVisualUrl = threeDCabinetFrontVisualUrl(sku);
  const hasVerifiedDoorLayout = threeDHasVerifiedDoorLayout(sku);
  // The admin panel door sample (doorSampleUrl) is the SOLE authoritative face
  // texture. When it exists, NEVER overlay the Cabinet Config line-art drawing.
  // The catalog front visual is only used as a fallback for cabinets that have
  // NO active door style sample at all.
  if (catalogFrontVisualUrl && !isCornerDrawerBaseCabinet(sku) && !isBaseAngleEndCabinet(sku) && !isCurvedOpenShelf && !isWallOpenShelf && threeDUsesCatalogFrontVisual({
    hasCatalogFrontVisual: Boolean(catalogFrontVisualUrl),
    hasDoorSample: Boolean(doorSampleUrl),
    hasDoorTexture: Boolean(doorTexture),
    specialtyKind: specialty.kind,
    isRefrigeratorEndPanel,
    hasVerifiedDoorLayout,
    masterCode: sku.masterCode,
    description: sku.description,
    graphicType: sku.graphicType,
    customProfile: sku.customProfile,
  })) {
    const frontVisualTexture = new THREE.TextureLoader().load(catalogFrontVisualUrl);
    frontVisualTexture.colorSpace = THREE.SRGBColorSpace;
    const frontVisualMaterial = new THREE.MeshBasicMaterial({
      map: frontVisualTexture,
      color: "#ffffff",
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
    });
    const visualHeight = bodyHeight + (isFloorStandingCabinet ? THREE_D_TOE_KICK * INCH : 0);
    const frontVisual = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.08, bodyWidth - 0.02), Math.max(0.08, visualHeight - 0.02)),
      frontVisualMaterial,
    );
    frontVisual.position.set(0, isFloorStandingCabinet ? -(THREE_D_TOE_KICK * INCH) / 2 : 0, faceDepth + 0.012);
    frontVisual.renderOrder = 4;
    frontVisual.userData = {
      authoritativeCabinetFrontVisual: true,
      cabinetFrontVisualUrl: catalogFrontVisualUrl,
      source: "Cabinet Config",
    };
    cabinet.add(frontVisual);
  }
  // Standard catalog cabinets need a visible constructed face frame behind their
  // door/drawer fronts. This keeps slab, raised-panel, and shaker selections
  // equally dimensional instead of relying on the Shaker rail overlay alone.
  const usesConstructedFaceFrame = !auditFront
    && placement !== "appliance"
    && !isRefrigeratorEndPanel
    && !isWallOpenShelf
    && !isCurvedOpenShelf
    && !["diagonal-corner", "triangle-corner", "l-corner", "corner-drawer", "end-return", "base-angle-end", "wall-angle-end", "blind-corner", "range-hood-front", "curved-open-shelf"].includes(specialty.kind);
  if (usesConstructedFaceFrame) {
    const frameMaterial = new THREE.MeshStandardMaterial({ color: plainStructuralColor, roughness: 0.46, metalness: 0.01 });
    structuralFinishMaterials.push(frameMaterial);
    const frameDepth = 0.028;
    const frameWidth = Math.min(0.095, Math.max(0.055, Math.min(bodyWidth, bodyHeight) * 0.075));
    const frameGroup = new THREE.Group();
    frameGroup.position.z = faceDepth - frameDepth * 0.65;
    frameGroup.userData = { cabinetFaceFrame: true, constructedCarcassDetail: true, faceFrameWidthIn: frameWidth / INCH };
    const hideTopRail = hideDuplicateFaceFrameRail("top", placement, woodDoorPhotograph);
    const hideBottomRail = hideDuplicateFaceFrameRail("bottom", placement, woodDoorPhotograph);
    const stileTopCut = hideTopRail ? 0 : frameWidth;
    const stileBottomCut = hideBottomRail ? 0 : frameWidth;
    const stileHeight = Math.max(0.02, bodyHeight - stileTopCut - stileBottomCut);
    const stileCenterY = (stileBottomCut - stileTopCut) / 2;
    const framePieces = [
      [bodyWidth, frameWidth, 0, bodyHeight / 2 - frameWidth / 2, "top"],
      [bodyWidth, frameWidth, 0, -bodyHeight / 2 + frameWidth / 2, "bottom"],
      [frameWidth, stileHeight, -bodyWidth / 2 + frameWidth / 2, stileCenterY, "left"],
      [frameWidth, stileHeight, bodyWidth / 2 - frameWidth / 2, stileCenterY, "right"],
    ] as const;
    for (const [pieceWidth, pieceHeight, x, y, edge] of framePieces) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(pieceWidth, pieceHeight, frameDepth), frameMaterial);
      frame.position.set(x, y, 0);
      const duplicate = hideDuplicateFaceFrameRail(edge, placement, woodDoorPhotograph);
      frame.visible = !duplicate;
      frame.userData = {
        cabinetFaceFrame: true,
        constructedCarcassDetail: true,
        faceFrameEdge: edge,
        ...(duplicate ? { duplicateFrontRailHidden: true } : {}),
      };
      frameGroup.add(frame);
    }
    cabinet.add(frameGroup);
  }
  const resolvedFaceLayout = resolvedThreeDFaceLayout(sku);
  // Sink bases use false drawer fronts above their doors. Some catalog rows
  // omit those non-operable fronts from `numberOfDrawers`; the physical SB/CSB
  // front standard is still two false fronts over its standard door pair.
  const isStandardSinkBase = placement === "base" && /^(?:SB|CSB)[-_]?\d/i.test(sku.masterCode ?? "");
  const hasConfiguredOpening = resolvedFaceLayout.hasConfiguredOpening;
  const doorCount = isStandardSinkBase ? Math.max(2, resolvedFaceLayout.doorCount) : resolvedFaceLayout.doorCount;
  const drawerCount = isStandardSinkBase ? Math.max(2, resolvedFaceLayout.drawerCount) : resolvedFaceLayout.drawerCount;
  const usableHeight = bodyHeight - 0.08;
  const pantryLayout = pantryDrawerFrontLayout({ ...sku, numberOfDoors: doorCount, numberOfDrawers: drawerCount }, usableHeight / INCH);
  const wd18Layout = wd18CountertopFaceLayout(
    { masterCode: sku.masterCode, placement, numberOfDrawers: drawerCount },
    usableHeight / INCH,
  );
  // A WALL CABINET IS DOORS ONLY (Tom, Nov 28 2026). A wall box is one door or a
  // pair of doors from the bottom rail to the top; a drawer count on the catalog
  // row must never carve a drawer front out of that face. The wall families that
  // really do sell drawers on the face (WD18 countertop drawers, a wall pantry)
  // keep them.
  const wallFaceKeepsDrawers = Boolean(wd18Layout || pantryLayout);
  const faceDrawerCount = wallFaceKeepsDrawers
    ? drawerCount
    : wallCabinetDoorOnlyFace(placement, sku.masterCode, { doors: doorCount, drawers: drawerCount }).drawers;
  const configuredDrawerHeight = sku.drawerHeight != null ? numberValue(sku.drawerHeight, 0) * INCH : 0;
  // A drawer-only cabinet's authored rows own its whole usable face. The former
  // generic 35% allowance left an invented blank upper section in 3D even though
  // the 2D elevation renders the saved drawer stack full height.
  const drawerHeight = pantryLayout ? pantryLayout.drawerHeight * INCH : wd18Layout
    ? wd18Layout.drawerHeights.reduce((sum, heightIn) => sum + heightIn, 0) * INCH
    : threeDDrawerZoneHeight({
      availableHeight: usableHeight,
      drawerCount: faceDrawerCount,
      doorCount,
      configuredDrawerHeight,
      hasConfiguredOpening,
      placement,
      masterCode: sku.masterCode,
    });
  const configuredDoorHeight = sku.doorHeight != null ? numberValue(sku.doorHeight, 0) * INCH : 0;
  const doorHeight = pantryLayout ? pantryLayout.doorHeight * INCH : Math.max(0.2, wd18Layout ? wd18Layout.doorHeight * INCH : configuredDoorHeight || usableHeight - drawerHeight);
  const frontGroup = new THREE.Group();
  frontGroup.userData = {
    decorativeFrontClearanceIn: 0.004 / INCH,
    physicalFacePlane: true,
    boundedByCarcassFace: true,
  };
  if (specialty.kind === "end-return") {
    frontGroup.userData = {
      ...frontGroup.userData,
      becAttachedTwoFaceEnd: true,
      separateProjectedThirdFace: false,
    };
  }
  // Specialty fronts use absolute local positions on their physical footprint.
  // In particular, BEC must not inherit the generic rectangular front-depth
  // offset: that offset creates a separate third face ahead of its clipped
  // 45-degree end plane.
  // Range-hood meshes already carry their complete catalog depth. Mount them at
  // the footprint center so their rear plane stays on the wall; placing them on
  // the decorative face plane adds another half-depth and makes the hood float
  // forward into the room.
  frontGroup.position.z = isPlacedHood || specialty.kind === "diagonal-corner" || specialty.kind === "triangle-corner" || specialty.kind === "l-corner" || specialty.kind === "end-return" || specialty.kind === "base-angle-end" || specialty.kind === "wall-angle-end" ? 0 : faceDepth;
  if (isPlacedHood) {
    frontGroup.userData = {
      ...frontGroup.userData,
      fullDepthWallMountedAppliance: true,
      rearPlaneUsesSavedWallFootprint: true,
    };
  }
  const decorativeEndIsDoor = threeDDecorativeEndIsDoor(sku) && !dlcDoorFinish;
  const decorativeEndSkin = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.01 });
  decorativeEndSkin.userData = {
    selectedFinishStructuralSurface: true,
    selectedFinishSideSkin: true,
    decorativeEndSkin: true,
    usesDoorSample: false,
    usesDoorImage: false,
  };
  structuralFinishMaterials.push(decorativeEndSkin);
  // End skins, the face frame, and the carcass are registered above. Paint them
  // again from the same door appearance the fronts use, so a late-registered end
  // skin cannot fall back to a second solid colour.
  applyStructuralFinish(color, doorTexture);
  const decorativeEndProfile = specialty.kind === "l-corner" || specialty.kind === "corner-drawer" || specialty.kind === "diagonal-corner"
    ? "corner-return" as const
    : "box" as const;
  const decorativeEndLegRatio = specialty.kind === "diagonal-corner" ? 0.5 : lCornerLegRatio;
  for (const side of threeDDecorativeEndSides(sku.decorativeEnd)) {
    const boards = threeDDecorativeEndBoards({
      side,
      profile: decorativeEndProfile,
      bodyWidth,
      bodyDepth,
      bodyHeight,
      legRatio: decorativeEndLegRatio,
      includeFloorStub: isFloorStandingCabinet && !hasFurnitureBaseMolding && !suppressInstalledFillerToeKick,
      toeKickHeight: THREE_D_TOE_KICK * INCH,
      toeKickRecess: THREE_D_TOE_KICK_RECESS_IN * INCH,
    });
    // A score-10 door's end runs straight down to its floor strip: the stock board stops
    // DECORATIVE_END_INSET/2 short of the carcass bottom, which left a gap (a light seam) at
    // the strip. Grow it to meet the strip's top edge exactly; no overlap, no gap.
    const endBoard = auditFront && boards.stub
      ? { ...boards.panel, y: boards.panel.y - DECORATIVE_END_INSET / 4, sizeY: boards.panel.sizeY + DECORATIVE_END_INSET / 2 }
      : boards.panel;
    const endPanel = new THREE.Mesh(
      new THREE.BoxGeometry(endBoard.sizeX, endBoard.sizeY, endBoard.sizeZ),
      decorativeEndIsDoor ? faceMaterial : decorativeEndSkin,
    );
    // The pose is cabinet-local. A rectangular front group sits on the face
    // plane, so the child position subtracts that shift and stays on the side.
    endPanel.position.set(endBoard.x, endBoard.y, endBoard.z - frontGroup.position.z);
    endPanel.rotation.y = endBoard.rotationY;
    endPanel.userData = {
      decorativeEndPanel: true,
      decorativeEndSide: side === -1 ? "left" : "right",
      explicitEndTreatment: true,
      decorativeEndIsDoor,
      ...(decorativeEndIsDoor ? { cabinetFront: true } : { selectedFinishSideSkin: true }),
    };
    frontGroup.add(endPanel);
    if (auditFront) auditBuilderEndPanel(frontGroup, endPanel, side, auditFront, () => onDoorTextureState?.("loaded"));
    if (boards.stub) {
      // A score-10 door's floor strip runs out to the toe-kick's front face (the kick's
      // finish skin: 0.035 thick plus 0.002 offset, in front of its recess line) instead of stopping 0.02 ft short.
      const stubReach = auditFront && boards.stub.sizeX === DECORATIVE_END_THICKNESS
        ? DECORATIVE_END_INSET / 2 + 0.037
        : 0;
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(boards.stub.sizeX, boards.stub.sizeY, boards.stub.sizeZ + stubReach),
        decorativeEndIsDoor ? faceMaterial : decorativeEndSkin,
      );
      lower.position.set(boards.stub.x, boards.stub.y, boards.stub.z + stubReach / 2 - frontGroup.position.z);
      lower.rotation.y = boards.stub.rotationY;
      lower.userData = {
        decorativeEndToFloor: true,
        cabinetSideToFloor: true,
        decorativeEndSide: side === -1 ? "left" : "right",
        toeKickNotchIn: THREE_D_TOE_KICK_RECESS_IN,
        ...(decorativeEndIsDoor ? {} : { selectedFinishSideSkin: true }),
      };
      frontGroup.add(lower);
      // The end's floor stub is the same flat slab, so the side is one finish to the floor.
      if (auditFront) auditBuilderEndPanel(frontGroup, lower, side, auditFront, () => onDoorTextureState?.("loaded"));
    }
  }
  const profileKind = doorProfileKind(doorProfile?.doorStyle, doorProfile?.doorPanelType);

  // The active profile arrives from the same Door Style metric resolver that
  // drives elevation. Slim Shaker therefore carries its actual one-inch stile
  // into both physical rails and hardware placement; ordinary Shaker remains 3.
  const requestedProfileStile = Number(doorProfile?.stileWidth);
  const profileFrameWidthIn = Number.isFinite(requestedProfileStile) && requestedProfileStile > 0
    ? requestedProfileStile
    : 3;
	  // 2.75 and 3 inch shakers are built only by standardShakerDlFacePlan (shared/shakerDoorBlueprint.ts).
	  // Do not give those styles a different frame, corner, slab, or notch.
	  const addShakerFrame = (faceWidth: number, faceHeight: number, x: number, y: number, z = 0.036, rotationY = 0, forceGlassFrame = false, faceRole: "door" | "drawer" = "door") => {
    // A score-10 door's rails, stiles and panel come from the audit builder.
    if (auditFront) return;
	    const raisedProfile = threeDFaceUsesRaisedPanelBevel({
	      profileKind,
	      panelConstruction: doorProfile?.panelConstruction,
	      drawerFrontType: doorProfile?.drawerFrontType,
	      faceRole,
	      forceGlassFrame,
	    }) && isRaisedPanelFrontSurface(faceRole);
	    const framedProfile = forceGlassFrame || raisedProfile || threeDUsesPhysicalShakerRails(profileKind, Boolean(doorTexture));
	    if (!framedProfile) return;
	    // Native DL Cabinetry shakers (distributor 450001 or DL- style code) follow
	    // the door-audit master (buildAuditDoor with outline left off): standard
	    // rail depth, no proud offset, no notch bands, no dashed outline, a thin
	    // light inner edge, and five-piece drawer fronts. Non-DL shakers, including
	    // those that adopted a blueprint crop (dlcDoorFinish), stay unchanged.
	    const nativeDlShaker = isDlStyle({
	      styleCode: doorProfile?.styleCode,
	      distributorId: doorProfile?.distributorId,
	    }) && !raisedProfile && !forceGlassFrame;
	    const applyDlcProudFrame = Boolean(dlcDoorFinish) && !nativeDlShaker;
    // Raised panel doors use the 2.5 in frame, shakers 2.75 in (Tom, Nov 21 2026, 3:51 PM CT).
    const frameKind = raisedProfile ? "raised" as const : "shaker" as const;
    // STRICT DL SHAKER DOOR BOX (Tom, Nov 28 2026): a shaker front takes its rail
    // and stile width from the admin Door Box Blueprint
    // (shared/doorBoxBlueprint.ts -> dlShakerDoorBox), so the Designer cannot cut
    // a frame the blueprint does not describe. Raised panels and glass frames keep
    // their own geometry. A door under 7 inches is a plain slab. A five-piece-flat
    // shaker drawer front (Tom, Dec 2 2026) uses 1.6 in top and bottom rails and 2.75 in stiles.
    const drawerRails = faceRole === "drawer"
      && !forceGlassFrame
      && shakerDoorFamily(doorProfile?.doorStyle) !== "slim-shaker"
      && (nativeDlShaker || doorProfile?.drawerFrontType !== "slab");
    const shakerBox = frameKind === "shaker"
      ? dlShakerDoorBox(faceWidth * 12, faceHeight * 12, doorProfile?.railWidth, drawerRails ? "drawer" : "door")
      : null;
    if (shakerBox?.smallFrontSlab) return;
    const rail = shakerBox
      ? shakerBox.railIn / 12
      : threeDShakerRailThickness(faceWidth, faceHeight, doorProfile?.railWidth, frameKind);
    const stile = shakerBox
      ? shakerBox.stileIn / 12
      : threeDShakerRailThickness(faceWidth, faceHeight, doorProfile?.stileWidth, frameKind);
    if (!rail || !stile) return;
    // The frame's own depth: DL finishes stand 20% proud of the standard rail.
    // The blueprint's rail width is what the frame is cut to; the depth only sets
    // how far the boards stand off the face, so the finish rule still owns it.
    const frameDepth = applyDlcProudFrame ? DLC_FRAME_DETAIL.railDepth : DLC_FRAME_DETAIL.standardRailDepth;
    const frameGroup = new THREE.Group();
    const pose = threeDShakerFramePose(x, y, z, rotationY);
    frameGroup.position.set(pose.x, pose.y, pose.z);
    frameGroup.rotation.y = pose.rotationY;
	    frameGroup.userData = {
	      selectedStyleFace: forceGlassFrame ? "glass-door-frame" : raisedProfile ? "raised-panel" : "shaker",
	      physicalRails: true,
	      faceRole,
	      panelConstruction: raisedProfile ? "raised" : doorProfile?.panelConstruction ?? "flat",
	      insideEdgeProfile: doorProfile?.insideEdgeProfile ?? "square",
	      ...(forceGlassFrame ? { glassDoorFrame: true, selectedFinishGlassFrame: true } : {}),
	    };
    const pieces = [
      [faceWidth, rail, 0, faceHeight / 2 - rail / 2, "rail" as const],
      [faceWidth, rail, 0, -faceHeight / 2 + rail / 2, "rail" as const],
      [stile, Math.max(0.02, faceHeight - rail * 2), -faceWidth / 2 + stile / 2, 0, "stile" as const],
      [stile, Math.max(0.02, faceHeight - rail * 2), faceWidth / 2 - stile / 2, 0, "stile" as const],
    ] as const;
    for (const [pieceWidth, pieceHeight, offsetX, offsetY, piece] of pieces) {
      // DL styles: rails and stiles stand 20% proud, back plane unchanged, so the edge shading is stronger.
      const railDepth = frameDepth;
      const railMesh = new THREE.Mesh(new THREE.BoxGeometry(pieceWidth, pieceHeight, railDepth), frameMaterialFor(piece));
      railMesh.position.set(offsetX, offsetY, applyDlcProudFrame ? (railDepth - DLC_FRAME_DETAIL.standardRailDepth) / 2 : 0);
	      railMesh.userData = { selectedStyleFace: forceGlassFrame ? "glass-door-frame" : raisedProfile ? "raised-panel" : "shaker", physicalRail: true, grainPiece: piece, ...(forceGlassFrame ? { glassDoorFrameRail: true, selectedFinishGlassFrame: true } : {}) };
      frameGroup.add(railMesh);
    }
    // The rail boxes stand proud of the slab, but a front-on camera sees that step
    // edge-on. On a pale door only the top and left inner edges catch a shadow, so
    // the recess reads as half a notch. A closed shoulder on all four sides keeps
    // the step visible. Driftwood's separate shadow strips stay finish-gated below.
    if (!raisedProfile && !forceGlassFrame && !nativeDlShaker) {
      const openingW = Math.max(0, faceWidth - stile * 2);
      const openingH = Math.max(0, faceHeight - rail * 2);
      const railDepthForNotch = frameDepth;
      const railLocalZ = applyDlcProudFrame ? (railDepthForNotch - DLC_FRAME_DETAIL.standardRailDepth) / 2 : 0;
      const notchZ = railLocalZ + railDepthForNotch / 2 - 0.016 - SHAKER_NOTCH_THICKNESS / 2;
      for (const piece of shakerNotchPieces(openingW, openingH)) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(piece.w, piece.h, SHAKER_NOTCH_THICKNESS), shakerNotchMaterial(color, piece.band));
        mesh.position.set(piece.x, piece.y, notchZ);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.userData = { shakerNotch: true, shakerNotchSide: piece.side, shakerNotchBand: piece.band, dimensionalCabinetDetail: true };
        frameGroup.add(mesh);
      }
    }
	    if (raisedProfile) {
	      const requestedBevelWidth = Number(doorProfile?.bevelWidth);
	      const requestedBevelDepth = Number(doorProfile?.bevelDepth);
	      const bevelWidth = Math.max(0.025, Math.min(
	        Number.isFinite(requestedBevelWidth) && requestedBevelWidth > 0 ? requestedBevelWidth * INCH : RAISED_PANEL_BEVEL_WIDTH_IN * INCH,
	        (faceWidth - stile * 2) / 4,
	        (faceHeight - rail * 2) / 4,
	      ));
	      const bevelDepth = Math.max(0.012, Math.min(
	        effectiveRaisedBevelDepthIn(Number.isFinite(requestedBevelDepth) && requestedBevelDepth > 0 ? requestedBevelDepth : RAISED_PANEL_BEVEL_DEPTH_IN) * INCH,
	        0.07,
	      ));
	      const bevelOuterWidth = Math.max(0.06, faceWidth - stile * 2);
	      const bevelOuterHeight = Math.max(0.06, faceHeight - rail * 2);
	      attachSlopedRaisedPanel(frameGroup, {
	        outerWidth: bevelOuterWidth,
	        outerHeight: bevelOuterHeight,
	        bevelWidth,
	        bevelDepth,
	        faceColor: color,
	        insideEdgeProfile: doorProfile?.insideEdgeProfile ?? "bevel",
	        drawerFrontType: doorProfile?.drawerFrontType ?? null,
	        centerMaterial: faceMaterial,
	        faceRole,
	      });
	    }
    // DL shaker frames: soft shadow just inside the opening (top/left) and a thin highlight on the opposite
    // edges. Semi-transparent strips on the panel, so the finish colour is not darkened.
    if (dlcDoorFinish && !raisedProfile && !forceGlassFrame) {
      for (const strip of dlcFrameStrips(faceWidth - stile * 2, faceHeight - rail * 2, relativeLuminance(dlcDoorFinish), surfaceTextures?.faceCrop?.slug ?? null)) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(strip.w, strip.h, DLC_FRAME_DETAIL.stripDepth),
          new THREE.MeshBasicMaterial({
            color: strip.kind === "shadow" ? "#000000" : "#ffffff",
            transparent: true,
            opacity: strip.opacity,
            depthWrite: false,
            toneMapped: false,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          }),
        );
        mesh.position.set(strip.x, strip.y, DLC_FRAME_DETAIL.stripZ);
        mesh.userData = { dlcFrameDetail: strip.kind, dimensionalCabinetDetail: true };
        frameGroup.add(mesh);
      }
    }
    // Shaker generic image edges on every painted or solid-color shaker front (Tom, Nov 18 2026). One merged line object.
    if (nativeDlShaker) {
      const openingW = Math.max(0, faceWidth - stile * 2);
      const openingH = Math.max(0, faceHeight - rail * 2);
      const line = Math.min(DLC_FRAME_DETAIL.highlight.width, openingW / 3, openingH / 3);
      if (line > 0 && openingW > line * 2 && openingH > line * 2) {
        const z = frameDepth / 2 - DLC_FRAME_DETAIL.stripDepth / 2;
        const light = new THREE.MeshBasicMaterial({
          color: "#f3efe8",
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
          toneMapped: false,
        });
        const strips: Array<[number, number, number, number]> = [
          [openingW, line, 0, openingH / 2 - line / 2],
          [openingW, line, 0, -openingH / 2 + line / 2],
          [line, openingH, -openingW / 2 + line / 2, 0],
          [line, openingH, openingW / 2 - line / 2, 0],
        ];
        for (const [w, h, x, y] of strips) {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, DLC_FRAME_DETAIL.stripDepth), light);
          mesh.position.set(x, y, z);
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          mesh.userData = { dlShakerInnerEdge: true, dimensionalCabinetDetail: true };
          frameGroup.add(mesh);
        }
      }
    }
    // Dashed generic-image outline stays on non-DL shakers only. The audit master
    // (buildAuditDoor, outline left off) has no outline and no notch on DL doors.
    if (!raisedProfile && !forceGlassFrame && !nativeDlShaker && (applyDlcProudFrame || paintedFinish || woodDoorPhotograph)) attachShakerFrameOutline(frameGroup, { faceWidth, faceHeight, rail, stile, color: woodDoorPhotograph ? "#9b7e5e" : (dlcDoorFinish ?? color), proud: applyDlcProudFrame });
    frontGroup.add(frameGroup);
  };
  const addDrawerReveal = (faceWidth: number, faceHeight: number, x: number, y: number, z = THREE_D_DRAWER_REVEAL_DEPTH) => {
    if (auditFront) return;
    // Render one recessed backing plane behind the drawer front rather than an
    // EdgesGeometry outline. The old outline sat forward of some physical front
    // layers and produced the ghosted lines visible on painted door/drawer faces.
    const reveal = new THREE.Mesh(
      new THREE.BoxGeometry(faceWidth + 0.018, faceHeight + 0.018, 0.006),
      shadowRevealMaterial,
    );
    reveal.position.set(x, y, z);
    reveal.userData = { cabinetDrawerReveal: true, recessedPhysicalGap: true };
    frontGroup.add(reveal);
  };
  const addFaceShadow = (faceWidth: number, faceHeight: number, x: number, y: number, z = 0.008) => {
    if (auditFront) return;
    // Keep this backing behind the opaque physical face. Enlarging it beyond
    // the face exposed a 0.144-inch near-black band around every white door
    // and drawer; genuine drawer/door seams remain separately modeled.
    const shadow = new THREE.Mesh(new THREE.BoxGeometry(faceWidth, faceHeight, 0.012), shadowRevealMaterial);
    shadow.position.set(x, y, z);
    shadow.userData = { cabinetFaceShadowGap: true, dimensionalCabinetDetail: true };
    frontGroup.add(shadow);
  };
  const addPull = (faceWidth: number, faceHeight: number, x: number, y: number, drawer = false, z = 0.086, doorZone: "upper" | "lower" = "lower", hingeSide: "left" | "right" | null = null, hardwarePosition = sku.hardwarePosition ?? sku.handleSide ?? "auto") => {
    const selectedHardware = hardwareStyle(surfaceTextures?.hardwareStyleId);
    const piece = drawer ? selectedHardware.drawerPiece : selectedHardware.doorPiece;
    // A design configured as touch-latch/push-to-open must not acquire a default
    // bar pull merely because a cabinet renderer was invoked.
    if (piece === "none") return;
    // A catalog pull longer than this cabinet's bracket is not placed. Knobs stay.
    if (surfaceTextures?.pullBlocked === true && (piece === "pull" || piece === "cup")) return;
    // A stacked tall pantry has two independent door openings. Its pulls meet
    // at the opening: the upper doors use their lower rails, while lower doors
    // use their upper rails. Do not let the generic tall-cabinet raised-rail
    // convention override those authored pantry door zones.
    const isStackedTallPantryDoor = !drawer
      && sku.placementType === "tall"
      && /pantry/i.test(`${sku.masterCode ?? ""} ${sku.description ?? ""}`);
    // This is an opening rule, not a distributor or finish rule: every tall
    // cabinet's separate top door bank pulls from its bottom/meeting rail. A
    // full-height, single-door tall cabinet remains on the existing raised rail.
    const tallDoorZoneOverridesTopCenter = !drawer
      && sku.placementType === "tall"
      && (doorZone === "upper" || isStackedTallPantryDoor);
    const tallUpperDoorUsesMeetingRail = tallDoorZoneOverridesTopCenter && doorZone === "upper";
    const raisedFloorWallDoorPull = !tallDoorZoneOverridesTopCenter && !drawer && usesRaisedFloorWallDoorPull({
      placement: sku.placementType,
      mountBottom: sku.mountBottom,
      islandFace: sku.islandFace,
      islandCounterHeightWallCabinet: sku.islandCounterHeightWallCabinet,
    });
    const mountedWallDoorUsesBottomRail = !drawer
      && sku.placementType === "wall"
      && !raisedFloorWallDoorPull;
    const effectiveHardwarePosition = (raisedFloorWallDoorPull || tallDoorZoneOverridesTopCenter) && hardwarePosition === "top-center" ? "auto" : hardwarePosition;
    const requestedTopCenteredDoorPull = !drawer && effectiveHardwarePosition === "top-center";
    const horizontalTopRailPull = requestedTopCenteredDoorPull && !raisedFloorWallDoorPull && piece === "pull";
    // Top-center is a construction position, not the center of the panel. For
    // framed doors it belongs on the physical upper rail. The old 34% offset
    // placed a B18 trashcan pull in the recessed center panel.
    const topRailWidth = threeDShakerRailThickness(faceWidth, faceHeight, doorProfile?.railWidth, profileKind === "raised" || doorProfile?.panelConstruction === "raised" ? "raised" : "shaker");
    const pullLength = Math.min(Math.max(0.12, ((drawer || horizontalTopRailPull) ? faceWidth : faceHeight) * ((drawer || horizontalTopRailPull) ? 0.48 : 0.28)), (drawer || horizontalTopRailPull) ? 0.62 : 0.86);
    const isKnob = piece === "knob";
    const isCupPull = piece === "cup";
    const pull = new THREE.Mesh(
      isKnob
        ? new THREE.SphereGeometry(0.035, 14, 10)
        : isCupPull
          ? new THREE.CylinderGeometry(0.052, 0.052, Math.min(0.2, pullLength), 14, 1, false, 0, Math.PI)
          : new THREE.BoxGeometry((drawer || horizontalTopRailPull) ? pullLength : 0.022, (drawer || horizontalTopRailPull) ? 0.022 : pullLength, 0.026),
      hardwareMaterial,
    );
    if (isCupPull) pull.rotation.z = Math.PI / 2;
    // Doors swing from their outside edge. Pulls sit on the opposite stile
    // (two doors meet on the inner stiles). Base doors keep the pull just
    // under the top edge. Wall doors keep it just above the bottom edge.
    // A single full-height tall door aims at a 42" reach. Stacked pantry
    // leaves meet at the shared rail: upper leaf from below, lower leaf from above.
    const automaticSide = hingeSide === "left" ? 1 : hingeSide === "right" ? -1 : -Math.sign(x || 1);
    // Drawers are fixed at the horizontal center by CabinetDealz construction
    // rules. Saved hardware choices remain effective only for door pulls.
    const resolvedHardwarePosition = drawer ? "center" : normalizeDoorHardwareFramePosition(effectiveHardwarePosition);
    const topCenteredDoorPull = !drawer && resolvedHardwarePosition === "top-center";
    const explicitSide = horizontalTopRailPull ? 0 : resolvedHardwarePosition === "left" ? -1 : resolvedHardwarePosition === "right" ? 1 : resolvedHardwarePosition === "center" ? 0 : automaticSide;
    const pullX = drawer || horizontalTopRailPull
      ? x
      : x + doorHardwareOffsetFromFaceCenterIn(
        faceWidth / INCH,
        explicitSide < 0 ? "left" : explicitSide > 0 ? "right" : "center",
        profileFrameWidthIn,
      ) * INCH;
    const verticalAnchor: DoorPullVerticalAnchor = tallUpperDoorUsesMeetingRail || mountedWallDoorUsesBottomRail
      ? "bottom"
      : sku.placementType === "tall" && raisedFloorWallDoorPull
        ? "reach"
        : "top";
    const mountBottomIn = Number(sku.mountBottom);
    const cabinetHeightIn = Number(sku.height);
    const doorCenterFloorIn = Number.isFinite(cabinetHeightIn) && cabinetHeightIn > 0
      ? (Number.isFinite(mountBottomIn) ? mountBottomIn : 0) + cabinetHeightIn / 2 + y / INCH
      : undefined;
    const pullY = drawer
      ? y
      : requestedTopCenteredDoorPull && !raisedFloorWallDoorPull
        ? y + faceHeight / 2 - topRailWidth / 2
        : y + doorPullCenterOffsetFromFaceCenterIn({
          faceHeightIn: faceHeight / INCH,
          pullLengthIn: pullLength / INCH,
          anchor: verticalAnchor,
          doorCenterFloorIn,
        }) * INCH;
    pull.position.set(pullX, pullY, isKnob ? z + 0.012 : z);
    pull.userData = {
      cabinetHardware: true,
      cabinetPull: isKnob ? "knob" : isCupPull ? "cup-pull" : drawer ? "drawer" : "door",
      hardwareStyleId: selectedHardware.id,
      verticalPull: !isKnob && !drawer && !horizontalTopRailPull,
      pullDoorZone: drawer ? null : doorZone,
      pullVerticalAnchor: drawer || (requestedTopCenteredDoorPull && !raisedFloorWallDoorPull) ? null : verticalAnchor,
      pullVerticalRail: drawer ? null : verticalAnchor === "bottom" ? "bottom" : verticalAnchor === "reach" ? "reach" : doorZone === "lower" || verticalAnchor === "top" ? "upper-side" : null,
      pullEdge: raisedFloorWallDoorPull ? "raised-door-rail" : horizontalTopRailPull ? "top-center" : resolvedHardwarePosition === "auto" || resolvedHardwarePosition === "paired" ? (drawer ? "center" : "opposite-hinge") : resolvedHardwarePosition,
      ...(hingeSide ? { hingeSide, handleSide: horizontalTopRailPull ? "top-center" : resolvedHardwarePosition === "auto" || resolvedHardwarePosition === "paired" ? hingeSide === "left" ? "right" : "left" : resolvedHardwarePosition } : { handleSide: horizontalTopRailPull ? "top-center" : resolvedHardwarePosition === "auto" || resolvedHardwarePosition === "paired" ? (automaticSide < 0 ? "left" : "right") : resolvedHardwarePosition }),
      hardwarePosition: resolvedHardwarePosition,
      ...(drawer || explicitSide === 0 ? {} : { frameWidthIn: profileFrameWidthIn, frameCenterInsetIn: profileFrameWidthIn / 2 }),
      dimensionalCabinetDetail: true,
    };
    frontGroup.add(pull);
    if (isKnob) return;
    for (const offset of [-1, 1] as const) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 10), hardwareMaterial);
      stem.rotation.x = Math.PI / 2;
      stem.position.set((drawer || horizontalTopRailPull) ? pull.position.x + offset * pullLength * 0.34 : pull.position.x, (drawer || horizontalTopRailPull) ? pull.position.y : pull.position.y + offset * pullLength * 0.34, z - 0.018);
      stem.userData = { cabinetHardwareMount: true };
      frontGroup.add(stem);
    }
  };
  const singleDoorHinge: "left" | "right" = sku.swing === "right" ? "right" : "left";
  // BEC24's source description says "Quarter-Octagon". The generic OC oven
  // code matcher otherwise sees the "-Oc" substring and draws an oven door
  // over this square, two-door end cabinet. Keep all actual oven paths intact.
  const microwaveWallCode = (sku.masterCode ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();
  const isMicrowaveWallOvenCabinet = /^MO\d{4}$/.test(microwaveWallCode)
    || /\bmicrowave\s+oven\s+cabinet\b/i.test(sku.description ?? "");
  const isOvenCabinet = !isMicrowaveWallOvenCabinet && !isBaseAngleEndCabinet(sku) && !isPlacedAppliance && Boolean(sku.ovenType || /(?:^|[-_])(UOC|OC|OVEN)|oven cabinet/i.test(sku.masterCode + " " + (sku.description ?? "")));
  if (specialty.kind === "range-hood-front") {
    const hoodFront = rangeHoodFrontGeometry(widthIn, heightIn, depthIn);
    frontGroup.userData = {
      ...frontGroup.userData,
      specialtyProfile: "range-hood-front",
      sourceCatalogConstruction: "RHF sloped double door + lower fascia",
      noGenericRectangularWallDoors: true,
    };
    const fasciaMaterial = new THREE.MeshPhysicalMaterial({ color: faceColor, map: doorTexture, ...threeDPhysicalSurfaceProfile("cabinet", Boolean(doorTexture)) });
    textureMaterials.push(fasciaMaterial);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(hoodFront.width - 0.06, hoodFront.fasciaHeight, 0.06), fasciaMaterial);
    fascia.position.set(0, -bodyHeight / 2 + hoodFront.fasciaHeight / 2, 0.006);
    fascia.userData = { specialtyProfile: "range-hood-front", rangeHoodFrontLowerFascia: true, cabinetFront: true, flushPhysicalFace: true };
    frontGroup.add(fascia);
    const fasciaRail = new THREE.Mesh(new THREE.BoxGeometry(hoodFront.width + 0.02, 0.045, 0.075), trimMaterial);
    fasciaRail.position.set(0, -bodyHeight / 2 + hoodFront.fasciaHeight + 0.022, 0.038);
    fasciaRail.userData = { specialtyProfile: "range-hood-front", rangeHoodFrontFasciaRail: true, selectedFinishFace: true };
    frontGroup.add(fasciaRail);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(hoodFront.width + 0.055, 0.05, 0.075), trimMaterial);
    cornice.position.set(0, bodyHeight / 2 - 0.025, -hoodFront.rakeDepth + 0.038);
    cornice.userData = { specialtyProfile: "range-hood-front", rangeHoodFrontTopCornice: true, selectedFinishFace: true };
    frontGroup.add(cornice);
    for (const side of [-1, 1] as const) {
      const doorGroup = new THREE.Group();
      const doorX = side * (hoodFront.doorWidth / 2 + 0.012);
      doorGroup.position.set(doorX, -bodyHeight / 2 + hoodFront.fasciaHeight + hoodFront.doorHeight / 2, -hoodFront.rakeDepth / 2);
      doorGroup.rotation.x = hoodFront.doorTiltRadians;
      doorGroup.userData = {
        specialtyProfile: "range-hood-front",
        rangeHoodFrontSlopedDoor: side === -1 ? "left" : "right",
        cabinetFront: true,
        physicalSlopedDoor: true,
      };
      const door = new THREE.Mesh(new THREE.BoxGeometry(hoodFront.doorWidth - 0.028, hoodFront.doorHeight - 0.028, 0.052), faceMaterial);
      door.userData = { specialtyProfile: "range-hood-front", rangeHoodFrontDoorPanel: side === -1 ? "left" : "right", cabinetFront: true, flushPhysicalFace: true };
      doorGroup.add(door);
      const rail = threeDShakerRailThickness(hoodFront.doorWidth, hoodFront.doorHeight, doorProfile?.railWidth);
      const stile = threeDShakerRailThickness(hoodFront.doorWidth, hoodFront.doorHeight, doorProfile?.stileWidth);
      if (rail && stile && threeDUsesPhysicalShakerRails(profileKind, Boolean(doorTexture))) {
        const frameMaterial = new THREE.MeshPhysicalMaterial({ color: faceColor, map: doorTexture, ...threeDPhysicalSurfaceProfile("cabinet", Boolean(doorTexture)) });
        textureMaterials.push(frameMaterial);
        for (const [frameWidth, frameHeight, x, y] of [
          [hoodFront.doorWidth - 0.035, rail, 0, hoodFront.doorHeight / 2 - rail / 2],
          [hoodFront.doorWidth - 0.035, rail, 0, -hoodFront.doorHeight / 2 + rail / 2],
          [stile, hoodFront.doorHeight - rail * 2, -hoodFront.doorWidth / 2 + stile / 2, 0],
          [stile, hoodFront.doorHeight - rail * 2, hoodFront.doorWidth / 2 - stile / 2, 0],
        ] as const) {
          const frame = new THREE.Mesh(new THREE.BoxGeometry(frameWidth, Math.max(0.02, frameHeight), 0.058), frameMaterial);
          frame.position.set(x, y, 0.032);
          frame.userData = { specialtyProfile: "range-hood-front", rangeHoodFrontDoorFrame: true, selectedStyleFace: "shaker", physicalRails: true };
          doorGroup.add(frame);
        }
      }
      frontGroup.add(doorGroup);
    }
  } else if (isWallOpenShelf) {
    // An open shelf has no doors, drawers, pulls, or face frame. The whole face
    // group stays empty; only the carcass and its fixed shelves are visible.
    const shelfPlan = wallOpenShelfShelfCount(sku);
    frontGroup.userData = {
      ...frontGroup.userData,
      wallOpenShelf: true,
      wallEndOpenShelf: isWallEndOpenShelf,
      noCabinetFronts: true,
      noFaceFrame: true,
      sourceFixedShelfCount: shelfPlan.count,
      shelfCountSource: shelfPlan.source,
    };
  } else if (isCurvedOpenShelf) {
    const shelfPlan = curvedOpenShelfShelfCount(sku);
    frontGroup.userData = {
      ...frontGroup.userData,
      curvedOpenShelf: true,
      noCabinetFronts: true,
      noFaceFrame: true,
      sourceFixedShelfCount: shelfPlan.count,
      shelfCountSource: shelfPlan.source,
      quarterRoundRadiusIn: curvedOpenShelfRadiusIn(widthIn, depthIn),
      roundedExposedCorner: curvedOpenShelfHand,
    };
  } else if (isFloatingShelf) {
    frontGroup.userData = { ...frontGroup.userData, floatingShelf: true, noCabinetFronts: true };
  } else if (isRefrigeratorEndPanel) {
    // Finished refrigerator enclosure panels have no doors, drawers, pulls, or
    // toe kicks. They are plain floor-to-ceiling architectural skins matching
    // the selected cabinet finish on both sides of the refrigerator.
    // The physical panel box above already carries the finish on every face.
    // Do not add a second positive-Z “front” face: an end panel's broad finished
    // surface is its side face, and this extra strip sat in front of the
    // neighboring base (notably 3DB15) in the 3D view.
    frontGroup.userData = {
      ...frontGroup.userData,
      refrigeratorEndPanel: true,
      architecturalPanel: true,
      noCabinetHardware: true,
      selectedFinishFace: true,
    };
  } else if (isPlacedAppliance) {
    const usesCabinetFinishForAppliance = isPanelReadyAppliance && !isRefrigeratorAppliance;
    const applianceMaterial = new THREE.MeshStandardMaterial({
      color: usesCabinetFinishForAppliance ? faceColor : rangeAppearance?.bodyColor ?? "#c7cbd0",
      map: usesCabinetFinishForAppliance ? doorTexture : null,
      roughness: usesCabinetFinishForAppliance ? 0.42 : 0.24,
      metalness: usesCabinetFinishForAppliance ? 0.04 : 0.62,
    });
    const glassMaterial = new THREE.MeshStandardMaterial({ color: "#1f2933", roughness: 0.18, metalness: 0.35 });
    const code = sku.masterCode.toUpperCase();
    if (/HOOD/.test(code)) {
      const hood = rangeHoodGeometry(widthIn, heightIn, depthIn);
      // The tapered canopy intentionally uses 92% of the catalog depth. Anchor
      // that physical rear edge to the saved footprint rear rather than centering
      // the smaller canopy inside the envelope, which leaves a visible wall gap.
      frontGroup.position.z = -(hood.depth - hood.canopyLowerDepth) / 2 - 0.025;
      frontGroup.userData = {
        ...frontGroup.userData,
        fullDepthWallMountedAppliance: true,
        rearPlaneUsesSavedWallFootprint: true,
        physicalCanopyRearFlush: true,
      };
      const canopy = new THREE.Mesh(taperedRangeHoodCanopyGeometry(
        hood.canopyLowerWidth,
        hood.canopyLowerDepth,
        hood.canopyUpperWidth,
        hood.canopyUpperDepth,
        hood.canopyHeight,
      ), applianceMaterial);
      canopy.position.set(0, -bodyHeight / 2 + hood.canopyHeight / 2, 0.025);
      canopy.userData = { applianceCode: sku.masterCode, rangeHoodCanopy: true, pyramidalCanopy: true };
      frontGroup.add(canopy);
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(hood.chimneyWidth, hood.chimneyHeight, hood.chimneyDepth), applianceMaterial);
      chimney.position.set(0, bodyHeight / 2 - hood.chimneyHeight / 2, -hood.depth * 0.13);
      chimney.userData = { applianceCode: sku.masterCode, rangeHoodChimney: true };
      frontGroup.add(chimney);
      const hoodDetailMaterial = new THREE.MeshStandardMaterial({ color: "#5a626b", roughness: 0.24, metalness: 0.76 });
      const hoodFilterMaterial = new THREE.MeshStandardMaterial({ color: "#434b53", roughness: 0.34, metalness: 0.7 });
      const hoodLightMaterial = new THREE.MeshStandardMaterial({ color: "#fff3c4", emissive: "#ffd46b", emissiveIntensity: 1.1, roughness: 0.18 });
      const canopyBottom = -bodyHeight / 2;
      const canopyFront = hood.canopyLowerDepth / 2 + 0.035;
      const controlRail = new THREE.Mesh(new THREE.BoxGeometry(hood.controlRailWidth, 0.055, 0.035), glassMaterial);
      controlRail.position.set(0, canopyBottom + hood.canopyHeight * 0.3, canopyFront);
      controlRail.userData = { applianceCode: sku.masterCode, rangeHoodControlRail: true, dimensionalApplianceDetail: true };
      frontGroup.add(controlRail);
      for (const offset of [-0.32, -0.16, 0, 0.16, 0.32] as const) {
        const button = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 12), hoodDetailMaterial);
        button.rotation.x = Math.PI / 2;
        button.position.set(offset * hood.controlRailWidth, canopyBottom + hood.canopyHeight * 0.3, canopyFront + 0.025);
        button.userData = { applianceCode: sku.masterCode, rangeHoodControl: true, dimensionalApplianceDetail: true };
        frontGroup.add(button);
      }
      for (const side of [-1, 1] as const) {
        const filterX = side * hood.width * 0.18;
        const filter = new THREE.Mesh(new THREE.BoxGeometry(hood.filterWidth, 0.018, hood.filterDepth), hoodFilterMaterial);
        filter.position.set(filterX, canopyBottom + 0.016, 0.025);
        filter.userData = { applianceCode: sku.masterCode, rangeHoodFilter: true, dimensionalApplianceDetail: true };
        frontGroup.add(filter);
        for (const slatOffset of [-0.3, -0.1, 0.1, 0.3] as const) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(hood.filterWidth * 0.82, 0.008, 0.012), hoodDetailMaterial);
          slat.position.set(filterX, canopyBottom + 0.03, slatOffset * hood.filterDepth);
          slat.userData = { applianceCode: sku.masterCode, rangeHoodFilterSlat: true, dimensionalApplianceDetail: true };
          frontGroup.add(slat);
        }
        const light = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.016, 18), hoodLightMaterial);
        light.position.set(side * hood.width * 0.32, canopyBottom + 0.02, hood.depth * 0.2);
        light.userData = { applianceCode: sku.masterCode, rangeHoodTaskLight: true, dimensionalApplianceDetail: true };
        frontGroup.add(light);
      }
    } else {
      const dishwasherToeKickHeight = THREE_D_TOE_KICK * INCH;
      const applianceFaceHeight = isFloorDishwasher ? Math.max(0.2, bodyHeight - dishwasherToeKickHeight) : bodyHeight - 0.06;
      const applianceFace = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.06, applianceFaceHeight, 0.05), applianceMaterial);
      if (isFloorDishwasher) applianceFace.position.y = dishwasherToeKickHeight / 2;
      if (isFloorDishwasher) applianceFace.userData = { applianceCode: sku.masterCode, dishwasherFlushFace: true, floorApplianceFace: true };
      frontGroup.add(applianceFace);
      const rangeLayout = isFreestandingRange ? rangeOvenFrontLayout(bodyHeight) : null;
      if (/FRIDGE/.test(code)) {
        const upperHeight = Math.max(0.2, bodyHeight * 0.72);
        const freezerHeight = Math.max(0.16, bodyHeight - upperHeight - 0.1);
        const refrigeratorDoorWidth = (bodyWidth - 0.1) / 2;
        const applianceHandleMaterial = new THREE.MeshStandardMaterial({ color: "#20262c", roughness: 0.2, metalness: 0.82 });
        for (const side of [-1, 1] as const) {
          const refrigeratorDoor = new THREE.Mesh(new THREE.BoxGeometry(refrigeratorDoorWidth - 0.025, upperHeight, 0.064), applianceMaterial);
          refrigeratorDoor.position.set(side * refrigeratorDoorWidth * 0.5, bodyHeight / 2 - upperHeight / 2 - 0.035, 0.042);
          refrigeratorDoor.userData = { applianceCode: sku.masterCode, refrigeratorDoor: side === -1 ? "left" : "right", applianceFront: true };
          frontGroup.add(refrigeratorDoor);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.042, upperHeight * 0.72, 0.052), applianceHandleMaterial);
          handle.position.set(side * refrigeratorDoorWidth * 0.13, refrigeratorDoor.position.y, 0.092);
          handle.userData = { applianceCode: sku.masterCode, refrigeratorHandle: side === -1 ? "left" : "right", dimensionalApplianceDetail: true };
          frontGroup.add(handle);
        }
        const freezer = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.1, freezerHeight, 0.064), applianceMaterial);
        freezer.position.set(0, -bodyHeight / 2 + freezerHeight / 2 + 0.03, 0.042);
        freezer.userData = { applianceCode: sku.masterCode, refrigeratorFreezer: true, applianceFront: true, ...(isPanelReadyAppliance ? { panelReadyFinish: true } : {}) };
        frontGroup.add(freezer);
        const freezerHandle = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.6, 0.038, 0.05), applianceHandleMaterial);
        freezerHandle.position.set(0, freezer.position.y + freezerHeight * 0.12, 0.093);
        freezerHandle.userData = { applianceCode: sku.masterCode, refrigeratorFreezerHandle: true, dimensionalApplianceDetail: true };
        frontGroup.add(freezerHandle);
        const dispenser = new THREE.Mesh(new THREE.BoxGeometry(refrigeratorDoorWidth * 0.33, upperHeight * 0.22, 0.03), glassMaterial);
        dispenser.position.set(-refrigeratorDoorWidth * 0.5, bodyHeight / 2 - upperHeight * 0.6, 0.088);
        dispenser.userData = { applianceCode: sku.masterCode, refrigeratorDispenser: true, dimensionalApplianceDetail: true };
        frontGroup.add(dispenser);
        const refrigeratorVent = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.52, 0.028, 0.042), applianceHandleMaterial);
        refrigeratorVent.position.set(0, bodyHeight / 2 - 0.045, 0.084);
        refrigeratorVent.userData = { applianceCode: sku.masterCode, refrigeratorTopVent: true, dimensionalApplianceDetail: true };
        frontGroup.add(refrigeratorVent);
        for (const side of [-1, 1] as const) {
          const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.06), applianceHandleMaterial);
          hinge.position.set(side * (bodyWidth * 0.32), bodyHeight / 2 - 0.055, 0.078);
          hinge.userData = { applianceCode: sku.masterCode, refrigeratorHingeCap: side === -1 ? "left" : "right", dimensionalApplianceDetail: true };
          frontGroup.add(hinge);
        }
        const refrigeratorFootMaterial = new THREE.MeshStandardMaterial({ color: "#161a1e", roughness: 0.48, metalness: 0.56 });
        for (const side of [-1, 1] as const) {
          const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.12), refrigeratorFootMaterial);
          foot.position.set(side * (bodyWidth / 2 - 0.12), -bodyHeight / 2 + 0.038, bodyDepth / 2 - 0.1);
          foot.userData = { applianceCode: sku.masterCode, refrigeratorFoot: side === -1 ? "left" : "right", dimensionalApplianceDetail: true };
          cabinet.add(foot);
        }
      } else {
        const openingH = rangeLayout?.openingHeight ?? (isFloorDishwasher
          ? Math.max(0.2, bodyHeight - dishwasherToeKickHeight - 0.22)
          : /SINK/.test(code) ? bodyHeight * 0.56 : bodyHeight * 0.62);
        const openingWidth = isFloorDishwasher ? Math.max(0.2, bodyWidth - 0.14) : bodyWidth * 0.68;
        const opening = new THREE.Mesh(new THREE.BoxGeometry(openingWidth, openingH, 0.064), glassMaterial);
        opening.position.y = rangeLayout?.openingCenterY ?? (isFloorDishwasher ? dishwasherToeKickHeight / 2 : /RANGE|DW|WINE|MW/.test(code) ? -bodyHeight * 0.03 : bodyHeight * 0.04);
        opening.userData = { applianceCode: sku.masterCode, applianceOpening: true, ...(isPanelReadyAppliance ? { panelReadyFinish: true } : {}), ...(isFloorDishwasher ? { dishwasherOpening: true, dishwasherOpeningWidthIn: openingWidth / INCH } : {}) };
        frontGroup.add(opening);
        const isMicrowaveAppliance = /(?:^|[-_])MW|MICROWAVE/.test(code);
        const isOvenAppliance = !isMicrowaveAppliance && /(?:^|[-_])OVEN|SINGLE[-_]?OVEN|DOUBLE[-_]?OVEN/.test(code);
        if (isMicrowaveAppliance || isOvenAppliance) {
          const applianceTrimMaterial = new THREE.MeshStandardMaterial({ color: "#3d444c", roughness: 0.28, metalness: 0.7 });
          const bezelDepth = 0.04;
          const bezelWidth = Math.min(0.08, openingWidth * 0.09);
          const bezelHeight = Math.min(0.08, openingH * 0.1);
          const bezelParts = [
            [openingWidth + bezelWidth * 2, bezelHeight, 0, opening.position.y + openingH / 2 + bezelHeight / 2],
            [openingWidth + bezelWidth * 2, bezelHeight, 0, opening.position.y - openingH / 2 - bezelHeight / 2],
            [bezelWidth, openingH, -openingWidth / 2 - bezelWidth / 2, opening.position.y],
            [bezelWidth, openingH, openingWidth / 2 + bezelWidth / 2, opening.position.y],
          ] as const;
          for (const [bezelW, bezelH, bezelX, bezelY] of bezelParts) {
            const bezel = new THREE.Mesh(new THREE.BoxGeometry(bezelW, bezelH, bezelDepth), applianceTrimMaterial);
            bezel.position.set(bezelX, bezelY, 0.095);
            bezel.userData = { applianceCode: sku.masterCode, applianceBezel: isMicrowaveAppliance ? "microwave" : "oven", dimensionalApplianceDetail: true };
            frontGroup.add(bezel);
          }
          const display = new THREE.Mesh(new THREE.BoxGeometry(openingWidth * 0.32, Math.min(0.05, openingH * 0.12), 0.018), new THREE.MeshStandardMaterial({ color: "#111920", roughness: 0.18, metalness: 0.38 }));
          display.position.set(0, opening.position.y + openingH / 2 + bezelHeight * 0.55, 0.122);
          display.userData = { applianceCode: sku.masterCode, applianceDisplay: isMicrowaveAppliance ? "microwave" : "oven", dimensionalApplianceDetail: true };
          frontGroup.add(display);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(openingWidth * (isMicrowaveAppliance ? 0.42 : 0.62), 0.03, 0.052), applianceTrimMaterial);
          handle.position.set(0, opening.position.y + openingH * 0.3, 0.118);
          handle.userData = { applianceCode: sku.masterCode, applianceDoorHandle: isMicrowaveAppliance ? "microwave" : "oven", dimensionalApplianceDetail: true };
          frontGroup.add(handle);
        }
        if (isFloorDishwasher) {
          const dishwasherDetailMaterial = new THREE.MeshStandardMaterial({ color: "#4a5158", roughness: 0.24, metalness: 0.72 });
          const controlStrip = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.14, 0.075, 0.032), dishwasherDetailMaterial);
          controlStrip.position.set(0, bodyHeight / 2 - 0.055, 0.083);
          controlStrip.userData = { applianceCode: sku.masterCode, dishwasherControlStrip: true, dimensionalApplianceDetail: true };
          frontGroup.add(controlStrip);
          const dishwasherHandle = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.62, 0.032, 0.052), dishwasherDetailMaterial);
          dishwasherHandle.position.set(0, bodyHeight / 2 - 0.14, 0.09);
          dishwasherHandle.userData = { applianceCode: sku.masterCode, dishwasherHandle: true, dimensionalApplianceDetail: true };
          frontGroup.add(dishwasherHandle);
          for (let index = 0; index < 4; index++) {
            const button = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.016, 0.018), new THREE.MeshStandardMaterial({ color: "#171c21", roughness: 0.34, metalness: 0.4 }));
            button.position.set(-bodyWidth * 0.14 + index * bodyWidth * 0.09, bodyHeight / 2 - 0.055, 0.106);
            button.userData = { applianceCode: sku.masterCode, dishwasherControlButton: index + 1, dimensionalApplianceDetail: true };
            frontGroup.add(button);
          }
          const dishwasherDoorReveal = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.2, 0.018, 0.02), dishwasherDetailMaterial);
          dishwasherDoorReveal.position.set(0, bodyHeight * 0.05, 0.083);
          dishwasherDoorReveal.userData = { applianceCode: sku.masterCode, dishwasherDoorReveal: true, dimensionalApplianceDetail: true };
          frontGroup.add(dishwasherDoorReveal);
        }
      }
      if (rangeLayout) {
        const storageDrawer = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.8, rangeLayout.drawerHeight, 0.066), applianceMaterial);
        storageDrawer.position.set(0, rangeLayout.drawerCenterY, 0.038);
        storageDrawer.userData = { applianceCode: sku.masterCode, rangeStorageDrawer: true };
        frontGroup.add(storageDrawer);
        const cooktop = rangeCooktopLayout(bodyWidth, bodyDepth, bodyHeight, bottom, rangeAppearance?.controlPosition ?? "rear");
        const rangeProfile = freestandingRangeHeightProfile(bottom, bodyHeight);
        const cooktopSurface = new THREE.Mesh(
          new THREE.BoxGeometry(cooktop.cooktopWidth, cooktop.cooktopThickness, cooktop.cooktopDepth),
          new THREE.MeshStandardMaterial({ color: "#20262d", roughness: 0.2, metalness: 0.48 }),
        );
        cooktopSurface.position.set(0, cooktop.topY, 0);
        cooktopSurface.userData = { applianceCode: sku.masterCode, rangeCooktop: true, rangeControlPosition: cooktop.controlPosition, ...(cooktop.flatFrontControlTop ? { rangeFrontControlFlatCooktop: true } : {}) };
        cabinet.add(cooktopSurface);
        for (const burnerCenter of cooktop.burnerCenters) {
          const burner = new THREE.Mesh(
            new THREE.CylinderGeometry(cooktop.burnerRadius, cooktop.burnerRadius, 0.026, 24),
            new THREE.MeshStandardMaterial({ color: "#11151a", roughness: 0.25, metalness: 0.58 }),
          );
          burner.position.set(burnerCenter.x, cooktop.cookingSurfaceY + 0.013, burnerCenter.z);
          burner.userData = { applianceCode: sku.masterCode, rangeBurner: true, rangeFuel: rangeAppearance?.fuel ?? "electric", rangeCooktopStyle: rangeAppearance?.cooktopStyle ?? "electric-glass" };
          cabinet.add(burner);
          if (rangeAppearance?.cooktopStyle === "gas-grate") {
            for (const rotation of [0, Math.PI / 2]) {
              const grate = new THREE.Mesh(
                new THREE.BoxGeometry(cooktop.burnerRadius * 1.75, 0.018, 0.026),
                new THREE.MeshStandardMaterial({ color: "#14191e", roughness: 0.34, metalness: 0.56 }),
              );
              grate.rotation.y = rotation;
              grate.position.set(burnerCenter.x, cooktop.cookingSurfaceY + 0.034, burnerCenter.z);
              grate.userData = { applianceCode: sku.masterCode, rangeGasGrate: true, dimensionalApplianceDetail: true };
              cabinet.add(grate);
            }
          }
        }
        const frontControlRange = rangeAppearance?.controlPosition === "front";
        if (rangeAppearance?.backPanel !== "none") {
          // A rear-control freestanding range keeps its control panel on a
          // backguard above the shared 34½-inch cooktop line.
          const backguard = new THREE.Mesh(
            new THREE.BoxGeometry(bodyWidth * 0.76, rangeProfile.backguardHeight, 0.075),
            new THREE.MeshStandardMaterial({ color: "#242a31", roughness: 0.3, metalness: 0.62 }),
          );
          backguard.position.set(0, rangeProfile.backguardTopY - rangeProfile.backguardHeight / 2, -bodyDepth * 0.28);
          backguard.userData = { applianceCode: sku.masterCode, rangeBackguard: true, rangeBackguardTopIn: rangeProfile.backguardTopIn, rangeControlPosition: "rear" };
          cabinet.add(backguard);
          const controls = new THREE.Mesh(
            new THREE.BoxGeometry(bodyWidth * 0.56, Math.min(0.13, rangeProfile.backguardHeight * 0.22), 0.026),
            new THREE.MeshStandardMaterial({ color: rangeAppearance?.controlColor ?? "#0c1015", roughness: 0.24, metalness: 0.54 }),
          );
          controls.position.set(0, rangeProfile.backguardTopY - rangeProfile.backguardHeight * 0.38, -bodyDepth * 0.28 + 0.052);
          controls.userData = { applianceCode: sku.masterCode, rangeBackguardControlPanel: true, rangeControlPosition: "rear" };
          cabinet.add(controls);
          const display = new THREE.Mesh(
            new THREE.BoxGeometry(bodyWidth * 0.18, 0.045, 0.016),
            new THREE.MeshStandardMaterial({ color: "#101923", roughness: 0.2, metalness: 0.38 }),
          );
          display.position.set(0, rangeProfile.backguardTopY - rangeProfile.backguardHeight * 0.25, -bodyDepth * 0.28 + 0.095);
          display.userData = { applianceCode: sku.masterCode, rangeRearControlDisplay: true, rangeControlPosition: "rear", dimensionalApplianceDetail: true };
          cabinet.add(display);
        } else {
          const controls = new THREE.Mesh(
            new THREE.BoxGeometry(bodyWidth * 0.76, 0.12, 0.052),
            new THREE.MeshStandardMaterial({ color: rangeAppearance?.controlColor ?? "#0c1015", roughness: 0.24, metalness: 0.54 }),
          );
          controls.position.set(0, bodyHeight / 2 - 0.105, 0.088);
          controls.userData = { applianceCode: sku.masterCode, rangeFrontControlPanel: true, rangeControlPosition: "front" };
          frontGroup.add(controls);
          const display = new THREE.Mesh(
            new THREE.BoxGeometry(bodyWidth * 0.16, 0.045, 0.016),
            new THREE.MeshStandardMaterial({ color: "#101923", roughness: 0.2, metalness: 0.38 }),
          );
          display.position.set(0, bodyHeight / 2 - 0.09, 0.121);
          display.userData = { applianceCode: sku.masterCode, rangeFrontControlDisplay: true, rangeControlPosition: "front", dimensionalApplianceDetail: true };
          frontGroup.add(display);
        }
        const knobMaterial = new THREE.MeshStandardMaterial({ color: "#d8dce0", roughness: 0.18, metalness: 0.86 });
        const gasRange = rangeAppearance?.fuel === "gas";
        const controlCount = rangeAppearance?.controlCount ?? (gasRange ? 5 : 4);
        const controlRadius = gasRange ? 0.033 : 0.027;
        for (let index = 0; index < controlCount; index++) {
          const knob = new THREE.Mesh(new THREE.CylinderGeometry(controlRadius, controlRadius, 0.026, 16), knobMaterial);
          knob.rotation.x = Math.PI / 2;
          knob.position.set(-bodyWidth * 0.28 + index * bodyWidth * (controlCount === 5 ? 0.14 : 0.186), bodyHeight / 2 - 0.105, 0.087);
          knob.userData = { applianceCode: sku.masterCode, rangeControlKnob: index + 1, rangeControlType: gasRange ? "gas-knob" : "electric-control", rangeControlPosition: frontControlRange ? "front" : "rear", dimensionalApplianceDetail: true };
          frontGroup.add(knob);
        }
        const ovenHandle = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.62, 0.038, 0.052), knobMaterial);
        ovenHandle.position.set(0, rangeLayout.openingCenterY + rangeLayout.openingHeight * 0.34, 0.093);
        ovenHandle.userData = { applianceCode: sku.masterCode, rangeOvenHandle: true, dimensionalApplianceDetail: true };
        frontGroup.add(ovenHandle);

        // A merged island countertop can be the closest visible raycast result
        // near a range opening. Give each range its own non-rendering envelope so
        // clicks anywhere on the stove resolve to its saved placement identity.
        const selectionHitbox = new THREE.Mesh(
          new THREE.BoxGeometry(bodyWidth, bodyHeight, bodyDepth),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
        );
        selectionHitbox.userData = {
          applianceRangeSelectionHitbox: true,
          cabinetFront: true,
          selectionOnly: true,
        };
        cabinet.add(selectionHitbox);
      }
      const control = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth * 0.76, Math.min(0.08, bodyHeight * 0.12), 0.066), new THREE.MeshStandardMaterial({ color: rangeAppearance?.controlColor ?? "#3b4147", roughness: 0.3, metalness: 0.45 }));
      control.position.y = bodyHeight / 2 - Math.min(0.1, bodyHeight * 0.14);
      frontGroup.add(control);
    }

    // Range catalog photos are not orthographic product fronts and visibly
    // conflict with the modeled cooktop, knobs, oven glass, handle, feet, and
    // backguard. Ranges therefore use the single measured procedural assembly;
    // product imagery remains available for other appliance types.
    const originalVisualUrl = isFreestandingRange ? null : threeDApplianceFrontVisualUrl(sku);
    if (originalVisualUrl) {
      // Vitest builds the deterministic mesh graph without a DOM. Preserve the
      // front plane and its selected-image contract there, while only requesting
      // the browser image texture in a real WebGL document context.
      const originalTexture = typeof document === "undefined"
        ? null
        : loadApplianceFrontTexture(originalVisualUrl, sku.applianceFinish);
      if (originalTexture) {
        originalTexture.colorSpace = THREE.SRGBColorSpace;
        originalTexture.minFilter = THREE.LinearFilter;
      }
      const rangeFootClearance = isFreestandingRange ? Math.min(0.12, bodyHeight * 0.06) : 0;
      const originalFront = new THREE.Mesh(
        new THREE.PlaneGeometry(
          Math.max(0.12, bodyWidth - 0.035),
          Math.max(0.12, bodyHeight - 0.035 - rangeFootClearance),
        ),
        new THREE.MeshBasicMaterial({ map: originalTexture, transparent: true, alphaTest: 0.02, side: THREE.FrontSide, depthWrite: false }),
      );
      // frontGroup already sits at the true front plane. This small offset shows
      // the original product visual without changing envelope or placement.
      originalFront.position.set(0, rangeFootClearance / 2, 0.085);
      originalFront.userData = {
        applianceCode: sku.masterCode,
        originalProductVisual: true,
        originalProductVisualUrl: originalVisualUrl,
        ...(isFreestandingRange ? { freestandingRangeProductVisual: true, rangeFootClearanceIn: rangeFootClearance / INCH } : {}),
        catalogEnvelope: { widthIn, heightIn, depthIn, mountBottomIn: bottom, rotation },
      };
      frontGroup.add(originalFront);
    }
  } else if (isOvenCabinet) {
    // An oven cabinet is a finished tall enclosure. Its door zone, appliance
    // cut-out, and each drawer row are taken from the saved 2D configuration.
    const surround = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.06, bodyHeight - 0.06, 0.045), faceMaterial);
    frontGroup.add(surround);
    const ovenLayout = resolvedThreeDOvenLayout({
      height: sku.height,
      description: sku.description,
      numberOfDoors: sku.numberOfDoors,
      numberOfDrawers: sku.numberOfDrawers,
      doorHeight: sku.doorHeight,
      drawerHeight: sku.drawerHeight,
      drawerLayout: sku.drawerLayout,
      openingType: sku.openingType,
      ovenType: sku.ovenType,
      sourceOvenDrawerLayout: sku.sourceOvenDrawerLayout,
    });
    const applianceMaterial = new THREE.MeshStandardMaterial({ color: "#c7cbd0", roughness: 0.24, metalness: 0.62 });
    const glassMaterial = new THREE.MeshStandardMaterial({ color: "#1f2933", roughness: 0.18, metalness: 0.35 });
    let zoneTop = bodyHeight / 2 - 0.04;
    const addDoors = (height: number) => {
      if (!height || !ovenLayout.doorCount) return;
      const doorWidth = (bodyWidth - 0.08) / ovenLayout.doorCount;
      for (let i = 0; i < ovenLayout.doorCount; i++) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.03, Math.max(0.08, height - 0.025), 0.052), faceMaterial);
        door.position.set(-bodyWidth / 2 + 0.04 + doorWidth * (i + 0.5), zoneTop - height / 2, woodDoorPhotograph ? recessedWoodFrontZ(0.066, 0.052) : 0.035);
        door.userData = { cabinetFront: true, ovenCabinetDoor: true, flushPhysicalFace: true };
        frontGroup.add(door);
        addShakerFrame(doorWidth - 0.03, Math.max(0.08, height - 0.025), door.position.x, door.position.y, 0.066);
        addFaceShadow(doorWidth - 0.03, Math.max(0.08, height - 0.025), door.position.x, door.position.y);
        addPull(doorWidth - 0.03, Math.max(0.08, height - 0.025), door.position.x, door.position.y, false, 0.086, "upper", i === 0 ? "left" : "right");
      }
      zoneTop -= height;
    };
    const addSingleOvenFiller = () => {
      if (sku.ovenType !== "single") return;
      const fillerHeight = 3 * INCH;
      const filler = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth - 0.06, fillerHeight, 0.048), bodyMaterial);
      filler.position.set(0, zoneTop - fillerHeight / 2, 0.032);
      filler.userData = { ovenTowerFiller: true, fillerHeightIn: 3, selectedFinishSideSkin: true };
      frontGroup.add(filler);
      zoneTop -= fillerHeight;
    };
    const addDrawers = () => {
      for (const row of ovenLayout.drawerRows) {
        const drawerWidth = (bodyWidth - 0.08) / row.count;
        for (let column = 0; column < row.count; column++) {
          const drawer = new THREE.Mesh(new THREE.BoxGeometry(drawerWidth - 0.025, Math.max(0.08, row.height - 0.025), 0.052), faceMaterial);
          drawer.position.set(-bodyWidth / 2 + 0.04 + drawerWidth * (column + 0.5), zoneTop - row.height / 2, woodDoorPhotograph ? recessedWoodFrontZ(0.066, 0.052) : 0.035);
          drawer.userData = { cabinetFront: true, cabinetDrawerFront: true, ovenCabinetDrawer: true, flushPhysicalFace: true };
          frontGroup.add(drawer);
          addDrawerReveal(drawerWidth - 0.025, Math.max(0.08, row.height - 0.025), drawer.position.x, drawer.position.y);
          addShakerFrame(drawerWidth - 0.025, Math.max(0.08, row.height - 0.025), drawer.position.x, drawer.position.y, 0.066, 0, false, "drawer");
          addFaceShadow(drawerWidth - 0.025, Math.max(0.08, row.height - 0.025), drawer.position.x, drawer.position.y);
          addPull(drawerWidth - 0.025, Math.max(0.08, row.height - 0.025), drawer.position.x, drawer.position.y, true);
        }
        zoneTop -= row.height;
      }
    };
    const addOvenCutout = () => {
      const ovenOpeningWidth = ovenOpeningGeometry(bodyWidth / INCH, sku.ovenType).width * INCH;
      const oven = new THREE.Mesh(new THREE.BoxGeometry(ovenOpeningWidth, ovenLayout.openingHeight, 0.07), applianceMaterial);
      oven.position.set(0, zoneTop - ovenLayout.openingHeight / 2, 0.032);
      oven.userData = { ovenOpeningWidthIn: ovenOpeningWidth / INCH, singleOvenInsetIn: ovenOpeningGeometry(bodyWidth / INCH, sku.ovenType).horizontalInset };
      frontGroup.add(oven);
      const ovenUnitHeight = ovenLayout.openingHeight / ovenLayout.ovenCount;
      for (let i = 0; i < ovenLayout.ovenCount; i++) {
        const unitCenterY = zoneTop - ovenUnitHeight * (i + 0.5);
        const applianceDoor = new THREE.Mesh(new THREE.BoxGeometry(ovenOpeningWidth - 0.045, Math.max(0.08, ovenUnitHeight - 0.03), 0.038), applianceMaterial);
        applianceDoor.position.set(0, unitCenterY, 0.07);
        applianceDoor.userData = { ovenCabinetApplianceDoor: true, ovenUnit: i + 1, ovenUnitCount: ovenLayout.ovenCount };
        frontGroup.add(applianceDoor);
        const controlBand = new THREE.Mesh(new THREE.BoxGeometry(ovenOpeningWidth * 0.84, Math.min(0.06, ovenUnitHeight * 0.13), 0.052), new THREE.MeshStandardMaterial({ color: "#4b535b", roughness: 0.28, metalness: 0.58 }));
        controlBand.position.set(0, unitCenterY + ovenUnitHeight * 0.34, 0.094);
        controlBand.userData = { ovenControlBand: true, ovenUnit: i + 1 };
        frontGroup.add(controlBand);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(ovenOpeningWidth * 0.74, Math.max(0.08, ovenUnitHeight * 0.48), 0.078), glassMaterial);
        glass.position.set(0, unitCenterY - ovenUnitHeight * 0.055, 0.102);
        glass.userData = { ovenGlassDoor: true, ovenUnit: i + 1, ovenUnitCount: ovenLayout.ovenCount };
        frontGroup.add(glass);
        const ovenHandle = new THREE.Mesh(new THREE.BoxGeometry(ovenOpeningWidth * 0.62, 0.026, 0.03), hardwareMaterial);
        ovenHandle.position.set(0, unitCenterY - ovenUnitHeight * 0.32, 0.132);
        ovenHandle.userData = { ovenDoorHandle: true, ovenUnit: i + 1, ovenUnitCount: ovenLayout.ovenCount };
        frontGroup.add(ovenHandle);
      }
      zoneTop -= ovenLayout.openingHeight;
    };
    if (sku.ovenType === "single") {
      addDoors(ovenLayout.doorZone);
      addSingleOvenFiller();
      addOvenCutout();
      addDrawers();
    } else if (ovenLayout.openingPosition === "top") {
      addOvenCutout();
      addDoors(ovenLayout.doorZone);
      addDrawers();
    } else if (ovenLayout.openingPosition === "bottom") {
      addDoors(ovenLayout.doorZone);
      addDrawers();
      addOvenCutout();
    } else {
      addDoors(ovenLayout.doorZone);
      addOvenCutout();
      addDrawers();
    }
  } else if (isTall && !pantryLayout && /pantry/i.test(`${sku.masterCode} ${sku.description ?? ""}`)) {
    // A two-door pantry is one tall lower door plus one upper door. Wider pantry
    // models, or records explicitly configured with four doors, retain paired
    // leaves in both the upper and lower openings.
    const lowerDoorHeight = Math.min(bodyHeight - 0.1, 54 * INCH);
    const upperDoorHeight = Math.max(0.2, bodyHeight - lowerDoorHeight - 0.1);
    const doorsPerRow = threeDTallPantryDoorsPerRow(sku);
    const addPantryRow = (height: number, centerY: number, row: "lower" | "upper") => {
      const sideInset = woodDoorPhotograph ? PANTRY_CORNER_INSET : 0.04;
      const columns = woodDoorPhotograph
        ? threeDCabinetFrontColumnLayout(bodyWidth - sideInset * 2, doorsPerRow, { flushOuter: true, flushCenter: false })
        : null;
      const leafGap = woodDoorPhotograph ? 0 : 0.03;
      const doorWidth = columns?.columnWidth ?? (bodyWidth - sideInset * 2) / doorsPerRow;
      for (let i = 0; i < doorsPerRow; i++) {
        const leafWidth = columns ? doorWidth : doorWidth - leafGap;
        const door = new THREE.Mesh(new THREE.BoxGeometry(leafWidth, Math.max(0.08, height - 0.025), 0.052), faceMaterial);
        const centerX = columns
          ? columns.centerX(i)
          : -bodyWidth / 2 + sideInset + ((bodyWidth - sideInset * 2) / doorsPerRow) * (i + 0.5);
        door.position.set(centerX, centerY, woodDoorPhotograph ? recessedWoodFrontZ(0.066, 0.052) : 0.035);
        door.userData = { cabinetFront: true, pantryDoorSet: row, pantryDoorsPerRow: doorsPerRow, flushPhysicalFace: true };
        frontGroup.add(door);
        addShakerFrame(leafWidth, Math.max(0.08, height - 0.025), door.position.x, door.position.y, 0.066);
        addFaceShadow(leafWidth, Math.max(0.08, height - 0.025), door.position.x, door.position.y);
        addPull(doorWidth - 0.03, Math.max(0.08, height - 0.025), door.position.x, door.position.y, false, 0.086, row, doorsPerRow === 1 ? singleDoorHinge : null);
        if (columns && i > 0 && columns.centerGap > 0.002) {
          const seam = new THREE.Mesh(
            new THREE.BoxGeometry(columns.centerGap, Math.max(0.08, height - 0.025), 0.012),
            shadowRevealMaterial.clone(),
          );
          (seam.material as THREE.MeshStandardMaterial).opacity = 0.92;
          (seam.material as THREE.MeshStandardMaterial).depthWrite = true;
          seam.position.set(centerX - columns.columnWidth / 2 - columns.centerGap / 2, centerY, 0.11);
          seam.userData = { cabinetDoorSeam: true, pantryDoorSeam: true };
          frontGroup.add(seam);
        }
      }
    };
    addPantryRow(lowerDoorHeight, -bodyHeight / 2 + 0.05 + lowerDoorHeight / 2, "lower");
    addPantryRow(upperDoorHeight, bodyHeight / 2 - 0.05 - upperDoorHeight / 2, "upper");
  } else if (specialty.kind === "wall-angle-end") {
    // The hypotenuse is the only door. It faces the room and tapers toward the
    // open end; the full-depth side stays against the neighboring cabinet.
    const hand: WallAngleEndHand = sku.wallAngleEndHand === "left" ? "left" : "right";
    const { plan, toFeet } = wallAngleEndFeet(widthIn, depthIn, hand);
    const face = plan.doorFace;
    const center = toFeet(face.midpoint);
    const doorThickness = 0.052;
    const outwardOffset = 0.029;
    const doorCenter = {
      x: center.x + face.outward.x * outwardOffset,
      z: center.z + face.outward.z * outwardOffset,
    };
    const doorHeight = Math.max(0.2, bodyHeight - 0.1);
    const doorWidth = Math.max(0.12, face.length * INCH - 0.03);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, doorThickness),
      sku.glassDoor ? glassDoorMaterial : faceMaterial,
    );
    door.position.set(doorCenter.x, 0, doorCenter.z);
    door.rotation.y = face.rotationY;
    door.userData = {
      specialtyProfile: "angled-wall",
      angledWallDoor: true,
      wallAngleEndHand: hand,
      flushPhysicalFace: true,
      cabinetFront: true,
      ...(sku.glassDoor ? { glassCabinetDoor: true, linkedGlassDoorAddon: true } : {}),
    };
    frontGroup.add(door);
    addShakerFrame(
      doorWidth,
      doorHeight,
      doorCenter.x + face.outward.x * 0.034,
      0,
      doorCenter.z + face.outward.z * 0.034,
      face.rotationY,
      Boolean(sku.glassDoor),
    );
    if (!oversizedCatalogPull(hardwareStyle(surfaceTextures?.hardwareStyleId).doorPiece)) {
    const pullLength = Math.min(Math.max(0.12, doorHeight * 0.28), 0.86);
    const localX = { x: Math.cos(face.rotationY), z: -Math.sin(face.rotationY) };
    const pullAlong = face.openSign * Math.max(0.04, doorWidth / 2 - 1.25 * INCH);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.022, pullLength, 0.026), hardwareMaterial);
    pull.position.set(
      doorCenter.x + localX.x * pullAlong + face.outward.x * 0.058,
      doorPullCenterOffsetFromFaceCenterIn({
        faceHeightIn: doorHeight / INCH,
        pullLengthIn: pullLength / INCH,
        anchor: "bottom",
      }) * INCH,
      doorCenter.z + localX.z * pullAlong + face.outward.z * 0.058,
    );
    pull.rotation.y = face.rotationY;
    pull.userData = {
      cabinetHardware: true,
      cabinetPull: "door",
      diagonalDoorPull: true,
      verticalPull: true,
      wallAngleEndHand: hand,
    };
    frontGroup.add(pull);
    }
    if (sku.glassDoor) {
      const shelfCount = Math.max(0, Math.min(4, Math.round(sku.adjustableShelfCount ?? 0)));
      const shelfDepth = Math.max(0.08, bodyDepth * 0.28);
      const shelfRecess = shelfDepth / 2 + 0.065;
      for (let shelfIndex = 0; shelfIndex < shelfCount; shelfIndex += 1) {
        const shelf = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.08, doorWidth * 0.72), 0.024, shelfDepth),
          new THREE.MeshStandardMaterial({ color: "#d5c7ad", roughness: 0.62, metalness: 0.01 }),
        );
        shelf.position.set(
          doorCenter.x - face.outward.x * shelfRecess,
          -doorHeight / 2 + (doorHeight * (shelfIndex + 1)) / (shelfCount + 1),
          doorCenter.z - face.outward.z * shelfRecess,
        );
        shelf.rotation.y = face.rotationY;
        shelf.userData = { visibleThroughGlassDoor: true, diagonalGlassShelf: shelfIndex + 1 };
        frontGroup.add(shelf);
      }
    }
  } else if (specialty.kind === "diagonal-corner") {
    // Match the 2D diagonal corner: a square corner body with two center-meeting
    // doors on the actual 45-degree clipped front—not in the center plane of the
    // square body. Keeping these faces on the diagonal is particularly important
    // for LS3612: a centered pair makes a correct 36×36 Lazy Susan look like an
    // ordinary rectangular base from the mobile orbit camera.
    const diagonalWidth = angledWallProfile
      ? triangleCornerFrontWidth(bodyWidth, bodyDepth)
      : diagonalCornerFrontWidth(bodyWidth, bodyDepth);
    const diagonalDoorCount = angledWallProfile
      ? 1
      : sku.numberOfDoors != null && sku.numberOfDoors > 0
        ? Math.min(2, Math.max(1, Math.round(sku.numberOfDoors)))
        : 2;
    const diagonalDoorWidth = diagonalWidth / diagonalDoorCount;
    const diagonalDoorHeight = Math.max(0.2, bodyHeight - 0.1);
    const angledWallFace = angledWallProfile ? triangleCornerFrontPose(bodyWidth, bodyDepth, undefined, sku.angleEndHand === "left" ? "left" : "right") : null;
    const diagonalFaceCenterX = angledWallFace?.x ?? bodyWidth / 4;
    const diagonalFaceCenterZ = angledWallFace?.z ?? bodyDepth / 4;
    const diagonalFaceNormal = angledWallProfile ? 0 : Math.SQRT1_2 * 0.045;
    const tangentOffset = diagonalDoorWidth / 2;
    const directions = diagonalDoorCount === 1 ? [0] : [-1, 1];
    for (const direction of directions) {
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(diagonalDoorWidth - 0.03, diagonalDoorHeight, 0.052),
        sku.glassDoor ? glassDoorMaterial : faceMaterial,
      );
      door.position.set(
        diagonalFaceCenterX + direction * Math.SQRT1_2 * tangentOffset + diagonalFaceNormal,
        0,
        diagonalFaceCenterZ - direction * Math.SQRT1_2 * tangentOffset + diagonalFaceNormal,
      );
      door.rotation.y = angledWallFace?.rotation ?? Math.PI / 4;
      door.userData = angledWallProfile
        ? { specialtyProfile: "angled-wall", angledWallDoor: true, flushPhysicalFace: true, cabinetFront: true }
        : { specialtyProfile: "diagonal-corner", diagonalDoor: direction === -1 ? "left" : "right", cabinetFront: true, flushPhysicalFace: true };
      if (sku.glassDoor) {
        door.userData = { ...door.userData, glassCabinetDoor: true, linkedGlassDoorAddon: true };
      }
      frontGroup.add(door);
      addShakerFrame(
        diagonalDoorWidth - 0.03,
        diagonalDoorHeight,
        door.position.x + (angledWallFace?.normalX ?? 0) * 0.034,
        door.position.y,
        door.position.z + (angledWallFace?.normalZ ?? 1) * 0.034,
        door.rotation.y,
	      Boolean(sku.glassDoor),
      );
      if (diagonalDoorCount === 1 && !oversizedCatalogPull(hardwareStyle(surfaceTextures?.hardwareStyleId).doorPiece)) {
        const pullLength = Math.min(Math.max(0.12, diagonalDoorHeight * 0.28), 0.86);
        const normalX = Math.sin(door.rotation.y);
        const normalZ = Math.cos(door.rotation.y);
        const hardwarePosition = normalizeDoorHardwareFramePosition(sku.hardwarePosition ?? sku.handleSide ?? "auto");
        const handleSide = hardwarePosition === "left" ? -1 : hardwarePosition === "right" ? 1 : sku.swing === "right" ? -1 : 1;
        const faceWidth = diagonalDoorWidth - 0.03;
        const pullOffset = doorHardwareOffsetFromFaceCenterIn(
          faceWidth / INCH,
          handleSide < 0 ? "left" : handleSide > 0 ? "right" : "center",
          profileFrameWidthIn,
        ) * INCH;
        const tangentX = Math.cos(door.rotation.y);
        const tangentZ = -Math.sin(door.rotation.y);
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.022, pullLength, 0.026), hardwareMaterial);
        pull.position.set(
          door.position.x + tangentX * pullOffset + normalX * 0.058,
          door.position.y + doorPullCenterOffsetFromFaceCenterIn({
            faceHeightIn: diagonalDoorHeight / INCH,
            pullLengthIn: pullLength / INCH,
            anchor: placement === "wall" ? "bottom" : "top",
          }) * INCH,
          door.position.z + tangentZ * pullOffset + normalZ * 0.058,
        );
        pull.rotation.y = door.rotation.y;
        pull.userData = { cabinetHardware: true, cabinetPull: "door", diagonalDoorPull: true, verticalPull: true, pullEdge: hardwarePosition === "auto" || hardwarePosition === "paired" ? "opposite-hinge" : hardwarePosition, hingeSide: singleDoorHinge, handleSide: hardwarePosition === "auto" || hardwarePosition === "paired" ? singleDoorHinge === "left" ? "right" : "left" : hardwarePosition, hardwarePosition, frameWidthIn: profileFrameWidthIn, frameCenterInsetIn: profileFrameWidthIn / 2, dimensionalCabinetDetail: true };
        frontGroup.add(pull);
        for (const offset of [-1, 1] as const) {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 10), hardwareMaterial);
          stem.rotation.set(Math.PI / 2, door.rotation.y, 0);
          stem.position.set(pull.position.x, pull.position.y + offset * pullLength * 0.34, pull.position.z - 0.018);
          stem.userData = { cabinetHardwareMount: true, diagonalDoorPullMount: true };
          frontGroup.add(stem);
        }
      } else if (hardwareStyle(surfaceTextures?.hardwareStyleId).doorPiece !== "none" && !oversizedCatalogPull(hardwareStyle(surfaceTextures?.hardwareStyleId).doorPiece)) {
        // Paired diagonal doors carry a vertical pull on each inner stile.
        const pullLength = Math.min(Math.max(0.12, diagonalDoorHeight * 0.28), 0.86);
        const normalX = Math.sin(door.rotation.y);
        const normalZ = Math.cos(door.rotation.y);
        const hardwarePosition = normalizeDoorHardwareFramePosition(sku.hardwarePosition ?? sku.handleSide ?? "auto");
        const meetingSide = direction < 0 ? "right" : "left";
        const handleSideName = hardwarePosition === "left" || hardwarePosition === "right" ? hardwarePosition : meetingSide;
        const faceWidth = diagonalDoorWidth - 0.03;
        const pullOffset = doorHardwareOffsetFromFaceCenterIn(faceWidth / INCH, handleSideName, profileFrameWidthIn) * INCH;
        const tangentX = Math.cos(door.rotation.y);
        const tangentZ = -Math.sin(door.rotation.y);
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.022, pullLength, 0.026), hardwareMaterial);
        pull.position.set(
          door.position.x + tangentX * pullOffset + normalX * 0.058,
          door.position.y + doorPullCenterOffsetFromFaceCenterIn({
            faceHeightIn: diagonalDoorHeight / INCH,
            pullLengthIn: pullLength / INCH,
            anchor: placement === "wall" ? "bottom" : "top",
          }) * INCH,
          door.position.z + tangentZ * pullOffset + normalZ * 0.058,
        );
        pull.rotation.y = door.rotation.y;
        pull.userData = {
          cabinetHardware: true,
          cabinetPull: "door",
          diagonalDoorPull: true,
          verticalPull: true,
          pullEdge: "opposite-hinge",
          handleSide: handleSideName,
          pullVerticalAnchor: placement === "wall" ? "bottom" : "top",
          hardwarePosition,
          frameWidthIn: profileFrameWidthIn,
          frameCenterInsetIn: profileFrameWidthIn / 2,
          dimensionalCabinetDetail: true,
        };
        frontGroup.add(pull);
      }
    }
    if (sku.glassDoor) {
	      const shelfCount = Math.max(0, Math.min(4, Math.round(sku.adjustableShelfCount ?? 0)));
	      const shelfDepth = Math.max(0.08, bodyDepth * 0.28);
	      const shelfNormalX = angledWallFace?.normalX ?? Math.SQRT1_2;
	      const shelfNormalZ = angledWallFace?.normalZ ?? Math.SQRT1_2;
	      const shelfRecess = shelfDepth / 2 + 0.065;
	      for (let shelfIndex = 0; shelfIndex < shelfCount; shelfIndex += 1) {
	        const shelf = new THREE.Mesh(
	          new THREE.BoxGeometry(Math.max(0.08, diagonalWidth * 0.72), 0.024, shelfDepth),
	          new THREE.MeshStandardMaterial({ color: "#d5c7ad", roughness: 0.62, metalness: 0.01 }),
	        );
	        shelf.position.set(
	          diagonalFaceCenterX - shelfNormalX * shelfRecess,
	          -diagonalDoorHeight / 2 + (diagonalDoorHeight * (shelfIndex + 1)) / (shelfCount + 1),
	          diagonalFaceCenterZ - shelfNormalZ * shelfRecess,
	        );
        shelf.rotation.y = angledWallFace?.rotation ?? Math.PI / 4;
        shelf.userData = { visibleThroughGlassDoor: true, diagonalGlassShelf: shelfIndex + 1 };
        frontGroup.add(shelf);
      }
    }
  } else if (specialty.kind === "triangle-corner") {
    // A WTC/BTC and the AW1230 angled-wall profile use the true triangular
    // hypotenuse: its full diagonal is the angled
    // front, not the shorter clipped face used by a diagonal wall corner.
    const triangleWidth = triangleCornerFrontWidth(bodyWidth, bodyDepth);
    const triangleDoorWidth = triangleWidth / 2;
    const triangleDoorHeight = Math.max(0.2, bodyHeight - 0.1);
    const triangleFace = triangleCornerFrontPose(bodyWidth, bodyDepth);
    const tangentOffset = triangleDoorWidth / 2;
    for (const direction of [-1, 1] as const) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(triangleDoorWidth - 0.03, triangleDoorHeight, 0.052), faceMaterial);
      door.position.set(
        triangleFace.x + direction * triangleFace.tangentX * tangentOffset,
        0,
        triangleFace.z + direction * triangleFace.tangentZ * tangentOffset,
      );
      door.rotation.y = triangleFace.rotation;
      door.userData = { specialtyProfile: "triangle-corner", triangleDoor: direction === -1 ? "left" : "right", cabinetFront: true, flushPhysicalFace: true };
      frontGroup.add(door);
      addShakerFrame(
        triangleDoorWidth - 0.03,
        triangleDoorHeight,
        door.position.x + triangleFace.normalX * 0.034,
        door.position.y,
        door.position.z + triangleFace.normalZ * 0.034,
        door.rotation.y,
      );
    }
  } else if (specialty.kind === "l-corner") {
    // Preserve the restored 2D Lazy Susan L-outline: each door sits on one
    // exposed 12-inch leg, rather than introducing a diagonal front in 3D.
    const lShape = lCornerCarcassParts(bodyWidth, bodyDepth, lCornerLegRatio);
    const faceHeight = Math.max(0.2, bodyHeight - 0.1);
    const exposedFrontWidth = Math.max(0.2, bodyWidth - lShape.sideLeg.width);
    const backFrontZ = lShape.backLeg.z + lShape.backLeg.depth / 2 + 0.03;
    const backDoor = new THREE.Mesh(new THREE.BoxGeometry(exposedFrontWidth - 0.09, faceHeight, 0.052), faceMaterial);
    backDoor.position.set(bodyWidth / 2 - exposedFrontWidth / 2, 0, backFrontZ);
    backDoor.userData = { specialtyProfile: "l-corner", lCornerDoor: "back-leg", cabinetFront: true, flushPhysicalFace: true };
    frontGroup.add(backDoor);
    addShakerFrame(exposedFrontWidth - 0.09, faceHeight, backDoor.position.x, backDoor.position.y, backDoor.position.z + 0.034);

    const sideFrontX = lShape.sideLeg.x + lShape.sideLeg.width / 2 + 0.03;
    const sideDoor = new THREE.Mesh(new THREE.BoxGeometry(lShape.sideLeg.depth - 0.09, faceHeight, 0.052), faceMaterial);
    sideDoor.position.set(sideFrontX, 0, lShape.sideLeg.z);
    sideDoor.rotation.y = Math.PI / 2;
    sideDoor.userData = { specialtyProfile: "l-corner", lCornerDoor: "side-leg", cabinetFront: true, flushPhysicalFace: true };
    frontGroup.add(sideDoor);
    addShakerFrame(lShape.sideLeg.depth - 0.09, faceHeight, sideDoor.position.x + 0.034, sideDoor.position.y, sideDoor.position.z, sideDoor.rotation.y);

    // LSB/ERB/BER base corners and WER wall easy-reach corners retain their two
    // physical face planes while the selected swing designates the operative
    // opening edge. Place one pull on that room-facing door, laterally opposite
    // its hinge.
	    const code = sku.masterCode.toUpperCase();
	    const hingeSelectableCorner =
	      (placement === "base" && (/^(?:LSB?|ERB|BER)[-_]?\d/.test(code) || /lazy\s*susan|easy\s*reach/i.test(sku.description ?? "")))
	      || (placement === "wall" && (/^WER[-_]?\d/.test(code) || /wall\s+easy\s+reach/i.test(sku.description ?? "")));
	    // Keep specialty corner doors on the same explicit hardware contract as
	    // ordinary doors. Older LSB/ERB geometry created its own pull here and
	    // bypassed the selected "None" setting, leaving one stray handle while
	    // every other cabinet correctly stayed push-to-open.
	    const cornerDoorPiece = hardwareStyle(surfaceTextures?.hardwareStyleId).doorPiece;
	    if (hingeSelectableCorner && cornerDoorPiece !== "none" && !oversizedCatalogPull(cornerDoorPiece)) {
      const hingeSide = sku.swing === "right" ? "right" as const : "left" as const;
      const hardwarePosition = normalizeDoorHardwareFramePosition(sku.hardwarePosition ?? sku.handleSide ?? "auto");
      const pullLength = Math.min(Math.max(0.12, faceHeight * 0.28), 0.86);
      // Base lazy-Susan pulls sit just under the top of the operative door.
      // A wall easy-reach corner uses the bottom edge unless the cabinet is
      // seated on the floor, in which case the pull moves up with a base door.
    const raisedFloorWallCornerDoorPull = placement === "wall" && usesRaisedFloorWallDoorPull({
      placement: sku.placementType,
      mountBottom: sku.mountBottom,
      islandFace: sku.islandFace,
      islandCounterHeightWallCabinet: sku.islandCounterHeightWallCabinet,
    });
    const cornerPullAnchor: DoorPullVerticalAnchor = placement === "wall" && !raisedFloorWallCornerDoorPull ? "bottom" : "top";
    const cornerDoorPullY = doorPullCenterOffsetFromFaceCenterIn({
      faceHeightIn: faceHeight / INCH,
      pullLengthIn: pullLength / INCH,
      anchor: cornerPullAnchor,
    }) * INCH;
      const targets = hardwarePosition === "paired"
        ? [backDoor, sideDoor]
        : [hingeSide === "left" ? backDoor : sideDoor];
      for (const targetDoor of targets) {
        const targetWidth = targetDoor === backDoor ? exposedFrontWidth - 0.09 : lShape.sideLeg.depth - 0.09;
        const automaticSide = targetDoor === backDoor ? 1 : -1;
        const offset = hardwarePosition === "left" ? -1 : hardwarePosition === "right" ? 1 : automaticSide;
        const pullOffset = doorHardwareOffsetFromFaceCenterIn(
          targetWidth / INCH,
          offset < 0 ? "left" : offset > 0 ? "right" : "center",
          profileFrameWidthIn,
        ) * INCH;
        const pull = new THREE.Mesh(new THREE.BoxGeometry(0.022, pullLength, 0.026), hardwareMaterial);
        if (targetDoor === backDoor) {
          pull.position.set(backDoor.position.x + pullOffset, cornerDoorPullY, backDoor.position.z + 0.066);
        } else {
          pull.position.set(sideDoor.position.x + 0.066, cornerDoorPullY, sideDoor.position.z - pullOffset);
          pull.rotation.y = Math.PI / 2;
        }
        pull.userData = { cabinetHardware: true, cabinetPull: "door", lCornerHingeOppositePull: hardwarePosition === "auto" || hardwarePosition === "paired", verticalPull: true, pullEdge: raisedFloorWallCornerDoorPull ? "raised-door-rail" : hardwarePosition === "auto" || hardwarePosition === "paired" ? "opposite-hinge" : hardwarePosition, pullHeight: placement === "wall" && !raisedFloorWallCornerDoorPull ? "bottom-door-rail" : "upper-opening-edge", pullVerticalRail: placement === "wall" && !raisedFloorWallCornerDoorPull ? "bottom" : null, hingeSide, handleSide: hardwarePosition === "auto" || hardwarePosition === "paired" ? hingeSide === "left" ? "right" : "left" : hardwarePosition, hardwarePosition, frameWidthIn: profileFrameWidthIn, frameCenterInsetIn: profileFrameWidthIn / 2, dimensionalCabinetDetail: true };
        frontGroup.add(pull);
      }
    }
  } else if (specialty.kind === "corner-drawer") {
    // The L carcass, toe kick, and countertop stay on the shared lazy-Susan
    // footprint. Only the face changes: three drawer fronts, each two panels
    // meeting at a right angle on the inside corner. They are not a flat
    // catalog drawing and they do not cross into the next cabinet.
    frontGroup.position.z = 0;
    frontGroup.userData = {
      ...frontGroup.userData,
      specialtyProfile: "corner-drawer",
      cornerDrawerRightAngleFronts: true,
      catalogFrontVisualSuppressed: true,
    };
    const drawerFronts = cornerDrawerFrontLayout({
      bodyWidth,
      bodyDepth,
      bodyHeight,
      legRatio: lCornerLegRatio,
      drawerCount: Math.max(1, drawerCount || 3),
    });
    const drawerPiece = hardwareStyle(surfaceTextures?.hardwareStyleId).drawerPiece;
    for (const panel of drawerFronts.panels) {
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(panel.width, panel.height, panel.thickness), faceMaterial);
      drawer.position.set(panel.x, panel.y, panel.z);
      drawer.rotation.y = panel.rotationY;
      drawer.userData = {
        specialtyProfile: "corner-drawer",
        cornerDrawerFace: true,
        cornerDrawerLeg: panel.leg,
        cornerDrawerRow: panel.row,
        cornerDrawerRightAngle: true,
        cabinetFront: true,
        cabinetDrawerFront: true,
        flushPhysicalFace: true,
      };
      frontGroup.add(drawer);
      const normalX = Math.sin(panel.rotationY);
      const normalZ = Math.cos(panel.rotationY);
      const reveal = new THREE.Mesh(
        new THREE.BoxGeometry(Math.max(0.06, panel.width - 0.012), Math.max(0.06, panel.height - 0.012), 0.006),
        shadowRevealMaterial,
      );
      reveal.position.set(panel.x - normalX * 0.02, panel.y, panel.z - normalZ * 0.02);
      reveal.rotation.y = panel.rotationY;
      reveal.userData = { cabinetDrawerReveal: true, cornerDrawerReveal: true, recessedPhysicalGap: true };
      frontGroup.add(reveal);
      addShakerFrame(
        panel.width,
        panel.height,
        panel.x + normalX * 0.034,
        panel.y,
        panel.z + normalZ * 0.034,
        panel.rotationY,
        false,
        "drawer",
      );
      if (drawerPiece === "none" || oversizedCatalogPull(drawerPiece)) continue;
      const pullLength = Math.min(Math.max(0.12, panel.width * 0.48), 0.62);
      const outward = panel.thickness / 2 + 0.036;
      const mount = new THREE.Group();
      mount.position.set(panel.x, panel.y, panel.z);
      mount.rotation.y = panel.rotationY;
      const pull = new THREE.Mesh(
        drawerPiece === "knob"
          ? new THREE.SphereGeometry(0.035, 14, 10)
          : drawerPiece === "cup"
            ? new THREE.CylinderGeometry(0.052, 0.052, Math.min(0.2, pullLength), 14, 1, false, 0, Math.PI)
            : new THREE.BoxGeometry(pullLength, 0.022, 0.026),
        hardwareMaterial,
      );
      if (drawerPiece === "cup") pull.rotation.z = Math.PI / 2;
      pull.position.z = outward + (drawerPiece === "knob" ? 0.012 : 0);
      pull.userData = {
        cabinetHardware: true,
        cabinetPull: drawerPiece === "knob" ? "knob" : drawerPiece === "cup" ? "cup-pull" : "drawer",
        cornerDrawerPull: true,
        cornerDrawerLeg: panel.leg,
        cornerDrawerRow: panel.row,
        hardwareStyleId: surfaceTextures?.hardwareStyleId ?? null,
        verticalPull: false,
        pullEdge: "center",
        handleSide: "center",
        dimensionalCabinetDetail: true,
      };
      mount.add(pull);
      if (drawerPiece !== "knob") {
        for (const offset of [-1, 1] as const) {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 10), hardwareMaterial);
          stem.rotation.x = Math.PI / 2;
          stem.position.set(drawerPiece === "cup" ? 0 : offset * pullLength * 0.34, 0, outward - 0.018);
          stem.userData = { cabinetHardwareMount: true, cornerDrawerPullMount: true, cornerDrawerLeg: panel.leg };
          mount.add(stem);
        }
      }
      frontGroup.add(mount);
    }
  } else if (specialty.kind === "end-return") {
    // BEC / BA has two full-height door planes fixed directly to the two
    // perpendicular exterior sides of the 24×24 body.
    const attachedFronts = baseEndAttachedFrontLayout(bodyWidth, bodyDepth);
    const faceHeight = Math.max(0.2, bodyHeight - 0.1);
    for (const face of attachedFronts.faces) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(attachedFronts.doorWidth, faceHeight, 0.05), faceMaterial);
      door.position.set(face.x, 0, face.z);
      door.rotation.y = face.rotation;
      door.userData = {
        specialtyProfile: "end-return",
        nonCornerEndReturnDoor: face.side,
        attachedEndFront: true,
        doorWidthIn: attachedFronts.doorWidth / INCH,
        referenceFaceSideIn: attachedFronts.sideLength / INCH,
        sharedExteriorApex: attachedFronts.apex,
        exteriorFaceRotation: face.rotation,
        flushPhysicalFace: true,
        cabinetFront: true,
      };
      frontGroup.add(door);
      const frameNormalX = Math.sin(door.rotation.y) * 0.031;
      const frameNormalZ = Math.cos(door.rotation.y) * 0.031;
      addShakerFrame(attachedFronts.doorWidth - 0.03, faceHeight, door.position.x + frameNormalX, door.position.y, door.position.z + frameNormalZ, door.rotation.y);
    }
  } else if (specialty.kind === "base-angle-end") {
    const hand: BaseAngleEndHand = sku.swing === "left" ? "left" : "right";
    const { plan, toFeet } = baseAngleEndFeet(widthIn, depthIn, hand);
    const doorThickness = 0.75 * INCH;
    const doorHeight = Math.max(0.2, bodyHeight - 0.25 * INCH);
    frontGroup.userData = {
      ...frontGroup.userData,
      baseAngleEndFront: true,
      separateProjectedThirdFace: false,
    };
    for (const face of plan.doorFaces) {
      const center = toFeet(face.midpoint);
      const doorCenter = {
        x: center.x + face.outward.x * (doorThickness / 2),
        z: center.z + face.outward.z * (doorThickness / 2),
      };
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(face.doorWidthIn * INCH, doorHeight, doorThickness),
        faceMaterial,
      );
      door.position.set(doorCenter.x, 0, doorCenter.z);
      door.rotation.y = face.rotationY;
      door.userData = {
        specialtyProfile: "base-angle-end",
        baseAngleEndDoor: face.id,
        cabinetFront: true,
        flushPhysicalFace: true,
        doorWidthIn: face.doorWidthIn,
        faceWidthIn: face.length,
        doorPitchDegrees: plan.doorPitchDegrees,
        usesDoorSample: Boolean(doorTexture),
      };
      frontGroup.add(door);
      addShakerFrame(
        face.doorWidthIn * INCH,
        doorHeight,
        doorCenter.x + face.outward.x * 0.02,
        0,
        doorCenter.z + face.outward.z * 0.02,
        face.rotationY,
      );
      if (!oversizedCatalogPull(hardwareStyle(surfaceTextures?.hardwareStyleId).doorPiece)) {
      const pullLength = Math.min(0.55, doorHeight * 0.28);
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.02, pullLength, 0.026), hardwareMaterial);
      const pullAlong = face.meetingSign * (face.doorWidthIn * INCH / 2 - 1.25 * INCH);
      const localX = { x: Math.cos(face.rotationY), z: -Math.sin(face.rotationY) };
      pull.position.set(
        doorCenter.x + localX.x * pullAlong + face.outward.x * (doorThickness / 2 + 0.02),
        doorPullCenterOffsetFromFaceCenterIn({
          faceHeightIn: doorHeight / INCH,
          pullLengthIn: pullLength / INCH,
          anchor: "top",
        }) * INCH,
        doorCenter.z + localX.z * pullAlong + face.outward.z * (doorThickness / 2 + 0.02),
      );
      pull.rotation.y = face.rotationY;
      pull.userData = { cabinetHardware: true, cabinetPull: "door", baseAngleEndPull: face.id };
      frontGroup.add(pull);
      }
    }
			  } else if (specialty.kind === "blind-corner") {
				    const wallBlind = isWallBlindCornerCabinet(sku);
				    const layout = threeDBlindCornerFrontLayout(
				      bodyWidth,
				      sku.swing === "left" || sku.swing === "right" ? sku.swing : "right",
				      sku.openingWidth,
			    );
			    const faceHeight = Math.max(0.2, bodyHeight - 0.1);
			    const integratedFillerWidth = wallBlind
			      ? Math.min(BLIND_CORNER_FILLER_WIDTH_IN * INCH, Math.max(0, layout.blindWidth - 0.08))
			      : 0;
			    const visibleBlindWidth = Math.max(0.08, layout.blindWidth - integratedFillerWidth);
		    const blindPanel = new THREE.Mesh(
		      new THREE.BoxGeometry(Math.max(0.08, visibleBlindWidth - 0.04), faceHeight, 0.038),
		      trimMaterial,
		    );
		    blindPanel.position.set(layout.blindX - integratedFillerWidth / 2, 0, 0);
	    blindPanel.userData = {
	      specialtyProfile: "blind-corner",
	      blindCornerBlindSide: layout.blindSide,
	      blindCornerFixedPanel: true,
	      cabinetFront: true,
		    };
		    frontGroup.add(blindPanel);
			    if (integratedFillerWidth > 0) {
			      const filler = new THREE.Mesh(
			        new THREE.BoxGeometry(integratedFillerWidth - 0.015, faceHeight, 0.046),
			        bodyMaterial,
			      );
			      filler.position.set(layout.doorX - layout.doorWidth / 2 - integratedFillerWidth / 2, 0, 0.012);
			      filler.userData = {
			        specialtyProfile: "blind-corner",
			        wallBlindCornerIntegratedFiller: true,
			        integratedCatalogFillerWidthIn: BLIND_CORNER_FILLER_WIDTH_IN,
			        immediatelyLeftOfDoor: true,
			        selectedFinishStructuralSurface: true,
			        cabinetFront: true,
			      };
			      frontGroup.add(filler);
			    }
		    const drawerFaceHeight = faceDrawerCount > 0 ? Math.min(faceHeight * 0.24, 6 * INCH) : 0;
		    const doorFaceHeight = Math.max(0.2, faceHeight - drawerFaceHeight);
		    const door = new THREE.Mesh(
		      new THREE.BoxGeometry(Math.max(0.08, layout.doorWidth - 0.06), doorFaceHeight - 0.025, 0.052),
		      faceMaterial,
		    );
		    door.position.set(layout.doorX, -drawerFaceHeight / 2, 0.008);
	    door.userData = {
	      specialtyProfile: "blind-corner",
	      blindCornerDoorSide: layout.doorSide,
	      blindCornerExposedDoor: true,
	      cabinetFront: true,
	      flushPhysicalFace: true,
		    };
		    frontGroup.add(door);
		    addFaceShadow(layout.doorWidth - 0.06, doorFaceHeight - 0.025, door.position.x, door.position.y);
		    addShakerFrame(layout.doorWidth - 0.06, doorFaceHeight - 0.025, door.position.x, door.position.y);
		    addPull(layout.doorWidth - 0.06, doorFaceHeight - 0.025, door.position.x, door.position.y, false, 0.086, placement === "wall" ? "upper" : "lower", layout.doorSide);
		    if (drawerFaceHeight > 0) {
		      const drawer = new THREE.Mesh(
		        new THREE.BoxGeometry(Math.max(0.08, layout.doorWidth - 0.06), drawerFaceHeight - 0.025, 0.052),
		        faceMaterial,
		      );
		      drawer.position.set(layout.doorX, faceHeight / 2 - drawerFaceHeight / 2, 0.008);
		      drawer.userData = {
		        specialtyProfile: "blind-corner",
		        blindCornerExposedDrawer: true,
		        blindCornerDoorSide: layout.doorSide,
		        cabinetFront: true,
		        cabinetDrawerFront: true,
		      };
		      frontGroup.add(drawer);
		      addFaceShadow(layout.doorWidth - 0.06, drawerFaceHeight - 0.025, drawer.position.x, drawer.position.y);
		      addShakerFrame(layout.doorWidth - 0.06, drawerFaceHeight - 0.025, drawer.position.x, drawer.position.y, 0.036, 0, false, "drawer");
		      addPull(layout.doorWidth - 0.06, drawerFaceHeight - 0.025, drawer.position.x, drawer.position.y, true, 0.086, placement === "wall" ? "upper" : "lower");
		    }
	  } else if (specialty.kind === "farmhouse-sink") {
    // FSB farmhouse bases carry their apron on the positive-Z local face. The
    // cabinet's resolved wall transform keeps that feature facing the room.
    //
    // A real FSB has NO top rail and NO false drawer front: the sink's apron
    // slab fills an open cutout at the TOP of the face and TWO DOORS fill the
    // lower face beneath it (see client/src/lib/farmhouseSinkBaseFace.ts). The
    // earlier front drew the apron mid-face, a false drawer front above it and
    // doors BESIDE it, which is why this base always looked wrong.
    const farmhouseFace = farmhouseSinkBaseFaceLayout(widthIn, bodyHeight / INCH, doorCount);
    const apronWidth = Math.max(0.3, farmhouseFace.apronWidthIn * INCH);
    const apronHeight = Math.max(0.22, farmhouseFace.apronZoneIn * INCH);
    const carcassTopY = bodyHeight / 2;
    const apronBottomY = carcassTopY - apronHeight;
    // An empty FSB needs a neutral built-in placeholder. Once a cabinet-owned,
    // source-verified Pelican sink is selected, its measured countertop basin,
    // visible apron, and selected faucet are rendered separately below. Keeping
    // both creates the 3D/2D mismatch by drawing two sinks on one base.
    if (!surfaceTextures?.suppressFarmhouseSinkPlaceholder) {
      const apronDepth = 0.066;
      const apron = new THREE.Mesh(
        new THREE.BoxGeometry(apronWidth, apronHeight, apronDepth),
        new THREE.MeshStandardMaterial({ color: "#ece9e1", roughness: 0.34, metalness: 0.04 }),
      );
      // Door slab front is at half its 0.045 ft thickness. The apron stands the
      // shared 1/2" proud of that face, never recessed inside the frame.
      const apronFrontZ = 0.045 / 2 + FARMHOUSE_SINK_APRON_PROUD_IN * INCH;
      apron.position.set(0, carcassTopY - apronHeight / 2, apronFrontZ - apronDepth / 2);
      apron.userData = { specialtyProfile: "farmhouse-sink", farmhouseApronFront: true, cabinetFront: true };
      frontGroup.add(apron);
      const basinMaterial = new THREE.MeshStandardMaterial({ color: "#d5d8d9", roughness: 0.22, metalness: 0.62 });
      const basin = new THREE.Mesh(new THREE.BoxGeometry(apronWidth * 0.82, 0.055, Math.max(0.22, bodyDepth * 0.46)), basinMaterial);
      basin.position.set(0, bodyHeight / 2 + 0.016, bodyDepth * 0.08);
      basin.userData = { specialtyProfile: "farmhouse-sink", farmhouseSinkBasin: true, dimensionalApplianceDetail: true };
      cabinet.add(basin);
      const faucetMaterial = new THREE.MeshStandardMaterial({ color: "#9fa5aa", roughness: 0.16, metalness: 0.88 });
      const faucetPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, bodyHeight * 0.16, 14), faucetMaterial);
      faucetPost.position.set(0, bodyHeight / 2 + bodyHeight * 0.08, -bodyDepth * 0.12);
      faucetPost.userData = { specialtyProfile: "farmhouse-sink", farmhouseSinkFaucetPost: true, dimensionalApplianceDetail: true };
      cabinet.add(faucetPost);
      const faucetSpout = new THREE.Mesh(new THREE.TorusGeometry(bodyDepth * 0.11, 0.018, 8, 18, Math.PI), faucetMaterial);
      faucetSpout.rotation.x = Math.PI / 2;
      faucetSpout.position.set(0, bodyHeight / 2 + bodyHeight * 0.15, -bodyDepth * 0.015);
      faucetSpout.userData = { specialtyProfile: "farmhouse-sink", farmhouseSinkFaucetSpout: true, dimensionalApplianceDetail: true };
      cabinet.add(faucetSpout);
    }
    // Two doors (one on a very narrow base) below the apron, down to the toe
    // kick, separated from the apron by the standard 1/8" reveal.
    const farmhouseDoorTopY = apronBottomY - THREE_D_CABINET_FRONT_CENTER_GAP_IN * INCH;
    const farmhouseDoorBottomY = -bodyHeight / 2 + 0.04;
    const farmhouseDoorHeight = Math.max(0.2, farmhouseDoorTopY - farmhouseDoorBottomY);
    const farmhouseDoorCenterY = farmhouseDoorBottomY + farmhouseDoorHeight / 2;
    const farmhouseDoorColumns = threeDCabinetFrontColumnLayout(bodyWidth, farmhouseFace.doorCount, { flushOuter: woodDoorPhotograph, flushCenter: false });
    for (let index = 0; index < farmhouseFace.doorCount; index++) {
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(farmhouseDoorColumns.columnWidth, farmhouseDoorHeight, 0.045),
        faceMaterial,
      );
      door.position.set(farmhouseDoorColumns.centerX(index), farmhouseDoorCenterY, 0);
      door.userData = {
        specialtyProfile: "farmhouse-sink",
        farmhouseBaseDoor: index + 1,
        cabinetFront: true,
        flushPhysicalFace: true,
      };
      frontGroup.add(door);
      addFaceShadow(farmhouseDoorColumns.columnWidth, farmhouseDoorHeight, door.position.x, door.position.y);
      if (profileKind === "raised" || doorProfile?.panelConstruction === "raised" || profileKind === "shaker") {
        addShakerFrame(farmhouseDoorColumns.columnWidth, farmhouseDoorHeight, door.position.x, door.position.y);
      }
      addPull(
        farmhouseDoorColumns.columnWidth, farmhouseDoorHeight, door.position.x, door.position.y,
        false, 0.086, "lower", farmhouseFace.doorCount === 1 ? singleDoorHinge : null,
      );
    }
  } else if (isLatticeRack) {
    // The open-front carcass built above already holds the lattice; the
    // constructed face frame supplies the painted rails around it. Leave a
    // marker so the specialty profile stays discoverable on the front group.
    const latticeMarker = new THREE.Group();
    latticeMarker.userData = { specialtyProfile: "face-pattern", pattern: "lattice", openFrontLatticeRack: true };
    frontGroup.add(latticeMarker);
  } else if (specialty.kind === "face-pattern" && specialty.pattern === "slats") {
    // Plate rack: a face frame in the door finish around a dark opening with
    // round vertical dowels, one plate on edge between each pair.
    const frameWidth = Math.min(PLATE_RACK_FRAME_IN * INCH, bodyWidth * 0.1, bodyHeight * 0.1);
    const openingWidth = bodyWidth - frameWidth * 2;
    const openingHeight = bodyHeight - frameWidth * 2;
    const interior = new THREE.Mesh(
      new THREE.BoxGeometry(openingWidth, openingHeight, 0.012),
      new THREE.MeshStandardMaterial({ color: "#2a231d", roughness: 0.85 }),
    );
    interior.position.z = -0.02;
    interior.userData = { specialtyProfile: "face-pattern", pattern: "slats", plateRackInterior: true };
    frontGroup.add(interior);
    for (const [width, height, x, y] of [
      [frameWidth, bodyHeight, -bodyWidth / 2 + frameWidth / 2, 0],
      [frameWidth, bodyHeight, bodyWidth / 2 - frameWidth / 2, 0],
      [openingWidth, frameWidth, 0, bodyHeight / 2 - frameWidth / 2],
      [openingWidth, frameWidth, 0, -bodyHeight / 2 + frameWidth / 2],
    ] as const) {
      const member = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.06), faceMaterial);
      member.position.set(x, y, 0.004);
      member.userData = { specialtyProfile: "face-pattern", plateRackFaceFrame: true, cabinetFront: true, flushPhysicalFace: true };
      frontGroup.add(member);
    }
    const layout = plateRackDividerLayout(openingWidth / INCH);
    for (const dividerX of layout.dividers) {
      const dowel = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * INCH, 0.3 * INCH, openingHeight, 12), faceMaterial);
      dowel.position.set(dividerX * INCH, 0, -0.004);
      dowel.userData = { specialtyProfile: "face-pattern", plateRackDivider: true };
      frontGroup.add(dowel);
    }
  } else if (specialty.kind === "face-pattern") {
    const recess = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth - 0.1, bodyHeight - 0.1, 0.03),
      new THREE.MeshStandardMaterial({ color: "#382e26", roughness: 0.7 }),
    );
    recess.position.z = 0.018;
    recess.userData = { specialtyProfile: "face-pattern", pattern: specialty.pattern };
    frontGroup.add(recess);
    const barMaterial = new THREE.MeshStandardMaterial({ color: faceColor, map: doorTexture, roughness: 0.42 });
    const barCount = specialty.pattern === "slats" ? 5 : 4;
    for (let index = 0; index < barCount; index++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, bodyHeight - 0.14, 0.058), barMaterial);
      bar.position.set(-bodyWidth / 2 + 0.09 + (bodyWidth - 0.18) * (index / Math.max(1, barCount - 1)), 0, 0.052);
      if (specialty.pattern === "lattice" || specialty.pattern === "criss-cross") bar.rotation.z = index % 2 ? Math.PI / 4 : -Math.PI / 4;
      frontGroup.add(bar);
    }
  } else {
  const vanityComboFaceLayout = resolvedVanityComboFaceLayout(sku);
  const vanityFaceLayout = resolvedThreeDVanityFaceLayout(sku.layoutSpec);
  if (vanityComboFaceLayout) {
    // VDDB48 is a sourced 48-inch vanity combo: three drawers on each side,
    // two centered lower doors, and one long drawer front above the doors.
    // Keep this explicit by master SKU so VDB48 does not inherit the combo.
    const faceHeight = bodyHeight - 0.08;
    const centerFaceWidth = Math.max(0.2, bodyWidth * (23.5 / 48));
    const sideFaceWidth = Math.max(0.2, (bodyWidth - centerFaceWidth - 0.08) / 2);
    const longDrawerHeight = Math.min(6 * INCH, faceHeight * 0.22);
    const lowerFaceHeight = Math.max(0.2, faceHeight - longDrawerHeight);
    const sideDrawerHeight = lowerFaceHeight / vanityComboFaceLayout.sideDrawerCount;
    const centerDoorWidth = (centerFaceWidth - 0.025) / vanityComboFaceLayout.centerDoorCount;
    const centerX = 0;
    const leftSideX = -bodyWidth / 2 + sideFaceWidth / 2 + 0.04;
    const rightSideX = bodyWidth / 2 - sideFaceWidth / 2 - 0.04;
    const lowerTop = -faceHeight / 2 + lowerFaceHeight;
    const longDrawer = new THREE.Mesh(new THREE.BoxGeometry(centerFaceWidth, longDrawerHeight - 0.025, 0.048), faceMaterial);
    longDrawer.position.set(centerX, bodyHeight / 2 - 0.04 - longDrawerHeight / 2, 0.004);
    longDrawer.userData = { cabinetFront: true, cabinetDrawerFront: true, vanityComboLongDrawerFront: true, flushPhysicalFace: true };
    frontGroup.add(longDrawer);
    addDrawerReveal(centerFaceWidth, longDrawerHeight - 0.025, longDrawer.position.x, longDrawer.position.y);
    addShakerFrame(centerFaceWidth, longDrawerHeight - 0.025, longDrawer.position.x, longDrawer.position.y, 0.036, 0, false, "drawer");
    addFaceShadow(centerFaceWidth, longDrawerHeight - 0.025, longDrawer.position.x, longDrawer.position.y);
    addPull(centerFaceWidth, longDrawerHeight - 0.025, longDrawer.position.x, longDrawer.position.y, true);

    for (const side of [-1, 1] as const) {
      const sideX = side === -1 ? leftSideX : rightSideX;
      for (let index = 0; index < vanityComboFaceLayout.sideDrawerCount; index++) {
        const drawer = new THREE.Mesh(new THREE.BoxGeometry(sideFaceWidth, sideDrawerHeight - 0.025, 0.048), faceMaterial);
        drawer.position.set(sideX, lowerTop - sideDrawerHeight * (index + 0.5), 0.004);
        drawer.userData = { cabinetFront: true, cabinetDrawerFront: true, vanityComboSide: side === -1 ? "left" : "right", vanityDrawerFront: true, flushPhysicalFace: true };
        frontGroup.add(drawer);
        addDrawerReveal(sideFaceWidth, sideDrawerHeight - 0.025, drawer.position.x, drawer.position.y);
        addShakerFrame(sideFaceWidth, sideDrawerHeight - 0.025, drawer.position.x, drawer.position.y, 0.036, 0, false, "drawer");
        addFaceShadow(sideFaceWidth, sideDrawerHeight - 0.025, drawer.position.x, drawer.position.y);
        addPull(sideFaceWidth, sideDrawerHeight - 0.025, drawer.position.x, drawer.position.y, true);
      }
    }

    for (let index = 0; index < vanityComboFaceLayout.centerDoorCount; index++) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(centerDoorWidth, lowerFaceHeight - 0.025, 0.045), faceMaterial);
      door.position.set(-centerFaceWidth / 2 + centerDoorWidth * (index + 0.5), -faceHeight / 2 + lowerFaceHeight / 2, 0);
      door.userData = { cabinetFront: true, vanityComboCenterDoor: index + 1, flushPhysicalFace: true };
      frontGroup.add(door);
      if (profileKind === "raised" || doorProfile?.panelConstruction === "raised" || profileKind === "shaker") addShakerFrame(centerDoorWidth, lowerFaceHeight - 0.025, door.position.x, door.position.y);
      addFaceShadow(centerDoorWidth, lowerFaceHeight - 0.025, door.position.x, door.position.y);
      addPull(centerDoorWidth, lowerFaceHeight - 0.025, door.position.x, door.position.y, false, 0.086, "lower", index === 0 ? "right" : "left");
    }
  } else if (vanityFaceLayout) {
    const availableWidth = bodyWidth - 0.08;
    const drawerBankWidth = availableWidth * vanityFaceLayout.drawerBankRatio;
    const doorWidth = availableWidth - drawerBankWidth;
    const drawerX = vanityFaceLayout.drawerSide === 'left'
      ? -bodyWidth / 2 + 0.04 + drawerBankWidth / 2
      : bodyWidth / 2 - 0.04 - drawerBankWidth / 2;
    const doorX = vanityFaceLayout.drawerSide === 'left'
      ? bodyWidth / 2 - 0.04 - doorWidth / 2
      : -bodyWidth / 2 + 0.04 + doorWidth / 2;
    const faceHeight = bodyHeight - 0.08;
    const drawerHeight = faceHeight / vanityFaceLayout.drawerCount;
    for (let index = 0; index < vanityFaceLayout.drawerCount; index++) {
      const drawer = new THREE.Mesh(new THREE.BoxGeometry(drawerBankWidth - 0.025, drawerHeight - 0.025, 0.048), faceMaterial);
      drawer.position.set(drawerX, bodyHeight / 2 - 0.04 - drawerHeight * (index + 0.5), 0.004);
      drawer.userData = { cabinetFront: true, cabinetDrawerFront: true, vanityDrawerFront: true, drawerSide: vanityFaceLayout.drawerSide, flushPhysicalFace: true };
      frontGroup.add(drawer);
      addDrawerReveal(drawerBankWidth - 0.025, drawerHeight - 0.025, drawer.position.x, drawer.position.y);
      addShakerFrame(drawerBankWidth - 0.025, drawerHeight - 0.025, drawer.position.x, drawer.position.y, 0.036, 0, false, "drawer");
      addFaceShadow(drawerBankWidth - 0.025, drawerHeight - 0.025, drawer.position.x, drawer.position.y);
      addPull(drawerBankWidth - 0.025, drawerHeight - 0.025, drawer.position.x, drawer.position.y, true);
    }
    const door = new THREE.Mesh(new THREE.BoxGeometry(doorWidth - 0.03, faceHeight, 0.045), faceMaterial);
    door.position.set(doorX, 0, 0);
    door.userData = { cabinetFront: true, vanityDoorFront: true, drawerSide: vanityFaceLayout.drawerSide, flushPhysicalFace: true };
    frontGroup.add(door);
    if (profileKind === "raised" || doorProfile?.panelConstruction === "raised" || profileKind === "shaker") addShakerFrame(doorWidth - 0.03, faceHeight, door.position.x, door.position.y);
    addFaceShadow(doorWidth - 0.03, faceHeight, door.position.x, door.position.y);
    addPull(doorWidth - 0.03, faceHeight, door.position.x, door.position.y, false, 0.086, "lower", singleDoorHinge);
  } else {
		  const standardDoorCenterY = pantryLayout || (hasConfiguredOpening && sku.openingType === "bottom")
		    ? bodyHeight / 2 - 0.04 - doorHeight / 2
		    : -bodyHeight / 2 + 0.04 + doorHeight / 2;
		  const standardDoorZone = placement === "wall" || (placement === "tall" && standardDoorCenterY > 0)
		    ? "upper"
		    : "lower";
		  if (sku.glassDoor && doorCount > 0) {
	    const interior = new THREE.Mesh(
	      new THREE.BoxGeometry(Math.max(0.08, bodyWidth - 0.14), Math.max(0.08, doorHeight - 0.08), 0.018),
	      glassInteriorMaterial,
	    );
	    interior.position.set(0, wd18Layout ? bodyHeight / 2 - 0.04 - doorHeight / 2 : standardDoorCenterY, -0.028);
	    interior.userData = { glassCabinetInterior: true, selectedFinishInterior: true, visibleThroughGlassDoor: true };
	    frontGroup.add(interior);
	    const shelfCount = Math.max(0, Math.min(8, Math.round(sku.adjustableShelfCount ?? 0)));
	    for (let shelfIndex = 0; shelfIndex < shelfCount; shelfIndex += 1) {
	      const shelf = new THREE.Mesh(
	        new THREE.BoxGeometry(Math.max(0.08, bodyWidth - 0.18), 0.024, 0.04),
	        glassInteriorMaterial,
	      );
	      shelf.position.set(
	        0,
	        interior.position.y - doorHeight / 2 + (doorHeight * (shelfIndex + 1)) / (shelfCount + 1),
	        -0.006,
	      );
	      shelf.userData = { glassCabinetShelf: shelfIndex + 1, visibleThroughGlassDoor: true, selectedFinishInterior: true };
	      frontGroup.add(shelf);
	    }
	  }
	  const standardDoorColumns = threeDCabinetFrontColumnLayout(bodyWidth, doorCount, { flushOuter: woodDoorPhotograph, flushCenter: false });
	  for (let i = 0; i < doorCount; i++) {
	    const doorWidth = standardDoorColumns.columnWidth;
	    const door = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, doorHeight, 0.045), sku.glassDoor ? glassDoorMaterial : faceMaterial);
	    door.position.set(
	      standardDoorColumns.centerX(i),
	      wd18Layout ? bodyHeight / 2 - 0.04 - doorHeight / 2 : standardDoorCenterY,
	      0,
	    );
	    door.userData = { cabinetFront: true, flushPhysicalFace: true, ...(sku.glassDoor ? { glassCabinetDoor: true, transparentGlassCenter: true } : {}), ...(wd18Layout ? { wd18UpperDoor: true } : {}) };
	    frontGroup.add(door);
	    if (!sku.glassDoor) addFaceShadow(doorWidth, doorHeight, door.position.x, door.position.y);
		    addPull(doorWidth, doorHeight, door.position.x, door.position.y, false, 0.086, standardDoorZone, doorCount === 1 ? singleDoorHinge : null);
	    if (!sku.glassDoor && (profileKind === "raised" || doorProfile?.panelConstruction === "raised")) {
	      addShakerFrame(doorWidth, doorHeight, door.position.x, door.position.y);
	    } else if (sku.glassDoor || profileKind === "shaker") {
	      addShakerFrame(doorWidth, doorHeight, door.position.x, door.position.y, 0.036, 0, Boolean(sku.glassDoor));
	    }
	  }
	  // Preserve the measured 1/8-inch door gap, but add enough contrast for the
	  // two-door wall face to remain legible at the normal 3D camera distance.
	  if (placement === "wall" && doorCount > 1 && standardDoorColumns.centerGap > 0.002) {
	    for (let i = 1; i < standardDoorColumns.columnCount; i++) {
	      const seam = new THREE.Mesh(
	        new THREE.BoxGeometry(standardDoorColumns.centerGap, doorHeight, 0.012),
	        shadowRevealMaterial,
	      );
	      seam.position.set(
	        standardDoorColumns.centerX(i) - standardDoorColumns.columnWidth / 2 - standardDoorColumns.centerGap / 2,
	        wd18Layout ? bodyHeight / 2 - 0.04 - doorHeight / 2 : standardDoorCenterY,
	        0.058,
	      );
	      seam.userData = { cabinetDoorSeam: true, wallCabinetDoorSeam: true, doorIndex: i - 1 };
	      frontGroup.add(seam);
	    }
	  }
		  const drawerRows = pantryLayout
    ? pantryLayout.rows.map(row => ({ count: row.count, height: row.height * INCH }))
    : wd18Layout
    ? wd18Layout.drawerHeights.map((heightIn) => ({ count: 1, height: heightIn * INCH }))
    : resolvedThreeDDrawerRows(
      sku,
      drawerHeight,
      faceDrawerCount,
      placement === "base" && doorCount === 0 && faceDrawerCount > 1,
    );
  const drawersAtBottom = hasConfiguredOpening || Boolean(wd18Layout);
  // Start at the TOP of the pantry's lower bank, retaining source row order.
  let drawerCursor = pantryLayout
    ? -bodyHeight / 2 + 0.04 + drawerHeight
    : drawersAtBottom ? -bodyHeight / 2 + 0.04 : bodyHeight / 2 - 0.04;
		  for (const row of drawerRows) {
		    const rowHeight = Math.max(0.08, row.height - 0.025);
		    const drawerColumns = threeDCabinetFrontColumnLayout(bodyWidth, row.count, woodDoorPhotograph);
	    const drawerWidth = drawerColumns.columnWidth;
	    for (let column = 0; column < row.count; column++) {
	      const drawer = new THREE.Mesh(new THREE.BoxGeometry(drawerWidth, rowHeight, 0.048), faceMaterial);
	      const rowY = drawersAtBottom ? drawerCursor + row.height / 2 : drawerCursor - row.height / 2;
	      drawer.position.set(drawerColumns.centerX(column), rowY, 0.004);
	      drawer.userData = { cabinetFront: true, cabinetDrawerFront: true, ...(isStandardSinkBase ? { falseDrawerFront: true } : {}), ...(wd18Layout ? { wd18BottomDrawer: true } : {}), flushPhysicalFace: true };
	      frontGroup.add(drawer);
	      addDrawerReveal(drawerWidth, rowHeight, drawer.position.x, drawer.position.y);
	      addShakerFrame(drawerWidth, rowHeight, drawer.position.x, drawer.position.y, 0.036, 0, false, "drawer");
	      addFaceShadow(drawerWidth, rowHeight, drawer.position.x, drawer.position.y);
      // A standard sink base may have a shallow false front above its doors,
      // but that face is not an operable drawer and must not receive a
      // horizontal handle. Its vertical door pulls remain unchanged above.
	      if (!isStandardSinkBase) addPull(drawerWidth, rowHeight, drawer.position.x, drawer.position.y, true);
    }
    drawerCursor += drawersAtBottom ? row.height : -row.height;
  }
  if (hasConfiguredOpening) {
    const availableOpeningWidth = Math.max(0.2, bodyWidth - 0.11);
    const availableOpeningHeight = Math.max(0.2, usableHeight - drawerHeight - (doorCount > 0 ? doorHeight : 0));
    // Cabinet Config is authoritative: a built-in appliance/opening can be
    // smaller than the surrounding box, never wider or taller than its explicit
    // opening envelope (for example, a 27-by-17 microwave bay).
    const openingWidth = Math.min(
      availableOpeningWidth,
      sku.openingWidth != null ? Math.max(0.2, numberValue(sku.openingWidth, availableOpeningWidth / INCH) * INCH) : availableOpeningWidth,
    );
    const openingHeight = Math.min(
      availableOpeningHeight,
      sku.openingHeight != null ? Math.max(0.2, numberValue(sku.openingHeight, availableOpeningHeight / INCH) * INCH) : availableOpeningHeight,
    );
    const opening = new THREE.Mesh(
      new THREE.BoxGeometry(openingWidth, openingHeight - 0.03, 0.052),
      new THREE.MeshStandardMaterial({ color: "#343a43", roughness: 0.5, metalness: 0.2 }),
    );
    const openingCenterY = sku.openingType === "bottom"
      ? -bodyHeight / 2 + 0.04 + openingHeight / 2
      : sku.openingType === "top"
        ? bodyHeight / 2 - 0.04 - openingHeight / 2
        : 0;
    const isWallMicrowave = isEnclosedWallMicrowaveCabinet(sku);
    if (!isWallMicrowave) {
      opening.position.set(0, openingCenterY, 0.006);
      opening.userData = {
        configuredOpening: true,
        openingType: sku.openingType,
        openingWidthIn: openingWidth / INCH,
        openingHeightIn: openingHeight / INCH,
      };
      frontGroup.add(opening);
    } else {
      // The source record owns the cabinet and microwave-bay envelope. Add only
      // an unbranded appliance face within that exact opening—not a substitute
      // cabinet, catalog image, or guessed manufacturer-specific dimensions.
      const microwaveHeight = Math.max(0.16, openingHeight - 0.03);
      const stainlessMaterial = new THREE.MeshPhysicalMaterial({
        color: "#8d969a",
        metalness: 0.86,
        roughness: 0.27,
        clearcoat: 0.12,
        clearcoatRoughness: 0.32,
      });
      const darkGlassMaterial = new THREE.MeshPhysicalMaterial({
        color: "#11171c",
        metalness: 0.42,
        roughness: 0.16,
        clearcoat: 0.34,
        clearcoatRoughness: 0.16,
      });
      const trimMaterial = new THREE.MeshStandardMaterial({ color: "#313a40", roughness: 0.24, metalness: 0.78 });
      const faceDepth = 0.064;
      const face = new THREE.Mesh(new THREE.BoxGeometry(openingWidth, microwaveHeight, faceDepth), stainlessMaterial);
      face.position.set(0, openingCenterY, 0.012);
      face.userData = {
        configuredOpening: true,
        wallMicrowaveFront: true,
        microwaveFaceKind: "unbranded-stainless",
        openingType: sku.openingType,
        openingWidthIn: openingWidth / INCH,
        openingHeightIn: openingHeight / INCH,
        openingCenterYIn: openingCenterY / INCH,
        seatedInsideConfiguredOpening: true,
      };
      frontGroup.add(face);

      const inset = Math.min(0.075, Math.max(0.035, Math.min(openingWidth, microwaveHeight) * 0.075));
      const controlBandWidth = Math.min(Math.max(0.14, openingWidth * 0.16), Math.max(0.14, openingWidth * 0.26));
      const glassWidth = Math.max(0.12, openingWidth - inset * 2 - controlBandWidth - 0.018);
      const glassHeight = Math.max(0.1, microwaveHeight - inset * 2);
      const glassX = -openingWidth / 2 + inset + glassWidth / 2;
      const controlX = openingWidth / 2 - inset - controlBandWidth / 2;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(glassWidth, glassHeight, 0.018), darkGlassMaterial);
      glass.position.set(glassX, openingCenterY, faceDepth / 2 + 0.024);
      glass.userData = {
        wallMicrowaveGlass: true,
        openingWidthIn: openingWidth / INCH,
        openingHeightIn: openingHeight / INCH,
        seatedInsideConfiguredOpening: true,
      };
      frontGroup.add(glass);

      const controlBand = new THREE.Mesh(new THREE.BoxGeometry(controlBandWidth, glassHeight, 0.024), stainlessMaterial);
      controlBand.position.set(controlX, openingCenterY, faceDepth / 2 + 0.027);
      controlBand.userData = { wallMicrowaveControlBand: true, seatedInsideConfiguredOpening: true };
      frontGroup.add(controlBand);
      const display = new THREE.Mesh(
        new THREE.BoxGeometry(controlBandWidth * 0.62, Math.min(0.05, glassHeight * 0.16), 0.018),
        darkGlassMaterial,
      );
      display.position.set(controlX, openingCenterY + glassHeight * 0.27, faceDepth / 2 + 0.047);
      display.userData = { wallMicrowaveDisplay: true, seatedInsideConfiguredOpening: true };
      frontGroup.add(display);
      for (let index = 0; index < 3; index++) {
        const control = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 16), trimMaterial);
        control.rotation.x = Math.PI / 2;
        control.position.set(controlX, openingCenterY + glassHeight * (0.02 - index * 0.2), faceDepth / 2 + 0.05);
        control.userData = { wallMicrowaveControl: true, controlIndex: index, seatedInsideConfiguredOpening: true };
        frontGroup.add(control);
      }
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(glassWidth * 0.58, openingWidth * 0.46), 0.032, 0.058),
        trimMaterial,
      );
      handle.position.set(glassX, openingCenterY + glassHeight * 0.28, faceDepth / 2 + 0.065);
      handle.userData = { wallMicrowaveHandle: true, handleOrientation: "horizontal", seatedInsideConfiguredOpening: true };
      frontGroup.add(handle);
    }
  }
  }
  }
  applyDrawerFrontTextures(frontGroup);
  cabinet.userData = {
    ...cabinet.userData,
    faceSections: isWall || !drawerTexture ? 1 : 2,
    drawerTextureApplied: Boolean(drawerTexture),
    wallSolidFace: isWall && !doorSampleUrl,
    grainRotation: 0,
  };
  if (woodDoorPhotograph && !auditFront) {
    extendWoodFrontsToCabinetEdges(frontGroup, bodyHeight, isWall);
    extendWoodDoorSeams(frontGroup, bodyHeight, isWall);
  }
  if (auditFront) replaceFrontsWithAuditBuilder(frontGroup, auditFront, Boolean(sku.glassDoor), () => onDoorTextureState?.("loaded"));
  if (woodDoorPhotograph && isTall && !pantryLayout && /pantry/i.test(`${sku.masterCode ?? ""} ${sku.description ?? ""}`)) {
    const shell = bodyMeshes.find((mesh) => mesh.userData?.carcassShell);
    if (shell) extendPantryShellToDoorFront(shell, pantryDoorFrontZ(frontGroup, faceDepth + 0.08));
  }
  cabinet.add(frontGroup);
  // Doors and drawers already reference the shared sample. Box skins receive it
  // again when the image finishes loading, and that callback stamps them too.
  stampCabinetWoodGrain();
  // Every appliance needs a click target that resolves through its placement
  // root. Standard RANGE records already add a dedicated range envelope below;
  // this additionally covers legacy stove-coded appliances that otherwise only
  // expose decorative child meshes to the raycaster.
  if (isPlacedAppliance && !isFreestandingRange) {
    const selectionHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(bodyWidth, bodyHeight, bodyDepth),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    );
    selectionHitbox.userData = {
      applianceSelectionHitbox: true,
      cabinetFront: true,
      selectionOnly: true,
    };
    cabinet.add(selectionHitbox);
  }
  for (const bodyMesh of bodyMeshes) {
    // The L corner is built from two overlapping carcass legs. Their individual
    // edge overlays expose the internal construction seam as a false line that
    // projects into the room. The two door frames remain the visible seam.
    if (specialty.kind === "l-corner" || specialty.kind === "corner-drawer" || specialty.kind === "end-return" || specialty.kind === "base-angle-end") continue;
    // A wood carcass already has the door rail and the face frame. The box's
    // own front edge is a second line under the counter and at a stacker joint.
    if (woodDoorPhotograph && bodyMesh.userData?.carcassShell) {
      bodyMesh.userData = { ...bodyMesh.userData, carcassFrontEdgeOmitted: true };
      continue;
    }
    // An open shelf is a finished box whose front edges are flush with the
    // opening. Overlaying every panel's edges drew a dark dashed border around
    // the opening that reads as a face frame (the reported WEOS defect), so the
    // carcass relies on its own shaded panel faces instead.
    if (isWallOpenShelf || isCurvedOpenShelf) continue;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(bodyMesh.geometry),
      new THREE.LineBasicMaterial({ color: "#332d25", transparent: true, opacity: 0.34 }),
    );
    edges.position.copy(bodyMesh.position);
    edges.userData = { carcassEdgeLines: true };
    cabinet.add(edges);
  }
  const placementIdentity: ThreeDCabinetHit = {
    uid: sku.placementUid ?? null,
    masterCode: sku.masterCode,
    description: sku.description ?? null,
    distributorSkuId: sku.distributorSkuId,
  };
  applyThreeDPlacementIdentity(cabinet, placementIdentity);
  root.add(cabinet);

  if (!surfaceTextures?.suppressCountertop && shouldRenderCountertopOverSceneItem({
    placement: placement as PlacedCabinet["placement"],
    masterCode: sku.masterCode,
    description: sku.description ?? "",
    subCategory: sku.subCategory ?? null,
    category: sku.category ?? null,
    height: Number.isFinite(Number(sku.height)) ? Number(sku.height) : undefined,
    mountBottom: sku.mountBottom ?? null,
    applianceRole: sku.applianceRole ?? null,
    fillerPieceGroupId: sku.fillerPieceGroupId ?? null,
	    fillerTotalWidth: sku.fillerTotalWidth ?? null,
	    fillerPlacementMode: sku.fillerPlacementMode ?? null,
	    islandFace: sku.islandFace ?? null,
	  })) {
		    const countertopTexture = surfaceTextures?.countertop ?? null;
		    const mappedCountertopTexture = threeDTextureForCountertopMesh(countertopTexture, {
		      centerXIn: x,
		      centerZIn: z,
		      localWidthIn: bodyWidth / INCH,
		      localDepthIn: bodyDepth / INCH,
		      rotation,
		      slabWidthIn: Number(countertopTexture?.userData?.physicalWidthIn) || 138,
		      slabDepthIn: Number(countertopTexture?.userData?.physicalDepthIn) || 79,
		    });
		    const counterMaterial = new THREE.MeshPhysicalMaterial({
		      color: mappedCountertopTexture ? "#ffffff" : counterColor,
		      map: mappedCountertopTexture,
		      ...threeDPhysicalSurfaceProfile("countertop", Boolean(mappedCountertopTexture)),
		    });
		    counterMaterial.userData = {
		      selectedSurfaceRole: "countertop",
		      usesAuthoritativeProductImage: Boolean(mappedCountertopTexture),
		      worldSlabMapped: Boolean(mappedCountertopTexture?.userData?.worldSlabMapped),
		      materialOnlyNoGeometryChange: true,
		    };
    if (specialty.kind === "corner-drawer" || specialty.kind === "l-corner") {
      const counter = new THREE.Mesh(
        // An LSB/ERB or corner-drawer top follows the cabinet's true L
        // footprint: both wall-side edges flush, and both room-facing fronts
        // carried out by the same finished overhang as the adjoining runs.
        // This is the same outline `lCornerCountertopWorldPolygon` gives the
        // plan/takeoff and the shared `countertopSurfaces` 3D slab, so every
        // render path agrees on one corner-top geometry.
        lCornerCountertopWedgeGeometry(
          bodyWidth,
          bodyDepth,
          1.5 * INCH,
          lCornerLegRatio,
        ),
        counterMaterial,
      );
      counter.position.copy(cabinet.position);
      counter.rotation.y = rotation;
      counter.position.y = countertopCenterY;
      counter.userData = {
        specialtyProfile: specialty.kind,
        lCornerCountertop: true,
        completeLCornerCabinetTop: false,
        exactLCornerCountertopGeometry: true,
        coversCompleteCabinetTop: false,
        interiorNotchPreserved: true,
        frontOverhangIn: COUNTERTOP_FRONT_OVERHANG / INCH,
        wallSideReturnsFlush: true,
      };
      applyThreeDPlacementIdentity(counter, placementIdentity);
      root.add(counter);
    } else if (specialty.kind === "end-return") {
      const diagram = baseEndAttachedFrontLayout(bodyWidth, bodyDepth);
      const countertopSideLength = threeDCountertopDepthIn(diagram.sideLength / INCH) * INCH;
      const counter = new THREE.Mesh(
        baseEndDiagramGeometry(countertopSideLength, 1.5 * INCH),
        counterMaterial,
      );
      counter.position.copy(cabinet.position);
      counter.rotation.y = rotation;
      counter.position.y = countertopCenterY;
      counter.userData = {
        countertopDepthIn: threeDCountertopDepthIn(bodyDepth / INCH),
        endReturnCountertop: true,
        nonCornerEndReturnCountertop: true,
        diagramDefinedRearApexCountertop: true,
      };
      applyThreeDPlacementIdentity(counter, placementIdentity);
      root.add(counter);
    } else if (specialty.kind === "base-angle-end") {
      const hand: BaseAngleEndHand = sku.swing === "left" ? "left" : "right";
      const { plan, toFeet } = baseAngleEndFeet(widthIn, depthIn, hand);
      const counter = new THREE.Mesh(
        quarterOctagonExtrusion(plan.countertopVertices.map(toFeet), 1.5 * INCH),
        counterMaterial,
      );
      counter.position.copy(cabinet.position);
      counter.rotation.y = rotation;
      counter.position.y = countertopCenterY;
      counter.userData = {
        baseAngleEndCountertop: true,
        quarterOctagonCountertop: true,
        countertopOverhangIn: 1.5,
      };
      applyThreeDPlacementIdentity(counter, placementIdentity);
      root.add(counter);
    } else if (specialty.kind === "diagonal-corner") {
      const counter = new THREE.Mesh(
        diagonalCornerWedgeGeometry(
          bodyWidth,
          bodyDepth,
          1.5 * INCH,
          COUNTERTOP_FRONT_OVERHANG,
        ),
        counterMaterial,
      );
      counter.position.copy(cabinet.position);
      counter.rotation.y = rotation;
      counter.position.y = countertopCenterY;
      counter.userData = {
        diagonalCornerCountertop: true,
        exactDiagonalCornerGeometry: true,
        cornerFaceAngleDegrees: 45,
        frontOverhangIn: COUNTERTOP_FRONT_OVERHANG / INCH,
        wallSideReturnsFlush: true,
        // The two wall-side returns remain separate physical slab joins with
        // adjoining runs. They are intentional 45° miter seams, suitable for
        // an epoxy-filled field joint—not a fake overlapping or gap-filled top.
        epoxyMiterSeamAngleDegrees: 45,
        epoxyMiterSeamCompatible: true,
      };
      applyThreeDPlacementIdentity(counter, placementIdentity);
      root.add(counter);
    } else if (specialty.kind === "triangle-corner") {
      const counter = new THREE.Mesh(
        triangleCornerWedgeGeometry(bodyWidth + 0.12, bodyDepth + 0.12, 1.5 * INCH),
        counterMaterial,
      );
      counter.position.copy(cabinet.position);
      counter.rotation.y = rotation;
      counter.position.y = countertopCenterY;
      counter.userData = { triangleCornerCountertop: true };
      applyThreeDPlacementIdentity(counter, placementIdentity);
      root.add(counter);
    } else {
      const rearExtensionIn = Math.max(0, Number(sku.countertopRearExtensionIn) || 0);
      const countertopDepthIn = threeDSceneCountertopDepthIn(sku, bodyDepth / INCH) + rearExtensionIn;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(bodyWidth, 1.5 * INCH, countertopDepthIn * INCH), counterMaterial);
      counter.position.copy(cabinet.position);
      counter.rotation.y = rotation;
      counter.translateZ((COUNTERTOP_FRONT_OVERHANG - rearExtensionIn * INCH) / 2);
      counter.position.y = countertopCenterY;
      counter.userData = {
        countertopDepthIn,
        ...(rearExtensionIn > 0 ? { countertopRearExtensionIn: rearExtensionIn, bridgesBlindCornerToWall: true } : {}),
        ...(sku.fillerPieceGroupId ? { installedFillerCountertop: true } : {}),
      };
      if (specialty.kind === "blind-corner") counter.userData = { ...counter.userData, blindCornerCountertop: true };
      if (isFloorDishwasher) counter.userData = { ...counter.userData, dishwasherCountertopSupport: true, floorApplianceSupport: true };
      applyThreeDPlacementIdentity(counter, placementIdentity);
      root.add(counter);

	    }
	  }

	  // Island tops are assembled as merged spans elsewhere, so they are excluded
	  // from the normal per-cabinet countertop branch above. Waterfall end panels
	  // are cabinet-owned and must therefore be built independently for every
	  // selected base, including an island end.
	  const waterfallSides: Array<-1 | 1> = placement === "base"
	    ? [sku.waterfallLeft ? -1 : null, sku.waterfallRight ? 1 : null].filter((side): side is -1 | 1 => side !== null)
	    : [];
	  if (waterfallSides.length > 0) {
	    const countertopTexture = surfaceTextures?.countertop ?? null;
	    const mappedCountertopTexture = threeDTextureForCountertopMesh(countertopTexture, {
	      centerXIn: x,
	      centerZIn: z,
	      localWidthIn: bodyWidth / INCH,
	      localDepthIn: bodyDepth / INCH,
	      rotation,
	      slabWidthIn: Number(countertopTexture?.userData?.physicalWidthIn) || 138,
	      slabDepthIn: Number(countertopTexture?.userData?.physicalDepthIn) || 79,
	    });
	    const waterfallMaterial = new THREE.MeshPhysicalMaterial({
	      color: mappedCountertopTexture ? "#ffffff" : counterColor,
	      map: mappedCountertopTexture,
	      ...threeDPhysicalSurfaceProfile("countertop", Boolean(mappedCountertopTexture)),
	    });
	    const rearExtensionIn = Math.max(0, Number(sku.countertopRearExtensionIn) || 0);
	    const waterfallDepthIn = threeDSceneCountertopDepthIn(sku, bodyDepth / INCH) + rearExtensionIn;
	    const waterfallTop = countertopCenterY + 0.75 * INCH;
	    const panelThickness = 1.5 * INCH;
	    for (const side of waterfallSides) {
	      const panel = new THREE.Mesh(
	        new THREE.BoxGeometry(panelThickness, waterfallTop, waterfallDepthIn * INCH),
	        waterfallMaterial,
	      );
	      panel.position.copy(cabinet.position);
	      panel.rotation.y = rotation;
	      // Sit outside the cabinet carcass so the slab is visible at the chosen
	      // island end. The panel owns the countertop's 1.5-inch side overhang,
	      // rather than being embedded within the cabinet body.
	      panel.translateX(side * (bodyWidth / 2 + panelThickness / 2));
	      panel.translateZ((COUNTERTOP_FRONT_OVERHANG - rearExtensionIn * INCH) / 2);
	      panel.position.y = waterfallTop / 2;
	      panel.userData = {
	        waterfallPanel: true,
	        waterfallSide: side === -1 ? "left" : "right",
	        selectedSurfaceRole: "countertop",
	        fullHeightToFloor: true,
	        islandWaterfall: Boolean(sku.islandFace),
	      };
	      applyThreeDPlacementIdentity(panel, placementIdentity);
	      root.add(panel);
	    }
	  }
}

export type ThreeDPlacedWall = "back" | "front" | "left" | "right";

/**
 * Plan rotation is measured clockwise on a screen whose Y axis points down.
 * Three.js rotation around +Y has the opposite handedness in the X/Z plane, so
 * explicit non-perimeter placements must mirror the saved angle before their
 * local +Z front can match the Plan cabinet front.
 */
export function threeDPlanRotation(planRotationRadians: number): number {
	const fullTurn = Math.PI * 2;
	return ((-planRotationRadians % fullTurn) + fullTurn) % fullTurn;
}

/** Resolves the room wall that owns a rectangular placed item from its 2D footprint. */
export function threeDPlacedWall(
  cabinet: PlacedCabinet,
  room: Pick<RoomData, "width" | "depth">,
  toleranceIn = 1.5,
): ThreeDPlacedWall | null {
  const footprint = normalizedThreeDFootprint(cabinet);
  const distances: Array<{ wall: ThreeDPlacedWall; distance: number }> = [
    { wall: "back", distance: Math.abs(cabinet.y) },
    { wall: "front", distance: Math.abs(room.depth - (cabinet.y + footprint.d)) },
    { wall: "left", distance: Math.abs(cabinet.x) },
    { wall: "right", distance: Math.abs(room.width - (cabinet.x + footprint.w)) },
  ];
  const nearest = distances.reduce((closest, candidate) => candidate.distance < closest.distance ? candidate : closest);
  // Interior/island cabinets retain their explicit user rotation. Only an item
  // seated at a room boundary has an unambiguous wall-facing direction.
  return nearest.distance <= toleranceIn ? nearest.wall : null;
}

/**
 * Legacy base and wall runs retain their 2D quarter-turn even when their saved
 * perpendicular offset is too large for a strict proximity match. Use that
 * intended wall only when it agrees with the nearest physical wall.
 */
export function threeDLegacyWallAnchor(
  cabinet: PlacedCabinet,
  room: Pick<RoomData, "width" | "depth">,
): ThreeDPlacedWall | null {
  const footprint = normalizedThreeDFootprint(cabinet);
  const distances: Array<{ wall: ThreeDPlacedWall; distance: number }> = [
    { wall: "back", distance: Math.abs(cabinet.y) },
    { wall: "front", distance: Math.abs(room.depth - (cabinet.y + footprint.d)) },
    { wall: "left", distance: Math.abs(cabinet.x) },
    { wall: "right", distance: Math.abs(room.width - (cabinet.x + footprint.w)) },
  ];
  const nearest = distances.reduce((closest, candidate) => candidate.distance < closest.distance ? candidate : closest);
  const quarterTurn = ((Math.round(Number(cabinet.rotation) / 90) % 4) + 4) % 4;
  const rotatedWall: ThreeDPlacedWall = ["back", "left", "front", "right"][quarterTurn] as ThreeDPlacedWall;
  if (nearest.distance <= 18 && nearest.wall === rotatedWall) return rotatedWall;
  return threeDPlacedWall(cabinet, room, 6);
}

/**
 * Local fronts are modeled on positive Z. Convert each 2D room-wall placement
 * to a world rotation that points those fronts into usable room space while the
 * cabinet/appliance back remains against the wall.
 */
export function threeDRoomFacingRotation(
		  cabinet: PlacedCabinet,
		  room?: (Pick<RoomData, "ceilingHeight"> & Partial<Pick<RoomData, "width" | "depth" | "peninsulaRuns" | "customWalls">>) | null,
		  fallbackRotation = 0,
	) {
	  if (cabinet.islandFace) {
	    const islandFacing = {
	      front: 0,
	      back: Math.PI,
	      left: -Math.PI / 2,
	      right: Math.PI / 2,
	    } as const;
	    return islandFacing[cabinet.islandFace];
	  }
		  // A cabinet seated on a known wall run (standard side, drawn wall or
		  // peninsula) faces into the room exactly as that run frame says. This is
		  // one rule for every wall kind; only run-less legacy records fall back to
		  // inferring a wall from their plan coordinates below.
		  const seatedRun = room && Number.isFinite(room.width) && Number.isFinite(room.depth)
		    ? seatedWallRunFrame(cabinet, room as RoomData)
		    : null;
		  const seatedKind = placedCornerGeometryKind(cabinet);
		  // Rectangular corner bodies (L, diagonal, triangle, corner-drawer) keep
		  // their authored two-leg plan turn below; every other seated body faces
		  // the room exactly as its run frame says, on every wall kind.
		  if (seatedRun && (seatedKind === "standard" || seatedKind === "blind-corner")) {
		    return threeDPlanRotation(seatedRun.facingRotation * Math.PI / 180);
		  }
  // A seated true-corner body keeps its two-leg plan turn, but a plan
  // rotation only names an axis (0 and 180 draw the same footprint). The run
  // it is seated on says which way that axis faces, on every wall kind, so a
  // corner upper on a drawn wall can never face the wall.
  if (seatedRun) {
    const savedTurn = ((Math.round(fallbackRotation * 180 / Math.PI) % 360) + 360) % 360;
    const facing = ((Math.round(seatedRun.facingRotation) % 360) + 360) % 360;
    const sameAxis = (((savedTurn - facing) % 180) + 180) % 180 === 0;
    return threeDPlanRotation((sameAxis ? facing : savedTurn) * Math.PI / 180);
  }
		  // A record that names one of this room's runs but sits off that run's
		  // axis keeps its authored plan turn rather than being re-homed onto
		  // whichever perimeter wall its coordinates happen to be nearest.
		  if (!seatedRun && cabinet.wallId && room && wallRunFrame(cabinet.wallId, room as RoomData)) return threeDPlanRotation(fallbackRotation);
		  // A locked 45° polygon-wall cabinet already carries its exact scene-facing
		  // angle. Do not infer a nearby rectangular wall and turn it back to 0°/90°.
		  const explicitAngle = ((Math.round(Number(cabinet.rotation)) % 360) + 360) % 360;
			  if (explicitAngle === 45 || explicitAngle === 135 || explicitAngle === 225 || explicitAngle === 315) return threeDPlanRotation(fallbackRotation);
	  if (!room || !Number.isFinite(room.width) || !Number.isFinite(room.depth)) return fallbackRotation;
  const kind = placedCornerGeometryKind(cabinet);
  // Every true corner body (L / lazy-Susan / easy-reach, diagonal, triangle,
  // corner-drawer) is authored with the wall corner at its local back-left and
  // its front toward the room, exactly like plan rotation 0 in the top-left
  // corner. Three.js turns the opposite way from the plan, so the ONE rule for
  // every corner kind on every wall (standard side, drawn 90° or 45° join) is
  // the same mirror a standard cabinet uses: threeDPlanRotation(plan turn).
  // A blind corner is rectangular; its front resolves from the wall below.
  if (kind !== "standard" && kind !== "blind-corner") return threeDPlanRotation(fallbackRotation);
  const facing: Record<ThreeDPlacedWall, number> = {
    back: 0,
    front: Math.PI,
    left: Math.PI / 2,
    right: -Math.PI / 2,
  };
  const resolvedRoom = room as Pick<RoomData, "width" | "depth">;
  const defaultWall = threeDPlacedWall(cabinet, resolvedRoom);
  // A cabinet and fitted filler can both touch two walls at the end of a run.
  // In that tie, preserve the saved 2D run axis: 90°/270° belongs to the nearest
  // left/right wall, while 0°/180° belongs to the nearest back/front wall. This
  // prevents a right-wall cabinet moved by the filler workflow from becoming a
  // front-wall cabinet merely because its final edge also touches the front wall.
  const savedQuarterTurn = ((Number(cabinet.rotation) % 360) + 360) % 360;
  const footprint = normalizedThreeDFootprint(cabinet);
  const leftDistance = Math.abs(cabinet.x);
  const rightDistance = Math.abs(resolvedRoom.width - (cabinet.x + footprint.w));
  const backDistance = Math.abs(cabinet.y);
  const frontDistance = Math.abs(resolvedRoom.depth - (cabinet.y + footprint.d));
  const sideWall: ThreeDPlacedWall = leftDistance <= rightDistance ? "left" : "right";
  const horizontalWall: ThreeDPlacedWall = backDistance <= frontDistance ? "back" : "front";
  const usesVerticalRun = savedQuarterTurn === 90 || savedQuarterTurn === 270;
  const intendedWall = usesVerticalRun ? sideWall : horizontalWall;
  const intendedWallDistance = usesVerticalRun ? Math.min(leftDistance, rightDistance) : Math.min(backDistance, frontDistance);
  const wall = intendedWallDistance <= 6 ? intendedWall : defaultWall;
  if (wall) return facing[wall];
  // Left and right walls both store plan rotation 90°. The raw angle faces
  // the left wall. A pulled-forward over-fridge cabinet that has lost its wall
  // id still belongs to the nearer side wall, and the right wall faces -90°.
  if (usesVerticalRun && (cabinet.depthPositionAdjusted || cabinet.refrigeratorAssemblyRole === "bridge")) {
    return facing[sideWall];
  }
  return fallbackRotation;
}

export function threeDBlindCornerFrontLayout(bodyWidth: number, doorSide: "left" | "right", openingWidthIn?: number | null) {
	  const requestedOpening = Number(openingWidthIn) * INCH;
	  const doorWidth = Number.isFinite(requestedOpening) && requestedOpening > 0
	    ? Math.min(bodyWidth * 0.5, Math.max(bodyWidth * 0.2, requestedOpening))
	    : bodyWidth / 3;
  const blindWidth = bodyWidth - doorWidth;
  const doorOnRight = doorSide === "right";
  return {
    doorSide,
    blindSide: doorOnRight ? "left" as const : "right" as const,
    doorWidth,
    blindWidth,
    doorX: doorOnRight ? bodyWidth / 2 - doorWidth / 2 : -bodyWidth / 2 + doorWidth / 2,
    blindX: doorOnRight ? -bodyWidth / 2 + blindWidth / 2 : bodyWidth / 2 - blindWidth / 2,
  };
}

export function existingCabinetTransform(
  cabinet: PlacedCabinet,
  room?: (Pick<RoomData, "ceilingHeight"> & Partial<Pick<RoomData, "width" | "depth" | "peninsulaRuns" | "customWalls">>) | null,
  peers?: readonly PlacedCabinet[],
) {
  // Placed coordinates are the top-left of the 2D rotation-aware footprint.
  // Using nominal width/depth here offsets rotated runs by up to half a cabinet,
  // producing artificial gaps in the 3D scene.
  const footprint = normalizedThreeDFootprint(cabinet);
  const width = numberValue(footprint.w, 24);
  const depth = numberValue(footprint.d, BASE_DEPTH);
  const savedRotation = Number(cabinet.rotation);
  const sharedKind = placedCornerGeometryKind(cabinet);
  const hasPlacedRoom = Number.isFinite(room?.width) && Number.isFinite(room?.depth);
  // A corner body seated on a wall run (its wallId/wallOffset name a run of
  // this room) already carries its exact two-leg rotation from the shared
  // corner seating, on every wall kind. Only a run-less legacy corner record
  // still infers its quarter turn from the nearest rectangular room corner.
  const seatedOnRun = hasPlacedRoom && seatedWallRunFrame(cabinet, room as RoomData) != null;
  const cornerTurn = hasPlacedRoom && !seatedOnRun && (sharedKind === "diagonal" || sharedKind === "triangle" || sharedKind === "l-shape" || sharedKind === "corner-drawer")
    ? cornerRotationForPlaced(cabinet, room as RoomData)
    : null;
  // The plan turn (seated rotation, or the inferred rectangle corner for a
  // legacy record) is mirrored once, for every corner kind, inside
  // threeDRoomFacingRotation. No per-kind pre-rotation here.
  const planRotation = cornerTurn ?? savedRotation;
  // 2D horizontal walls share a 0° rotation and vertical walls share 90°, which
  // is sufficient for a plan footprint but cannot distinguish back/front or
  // left/right in a 3D room. Resolve orientation from the placed wall so every
  // front projects into the room and every back sits against its wall.
  const savedRotationRadians = Number.isFinite(planRotation) ? planRotation * Math.PI / 180 : 0;
  const rotation = threeDRoomFacingRotation(cabinet, room, savedRotationRadians);
  const sharedElevation = elevationBox(cabinet, room, peers);
  const explicitMountBottom = cabinet.mountBottom == null ? null : numberValue(cabinet.mountBottom, 0);
  // A knee drawer hangs under the desk. A saved base mount of 0 is the floor
  // default, not a chosen height, so the shared elevation wins in both views.
  const bottom = isKneeDrawerItem(cabinet)
    ? sharedElevation.bottom
    : cabinet.islandFace && cabinet.mountBottomAdjusted !== true
    ? sharedElevation.bottom
    : cabinet.placement === "wall" || cabinet.placement === "appliance" || explicitMountBottom != null
      ? explicitMountBottom ?? sharedElevation.bottom
    : cabinet.placement === "baseTop"
      ? STD.BASE_HEIGHT - numberValue(cabinet.height, 6)
      : cabinet.placement === "underCabinet"
        ? WALL_BOTTOM - numberValue(cabinet.height, 6)
        : 0;
  // A locked 45° measured-wall placement stores the axis-aligned rotated-body
  // origin. Corner products use a square physical footprint, so recover the
  // rotated envelope center before creating their 3D body; otherwise an ERB36
  // looks offset from the same vertex it correctly occupies in the plan.
  const normalizedSavedRotation = ((Math.round(savedRotation) % 360) + 360) % 360;
  const lockedAngledCorner = Boolean(
    cabinet.wallId
    && cabinet.wallOffset != null
    && sharedKind !== "standard"
    && [45, 135, 225, 315].includes(normalizedSavedRotation),
  );
  const angledRadians = normalizedSavedRotation * Math.PI / 180;
  const rotatedBoundWidth = Math.abs(width * Math.cos(angledRadians)) + Math.abs(depth * Math.sin(angledRadians));
  const rotatedBoundDepth = Math.abs(width * Math.sin(angledRadians)) + Math.abs(depth * Math.cos(angledRadians));
  let x = cabinet.x + (lockedAngledCorner ? rotatedBoundWidth : width) / 2;
  let z = cabinet.y + (lockedAngledCorner ? rotatedBoundDepth : depth) / 2;
  // Older saved designs sometimes carry a small perpendicular gap even though
  // their end-run cabinet is intended to sit on the closest wall. Keep explicit
  // Move In/Move Out adjustments intact, but seat legacy end runs flush so their
  // backs do not float inside the room.
	const isPeninsulaCabinet = Boolean(room?.peninsulaRuns?.some((run) => run.id === cabinet.wallId));
	const preserveGlassStackerFrontDepth = Boolean(
	  cabinet.depthPositionAdjusted &&
	  cabinet.stackedOnCabinetUid &&
	  isStacker(cabinet) &&
	  isGlassDoorCabinet(cabinet),
	);
  // An over-fridge cabinet (and any wall box pulled forward on purpose) keeps
  // that front. Snapping it back to the wall is what recessed it behind the panels.
  const preserveAdjustedWallDepth = Boolean(
    cabinet.placement === "wall" && cabinet.depthPositionAdjusted,
  );
  // A Continuous Wall Builder run is an explicit measured segment, not a
  // legacy rectangular-room edge. A 45-degree base or appliance can happen to
  // be near the rectangular room's front/left boundary; re-seating it to that
  // unrelated wall changes its center independently of the adjoining cabinet
  // and creates a visible range-side gap in 3D. Its `wallId` + `wallOffset`
  // placement already describes the exact, authoritative wall plane.
  const isMeasuredWallCabinet = Boolean(hasPlacedRoom && seatedWallRunFrame(cabinet, room as RoomData));
  const legacyWall = hasPlacedRoom
    && !isPeninsulaCabinet
	    && !isMeasuredWallCabinet
	    && !cabinet.islandFace
	    && !preserveGlassStackerFrontDepth
	    && !preserveAdjustedWallDepth
	    && cabinet.placement === "wall"
    ? cabinetWall(cabinet, room as RoomData)
    : hasPlacedRoom
      && !isPeninsulaCabinet
      && !isMeasuredWallCabinet
      && !cabinet.islandFace
      && !cabinet.depthPositionAdjusted
      && cabinet.placement === "base"
      ? threeDLegacyWallAnchor(cabinet, room as Pick<RoomData, "width" | "depth">)
      : null;
  if (legacyWall === "left") x = width / 2;
  if (legacyWall === "right") x = (room as Pick<RoomData, "width">).width - width / 2;
  if (legacyWall === "back") z = depth / 2;
  if (legacyWall === "front") z = (room as Pick<RoomData, "depth">).depth - depth / 2;
  return { x, z, rotation, bottom };
}

/** One physical top per occupied peninsula: voids remain covered, and only the exposed far end may waterfall. */
/** Seating-bar edge: a small eased roundover. bevelOffset = -bevelSize keeps the outline at its true plan size. */
export const RAISED_BAR_EDGE_EASE_IN = 0.25;
export function threeDPeninsulaCountertopGeometry(surface: CountertopSurface, length: number, depth: number) {
  if (!surface.polygon || surface.polygon.length < 3) {
    return new THREE.BoxGeometry(length * INCH, STD.COUNTERTOP_THICKNESS * INCH, depth * INCH);
  }
  const shape = new THREE.Shape();
  surface.polygon.forEach((point, index) => {
    const x = (point.x - length / 2) * INCH;
    const y = (point.y - depth / 2) * INCH;
    if (index === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const eased = Boolean(surface.raisedBar);
  const ease = RAISED_BAR_EDGE_EASE_IN * INCH;
  const geometry = new THREE.ExtrudeGeometry(shape, eased ? {
    depth: (STD.COUNTERTOP_THICKNESS - 2 * RAISED_BAR_EDGE_EASE_IN) * INCH,
    bevelEnabled: true,
    bevelThickness: ease,
    bevelSize: ease,
    bevelOffset: -ease,
    bevelSegments: 3,
    steps: 1,
  } : {
    depth: STD.COUNTERTOP_THICKNESS * INCH,
    bevelEnabled: false,
    steps: 1,
  });
  geometry.translate(0, 0, -(eased ? (STD.COUNTERTOP_THICKNESS - 2 * RAISED_BAR_EDGE_EASE_IN) : STD.COUNTERTOP_THICKNESS) * INCH / 2);
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Seating-bar corbels: iron L-brackets under the outward overhang, as in the
 * reference photos. Purely visual 3D; they never change the countertop outline,
 * overhang, price, or collision.
 */
export function raisedBarCorbelPlan(
  polygon: { x: number; y: number }[],
  normal: { x: number; y: number },
  overhangIn: number,
): { tangentIn: number; faceIn: number; armIn: number }[] {
  if (polygon.length < 3 || overhangIn <= 1.5) return [];
  // The strip polygon IS the overhang: its far edge is the outer edge, its near edge is the cabinet back.
  const proj = polygon.map((pt) => pt.x * normal.x + pt.y * normal.y);
  const far = Math.max(...proj);
  const tan = { x: -normal.y, y: normal.x };
  const edge = polygon.filter((_, i) => far - proj[i]! <= 1 / 16).map((pt) => pt.x * tan.x + pt.y * tan.y);
  if (edge.length < 2) return [];
  const lo = Math.min(...edge) + 3;
  const hi = Math.max(...edge) - 3;
  if (hi - lo < 6) return [];
  const count = Math.max(2, Math.round((hi - lo) / 24) + 1);
  const arm = Math.min(6, Math.max(3, overhangIn - 8));
  return Array.from({ length: count }, (_, i) => ({
    tangentIn: lo + ((hi - lo) * i) / (count - 1),
    faceIn: Math.min(...proj),
    armIn: arm,
  }));
}

/**
 * A miter changes a slab's plan area, not its physical front-to-back depth.
 * The 3D extrusion must retain the measured surface depth used to author its
 * local polygon. Deriving depth from area ÷ length recenters a 45°-cut slab
 * around the wrong axis and makes the return appear detached from its join.
 */
export function threeDPeninsulaCountertopPhysicalDepth(surface: CountertopSurface, length: number): number {
  const physicalDepth = Number(surface.depth);
  if (Number.isFinite(physicalDepth) && physicalDepth > 0) return physicalDepth;
  return Math.max(0.1, (surface.areaInches ?? length * 25.5) / Math.max(0.1, length));
}

export function addThreeDPeninsulaCountertops(
  root: THREE.Group,
  room: RoomData,
  placed: PlacedCabinet[],
  counterColor: string,
  countertopTexture?: THREE.Texture | null,
  sinks: readonly { type?: string | null; apronFront?: boolean | null; x: number; y: number; width: number; depth: number; wallSide?: string | null }[] = [],
) {
  const surfaces = applyApronFrontCountertopNotches(
    countertopSurfaces(placed, room).filter((surface) => Boolean(surface.peninsulaRunId)),
    sinks,
  );
  for (const surface of surfaces) {
    const run = room.peninsulaRuns?.find((candidate) => candidate.id === surface.peninsulaRunId);
    if (!run) continue;
    const isUnifiedAssembly = Boolean(surface.peninsulaRunIds && surface.peninsulaRunIds.length > 1);
    // Raised/extended slabs are rebuilt as world outlines (rotation 0), so their local length is their own width, not the run length.
    const usesOwnWidth = isUnifiedAssembly || (Boolean(surface.raisedBar) && Boolean(surface.polygon) && !(surface.rotation ?? 0));
    const length = Math.max(0.1, usesOwnWidth ? surface.width : surface.linearInches ?? run.length);
    const depth = threeDPeninsulaCountertopPhysicalDepth(surface, length);
    const planRotation = (surface.rotation ?? 0) * Math.PI / 180;
    const rotation = threeDPlanRotation(planRotation);
    const planTangent = { x: Math.cos(planRotation), z: Math.sin(planRotation) };
    const centerX = surface.x + surface.width / 2;
    const centerZ = surface.y + surface.depth / 2;
    const mappedTexture = countertopTexture ? threeDTextureForCountertopMesh(countertopTexture, {
      centerXIn: centerX, centerZIn: centerZ, localWidthIn: length, localDepthIn: depth, rotation,
      slabWidthIn: Number(countertopTexture.userData?.physicalWidthIn) || 138,
      slabDepthIn: Number(countertopTexture.userData?.physicalDepthIn) || 79,
    }) : null;
    const material = new THREE.MeshPhysicalMaterial({ color: mappedTexture ? "#ffffff" : counterColor, map: mappedTexture, ...threeDPhysicalSurfaceProfile("countertop", Boolean(mappedTexture)) });
    material.userData = { selectedSurfaceRole: "countertop", peninsulaContinuousSlab: true, materialOnlyNoGeometryChange: true };
    const slab = new THREE.Mesh(threeDPeninsulaCountertopGeometry(surface, length, depth), material);
    const finishedHeight = surface.countertopHeightIn ?? STD.COUNTERTOP_HEIGHT;
    slab.position.set(centerX * INCH, (finishedHeight - STD.COUNTERTOP_THICKNESS / 2) * INCH, centerZ * INCH);
    slab.rotation.y = rotation;
    const lowerWorktopExtensionIn = surface.raisedBar ? 0 : peninsulaLowerWorktopOppositeSideExtensionIn(run, room);
    slab.userData = {
      peninsulaCountertop: true,
      peninsulaRunId: run.id,
      peninsulaRunIds: surface.peninsulaRunIds ?? [run.id],
      unifiedPeninsulaAssembly: isUnifiedAssembly,
      runStartIn: surface.runStartIn ?? 0,
      physicalDepthIn: depth,
      lowerWorktopExtensionIn,
      seatingOverhangIn: surface.raisedBar ? 0 : peninsulaCountertopSeatingOverhang(run, room),
      ponyWallBarOverhangIn: surface.raisedBar ? 0 : peninsulaCountertopPonyWallBarOverhang(run, room),
      ponyWallBackExtensionIn: surface.raisedBar ? 0 : peninsulaCountertopPonyWallBackExtensionIn(run, room),
      raisedBar: Boolean(surface.raisedBar),
      raisedBarUsesSharedCountertopOutline: Boolean(surface.raisedBarUsesSharedCountertopOutline),
      raisedBarOverhangIn: surface.raisedBarOverhangIn ?? null,
      countertopHeightIn: finishedHeight,
      bridgesCabinetVoids: false,
      preservesRangeOpening: true,
      miteredStart: surface.miteredStart ?? false,
      miteredEnd: surface.miteredEnd ?? false,
    };
    root.add(slab);
    if (surface.raisedBar) {
      const barFrame = peninsulaRunEndpoints(run, room);
      const barFaceNormal = countertopRunFaceNormal(barFrame.radians, run.cabinetSide ?? "left");
      const barNormal = { x: -barFaceNormal.x, y: -barFaceNormal.y }; // brackets sit under the BACK overhang
      const barTan = { x: -barNormal.y, y: barNormal.x };
      const ironMaterial = new THREE.MeshStandardMaterial({ color: "#c9c5bd", roughness: 0.9, metalness: 0.0 });
      const barBottom = (surface.countertopHeightIn ?? STD.COUNTERTOP_HEIGHT) - STD.COUNTERTOP_THICKNESS;
      const barRadians = Math.atan2(barNormal.y, barNormal.x);
      // Step riser ("backsplash" of the lower top): a same-material vertical panel on the bar's near edge,
      // filling the gap from the lower worktop up to the raised bar. It sits inside the bar strip, never over the lower top.
      {
        const poly = countertopSurfacePlanPolygon(surface);
        const proj = poly.map((pt) => pt.x * barNormal.x + pt.y * barNormal.y);
        const near = Math.min(...proj);
        const edgeT = poly.filter((_, i) => proj[i]! - near <= 1 / 16).map((pt) => pt.x * barTan.x + pt.y * barTan.y);
        const lowerTop = STD.COUNTERTOP_HEIGHT;
        const riseIn = barBottom - lowerTop;
        if (edgeT.length >= 2 && riseIn > 0.25) {
          const lo = Math.min(...edgeT), hi = Math.max(...edgeT);
          const riserThick = 1.25;
          const riser = new THREE.Mesh(new THREE.BoxGeometry(riserThick * INCH, riseIn * INCH, (hi - lo) * INCH), slab.material);
          const rx = barNormal.x * (near + riserThick / 2) + barTan.x * ((lo + hi) / 2);
          const rz = barNormal.y * (near + riserThick / 2) + barTan.y * ((lo + hi) / 2);
          riser.position.set(rx * INCH, (lowerTop + riseIn / 2) * INCH, rz * INCH);
          riser.rotation.y = -Math.atan2(barNormal.y, barNormal.x);
          riser.userData = { raisedBarRiser: true, peninsulaRunId: run.id, visualOnly: true, materialOnlyNoGeometryChange: true };
          root.add(riser);
        }
      }
      (run.countertopRaisedBarCorbels ? raisedBarCorbelPlan(countertopSurfacePlanPolygon(surface), barNormal, surface.raisedBarOverhangIn ?? 15) : []).forEach((c, index) => {
        const corbel = new THREE.Group();
        const faceX = barNormal.x * c.faceIn + barTan.x * c.tangentIn;
        const faceZ = barNormal.y * c.faceIn + barTan.y * c.tangentIn;
        const thick = 0.75;
        const drop = 3;
        // Local +X points outward from the support face; the group is rotated to the overhang normal.
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.35 * INCH, drop * INCH, thick * INCH), ironMaterial);
        back.position.set(0.25 * INCH, (barBottom - drop / 2) * INCH, 0);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(c.armIn * INCH, 0.5 * INCH, thick * INCH), ironMaterial);
        arm.position.set((c.armIn / 2) * INCH, (barBottom - 0.25) * INCH, 0);
        const brace = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(c.armIn * 0.8, drop * 0.8) * INCH, 0.4 * INCH, 0.8 * INCH), ironMaterial);
        brace.position.set((c.armIn * 0.4) * INCH, (barBottom - drop * 0.4) * INCH, 0);
        brace.rotation.z = -Math.atan2(drop, c.armIn);
        corbel.add(back, arm); // diagonal brace removed: supports read as a quiet shadow-line, not hardware
        corbel.position.set(faceX * INCH, 0, faceZ * INCH);
        corbel.rotation.y = -barRadians;
        corbel.userData = { raisedBarCorbel: true, peninsulaRunId: run.id, index, visualOnly: true };
        root.add(corbel);
      });
      continue;
    }
    const terminalRun = surface.peninsulaTerminalRunId
      ? room.peninsulaRuns?.find((candidate) => candidate.id === surface.peninsulaTerminalRunId) ?? run
      : run;
    const reachesFarEnd = isUnifiedAssembly || (surface.runStartIn ?? 0) + length >= terminalRun.length - 0.01;
    if (!peninsulaCountertopWaterfallEnd(terminalRun, room) || !reachesFarEnd) continue;
    const terminalGeometry = peninsulaRunEndpoints(terminalRun, room);
    const terminalLength = terminalRun.length;
    const terminalOppositeSideExtension = peninsulaLowerWorktopOppositeSideExtensionIn(terminalRun, room);
    const terminalDepth = COUNTERTOP_DEPTH_IN + terminalOppositeSideExtension;
    const terminalCenter = wallPlacementAt(0, terminalLength, terminalDepth, terminalRun.id as WallSide, room, terminalRun.cabinetSide ?? "left");
    const terminalFootprint = placedFootprint({
      uid: `peninsula-waterfall-${terminalRun.id}`,
      cabinetId: 0,
      masterCode: "PENINSULA-WATERFALL",
      description: "Peninsula waterfall",
      placement: "base",
      x: terminalCenter.x,
      y: terminalCenter.y,
      width: terminalLength,
      depth: terminalDepth,
      height: STD.COUNTERTOP_THICKNESS,
      rotation: terminalCenter.rotation,
    });
    const terminalPlanTangent = { x: Math.cos(terminalGeometry.radians), z: Math.sin(terminalGeometry.radians) };
    const terminalFaceNormal = countertopRunFaceNormal(terminalGeometry.radians, terminalRun.cabinetSide ?? "left");
    const terminalRotation = threeDPlanRotation(terminalGeometry.radians);
    const terminalCenterX = terminalCenter.x + terminalFootprint.w / 2 - terminalFaceNormal.x * terminalOppositeSideExtension;
    const terminalCenterZ = terminalCenter.y + terminalFootprint.d / 2 - terminalFaceNormal.y * terminalOppositeSideExtension;
    const waterfall = new THREE.Mesh(new THREE.BoxGeometry(STD.COUNTERTOP_THICKNESS * INCH, STD.COUNTERTOP_HEIGHT * INCH, terminalDepth * INCH), material.clone());
    waterfall.position.set((terminalCenterX + terminalPlanTangent.x * (terminalLength / 2 + STD.COUNTERTOP_THICKNESS / 2)) * INCH, STD.COUNTERTOP_HEIGHT * INCH / 2, (terminalCenterZ + terminalPlanTangent.z * (terminalLength / 2 + STD.COUNTERTOP_THICKNESS / 2)) * INCH);
    waterfall.rotation.y = terminalRotation;
    waterfall.userData = { peninsulaWaterfall: true, peninsulaRunId: terminalRun.id, peninsulaRunIds: surface.peninsulaRunIds ?? [run.id], exposedFarEnd: true };
    root.add(waterfall);
  }
}

/**
 * Draws the authoritative continuous-wall countertop surfaces. At a verified
 * 45-degree return, `countertopSurfaces` has already cut the two base-supported
 * slabs to one shared fabricated seam and added the one physical wall-side
 * infill polygon required by the 11-inch corner holds. Rendering the surfaces
 * here keeps 3D, Plan, materials, and pricing on identical geometry without a
 * wall-side void or a free-gap countertop bridge.
 */
export function addThreeDMeasuredWallMiterCountertops(
  root: THREE.Group,
  room: RoomData,
  placed: PlacedCabinet[],
  counterColor: string,
  countertopTexture?: THREE.Texture | null,
  sinks: readonly { type?: string | null; apronFront?: boolean | null; x: number; y: number; width: number; depth: number; wallSide?: string | null }[] = [],
) {
  const surfaces = applyApronFrontCountertopNotches(
    countertopSurfaces(placed, room).filter((surface) => Boolean(surface.customWallId)),
    sinks,
  );
  for (const surface of surfaces) {
    const length = Math.max(0.1, surface.linearInches ?? surface.width);
    const depth = Math.max(0.1, surface.depth);
    const planRotation = (surface.rotation ?? 0) * Math.PI / 180;
    const rotation = threeDPlanRotation(planRotation);
    const centerX = surface.x + surface.width / 2;
    const centerZ = surface.y + surface.depth / 2;
    const mappedTexture = countertopTexture ? threeDTextureForCountertopMesh(countertopTexture, {
      centerXIn: centerX,
      centerZIn: centerZ,
      localWidthIn: length,
      localDepthIn: depth,
      rotation,
      slabWidthIn: Number(countertopTexture.userData?.physicalWidthIn) || 138,
      slabDepthIn: Number(countertopTexture.userData?.physicalDepthIn) || 79,
    }) : null;
    const material = new THREE.MeshPhysicalMaterial({
      color: mappedTexture ? "#ffffff" : counterColor,
      map: mappedTexture,
      ...threeDPhysicalSurfaceProfile("countertop", Boolean(mappedTexture)),
    });
    material.userData = {
      selectedSurfaceRole: "countertop",
      usesAuthoritativeProductImage: Boolean(mappedTexture),
      worldSlabMapped: Boolean(mappedTexture?.userData?.worldSlabMapped),
      materialOnlyNoGeometryChange: true,
    };
    const bridge = new THREE.Mesh(
      threeDPeninsulaCountertopGeometry(surface, length, depth),
      material,
    );
    bridge.position.set(centerX * INCH, (STD.COUNTERTOP_HEIGHT - STD.COUNTERTOP_THICKNESS / 2) * INCH, centerZ * INCH);
    bridge.rotation.y = rotation;
    bridge.userData = {
      measuredWallContinuousCountertop: true,
      measuredWallMiterCountertop: Boolean(surface.customWallMiterWallIds?.length),
      measuredWallCornerInfillCountertop: Boolean(surface.customWallCornerInfill),
      measuredWallSquareCornerCountertop: Boolean(surface.customWallSquareCornerWallIds?.length),
      customWallId: surface.customWallId,
      customWallMiterWallIds: surface.customWallMiterWallIds,
      customWallMiterVertexId: surface.customWallMiterVertexId,
      customWallSquareCornerWallIds: surface.customWallSquareCornerWallIds,
      customWallSquareCornerVertexId: surface.customWallSquareCornerVertexId,
      miterAngleDegrees: surface.customWallMiterWallIds?.length ? 45 : undefined,
      physicalMiterSeam: Boolean(surface.customWallMiterWallIds?.length),
      physicalSquareCornerSeam: Boolean(surface.customWallSquareCornerWallIds?.length),
      miteredStart: surface.miteredStart ?? false,
      miteredEnd: surface.miteredEnd ?? false,
    };
    root.add(bridge);
  }
}

/**
 * Standard rooms use the same resolved countertop surfaces as the Floor Plan,
 * materials list, and measured-wall renderer.  Rendering a slab per cabinet
 * leaves visible seams and can keep an obsolete corner contour after the
 * shared source has already combined a run into one physical piece.
 */
/**
 * True when a shared countertop surface physically sits over the cabinet —
 * the cabinet's plan centre lies inside the slab outline (small tolerance).
 * Free-standing cabinets (no wall seat) are snapped to a wall by the shared
 * surface builder; their slab lands on the wall instead of over the box, so
 * that slab covers nothing and the cabinet keeps its own top.
 */
export function countertopSurfaceCoversCabinet(surface: CountertopSurface, cabinet: PlacedCabinet): boolean {
  const { w, d } = rotatedSize(cabinet);
  const point = { x: cabinet.x + w / 2, y: cabinet.y + d / 2 };
  const polygon = countertopSurfacePlanPolygon(surface);
  if (polygon.length < 3) return false;
  const tolerance = 0.75;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    const intersects = ((a.y > point.y) !== (b.y > point.y))
      && (point.x < ((b.x - a.x) * (point.y - a.y)) / ((b.y - a.y) || 1e-9) + a.x);
    if (intersects) inside = !inside;
  }
  if (inside) return true;
  // Tolerate a centre that sits exactly on the outline (touching-run seams).
  const minX = Math.min(...polygon.map((v) => v.x)) - tolerance;
  const maxX = Math.max(...polygon.map((v) => v.x)) + tolerance;
  const minY = Math.min(...polygon.map((v) => v.y)) - tolerance;
  const maxY = Math.max(...polygon.map((v) => v.y)) + tolerance;
  if (point.x < minX || point.x > maxX || point.y < minY || point.y > maxY) return false;
  return polygon.length === 4 && !surface.polygon;
}

/** Standard-room shared slabs that actually sit over at least one counter-bearing base. */
export function threeDStandardCountertopSurfaces(
  room: RoomData,
  placed: PlacedCabinet[],
  island?: IslandZone | null,
  ponyWalls: PonyWall[] = [],
): CountertopSurface[] {
  const bases = placed.filter((cabinet) => bearsCountertop(cabinet));
  const all = countertopSurfaces(placed, room, island, ponyWalls);
  // A free-standing chain is one fabricated path from the Continuous Wall
  // Builder's code (leg slabs + the 45° corner infill). Keep the whole path when
  // any member cabinet is under it, so the small corner piece is not dropped.
  const coveredChains = new Set(
    all
      .filter((surface) => surface.freestandingMemberUids?.length && bases.some((cabinet) => countertopSurfaceCoversCabinet(surface, cabinet)))
      .map((surface) => surface.cabinetRunId ?? ""),
  );
  return all.filter((surface) => (
    !surface.peninsulaRunId && !surface.customWallId && surface.kind !== "island"
    && (
      bases.some((cabinet) => countertopSurfaceCoversCabinet(surface, cabinet))
      || Boolean(surface.cabinetRunId?.startsWith("corner-fill"))
      || (surface.freestandingMemberUids?.length ? coveredChains.has(surface.cabinetRunId ?? "") : false)
    )
  ));
}

export function addThreeDStandardCountertops(
  root: THREE.Group,
  room: RoomData,
  placed: PlacedCabinet[],
  counterColor: string,
  countertopTexture?: THREE.Texture | null,
  island?: IslandZone | null,
  ponyWalls: PonyWall[] = [],
  sinks: readonly { type?: string | null; apronFront?: boolean | null; x: number; y: number; width: number; depth: number; wallSide?: string | null }[] = [],
) {
  const surfaces = applyApronFrontCountertopNotches(
    threeDStandardCountertopSurfaces(room, placed, island, ponyWalls),
    sinks,
  );
  for (const surface of surfaces) {
    // `linearInches` is the along-wall takeoff. On a side wall it is the Z run
    // length, not the slab's physical X width; use the plan surface dimensions.
    const length = Math.max(0.1, surface.width);
    const depth = Math.max(0.1, surface.depth);
    const rotation = threeDPlanRotation((surface.rotation ?? 0) * Math.PI / 180);
    const centerX = surface.x + surface.width / 2;
    const centerZ = surface.y + surface.depth / 2;
    const mappedTexture = countertopTexture ? threeDTextureForCountertopMesh(countertopTexture, {
      centerXIn: centerX,
      centerZIn: centerZ,
      localWidthIn: length,
      localDepthIn: depth,
      rotation,
      slabWidthIn: Number(countertopTexture.userData?.physicalWidthIn) || 138,
      slabDepthIn: Number(countertopTexture.userData?.physicalDepthIn) || 79,
    }) : null;
    const material = new THREE.MeshPhysicalMaterial({
      color: mappedTexture ? "#ffffff" : counterColor,
      map: mappedTexture,
      ...threeDPhysicalSurfaceProfile("countertop", Boolean(mappedTexture)),
    });
    material.userData = {
      selectedSurfaceRole: "countertop",
      usesAuthoritativeProductImage: Boolean(mappedTexture),
      worldSlabMapped: Boolean(mappedTexture?.userData?.worldSlabMapped),
      materialOnlyNoGeometryChange: true,
    };
    const slab = new THREE.Mesh(threeDPeninsulaCountertopGeometry(surface, length, depth), material);
    slab.position.set(centerX * INCH, (STD.COUNTERTOP_HEIGHT - STD.COUNTERTOP_THICKNESS / 2) * INCH, centerZ * INCH);
    slab.rotation.y = rotation;
    slab.userData = {
      standardRunCountertop: true,
      cabinetRunId: surface.cabinetRunId ?? null,
      physicalSharedSurface: true,
      preservesRangeOpening: true,
      bridgesCabinetVoids: false,
      sourcePolygonVertices: surface.polygon?.length ?? 4,
    };
    root.add(slab);
  }
}

type CrownPoint = { x: number; z: number };
type CrownEdgeKind = "front" | "left-return" | "right-return" | "diagonal-front";

export type ThreeDCrownPerimeterSegment = {
  ownerUid: string;
  kind: CrownEdgeKind;
  start: CrownPoint;
  end: CrownPoint;
  top: number;
  length: number;
  center: CrownPoint;
  rotation: number;
  diagonalCorner: boolean;
};

export type ThreeDCrownMiterJoint = {
  point: CrownPoint;
  top: number;
  firstDirection: CrownPoint;
  secondDirection: CrownPoint;
  ownerUids: [string, string];
  miterAngleDegrees: 45;
};

function measuredCrownSegment(
  ownerUid: string,
  kind: CrownEdgeKind,
  start: CrownPoint,
  end: CrownPoint,
  top: number,
  diagonalCorner: boolean,
): ThreeDCrownPerimeterSegment {
  return {
    ownerUid,
    kind,
    start,
    end,
    top,
    length: Math.hypot(end.x - start.x, end.z - start.z),
    center: { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 },
    rotation: -Math.atan2(end.z - start.z, end.x - start.x),
    diagonalCorner,
  };
}

function crownEndpointDirection(segment: ThreeDCrownPerimeterSegment, atStart: boolean): CrownPoint {
  const dx = atStart ? segment.end.x - segment.start.x : segment.start.x - segment.end.x;
  const dz = atStart ? segment.end.z - segment.start.z : segment.start.z - segment.end.z;
  const length = Math.hypot(dx, dz);
  return length > 1e-9 ? { x: dx / length, z: dz / length } : { x: 0, z: 0 };
}

/**
 * Identifies the same two-piece exposed turns that the crown takeoff treats as
 * mitered corners. Straight cabinet joins and unsupported branch connections
 * deliberately receive no visible miter seam.
 */
export function threeDCrownMiterJoints(segments: ThreeDCrownPerimeterSegment[]): ThreeDCrownMiterJoint[] {
  const endpointTolerance = 0.25;
  const straightJoinDotProduct = 0.999;
  const nodes: Array<{
    point: CrownPoint;
    endpoints: Array<{ segmentIndex: number; ownerUid: string; direction: CrownPoint; top: number }>;
  }> = [];
  const addEndpoint = (point: CrownPoint, endpoint: { segmentIndex: number; ownerUid: string; direction: CrownPoint; top: number }) => {
    const node = nodes.find((candidate) => Math.hypot(candidate.point.x - point.x, candidate.point.z - point.z) <= endpointTolerance);
    if (node) node.endpoints.push(endpoint);
    else nodes.push({ point, endpoints: [endpoint] });
  };
  segments.forEach((segment, segmentIndex) => {
    addEndpoint(segment.start, { segmentIndex, ownerUid: segment.ownerUid, direction: crownEndpointDirection(segment, true), top: segment.top });
    addEndpoint(segment.end, { segmentIndex, ownerUid: segment.ownerUid, direction: crownEndpointDirection(segment, false), top: segment.top });
  });
  return nodes.flatMap((node) => {
    if (node.endpoints.length !== 2) return [];
    const [first, second] = node.endpoints;
    if (!first || !second || first.segmentIndex === second.segmentIndex || Math.abs(first.top - second.top) > endpointTolerance) return [];
    const dot = first.direction.x * second.direction.x + first.direction.z * second.direction.z;
    if (Math.abs(dot) >= straightJoinDotProduct) return [];
    return [{
      point: node.point,
      top: (first.top + second.top) / 2,
      firstDirection: first.direction,
      secondDirection: second.direction,
      ownerUids: [first.ownerUid, second.ownerUid],
      miterAngleDegrees: 45 as const,
    }];
  });
}

type CrownMiterEndpointTrim = {
  startTopShift: number;
  endTopShift: number;
};

/**
 * A sloped crown rail rises outward from the cabinet edge. At an exposed turn,
 * both rail tips must meet at one shared outer apex rather than extending past
 * it as two square-ended boards. Trim only the raised edge along each rail;
 * the cabinet-top edge stays at the measured exposed perimeter, so takeoff is
 * not changed.
 */
export function crownMiterEndpointTrims(
  segments: ThreeDCrownPerimeterSegment[],
  riseInches: number,
): CrownMiterEndpointTrim[] {
  const trims = segments.map(() => ({ startTopShift: 0, endTopShift: 0 }));
  const maxPhysicalShift = Math.max(0, riseInches);
  const boundedShift = (value: number) => Number.isFinite(value)
    ? Math.max(-maxPhysicalShift, Math.min(maxPhysicalShift, value))
    : 0;
  const endpointTolerance = 0.25;
  for (const joint of threeDCrownMiterJoints(segments)) {
    const endpoints = segments.flatMap((segment, segmentIndex) => [
      { segment, segmentIndex, atStart: true, point: segment.start },
      { segment, segmentIndex, atStart: false, point: segment.end },
    ]).filter((endpoint) =>
      Math.hypot(endpoint.point.x - joint.point.x, endpoint.point.z - joint.point.z) <= endpointTolerance,
    );
    if (endpoints.length !== 2) continue;
    const outward = endpoints.map(({ segment }) => {
      const length = Math.max(segment.length, 1e-6);
      const directionX = (segment.end.x - segment.start.x) / length;
      const directionZ = (segment.end.z - segment.start.z) / length;
      return { x: directionZ, z: -directionX };
    });
    const directions = endpoints.map(({ segment }) => {
      const length = Math.max(segment.length, 1e-6);
      return {
        x: (segment.end.x - segment.start.x) / length,
        z: (segment.end.z - segment.start.z) / length,
      };
    });
    const firstRaisedEdge = {
      x: joint.point.x + outward[0]!.x * riseInches,
      z: joint.point.z + outward[0]!.z * riseInches,
    };
    const secondRaisedEdge = {
      x: joint.point.x + outward[1]!.x * riseInches,
      z: joint.point.z + outward[1]!.z * riseInches,
    };
    const cross = directions[0]!.x * directions[1]!.z - directions[0]!.z * directions[1]!.x;
    if (Math.abs(cross) <= 1e-6) continue;
    const betweenRaisedEdges = {
      x: secondRaisedEdge.x - firstRaisedEdge.x,
      z: secondRaisedEdge.z - firstRaisedEdge.z,
    };
    const firstShift = (betweenRaisedEdges.x * directions[1]!.z - betweenRaisedEdges.z * directions[1]!.x) / cross;
    const secondShift = (betweenRaisedEdges.x * directions[0]!.z - betweenRaisedEdges.z * directions[0]!.x) / cross;
    const shifts = [firstShift, secondShift];
    endpoints.forEach((endpoint, index) => {
      const trim = trims[endpoint.segmentIndex]!;
      // A crown cut may project only within the physical profile rise. Nearly
      // parallel or stale saved edges can otherwise create a mathematically huge
      // intersection and a long molding spike hanging across the room.
      const shift = boundedShift(shifts[index]!);
      if (endpoint.atStart) trim.startTopShift = shift;
      else trim.endTopShift = shift;
    });
  }
  return trims;
}

/** The three exposed local edges of a WDC pentagon: two returns and its diagonal front. */
export function diagonalCornerCrownSegments(bodyWidth: number, bodyDepth: number) {
  const vertices = diagonalCornerFootprintVertices(bodyWidth, bodyDepth);
  return [
    measuredCrownSegment("diagonal-corner", "right-return", vertices[1]!, vertices[2]!, 0, true),
    measuredCrownSegment("diagonal-corner", "diagonal-front", vertices[2]!, vertices[3]!, 0, true),
    measuredCrownSegment("diagonal-corner", "left-return", vertices[3]!, vertices[4]!, 0, true),
  ];
}

function worldCrownEdges(cabinet: PlacedCabinet, room: RoomData): ThreeDCrownPerimeterSegment[] {
  const cornerKind = placedCornerGeometryKind(cabinet);
  // An easy-reach/lazy-Susan wall corner is physically a 24-by-24 L, even
  // when its catalog row carries the normal 12-inch wall depth. Crown must use
  // the same normalized body envelope as the rendered cabinet or it will stop
  // at the shallow catalog rectangle instead of meeting both adjoining runs.
  const cornerBody = cornerKind === "l-shape" ? threeDCornerBodyDimensions(cabinet) : null;
  const width = Math.max(0.125, cornerBody?.width ?? numberValue(cabinet.width, 24));
  const depth = Math.max(0.125, cornerBody?.depth ?? numberValue(cabinet.depth, WALL_DEPTH));
  const transform = existingCabinetTransform(cabinet, room);
  const box = elevationBox(cabinet, room);
  const top = box.bottom + box.height;
  const diagonalCorner = cornerKind === "diagonal";
  const lCorner = cornerKind === "l-shape";
  const triangleCorner = cornerKind === "triangle";
  const lCornerParts = lCorner
    ? lCornerCarcassParts(width, depth, cabinet.placement === "wall" ? 0.5 : cornerLegRatioForPlaced(cabinet))
    : null;
  const localEdges = diagonalCorner
    ? diagonalCornerCrownSegments(width, depth).map(({ kind, start, end }) => ({ kind, start, end }))
    : lCornerParts
      ? [
          // Only the two room-facing legs and their short exposed end returns
          // receive crown. The two back edges are seated against the walls.
          { kind: "right-return" as const, start: { x: width / 2, z: -depth / 2 }, end: { x: width / 2, z: -depth / 2 + lCornerParts.legDepth } },
          { kind: "front" as const, start: { x: width / 2, z: -depth / 2 + lCornerParts.legDepth }, end: { x: -width / 2 + lCornerParts.legWidth, z: -depth / 2 + lCornerParts.legDepth } },
          { kind: "front" as const, start: { x: -width / 2 + lCornerParts.legWidth, z: -depth / 2 + lCornerParts.legDepth }, end: { x: -width / 2 + lCornerParts.legWidth, z: depth / 2 } },
          { kind: "left-return" as const, start: { x: -width / 2 + lCornerParts.legWidth, z: depth / 2 }, end: { x: -width / 2, z: depth / 2 } },
        ]
    : triangleCorner
      ? (() => {
          // A WTC/BTC is the right triangle of triangleCornerFootprintVertices:
          // its doors are the hypotenuse. The rectangular edge set put crown on
          // the full-depth side and then out across empty air, never on the door
          // face. Run it along the hypotenuse, outward toward the room.
          const [back, square, front] = triangleCornerFootprintVertices(width, depth);
          void back;
          return [
            { kind: "right-return" as const, start: square!, end: front! },
            { kind: "diagonal-front" as const, start: front!, end: { x: -width / 2, z: -depth / 2 } },
          ];
        })()
    : [
        { kind: "right-return" as const, start: { x: width / 2, z: -depth / 2 }, end: { x: width / 2, z: depth / 2 } },
        { kind: "front" as const, start: { x: width / 2, z: depth / 2 }, end: { x: -width / 2, z: depth / 2 } },
        { kind: "left-return" as const, start: { x: -width / 2, z: depth / 2 }, end: { x: -width / 2, z: -depth / 2 } },
      ];
  const cos = Math.cos(transform.rotation);
  const sin = Math.sin(transform.rotation);
  const toWorld = (point: CrownPoint): CrownPoint => ({
    x: transform.x + point.x * cos + point.z * sin,
    z: transform.z - point.x * sin + point.z * cos,
  });
  return localEdges.map((edge) => measuredCrownSegment(
    cabinet.uid,
    edge.kind,
    toWorld(edge.start),
    toWorld(edge.end),
    top,
    diagonalCorner,
  ));
}

type CrownFootprint = {
  ownerUid: string;
  top: number;
  points: CrownPoint[];
};

function worldCrownFootprints(cabinet: PlacedCabinet, room: RoomData): CrownFootprint[] {
  const cornerKind = placedCornerGeometryKind(cabinet);
  const cornerBody = cornerKind === "l-shape" ? threeDCornerBodyDimensions(cabinet) : null;
  const width = Math.max(0.125, cornerBody?.width ?? numberValue(cabinet.width, 24));
  const depth = Math.max(0.125, cornerBody?.depth ?? numberValue(cabinet.depth, WALL_DEPTH));
  const transform = existingCabinetTransform(cabinet, room);
  const box = elevationBox(cabinet, room);
  const localPointSets = cornerKind === "l-shape"
    ? (() => {
        // The coverage helper clips against convex polygons. Preserve the
        // physical L as its two overlapping rectangular carcass legs instead
        // of replacing it with a square that would hide crown at a valid run.
        const parts = lCornerCarcassParts(width, depth, cabinet.placement === "wall" ? 0.5 : cornerLegRatioForPlaced(cabinet));
        const rectangle = (part: { width: number; depth: number; x: number; z: number }) => [
          { x: part.x - part.width / 2, z: part.z - part.depth / 2 },
          { x: part.x + part.width / 2, z: part.z - part.depth / 2 },
          { x: part.x + part.width / 2, z: part.z + part.depth / 2 },
          { x: part.x - part.width / 2, z: part.z + part.depth / 2 },
        ];
        return [rectangle(parts.backLeg), rectangle(parts.sideLeg)];
      })()
    : [cornerKind === "diagonal"
    ? diagonalCornerFootprintVertices(width, depth)
    : cornerKind === "triangle"
    ? triangleCornerFootprintVertices(width, depth)
    : [
        { x: -width / 2, z: -depth / 2 },
        { x: width / 2, z: -depth / 2 },
        { x: width / 2, z: depth / 2 },
        { x: -width / 2, z: depth / 2 },
      ]];
  const cos = Math.cos(transform.rotation);
  const sin = Math.sin(transform.rotation);
  return localPointSets.map((localPoints) => ({
    ownerUid: cabinet.uid,
    top: box.bottom + box.height,
    points: localPoints.map((point) => ({
      x: transform.x + point.x * cos + point.z * sin,
      z: transform.z - point.x * sin + point.z * cos,
    })),
  }));
}

/**
 * Clips a crown edge against the occupied side of another upper footprint.
 * The edge is probed 1/4 inch outward from its owner, which absorbs legacy
 * one-eighth-inch placement drift without moving either cabinet. Convex polygon
 * clipping then preserves exact longitudinal boundaries, so a 12-to-24-inch
 * depth step keeps its full exposed 12-inch wrap.
 */
function crownEdgeCoveredByFootprint(edge: ThreeDCrownPerimeterSegment, blocker: CrownFootprint) {
  const seamTolerance = 0.25 + 1e-6;
  // Rule: crown lives only at a cabinet's own top and is never drawn below the
  // top of another cabinet. A neighbouring body whose top is at the same height
  // merges with this rail (its own edges take over); a neighbouring body that
  // is TALLER physically occupies the space the rail would pass through (e.g.
  // the refrigerator bridge beside a ceiling-height pantry), so it blocks too.
  // Only a body whose top is BELOW this rail leaves the edge exposed.
  if (edge.top > blocker.top + seamTolerance || edge.length <= 1e-6 || blocker.points.length < 3) return null;
  const dx = edge.end.x - edge.start.x;
  const dz = edge.end.z - edge.start.z;
  const outwardX = dz / edge.length;
  const outwardZ = -dx / edge.length;
  const probeStart = {
    x: edge.start.x + outwardX * seamTolerance,
    z: edge.start.z + outwardZ * seamTolerance,
  };
  let start = 0;
  let end = 1;
  for (let index = 0; index < blocker.points.length; index += 1) {
    const polygonStart = blocker.points[index]!;
    const polygonEnd = blocker.points[(index + 1) % blocker.points.length]!;
    const polygonDx = polygonEnd.x - polygonStart.x;
    const polygonDz = polygonEnd.z - polygonStart.z;
    const constant = polygonDx * (probeStart.z - polygonStart.z) - polygonDz * (probeStart.x - polygonStart.x);
    const slope = polygonDx * dz - polygonDz * dx;
    if (Math.abs(slope) <= 1e-9) {
      if (constant < -1e-6) return null;
      continue;
    }
    const boundary = -constant / slope;
    if (slope > 0) start = Math.max(start, boundary);
    else end = Math.min(end, boundary);
    if (end - start <= 1e-6) return null;
  }
  const endpointTolerance = seamTolerance / edge.length;
  if (start <= endpointTolerance) start = 0;
  if (end >= 1 - endpointTolerance) end = 1;
  start = Math.max(0, start);
  end = Math.min(1, end);
  return end - start > 1e-5 ? { start, end } : null;
}

/**
 * Resolves only the exposed top perimeter of complete upper runs. Cabinet backs
 * are never candidates. Collinear side edges at touching cabinet junctions
 * cancel one another; a partial overlap leaves only the depth-step wrap.
 */
export function threeDCrownPerimeterSegments(placed: PlacedCabinet[], room: RoomData) {
  // Crown follows the outside perimeter of the complete upper/tall run, at each
  // cabinet's OWN top (the refrigerator bridge hangs at its own mount height).
  // Edges come only from crown-eligible cabinets, but every upper/tall body is a
  // physical blocker: a ceiling-height pantry or refrigerator surround that
  // receives no crown itself must still stop the neighbouring run's return so
  // no rail is ever drawn through a cabinet box.
  const cabinets = crownEligibleCabinets(placed, room);
  const edges = cabinets.flatMap((cabinet) => worldCrownEdges(cabinet, room));
  const footprints = crownBlockingCabinets(placed, room).flatMap((cabinet) => worldCrownFootprints(cabinet, room));
  const exposed: ThreeDCrownPerimeterSegment[] = [];
  for (const edge of edges) {
	    const covered = footprints
      .filter((blocker) => blocker.ownerUid !== edge.ownerUid)
	      .map((blocker) => crownEdgeCoveredByFootprint(edge, blocker))
	      .filter((range): range is { start: number; end: number } => range != null)
	      .sort((a, b) => a.start - b.start);
    const merged: Array<{ start: number; end: number }> = [];
    for (const range of covered) {
      const last = merged[merged.length - 1];
      if (last && range.start <= last.end + 1e-5) last.end = Math.max(last.end, range.end);
      else merged.push({ ...range });
    }
    let cursor = 0;
    const visibleRanges: Array<{ start: number; end: number }> = [];
    for (const range of merged) {
      if (range.start > cursor + 1e-5) visibleRanges.push({ start: cursor, end: range.start });
      cursor = Math.max(cursor, range.end);
    }
    if (cursor < 1 - 1e-5) visibleRanges.push({ start: cursor, end: 1 });
    const dx = edge.end.x - edge.start.x;
    const dz = edge.end.z - edge.start.z;
    for (const range of visibleRanges) {
      const start = { x: edge.start.x + dx * range.start, z: edge.start.z + dz * range.start };
      const end = { x: edge.start.x + dx * range.end, z: edge.start.z + dz * range.end };
      exposed.push(measuredCrownSegment(edge.ownerUid, edge.kind, start, end, edge.top, edge.diagonalCorner));
    }
  }
  return exposed;
}

function createAngledCrownRailGeometry(
  segment: ThreeDCrownPerimeterSegment,
  rise: number,
  thickness: number,
  trim: CrownMiterEndpointTrim,
) {
  const directionX = (segment.end.x - segment.start.x) / Math.max(segment.length, 1e-6);
  const directionZ = (segment.end.z - segment.start.z) / Math.max(segment.length, 1e-6);
  const outwardX = directionZ;
  const outwardZ = -directionX;
  const profileThickness = thickness / Math.SQRT2;
  const profilePoints = (x: number, z: number, topShift: number) => {
    const base = [x, segment.top * INCH, z];
    const slope = [outwardX * rise, rise, outwardZ * rise];
    const normal = [-outwardX * profileThickness, profileThickness, -outwardZ * profileThickness];
    const along = [directionX * topShift * INCH, 0, directionZ * topShift * INCH];
    return [
      base,
      [base[0] + slope[0] + along[0], base[1] + slope[1], base[2] + slope[2] + along[2]],
      [base[0] + slope[0] + normal[0] + along[0], base[1] + slope[1] + normal[1], base[2] + slope[2] + normal[2] + along[2]],
      [base[0] + normal[0], base[1] + normal[1], base[2] + normal[2]],
    ];
  };
  const start = profilePoints(segment.start.x * INCH, segment.start.z * INCH, trim.startTopShift);
  const end = profilePoints(segment.end.x * INCH, segment.end.z * INCH, trim.endTopShift);
  const positions = [...start, ...end].flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex([
    0, 1, 2, 0, 2, 3,
    4, 6, 5, 4, 7, 6,
    0, 4, 5, 0, 5, 1,
    1, 5, 6, 1, 6, 2,
    2, 6, 7, 2, 7, 3,
    3, 7, 4, 3, 4, 0,
  ]);
  geometry.computeVertexNormals();
  return geometry;
}

export function addThreeDCrownMolding(
  root: THREE.Group,
  placed: PlacedCabinet[],
  room: RoomData,
  finishOverrides: Record<string, string> | undefined,
  fallbackColor: string,
) {
  const cabinetByUid = new Map(placed.map((cabinet) => [cabinet.uid, cabinet]));
  const segments = threeDCrownPerimeterSegments(placed, room);
  const crownProfileAngleRadians = Math.PI / 4;
  const crownProfileRise = 3 * INCH;
  const miterTrims = crownMiterEndpointTrims(segments, crownProfileRise / INCH);
  for (let segmentIndex = 0; segmentIndex < segments.length; segmentIndex += 1) {
    const segment = segments[segmentIndex]!;
    const cabinet = cabinetByUid.get(segment.ownerUid);
    if (!cabinet) continue;
    const railThickness = 0.075;
    const ownerGroup = root.children.find((node) => node.userData.placedUid === cabinet.uid);
    let ownerFinishMaterial: THREE.MeshStandardMaterial | null = null;
    ownerGroup?.traverse((node) => {
      if (ownerFinishMaterial || !(node instanceof THREE.Mesh)) return;
      const candidate = Array.isArray(node.material) ? node.material[0] : node.material;
      if (candidate instanceof THREE.MeshStandardMaterial && candidate.userData.selectedFinishSideSkin === true) {
        ownerFinishMaterial = candidate;
      }
    });
    // Sharing the owner cabinet's structural material keeps asynchronous sample
    // loading synchronized across its exposed side, toe kick, and crown.
    const material = ownerFinishMaterial
      ?? new THREE.MeshStandardMaterial({ color: finishOverrides?.[cabinet.uid] ?? fallbackColor, roughness: 0.58, metalness: 0.01 });
    const rail = new THREE.Mesh(
      createAngledCrownRailGeometry(
        segment,
        crownProfileRise,
        railThickness,
        miterTrims[segmentIndex] ?? { startTopShift: 0, endTopShift: 0 },
      ),
      material,
    );
    rail.userData = {
      crownMolding: true,
      continuousCabinetTrim: true,
      placementUid: segment.ownerUid,
      crownMoldingFront: segment.kind === "front" || segment.kind === "diagonal-front",
      crownMoldingReturn: segment.kind === "left-return" || segment.kind === "right-return",
      diagonalCornerCrown: segment.diagonalCorner,
      exposedTopEdge: true,
      segment: segment.kind,
      continuousRunOverlap: true,
      selectedFinishStructuralSurface: true,
      sharesOwnerCabinetFinishMaterial: Boolean(ownerFinishMaterial),
      angledCrownProfile: true,
      crownProfileAngleDegrees: 45,
      crownProfileRiseInches: crownProfileRise / INCH,
      crownProfileOutwardRunInches: crownProfileRise / INCH,
      isUprightCrownProfile: false,
      flushOutsideMiter: true,
    };
    root.add(rail);
  }
}

export type ThreeDContinuousToeKickSegment = {
  wallId: string;
  start: number;
  end: number;
  depth: number;
  memberUids: string[];
  includesInstalledFiller: boolean;
  anchorUid: string;
};

/**
 * Merges touching base cabinets and their installed fillers into one recessed
 * toe-kick board. It uses the same wallId/wallOffset path on standard rooms,
 * measured walls, and peninsulas; a true gap or a change in cabinet depth
 * remains a physical break rather than an invented bridge.
 */
export function threeDContinuousToeKickSegments(placed: PlacedCabinet[], room: RoomData): ThreeDContinuousToeKickSegment[] {
  const candidates = placed.flatMap((cabinet) => {
    if (cabinet.placement !== "base" || isKneeDrawerItem(cabinet) || placedCornerGeometryKind(cabinet) !== "standard") return [];
    const wallId = cabinetWall(cabinet, room);
    if (!wallRunFrame(wallId, room)) return [];
    // A free-standing box in the middle of the room is only *nearest* to this
    // wall; it has no wall run, so it keeps its own toe kick instead of
    // projecting a board onto the wall it does not touch.
    if (!cabinet.wallId && !isAgainstWall(cabinet, wallId, room)) return [];
    const start = wallRunOffset(cabinet, wallId, room);
    const end = start + wallRunSpan(cabinet, wallId, room);
    const depth = Math.max(0, Number(cabinet.depth) || STD.BASE_DEPTH);
    return end > start + 0.001 ? [{ cabinet, wallId, start, end, depth, isFiller: isFillerItem(cabinet) }] : [];
  }).sort((left, right) => left.wallId.localeCompare(right.wallId) || left.depth - right.depth || left.start - right.start);

  const runs: ThreeDContinuousToeKickSegment[] = [];
  for (const candidate of candidates) {
    const last = runs.at(-1);
    const sameRun = last
      && last.wallId === candidate.wallId
      && Math.abs(last.depth - candidate.depth) <= 0.125
      && candidate.start <= last.end + 0.125;
    if (sameRun) {
      last.end = Math.max(last.end, candidate.end);
      last.memberUids.push(candidate.cabinet.uid);
      last.includesInstalledFiller ||= candidate.isFiller;
      continue;
    }
    runs.push({
      wallId: candidate.wallId,
      start: candidate.start,
      end: candidate.end,
      depth: candidate.depth,
      memberUids: [candidate.cabinet.uid],
      includesInstalledFiller: candidate.isFiller,
      anchorUid: candidate.cabinet.uid,
    });
  }
  return runs;
}

/** Renders the selected continuous toe-kick trim without altering cabinet or filler purchase data. */
export function addThreeDContinuousToeKicks(
  root: THREE.Group,
  segments: ThreeDContinuousToeKickSegment[],
  room: RoomData,
  finishOverrides: Record<string, string> | undefined,
  fallbackColor: string,
) {
  for (const segment of segments) {
    const frame = wallRunFrame(segment.wallId, room);
    if (!frame || segment.end <= segment.start + 0.001) continue;
    const length = segment.end - segment.start;
    const midpoint = segment.start + length / 2;
    // The board is recessed three inches from the cabinet face on its own run.
    const inset = Math.max(0, segment.depth - 3);
    const center = {
      x: frame.start.x + frame.tangent.x * midpoint + frame.inward.x * inset,
      y: frame.start.y + frame.tangent.y * midpoint + frame.inward.y * inset,
    };
    const ownerGroup = root.children.find((node) => node.userData.placedUid === segment.anchorUid);
    let ownerFinishMaterial: THREE.MeshStandardMaterial | null = null;
    ownerGroup?.traverse((node) => {
      if (ownerFinishMaterial || !(node instanceof THREE.Mesh)) return;
      const candidate = Array.isArray(node.material) ? node.material[0] : node.material;
      if (candidate instanceof THREE.MeshStandardMaterial && candidate.userData.selectedFinishSideSkin === true) ownerFinishMaterial = candidate;
    });
    const material = ownerFinishMaterial
      ?? new THREE.MeshStandardMaterial({ color: finishOverrides?.[segment.anchorUid] ?? fallbackColor, roughness: 0.48, metalness: 0.01 });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(length * INCH + 0.01, STD.TOE_KICK * INCH, 0.055),
      material,
    );
    board.position.set(center.x * INCH, STD.TOE_KICK * INCH / 2, center.y * INCH);
    board.rotation.y = threeDPlanRotation(frame.facingRotation * Math.PI / 180);
    board.userData = {
      continuousToeKick: true,
      continuousCabinetTrim: true,
      placementUid: segment.anchorUid,
      memberUids: [...segment.memberUids],
      wallId: segment.wallId,
      runStartIn: segment.start,
      runEndIn: segment.end,
      runLengthIn: length,
      toeKickHeightIn: STD.TOE_KICK,
      toeKickRecessIn: 3,
      includesInstalledFiller: segment.includesInstalledFiller,
      selectedFinishStructuralSurface: true,
      sharesOwnerCabinetFinishMaterial: Boolean(ownerFinishMaterial),
    };
    root.add(board);
  }
}

export type ThreeDGlassStackerRearSupportSpec = {
  stackerUid: string;
  parentUid: string;
  width: number;
  height: number;
  stackerDepth: number;
  gapDepth: number;
};

/**
 * Returns the concealed pack-out needed when a shallow glass stacker is seated
 * flush with the face of a deeper 24-inch upper. A same-finish rear filler hides
 * the chase while a simple 2x4-style frame supports the stacker from behind.
 */
export function threeDGlassStackerRearSupportSpecs(placed: PlacedCabinet[]): ThreeDGlassStackerRearSupportSpec[] {
  const byUid = new Map(placed.map((cabinet) => [cabinet.uid, cabinet]));
  return placed.flatMap((stacker) => {
    if (!stacker.stackedOnCabinetUid || !isStacker(stacker) || !isGlassDoorCabinet(stacker)) return [];
    const parent = byUid.get(stacker.stackedOnCabinetUid);
    if (!parent) return [];
    const parentDepth = Math.max(0, Number(parent.depth) || STD.WALL_DEPTH);
    const stackerDepth = Math.max(0, Number(stacker.depth) || STD.WALL_DEPTH);
    const gapDepth = parentDepth - stackerDepth;
    if (gapDepth <= 0.25) return [];
    return [{
      stackerUid: stacker.uid,
      parentUid: parent.uid,
      width: Math.max(0.125, Number(stacker.width) || Number(parent.width) || 24),
      height: Math.max(0.125, Number(stacker.height) || 12),
      stackerDepth,
      gapDepth,
    }];
  });
}

export function addThreeDGlassStackerRearSupports(
  root: THREE.Group,
  placed: PlacedCabinet[],
  room: RoomData,
  finishOverrides: Record<string, string> | undefined,
  fallbackColor: string,
) {
  const byUid = new Map(placed.map((cabinet) => [cabinet.uid, cabinet]));
  for (const support of threeDGlassStackerRearSupportSpecs(placed)) {
    const stacker = byUid.get(support.stackerUid);
    if (!stacker) continue;
    const transform = existingCabinetTransform(stacker, room);
    const box = elevationBox(stacker, room);
    const ownerGroup = root.children.find((node) => node.userData.placedUid === stacker.uid);
    let ownerFinishMaterial: THREE.MeshStandardMaterial | null = null;
    ownerGroup?.traverse((node) => {
      if (ownerFinishMaterial || !(node instanceof THREE.Mesh)) return;
      const candidate = Array.isArray(node.material) ? node.material[0] : node.material;
      if (candidate instanceof THREE.MeshStandardMaterial && candidate.userData.selectedFinishSideSkin === true) {
        ownerFinishMaterial = candidate;
      }
    });
    const material = ownerFinishMaterial
      ?? new THREE.MeshStandardMaterial({
        color: finishOverrides?.[stacker.uid] ?? fallbackColor,
        roughness: 0.62,
        metalness: 0,
      });
    const group = new THREE.Group();
    group.position.set(transform.x * INCH, 0, transform.z * INCH);
    group.rotation.y = transform.rotation;
    group.userData = {
      glassStackerRearSupport: true,
      stackerUid: support.stackerUid,
      parentUid: support.parentUid,
      concealedTwoByFourFrame: true,
      rearFillerPanel: true,
      gapDepthInches: support.gapDepth,
    };

    const rearPanelThickness = Math.min(0.75, support.gapDepth);
    const rearPanel = new THREE.Mesh(
      new THREE.BoxGeometry(support.width * INCH, support.height * INCH, rearPanelThickness * INCH),
      material,
    );
    rearPanel.position.set(
      0,
      (box.bottom + support.height / 2) * INCH,
      (-support.stackerDepth / 2 - support.gapDepth + rearPanelThickness / 2) * INCH,
    );
    rearPanel.userData = { glassStackerRearFiller: true, concealedSupport: true };
    group.add(rearPanel);

    // Close both exposed ends of the pack-out with thin, finish-matched filler
    // panels. The 2x4 rails remain concealed instead of showing as a beige box
    // beside the refrigerator upper when viewed from an open end of the run.
    const sidePanelThickness = Math.min(0.75, support.width / 2);
    for (const side of [-1, 1] as const) {
      const sidePanel = new THREE.Mesh(
        new THREE.BoxGeometry(sidePanelThickness * INCH, support.height * INCH, support.gapDepth * INCH),
        material,
      );
      sidePanel.position.set(
        side * (support.width / 2 - sidePanelThickness / 2) * INCH,
        (box.bottom + support.height / 2) * INCH,
        (-support.stackerDepth / 2 - support.gapDepth / 2) * INCH,
      );
      sidePanel.userData = {
        glassStackerRearFillerSide: side === -1 ? "left" : "right",
        concealedSupport: true,
        selectedFinishStructuralSurface: true,
      };
      group.add(sidePanel);
    }

    const railHeight = Math.min(3.5, support.height / 2);
    for (const verticalCenter of [box.bottom + railHeight / 2, box.bottom + support.height - railHeight / 2]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(support.width * INCH, railHeight * INCH, support.gapDepth * INCH),
        material,
      );
      rail.position.set(0, verticalCenter * INCH, (-support.stackerDepth / 2 - support.gapDepth / 2) * INCH);
      rail.userData = { glassStackerTwoByFourSupport: true, concealedSupport: true };
      group.add(rail);
    }
    group.userData.sharesOwnerCabinetFinishMaterial = Boolean(ownerFinishMaterial);
    root.add(group);
  }
}

/**
 * A hood must share the range center along its wall axis. Older plans can retain
 * a small manual x/y nudge from drag placement; preserving that offset makes the
 * hood float beside its cooktop in 3D even though both records represent one
 * range zone in the 2D plan.
 */
export function savedRangeHoodTransform(
  hood: PlacedCabinet,
  placed: PlacedCabinet[],
  room: RoomData,
) {
  const transform = existingCabinetTransform(hood, room);
  if (!/^HOOD[-_]?/i.test(hood.masterCode ?? "")) return transform;
  if (hood.rangeHoodPositionAdjusted) return transform;
  const hoodRotation = ((Number(hood.rotation) % 360) + 360) % 360;
  const range = placed.find((item) => {
    if (!/^RANGE[-_]?/i.test(item.masterCode ?? "")) return false;
    const rangeRotation = ((Number(item.rotation) % 360) + 360) % 360;
    return rangeRotation === hoodRotation;
  });
  if (!range) return transform;
  const rangeTransform = existingCabinetTransform(range, room);
  // A 90°/270° appliance sits on a left/right wall, so Z is the along-wall
  // center; otherwise X is the along-wall center.
  if (hoodRotation === 90 || hoodRotation === 270) return { ...transform, z: rangeTransform.z };
  return { ...transform, x: rangeTransform.x };
}

export function threeDWallDragGhostBox(candidate: PlacedCabinet, room: RoomData) {
  const transform = existingCabinetTransform(candidate, room);
  const footprint = placedFootprint(candidate);
  const box = elevationBox(candidate, room);
  return {
    position: { x: transform.x * INCH, y: (box.bottom + box.height / 2) * INCH, z: transform.z * INCH },
    size: {
      width: Math.max(0.125, footprint.w * INCH),
      height: Math.max(0.125, box.height * INCH),
      depth: Math.max(0.125, footprint.d * INCH),
    },
  };
}

/** When a saved range zone has both an old microwave placeholder and a true hood,
 * display the explicit hood above the cooktop instead of drawing both appliances
 * into the same 2D coordinate. */
export function shouldRenderSavedSceneCabinet(cabinet: PlacedCabinet, placed: PlacedCabinet[]) {
	if (cabinet.integratedWallBlindFiller) return false;
  if (!/^MW[-_]?/i.test(cabinet.masterCode ?? "")) return true;
  const microwaveRotation = ((Number(cabinet.rotation) % 360) + 360) % 360;
  const matchingRange = placed.some((item) => /^RANGE[-_]?/i.test(item.masterCode ?? "")
    && ((Number(item.rotation) % 360) + 360) % 360 === microwaveRotation);
  const matchingHood = placed.some((item) => /^HOOD[-_]?/i.test(item.masterCode ?? "")
    && ((Number(item.rotation) % 360) + 360) % 360 === microwaveRotation);
  return !(matchingRange && matchingHood);
}

/**
 * Older CDB saves sometimes stored only the accessible 24-inch leg depth.
 * The 2D corner-drawer drawing is nevertheless a full 36-by-36 L footprint,
 * so normalize before deriving either its scene body or its 2D-to-3D center.
 */
export function normalizedThreeDFootprint(cabinet: PlacedCabinet) {
  const cornerDrawer = /^cdb[-_]?\d/i.test(cabinet.masterCode) || /corner drawer base/i.test(cabinet.description ?? "");
  if (!cornerDrawer) return placedFootprint(cabinet);
  const size = Math.max(24, Number((cabinet.masterCode.match(/(\d{2})/) ?? [])[1]) || 36);
  return placedFootprint({ ...cabinet, width: size, depth: size });
}

/**
 * Three.js rotates a local cabinet box after its dimensions are applied, while
 * the 2D placed footprint is already expressed in world axes. Reuse the shared
 * 2D footprint for every corner family, then reverse a 90°/270° turn only for
 * the local mesh box. This keeps diagonal, L, blind, and end-return geometry
 * on the exact 2D envelope without double-applying rotation.
 */
export function threeDCornerBodyDimensions(cabinet: PlacedCabinet) {
  const sharedKind = placedCornerGeometryKind(cabinet);
  const isSharedCorner = sharedKind !== "standard";
  if (!isSharedCorner) return null;
  const footprint = normalizedThreeDFootprint(cabinet);
  const rotation = ((Number(cabinet.rotation) % 360) + 360) % 360;
  const quarterTurn = rotation === 90 || rotation === 270;
  return quarterTurn
    ? { width: footprint.d, depth: footprint.w }
    : { width: footprint.w, depth: footprint.d };
}

export function sinkFixtureTransform(sink: SinkFixture) {
  const planRotation = Number.isFinite(sink.planRotation) ? Number(sink.planRotation) * Math.PI / 180 : 0;
  return {
    x: (sink.x + sink.width / 2) * INCH,
    z: (sink.y + sink.depth / 2) * INCH,
    countertopTop: COUNTERTOP_TOP * INCH,
    rotation: threeDPlanRotation(planRotation),
  };
}

export function sinkFaucetTransform(sink: SinkFixture, rearDeckOffsetIn?: number) {
  const sinkTransform = sinkFixtureTransform(sink);
  const sinkDepth = sink.sourceDepth ?? sink.depth;
  // Deck-mounted faucets sit on the counter behind the basin's rear rim.
  // Fixtures saved before the rear-deck datum existed use the same 1.25 inch
  // setback so a legacy faucet is not drawn down inside the bowl. A resolved
  // offset (from window/backsplash clearance) replaces that datum without
  // moving the faucet off the rear deck.
  const offset = sinkDepth / 2 + (rearDeckOffsetIn ?? sink.faucetRearDeckOffsetIn ?? 1.25);
  const back = sink.wallSide === "bottom"
    ? { x: 0, z: offset * INCH }
    : sink.wallSide === "left"
      ? { x: -offset * INCH, z: 0 }
      : sink.wallSide === "right"
        ? { x: offset * INCH, z: 0 }
        : { x: 0, z: -offset * INCH };
  return {
    x: sinkTransform.x + back.x,
    z: sinkTransform.z + back.z,
    countertopTop: sinkTransform.countertopTop,
    back,
  };
}

function roundedRectangleContour(width: number, depth: number, radius: number, cornerSegments = 6) {
  const halfWidth = width / 2;
  const halfDepth = depth / 2;
  const cornerRadius = Math.max(0.001, Math.min(radius, halfWidth * 0.46, halfDepth * 0.46));
  const corners = [
    { x: halfWidth - cornerRadius, z: halfDepth - cornerRadius, start: 0 },
    { x: -halfWidth + cornerRadius, z: halfDepth - cornerRadius, start: Math.PI / 2 },
    { x: -halfWidth + cornerRadius, z: -halfDepth + cornerRadius, start: Math.PI },
    { x: halfWidth - cornerRadius, z: -halfDepth + cornerRadius, start: Math.PI * 1.5 },
  ];
  return corners.flatMap((corner) => Array.from({ length: cornerSegments }, (_, index) => {
    const angle = corner.start + (index / cornerSegments) * Math.PI / 2;
    return new THREE.Vector2(
      corner.x + Math.cos(angle) * cornerRadius,
      corner.z + Math.sin(angle) * cornerRadius,
    );
  }));
}

/**
 * Build only the four sloped interior walls of a sink bowl. The top remains
 * genuinely open and the separately rendered floor sits at the measured bowl
 * depth, avoiding the sealed rounded box that previously looked like a flat lid.
 */
export function recessedSinkBowlGeometry(width: number, depth: number, height: number, radius: number) {
  const sideInset = Math.min(1.25 * INCH, width * 0.12, depth * 0.12);
  const bottomWidth = Math.max(width * 0.58, width - sideInset * 2);
  const bottomDepth = Math.max(depth * 0.58, depth - sideInset * 2);
  const topContour = roundedRectangleContour(width, depth, radius);
  const bottomContour = roundedRectangleContour(bottomWidth, bottomDepth, Math.max(0.025, radius * 0.66));
  const positions: number[] = [];
  const indices: number[] = [];
  topContour.forEach((point) => positions.push(point.x, 0, point.y));
  bottomContour.forEach((point) => positions.push(point.x, -height, point.y));
  for (let index = 0; index < topContour.length; index++) {
    const next = (index + 1) % topContour.length;
    const bottomIndex = index + topContour.length;
    const bottomNext = next + topContour.length;
    indices.push(index, next, bottomIndex, next, bottomNext, bottomIndex);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData = { openSinkBowlGeometry: true, bottomWidth, bottomDepth, measuredDepth: height };
  return geometry;
}

/**
 * A recessed bowl with an OVAL or CIRCULAR opening.
 *
 * `recessedSinkBowlGeometry` builds a rounded rectangle, which is why a shopper
 * who picked the round PL-3608 got a rectangular basin: the renderer had no other
 * shape. A bathroom vanity basin's plan shape comes from its specification sheet,
 * so it is drawn as published.
 */
export function ellipticalSinkBowlGeometry(
  width: number,
  depth: number,
  height: number,
  segments = 72,
) {
  // The bowl walls draw in slightly as they descend, as a moulded china basin does.
  const sideInset = Math.min(1.25 * INCH, width * 0.12, depth * 0.12);
  const bottomWidth = Math.max(width * 0.58, width - sideInset * 2);
  const bottomDepth = Math.max(depth * 0.58, depth - sideInset * 2);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push((cos * width) / 2, 0, (sin * depth) / 2);
  }
  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    positions.push((cos * bottomWidth) / 2, -height, (sin * bottomDepth) / 2);
  }
  for (let index = 0; index < segments; index += 1) {
    const next = (index + 1) % segments;
    const bottomIndex = index + segments;
    const bottomNext = next + segments;
    indices.push(index, next, bottomIndex, next, bottomNext, bottomIndex);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.userData = { openSinkBowlGeometry: true, ellipticalSinkBowl: true, bottomWidth, bottomDepth, measuredDepth: height };
  return geometry;
}

function sinkInteriorStencilMaterial<T extends THREE.Material>(material: T, stencilRef: number): T {
  material.depthTest = false;
  material.depthWrite = false;
  material.stencilWrite = true;
  material.stencilRef = stencilRef;
  material.stencilFunc = THREE.EqualStencilFunc;
  material.stencilFail = THREE.KeepStencilOp;
  material.stencilZFail = THREE.KeepStencilOp;
  material.stencilZPass = THREE.KeepStencilOp;
  return material;
}

/**
 * How far the apron slab sits from the sink's plan center, measured on the axis
 * that runs into the room.
 *
 * A farmhouse sink's apron is its FRONT face: the same face that looks into the
 * room as the cabinet doors below it. The wall-normal axis on the plan is depth
 * for a top/bottom wall and width for a left/right wall, and the apron's own
 * thickness lies on that axis. Using the lateral span here (the old code) pushed
 * the slab out by half the sink's width, which is the "apron stands 6 inches
 * proud" bug.
 */
export function farmhouseApronEdgeInsetIn(input: {
  planWidthIn: number;
  planDepthIn: number;
  apronThicknessIn: number;
  side: string;
}): number {
  const lateralSpanIn = input.side === "left" || input.side === "right" ? input.planWidthIn : input.planDepthIn;
  return Math.max(0, lateralSpanIn / 2 - input.apronThicknessIn / 2);
}

const apronEdgeInset = farmhouseApronEdgeInsetIn;

/**
 * One oblong deck plate, flat on the counter, with a center hole the faucet
 * passes through. Width and thickness are the unpublished stand-ins.
 */
function deckPlateGeometry(lengthIn: number, widthIn: number, thicknessIn: number, holeDiameterIn: number) {
  const length = lengthIn * INCH;
  const breadth = widthIn * INCH;
  const thickness = thicknessIn * INCH;
  const x = length / 2;
  const y = breadth / 2;
  const radius = Math.min(0.35 * INCH, x * 0.45, y * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-x + radius, -y);
  shape.lineTo(x - radius, -y);
  shape.absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0, false);
  shape.lineTo(x, y - radius);
  shape.absarc(x - radius, y - radius, radius, 0, Math.PI / 2, false);
  shape.lineTo(-x + radius, y);
  shape.absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI, false);
  shape.lineTo(-x, -y + radius);
  shape.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, (holeDiameterIn * INCH) / 2, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 12 });
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Stainless wire grid with a perimeter frame and four rubber feet, sitting on the bowl floor. */
function addProceduralSinkBottomGrid(
  addFixtureNode: (node: THREE.Object3D) => void,
  layout: BottomGridLayout,
  origin: { x: number; y: number; z: number },
  stencilRef: number,
  pelicanProfileId: string | undefined,
  bowlIndex: number,
) {
  const width = layout.widthIn * INCH;
  const depth = layout.depthIn * INCH;
  const rodRadius = (layout.rodDiameterIn * INCH) / 2;
  const frameRadius = (layout.frameDiameterIn * INCH) / 2;
  const footRadius = (layout.footDiameterIn * INCH) / 2;
  const footHeight = layout.footHeightIn * INCH;
  const wireY = footHeight + frameRadius;
  const group = new THREE.Group();
  group.position.set(origin.x, origin.y, origin.z);
  group.renderOrder = 24;
  group.userData = {
    sinkBottomGrid: true,
    fixtureDetail: true,
    pelicanProfileId,
    sinkBowlIndex: bowlIndex + 1,
    gridWidthIn: layout.widthIn,
    gridDepthIn: layout.depthIn,
    gridInsetIn: layout.insetIn,
  };
  const wireMaterial = sinkInteriorStencilMaterial(new THREE.MeshPhysicalMaterial({
    color: "#e7eef1",
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.2,
    clearcoatRoughness: 0.25,
  }), stencilRef);
  const footMaterial = sinkInteriorStencilMaterial(new THREE.MeshStandardMaterial({
    color: "#2b2b2b",
    metalness: 0.05,
    roughness: 0.85,
  }), stencilRef);
  const addWire = (mesh: THREE.Mesh, role: "frame" | "rod") => {
    mesh.renderOrder = 24;
    mesh.userData = { sinkBottomGrid: true, sinkBottomGridPart: role, fixtureDetail: true, sinkBowlIndex: bowlIndex + 1 };
    group.add(mesh);
  };
  const bar = (length: number, radius: number, x: number, z: number, axis: "x" | "z", role: "frame" | "rod") => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, Math.max(length, radius * 2), 8), wireMaterial);
    if (axis === "x") mesh.rotation.z = Math.PI / 2;
    else mesh.rotation.x = Math.PI / 2;
    mesh.position.set(x, wireY, z);
    addWire(mesh, role);
  };
  bar(width, frameRadius, 0, -depth / 2, "x", "frame");
  bar(width, frameRadius, 0, depth / 2, "x", "frame");
  bar(depth, frameRadius, -width / 2, 0, "z", "frame");
  bar(depth, frameRadius, width / 2, 0, "z", "frame");
  const rodCount = bottomGridRodCount(layout.widthIn);
  const span = Math.max(0, width - frameRadius * 4);
  if (rodCount > 0 && span > 0) {
    const step = span / (rodCount + 1);
    const rodLength = Math.max(rodRadius * 2, depth - frameRadius * 4);
    for (let index = 1; index <= rodCount; index += 1) {
      bar(rodLength, rodRadius, -span / 2 + step * index, 0, "z", "rod");
    }
  }
  const footInsetX = Math.max(0, width / 2 - frameRadius * 3);
  const footInsetZ = Math.max(0, depth / 2 - frameRadius * 3);
  for (const x of [-footInsetX, footInsetX]) {
    for (const z of [-footInsetZ, footInsetZ]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(footRadius, footRadius, footHeight, 10), footMaterial);
      foot.position.set(x, footHeight / 2, z);
      foot.renderOrder = 24;
      foot.userData = { sinkBottomGrid: true, sinkBottomGridPart: "foot", fixtureDetail: true, sinkBowlIndex: bowlIndex + 1 };
      group.add(foot);
    }
  }
  addFixtureNode(group);
}

export function addSinkFixture(root: THREE.Group, sink: SinkFixture, faucetPlacement?: DeckFaucetPlacement, options?: { bottomGridSurfaceNames?: readonly string[] }) {
  const width = sink.width * INCH;
  const depth = sink.depth * INCH;
  const { x: centerX, z: centerZ, countertopTop, rotation } = sinkFixtureTransform(sink);
  const rotatesFixture = Math.abs(rotation) > 1e-9;
  const fixtureRoot = new THREE.Group();
  fixtureRoot.position.set(centerX, 0, centerZ);
  fixtureRoot.rotation.y = rotation;
  fixtureRoot.userData = { sinkFixtureGroup: true, sinkUid: sink.uid, planRotation: sink.planRotation ?? 0 };
  if (rotatesFixture) root.add(fixtureRoot);
  const ownedFixtureNodes: THREE.Object3D[] = [];
  const addFixtureNode = (node: THREE.Object3D) => {
    ownedFixtureNodes.push(node);
    if (!rotatesFixture) {
      root.add(node);
      return;
    }
    node.position.x -= centerX;
    node.position.z -= centerZ;
    fixtureRoot.add(node);
  };
  const sinkStencilRef = 1 + Array.from(sink.uid || `${sink.x}:${sink.y}:${sink.width}:${sink.depth}`).reduce(
    (hash, character) => ((hash * 31) + character.charCodeAt(0)) % 254,
    0,
  );
  const stainlessSteel = new THREE.MeshPhysicalMaterial({ color: "#d3dade", metalness: 0.9, roughness: 0.17, clearcoat: 0.28, clearcoatRoughness: 0.2 });
  const brushedStainlessSteel = new THREE.MeshPhysicalMaterial({ color: "#c0c8cc", metalness: 0.7, roughness: 0.28, clearcoat: 0.18, clearcoatRoughness: 0.32 });
  const stainlessBasinInterior = sinkInteriorStencilMaterial(new THREE.MeshPhysicalMaterial({ color: "#b6c0c5", metalness: 0.58, roughness: 0.3, clearcoat: 0.2, clearcoatRoughness: 0.3, side: THREE.DoubleSide }), sinkStencilRef);
  // A bathroom vanity never draws a kitchen basin. A sink marked as a vanity
  // sink can only be porcelain, whatever finish a stale record carries — a
  // missing finish used to fall through to stainless below, which is how a
  // stainless kitchen sink appeared in a vanity.
  const vanitySink = sink.bathroomVanitySink === true;
  const resolvedFinish = vanitySink ? resolveSinkFinish(sink.surfaceFinish, "vanity") : sink.surfaceFinish;
  const isGunmetalBlack = !vanitySink && resolvedFinish === "gunmetal-black";
  const isVitreousChina = resolvedFinish?.startsWith("vitreous-china") === true;
  const vitreousChinaColor = resolvedFinish === "vitreous-china-black"
    ? "#292827"
    : resolvedFinish === "vitreous-china-bone"
      ? "#e6dcc4"
      : resolvedFinish === "vitreous-china-grey"
        ? "#a7a5a0"
        : "#f6f5f0";
  const vitreousChina = new THREE.MeshPhysicalMaterial({ color: vitreousChinaColor, metalness: 0.01, roughness: 0.14, clearcoat: 0.52, clearcoatRoughness: 0.12 });
  const vitreousChinaInterior = sinkInteriorStencilMaterial(new THREE.MeshPhysicalMaterial({ color: vitreousChinaColor, metalness: 0.01, roughness: 0.16, clearcoat: 0.46, clearcoatRoughness: 0.15, side: THREE.DoubleSide }), sinkStencilRef);
  const gunmetalSteel = new THREE.MeshPhysicalMaterial({ color: "#25292c", metalness: 0.78, roughness: 0.24, clearcoat: 0.2, clearcoatRoughness: 0.3 });
  const brushedGunmetalSteel = new THREE.MeshPhysicalMaterial({ color: "#383d41", metalness: 0.7, roughness: 0.32, clearcoat: 0.14, clearcoatRoughness: 0.36 });
  const gunmetalBasinInterior = sinkInteriorStencilMaterial(new THREE.MeshPhysicalMaterial({ color: "#202427", metalness: 0.66, roughness: 0.36, clearcoat: 0.16, clearcoatRoughness: 0.38, side: THREE.DoubleSide }), sinkStencilRef);
  const steel = isVitreousChina ? vitreousChina : isGunmetalBlack ? gunmetalSteel : stainlessSteel;
  const brushedSteel = isGunmetalBlack ? brushedGunmetalSteel : brushedStainlessSteel;
  const basinInterior = isVitreousChina ? vitreousChinaInterior : isGunmetalBlack ? gunmetalBasinInterior : stainlessBasinInterior;
  const sourceBowlWidth = sink.bowlWidth ?? Math.max(0, sink.sourceWidth ?? sink.width) - 3;
  const sourceBowlDepth = sink.bowlDepth ?? Math.max(0, sink.sourceDepth ?? sink.depth) - 3;
  const measuredDoubleBowl = sink.bowlCount === 2;
  const bowlPlans = measuredDoubleBowl
    ? [0, 1].map((bowlIndex) => sinkPlanDimensions(
      sink.bowlWidths?.[bowlIndex] ?? sourceBowlWidth,
      sink.bowlDepths?.[bowlIndex] ?? sourceBowlDepth,
      sink.wallSide,
    ))
    : [sinkPlanDimensions(sourceBowlWidth, sourceBowlDepth, sink.wallSide)];
  const bowlDimensions = bowlPlans.map((bowlPlan) => ({
    width: Math.max(0.26, bowlPlan.width * INCH),
    depth: Math.max(0.24, bowlPlan.depth * INCH),
  }));
  const innerWidth = bowlDimensions[0].width;
  const innerDepth = bowlDimensions[0].depth;
  const bowlHeights = bowlDimensions.map((_, bowlIndex) => Math.max(0.12, (sink.bowlHeights?.[bowlIndex] ?? sink.bowlHeight ?? 10) * INCH));
  const bowlHeight = bowlHeights[0];
  // A verified two-bowl profile gives the physical dimensions of each bowl.
  // Preserve those two measurements rather than stretching one generic basin.
  const lateralIsX = sink.wallSide !== "left" && sink.wallSide !== "right";
  const asymmetricDoubleBowl = measuredDoubleBowl && (
    bowlDimensions[0].width !== bowlDimensions[1].width || bowlDimensions[0].depth !== bowlDimensions[1].depth
  );
  const availableDividerSpan = lateralIsX ? width - innerWidth * 2 : depth - innerDepth * 2;
  const bowlSeparation = measuredDoubleBowl
    ? Math.max((lateralIsX ? innerWidth : innerDepth) / 2 + 0.04, (lateralIsX ? innerWidth : innerDepth) / 2 + availableDividerSpan * 0.25)
    : 0;
  const asymmetricLayout = (() => {
    if (!asymmetricDoubleBowl) return null;
    const lateralSpan = lateralIsX ? width : depth;
    const firstBowlSpan = lateralIsX ? bowlDimensions[0].width : bowlDimensions[0].depth;
    const secondBowlSpan = lateralIsX ? bowlDimensions[1].width : bowlDimensions[1].depth;
    const dividerGap = 0.055;
    const edgeInset = Math.max(0, (lateralSpan - firstBowlSpan - secondBowlSpan - dividerGap) / 2);
    const firstCenter = -lateralSpan / 2 + edgeInset + firstBowlSpan / 2;
    const secondCenter = firstCenter + firstBowlSpan / 2 + dividerGap + secondBowlSpan / 2;
    return { bowlOffsets: [firstCenter, secondCenter], dividerOffset: firstCenter + firstBowlSpan / 2 + dividerGap / 2 };
  })();
  const bowlOffsets = asymmetricLayout?.bowlOffsets ?? (measuredDoubleBowl ? [-bowlSeparation, bowlSeparation] : [0]);
  const openingBounds = bowlOffsets.reduce((bounds, lateralOffset, bowlIndex) => {
    const dimensions = bowlDimensions[bowlIndex] ?? bowlDimensions[0];
    const localX = lateralIsX ? lateralOffset : 0;
    const localZ = lateralIsX ? 0 : lateralOffset;
    return {
      minX: Math.min(bounds.minX, localX - dimensions.width / 2),
      maxX: Math.max(bounds.maxX, localX + dimensions.width / 2),
      minZ: Math.min(bounds.minZ, localZ - dimensions.depth / 2),
      maxZ: Math.max(bounds.maxZ, localZ + dimensions.depth / 2),
    };
  }, { minX: Number.POSITIVE_INFINITY, maxX: Number.NEGATIVE_INFINITY, minZ: Number.POSITIVE_INFINITY, maxZ: Number.NEGATIVE_INFINITY });
  const outerMinX = -width / 2;
  const outerMaxX = width / 2;
  const outerMinZ = -depth / 2;
  const outerMaxZ = depth / 2;
  const openingMinX = Math.max(outerMinX + 0.018, openingBounds.minX);
  const openingMaxX = Math.min(outerMaxX - 0.018, openingBounds.maxX);
  const openingMinZ = Math.max(outerMinZ + 0.018, openingBounds.minZ);
  const openingMaxZ = Math.min(outerMaxZ - 0.018, openingBounds.maxZ);
  const rimHeight = 0.045;
  const rimSegments = [
    { side: "back", width, depth: openingMinZ - outerMinZ, x: 0, z: (outerMinZ + openingMinZ) / 2 },
    { side: "front", width, depth: outerMaxZ - openingMaxZ, x: 0, z: (openingMaxZ + outerMaxZ) / 2 },
    { side: "left", width: openingMinX - outerMinX, depth: openingMaxZ - openingMinZ, x: (outerMinX + openingMinX) / 2, z: (openingMinZ + openingMaxZ) / 2 },
    { side: "right", width: outerMaxX - openingMaxX, depth: openingMaxZ - openingMinZ, x: (openingMaxX + outerMaxX) / 2, z: (openingMinZ + openingMaxZ) / 2 },
  ];
  rimSegments.forEach((segment) => {
    if (segment.width <= 0.004 || segment.depth <= 0.004) return;
    const rimSegment = new THREE.Mesh(
      new RoundedBoxGeometry(segment.width, rimHeight, segment.depth, 3, Math.min(0.028, segment.width * 0.18, segment.depth * 0.18)),
      steel,
    );
    rimSegment.position.set(centerX + segment.x, countertopTop + 0.018, centerZ + segment.z);
    rimSegment.renderOrder = 24;
    rimSegment.userData = { sinkRim: true, sinkRimFrameSegment: true, sinkRimSide: segment.side, sinkMaterial: isVitreousChina ? "vitreous-china" : isGunmetalBlack ? "gunmetal-black" : "stainless-steel", openSinkCutout: true, fixtureDetail: true };
    addFixtureNode(rimSegment);
  });
  const openingWidth = Math.max(0.04, openingMaxX - openingMinX);
  const openingDepth = Math.max(0.04, openingMaxZ - openingMinZ);
  const openingCenterX = centerX + (openingMinX + openingMaxX) / 2;
  const openingCenterZ = centerZ + (openingMinZ + openingMaxZ) / 2;
  const cutoutMaskMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false });
  cutoutMaskMaterial.stencilWrite = true;
  cutoutMaskMaterial.stencilRef = sinkStencilRef;
  cutoutMaskMaterial.stencilFunc = THREE.AlwaysStencilFunc;
  cutoutMaskMaterial.stencilFail = THREE.ReplaceStencilOp;
  cutoutMaskMaterial.stencilZFail = THREE.ReplaceStencilOp;
  cutoutMaskMaterial.stencilZPass = THREE.ReplaceStencilOp;
  // The countertop opening has to match the bowl: an elliptical basin under a
  // rectangular hole shows four slivers of the counter's underside.
  const openingIsElliptical = sink.bathroomVanitySink === true && (sink.bowlShape === "oval" || sink.bowlShape === "circle");
  const openingShadow = new THREE.Mesh(
    openingIsElliptical
      ? ellipticalSinkBowlGeometry(openingWidth, openingDepth, 0.012, 72)
      : new RoundedBoxGeometry(openingWidth, 0.012, openingDepth, 3, Math.min(0.07, openingWidth * 0.08, openingDepth * 0.08)),
    cutoutMaskMaterial,
  );
  openingShadow.position.set(openingCenterX, countertopTop + 0.012, openingCenterZ);
  openingShadow.renderOrder = 18;
  openingShadow.userData = { sinkCountertopCutoutMask: true, openSinkCutout: true, fixtureDetail: true };
  addFixtureNode(openingShadow);
  const hasMeasuredDrainInset = Number.isFinite(sink.drainInsetRight) || Number.isFinite(sink.drainInsetBack);
  const documentedDrainPosition = (bowlX: number, bowlZ: number, sourceMeasuredBowlWidthIn: number, sourceMeasuredBowlDepthIn: number) => {
    if (!hasMeasuredDrainInset) return { x: bowlX, z: bowlZ + sourceMeasuredBowlDepthIn * INCH * 0.18 };
    // A source may specify only one datum.  The omitted axis remains centered;
    // do not invent a second offset or fall back to the generic drain position.
    const rightOffset = Number.isFinite(sink.drainInsetRight)
      ? (sourceMeasuredBowlWidthIn / 2 - (sink.drainInsetRight ?? 0)) * INCH
      : 0;
    const backOffset = Number.isFinite(sink.drainInsetBack)
      ? (sourceMeasuredBowlDepthIn / 2 - (sink.drainInsetBack ?? 0)) * INCH
      : 0;
    switch (sink.wallSide ?? "top") {
      case "bottom": return { x: bowlX - rightOffset, z: bowlZ + backOffset };
      case "left": return { x: bowlX - backOffset, z: bowlZ - rightOffset };
      case "right": return { x: bowlX + backOffset, z: bowlZ + rightOffset };
      default: return { x: bowlX + rightOffset, z: bowlZ - backOffset };
    }
  };
  const bottomGridLayouts = bottomGridsForPlacedSink(sink, options?.bottomGridSurfaceNames ?? []);
  bowlOffsets.forEach((lateralOffset, bowlIndex) => {
    const bowlX = centerX + (lateralIsX ? lateralOffset : 0);
    const bowlZ = centerZ + (lateralIsX ? 0 : lateralOffset);
    const bowlDimensionsForIndex = bowlDimensions[bowlIndex] ?? bowlDimensions[0];
    const sourceBowlWidthForIndex = sink.bowlWidths?.[bowlIndex] ?? sourceBowlWidth;
    const sourceBowlDepthForIndex = sink.bowlDepths?.[bowlIndex] ?? sourceBowlDepth;
    const bowlHeightForIndex = bowlHeights[bowlIndex] ?? bowlHeight;
    const bowlInnerWidth = bowlDimensionsForIndex.width;
    const bowlInnerDepth = bowlDimensionsForIndex.depth;
    const bowlRadius = Math.min(0.12, bowlInnerWidth * 0.09, bowlInnerDepth * 0.09);
    // A vanity basin is drawn in the shape its specification sheet publishes.
    // Without this every basin was a rounded rectangle, which is why the round
    // PL-3608 appeared rectangular in the drawing.
    const vanityBowlShape = sink.bathroomVanitySink === true ? sink.bowlShape : undefined;
    const drawEllipticalBowl = vanityBowlShape === "oval" || vanityBowlShape === "circle";
    const bowlGeometry = drawEllipticalBowl
      ? ellipticalSinkBowlGeometry(bowlInnerWidth, bowlInnerDepth, bowlHeightForIndex, 72)
      : recessedSinkBowlGeometry(bowlInnerWidth, bowlInnerDepth, bowlHeightForIndex, bowlRadius);
    const bowl = new THREE.Mesh(bowlGeometry, basinInterior);
    bowl.position.set(bowlX, countertopTop, bowlZ);
    bowl.renderOrder = 20;
    bowl.userData = { sinkBowl: true, recessedSinkBowl: true, openSinkBowl: true, visibleInteriorDepth: true, bowlDepthIn: bowlHeightForIndex / INCH, sinkMaterial: isVitreousChina ? "vitreous-china" : isGunmetalBlack ? "gunmetal-black" : "stainless-steel", fixtureDetail: true, pelicanProfileId: sink.pelicanProfileId, sinkBowlIndex: bowlIndex + 1 };
    addFixtureNode(bowl);
    const floorInset = bowlGeometry.userData as { bottomWidth: number; bottomDepth: number };
    const bowlFloorMaterial = isVitreousChina
      ? sinkInteriorStencilMaterial(vitreousChina.clone(), sinkStencilRef)
      : sinkInteriorStencilMaterial(brushedSteel.clone(), sinkStencilRef);
    const bowlFloor = new THREE.Mesh(
      new RoundedBoxGeometry(floorInset.bottomWidth, 0.025, floorInset.bottomDepth, 4, Math.min(0.08, floorInset.bottomWidth * 0.07, floorInset.bottomDepth * 0.07)),
      bowlFloorMaterial,
    );
    bowlFloor.position.set(bowlX, countertopTop - bowlHeightForIndex + 0.014, bowlZ);
    bowlFloor.renderOrder = 21;
    bowlFloor.userData = { sinkBowlFloor: true, visibleSinkBowlBottom: true, recessedDepthIn: bowlHeightForIndex / INCH, sinkMaterial: isVitreousChina ? "vitreous-china" : isGunmetalBlack ? "gunmetal-black" : "stainless-steel", fixtureDetail: true, pelicanProfileId: sink.pelicanProfileId, sinkBowlIndex: bowlIndex + 1 };
    addFixtureNode(bowlFloor);
    const gridLayout = bottomGridLayouts.find((entry) => entry.bowlIndex === bowlIndex);
    if (gridLayout) {
      // Left and right walls swap the plan axes. The grid's width stays the
      // bowl's left-to-right span in the rendered floor.
      const rendered = lateralIsX
        ? gridLayout
        : { ...gridLayout, widthIn: gridLayout.depthIn, depthIn: gridLayout.widthIn };
      const fitted = fitBottomGridToOpening(rendered, floorInset.bottomWidth / INCH, floorInset.bottomDepth / INCH);
      if (fitted) {
        addProceduralSinkBottomGrid(
          addFixtureNode,
          fitted,
          { x: bowlX, y: countertopTop - bowlHeightForIndex + 0.014 + 0.0125, z: bowlZ },
          sinkStencilRef,
          sink.pelicanProfileId,
          bowlIndex,
        );
      }
    }
    const drainRadius = Math.min(1.75 * INCH, bowlInnerWidth * 0.12, bowlInnerDepth * 0.12);
    const drainMaterial = sinkInteriorStencilMaterial(steel.clone(), sinkStencilRef);
    drainMaterial.color.set(isGunmetalBlack ? "#0d1012" : "#556168");
    drainMaterial.metalness = 0.66;
    drainMaterial.roughness = 0.34;
    const drain = new THREE.Mesh(new THREE.CylinderGeometry(drainRadius * 0.82, drainRadius * 0.82, 0.022, 32), drainMaterial);
    const drainPosition = documentedDrainPosition(bowlX, bowlZ, sourceBowlWidthForIndex, sourceBowlDepthForIndex);
    drain.position.set(drainPosition.x, countertopTop - bowlHeightForIndex + 0.03, drainPosition.z);
    drain.renderOrder = 22;
    drain.userData = { sinkDrain: true, drainAtBowlBottom: true, fixtureDetail: true, sinkBowlIndex: bowlIndex + 1, documentedDrainInset: hasMeasuredDrainInset };
    addFixtureNode(drain);
    const drainRingMaterial = sinkInteriorStencilMaterial(brushedSteel.clone(), sinkStencilRef);
    const drainRing = new THREE.Mesh(new THREE.TorusGeometry(drainRadius, 0.012, 8, 32), drainRingMaterial);
    drainRing.rotation.x = Math.PI / 2;
    drainRing.position.set(drain.position.x, drain.position.y + 0.013, drain.position.z);
    drainRing.renderOrder = 23;
    drainRing.userData = { sinkDrainRing: true, drainAtBowlBottom: true, fixtureDetail: true, sinkBowlIndex: bowlIndex + 1 };
    addFixtureNode(drainRing);
    [0.62, 0.34].forEach((scale, strainerIndex) => {
      const strainerMaterial = sinkInteriorStencilMaterial(brushedSteel.clone(), sinkStencilRef);
      const strainerRing = new THREE.Mesh(new THREE.TorusGeometry(drainRadius * scale, 0.0055, 6, 28), strainerMaterial);
      strainerRing.rotation.x = Math.PI / 2;
      strainerRing.position.set(drain.position.x, drainRing.position.y + 0.002 + strainerIndex * 0.001, drain.position.z);
      strainerRing.renderOrder = 23;
      strainerRing.userData = { sinkDrainStrainer: true, drainAtBowlBottom: true, fixtureDetail: true, sinkBowlIndex: bowlIndex + 1 };
      addFixtureNode(strainerRing);
    });
  });
  if (sink.apronFront) {
    const exteriorHeight = Math.max((sink.exteriorHeight ?? (sink.bowlHeight ?? 10)) * INCH, bowlHeight + 0.025, 0.18);
    const apronThickness = Math.min(0.12, depth * 0.2);
    const side = sink.wallSide ?? "top";
    const isSourceMeasuredStainlessApron = sink.pelicanProfileId === "pelican-pl-ha135-r0-retrofit-stainless-farmhouse";
    const apronMaterial = isGunmetalBlack
      ? steel
      : isSourceMeasuredStainlessApron
        ? steel
        : new THREE.MeshStandardMaterial({ color: "#f4f3ef", roughness: 0.2, metalness: 0.02 });
    const apron = new THREE.Mesh(
      new RoundedBoxGeometry(
        side === "left" || side === "right" ? apronThickness : width,
        exteriorHeight,
        side === "left" || side === "right" ? depth : apronThickness,
        4,
        Math.min(0.04, apronThickness * 0.25),
      ),
      apronMaterial,
    );
    const edgeInset = apronEdgeInset({
      planWidthIn: width / INCH,
      planDepthIn: depth / INCH,
      apronThicknessIn: apronThickness / INCH,
      side,
    }) * INCH;
    // A sink against the top/left wall faces into the room (positive Z/X); a
    // sink against the bottom/right wall faces in the negative direction.
    const direction = side === "bottom" ? -1 : side === "left" || side === "right" ? 0 : 1;
    const sidewaysDirection = side === "left" ? 1 : side === "right" ? -1 : 0;
    apron.position.set(
      centerX + sidewaysDirection * edgeInset,
      countertopTop - exteriorHeight / 2 + 0.006,
      centerZ + direction * edgeInset,
    );
    apron.userData = { sinkApronFront: true, sinkApronMaterial: isGunmetalBlack ? "gunmetal-black" : isSourceMeasuredStainlessApron ? "stainless-steel" : "fireclay", fixtureDetail: true, pelicanProfileId: sink.pelicanProfileId };
    addFixtureNode(apron);
  }
  if (sink.type === "double" || measuredDoubleBowl) {
    const dividerMaterial = sinkInteriorStencilMaterial(steel.clone(), sinkStencilRef);
    const divider = new THREE.Mesh(
      new RoundedBoxGeometry(
        lateralIsX ? 0.055 : innerWidth * 0.88,
        0.19,
        lateralIsX ? innerDepth * 0.88 : 0.055,
        3,
        0.02,
      ),
      dividerMaterial,
    );
    divider.position.set(
      centerX + (lateralIsX ? (asymmetricLayout?.dividerOffset ?? 0) : 0),
      countertopTop - 0.11,
      centerZ + (lateralIsX ? 0 : (asymmetricLayout?.dividerOffset ?? 0)),
    );
    divider.renderOrder = 22;
    divider.userData = { sinkBowlDivider: true, visibleInsideSinkCutout: true, fixtureDetail: true };
    addFixtureNode(divider);
  }
  // A converted manufacturer drawing replaces the parametric basin once it
  // loads. The measured basin stays in place until then, and stays for good
  // when this SKU has no usable mesh.
  attachPelicanManufacturerSink(
    {
      pelicanCode: sink.pelicanCode,
      pelicanProfileId: sink.pelicanProfileId,
      pelicanProductName: sink.pelicanProductName,
      wallSide: sink.wallSide,
      x: centerX,
      y: countertopTop,
      z: centerZ,
    },
    addFixtureNode,
    ownedFixtureNodes,
  );
  // A faucet is drawn from its measured dimensions. The profile id names which
  // source fixture it is; the built-in default carries a real Pelican profile id
  // too, so a default faucet renders exactly like a catalog one. Missing
  // dimensions mean there is no geometry to build.
  if (!sink.faucet) return;
  if (sink.faucetOverallHeight == null || sink.faucetSpoutLength == null || sink.faucetSpoutHeight == null || !sink.faucetForm) return;
  // A deck faucet that still intersects a window frame stays off the mesh.
  // Drawing it would put the spout through the sill, casing, or wall opening.
  if (faucetPlacement && !faucetPlacement.renderFaucet) return;
  const faucet = sinkFaucetTransform(sink, faucetPlacement?.offsetIn);
  if (faucetPlacement?.anchored) {
    faucet.x = faucetPlacement.mountX * INCH;
    faucet.z = faucetPlacement.mountY * INCH;
  }
  const faucetMaterial = new THREE.MeshStandardMaterial({
    color: sink.faucetFinish === "matte-black"
      ? "#24272a"
      : sink.faucetFinish === "brushed-gold"
        ? "#b28a42"
        : sink.faucetFinish === "chrome"
          ? "#d8dde0"
          : sink.faucetFinish === "oil-rubbed-bronze"
            ? "#4a3328"
            : "#c8d0d4",
    metalness: sink.faucetFinish === "matte-black" ? 0.7 : 0.88,
    roughness: sink.faucetFinish === "matte-black" ? 0.32 : sink.faucetFinish === "oil-rubbed-bronze" ? 0.27 : sink.faucetFinish === "brushed-gold" ? 0.24 : 0.14,
  });
  if (sink.faucetForm === "wall-mounted-bridge") {
    const mountHeightIn = sink.faucetWallMountHeightAboveCountertopIn;
    const centerSpreadIn = sink.faucetCenterSpread;
    if (!sink.requiresProjectSpecificMountHeight || !Number.isFinite(mountHeightIn) || mountHeightIn! <= 0 || !Number.isFinite(centerSpreadIn) || centerSpreadIn! <= 0) return;
    const backLength = Math.hypot(faucet.back.x, faucet.back.z) || 1;
    const forward = { x: -faucet.back.x / backLength, z: -faucet.back.z / backLength };
    const group = new THREE.Group();
    group.position.set(
      faucet.x + faucet.back.x * 0.42,
      countertopTop + mountHeightIn! * INCH,
      faucet.z + faucet.back.z * 0.42,
    );
    group.rotation.y = Math.atan2(forward.x, forward.z);
    group.userData = {
      wallMountedSinkFaucet: true,
      pelicanFaucetProfileId: sink.pelicanFaucetProfileId,
      centerSpreadIn,
      mountHeightAboveCountertopIn: mountHeightIn,
      overallHeightIn: sink.faucetOverallHeight,
      spoutReachIn: sink.faucetSpoutLength,
      spoutHeightIn: sink.faucetSpoutHeight,
      sourceMeasuredGeometry: true,
      installation: "wall-mounted-8-inch-center",
    };
    const spread = centerSpreadIn! * INCH;
    const plateMaterial = faucetMaterial.clone();
    for (const x of [-spread / 2, spread / 2]) {
      const plate = new THREE.Mesh(new RoundedBoxGeometry(0.38 * INCH, 0.38 * INCH, 0.045 * INCH, 4, 0.03 * INCH), plateMaterial);
      plate.position.set(x, 0, -0.025 * INCH);
      plate.userData = { wallMountedSinkFaucetEscutcheon: true, sourceMeasuredGeometry: true };
      group.add(plate);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * INCH, 0.07 * INCH, 0.58 * INCH, 16), faucetMaterial);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(x, 0.025 * INCH, 0.11 * INCH);
      handle.userData = { wallMountedSinkFaucetHandle: true, sourceMeasuredGeometry: true };
      group.add(handle);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * INCH, 0.055 * INCH, spread, 16), faucetMaterial);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0, 0.04 * INCH);
    bridge.userData = { wallMountedSinkFaucetBridge: true, sourceMeasuredGeometry: true };
    group.add(bridge);
    const overallHeight = Math.max(0.25, sink.faucetOverallHeight! * INCH);
    const reach = Math.max(0.1, sink.faucetSpoutLength! * INCH);
    const outletHeight = Math.max(0.08, sink.faucetSpoutHeight! * INCH);
    const spoutPath = new THREE.CurvePath<THREE.Vector3>();
    const mount = new THREE.Vector3(0, 0, 0.06 * INCH);
    const crest = new THREE.Vector3(0, overallHeight, 0.06 * INCH);
    const outlet = new THREE.Vector3(0, outletHeight, reach);
    spoutPath.add(new THREE.LineCurve3(mount, crest));
    spoutPath.add(new THREE.LineCurve3(crest, outlet));
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutPath, 32, 0.036 * INCH, 10, false), faucetMaterial);
    spout.userData = { sinkFaucetSpout: true, wallMountedSinkFaucetSpout: true, sourceMeasuredGeometry: true, pelicanFaucetProfileId: sink.pelicanFaucetProfileId };
    group.add(spout);
    const aerator = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * INCH, 0.05 * INCH, 0.15 * INCH, 16), faucetMaterial);
    aerator.position.set(0, outletHeight - 0.075 * INCH, reach);
    aerator.userData = { wallMountedSinkFaucetAerator: true, sourceMeasuredGeometry: true };
    group.add(aerator);
    addFixtureNode(group);
    return;
  }
  const backLength = Math.hypot(faucet.back.x, faucet.back.z) || 1;
  const forward = { x: -faucet.back.x / backLength, z: -faucet.back.z / backLength };
  const side = { x: -forward.z, z: forward.x };
  const deckPlate = deckPlateForPlacedSink(sink);
  if (deckPlate) {
    const plate = new THREE.Mesh(
      deckPlateGeometry(deckPlate.lengthIn, deckPlate.widthIn, deckPlate.thicknessIn, deckPlate.centerHoleDiameterIn),
      faucetMaterial.clone(),
    );
    plate.position.set(faucet.x, countertopTop, faucet.z);
    const yaw = Math.atan2(-side.z, side.x);
    plate.rotation.y = rotatesFixture ? yaw - rotation : yaw;
    plate.renderOrder = 25;
    plate.userData = {
      sinkDeckPlate: true,
      fixtureDetail: true,
      deckPlateLengthIn: deckPlate.lengthIn,
      deckPlateWidthIn: deckPlate.widthIn,
      deckPlateThicknessIn: deckPlate.thicknessIn,
      deckPlateFamily: deckPlate.family,
      deckPlateSpreadIn: deckPlate.spreadIn,
      deckPlateFinish: deckPlate.finish,
      deckPlateApproximateWidth: true,
      deckPlateCenterHole: true,
    };
    addFixtureNode(plate);
  }
  const overallHeight = Math.max(0.25, sink.faucetOverallHeight * INCH);
  const reach = Math.max(0.1, sink.faucetSpoutLength * INCH);
  const outletHeight = Math.max(0.08, sink.faucetSpoutHeight * INCH);
  const faucetForm = sink.faucetForm;
  const tubeRadius = faucetForm === "standard-arc" ? 0.027 : 0.032;
  const measuredApexHeight = Math.max(0.25, overallHeight - tubeRadius);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.11, 20), faucetMaterial);
  base.position.set(faucet.x, countertopTop + 0.055, faucet.z);
  base.userData = { sinkFaucetBase: true, sinkFaucet: true, faucetPlacement: "back", fixtureDetail: true };
  addFixtureNode(base);
  const articulatedJointPoints = faucetForm === "articulated-swing"
    ? [
      new THREE.Vector3(faucet.x + forward.x * reach * 0.24, countertopTop + overallHeight * 0.7, faucet.z + forward.z * reach * 0.24),
      new THREE.Vector3(faucet.x + forward.x * reach * 0.68, countertopTop + measuredApexHeight, faucet.z + forward.z * reach * 0.68),
    ]
    : [];
  const curve = faucetForm === "articulated-swing"
    ? (() => {
      const basePoint = new THREE.Vector3(faucet.x, countertopTop + 0.09, faucet.z);
      const outlet = new THREE.Vector3(faucet.x + forward.x * reach, countertopTop + outletHeight, faucet.z + forward.z * reach);
      const path = new THREE.CurvePath<THREE.Vector3>();
      path.add(new THREE.LineCurve3(basePoint, articulatedJointPoints[0]!));
      path.add(new THREE.LineCurve3(articulatedJointPoints[0]!, articulatedJointPoints[1]!));
      path.add(new THREE.LineCurve3(articulatedJointPoints[1]!, outlet));
      return path;
    })()
    : faucetForm === "pull-out"
    ? (() => {
      const basePoint = new THREE.Vector3(faucet.x, countertopTop + 0.09, faucet.z);
      const apex = new THREE.Vector3(faucet.x + forward.x * reach * 0.22, countertopTop + measuredApexHeight, faucet.z + forward.z * reach * 0.22);
      const outlet = new THREE.Vector3(faucet.x + forward.x * reach, countertopTop + outletHeight, faucet.z + forward.z * reach);
      const path = new THREE.CurvePath<THREE.Vector3>();
      path.add(new THREE.LineCurve3(basePoint, apex));
      path.add(new THREE.QuadraticBezierCurve3(apex, new THREE.Vector3(faucet.x + forward.x * reach * 0.75, countertopTop + measuredApexHeight, faucet.z + forward.z * reach * 0.75), outlet));
      return path;
    })()
    : faucetForm === "standard-arc"
      ? (() => {
        const basePoint = new THREE.Vector3(faucet.x, countertopTop + 0.09, faucet.z);
        const apex = new THREE.Vector3(faucet.x + forward.x * reach * 0.24, countertopTop + measuredApexHeight, faucet.z + forward.z * reach * 0.24);
        const outlet = new THREE.Vector3(faucet.x + forward.x * reach, countertopTop + outletHeight, faucet.z + forward.z * reach);
        const path = new THREE.CurvePath<THREE.Vector3>();
        path.add(new THREE.QuadraticBezierCurve3(basePoint, new THREE.Vector3(faucet.x, countertopTop + measuredApexHeight * 0.72, faucet.z), apex));
        path.add(new THREE.QuadraticBezierCurve3(apex, new THREE.Vector3(faucet.x + forward.x * reach * 0.72, countertopTop + measuredApexHeight, faucet.z + forward.z * reach * 0.72), outlet));
        return path;
      })()
      : (() => {
        const basePoint = new THREE.Vector3(faucet.x, countertopTop + 0.09, faucet.z);
        const apex = new THREE.Vector3(faucet.x + forward.x * reach * 0.08, countertopTop + measuredApexHeight, faucet.z + forward.z * reach * 0.08);
        const outlet = new THREE.Vector3(faucet.x + forward.x * reach, countertopTop + outletHeight, faucet.z + forward.z * reach);
        const path = new THREE.CurvePath<THREE.Vector3>();
        path.add(new THREE.QuadraticBezierCurve3(basePoint, new THREE.Vector3(faucet.x, countertopTop + measuredApexHeight * 0.72, faucet.z), apex));
        path.add(new THREE.QuadraticBezierCurve3(apex, new THREE.Vector3(faucet.x + forward.x * reach * 0.7, countertopTop + measuredApexHeight, faucet.z + forward.z * reach * 0.7), outlet));
        return path;
      })();
  const spout = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, tubeRadius, 10, false), faucetMaterial);
  spout.userData = { sinkFaucetSpout: true, sinkFaucetArc: true, faucetPlacement: "back", fixtureDetail: true, pelicanFaucetProfileId: sink.pelicanFaucetProfileId, faucetFinish: sink.faucetFinish, faucetForm };
  addFixtureNode(spout);
  if (faucetForm === "articulated-swing") {
    articulatedJointPoints.forEach((position, index) => {
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.052, 16, 12), faucetMaterial);
      joint.position.copy(position);
      joint.userData = { sinkFaucetSwingJoint: true, fixtureDetail: true, swingJointIndex: index + 1, pelicanFaucetProfileId: sink.pelicanFaucetProfileId };
      addFixtureNode(joint);
    });
  }
  if (faucetForm !== "standard-arc") {
    const sprayHead = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.04, faucetForm === "pull-out" ? 0.17 : 0.23, 16), faucetMaterial);
    sprayHead.position.set(faucet.x + forward.x * reach, countertopTop + outletHeight, faucet.z + forward.z * reach);
    sprayHead.userData = { sinkFaucetSprayHead: true, fixtureDetail: true, pelicanFaucetProfileId: sink.pelicanFaucetProfileId, faucetForm };
    addFixtureNode(sprayHead);
  }
  const handleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.18, 16), faucetMaterial);
  handleBase.position.set(faucet.x + side.x * 0.12, countertopTop + 0.14, faucet.z + side.z * 0.12);
  handleBase.userData = { sinkFaucetHandleBase: true, fixtureDetail: true };
  // `addFixtureNode` converts a rotated sink's world-space part into the
  // fixture group's local coordinates in place. Capture the intended handle
  // position before attaching the base so a 90°/270° sink cannot reuse its
  // already-local coordinates as though they were world coordinates.
  const handleWorldX = faucet.x + side.x * 0.145;
  const handleWorldZ = faucet.z + side.z * 0.145;
  addFixtureNode(handleBase);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.035), faucetMaterial);
  handle.position.set(handleWorldX, countertopTop + 0.29, handleWorldZ);
  handle.rotation.z = side.x * -0.32;
  handle.rotation.x = side.z * 0.32;
  handle.userData = { sinkFaucetHandle: true, fixtureDetail: true };
  addFixtureNode(handle);
  // A registered faucet mesh replaces this measured assembly once it loads.
  // The tube, base, and handle stay up while the file is in flight, and they
  // stay for good if this faucet has no mesh or the file fails.
  attachPelicanFaucetMesh(
    {
      pelicanFaucetProfileId: sink.pelicanFaucetProfileId,
      pelicanFaucetProductName: sink.pelicanFaucetProductName,
      x: faucet.x,
      y: countertopTop,
      z: faucet.z,
      forwardX: forward.x,
      forwardZ: forward.z,
      parentYaw: rotatesFixture ? rotation : 0,
    },
    faucetMaterial,
    addFixtureNode,
    ownedFixtureNodes,
  );
}

/**
 * Exact wall-anchor transform for a persisted range-associated pot filler.
 * `forward` follows the range front into the room; the wall stays directly
 * behind the range even on a 45° custom wall.
 */
export function potFillerWallMountTransform(
  fixture: PotFillerFixture,
  range: PlacedCabinet,
  room: RoomData,
) {
  const rangeTransform = existingCabinetTransform(range, room);
  const depthIn = numberValue(normalizedThreeDFootprint(range).d, COUNTERTOP_DEPTH_IN);
  const forward = { x: Math.sin(rangeTransform.rotation), z: Math.cos(rangeTransform.rotation) };
  const wallOffset = depthIn / 2 + 0.03;
  return {
    x: (rangeTransform.x - forward.x * wallOffset) * INCH,
    y: (STD.RANGE_COOKING_SURFACE_HEIGHT + fixture.mountHeightAboveCooktopIn) * INCH,
    z: (rangeTransform.z - forward.z * wallOffset) * INCH,
    rotation: rangeTransform.rotation,
    reach: fixture.spoutReachIn * INCH,
    armDatum: fixture.armDatumIn * INCH,
  };
}

/** Render the documented deployed reach envelope, never an invented pivot angle. */
export function addPotFillerFixture(
  root: THREE.Group,
  fixture: PotFillerFixture,
  range: PlacedCabinet,
  room: RoomData,
) {
  const transform = potFillerWallMountTransform(fixture, range, room);
  const finishColor = fixture.finish === "matte-black"
    ? "#24272a"
    : fixture.finish === "brushed-gold"
      ? "#b28a42"
      : fixture.finish === "chrome"
        ? "#d8dde0"
        : "#c8d0d4";
  const material = new THREE.MeshStandardMaterial({
    color: finishColor,
    metalness: fixture.finish === "matte-black" ? 0.68 : 0.9,
    roughness: fixture.finish === "matte-black" ? 0.32 : fixture.finish === "brushed-gold" ? 0.24 : 0.16,
  });
  const group = new THREE.Group();
  group.position.set(transform.x, transform.y, transform.z);
  group.rotation.y = transform.rotation;
  group.userData = {
    potFillerFixture: true,
    fixtureUid: fixture.uid,
    rangeUid: fixture.rangeUid,
    mountingWallId: fixture.mountingWallId,
    pelicanProductId: fixture.pelicanProductId,
    pelicanCode: fixture.pelicanCode,
    pelicanProfileId: fixture.pelicanProfileId,
    finish: fixture.finish,
    spoutReachIn: fixture.spoutReachIn,
    overallSpanIn: fixture.overallSpanIn,
    armDatumIn: fixture.armDatumIn,
    fixtureHeightIn: fixture.fixtureHeightIn,
    outletDatumIn: fixture.outletDatumIn,
    mountHeightAboveCooktopIn: fixture.mountHeightAboveCooktopIn,
    sourceMeasuredGeometry: true,
    articulationState: "deployed-reach-envelope-not-an-invented-pivot-angle",
  };
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.055, 3, 0.025), material);
  plate.position.set(0, 0, -0.028);
  plate.userData = { potFillerWallPlate: true, sourceMeasuredGeometry: true };
  group.add(plate);
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.115, 0.3, 20), material);
  valve.rotation.x = Math.PI / 2;
  valve.position.z = 0.12;
  valve.userData = { potFillerValveBody: true, sourceMeasuredGeometry: true };
  group.add(valve);
  const firstArmLength = Math.min(transform.armDatum, transform.reach);
  const secondArmLength = Math.max(0, transform.reach - firstArmLength);
  const addArm = (length: number, centerZ: number, segment: 1 | 2) => {
    if (length <= 0.001) return;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, length, 16), material);
    arm.rotation.x = Math.PI / 2;
    arm.position.z = centerZ;
    arm.userData = { potFillerArm: true, sourceMeasuredGeometry: true, armSegment: segment, lengthIn: length / INCH };
    group.add(arm);
  };
  addArm(firstArmLength, 0.15 + firstArmLength / 2, 1);
  addArm(secondArmLength, 0.15 + firstArmLength + secondArmLength / 2, 2);
  [0.15, 0.15 + firstArmLength].forEach((z, index) => {
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), material);
    joint.position.z = z;
    joint.userData = { potFillerSwingJoint: true, sourceMeasuredGeometry: true, swingJointIndex: index + 1 };
    group.add(joint);
  });
  const outlet = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.13, 16), material);
  outlet.position.set(0, -0.065, 0.15 + transform.reach);
  outlet.userData = { potFillerOutlet: true, sourceMeasuredGeometry: true, sourceOutletDatumIn: fixture.outletDatumIn };
  group.add(outlet);
  root.add(group);
  return group;
}

export function islandZoneTransform(island: { x: number; y: number; width: number; depth: number }) {
  return {
    x: (island.x + island.width / 2) * INCH,
    z: (island.y + island.depth / 2) * INCH,
    guideWidth: island.width * INCH,
    guideDepth: island.depth * INCH,
    counterTop: COUNTERTOP_H * INCH,
  };
}

export function ponyWallTransform(ponyWall: PonyWall, room?: Pick<RoomData, "width" | "depth" | "peninsulaRuns">) {
  const frame = room ? ponyWallPlanFrame(ponyWall, room) : null;
  const radians = frame?.radians ?? ((Number(ponyWall.rotation) || 0) * Math.PI) / 180;
  const width = frame?.width ?? ponyWall.width;
  const depth = frame?.depth ?? ponyWall.depth;
  const height = frame?.height ?? ponyWall.height;
  const center = frame
    ? (() => {
        const tangent = { x: Math.cos(radians), y: Math.sin(radians) };
        const normal = { x: -tangent.y, y: tangent.x };
        // Attached frames begin at a centerline endpoint. Legacy free-standing
        // frames begin at their top-left corner and retain that original box
        // convention even when their optional rotation is present.
        const lateral = frame.attachedToPeninsula ? 0 : depth / 2;
        return {
          x: frame.start.x + tangent.x * width / 2 + normal.x * lateral,
          y: frame.start.y + tangent.y * width / 2 + normal.y * lateral,
        };
      })()
    : { x: ponyWall.x + width / 2, y: ponyWall.y + depth / 2 };
  return {
    x: center.x * INCH,
    y: height * INCH / 2,
    z: center.y * INCH,
    width: width * INCH,
    depth: depth * INCH,
    height: height * INCH,
    rotation: Math.abs(radians) <= 1e-12 ? 0 : -radians,
  };
}

export function furnitureTransform(furniture: Pick<PlacedFurniture, "x" | "y" | "rotation">, widthIn: number, depthIn: number) {
  return {
    x: (furniture.x + widthIn / 2) * INCH,
    z: (furniture.y + depthIn / 2) * INCH,
    rotation: (furniture.rotation || 0) * Math.PI / 180,
  };
}

export function bathroomFurnitureTransform(furniture: PlacedFurniture) {
  const frame = furniturePlanFrame(furniture)!;
  return { x: frame.centerX * INCH, z: frame.centerY * INCH, rotation: -frame.rotation * Math.PI / 180 };
}

export function addIslandZone(
  root: THREE.Group,
  island: NonNullable<Props["island"]>,
  placed: PlacedCabinet[],
  counterColor: string,
  countertopTexture?: THREE.Texture | null,
  sinks: readonly { type?: string | null; apronFront?: boolean | null; x: number; y: number; width: number; depth: number; wallSide?: string | null }[] = [],
) {
  const transform = islandZoneTransform(island);
  const group = new THREE.Group();
  group.position.set(transform.x, 0, transform.z);
  group.userData = { island: true, islandWorkZone: true };
	  const guideGroup = new THREE.Group();
	  // Saved plan angles are clockwise with +Y pointing down; Three.js mirrors
	  // that handedness around its vertical axis.
	  guideGroup.rotation.y = threeDPlanRotation((Number(island.rotation ?? 0) * Math.PI) / 180);
  const guideMaterial = new THREE.MeshStandardMaterial({ color: "#d4a75a", roughness: 0.7, transparent: true, opacity: 0.7 });
  const guideThickness = 0.25 * INCH;
  const guideHeight = 0.08 * INCH;
  const back = new THREE.Mesh(new THREE.BoxGeometry(transform.guideWidth, guideHeight, guideThickness), guideMaterial);
  const front = new THREE.Mesh(new THREE.BoxGeometry(transform.guideWidth, guideHeight, guideThickness), guideMaterial);
  const left = new THREE.Mesh(new THREE.BoxGeometry(guideThickness, guideHeight, transform.guideDepth), guideMaterial);
  const right = new THREE.Mesh(new THREE.BoxGeometry(guideThickness, guideHeight, transform.guideDepth), guideMaterial);
  back.position.set(0, guideHeight / 2, -transform.guideDepth / 2);
  front.position.set(0, guideHeight / 2, transform.guideDepth / 2);
  left.position.set(-transform.guideWidth / 2, guideHeight / 2, 0);
  right.position.set(transform.guideWidth / 2, guideHeight / 2, 0);
  for (const edge of [back, front, left, right]) edge.userData = { islandGuide: true };
  guideGroup.add(back, front, left, right);
  group.add(guideGroup);
	  const slabs = islandCountertopVisibleRects(island, placed);
	  const notchedSlabs = applyApronFrontCountertopNotches(
	    slabs.map((slab) => ({ ...slab, kind: "island" as const })),
	    sinks,
	  );
	  const raisedBarSlabs = islandRaisedBarRects(island, placed);
	  const waterfallSlabs = islandCountertopRects(island, placed);
	  notchedSlabs.forEach((slab, slabIndex) => {
    const mappedCountertopTexture = threeDTextureForCountertopMesh(countertopTexture ?? null, {
      centerXIn: slab.x + slab.width / 2,
      centerZIn: slab.y + slab.depth / 2,
      localWidthIn: slab.width,
      localDepthIn: slab.depth,
      rotation: 0,
      slabWidthIn: Number(countertopTexture?.userData?.physicalWidthIn) || 138,
      slabDepthIn: Number(countertopTexture?.userData?.physicalDepthIn) || 79,
    });
    const counterMaterial = new THREE.MeshPhysicalMaterial({
      color: mappedCountertopTexture ? "#ffffff" : counterColor,
      map: mappedCountertopTexture ?? null,
      ...threeDPhysicalSurfaceProfile("countertop", Boolean(mappedCountertopTexture)),
    });
    counterMaterial.userData = {
      selectedSurfaceRole: "countertop",
      usesAuthoritativeProductImage: Boolean(mappedCountertopTexture),
      worldSlabMapped: Boolean(mappedCountertopTexture?.userData?.worldSlabMapped),
      materialOnlyNoGeometryChange: true,
    };
    const counter = new THREE.Mesh(
      ((slab as { polygon?: readonly unknown[] }).polygon?.length ?? 0) >= 3
        ? threeDPeninsulaCountertopGeometry(slab as unknown as Parameters<typeof threeDPeninsulaCountertopGeometry>[0], slab.width, slab.depth)
        : new THREE.BoxGeometry(slab.width * INCH, 1.5 * INCH, slab.depth * INCH),
      counterMaterial,
    );
    counter.position.set((slab.x + slab.width / 2) * INCH - transform.x, transform.counterTop, (slab.y + slab.depth / 2) * INCH - transform.z);
	    counter.rotation.y = threeDPlanRotation((Number(slab.rotation ?? 0) * Math.PI) / 180);
    counter.userData = { islandCountertop: true, islandCountertopSegment: slabIndex + 1, widthIn: slab.width, depthIn: slab.depth };
	    group.add(counter);
	  });
	  raisedBarSlabs.forEach((slab, slabIndex) => {
	    const planRadians = (Number(slab.rotation ?? 0) * Math.PI) / 180;
	    const barSide = island.raisedBarSide ?? "back";
	    const supportDepthIn = 4.5;
	    const localSupport = barSide === "back"
	      ? { x: 0, y: slab.depth / 2 - supportDepthIn / 2, width: slab.width, depth: supportDepthIn }
	      : barSide === "front"
	        ? { x: 0, y: -slab.depth / 2 + supportDepthIn / 2, width: slab.width, depth: supportDepthIn }
	        : barSide === "left"
	          ? { x: slab.width / 2 - supportDepthIn / 2, y: 0, width: supportDepthIn, depth: slab.depth }
	          : { x: -slab.width / 2 + supportDepthIn / 2, y: 0, width: supportDepthIn, depth: slab.depth };
	    const slabCenterXIn = slab.x + slab.width / 2;
	    const slabCenterZIn = slab.y + slab.depth / 2;
	    const supportXIn = slabCenterXIn + localSupport.x * Math.cos(planRadians) - localSupport.y * Math.sin(planRadians);
	    const supportZIn = slabCenterZIn + localSupport.x * Math.sin(planRadians) + localSupport.y * Math.cos(planRadians);
	    const support = new THREE.Mesh(
	      new THREE.BoxGeometry(localSupport.width * INCH, (42 - STD.COUNTERTOP_THICKNESS) * INCH, localSupport.depth * INCH),
	      new THREE.MeshPhysicalMaterial({ color: "#e9e2d4", roughness: 0.86, metalness: 0 }),
	    );
	    support.position.set(supportXIn * INCH - transform.x, ((42 - STD.COUNTERTOP_THICKNESS) / 2) * INCH, supportZIn * INCH - transform.z);
	    support.rotation.y = threeDPlanRotation(planRadians);
	    support.userData = { islandRaisedBarPonyWall: true, islandRaisedBarSegment: slabIndex + 1, supportHeightIn: 42 - STD.COUNTERTOP_THICKNESS, supportDepthIn };
	    group.add(support);
	    const mappedCountertopTexture = threeDTextureForCountertopMesh(countertopTexture ?? null, {
	      centerXIn: slab.x + slab.width / 2,
	      centerZIn: slab.y + slab.depth / 2,
	      localWidthIn: slab.width,
	      localDepthIn: slab.depth,
	      rotation: threeDPlanRotation(planRadians),
	      slabWidthIn: Number(countertopTexture?.userData?.physicalWidthIn) || 138,
	      slabDepthIn: Number(countertopTexture?.userData?.physicalDepthIn) || 79,
	    });
	    const material = new THREE.MeshPhysicalMaterial({ color: mappedCountertopTexture ? "#ffffff" : counterColor, map: mappedCountertopTexture ?? null, ...threeDPhysicalSurfaceProfile("countertop", Boolean(mappedCountertopTexture)) });
	    const counter = new THREE.Mesh(new THREE.BoxGeometry(slab.width * INCH, STD.COUNTERTOP_THICKNESS * INCH, slab.depth * INCH), material);
	    counter.position.set(slabCenterXIn * INCH - transform.x, (42 - STD.COUNTERTOP_THICKNESS / 2) * INCH, slabCenterZIn * INCH - transform.z);
	    counter.rotation.y = threeDPlanRotation(planRadians);
	    counter.userData = { islandRaisedBar: true, islandRaisedBarSegment: slabIndex + 1, countertopHeightIn: 42, raisedBarOverhangIn: island.raisedBarOverhang === 12 ? 12 : 15, widthIn: slab.width, depthIn: slab.depth };
	    group.add(counter);
	  });
	  const waterfallEnd = island.waterfallEnd;
	  const waterfallEnds = waterfallEnd === "both" ? (["left", "right"] as const) : waterfallEnd === "left" || waterfallEnd === "right" ? [waterfallEnd] : [];
	  if (waterfallEnds.length > 0 && waterfallSlabs.length > 0) {
	    const panelThickness = 1.5 * INCH;
	    const panelHeight = transform.counterTop + 0.75 * INCH;
	    const panelMaterial = new THREE.MeshPhysicalMaterial({
	      color: countertopTexture ? "#ffffff" : counterColor,
	      map: countertopTexture ?? null,
	      ...threeDPhysicalSurfaceProfile("countertop", Boolean(countertopTexture)),
	    });
	    // A waterfall is an end panel of its own physical slab—not the axis-aligned
	    // bounding box of every island slab. Resolve each end in the slab's rotated
	    // local X axis so a 45°/90° island keeps the cascade on its actual side,
	    // never across the cabinet fronts.
	    waterfallSlabs.forEach((slab, slabIndex) => {
	      const slabRotation = threeDPlanRotation((Number(slab.rotation ?? 0) * Math.PI) / 180);
	      const slabCenterX = (slab.x + slab.width / 2) * INCH - transform.x;
	      const slabCenterZ = (slab.y + slab.depth / 2) * INCH - transform.z;
	      waterfallEnds.forEach((end) => {
	        const panel = new THREE.Mesh(
	          new THREE.BoxGeometry(panelThickness, panelHeight, slab.depth * INCH),
	          panelMaterial.clone(),
	        );
	        panel.position.set(slabCenterX, panelHeight / 2, slabCenterZ);
	        panel.rotation.y = slabRotation;
	        panel.translateX((end === "left" ? -1 : 1) * slab.width * INCH / 2);
	        panel.userData = {
	          islandWaterfall: true,
	          waterfallEnd: end,
	          islandCountertopSegment: slabIndex + 1,
	          fullHeightToFloor: true,
	          usesActiveCountertopMaterial: true,
	        };
	        group.add(panel);
	      });
	    });
	  }
	  root.add(group);
}

export type ThreeDBacksplashSegment = {
  /** Cardinal side, or a drawn-wall id from the room. */
  side: string;
  start: number;
  end: number;
  bottom: number;
  top: number;
};

export type BacksplashHeightMode = "standard" | "full-height";
export const THREE_D_BACKSPLASH_TILE_SIZE_IN = 12;
/** A bare wall strip no wider than this beside a tiled run, a tall unit or an inside corner is tiled so the field reads as one. */
export const THREE_D_BACKSPLASH_BRIDGE_GAP_IN = 12;
/** A drawn wall no longer than this that has any counter or upper against it is tiled end to end (short 45-degree returns). */
export const THREE_D_BACKSPLASH_SHORT_WALL_IN = 36;
/** Planes sit this far off the wall face. A shared corner insets each run by the same amount so the two tiles meet without overlap. */
export const THREE_D_BACKSPLASH_FACE_INSET_IN = 0.07;

/**
 * Backsplash follows the physical counter run, not a limited catalog subset.
 * Every ground-level base component under the countertop—including a filler or
 * panel—and every under-counter appliance such as a dishwasher carries the
 * adjoining wall backsplash. Tall appliances, wall-mounted hoods, and raised
 * appliances remain excluded.
 */
export function threeDSupportsBacksplash(cabinet: PlacedCabinet, room: RoomData) {
  const elevation = elevationBox(cabinet, room);
  const isAtCounterLevel = elevation.bottom <= 0.5 && elevation.bottom + elevation.height <= COUNTERTOP_TOP + 4;
  if (!isAtCounterLevel || isRangeHoodPlacement(cabinet)) return false;
  if (cabinet.placement === "base") return true;
  return cabinet.placement === "appliance";
}

export function threeDBacksplashTileTextureTransform(segment: ThreeDBacksplashSegment, moduleIn = THREE_D_BACKSPLASH_TILE_SIZE_IN) {
  const safeModuleIn = Math.max(0.125, moduleIn);
  return {
    repeatX: Math.max(0.001, (segment.end - segment.start) / safeModuleIn),
    repeatY: Math.max(0.001, (segment.top - segment.bottom) / safeModuleIn),
    offsetX: (segment.start / safeModuleIn) % 1,
    offsetY: (segment.bottom / safeModuleIn) % 1,
  };
}

function threeDWallRunSpan(cabinet: PlacedCabinet, side: string, room: RoomData) {
	  // The shared run helpers retain the catalog-authoritative 36-inch BBC body
	  // for legacy saves that stored its reduced 33-inch box width.
	  const start = wallRunOffset(cabinet, side, room);
	  const span = wallRunSpan(cabinet, side, room);
	  return { start, end: start + span };
}

/**
 * A blind corner is a rectangle on one wall, pulled 3–6 inches off the inside
 * corner. Its body still occupies the return: the adjoining wall above the
 * counter, from the blind face through the pull, has to be tiled or a bare
 * strip shows under the corner. Coverage follows that footprint only — it does
 * not paint the rest of an open wall, and it does not move the cabinet.
 */
export function threeDBlindCornerBacksplashSpans(
  cabinet: PlacedCabinet,
  side: string,
  room: RoomData,
): Array<{ start: number; end: number }> {
  const owning = cabinetWall(cabinet, room);
  const footprint = placedFootprint(cabinet);
  const x0 = cabinet.x;
  const y0 = cabinet.y;
  const x1 = cabinet.x + footprint.w;
  const y1 = cabinet.y + footprint.d;
  const pullTol = (blindPullRange(cabinet)?.max ?? 6) + 0.5;
  const nearLeft = x0 <= pullTol;
  const nearRight = room.width - x1 <= pullTol;
  const nearTop = y0 <= pullTol;
  const nearBottom = room.depth - y1 <= pullTol;
  if (side === owning) {
    const run = threeDWallRunSpan(cabinet, side, room);
    const length = wallLength(side, room);
    let start = run.start;
    let end = run.end;
    if (start > 0.001 && start <= pullTol) start = 0;
    const endGap = length - end;
    if (endGap > 0.001 && endGap <= pullTol) end = length;
    return end - start > 0.001 ? [{ start, end }] : [];
  }
  const span = (start: number, end: number) => (end - start > 0.5 ? [{ start, end }] : []);
  if (side === "top" && nearTop && nearRight && !nearLeft) return span(x0, room.width);
  if (side === "top" && nearTop && nearLeft && !nearRight) return span(0, x1);
  if (side === "bottom" && nearBottom && nearRight && !nearLeft) return span(x0, room.width);
  if (side === "bottom" && nearBottom && nearLeft && !nearRight) return span(0, x1);
  if (side === "left" && nearLeft && nearTop && !nearBottom) return span(0, y1);
  if (side === "left" && nearLeft && nearBottom && !nearTop) return span(y0, room.depth);
  if (side === "right" && nearRight && nearTop && !nearBottom) return span(0, y1);
  if (side === "right" && nearRight && nearBottom && !nearTop) return span(y0, room.depth);
  return [];
}

/**
 * PlaneGeometry's local +X is the run start on the back and right walls, and
 * the run end on the left and front walls. World-inch UVs undo that mirror so
 * every wall repeats the same module from the same elevation.
 */
export function threeDBacksplashPlaneUv(
  segment: Pick<ThreeDBacksplashSegment, "side" | "bottom" | "top">,
  planeU: number,
  planeV: number,
  renderStart: number,
  renderEnd: number,
  moduleIn = THREE_D_BACKSPLASH_TILE_SIZE_IN,
  moduleHeightIn = moduleIn,
  /** Set when the run's only inside corner is at its end: tiles are then counted from that corner. */
  phase?: { anchor: "start" | "end"; wallLengthIn: number },
  /** Plane's local +X runs end-to-start (see threeDBacksplashPlaneReversed); defaults to the cardinal rule. */
  planeReversed?: boolean,
) {
  const safeModuleIn = Math.max(0.125, moduleIn);
  const safeModuleHeightIn = Math.max(0.125, moduleHeightIn);
  const span = renderEnd - renderStart;
  const reversed = planeReversed ?? (segment.side === "left" || segment.side === "bottom");
  const along = reversed ? renderEnd - planeU * span : renderStart + planeU * span;
  const elevation = segment.bottom + planeV * (segment.top - segment.bottom);
  const tileAlong = phase?.anchor === "end" ? phase.wallLengthIn - along : along;
  return { u: tileAlong / safeModuleIn, v: elevation / safeModuleHeightIn };
}

/** Which ends of a backsplash run meet another backsplash plane at an inside corner. */
export function threeDBacksplashCornerTouches(
  segment: ThreeDBacksplashSegment,
  room: Pick<RoomData, "width" | "depth">,
  segments: ThreeDBacksplashSegment[],
): { start: boolean; end: boolean } {
  if (!threeDBacksplashSideIsCardinal(segment.side)) return { start: false, end: false };
  const tolerance = 0.35;
  const reaches = (other: ThreeDBacksplashSegment, at: number) => other.start <= at + tolerance && other.end >= at - tolerance;
  if (segment.side === "top" || segment.side === "bottom") {
    const cornerY = segment.side === "top" ? 0 : room.depth;
    return {
      start: segment.start <= tolerance && segments.some((other) => other.side === "left" && reaches(other, cornerY)),
      end: segment.end >= room.width - tolerance && segments.some((other) => other.side === "right" && reaches(other, cornerY)),
    };
  }
  const cornerX = segment.side === "left" ? 0 : room.width;
  return {
    start: segment.start <= tolerance && segments.some((other) => other.side === "top" && reaches(other, cornerX)),
    end: segment.end >= room.depth - tolerance && segments.some((other) => other.side === "bottom" && reaches(other, cornerX)),
  };
}

function threeDBacksplashSideIsCardinal(side: string): side is WallSide {
  return side === "top" || side === "bottom" || side === "left" || side === "right";
}

/** Inset a run only where another backsplash plane meets it, so the inside corner butts instead of crossing. */
export function threeDBacksplashRenderInterval(
  segment: ThreeDBacksplashSegment,
  room: Pick<RoomData, "width" | "depth">,
  segments: ThreeDBacksplashSegment[],
): { start: number; end: number } {
  const inset = THREE_D_BACKSPLASH_FACE_INSET_IN;
  const tolerance = 0.35;
  let start = segment.start;
  let end = segment.end;
  if (!threeDBacksplashSideIsCardinal(segment.side)) return { start, end };
  const reaches = (other: ThreeDBacksplashSegment, at: number) => other.start <= at + tolerance && other.end >= at - tolerance;
  const horizontal = segment.side === "top" || segment.side === "bottom";
  if (horizontal) {
    const cornerY = segment.side === "top" ? 0 : room.depth;
    if (start <= tolerance && segments.some((other) => other.side === "left" && reaches(other, cornerY))) start += inset;
    if (end >= room.width - tolerance && segments.some((other) => other.side === "right" && reaches(other, cornerY))) end -= inset;
  } else {
    const cornerX = segment.side === "left" ? 0 : room.width;
    if (start <= tolerance && segments.some((other) => other.side === "top" && reaches(other, cornerX))) start += inset;
    if (end >= room.depth - tolerance && segments.some((other) => other.side === "bottom" && reaches(other, cornerX))) end -= inset;
  }
  if (end - start < 0.05) return { start: segment.start, end: segment.end };
  return { start, end };
}

/**
 * A true corner cabinet (diagonal, L, corner drawer, quarter-octagon end) is seated on one drawn wall
 * but its body also backs onto the wall that meets it at the shared vertex. That return wall carries
 * the counter, so it is tiled for the cabinet's leg length from the vertex instead of staying bare.
 */
function threeDDrawnCornerWrapSpans(cabinet: PlacedCabinet, side: string, room: RoomData) {
  const kind = placedCornerGeometryKind(cabinet);
  if (kind !== "l-shape" && kind !== "diagonal" && kind !== "corner-drawer" && kind !== "base-end") return [];
  const ownerId = cabinetWall(cabinet, room);
  if (ownerId === side || threeDBacksplashSideIsCardinal(ownerId)) return [];
  const owner = wallRunFrame(ownerId, room);
  const target = wallRunFrame(side, room);
  if (!owner || !target) return [];
  const run = threeDWallRunSpan(cabinet, ownerId, room);
  const leg = Math.max(0, placedFootprint(cabinet).w);
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) <= 1;
  const vertices: Array<{ x: number; y: number }> = [];
  if (run.start <= 1) vertices.push(owner.start);
  if (run.end >= owner.length - 1) vertices.push(owner.end);
  const spans: Array<{ start: number; end: number }> = [];
  for (const vertex of vertices) {
    if (near(target.start, vertex)) spans.push({ start: 0, end: Math.min(leg, target.length) });
    else if (near(target.end, vertex)) spans.push({ start: Math.max(0, target.length - leg), end: target.length });
  }
  return spans;
}

/**
 * True folded/diagonal corner cabinets are ground-level countertop supports on
 * both wall-facing legs, so the backsplash must wrap around the corner instead
 * of leaving the adjoining wall blank. A blind corner is rectangular, but the
 * return wall beside that rectangle is still an inside corner and is tiled
 * with it. This adds wall coverage only—it never changes the saved corner
 * footprint, cabinet placement, countertop, or camera.
 */
export function threeDBacksplashSupportSpans(cabinet: PlacedCabinet, side: string, room: RoomData) {
  if (!threeDSupportsBacksplash(cabinet, room)) return [];
  // Drawn walls are not the four room sides. Tile the cabinet's own along-wall
  // run on the wall it belongs to, including a corner cabinet's owning leg.
  if (!threeDBacksplashSideIsCardinal(side)) {
    if (cabinetWall(cabinet, room) === side) return [threeDWallRunSpan(cabinet, side, room)];
    return threeDDrawnCornerWrapSpans(cabinet, side, room);
  }
	const cornerKind = placedCornerGeometryKind(cabinet);
	const wrapsCornerLegs = cornerKind === "l-shape" || cornerKind === "diagonal" || cornerKind === "corner-drawer";
	if (cornerKind === "blind-corner") return threeDBlindCornerBacksplashSpans(cabinet, side, room);
	if (!wrapsCornerLegs) {
		return cabinetWall(cabinet, room) === side ? [threeDWallRunSpan(cabinet, side, room)] : [];
  }
  const footprint = placedFootprint(cabinet);
  const wallToleranceIn = 0.5;
  if (side === "top" && cabinet.y <= wallToleranceIn) return [{ start: cabinet.x, end: cabinet.x + footprint.w }];
  if (side === "bottom" && cabinet.y + footprint.d >= room.depth - wallToleranceIn) return [{ start: cabinet.x, end: cabinet.x + footprint.w }];
  if (side === "left" && cabinet.x <= wallToleranceIn) return [{ start: cabinet.y, end: cabinet.y + footprint.d }];
  if (side === "right" && cabinet.x + footprint.w >= room.width - wallToleranceIn) return [{ start: cabinet.y, end: cabinet.y + footprint.d }];
  return [];
}

function mergeThreeDIntervals(intervals: Array<{ start: number; end: number }>) {
  const ordered = intervals
    .filter((interval) => interval.end - interval.start > 0.001)
    .sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [];
  for (const interval of ordered) {
    const previous = merged[merged.length - 1];
    if (previous && interval.start <= previous.end + 0.001) previous.end = Math.max(previous.end, interval.end);
    else merged.push({ ...interval });
  }
  return merged;
}

function subtractThreeDBacksplashRect(
  source: Omit<ThreeDBacksplashSegment, "side">,
  cut: Omit<ThreeDBacksplashSegment, "side">,
) {
  const overlapStart = Math.max(source.start, cut.start);
  const overlapEnd = Math.min(source.end, cut.end);
  const overlapBottom = Math.max(source.bottom, cut.bottom);
  const overlapTop = Math.min(source.top, cut.top);
  if (overlapEnd <= overlapStart || overlapTop <= overlapBottom) return [source];
  const pieces: Array<Omit<ThreeDBacksplashSegment, "side">> = [];
  if (source.start < overlapStart) pieces.push({ ...source, end: overlapStart });
  if (overlapEnd < source.end) pieces.push({ ...source, start: overlapEnd });
  if (source.bottom < overlapBottom) pieces.push({ start: overlapStart, end: overlapEnd, bottom: source.bottom, top: overlapBottom });
  if (overlapTop < source.top) pieces.push({ start: overlapStart, end: overlapEnd, bottom: overlapTop, top: source.top });
  return pieces.filter((piece) => piece.end - piece.start > 0.001 && piece.top - piece.bottom > 0.001);
}

/** Perimeter runs that receive tile: drawn walls when the room has them, otherwise the four sides. */
export function threeDBacksplashWallIds(room: RoomData): string[] {
  return roomWallRunFrames(room).filter((frame) => frame.kind !== "peninsula").map((frame) => frame.id);
}

/**
 * Along-wall tile coverage: counter-level bases, fillers, panels, and
 * under-counter appliances, plus every wall cabinet on that same wall.
 */
export function threeDBacksplashCoverageIntervals(
  placed: readonly PlacedCabinet[],
  room: RoomData,
  side: string,
  openings: readonly WallOpening[] = [],
): Array<{ start: number; end: number }> {
  const wallItems = placed.filter((cabinet) => !cabinet.islandFace && cabinetWall(cabinet, room) === side);
  const supportIntervals = mergeThreeDIntervals(placed.flatMap((cabinet) =>
    cabinet.islandFace ? [] : threeDBacksplashSupportSpans(cabinet, side, room),
  ));
  const wallCabinetIntervals = mergeThreeDIntervals(wallItems
    .filter((cabinet) => cabinet.placement === "wall")
    .map((cabinet) => threeDWallRunSpan(cabinet, side, room)));
  const counterRuns = mergeThreeDIntervals([...supportIntervals, ...wallCabinetIntervals]);
  if (counterRuns.length === 0) return counterRuns;
  const bridgeIn = THREE_D_BACKSPLASH_BRIDGE_GAP_IN;
  // A window over or beside the counter run keeps its strip of tile between counter and sill, across the
  // whole opening: the window cut later removes only the glass area, never the span below the sill.
  const windowSpans = openings
    .filter((opening) => opening.side === side && opening.sill > 0.5)
    .map((opening) => ({ start: opening.offset, end: opening.offset + opening.width }))
    .filter((span) => counterRuns.some((run) => span.start <= run.end + bridgeIn && span.end >= run.start - bridgeIn));
  const merged = mergeThreeDIntervals([...counterRuns, ...windowSpans]);
  // Real tile is one continuous field: a short bare strip beside a refrigerator, tall unit or inside corner,
  // or between two tiled runs, is tiled too, on drawn and 45-degree walls the same as on the four sides.
  // Larger openings stay open.
  const wallLen = wallLength(side, room);
  if (!threeDBacksplashSideIsCardinal(side) && wallLen > 0 && wallLen <= THREE_D_BACKSPLASH_SHORT_WALL_IN) {
    // A short drawn return (typically a 45-degree wall beside the range wall) with any counter or upper on it
    // is tiled end to end; fridges, tall units and openings still cut their own area afterwards.
    return [{ start: 0, end: wallLen }];
  }
  const tallStops = wallItems
    .filter((cabinet) => cabinet.placement === "tall" || isRefrigerator(cabinet))
    .map((cabinet) => threeDWallRunSpan(cabinet, side, room));
  const bridged = merged.map((interval) => ({ ...interval }));
  for (let index = 0; index < bridged.length; index += 1) {
    const current = bridged[index]!;
    const previousEnd = index > 0 ? bridged[index - 1]!.end : 0;
    const nextStart = index < bridged.length - 1 ? bridged[index + 1]!.start : wallLen;
    const before = tallStops.filter((stop) => stop.end <= current.start + 0.01).map((stop) => stop.end);
    const after = tallStops.filter((stop) => stop.start >= current.end - 0.01).map((stop) => stop.start);
    const leftStop = Math.max(previousEnd, ...before, 0);
    const rightStop = Math.min(nextStart, ...after, wallLen > 0 ? wallLen : nextStart);
    if (current.start - leftStop > 0.001 && current.start - leftStop <= bridgeIn) current.start = leftStop;
    if (rightStop - current.end > 0.001 && rightStop - current.end <= bridgeIn) current.end = rightStop;
  }
  return mergeThreeDIntervals(bridged);
}

export function threeDBacksplashSegments(
		placed: PlacedCabinet[],
		openings: WallOpening[],
		room: RoomData,
		heightMode: BacksplashHeightMode = "standard",
		countertopUpstandIn = 0,
) {
  const sides = threeDBacksplashWallIds(room);
  const countertopTop = COUNTERTOP_TOP;
  const tileBottom = countertopTop + (countertopUpstandIn === 2.5 || countertopUpstandIn === 3 ? countertopUpstandIn : 0);
  const ceilingTop = room.ceilingHeight ?? 96;
  const standardTop = Math.min(ceilingTop, countertopTop + 18);
  const segments: ThreeDBacksplashSegment[] = [];
  for (const side of sides) {
    const wallItems = placed.filter((cabinet) => !cabinet.islandFace && cabinetWall(cabinet, room) === side);
    const supportIntervals = threeDBacksplashCoverageIntervals(placed, room, side, openings);
		const rangeIntervals = mergeThreeDIntervals(wallItems.flatMap((cabinet) => {
			if (cabinet.islandFace || cabinetWall(cabinet, room) !== side || cabinet.placement !== "appliance") return [];
			return isRangeOrOven(cabinet.masterCode, cabinet.description) ? [threeDWallRunSpan(cabinet, side, room)] : [];
		}));
		const hoodIntervals = wallItems.flatMap((cabinet) => {
			if (!isRangeHoodPlacement(cabinet)) return [];
			const span = threeDWallRunSpan(cabinet, side, room);
      return [{ ...span, bottom: elevationBox(cabinet, room).bottom }];
    });
    const cuts = [
      ...openings.filter((opening) => opening.side === side).map((opening) => ({
        start: opening.offset,
        end: opening.offset + opening.width,
        bottom: opening.sill,
        top: opening.sill + opening.height,
      })),
	      ...placed.flatMap((cabinet) => {
	        if (cabinet.islandFace || cabinetWall(cabinet, room) !== side) return [];
	        // The hood hangs in front of the wall. The canopy tapers to a narrow chimney, so tile runs behind it
	        // instead of leaving a bare patch where the hood's bounding box is.
	        if (isRangeHoodPlacement(cabinet)) return [];
	        const box = elevationBox(cabinet, room);
	        const raisedAppliance = cabinet.placement === "appliance" && box.bottom > countertopTop;
	        const floorTallAppliance = cabinet.placement === "appliance" && box.bottom <= 0.5 && !threeDSupportsBacksplash(cabinet, room);
	        if (cabinet.placement !== "wall" && cabinet.placement !== "tall" && !raisedAppliance && !floorTallAppliance) return [];
			// A corner cabinet cuts only its along-wall run, never a square wider than that run.
			const span = threeDWallRunSpan(cabinet, side, room);
	        return [{ ...span, bottom: box.bottom, top: box.bottom + box.height }];
	      }),
	    ];
		// Coverage is already the union of counter supports and wall cabinets.
	    const sourceSegments: Array<Omit<ThreeDBacksplashSegment, "side">> = supportIntervals.map((interval) => ({
      ...interval,
      bottom: tileBottom,
      top: heightMode === "full-height" ? ceilingTop : standardTop,
    }));
    if (heightMode === "standard") {
      // Above the counter the tile column behind a range hood runs up to the top line of the adjacent wall
      // cabinets (the hood's own mounting line when none sit beside it), one even field with no patches.
      const cabinetTopLine = Math.min(ceilingTop, wallCabinetTopLine(room));
      const upperBoxes = wallItems
        .filter((cabinet) => cabinet.placement === "wall" && !isRangeHoodPlacement(cabinet))
        .map((cabinet) => {
          const span = threeDWallRunSpan(cabinet, side, room);
          const box = elevationBox(cabinet, room);
          return { ...span, top: box.bottom + box.height };
        });
      for (const hood of hoodIntervals) {
        const overCounter = supportIntervals.some((run) => run.end > hood.start + 0.001 && run.start < hood.end - 0.001);
        if (!overCounter) continue;
        const neighbourTops = upperBoxes
          .filter((box) => box.end >= hood.start - THREE_D_BACKSPLASH_BRIDGE_GAP_IN && box.start <= hood.end + THREE_D_BACKSPLASH_BRIDGE_GAP_IN)
          .map((box) => box.top);
        const columnTop = Math.min(ceilingTop, neighbourTops.length > 0 ? Math.max(...neighbourTops) : cabinetTopLine);
        if (columnTop <= standardTop + 0.001) continue;
        const column = { start: hood.start, end: hood.end, bottom: standardTop, top: columnTop };
        sourceSegments.push(column);
        // A range wider than the hood keeps its strip of tile up to the hood's bottom edge on either side.
        for (const range of rangeIntervals) {
          if (range.end <= hood.start + 0.001 || range.start >= hood.end - 0.001) continue;
          const overhangTop = Math.min(columnTop, hood.bottom);
          if (overhangTop <= standardTop + 0.001) continue;
          sourceSegments.push(...subtractThreeDBacksplashRect({ ...range, bottom: standardTop, top: overhangTop }, column));
        }
      }
    }
    for (const source of sourceSegments) {
      let visible: Array<Omit<ThreeDBacksplashSegment, "side">> = [source];
      for (const cut of cuts) visible = visible.flatMap((segment) => subtractThreeDBacksplashRect(segment, cut));
      segments.push(...visible.map((segment) => ({ side, ...segment })));
    }
  }
  return segments;
}

/**
 * The backsplash segments the 3D view actually tiles for a saved plan: the renderer first
 * normalizes installed fillers and drops illegal ones (threeDRenderPlacements), then cuts
 * tile from that placement list. The takeoff must use the same list so every billed
 * square foot is a rendered one, and every rendered one is billed.
 */
export function threeDRenderedBacksplashSegments(
  placed: PlacedCabinet[],
  openings: WallOpening[],
  room: RoomData,
  heightMode: BacksplashHeightMode = "standard",
  countertopUpstandIn = 0,
) {
  return threeDBacksplashSegments(threeDRenderPlacements(placed, room, openings), openings, room, heightMode, countertopUpstandIn);
}

/** Installed backsplash square feet, rounded to 0.1, from the rendered segments. */
export function threeDBacksplashTakeoffSqFt(segments: readonly ThreeDBacksplashSegment[]): number {
  return Math.round(segments.reduce((total, segment) => total + ((segment.end - segment.start) * (segment.top - segment.bottom)) / 144, 0) * 10) / 10;
}

/**
 * The countertop rear upstand is a short continuous slab strip below wall tile.
 * It shares the same countertop-supported wall coverage and exact saved opening
 * cuts, but never turns an open wall or island edge into backsplash.
 */
export function threeDCountertopUpstandSegments(
  placed: PlacedCabinet[],
  openings: WallOpening[],
  room: RoomData,
  upstandIn: 0 | 2.5 | 3,
) {
  if (upstandIn !== 2.5 && upstandIn !== 3) return [];
  const upstandTop = COUNTERTOP_TOP + upstandIn;
	return threeDBacksplashSegments(placed, openings, room, "standard", 0)
    .map((segment) => ({ ...segment, top: Math.min(segment.top, upstandTop) }))
    .filter((segment) => segment.top - segment.bottom > 0.001);
}

export function threeDBacksplashTransform(segment: ThreeDBacksplashSegment, room: RoomData) {
  const center = (segment.start + segment.end) / 2;
  const centerY = (segment.bottom + segment.top) / 2;
  if (segment.side === "bottom") return { x: center, y: centerY, z: room.depth - 0.07, rotation: Math.PI };
  if (segment.side === "left") return { x: 0.07, y: centerY, z: center, rotation: Math.PI / 2 };
  if (segment.side === "right") return { x: room.width - 0.07, y: centerY, z: center, rotation: -Math.PI / 2 };
  if (segment.side === "top") return { x: center, y: centerY, z: 0.07, rotation: 0 };
  const frame = wallRunFrame(segment.side, room);
  if (!frame) return { x: center, y: centerY, z: 0.07, rotation: 0 };
  const inset = 0.07;
  return {
    x: frame.start.x + frame.tangent.x * center + frame.inward.x * inset,
    y: centerY,
    z: frame.start.y + frame.tangent.y * center + frame.inward.y * inset,
    // Plan angles are mirrored against Three.js +Y rotation, so drawn walls use the same
    // threeDPlanRotation helper as the toe kick. The exact plan angle is taken from the
    // unrounded inward normal (not the whole-degree facingRotation) so the tile's front
    // face points straight into the room on 45-degree and other angled walls.
    rotation: threeDPlanRotation(Math.atan2(-frame.inward.x, frame.inward.y)),
  };
}

/**
 * True when a backsplash plane's local +X runs from the segment's end toward its start.
 * Cardinal left/bottom planes are reversed; a drawn wall is reversed when its tile faces
 * the right-hand normal of its start-to-end direction.
 */
export function threeDBacksplashPlaneReversed(side: string, room: RoomData): boolean {
  if (threeDBacksplashSideIsCardinal(side)) return side === "left" || side === "bottom";
  const frame = wallRunFrame(side, room);
  if (!frame) return false;
  return frame.tangent.x * frame.inward.y - frame.tangent.y * frame.inward.x < 0;
}

/** Face width and projection of the finished-edge strip on a cut backsplash edge (inches). */
export const THREE_D_BACKSPLASH_EDGE_FACE_IN = 0.375;
export const THREE_D_BACKSPLASH_EDGE_DEPTH_IN = 0.25;

/** Baseboard height and projection (inches). Run only along exposed wall, never behind a toe kick. */
export const THREE_D_BASEBOARD_HEIGHT_IN = 4;
export const THREE_D_BASEBOARD_DEPTH_IN = 0.5;

function addThreeDBaseboards(root: THREE.Group, placed: PlacedCabinet[], openings: WallOpening[], room: RoomData) {
  for (const side of ["top", "bottom", "left", "right"] as WallSide[]) {
    for (const span of baseboardSpans(placed, openings, room, side)) {
      const transform = threeDBacksplashTransform({ side, start: span.start, end: span.end, bottom: 0, top: THREE_D_BASEBOARD_HEIGHT_IN } as ThreeDBacksplashSegment, room);
      const board = new THREE.Mesh(
        new THREE.BoxGeometry((span.end - span.start) * INCH, THREE_D_BASEBOARD_HEIGHT_IN * INCH, THREE_D_BASEBOARD_DEPTH_IN * INCH),
        new THREE.MeshStandardMaterial({ color: "#eee9df", roughness: 0.5, metalness: 0 }),
      );
      board.position.set(transform.x * INCH, transform.y * INCH, transform.z * INCH);
      board.rotation.y = transform.rotation;
      board.translateZ((THREE_D_BASEBOARD_DEPTH_IN / 2) * INCH);
      board.receiveShadow = false;
      board.userData = { baseboard: true, side, start: span.start, end: span.end };
      root.add(board);
    }
  }
}

/** Rewrite baked mosaic UVs after the sheet photo has been measured. */
function refreshThreeDMosaicFieldUvs(texture: THREE.Texture, moduleIn: number, moduleHeightIn: number) {
  texture.userData.backsplashModuleIn = moduleIn;
  texture.userData.backsplashModuleHeightIn = moduleHeightIn;
  texture.userData.backsplashMeasuredModuleIn = moduleIn;
  texture.userData.backsplashMeasuredModuleHeightIn = moduleHeightIn;
  const meshes = texture.userData.mosaicMeshes as THREE.Mesh[] | undefined;
  for (const mesh of meshes ?? []) {
    const info = mesh.userData.mosaicUv as {
      segment: ThreeDBacksplashSegment;
      renderStart: number;
      renderEnd: number;
      phase?: { anchor: "start" | "end"; wallLengthIn: number };
      planeReversed?: boolean;
    } | undefined;
    const geometry = mesh.geometry;
    if (!info || !(geometry instanceof THREE.PlaneGeometry)) continue;
    const positions = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    if (!positions || !uv) continue;
    const width = geometry.parameters.width;
    const height = geometry.parameters.height;
    for (let index = 0; index < uv.count; index += 1) {
      const planeU = positions.getX(index) / width + 0.5;
      const planeV = positions.getY(index) / height + 0.5;
      const mapped = threeDBacksplashPlaneUv(info.segment, planeU, planeV, info.renderStart, info.renderEnd, moduleIn, moduleHeightIn, info.phase, info.planeReversed);
      uv.setXY(index, mapped.u, mapped.v);
    }
    uv.needsUpdate = true;
  }
  const floor = texture.userData.mosaicFloorField as { geometry: THREE.BufferGeometry; pattern: ReturnType<typeof mosaicFloorPatternOrStraight> } | undefined;
  if (floor?.geometry) {
    const positions = floor.geometry.getAttribute("position");
    const uv = floor.geometry.getAttribute("uv");
    if (positions && uv) {
      for (let index = 0; index < positions.count; index += 1) {
        const mapped = mosaicFloorUv(positions.getX(index) / INCH, positions.getY(index) / INCH, moduleIn, moduleHeightIn, floor.pattern);
        uv.setXY(index, mapped.u, mapped.v);
      }
      uv.needsUpdate = true;
    }
  }
}

function addThreeDBacksplash(
  root: THREE.Group,
  segments: ThreeDBacksplashSegment[],
  room: RoomData,
  sourceTexture: THREE.Texture,
) {
  for (const segment of segments) {
    const render = threeDBacksplashRenderInterval(segment, room, segments);
    const widthIn = render.end - render.start;
    const heightIn = segment.top - segment.bottom;
    const texture = sourceTexture.clone();
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    // The loaded swatch is centered for the room-wide preview. Segment repeats
    // must be measured from the plane corner in real inches, or a longer wall
    // samples a different part of a variegated sheet than the return.
    texture.center.set(0, 0);
    texture.rotation = 0;
    texture.repeat.set(1, 1);
    texture.offset.set(0, 0);
    const moduleIn = Number(sourceTexture.userData?.backsplashModuleIn) || THREE_D_BACKSPLASH_TILE_SIZE_IN;
    const moduleHeightIn = Number(sourceTexture.userData?.backsplashModuleHeightIn) || moduleIn;
    const groutJointIn = Number(sourceTexture.userData?.backsplashGroutJointIn) || null;
    const patternKind = sourceTexture.userData?.backsplashPatternKind ?? "field-tile";
    const interlockSpec: MosaicInterlockSpec | null = (sourceTexture.userData?.backsplashMosaicSpec as MosaicInterlockSpec | null | undefined) ?? mosaicInterlockSpecForKey(sourceTexture.userData?.backsplashInterlockKey);
    const mosaicFinish = (sourceTexture.userData?.mosaicFinish as MosaicSurfaceFinish | null | undefined) ?? null;
    texture.needsUpdate = true;
    // Inside corner: both walls count tiles from the shared corner, so the joints meet there.
    const sideLengthIn = threeDBacksplashSideIsCardinal(segment.side) ? wallLength(segment.side, room as RoomData) : 0;
    const touches = threeDBacksplashCornerTouches(segment, room, segments);
    const anchor = sideLengthIn > 0 ? mosaicPhaseAnchorEdge(touches.start, touches.end) : "start";
    const phase = anchor === "end" ? { anchor, wallLengthIn: sideLengthIn } : undefined;
    const planeReversed = threeDBacksplashPlaneReversed(segment.side, room);
    const uvAt = (planeU: number, planeV: number) => threeDBacksplashPlaneUv(segment, planeU, planeV, render.start, render.end, moduleIn, moduleHeightIn, phase, planeReversed);
    const material = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      map: texture,
      side: THREE.FrontSide,
      ...threeDMosaicSurfaceProfile(mosaicFinish as MosaicSurfaceFinish | null, true),
    });
    material.userData = { selectedSurfaceRole: "backsplash", usesAuthoritativeProductImage: !sourceTexture.userData?.representativePreview, representativePreview: Boolean(sourceTexture.userData?.representativePreview), tileModuleIn: moduleIn, tileModuleHeightIn: moduleHeightIn, groutJointIn, backsplashPatternKind: patternKind, materialOnlyNoGeometryChange: true };
    // HARD RULE (lib/backsplashMosaic.ts): interlocking mosaics are ONE plane with ONE material. No per-sheet
    // shading, vertex colors or borders; the only thing visible at a sheet joint is the even grout line in the texture.
    const geometry = new THREE.PlaneGeometry(widthIn * INCH, heightIn * INCH);
    const uv = geometry.getAttribute("uv");
    for (let index = 0; index < uv.count; index += 1) {
      const mapped = uvAt(uv.getX(index), uv.getY(index));
      uv.setXY(index, mapped.u, mapped.v);
    }
    uv.needsUpdate = true;
    const mesh = new THREE.Mesh(geometry, material);
    const transform = threeDBacksplashTransform({ ...segment, start: render.start, end: render.end }, room);
    mesh.position.set(transform.x * INCH, transform.y * INCH, transform.z * INCH);
    mesh.rotation.y = transform.rotation;
    mesh.receiveShadow = false;
    mesh.userData = {
      measuredBacksplash: true, ...segment, tileModuleIn: moduleIn, groutJointIn, backsplashPatternKind: patternKind,
      continuousTileField: true, clippedAroundSavedPlan: true, cornerAnchor: anchor,
      mosaicUv: { segment, renderStart: render.start, renderEnd: render.end, phase, planeReversed },
    };
    const mosaicMeshes = (sourceTexture.userData.mosaicMeshes as THREE.Mesh[] | undefined) ?? [];
    mosaicMeshes.push(mesh);
    sourceTexture.userData.mosaicMeshes = mosaicMeshes;
    // A clean finished edge wherever the tile is cut free (above a window, beside a window, under a gap): never a bare chip edge.
    const ceilingIn = wallTopLimit(room as RoomData, segment.side as WallSide);
    const edges = sideLengthIn > 0 ? mosaicFinishedEdges(segment, segments, sideLengthIn, ceilingIn) : [];
    const reversedPlane = segment.side === "left" || segment.side === "bottom";
    const edgeColor = interlockSpec?.groutColor ?? "#a8a39b";
    for (const edge of edges) {
      const horizontalEdge = edge === "top" || edge === "bottom";
      const length = horizontalEdge ? widthIn : heightIn;
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry((horizontalEdge ? length : THREE_D_BACKSPLASH_EDGE_FACE_IN) * INCH, (horizontalEdge ? THREE_D_BACKSPLASH_EDGE_FACE_IN : length) * INCH, THREE_D_BACKSPLASH_EDGE_DEPTH_IN * INCH),
        new THREE.MeshStandardMaterial({ color: edgeColor, roughness: 0.55, metalness: 0 }),
      );
      const half = THREE_D_BACKSPLASH_EDGE_FACE_IN / 2;
      const startSign = reversedPlane ? 1 : -1;
      trim.position.set(
        (horizontalEdge ? 0 : (edge === "start" ? startSign : -startSign) * (widthIn / 2 - half)) * INCH,
        (horizontalEdge ? (edge === "top" ? 1 : -1) * (heightIn / 2 - half) : 0) * INCH,
        (THREE_D_BACKSPLASH_EDGE_DEPTH_IN / 2) * INCH,
      );
      trim.userData = { backsplashFinishedEdge: edge };
      trim.castShadow = false;
      mesh.add(trim);
    }
    root.add(mesh);
  }
}

function addThreeDCountertopUpstands(
  root: THREE.Group,
  segments: ThreeDBacksplashSegment[],
  room: RoomData,
  sourceTexture: THREE.Texture | null,
  fallbackColor: string,
) {
  for (const segment of segments) {
    const widthIn = segment.end - segment.start;
    const heightIn = segment.top - segment.bottom;
    const texture = sourceTexture?.clone() ?? null;
    if (texture) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      const slabWidth = Number(sourceTexture?.userData?.physicalWidthIn) || 138;
      const slabDepth = Number(sourceTexture?.userData?.physicalDepthIn) || 79;
      texture.repeat.set(Math.max(0.001, widthIn / slabWidth), Math.max(0.001, heightIn / slabDepth));
      texture.offset.set((segment.start / slabWidth) % 1, (segment.bottom / slabDepth) % 1);
      texture.needsUpdate = true;
    }
    const material = new THREE.MeshPhysicalMaterial({
      color: texture ? "#ffffff" : fallbackColor,
      map: texture,
      side: THREE.DoubleSide,
      ...threeDPhysicalSurfaceProfile("countertop", Boolean(texture)),
    });
    material.userData = { selectedSurfaceRole: "countertop-upstand", usesAuthoritativeProductImage: Boolean(texture), materialOnlyNoGeometryChange: true };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthIn * INCH, heightIn * INCH), material);
    const transform = threeDBacksplashTransform(segment, room);
    const inset = 0.12 * INCH;
    mesh.position.set(
      transform.x * INCH + (segment.side === "left" ? inset : segment.side === "right" ? -inset : 0),
      transform.y * INCH,
      transform.z * INCH + (segment.side === "top" ? inset : segment.side === "bottom" ? -inset : 0),
    );
    mesh.rotation.y = transform.rotation;
    mesh.receiveShadow = false;
    mesh.userData = { countertopUpstand: true, ...segment, physicalHeightIn: heightIn, clippedAroundSavedPlan: true };
    root.add(mesh);
  }
}

function miteredPonyWallGeometry(corners: Array<{ x: number; z: number }>, height: number) {
  const positions = new Float32Array([
    corners[0]!.x * INCH, 0, corners[0]!.z * INCH,
    corners[1]!.x * INCH, 0, corners[1]!.z * INCH,
    corners[2]!.x * INCH, 0, corners[2]!.z * INCH,
    corners[3]!.x * INCH, 0, corners[3]!.z * INCH,
    corners[0]!.x * INCH, height * INCH, corners[0]!.z * INCH,
    corners[1]!.x * INCH, height * INCH, corners[1]!.z * INCH,
    corners[2]!.x * INCH, height * INCH, corners[2]!.z * INCH,
    corners[3]!.x * INCH, height * INCH, corners[3]!.z * INCH,
  ]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex([
    0, 2, 1, 0, 3, 2,
    4, 5, 6, 4, 6, 7,
    0, 1, 5, 0, 5, 4,
    1, 2, 6, 1, 6, 5,
    2, 3, 7, 2, 7, 6,
    3, 0, 4, 3, 4, 7,
  ]);
  geometry.computeVertexNormals();
  return geometry;
}

function addPonyWall(root: THREE.Group, ponyWall: PonyWall, room: RoomData, ponyWalls: PonyWall[]) {
  const footprint = ponyWallMiteredFootprint(ponyWall, ponyWalls, room);
  const transform = ponyWallTransform(ponyWall, room);
  const drywallFinished = ponyWall.peninsulaPlacement === "behind-cabinets" && ponyWall.finish === "drywall"
    || ponyWall.peninsulaRunId != null && ponyWall.peninsulaPlacement !== "behind-cabinets" && ponyWall.finish === "drywall";
  const drywallAppearance = drywallPonyWallAppearance(ponyWall);
  const material = new THREE.MeshStandardMaterial({ color: drywallFinished ? drywallAppearance.color : "#ede9e1", roughness: drywallFinished ? drywallAppearance.roughness : 0.86 });
  const hasMiteredJoin = footprint.miteredStart || footprint.miteredEnd;
  const wall = new THREE.Mesh(
    hasMiteredJoin
      ? miteredPonyWallGeometry(footprint.corners, footprint.frame.height)
      : new THREE.BoxGeometry(transform.width, transform.height, transform.depth),
    material,
  );
  if (hasMiteredJoin) {
    wall.position.set(footprint.frame.start.x * INCH, 0, footprint.frame.start.y * INCH);
  } else {
    wall.position.set(transform.x, transform.y, transform.z);
  }
  wall.rotation.y = transform.rotation;
  wall.userData = { ponyWallUid: ponyWall.uid, peninsulaRunId: ponyWall.peninsulaRunId ?? null, drywallFinished, peninsulaPlacement: ponyWall.peninsulaPlacement ?? null, drywallColor: drywallFinished ? drywallAppearance.color : null, drywallTexture: drywallFinished ? drywallAppearance.texture : null, miteredStart: footprint.miteredStart, miteredEnd: footprint.miteredEnd, continuousMiteredJoin: hasMiteredJoin };
  root.add(wall);
}

/**
 * The surround's visible panel finish.
 *
 * Pelican sells these surrounds in named finishes — White Brick, White Wood, Grey
 * Wood, Carrara Marble — and the reference bathrooms show pale stone and white marble
 * tile. The panel is a real, light finish; it is never a dark grey filler, so the
 * white shower pan and the metal door frame stay legible against it.
 */
export function showerSurroundPanelFinish(code: string | null | undefined): {
  color: string;
  roughness: number;
  clearcoat: number;
} {
  const text = (code ?? "").toLowerCase();
  if (/marble|carrara/.test(text)) return { color: "#f4f2ee", roughness: 0.34, clearcoat: 0.42 };
  if (/white wood|white brick|white/.test(text)) return { color: "#f1efea", roughness: 0.52, clearcoat: 0.18 };
  if (/grey wood|gray wood|grey|gray/.test(text)) return { color: "#cfccc6", roughness: 0.55, clearcoat: 0.14 };
  if (/brick/.test(text)) return { color: "#f0ece4", roughness: 0.6, clearcoat: 0.1 };
  return { color: "#efedea", roughness: 0.5, clearcoat: 0.2 };
}

/**
 * The surround the plan has for this shower, so a niche's wet wall can be the size
 * and finish of the panel it is cut into.
 *
 * It reads the design's own furniture list rather than the scene, because a niche
 * can be drawn before its surround in an arbitrary order.
 */
function showerSurroundProfileForFixture(
  furniture: PlacedFurniture,
  designFurniture?: readonly PlacedFurniture[],
): VerifiedPelicanBathroomFixtureProfile | null {
  // A saved plan may carry only a defId, so try the code, then the def id, then the
  // catalog row's own code. Falling back to just the niche itself keeps a shower
  // without a surround rendering instead of throwing.
  const list = designFurniture?.length ? designFurniture : [furniture];
  for (const item of list) {
    const fromCode = verifiedPelicanBathroomFixtureProfile(item.pelicanCode ?? "");
    if (fromCode?.kind === "shower-surround") return fromCode;
    const fromDef = verifiedPelicanBathroomFixtureProfile(item.defId ?? "");
    if (fromDef?.kind === "shower-surround") return fromDef;
    const def = FURNITURE_CATALOG.find((entry) => entry.id === item.defId);
    if (def?.pelicanCode) {
      const fromCatalog = verifiedPelicanBathroomFixtureProfile(def.pelicanCode);
      if (fromCatalog?.kind === "shower-surround") return fromCatalog;
    }
  }
  return null;
}


function addPelicanBathroomFixture(
  root: THREE.Group,
  furniture: PlacedFurniture,
  profile: VerifiedPelicanBathroomFixtureProfile,
  designFurniture?: readonly PlacedFurniture[],
) {
  const width = profile.widthIn * INCH;
  const depth = profile.depthIn * INCH;
  const height = profile.heightIn * INCH;
  const transform = bathroomFurnitureTransform(furniture);
  const group = new THREE.Group();
  group.position.set(transform.x, 0, transform.z);
  group.rotation.y = transform.rotation;
  group.userData = {
    furnitureUid: furniture.uid,
    furnitureDefId: furniture.defId,
    pelicanBathroomFixture: true,
    pelicanCode: profile.pelicanCode,
    fixtureKind: profile.kind,
    sourceEnvelopeIn: profile.footprintBasis ? null : { width: profile.widthIn, depth: profile.depthIn, height: profile.heightIn },
    visualOccupancyIn: profile.footprintBasis ? { width: profile.widthIn, depth: profile.depthIn } : null,
    mounting: profile.mounting ?? null,
    footprintBasis: profile.footprintBasis ?? "source-dimensions",
    sourceSpecificationUrl: profile.specificationUrl,
    drain: profile.drain,
    tubShape: profile.tubShape ?? null,
    toiletStyle: profile.toiletStyle ?? null,
    toiletFlushControl: profile.toiletFlushControl ?? null,
    toiletFlushTechnology: profile.toiletFlushTechnology ?? null,
  };
  const shellColor = profile.finish === "vitreous-china-matte-black" ? "#17191b" : "#f5f6f2";
  const shell = new THREE.MeshPhysicalMaterial({ color: shellColor, roughness: 0.24, metalness: 0, clearcoat: 0.28, clearcoatRoughness: 0.18 });
  const water = new THREE.MeshPhysicalMaterial({ color: "#d8ebef", roughness: 0.08, metalness: 0, transmission: 0.08, transparent: true, opacity: 0.92 });
  const dark = new THREE.MeshStandardMaterial({ color: profile.finish === "vitreous-china-matte-black" ? "#050607" : "#c7d1d4", roughness: 0.3 });
  const add = (mesh: THREE.Mesh, part: string) => {
    mesh.userData = { pelicanBathroomFixturePart: part, pelicanCode: profile.pelicanCode };
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
  };

  if (profile.kind === "floor-tub-filler") {
    const filler = makePelicanTubFillerGroup(profile);
    for (const child of [...filler.children]) group.add(child);
  } else if (profile.kind === "shower-door" || profile.kind === "tub-door") {
    // Pelican publishes nominal width and exact overall / door heights. This
    // source-bounded glass plane deliberately does not invent a curb, wall,
    // track setback, or finished installation opening.
    const panelHeight = (profile.visiblePanelHeightIn ?? profile.heightIn) * INCH;
    const glass = showerGlassMaterial();
    // Solid metal in the finish the door is sold in: a matte black door must be
    // black, not grey. Every reference bathroom shows a substantial frame and rail.
    const metal = showerMetalMaterial(showerFinishFromCode(profile.pelicanCode));
    const frame = 0.05;
    const panelDepth = Math.max(depth, 0.03);
    for (const x of [-width / 4, width / 4]) {
      const panelWidth = width / 2 - 0.006;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(panelWidth, panelHeight, panelDepth), glass);
      panel.position.set(x, panelHeight / 2, 0);
      panel.userData.glass = true;
      add(panel, "shower-door-glass-panel");

      // A metal stile down each side of the panel, plus a top and bottom rail, so
      // the glass is held in a real frame rather than floating.
      for (const edge of [-1, 1] as const) {
        const stile = new THREE.Mesh(new THREE.BoxGeometry(frame, panelHeight, panelDepth * 1.1), metal);
        stile.position.set(x + edge * (panelWidth / 2 - frame / 2), panelHeight / 2, 0);
        stile.castShadow = false;
        add(stile, "shower-door-frame-stile");
      }
      for (const [label, y] of [["shower-door-frame-top", panelHeight - frame / 2], ["shower-door-frame-bottom", frame / 2]] as const) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(panelWidth, frame, panelDepth * 1.1), metal);
        bar.position.set(x, y, 0);
        bar.castShadow = false;
        add(bar, label);
      }
    }
    // The floor track the panels run in.
    //
    // There used to be a matching overhead header rail here. Tom asked for it gone:
    // a long horizontal bar across the top of the glass, sticking out past the
    // surround, made the enclosure look like a shop display case rather than the
    // frameless doors Pelican actually sells. Removing it is purely visual — it was
    // never a cart line, a price, or a placement of its own, so the door's SKU and
    // total are untouched.
    const track = new THREE.Mesh(new THREE.BoxGeometry(width, 0.028, 0.05), metal);
    track.position.y = 0.014;
    add(track, "shower-door-track");
    // A vertical pull handle on the leading edge, as in every reference photo.
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, panelHeight * 0.42, 16), metal);
    handle.position.set(-width * 0.02, panelHeight * 0.52, panelDepth * 0.9);
    handle.castShadow = false;
    add(handle, "shower-door-handle");
  } else if (profile.kind === "shower-pan") {
    // A pan is the shower floor: a measured envelope with a flat rim, a recessed
    // basin and a drain on the published side. Its back and both ends are the
    // walled sides, so it snaps into a corner or alcove like an alcove tub.
    // A pan is an opaque, solid acrylic base. It must never read as translucent:
    // the reference bathrooms all show a solid white floor with real depth.
    const panTexture = showerPanTexture();
    const showerMaterials = {
      shell: new THREE.MeshPhysicalMaterial({
        color: panTexture ? "#ffffff" : "#fbfbf8",
        map: panTexture,
        roughness: 0.2,
        metalness: 0,
        clearcoat: 0.42,
        clearcoatRoughness: 0.18,
        side: THREE.DoubleSide,
        transparent: false,
        opacity: 1,
      }),
      metal: showerMetalMaterial("brushed-nickel"),
    };
    for (const { mesh, part } of makeShowerPanParts(profile, showerMaterials)) {
      // The builder works around the pan's own centre; the fixture group is
      // positioned by its centre, so no extra offset is needed.
      add(mesh, part);
    }
  } else if (profile.kind === "shower-surround") {
    // The wall panel set stands above the pan or tub deck to the published panel
    // height. It is a wall finish, so it holds no floor.
    // The reference bathrooms are finished in pale stone or white marble tile, not
    // a dark grey panel. The panel finish is a real, light stone so the surround
    // reads as a tiled wall and the white pan and metal trim stay legible against it.
    // The panel carries the décor's real construction — marble veining, subway
    // grout or grey stone mottle — at full opacity. A flat colour reads as a
    // near-white translucent box at any distance, which is what the owner saw.
    const surroundFinish = showerSurroundFinish(profile.pelicanCode);
    const surroundTexture = showerSurroundTexture(surroundFinish);
    const panelMaterial = new THREE.MeshPhysicalMaterial({
      color: surroundTexture ? "#ffffff" : surroundFinish.color,
      map: surroundTexture,
      roughness: surroundFinish.roughness,
      metalness: 0,
      clearcoat: surroundFinish.clearcoat,
      clearcoatRoughness: 0.3,
      side: THREE.DoubleSide,
    });
    // Cut the niche's opening through the panel it is mounted on. Without this the
    // panel stays a solid sheet and the niche is hidden behind it — from inside the
    // shower you see wall instead of a recess.
    const nicheFixture = (designFurniture ?? []).find((item) => {
      const p2 = verifiedPelicanBathroomFixtureProfile(item.pelicanCode ?? "");
      return p2?.kind === "shower-niche";
    });
    const nicheProfile = nicheFixture
      ? verifiedPelicanBathroomFixtureProfile(nicheFixture.pelicanCode ?? "")
      : null;
    const nicheSide = (nicheFixture as { showerPanelSide?: "back" | "left" | "right" } | undefined)?.showerPanelSide ?? "back";
    // The cut is expressed in the SURROUND's local frame, but the niche names its
    // panel in plan terms. A surround turned end-for-end — which is every back-wall
    // shower, rotation 180 — has its local left and right exchanged, so passing the
    // plan side straight through cut the panel OPPOSITE the niche: the niche sat
    // behind an intact sheet and the hole opened onto a panel with nothing behind
    // it. Swapping back is what makes the opening land over the niche.
    const surroundTurn = ((Math.round(furniture.rotation ?? 0) % 360) + 360) % 360;
    const cutSide: "back" | "left" | "right" = surroundTurn === 180
      ? nicheSide === "left" ? "right" : nicheSide === "right" ? "left" : "back"
      : nicheSide;
    const surroundOpening = nicheFixture && nicheProfile
      ? {
        side: cutSide,
        // Centred: the placement centres a niche on its panel.
        centreAlongIn: (cutSide === "back" ? profile.widthIn : profile.depthIn) / 2,
        widthIn: nicheProfile.widthIn,
        bottomIn: Math.max(0, nicheFixture.mountHeightIn ?? 44),
        heightIn: nicheProfile.heightIn,
      }
      : null;
    const surround = makeShowerSurroundParts(profile, {
      shell: shell,
      metal: showerMetalMaterial(showerFinishFromCode(profile.pelicanCode)),
      panel: panelMaterial,
    }, { opening: surroundOpening });
    for (const { mesh, part } of surround) {
      add(mesh, part);
    }
  } else if (profile.kind === "shower-system") {
    // Valve, lever, riser, head and spout on the wet wall.
    // The system is authored flat on a wall at local x = 0 reaching into +X, so
    // it needs no extra offset: the fixture group is already on its wall.
    // No height options: the valve sits at 48" and the head centre at 80" above
    // the finished floor, fixed, whatever size surround is fitted. The arm comes
    // straight out of the wall plane at the head height, so there is nothing to
    // clamp and no need to look up the panel.
    for (const { mesh, part } of makeShowerSystemParts(profile, {
      shell,
      // Solid metal in the finish the SKU is sold in, so a matte black system is
      // not drawn as a grey plastic rod.
      metal: showerMetalMaterial(showerFinishFromCode(profile.pelicanCode)),
    }, {
      // Only a "...T/S" tub/shower combo has a spout. A shower-only set over a pan
      // must never draw one.
      hasTubSpout: isShowerSystemTubCombo(profile.pelicanCode),
    })) {
      add(mesh, part);
    }
  } else if (profile.kind === "shower-niche" || profile.kind === "soap-tray") {
    // A niche is recessed into a panel wall; a soap tray sits on a wall or pan.
    // Both are wall fittings with no floor footprint.
    //
    // The niche mesh is authored standing on y = 0, so the group itself carries the
    // mounting height. Without this the niche was drawn at floor level and half of
    // it sat below the pan — the thin slab hanging in Tom's 3D view.
    group.position.y = Math.max(0, furniture.mountHeightIn ?? 0) * INCH;
    // A recess can only be as deep as the wall holding it, or it comes out of the
    // back. A shower panel on its own is a 0.35" sheet, so the niche is given the
    // depth a framed wet wall provides.
    // The framed wet wall this niche is cut into.
    //
    // It must be the WHOLE panel, not a patch around the niche. Sized to the niche
    // alone it reads as a slab standing off the outside of the wall — the same bump
    // Tom complained about, just in a different material. Sized to the panel and
    // finished with the panel's own décor, the outside face is one continuous wall
    // with nothing to distinguish.
    //
    // Built in the NICHE's local frame (z runs into the wall) and added to this
    // group, so it sits behind whichever panel the niche was mounted on — back, left
    // or right — turns with it, and follows Move shower.
    const surroundPanel = showerSurroundProfileForFixture(furniture, designFurniture);
    if (typeof window !== "undefined" && (window as any).__cdProbe) {
      (window as any).__cdProbe.push({ haveList: !!designFurniture, n: designFurniture?.length ?? -1, codes: (designFurniture ?? []).map((f)=>f.pelicanCode), found: !!surroundPanel, w: surroundPanel?.widthIn ?? null });
    }
    // The wall this niche is cut into is the panel the niche actually sits on, so
    // it takes that panel's own span. A side panel runs the shower's DEPTH, not its
    // width; sized off the back panel the wall on a side hung well past the shower
    // and read as a slab floating beside it.
    const nichePanelSide = (furniture as { showerPanelSide?: "back" | "left" | "right" }).showerPanelSide ?? "back";
    const wetWallWidth = nichePanelSide === "back"
      ? (surroundPanel?.widthIn ?? profile.widthIn) + 2 * SHOWER_PANEL_THICKNESS_IN
      : (surroundPanel?.depthIn ?? profile.depthIn) + 2 * SHOWER_PANEL_THICKNESS_IN;
    const wetWallHeight = surroundPanel?.heightIn ?? ((furniture.mountHeightIn ?? 0) + profile.heightIn);
    const wetWallFinish = showerSurroundFinish(surroundPanel?.pelicanCode ?? profile.pelicanCode);
    const wetWallTexture = showerSurroundTexture(wetWallFinish);
    // FRONT side only. A double-sided slab draws its inner face too, and when the
    // camera is outside, that inner face sits behind the valve — so the valve was
    // painted over the wall. The slab is a solid box, so its outward faces already
    // cover every outside angle without rendering the inside.
    const wetWallPanel = new THREE.MeshPhysicalMaterial({
      color: wetWallTexture ? "#ffffff" : wetWallFinish.color,
      map: wetWallTexture,
      roughness: wetWallFinish.roughness,
      metalness: 0,
      clearcoat: wetWallFinish.clearcoat,
      clearcoatRoughness: 0.3,
      side: THREE.FrontSide,
    });
    for (const { mesh, part } of makeShowerWetWallParts(profile, {
      shell: shell,
      metal: showerMetalMaterial(showerFinishFromCode(profile.pelicanCode)),
      panel: wetWallPanel,
    }, {
      thicknessIn: SHOWER_WET_WALL_THICKNESS_IN,
      heightIn: wetWallHeight,
      widthIn: wetWallWidth,
      // The wall has to finish behind the niche's back, or the two faces coincide.
      nicheDepthIn: profile.depthIn,
      // This group is already lifted to the niche's mounting height; the wall is a
      // child of it, so it must cancel that lift or it starts at the niche's
      // bottom instead of the shower floor.
      groupMountHeightIn: furniture.mountHeightIn ?? 0,
    })) {
      add(mesh, part);
    }
    const nicheShell = new THREE.MeshStandardMaterial({ color: "#eeeae4", roughness: 0.42 });
    for (const { mesh, part } of makeShowerNicheParts(profile, {
      // A niche is recessed into the wall it sits in, so it takes the surround's
      // finish rather than a separate white box.
      shell: nicheShell,
      metal: showerMetalMaterial(showerFinishFromCode(profile.pelicanCode)),
    }, { availableDepthIn: nicheDepthForWallThickness(SHOWER_WET_WALL_THICKNESS_IN) })) {
      add(mesh, part);
    }
    // An invisible pick box over the niche's whole envelope.
    //
    // A niche is a shallow open box: its recess is 3-17/32" deep and the shells
    // are only 0.12" thick, so in a perspective view a click almost always falls
    // INSIDE the opening and the ray reaches the wall panel behind it instead of
    // any niche surface. With no hit there is no selection, and with no selection
    // Tom cannot delete it.
    //
    // This box covers width x height x recess depth, sits exactly on the niche, and
    // is `visible = false` so it never draws — but `visible === false` still
    // raycasts, unlike `layers` or `raycast = () => {}`. It carries the same
    // `furnitureUid` the other parts get, so `inspectFurnitureAtPoint` resolves the
    // niche from it.
    // The box follows the niche's real depth. The niche keeps its full recess and
    // is enclosed by a cavity closure, so the selection envelope matching that
    // depth is correct — and it is invisible either way.
    const pickDepth = Math.max(profile.depthIn * INCH, 0.06);
    const pickHeight = Math.max(profile.heightIn * INCH, 0.12);
    const nichePickBox = new THREE.Mesh(
      new THREE.BoxGeometry(profile.widthIn * INCH, pickHeight, pickDepth),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    // The niche body is authored standing on y = 0 with its recess running into
    // +Z from the wall face, so the box is centred half its height up and half its
    // depth forward.
    nichePickBox.position.set(0, pickHeight / 2, pickDepth / 2);
    nichePickBox.name = "shower-niche-pick-box";
    add(nichePickBox, "shower-niche-pick-box");
    // `add` sets cast/receiveShadow; keep the pick box out of the render entirely.
    // `visible = false` still raycasts (unlike turning off `layers`), which is what
    // makes the niche selectable where its thin shells are not.
    nichePickBox.visible = false;
  } else if (profile.kind === "shower-wall") {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, height, Math.max(depth, 0.02)), new THREE.MeshStandardMaterial({ color: "#e7e2dc", roughness: 0.72 }));
    panel.position.y = height / 2;
    add(panel, "shower-wall-panel");
  } else if (profile.kind === "toilet") {
    const toilet = makePelicanToiletGroup(profile);
    for (const child of [...toilet.children]) group.add(child);
  } else if (profile.kind === "bidet") {
    // A bidet is a floor-standing fixture: a pedestal that widens into a shallow
    // oval basin with a continuous rim, a seat-height deck, and a tap. Built as
    // closed volumes that fill the published envelope, so it reads as a bidet
    // rather than a pedestal with a ring floating on it.
    const china = pelicanChinaMaterial(profile.finish === "vitreous-china-matte-black");
    const baseHeight = height * 0.62;
    // 96 segments, matching the toilets: a bidet sits right next to a toilet in
    // the room, so a visibly faceted bidet would undo the china work.
    const pedestal = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, 0.004),
      new THREE.Vector2(width * 0.29, 0.004),
      new THREE.Vector2(width * 0.295, baseHeight * 0.28),
      new THREE.Vector2(width * 0.25, baseHeight * 0.58),
      new THREE.Vector2(width * 0.30, baseHeight * 0.88),
      new THREE.Vector2(width * 0.32, baseHeight),
      new THREE.Vector2(0, baseHeight),
    ], 96), china);
    pedestal.scale.z = Math.max(0.75, (depth * 0.70) / width);
    pedestal.position.y = 0;
    add(pedestal, "bidet-ceramic-base");

    // Basin rim: a shallow oval bowl on the pedestal, filling the plan.
    const basin = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0, baseHeight - 0.02),
      new THREE.Vector2(width * 0.32, baseHeight - 0.01),
      new THREE.Vector2(width * 0.405, height * 0.86),
      new THREE.Vector2(width * 0.42, height * 0.90),
      new THREE.Vector2(width * 0.39, height * 0.95),
      new THREE.Vector2(width * 0.26, height * 0.91),
      new THREE.Vector2(0, height * 0.90),
    ], 96), china);
    basin.scale.z = Math.max(0.8, (depth * 0.86) / width);
    add(basin, "bidet-basin");

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, Math.min(0.045, height * 0.026), 28, 128), china);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(width * 0.96, depth * 0.96, 1);
    rim.position.y = height * 0.98;
    add(rim, "bidet-rim");

    // Tap deck and mixer at the wall end, and a drain in the basin. The tap stays
    // inside the published height so the fixture never overruns its sheet.
    const deck = new THREE.Mesh(new THREE.BoxGeometry(width * 0.28, 0.04, depth * 0.12), china);
    deck.position.set(0, height * 0.96, -depth * 0.38);
    add(deck, "bidet-tap-deck");
    const tap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, Math.max(0.04, height * 0.06), 14), dark);
    tap.position.set(0, height * 0.985, -depth * 0.38);
    add(tap, "bidet-tap");
    const drain = new THREE.Mesh(new THREE.CylinderGeometry(width * 0.035, width * 0.035, 0.012, 20), dark);
    drain.position.set(0, height * 0.925, depth * 0.02);
    add(drain, "bidet-drain");
  } else if (profile.kind === "alcove-tub") {
    // An alcove tub is its own shape, built from Pelican's published sheet for
    // that exact model: a rectangular box with a full-height flat apron, square
    // ends, a flat deck with a tile flange, and a sloped rectangular basin with
    // the drain and overflow on the drain end. See alcoveTubGeometry.ts.
    for (const { mesh, part } of makeAlcoveTubParts(profile, { shell, dark })) {
      add(mesh, part);
    }
  } else if (profile.kind === "freestanding-tub") {
    // The supplier publishes the exterior envelope, drain side, and photos, so
    // the shell reproduces that model's own silhouette: a slipper backrest where
    // the photo shows one, a rounded rectangle where the top view is rectangular,
    // a thin rim, a base flush to the floor, a basin floor, and a real drain and
    // overflow. No room floor can show through, and no wall is left open.
    for (const { mesh, part } of makeFreestandingTubParts(profile, { shell, dark }, {
      slipper: isSlipperTub(profile),
    })) {
      add(mesh, part);
    }
  } else {
    // Any other Pelican bathroom fixture has its own measured mesh above.
  }
  root.add(group);
}

export function addFurniture(
  root: THREE.Group,
  furniture: PlacedFurniture,
  selected = false,
  /** The design's whole furniture list, so a niche can size its wet wall to the panel. */
  designFurniture?: readonly PlacedFurniture[],
) {
  const def = FURNITURE_CATALOG.find((entry) => entry.id === furniture.defId);
  // A saved plan may still list a definition this build no longer has (for
  // example a removed planning-zone row); skip it instead of throwing.
  if (!def) return;
  const bathroomFixture = verifiedPelicanBathroomFixtureProfile(furniture.pelicanCode ?? def.pelicanCode);
  if (bathroomFixture) {
    addPelicanBathroomFixture(root, furniture, bathroomFixture, designFurniture);
    const fixtureGroup = root.children[root.children.length - 1];
    if (selected && fixtureGroup instanceof THREE.Group) {
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(bathroomFixture.widthIn * INCH * 1.06, Math.max(bathroomFixture.heightIn * INCH, 0.24) * 1.04, bathroomFixture.depthIn * INCH * 1.06)),
        new THREE.LineBasicMaterial({ color: "#a87f33", depthTest: false }),
      );
      outline.position.y = Math.max(bathroomFixture.heightIn * INCH, 0.24) / 2;
      outline.renderOrder = 50;
      outline.userData = { bathroomFixtureSelectionOutline: true, furnitureUid: furniture.uid };
      fixtureGroup.add(outline);
    }
    return;
  }
  const size = resolvedFurnitureDimensions(furniture, def)!;
  const width = size.w * INCH;
  const depth = size.d * INCH;
  const transform = furnitureTransform(furniture, def.w, def.d);
  const group = new THREE.Group();
  group.position.set(transform.x, 0, transform.z);
  group.rotation.y = transform.rotation;
  group.userData = { furnitureUid: furniture.uid, furnitureDefId: furniture.defId };
  const material = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.7 });
  if (def.category === "stool") {
    buildModernStool(group, def.id === "stool-bar" ? 30 : 25, width / INCH);
    root.add(group);
    return;
  }
  const height = def.height != null ? def.height * INCH : (def.category === "table" ? 2.5 : 1.5);
  const body = def.shape === "round"
    ? new THREE.Mesh(new THREE.CylinderGeometry(width / 2, width / 2, height, 20), material)
    : new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  body.position.y = height / 2;
  group.add(body);
  root.add(group);
}

/** Modern backless stool: slim round padded seat, four tapered black-metal legs, and a foot ring. Visual only. */
export function buildModernStool(group: THREE.Group, seatHeightIn: number, diameterIn: number) {
  const d = Math.max(12, Math.min(diameterIn, 18));
  const seatMat = new THREE.MeshStandardMaterial({ color: "#d9d4cb", roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: "#26262a", roughness: 0.45, metalness: 0.5 });
  const seat = new THREE.Mesh(new THREE.CylinderGeometry((d / 2) * INCH, (d / 2) * INCH * 0.96, 2 * INCH, 28), seatMat);
  seat.position.y = (seatHeightIn - 1) * INCH;
  const plate = new THREE.Mesh(new THREE.CylinderGeometry((d / 2 - 1) * INCH, (d / 2 - 1) * INCH, 0.4 * INCH, 28), metal);
  plate.position.y = (seatHeightIn - 2.2) * INCH;
  group.add(seat, plate);
  const legLen = seatHeightIn - 2.4;
  const top = (d / 2 - 2.5), bottom = (d / 2 + 1);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.4 * INCH, 0.3 * INCH, legLen * INCH, 10), metal);
    const mx = ((top + bottom) / 2) * Math.cos(a), mz = ((top + bottom) / 2) * Math.sin(a);
    leg.position.set(mx * INCH, (legLen / 2) * INCH, mz * INCH);
    // splay outward toward the floor
    leg.rotation.set(Math.sin(a) * Math.atan((bottom - top) / legLen), 0, -Math.cos(a) * Math.atan((bottom - top) / legLen));
    group.add(leg);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry((d / 2 + 0.2) * INCH, 0.3 * INCH, 8, 28), metal);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = Math.min(11, seatHeightIn * 0.42) * INCH;
  group.add(ring);
  group.userData = { ...group.userData, modernStool: true, visualOnly: true };
}
export function openingTransform(opening: WallOpening, roomOrWidth: RoomData | number, legacyRoomDepth?: number) {
  const room = typeof roomOrWidth === "number" ? null : roomOrWidth;
  const roomWidth = typeof roomOrWidth === "number" ? roomOrWidth : roomOrWidth.width;
  const roomDepth = typeof roomOrWidth === "number" ? Number(legacyRoomDepth) : roomOrWidth.depth;
  const customWall = room?.customWalls?.find((wall) => wall.id === opening.side);
  const start = customWall && room?.vertices?.find((vertex) => vertex.id === customWall.startVertexId);
  const end = customWall && room?.vertices?.find((vertex) => vertex.id === customWall.endVertexId);
  if (customWall && start && end) {
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (length > 0.001) {
      const tangentX = (end.x - start.x) / length;
      const tangentY = (end.y - start.y) / length;
      const centerOffset = Math.max(0, Math.min(length, opening.offset + opening.width / 2));
      const inset = 0.06;
      const side = customWallCabinetSide(room!, customWall.id);
      const leftNormal = { x: -tangentY, y: tangentX };
      const inward = side === "left" ? leftNormal : { x: -leftNormal.x, y: -leftNormal.y };
      return {
        x: start.x + tangentX * centerOffset + inward.x * inset,
        z: start.y + tangentY * centerOffset + inward.y * inset,
        rotation: threeDPlanRotation(polygonWallAngle(customWall, room!.vertices!) + (side === "right" ? Math.PI : 0)),
      };
    }
  }
  const offset = opening.offset + opening.width / 2;
  if (opening.side === "bottom") return { x: offset, z: roomDepth - 0.06, rotation: Math.PI };
  if (opening.side === "left") return { x: 0.06, z: offset, rotation: Math.PI / 2 };
  if (opening.side === "right") return { x: roomWidth - 0.06, z: offset, rotation: -Math.PI / 2 };
  return { x: offset, z: 0.06, rotation: 0 };
}

/** A deterministic daylight view keeps windows visually useful in the planning scene. */
function windowSceneTexture(kind: WindowSceneKind = "daylight"): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 420;
  const context = canvas.getContext("2d");
  if (!context) return null;

  const sky = context.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#f7ead4");
  sky.addColorStop(0.46, "#dbe8e4");
  sky.addColorStop(0.47, "#b9cdbf");
  sky.addColorStop(1, "#8ea08e");
  context.fillStyle = sky;
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (kind === "privacy") {
    context.fillStyle = "rgba(245, 244, 238, 0.9)";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "rgba(175, 180, 177, 0.36)";
    context.lineWidth = 10;
    for (let y = 18; y < canvas.height; y += 34) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(canvas.width, y + 12);
      context.stroke();
    }
  } else if (kind === "suburban") {
    context.fillStyle = "#d9d0bd";
    context.fillRect(0, 300, canvas.width, 120);
    for (const building of [30, 190, 390, 535]) {
      const height = building % 3 === 0 ? 88 : 62;
      context.fillStyle = building % 2 ? "#b9ae9f" : "#c7bda9";
      context.fillRect(building, 300 - height, 105, height);
      context.fillStyle = "#6e7775";
      for (let row = 0; row < 2; row += 1) for (let col = 0; col < 3; col += 1) {
        context.fillRect(building + 15 + col * 28, 320 - height + row * 28, 12, 15);
      }
    }
    context.fillStyle = "#7f8a7e";
    context.fillRect(0, 360, canvas.width, 60);
    context.fillStyle = "#d2c4a7";
    context.fillRect(0, 382, canvas.width, 8);
  }

  context.fillStyle = "rgba(255, 247, 216, 0.9)";
  context.beginPath();
  context.arc(500, 92, 42, 0, Math.PI * 2);
  context.fill();

  const distantHill = (y: number, color: string, height: number) => {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, canvas.height);
    context.lineTo(0, y + 24);
    for (let x = 0; x <= canvas.width; x += 40) {
      context.lineTo(x, y + Math.sin(x / 72) * height + Math.cos(x / 31) * 8);
    }
    context.lineTo(canvas.width, canvas.height);
    context.closePath();
    context.fill();
  };
  distantHill(242, "#8fa89a", 26);
  distantHill(285, "#6f8d74", 34);

  context.fillStyle = "#55735c";
  context.fillRect(0, 340, canvas.width, 80);
  for (const tree of [55, 125, 565, 615]) {
    context.fillStyle = "#4e6b55";
    context.fillRect(tree - 4, 272, 8, 70);
    context.beginPath();
    context.moveTo(tree, 220);
    context.lineTo(tree - 31, 292);
    context.lineTo(tree + 31, 292);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(tree, 245);
    context.lineTo(tree - 38, 316);
    context.lineTo(tree + 38, 316);
    context.closePath();
    context.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData = { windowScene: true, windowSceneKind: kind, planningOnly: true };
  return texture;
}

export function windowPhotoCoverCrop(imageAspect: number, openingAspect: number): { repeatX: number; repeatY: number; offsetX: number; offsetY: number } {
  if (!Number.isFinite(imageAspect) || imageAspect <= 0 || !Number.isFinite(openingAspect) || openingAspect <= 0) {
    return { repeatX: 1, repeatY: 1, offsetX: 0, offsetY: 0 };
  }
  if (imageAspect > openingAspect) {
    const repeatX = openingAspect / imageAspect;
    return { repeatX, repeatY: 1, offsetX: (1 - repeatX) / 2, offsetY: 0 };
  }
  const repeatY = imageAspect / openingAspect;
  return { repeatX: 1, repeatY, offsetX: 0, offsetY: (1 - repeatY) / 2 };
}

function windowPhotoTexture(kind: WindowSceneKind, openingAspect: number): THREE.Texture | null {
  const url = windowSceneAssetUrl(kind);
  if (!url || typeof window === "undefined") return null;
  const texture = new THREE.TextureLoader().load(url, (loaded) => {
    const image = loaded.image as { width?: number; height?: number } | undefined;
    const crop = windowPhotoCoverCrop(Number(image?.width) / Number(image?.height), openingAspect);
    loaded.repeat.set(crop.repeatX, crop.repeatY);
    loaded.offset.set(crop.offsetX, crop.offsetY);
    loaded.needsUpdate = true;
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.center.set(0.5, 0.5);
  texture.userData = { windowScene: true, windowSceneKind: kind, realPhotograph: true, planningOnly: true };
  return texture;
}

export function windowMullionGrid(kind: WindowSceneKind, style: WindowGridStyle = "scene-default"): { columns: number; rows: number } {
  if (style === "none") return { columns: 0, rows: 0 };
  if (style === "1x0") return { columns: 1, rows: 0 };
  if (style === "2x0") return { columns: 2, rows: 0 };
  if (style === "3x0") return { columns: 3, rows: 0 };
  if (style === "0x1") return { columns: 0, rows: 1 };
  if (style === "0x2") return { columns: 0, rows: 2 };
  if (style === "0x3") return { columns: 0, rows: 3 };
  if (style === "1x1") return { columns: 1, rows: 1 };
  if (style === "2x1") return { columns: 2, rows: 1 };
  if (style === "2x2") return { columns: 2, rows: 2 };
  if (style === "3x2") return { columns: 3, rows: 2 };
  if (kind === "woodland") return { columns: 2, rows: 1 };
  if (kind === "coastal") return { columns: 1, rows: 2 };
  if (kind === "garden") return { columns: 1, rows: 0 };
  if (kind === "urban") return { columns: 2, rows: 2 };
  if (kind === "mountain") return { columns: 1, rows: 1 };
  if (kind === "night") return { columns: 2, rows: 1 };
  if (kind === "city-skyline") return { columns: 2, rows: 1 };
  if (kind === "desert") return { columns: 1, rows: 0 };
  if (kind === "snow") return { columns: 2, rows: 1 };
  if (kind === "seasonal-garden") return { columns: 1, rows: 1 };
  if (kind === "autumn-woodland") return { columns: 2, rows: 2 };
  return { columns: 1, rows: 1 };
}

export function addWallOpening(root: THREE.Group, opening: WallOpening, roomOrWidth: RoomData | number, legacyRoomDepth?: number, windowSceneKind: WindowSceneKind = DEFAULT_WINDOW_SCENE_KIND, windowFrameStyle: WindowFrameStyle = "white") {
  const { x, z, rotation } = openingTransform(opening, roomOrWidth, legacyRoomDepth);
  const group = new THREE.Group();
  group.position.set(x * INCH, (opening.sill + opening.height / 2) * INCH, z * INCH);
  group.rotation.y = rotation;
  group.userData = { openingUid: opening.uid, kind: opening.kind, label: opening.label };
  const width = opening.width * INCH;
  const height = opening.height * INCH;
  const isDoor = opening.kind === "door";
  const appearance = doorOpeningAppearance(opening);
  const isBifold = opening.kind === "door" && opening.doorStyle === "bifold";
  const effectiveWindowSceneKind = opening.windowSceneKind ?? windowSceneKind;
  const effectiveWindowFrameStyle = opening.windowFrameStyle ?? windowFrameStyle;
  const effectiveWindowConstructionStyle = opening.windowConstructionStyle ?? "picture";
  const effectiveWindowGridStyle = opening.windowGridStyle ?? "scene-default";
  const trimMaterial = new THREE.MeshStandardMaterial({ color: windowFrameColor(effectiveWindowFrameStyle), roughness: effectiveWindowFrameStyle === "wood" ? 0.62 : 0.5, metalness: effectiveWindowFrameStyle === "black" ? 0.08 : 0 });
  const isWindow = opening.kind === "window";
  // openingTransform places the group 0.06 inches into the room. Window trim
  // is measured from the finished wall face behind that inset.
  const windowWallFaceZ = -0.06 * INCH;
  const windowTrimProjection = 0.5 * INCH;
  const windowSashDepth = 1.5 * INCH;
  const windowSashRoomFace = windowWallFaceZ - 0.25 * INCH;
  const windowSashCenter = windowSashRoomFace - windowSashDepth / 2;
  // The exterior view card sits at the back of the sash recess: behind the glass
  // from the kitchen, and still outside the room so it never blocks the interior
  // when the camera looks in through the opening from outdoors.
  const windowSceneBackdropCenter = windowSashRoomFace - windowSashDepth - 0.006;
  const openingDepth = isWindow ? windowTrimProjection : 0.12;
  const trimCenterZ = isWindow ? windowWallFaceZ + windowTrimProjection / 2 : openingDepth / 2;
  const trimWidth = Math.min(0.12, Math.max(0.055, width * 0.075));
  const backingMaterial = isDoor ? new THREE.MeshStandardMaterial({ color: appearance.color, roughness: 0.5, transparent: true, opacity: 0, depthWrite: false }) : trimMaterial;
  const backingDepth = isWindow ? 0.04 : 0.07;
  // A window is a real hole through the wall (threeDMiteredRoomWallGeometry
  // cuts it). Any cap here would be an opaque panel behind the glass, so only
  // doors and cased openings keep the planning backing.
  if (!isWindow) {
    const backing = new THREE.Mesh(new THREE.BoxGeometry(width + trimWidth * 2, height + trimWidth * 2, backingDepth), backingMaterial);
    // The cap used to sit on the room side of the recessed sash, so the exterior
    // scene rendered behind a solid trim-colored panel.
    backing.position.z = 0;
    backing.userData = { architecturalOpeningBacking: true };
    // A reach-in bi-fold is a room aperture, not a blank white wall behind its leaves.
    if (!isBifold) group.add(backing);
  }
  const trimPieces = [
    [width + trimWidth * 2, trimWidth, 0, height / 2 + trimWidth / 2],
    [width + trimWidth * 2, trimWidth, 0, -height / 2 - trimWidth / 2],
    [trimWidth, height, -width / 2 - trimWidth / 2, 0],
    [trimWidth, height, width / 2 + trimWidth / 2, 0],
  ] as const;
  for (const [pieceWidth, pieceHeight, pieceX, pieceY] of trimPieces) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(pieceWidth, pieceHeight, openingDepth), trimMaterial);
    trim.position.set(pieceX, pieceY, trimCenterZ);
    trim.userData = { architecturalOpeningTrim: true, openingKind: opening.kind };
    group.add(trim);
  }
  if (isBifold) {
    // Generic room-door reference only: four leaves across the nominal opening.
    // This is not a MasterTrac SKU, hinge/swing specification, or rough-opening cut list.
    const leafWidth = (width - 0.08) / 4;
    const leafMaterial = new THREE.MeshStandardMaterial({ color: appearance.color, roughness: 0.6, transparent: true, opacity: appearance.opacity, depthWrite: false });
    for (let index = 0; index < 4; index += 1) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafWidth - 0.012, height - 0.08, 0.055), leafMaterial);
      leaf.position.set(-width / 2 + 0.04 + leafWidth * (index + 0.5), 0, 0.02);
      leaf.userData = { architecturalBifoldLeaf: index + 1 };
      group.add(leaf);
  }
  } else {
  // The exterior view is a card at the back of the recess, not a pane in the
  // sash plane. It faces the room only: a camera outdoors looks straight past
  // it and sees the kitchen through the wall opening. Both the view and the
  // glass are behind the trim, so the opening reads as a real hole.
  const windowTexture = isWindow ? (windowPhotoTexture(effectiveWindowSceneKind, width / height) ?? windowSceneTexture(effectiveWindowSceneKind)) : null;
  const paneMaterial = isWindow
    ? (windowTexture
      ? new THREE.MeshBasicMaterial({ map: windowTexture, side: THREE.FrontSide, depthWrite: true })
      // No photo could be built (offscreen render). Stay invisible rather than
      // dropping an opaque panel into the opening.
      : new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.FrontSide }))
    : new THREE.MeshStandardMaterial({ color: isDoor ? appearance.color : "#4a3528", roughness: 0.28, metalness: 0, ...(isDoor ? { transparent: true, opacity: appearance.opacity, depthWrite: false } : {}) });
  const paneGeometry = isWindow
    ? new THREE.PlaneGeometry(width - 0.08, height - 0.08)
    : new THREE.BoxGeometry(width - 0.08, height - 0.08, 0.08);
  const pane = new THREE.Mesh(paneGeometry, paneMaterial);
  pane.position.z = isWindow ? windowSceneBackdropCenter : 0.01;
  if (isWindow) pane.userData = { windowScenePlane: true, windowSceneKind: effectiveWindowSceneKind };
  if (isDoor) pane.userData = { architecturalDoorSlab: true, planningOpacity: appearance.opacity };
  group.add(pane);
  if (isWindow) {
    const muntin = new THREE.MeshStandardMaterial({ color: windowFrameColor(effectiveWindowFrameStyle), roughness: effectiveWindowFrameStyle === "wood" ? 0.62 : 0.45, metalness: effectiveWindowFrameStyle === "black" ? 0.08 : 0 });
    const grid = windowMullionGrid(effectiveWindowSceneKind, effectiveWindowGridStyle);
    const constructionGrid = windowConstructionGrid(effectiveWindowConstructionStyle);
    const resolvedGrid = { columns: Math.max(grid.columns, constructionGrid.columns), rows: Math.max(grid.rows, constructionGrid.rows) };
    const mullions: THREE.Mesh[] = [];
    for (let column = 1; column <= resolvedGrid.columns; column += 1) {
      const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.035, height - 0.05, 0.04), muntin);
      vertical.position.set(-width / 2 + (width * column) / (resolvedGrid.columns + 1), 0, windowSashCenter);
      vertical.userData = { windowMuntin: "vertical", windowMuntinIndex: column };
      mullions.push(vertical);
    }
    for (let row = 1; row <= resolvedGrid.rows; row += 1) {
      const horizontal = new THREE.Mesh(new THREE.BoxGeometry(width - 0.05, 0.035, 0.04), muntin);
      horizontal.position.set(0, -height / 2 + (height * row) / (resolvedGrid.rows + 1), windowSashCenter);
      horizontal.userData = { windowMuntin: "horizontal", windowMuntinIndex: row };
      mullions.push(horizontal);
    }
    // Clear glass, not a lit panel: a thin physical pane with very low opacity
    // that writes no depth, so the exterior view and the cabinetry behind it stay
    // visible from either side. Alpha blending is deliberate — a transmission
    // pass would need its own render target and can hide what is behind the pane
    // on mobile GPUs. The pane is double-sided because the camera sees it through
    // the wall opening from outdoors as well as from the kitchen.
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.08, height - 0.08, 0.018),
      new THREE.MeshPhysicalMaterial({
        color: "#eaf7f9",
        transparent: true,
        opacity: 0.12,
        ior: 1.46,
        thickness: 0.02,
        roughness: 0.08,
        metalness: 0,
        envMapIntensity: 1.05,
        clearcoat: 0.35,
        clearcoatRoughness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    glass.position.z = windowSashCenter;
    glass.renderOrder = THREE_D_WINDOW_GLASS_RENDER_ORDER;
    glass.userData = { windowGlassReflection: true, windowSceneKind: effectiveWindowSceneKind, windowConstructionStyle: effectiveWindowConstructionStyle, windowGridStyle: effectiveWindowGridStyle, realPhotograph: Boolean(windowSceneAssetUrl(effectiveWindowSceneKind)), transparentWindowGlass: true };
    const reflection = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.08, width * 0.16), height * 0.88),
      new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.075, depthWrite: false, side: THREE.DoubleSide }),
    );
    reflection.position.set(-width * 0.22, height * 0.02, windowSashCenter + 0.012);
    reflection.rotation.z = -0.28;
    reflection.renderOrder = THREE_D_WINDOW_GLASS_RENDER_ORDER + 1;
    reflection.userData = { windowGlassHighlight: true, windowSceneKind: effectiveWindowSceneKind };
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + trimWidth * 2.7, trimWidth * 1.5, windowTrimProjection), trimMaterial);
    sill.position.set(0, -height / 2 - trimWidth * 0.85, trimCenterZ);
    sill.userData = { architecturalWindowSill: true };
    group.add(...mullions, glass, reflection, sill);
  } else {
    const doorPanelMaterial = new THREE.MeshStandardMaterial({ color: isDoor ? appearance.color : "#6f503b", roughness: 0.54, ...(isDoor ? { transparent: true, opacity: appearance.opacity * 0.6, depthWrite: false } : {}) });
    const upperPanel = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, height * 0.26, 0.035), doorPanelMaterial);
    const lowerPanel = new THREE.Mesh(new THREE.BoxGeometry(width * 0.68, height * 0.43, 0.035), doorPanelMaterial);
    upperPanel.position.set(0, height * 0.19, 0.065);
    lowerPanel.position.set(0, -height * 0.2, 0.065);
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), new THREE.MeshStandardMaterial({ color: "#c7b287", roughness: 0.28, metalness: 0.6 }));
    handle.position.set(width * 0.36, 0, 0.1);
    upperPanel.userData = { architecturalDoorPanel: "upper" };
    lowerPanel.userData = { architecturalDoorPanel: "lower" };
    handle.userData = { architecturalDoorHandle: true };
    group.add(upperPanel, lowerPanel, handle);
  }
  }
  if (isDoor && !isBifold) {
    const swing = roomDoorSwing(opening);
    const hingeX = swing.hinge === "left" ? -width / 2 : width / 2;
    const pivot = new THREE.Group();
    pivot.position.x = hingeX;
    pivot.rotation.y = -swing.sign * swing.angle * Math.PI / 180;
    pivot.userData = { architecturalDoorLeafPivot: true, openAngle: swing.angle, hinge: swing.hinge };
    for (const mesh of [...group.children]) {
      if (!mesh.userData.architecturalDoorSlab && !mesh.userData.architecturalDoorPanel && !mesh.userData.architecturalDoorHandle) continue;
      if (mesh.userData.architecturalDoorHandle) mesh.position.x = swing.sign * width * 0.36;
      mesh.position.x -= hingeX;
      pivot.add(mesh);
    }
    group.add(pivot);
  }
  root.add(group);
}

export function compactWallCodeDimensions(cabinet: Pick<PlacedCabinet, "masterCode" | "placement">) {
  if (cabinet.placement !== "wall") return null;
  // Compact wall codes are width-first: W3024 means 30" wide by 24" high.
  // Some imported catalog rows carried these values transposed, so the code is
  // authoritative for the W[width][height] family in the 3D scene.
  const match = (cabinet.masterCode ?? "").toUpperCase().match(/^W-?(\d{2})-?(\d{2})(?:[A-Z]+)?$/);
  if (!match) return null;
  const width = Number(match[1]);
  const height = Number(match[2]);
  return width >= 9 && height >= 9 ? { width, height } : null;
}

export function existingCabinetSku(cabinet: PlacedCabinet, room?: RoomData, peers: readonly PlacedCabinet[] = []): SceneSku {
  // The shared saved-placement contract owns every corner family. The 3D
  // renderer receives its classification rather than re-inferring the shape.
  const sharedCornerKind = placedCornerGeometryKind(cabinet);
  const footprint = sharedCornerKind !== "standard" ? normalizedThreeDFootprint(cabinet) : null;
  const cornerBody = threeDCornerBodyDimensions(cabinet);
  const applianceCode = `${cabinet.masterCode ?? ""}`.toLowerCase().replace(/[^a-z0-9]/g, "");
  // A code prefix that names an appliance family. A RANGE BASE (RB…) is a base
  // cabinet, never an appliance, so its "range" substring does not opt it in.
  const inferredAppliancePlacement = /^(?:fridge|range|hood|dw|wine|mw-)/i.test(cabinet.masterCode ?? "")
    && !/^RB-?\d*DB/i.test((cabinet.masterCode ?? "").toUpperCase());
  // Tall UOC / oven-pantry cabinets contain an oven but are not appliances.
  // Keep their configured tall enclosure in the oven-cabinet renderer. Sending
  // them through the appliance path turns the full cabinet into a freestanding
  // oven shape and causes the visible distorted tower regression.
  const isOvenTowerCabinet = cabinet.placement === "tall"
    && /\b(?:oven\s+(?:cabinet|tower|pantry)|universal\s+oven\s+cabinet)\b/i.test(`${cabinet.masterCode ?? ""} ${cabinet.description ?? ""}`);
  const placementType = cabinet.placement === "appliance" || (!isOvenTowerCabinet && (inferredAppliancePlacement || isRangeOrOven(cabinet.masterCode, cabinet.description)))
    ? "appliance"
    : cabinet.placement;
  const appliance = placementType === "appliance"
    ? APPLIANCES.find((item) => {
      const definition = item as typeof item & { id?: string; code?: string };
      const key = `${definition.masterCode ?? definition.id ?? definition.code ?? definition.key ?? ""}`.toLowerCase().replace(/[^a-z0-9]/g, "");
      return key === applianceCode;
    })
    : undefined;
  const codeDimensions = compactWallCodeDimensions(cabinet);
  const turnedSideways = placementType === "wall" && cabinet.turnedSideways === true && Number(cabinet.width) > 0 && Number(cabinet.height) > 0;
  const openShelfHand = room
    ? (wallOpenShelfExposedHand(cabinet, room, peers) ?? curvedOpenShelfExposedHand(cabinet, room, peers))
    : null;
  return {
    placementUid: cabinet.uid,
    distributorSkuId: -(Math.abs(cabinet.cabinetId) || 1),
    cabinetId: cabinet.cabinetId,
    masterCode: cabinet.masterCode,
    description: cabinet.description,
    category: cabinet.category ?? null,
    masterTracShelfCut: cabinet.masterTracShelfCut,
    subCategory: cabinet.subCategory ?? null,
    applianceRole: cabinet.applianceRole ?? null,
    applianceProductId: cabinet.applianceProductId ?? null,
    applianceCatalogCode: cabinet.applianceCatalogCode ?? null,
    applianceCatalogName: cabinet.applianceCatalogName ?? null,
    applianceCatalogPrice: cabinet.applianceCatalogPrice ?? null,
    rangeTopImageUrl: cabinet.rangeTopImageUrl ?? null,
    rangeTopFinish: cabinet.rangeTopFinish ?? null,
    constructionMethod: cabinet.constructionMethod ?? null,
    placementType,
    // The placed record is primary. Older appliance records can lack one of
    // these dimensions, in which case use the same APPLIANCES definition that
    // created the 2D placement—never the generic 24/12-inch cabinet defaults.
    // A turned bridge's placed record is the turned box (36 x 18); the scene
    // draws the upright catalog box (18 x 36) and turns it.
    ...(turnedSideways ? { turnedSideways: true } : {}),
    width: turnedSideways ? cabinet.height : cornerBody?.width ?? footprint?.w ?? codeDimensions?.width ?? cabinet.width ?? appliance?.width,
    height: turnedSideways ? cabinet.width : codeDimensions?.height ?? cabinet.height ?? appliance?.elevHeight ?? (placementType === "wall" ? STD.WALL_HEIGHT : placementType === "tall" ? STD.TALL_HEIGHT : STD.BASE_HEIGHT),
    depth: cornerBody?.depth ?? footprint?.d ?? cabinet.depth ?? appliance?.depth,
    numberOfDoors: cabinet.numberOfDoors ?? null,
    numberOfDrawers: cabinet.numberOfDrawers ?? null,
	    fixedShelfCount: cabinet.fixedShelfCount ?? cabinet.numberOfFixedShelves ?? null,
	    adjustableShelfCount: glassDoorShelfCount(cabinet) || cabinet.adjustableShelfCount || null,
	    glassDoor: isGlassDoorCabinet(cabinet),
    doorOrientation: cabinet.doorOrientation ?? null,
	    swing: resolveSwing(cabinet),
	    angleEndHand: cabinet.angleEndHand === "left" ? "left" : null,
    openShelfExposedHand: openShelfHand,
    handleSide: cabinet.handleSide === "left" || cabinet.handleSide === "right" ? cabinet.handleSide : null,
    mountBottom: cabinet.mountBottom ?? null,
    hardwarePosition: resolveCabinetHardwarePosition(cabinet),
    openingType: resolvedMicrowaveBaseOpeningType(cabinet) ?? cabinet.openingType ?? null,
    openingWidth: cabinet.openingWidth ?? null,
    openingHeight: cabinet.openingHeight ?? null,
    doorHeight: cabinet.doorHeight ?? null,
    drawerHeight: cabinet.drawerHeight ?? null,
    drawerLayout: cabinet.drawerLayout ?? null,
    layoutSpec: cabinet.layoutSpec ?? null,
    ovenType: cabinet.ovenType ?? null,
    sourceOvenDrawerLayout: cabinet.sourceOvenDrawerLayout ?? null,
    graphicType: normalizedWallAngleEndGraphic(cabinet.customProfile) ?? cabinet.customProfile ?? null,
    customProfile: normalizedWallAngleEndGraphic(cabinet.customProfile) ?? cabinet.customProfile ?? null,
    facePattern: cabinet.facePattern ?? null,
    cornerType: sharedCornerKind === "diagonal" ? "diagonal" : sharedCornerKind === "l-shape" || sharedCornerKind === "corner-drawer" ? "l-shape" : cabinet.cornerType ?? null,
    cornerGeometryKind: sharedCornerKind,
    catalogImageUrl: cabinet.catalogImageUrl ?? appliance?.catalogImageUrl ?? null,
    applianceFinish: cabinet.applianceFinish ?? null,
    decorativeEnd: cabinet.decorativeEnd ?? "none",
	    fillerPieceGroupId: cabinet.fillerPieceGroupId ?? null,
	    fillerTotalWidth: cabinet.fillerTotalWidth ?? null,
	    fillerPlacementMode: cabinet.fillerPlacementMode ?? null,
	    fillerMatchesFullOwnerEnvelope: cabinet.fillerMatchesFullOwnerEnvelope ?? null,
	    fillerMiterAngle: cabinet.fillerMiterAngle ?? null,
	    fillerMiteredEnd: cabinet.fillerMiteredEnd ?? null,
	    fillerTransitionKind: cabinet.fillerTransitionKind ?? null,
	    fillerTransitionPiece: cabinet.fillerTransitionPiece ?? null,
	    fillerTransitionNeighborUid: cabinet.fillerTransitionNeighborUid ?? null,
	    fillerTransitionRearWidthIn: cabinet.fillerTransitionRearWidthIn ?? null,
	    fillerTransitionFrontWidthIn: cabinet.fillerTransitionFrontWidthIn ?? null,
	    fillerTransitionStockWidthIn: cabinet.fillerTransitionStockWidthIn ?? null,
	    fillerIndependentCabinetSupport: cabinet.fillerIndependentCabinetSupport ?? null,
		    countertopRearExtensionIn: room ? blindCornerRearCountertopExtensionIn(cabinet, room) : 0,
	    islandFace: cabinet.islandFace ?? null,
	    islandCounterHeightWallCabinet: cabinet.islandCounterHeightWallCabinet ?? null,
	    islandWallCabinetBaseTreatment: cabinet.islandWallCabinetBaseTreatment ?? null,
	    waterfallLeft: cabinet.waterfallLeft ?? null,
	    waterfallRight: cabinet.waterfallRight ?? null,
	  };
}

export function threeDSceneInputDiagnostics(
  placed: PlacedCabinet[],
  doorSampleUrl: string | null | undefined,
  roomSceneReferenceUrl?: string | null,
) {
  const mapped = placed.map((cabinet) => existingCabinetSku(cabinet));
  return {
    cabinetCount: mapped.length,
    doorSampleUrl: doorSampleUrl ?? null,
    roomSceneReferenceUrl: roomSceneReferenceUrl ?? null,
    roomSceneRenderedAsGeometry: false,
    ovenTowerCount: mapped.filter((item) => Boolean(item.ovenType) || /(?:^|[-_])(UOC|OC|OVEN)|oven cabinet/i.test(`${item.masterCode} ${item.description ?? ""}`)).length,
    measuredDrawerCabinetCount: mapped.filter((item) => item.drawerLayout != null || item.drawerHeight != null).length,
    specialtyCabinetCount: mapped.filter((item) => item.graphicType != null || item.facePattern != null || item.cornerType != null).length,
    mapped,
  };
}

/**
 * Rendering-only compatibility repair for legacy saved refrigerator cap
 * fillers. The source plan stays untouched; this returns the exact same
 * verified filler envelope used by the regular Designer restore path.
 *
 * A saved design written before the front-face rule can still carry a board cut
 * against a refrigerator end panel. That board rendered as a white horizontal
 * strip across the panel's outside face, so it is dropped from the RENDER only —
 * the saved plan is never rewritten here.
 */
export function threeDRenderPlacements(placed: PlacedCabinet[], room: RoomData, openings: readonly WallOpening[] = []): PlacedCabinet[] {
  const normalized = normalizeInstalledFillersToAdjacentCabinets(placed, room);
  return removeIllegalFillers({ placed: normalized, room, openings }).placed;
}

export type ThreeDDesignParityInput = Pick<Props,
  "roomOverride" | "placed" | "openings" | "sinks" | "potFillers" | "island" | "furniture" | "ponyWalls"
  | "catalogDoorSampleUrl" | "catalogFinishOverride" | "catalogFinishName"
  | "catalogCountertopName" | "catalogCountertopColor" | "initialPresentation"
>;

/**
 * A single auditable representation of the 2D entities and shared transforms
 * consumed by the deterministic 3D renderer. Raw source records are retained
 * beside their renderer inputs so that fields cannot silently disappear during
 * saved-design hydration or future geometry refactors.
 */
export function threeDDesignParitySnapshot({
  roomOverride,
  placed = [],
  openings = [],
  sinks = [],
  potFillers = [],
  island = null,
  furniture = [],
  ponyWalls = [],
  catalogDoorSampleUrl,
  catalogFinishOverride,
  catalogFinishName,
  catalogCountertopName,
  catalogCountertopColor,
  initialPresentation,
}: ThreeDDesignParityInput) {
  const room = roomOverride ?? { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
  return {
    room: { width: room.width, depth: room.depth, ceilingHeight: room.ceilingHeight },
    materials: {
      doorSampleUrl: catalogDoorSampleUrl ?? null,
      cabinetColor: catalogFinishOverride ?? null,
      cabinetName: catalogFinishName ?? null,
      countertopName: catalogCountertopName ?? null,
      countertopColor: catalogCountertopColor ?? null,
      presentation: initialPresentation ?? null,
    },
    cabinets: placed.map((source) => ({
      source,
      footprint: normalizedThreeDFootprint(source),
      transform: existingCabinetTransform(source, room),
      sku: existingCabinetSku(source, room),
      countertopSupported: shouldRenderCountertopOverSceneItem(source),
    })),
	    openings: openings.map((source) => ({ source, transform: openingTransform(source, room) })),
    sinks: sinks.map((source) => ({ source, transform: sinkFixtureTransform(source) })),
    potFillers: potFillers.map((source) => {
      const range = potFillerMountedRange(source, placed, room, island);
      return { source, rangeUid: range?.uid ?? null, transform: range ? potFillerWallMountTransform(source, range, room) : null };
    }),
    island: island ? { source: island, transform: islandZoneTransform(island) } : null,
    furniture: furniture.map((source) => {
      const definition = FURNITURE_CATALOG.find((entry) => entry.id === source.defId) ?? null;
      return {
        source,
        definition,
        transform: definition ? furnitureTransform(source, definition.w, definition.d) : null,
      };
    }),
    ponyWalls: ponyWalls.map((source) => ({ source, transform: ponyWallTransform(source, room) })),
  };
}

/**
 * Stable geometry-only signature for the exact saved Designer plan. Visual
 * material inputs are intentionally excluded: changing a door sample, surface
 * image, PBR profile, exposure, or quality tier must never move or substitute
 * any designed object.
 */
export function threeDExactPlanGeometryLock(input: ThreeDDesignParityInput) {
  const snapshot = threeDDesignParitySnapshot(input);
  return JSON.stringify({
    room: snapshot.room,
    cabinets: snapshot.cabinets.map(({ source, footprint, transform, sku, countertopSupported }) => ({
      uid: source.uid,
      cabinetId: source.cabinetId,
      masterCode: source.masterCode,
      footprint,
      transform,
      dimensions: { width: sku.width, depth: sku.depth, height: sku.height, mountBottom: sku.mountBottom },
      countertopSupported,
    })),
    openings: snapshot.openings.map(({ source, transform }) => ({ uid: source.uid, kind: source.kind, transform })),
    sinks: snapshot.sinks.map(({ source, transform }) => ({ uid: source.uid, type: source.type, transform })),
    potFillers: snapshot.potFillers.map(({ source, rangeUid, transform }) => ({ uid: source.uid, rangeUid, mountingWallId: source.mountingWallId, pelicanProductId: source.pelicanProductId, transform })),
    island: snapshot.island,
    furniture: snapshot.furniture,
    ponyWalls: snapshot.ponyWalls,
  });
}

/** Stable signature of the exact 2D inputs that must create a fresh WebGL scene. */
export function threeDSceneRevisionKey(
  room: RoomData,
  placed: PlacedCabinet[],
  openings: WallOpening[],
  sinks: SinkFixture[],
  island: { x: number; y: number; width: number; depth: number } | null,
  furniture: PlacedFurniture[],
  ponyWalls: PonyWall[],
  doorSampleUrl: string | null | undefined,
  countertopMaterialKey?: string | null,
  catalogFinishColor?: string | null,
  potFillers: PotFillerFixture[] = [],
) {
  return JSON.stringify({ parity: threeDDesignParitySnapshot({
    roomOverride: room,
    placed,
    openings,
    sinks,
    potFillers,
    island,
    furniture,
    ponyWalls,
    catalogDoorSampleUrl: doorSampleUrl,
    catalogCountertopColor: countertopMaterialKey,
    catalogFinishOverride: catalogFinishColor,
  }), countertopMaterialKey: countertopMaterialKey ?? null });
}

export function threeDPlanSyncText({
  placed,
  openings,
  sinks,
  potFillers,
  island,
  furniture,
  ponyWalls,
}: Pick<Props, "placed" | "openings" | "sinks" | "potFillers" | "island" | "furniture" | "ponyWalls">) {
  const potFillerStatus = (potFillers?.length ?? 0) > 0 ? ` · ${potFillers!.length} pot fillers` : "";
  return `Plan sync: ${placed?.length ?? 0} cabinet items · ${openings?.length ?? 0} openings · ${sinks?.length ?? 0} sinks${potFillerStatus} · ${island ? 1 : 0} island · ${furniture?.length ?? 0} furniture · ${ponyWalls?.length ?? 0} pony walls`;
}

export function hasPersistedTwoDScene({
  placed,
  openings,
  sinks,
  potFillers,
  island,
  furniture,
  ponyWalls,
}: Pick<Props, "placed" | "openings" | "sinks" | "potFillers" | "island" | "furniture" | "ponyWalls">) {
  return Boolean(
    (placed?.length ?? 0) ||
    (openings?.length ?? 0) ||
    (sinks?.length ?? 0) ||
    (potFillers?.length ?? 0) ||
    island ||
    (furniture?.length ?? 0) ||
    (ponyWalls?.length ?? 0),
  );
}

export function threeDUsesAuthoritativePlanScene(
  roomOverride: RoomData | undefined,
  input: Pick<Props, "placed" | "openings" | "sinks" | "potFillers" | "island" | "furniture" | "ponyWalls">,
) {
  return Boolean(roomOverride) || hasPersistedTwoDScene(input);
}

export function rangeHoodSceneStatus(placed: PlacedCabinet[]) {
  const ranges = placed.filter((item) => /^RANGE-/.test(item.masterCode));
  const hasRange = ranges.length > 0;
  const hasRangeHood = placed.some((item) => /^HOOD-/.test(item.masterCode));
  const hasOverRangeMicrowave = placed.some((item) => {
    const source = `${item.masterCode ?? ""} ${item.description ?? ""}`.toLowerCase();
    const explicitlyOverRange = /over[-\s]?range\s+microwave|microwave\s+over[-\s]?range|\botr\b/.test(source);
    const isStandardOtrSku = /^mw[-_]?30\b/i.test(item.masterCode ?? "");
    return explicitlyOverRange || isStandardOtrSku;
  }) || ranges.some((range) => placed.some((item) => isMicrowaveOverRangePair(range, item)));
  return { hasRange, hasRangeHood, hasOverRangeMicrowave, needs2DPlacement: hasRange && !hasRangeHood && !hasOverRangeMicrowave };
}

/**
 * Auditable visibility inputs for the objects that can disappear in a dense
 * room render. The mesh builders consume these same placement and support
 * contracts, so a regression catches a missing hood, shifted tall appliance,
 * or unsupported counter run before a visual review is needed.
 */
export function threeDSceneVisibilityContract(placed: PlacedCabinet[], room: RoomData) {
  const hood = placed.find((item) => /^HOOD-/.test(item.masterCode)) ?? null;
  const tall = placed.filter((item) => item.placement === "tall" || /^(FRIDGE|WR|REP)/.test(item.masterCode));
  return {
    hood: hood
      ? {
        masterCode: hood.masterCode,
        transform: existingCabinetTransform(hood, room),
        geometry: rangeHoodGeometry(hood.width ?? 30, hood.depth ?? 18, hood.height ?? 18),
      }
      : null,
    tall: tall.map((item) => ({ masterCode: item.masterCode, transform: existingCabinetTransform(item, room) })),
    countertopSupport: placed
      .filter((item) => shouldRenderCountertopOverSceneItem(item))
      .map((item) => item.masterCode),
  };
}

export function resolvedThreeDCountertopFinish(
  initialPresentation: InteractiveRoomPresentation | undefined,
  catalogCountertopColor: string | null | undefined,
  scene: InteractiveRoomScene,
) {
  return initialPresentation?.countertopFinish
    ?? catalogCountertopColor
    ?? scene.materials?.defaults.countertop
    ?? "#e9e7e2";
}

export function threeDPresentationEmissionKey(cabinetFinish: string, countertopFinish: string) {
  return `${cabinetFinish}::${countertopFinish}`;
}

export function shouldEmitThreeDPresentation(previousKey: string | null, cabinetFinish: string, countertopFinish: string) {
  return previousKey !== threeDPresentationEmissionKey(cabinetFinish, countertopFinish);
}

export function resolvedThreeDWallHeights(room: RoomData | undefined, fallbackHeight: number): Record<WallSide, number> {
  const fallback = constrainedThreeDWallHeight(room?.ceilingHeight ?? fallbackHeight, fallbackHeight);
  return THREE_D_WALL_SIDES.reduce((heights, side) => {
    const selected = room?.wallCeilings?.[side]?.high;
    heights[side] = constrainedThreeDWallHeight(selected ?? fallback, fallback);
    return heights;
  }, {} as Record<WallSide, number>);
}

export function sameThreeDWallHeights(left: Record<WallSide, number>, right: Record<WallSide, number>): boolean {
  return THREE_D_WALL_SIDES.every((side) => left[side] === right[side]);
}

/** Changes one wall only; all other independent room-wall heights remain intact. */
export function updatedThreeDWallHeights(current: Record<WallSide, number>, side: WallSide, nextHeight: number): Record<WallSide, number> {
  return { ...current, [side]: nextHeight };
}

/** Resolves a rectangular or polygon room edge to the familiar Back, Left, Right, or Front control. */
export function threeDWallSideForEdge(start: { x: number; y: number }, end: { x: number; y: number }, room: Pick<RoomData, "width" | "depth">): WallSide {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  // room dimensions are persisted in inches, while the rendered polygon is in
  // Three.js feet. Compare like-for-like so the front and right edges do not
  // collapse into the back and left controls on every room.
  const renderedWidth = room.width * INCH;
  const renderedDepth = room.depth * INCH;
  // roomPolygon inverts plan Y for Three.js (front becomes negative Z), so
  // restore that sign before choosing between Back/top and Front/bottom.
  const renderedPlanY = -midY;
  if (Math.abs(dx) >= Math.abs(dy)) return renderedPlanY <= renderedDepth / 2 ? "top" : "bottom";
  return midX <= renderedWidth / 2 ? "left" : "right";
}

/** A rectangular room polygon is emitted clockwise as Back, Right, Front, Left. */
export function threeDWallSideForPolygonEdge(index: number, edgeCount: number, start: { x: number; y: number }, end: { x: number; y: number }, room: Pick<RoomData, "width" | "depth">): WallSide {
  if (edgeCount === 4) return (["top", "right", "bottom", "left"] as const)[index % 4];
  return threeDWallSideForEdge(start, end, room);
}

/**
 * Upper cabinets require a normal 96-inch room wall behind them, even when an
 * individual upper happens to end below that height. The preview never silently
 * changes a user-selected wall value; it uses this contract to surface a clear
 * warning instead.
 */
export function threeDUpperCabinetWallMinimums(placed: PlacedCabinet[], room: RoomData): Partial<Record<WallSide, number>> {
  const physicalToSide: Record<ThreeDPlacedWall, WallSide> = { back: "top", right: "right", front: "bottom", left: "left" };
  return placed.reduce((minimums, cabinet) => {
    if (cabinet.placement !== "wall") return minimums;
    const physicalWall = threeDPlacedWall(cabinet, room);
    if (!physicalWall) return minimums;
    const side = physicalToSide[physicalWall];
    const elevation = elevationBox(cabinet, room);
    const resolvedTop = elevation.bottom + elevation.height;
    const cabinetTop = Number.isFinite(resolvedTop) ? resolvedTop : 0;
    minimums[side] = Math.max(minimums[side] ?? 0, 96, cabinetTop);
    return minimums;
  }, {} as Partial<Record<WallSide, number>>);
}

type ThreeDViewerNavigationActions = {
  onZoom: (direction: "in" | "out") => void;
  onReset: () => void;
  onShare: () => void | Promise<void>;
  onPhotoRender?: () => void;
  onPan: (direction: "up" | "down" | "left" | "right") => void;
};

/**
 * The navigation half of the one floating column on the right edge of the
 * drawing surface.
 *
 * Every control is the same square button in one vertical run, and the PAN pad
 * is the last child, so it sits at the bottom of the canvas with everything else
 * stacked above it. Three optional slots let the caller put its own controls in
 * the same column — `leading` above the zoom pair, `quickActions` after it, and
 * `trailing` just above the PAN pad — and because every slot renders the same
 * `FloatingColumnButton`, none of them can drift out to the side the way the old
 * separate rails did.
 *
 * The wrapper is `display: contents`: it keeps the stable test id without adding
 * a second flex container inside the column.
 */
export function ThreeDViewerNavigationControls({
  onZoom,
  onReset,
  onShare,
  onPhotoRender,
  onPan,
  testId = "three-d-viewer-navigation",
  hidePan = false,
  leading,
  quickActions,
  trailing,
}: ThreeDViewerNavigationActions & {
  testId?: string;
  hidePan?: boolean;
  /** Controls that belong at the top of the column, above the zoom pair. */
  leading?: ReactNode;
  /** The page's own quick adds (Add cabinet, Add hardware). */
  quickActions?: ReactNode;
  /** Actions that belong at the bottom of the stack, just above the PAN pad. */
  trailing?: ReactNode;
}) {
  return (
    <div data-testid={testId} className="contents">
      {leading}
      <FloatingColumnButton data-testid="three-d-zoom-in" label="Zoom in" tooltip="Zoom in — move the camera closer to the cabinets" onClick={() => onZoom("in")}>
        <Plus className="h-5 w-5" aria-hidden="true" />
      </FloatingColumnButton>
      <FloatingColumnButton data-testid="three-d-zoom-out" label="Zoom out" tooltip="Zoom out — pull the camera back for a wider room view" onClick={() => onZoom("out")}>
        <Minus className="h-5 w-5" aria-hidden="true" />
      </FloatingColumnButton>
      {quickActions}
      <FloatingColumnButton data-testid="three-d-reset-view" label="Reset view" tooltip="Reset view — return to the presentation camera" onClick={onReset}>
        <RefreshCw className="h-5 w-5" aria-hidden="true" />
      </FloatingColumnButton>
      <FloatingColumnButton data-testid="three-d-share-view" label="Share view" tooltip="Share view — copy a link to this exact camera angle" onClick={() => void onShare()}>
        <Share2 className="h-5 w-5" aria-hidden="true" />
      </FloatingColumnButton>
      {trailing}
      {onPhotoRender && (
        <FloatingColumnButton data-testid="three-d-photo-render" label="Final preview" tooltip="Final preview — create a photo-quality image of this exact 3D view" onClick={onPhotoRender} accent>
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </FloatingColumnButton>
      )}
      {!hidePan && (
        <div
          data-testid="three-d-pan-pad"
          role="group"
          aria-label="Pan the 3D room view"
          className="grid grid-cols-3 gap-0.5 rounded-md border border-slate-300 bg-white/95 p-0.5"
        >
          <span />
          <FloatingColumnButton data-testid="three-d-pan-up" label="Pan up" tooltip="Pan up — move the 3D view up" onClick={() => onPan("up")} shape="cell" className="rounded-t">
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </FloatingColumnButton>
          <span />
          <FloatingColumnButton data-testid="three-d-pan-left" label="Pan left" tooltip="Pan left — move the 3D view left" onClick={() => onPan("left")} shape="cell" className="rounded-l">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </FloatingColumnButton>
          <span className="flex items-center justify-center text-[9px] font-bold text-slate-500">PAN</span>
          <FloatingColumnButton data-testid="three-d-pan-right" label="Pan right" tooltip="Pan right — move the 3D view right" onClick={() => onPan("right")} shape="cell" className="rounded-r">
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </FloatingColumnButton>
          <span />
          <FloatingColumnButton data-testid="three-d-pan-down" label="Pan down" tooltip="Pan down — move the 3D view down" onClick={() => onPan("down")} shape="cell" className="rounded-b">
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </FloatingColumnButton>
          <span />
        </div>
      )}
    </div>
  );
}

export function MobileThreeDViewerNavigation(
  actions: ThreeDViewerNavigationActions & {
    /** The page's quick adds and Auto-Design, so a phone keeps them in the popup. */
    quickActions?: ReactNode;
    trailing?: ReactNode;
  },
) {
  const { quickActions, trailing, ...navigation } = actions;
  const [open, setOpen] = useState(false);
  return (
    <div data-testid="three-d-mobile-navigation" className="absolute bottom-3 right-3 z-30 sm:hidden" onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
      {open && (
        <div data-testid="three-d-mobile-navigation-popup" role="dialog" aria-label="3D view controls" className="absolute bottom-[calc(0.5in+0.375rem)] right-0 w-[8.75rem] rounded-xl border border-slate-300 bg-white/98 p-2 shadow-xl backdrop-blur">
          <button type="button" onClick={() => setOpen(false)} aria-label="Close 3D view controls" className="mb-1 ml-auto flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 bg-white text-base font-bold text-[#1a2744] active:scale-95">×</button>
          <ThreeDViewerNavigationControls {...navigation} quickActions={quickActions} trailing={trailing} testId="three-d-mobile-navigation-controls" />
        </div>
      )}
      <button type="button" data-testid="three-d-mobile-navigation-launcher" onClick={() => setOpen((current) => !current)} aria-label="Open 3D view controls" aria-expanded={open} className="flex h-[0.5in] w-[0.5in] items-center justify-center rounded-lg border border-[#a87f33]/60 bg-white/95 text-[#1a2744] shadow-lg backdrop-blur active:scale-95"><Move3D className="h-5 w-5" /></button>
    </div>
  );
}

function ThreeDFloorMaterialControl({
  mosaicFloor,
  mosaicFloorPattern,
  onMosaicFloorPatternChange,
  rotation,
  onRotationChange,
  testId,
}: {
  mosaicFloor: boolean;
  mosaicFloorPattern?: MosaicFloorPattern | null;
  onMosaicFloorPatternChange?: (pattern: MosaicFloorPattern) => void;
  rotation: FlooringRotationDegrees;
  onRotationChange?: (degrees: FlooringRotationDegrees) => void;
  testId: string;
}) {
  if (mosaicFloor) {
    return <MosaicFloorPatternControl value={mosaicFloorPattern} onChange={onMosaicFloorPatternChange} testId={testId} />;
  }
  if (!onRotationChange) return null;
  return <FlooringRotationControl value={rotation} onChange={onRotationChange} testId={testId} />;
}

// Shared default for every omitted array prop. A fresh `[]` per render is a new
// identity in the scene effect's dependencies and rebuilds the whole 3D room.
const NO_ITEMS: never[] = [];
const NO_BOTTOM_GRID_NAMES: readonly string[] = [];

/** The designer opens its 3D view on load when the URL asks for it, so the customer's reload lands back in 3D. */
function reopenThreeDAfterReload() {
  const url = new URL(window.location.href);
  url.searchParams.set("preview", "3d");
  window.history.replaceState(window.history.state, "", url);
}

export function InteractiveRoom3D({ scene, placed = NO_ITEMS, crown = false, toeKick = false, roomOverride, openings = NO_ITEMS, sinks = NO_ITEMS, bottomGridSurfaceNames = NO_BOTTOM_GRID_NAMES, potFillers = NO_ITEMS, island = null, islandFocusRequest = null, furniture = NO_ITEMS, selectedFurnitureUid = null, onSelectFurniture, onRemoveFurniture, onRotateFurniture, ponyWalls = NO_ITEMS, orderSummary, orderLines = NO_ITEMS, initialPresentation, catalogFinishOverride, renderExposure = null, colorDeltaEMax = null, doorRenderHex = null, cabinetFinishPreviewOptions = NO_ITEMS, doorStyleChoices = NO_ITEMS, selectedDoorStyleId = null, onDoorStyleChange, cabinetFinishOverrides, cabinetDoorProfiles, cabinetDoorSampleUrls, cabinetDrawerSampleUrls, cabinetFaceSourceKinds, cabinetFaceCrops, catalogFaceCrop, cabinetFrontVisuals, catalogDoorSampleUrl, catalogDrawerSampleUrl, catalogFaceSourceKind, catalogRoomSceneUrl, catalogDoorProfile, windowSceneKind = DEFAULT_WINDOW_SCENE_KIND, windowFrameStyle = "white", hardwareStyleId = "none", hardwareAccent, hardwareFinish, hardwarePullLengthIn = null, catalogFinishName, catalogFinishProductId, catalogIslandCabinetName, catalogIslandCabinetColor, catalogIslandCabinetProductId, catalogIslandDoorSampleUrl, catalogCountertopName, catalogCountertopProductId, catalogCountertopReferenceUrl, catalogIslandCountertopName, catalogIslandCountertopProductId, catalogIslandCountertopReferenceUrl, catalogFlooringName, catalogFlooringProductId, catalogFlooringReferenceUrl, catalogFlooringCategory, catalogFlooringSubCategory, catalogFlooringSize, catalogBacksplashName, catalogBacksplashProductId, catalogBacksplashReferenceUrl, catalogHardwareReferenceUrl, catalogHardwareName, savedDesignId, savedDesignRevision, canAffiliateGeminiImageTest = false, isCurrentPlanSaved = false, savedPlanFingerprintPayload = null, backsplashHeightMode = "standard", countertopBacksplashHeightIn = 0, catalogCountertopColor, catalogIslandCountertopColor, catalogCountertopImageUrl, catalogIslandCountertopImageUrl, catalogFlooringImageUrl, catalogFlooringCardImageUrl = null, flooringRotationDeg = 0, onFlooringRotationChange, mosaicFloorPattern = null, onMosaicFloorPatternChange, catalogBacksplashImageUrl, catalogBacksplashCardImageUrl = null, catalogBacksplashMaterialImageUrl = null, catalogFlooringMaterialImageUrl = null, catalogBacksplashSize = null, catalogBacksplashCategory = null, catalogBacksplashSubCategory = null, shareContext, catalogItems = NO_ITEMS, catalogDragItem = null, catalogDropWall, onAddCatalogItem, onAddRangeHood, onSaveToAccount, onSyncCart, onPresentationChange, onRoomWallHeightChange, onRoomWallHeightsChange, onMoveCabinet, onMoveCabinetTo, selectedCabinetUid, attributesTargetUid = null, missingPriceUids, onSelectCabinet, onOpenCabinetEditor, onSelectOpening, onOpenWindowEditor, onOpenDoorEditor, onRequestFiller, onSnapGlassCabinetToFront, onRotateCabinet, onRemoveCabinet, showWallLayer, onToggleWallLayer, temporaryPreviewMessage, onClearTemporaryPreview, temporaryPreviewCounter, temporaryPreviewTransitionKey, fillerInsertionTransition, colorTrace = null, cabinetConfigHref, embedded = false, cutawayRoomWalls = true, hybridPlanUnderlay = false, immersive = false, onToggleImmersive, floatingQuickActions, floatingAutoDesignAction, floatingChecklistAction, className, onGeometryRendered, onGraphicsPausedChange, onWebglBlocked }: Props) {
  const previewRootRef = useRef<HTMLElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  // One WebGL renderer and canvas per mount. Scene rebuilds reuse both, so the
  // last painted frame stays visible until the new scene renders.
  const rendererHostRef = useRef<ThreeDRendererHost | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  // Keep the callback fresh without rebuilding the WebGL scene on every parent render.
  const onGeometryRenderedRef = useRef(onGeometryRendered);
  onGeometryRenderedRef.current = onGeometryRendered;
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const catalogRootRef = useRef<THREE.Group | null>(null);
  const attributesOutlineRef = useRef<THREE.BoxHelper | null>(null);
  const missingPriceOutlinesRef = useRef<THREE.BoxHelper[]>([]);
  const cameraViewRef = useRef<ThreeDCameraViewSnapshot | null>(null);
  const sharedCameraViewRef = useRef<ThreeDCameraShareView | null>(typeof window === "undefined" ? null : parseThreeDCameraShareView(new URLSearchParams(window.location.search).get(THREE_D_CAMERA_VIEW_QUERY_PARAM)));
  const pointerStartRef = useRef<{ x: number; y: number; button: number } | null>(null);
  const rightDragRef = useRef<{
    pointerId: number;
    uid: string;
    source: PlacedCabinet;
    startX: number;
    startY: number;
	    active: boolean;
	    preview: CabinetWallDragPreview | null;
	    targetAlong: number | null;
	    visualOrigins: Array<{ object: THREE.Object3D; x: number; z: number }>;
  } | null>(null);
  const rightDragGhostRef = useRef<THREE.LineSegments | null>(null);
  const suppressContextMenuRef = useRef(false);
  const lastEmittedPresentationRef = useRef<string | null>(null);
	  const [autoRotate, setAutoRotate] = useState(false);
	  const [resetKey, setResetKey] = useState(0);
	  const [cameraReadyKey, setCameraReadyKey] = useState(0);
	  const [cameraPreset, setCameraPreset] = useState<ThreeDCameraPreset>("presentation");
	  const [showRoomContext, setShowRoomContext] = useState(THREE_D_ROOM_CONTEXT_DEFAULT);
	  const [showSolidFrontWalls, setShowSolidFrontWalls] = useState(false);
  const [wallHeightIn, setWallHeightIn] = useState(() => constrainedThreeDWallHeight(roomOverride?.ceilingHeight ?? dimensions(scene.roomShape?.defaultDimensions).ceilingHeight));
  const [wallHeights, setWallHeights] = useState<Record<WallSide, number>>(() => resolvedThreeDWallHeights(roomOverride, wallHeightIn));
  const threeDStart = useThreeDRendererRecovery(rendererHostRef, {
    surface: "room",
    onBlocked: () => {
      reopenThreeDAfterReload();
      onWebglBlocked?.();
    },
  });
  const webglUnavailable = threeDStart.status !== "running";
  const webglContextLost = threeDStart.paused;
  const webglContextGeneration = threeDStart.generation;
  const onGraphicsPausedChangeRef = useRef(onGraphicsPausedChange);
  onGraphicsPausedChangeRef.current = onGraphicsPausedChange;
  useEffect(() => {
    onGraphicsPausedChangeRef.current?.(webglContextLost);
  }, [webglContextLost]);
  useEffect(() => () => onGraphicsPausedChangeRef.current?.(false), []);
	  const [cabinetFinish, setCabinetFinish] = useState(initialPresentation?.cabinetFinish ?? "catalog");
	  const [cabinetPreviewFinishId, setCabinetPreviewFinishId] = useState<string | null>(null);
	  const [countertopFinish, setCountertopFinish] = useState(() => resolvedThreeDCountertopFinish(initialPresentation, catalogCountertopColor, scene));
  const [materialTransitioning, setMaterialTransitioning] = useState(false);
  const [temporaryPreviewFading, setTemporaryPreviewFading] = useState(false);
  const [photoRenderOpen, setPhotoRenderOpen] = useState(false);
  const [photoRenderUrl, setPhotoRenderUrl] = useState<string | null>(null);
  const [photoRenderReferenceUrl, setPhotoRenderReferenceUrl] = useState<string | null>(null);
  const [photoRenderReused, setPhotoRenderReused] = useState(false);
  const [photoRenderError, setPhotoRenderError] = useState<string | null>(null);
  const [pathTracePreview, setPathTracePreview] = useState<{ referenceUrl: string; renderUrl: string } | null>(null);
  const [pathTracePreviewError, setPathTracePreviewError] = useState<string | null>(null);
  const [pathTracePreviewBusy, setPathTracePreviewBusy] = useState(false);
  const [pathTracePreviewProgress, setPathTracePreviewProgress] = useState(0);
  const [geminiImageTest, setGeminiImageTest] = useState<{ referenceUrl: string | null; imageUrl: string } | null>(null);
  const [geminiImageTestError, setGeminiImageTestError] = useState<string | null>(null);
  const [geminiImageTestJobId, setGeminiImageTestJobId] = useState<number | null>(null);
  const [geminiRateLimitUntil, setGeminiRateLimitUntil] = useState<number | null>(null);
  const [geminiCooldownNow, setGeminiCooldownNow] = useState(() => Date.now());
  const [photoQualityLead, setPhotoQualityLead] = useState({ name: "", email: "", phone: "", followUpConsent: false });
  const [photoVerificationStatus, setPhotoVerificationStatus] = useState<"idle" | "pending" | "verified" | "provider_unavailable" | "failed">("idle");
  const [photoVerificationCode, setPhotoVerificationCode] = useState("");
  const [photoRenderDraft, setPhotoRenderDraft] = useState<{
    sceneSignature: string;
    sceneImageDataUrl: string;
    provenance: {
      contractVersion: "exact-plan-v1";
      designId: number;
      designRevision: string | null;
      planFingerprint: string;
      geometryLock: string;
      camera: { position: [number, number, number]; target: [number, number, number]; zoom: number };
      materials: Array<{ role: "cabinet" | "countertop" | "flooring" | "backsplash" | "faucet" | "sink"; productId: number | null; name: string | null; materialImageUrl: string | null }>;
      materialManifest: GeminiMaterialManifestEntry[];
      materialManifestWireVersion: typeof GEMINI_MATERIAL_MANIFEST_WIRE_VERSION;
      missingMaterialInputs: string[];
      renderSpecification?: { applianceFacing?: ApplianceFacingFacts[] };
      sourceImageHash: string;
      generationMethod: "manual-final-review-image-service" | "manual-final-review-gpt-image-2-high-v2" | "manual-final-review-deterministic-webgl-v1" | "manual-final-review-gemini-nano-banana-v1";
    };
  } | null>(null);
  const { user } = useAuth();
  const isPhotoQualityTest = user?.role === "admin";
  const isAffiliateGeminiImageTest = !isPhotoQualityTest && canAffiliateGeminiImageTest && Boolean(savedDesignId) && isCurrentPlanSaved;
  const canUseGeminiImageTest = isPhotoQualityTest || isAffiliateGeminiImageTest;
  const utils = trpc.useUtils();
  const photoRenderMutation = trpc.designPhotoRenders.create.useMutation();
  const manualAiHandoffMutation = trpc.designPhotoRenders.prepareManualAiHandoff.useMutation();
  const startGeminiImageTestMutation = trpc.designPhotoRenders.startGeminiImageTest.useMutation();
  const pollGeminiImageTestMutation = trpc.designPhotoRenders.pollGeminiImageTest.useMutation();
  // Keep the mutation callback—not the mutable hook result—in the polling
  // effect dependencies. The hook result changes when a poll begins/ends;
  // depending on it restarts the effect and can mark an in-flight completion
  // response inactive before it reaches the completed-image dialog.
  const pollGeminiImageTest = pollGeminiImageTestMutation.mutateAsync;
  const savedGeminiImageTestQuery = trpc.designPhotoRenders.getSavedGeminiImageTest.useQuery(
    { designId: savedDesignId ?? 0 },
    { enabled: canUseGeminiImageTest && Boolean(savedDesignId) },
  );
  const geminiImageTestJobQuery = trpc.designPhotoRenders.getGeminiImageTestJob.useQuery(
    { designId: savedDesignId ?? 0 },
    // Administrator snapshots deliberately use designId 0. Query those too so
    // a completed image remains recoverable after a refresh or a remount.
    { enabled: canUseGeminiImageTest },
  );
  const latestCustomerReadyImageQuery = trpc.designPhotoRenders.getLatestCustomerReadyImage.useQuery(
    { designId: savedDesignId ?? 0 },
    { enabled: Boolean(user) && !isPhotoQualityTest && Boolean(savedDesignId), refetchInterval: 30_000 },
  );
  const requestPhotoVerificationMutation = trpc.designPhotoRenders.requestPhoneVerification.useMutation();
  const confirmPhotoVerificationMutation = trpc.designPhotoRenders.confirmPhoneVerification.useMutation();
  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return;
    const room = roomOverride ?? { width: 144, depth: 120, ceilingHeight: 96 } as RoomData;
    const sceneItems = placed.map((item) => {
      const sku = existingCabinetSku(item, room);
      const transform = existingCabinetTransform(item, room);
      const meshKind = sku.applianceRole === "countertop-opening"
        ? /gas/i.test(sku.description ?? "") ? "cooktop-gas" : /induction/i.test(sku.description ?? "") ? "cooktop-induction" : /electric|smooth/i.test(sku.description ?? "") ? "cooktop-electric" : "cooktop-opening"
        : sku.placementType === "appliance" ? "appliance" : sku.placementType ?? "cabinet";
      return { uid: item.uid, code: item.masterCode, placement: item.placement, x: item.x, y: item.y, z: transform.z, width: Number(sku.width), depth: Number(sku.depth), height: Number(sku.height), mountBottom: sku.mountBottom, islandFace: item.islandFace ?? null, wallId: item.wallId ?? null, rotation: item.rotation ?? 0, mappedMeshKind: meshKind, skuPlacement: sku.placementType, applianceRole: sku.applianceRole ?? null };
    });
    const debugWindow = window as typeof window & { __cdDebug?: unknown; __cdDebugInstances?: Record<string, unknown> };
    const instanceKey = embedded ? "embedded" : "native";
    debugWindow.__cdDebugInstances = { ...(debugWindow.__cdDebugInstances ?? {}), [instanceKey]: {
      sceneItems,
      planItems: placed.map((item) => ({ uid: item.uid, code: item.masterCode, placement: item.placement, x: item.x, y: item.y, width: item.width, depth: item.depth, height: item.height, islandFace: item.islandFace ?? null, wallId: item.wallId ?? null })),
      elevationItems: placed.map((item) => ({ uid: item.uid, code: item.masterCode, placement: item.placement, width: item.width, height: item.height, mountBottom: item.mountBottom ?? null, islandFace: item.islandFace ?? null })),
    }};
    debugWindow.__cdDebug = debugWindow.__cdDebugInstances;
  }, [embedded, placed, roomOverride]);
  useEffect(() => {
    if (!temporaryPreviewTransitionKey || typeof window === "undefined") { setTemporaryPreviewFading(false); return; }
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (!threeDPreviewFadeAllowed(reducedMotion)) { setTemporaryPreviewFading(false); return; }
    setTemporaryPreviewFading(true);
    const frame = window.requestAnimationFrame(() => setTemporaryPreviewFading(false));
    return () => window.cancelAnimationFrame(frame);
  }, [temporaryPreviewTransitionKey]);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [workspacePanel, setWorkspacePanel] = useState<"catalog" | "view" | "finish" | "room" | "output" | null>(null);
  const [mobileCanvasToolsOpen, setMobileCanvasToolsOpen] = useState(false);
  const tabletTier = useTabletWorkspace();
  // Tablet overlay: the floating 3D row folds into one "Canvas" menu so the
  // page toolbar is the only bar over the room; fitted fillers collapse to a chip.
  // Every embedded size uses the compact Canvas menu so no banner sits in front of the room walls.
  const tabletOverlay = embedded;
  const [fillerChipOpen, setFillerChipOpen] = useState(false);
  useEffect(() => {
    if (!fillerChipOpen) return;
    const timer = window.setTimeout(() => setFillerChipOpen(false), 6000);
    return () => window.clearTimeout(timer);
  }, [fillerChipOpen]);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogGroup, setCatalogGroup] = useState<ThreeDCatalogGroup>("All");
  const [draggedCatalogId, setDraggedCatalogId] = useState<string | null>(null);
	  const [catalogDragMeasurement, setCatalogDragMeasurement] = useState<{ item: InteractiveRoomCatalogItem; fit: WallGapFitPreview; wall: WallSide; freehand?: boolean } | null>(null);
  const [cabinetDragMeasurement, setCabinetDragMeasurement] = useState<{ cabinet: PlacedCabinet; preview: CabinetWallDragPreview } | null>(null);
  const [selectedCabinet, setSelectedCabinet] = useState<{ uid: string | null; masterCode: string; description: string | null; distributorSkuId: number | null } | null>(null);
  // Show the selected cabinet's dimensions, placement and actions by default.
  // The owner can still collapse this dock when more 3D canvas is needed.
  const [selectedCabinetInspectorExpanded, setSelectedCabinetInspectorExpanded] = useState(true);
  const [movePanelOpen, setMovePanelOpen] = useState(false);
  const [placedItemMenu, setPlacedItemMenu] = useState<PlacedItemContextMenuState | null>(null);
  useEffect(() => {
    const hostSelection = threeDSelectionFromPlaced(selectedCabinetUid, placed);
    if (!hostSelection) {
      setSelectedCabinet(null);
      setMovePanelOpen(false);
      return;
    }
    setSelectedCabinet((current) => current?.uid === hostSelection.uid ? current : hostSelection);
  }, [placed, selectedCabinetUid]);
  useEffect(() => {
    // A selected closet board already has Move, Attributes, and Edit tower in
    // the host toolbar. On the tablet tier, start with the compact dock so the
    // room stays visible; Details still opens the full measured inspector.
    setSelectedCabinetInspectorExpanded(!(tabletOverlay && Boolean(masterTracProduct(selectedCabinet?.masterCode ?? ""))));
  }, [selectedCabinet?.uid, selectedCabinet?.masterCode, tabletOverlay]);
  const [moveIncrementText, setMoveIncrementText] = useState("1");
  const moveIncrementIn = normalizedThreeDCabinetMoveIncrement(moveIncrementText);
  const [cabinetMoveResult, setCabinetMoveResult] = useState<ThreeDCabinetMoveResult | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [doorTextureState, setDoorTextureState] = useState<"not-requested" | "loading" | "loaded" | "failed">("not-requested");
  const [backsplashTextureWarning, setBacksplashTextureWarning] = useState<string | null>(null);
  // Declared here, with every other hook, because the render below returns early
  // for an empty room and for a failed WebGL start. Declaring it after those
  // returns meant the first render ran one fewer hook than the fallback render,
  // which React reports as "Rendered fewer hooks than expected" (error #300).
  const [colorTraceDismissed, setColorTraceDismissed] = useState(false);
  const validSuggestions = useMemo(() => scene.suggestions.filter((entry) => entry.sku), [scene.suggestions]);
  const renderExistingDesign = threeDUsesAuthoritativePlanScene(roomOverride, { placed, openings, sinks, potFillers, island, furniture, ponyWalls });
  const upperCabinetWallMinimums = useMemo(
    () => roomOverride ? threeDUpperCabinetWallMinimums(placed, roomOverride) : {},
    [placed, roomOverride],
  );
  const rangeHoodStatus = useMemo(() => rangeHoodSceneStatus(placed), [placed]);
  // The active designer style is the customer’s catalog selection. Prefer its
  // resolved finish color over a sparse style-record color field from the scene
  // endpoint, then fall back to the server-derived catalog material.
	  const catalogFinish = resolvedCatalogFinish(scene, catalogFinishOverride);
  const [colorGate, setColorGate] = useState<ColorGateResult | null>(null);
  useEffect(() => {
    let cancelled = false;
    const lights = doorLightsForFinish(catalogFinish, renderExposure);
    void runColorGate({
      baseHex: catalogFinish,
      renderHex: doorRenderHex,
      threshold: colorDeltaEMax,
      measure: (hex) => probeFlatPatchHex(lights, hex),
    }).then((result) => {
      if (!cancelled) setColorGate(result);
    }).catch(() => {
      if (!cancelled) {
        setColorGate({
          status: "color-mismatch",
          hex: catalogFinish,
          deltaE: null,
          attempts: 0,
          label: "Color mismatch (dE ?)",
        });
      }
    });
    return () => { cancelled = true; };
  }, [catalogFinish, colorDeltaEMax, doorRenderHex, renderExposure]);
  const gatedFinish = colorGate?.hex ?? catalogFinish;
	  const selectedCabinetPreviewFinish = cabinetFinishPreviewOptions.find((option) => option.id === cabinetPreviewFinishId) ?? null;
  // Saved-plan fallback scenes deliberately carry neutral material metadata.
  // The active 2D selected style remains authoritative for physical 3D face
  // geometry, so a Slate Echo Shaker never silently turns into a flat slab.
  const resolvedDoorProfile = resolvedThreeDDoorProfile(scene, catalogDoorProfile);
  // The supplied selected Cabinet Config sample is the authoritative finish when
  // a style has no explicit color field. It is applied to actual face panels,
  // while physical rails, stiles, carcasses, and skins remain constructed meshes.
  const activeDoorTexture = resolvedThreeDDoorSampleUrl("catalog", catalogDoorSampleUrl, renderExistingDesign);
  const activeDrawerTexture = catalogDrawerSampleUrl?.trim() || null;
  const activeFaceSourceKind = catalogFaceSourceKind;
  const visibleMaterialMode = threeDVisibleMaterialMode(activeDoorTexture, doorTextureState);
  const photoRenderDoorReference = threeDPhotoRenderDoorReferenceStatus(activeDoorTexture, doorTextureState);
  const geminiCooldownSeconds = geminiRateLimitUntil
    ? Math.max(0, Math.ceil((geminiRateLimitUntil - geminiCooldownNow) / 1_000))
    : 0;
  const geminiCooldownActive = geminiCooldownSeconds > 0;
  const geminiCooldownLabel = geminiCooldownSeconds >= 60
    ? `${Math.floor(geminiCooldownSeconds / 60)}m ${String(geminiCooldownSeconds % 60).padStart(2, "0")}s`
    : `${geminiCooldownSeconds}s`;
  const geminiQueuedRetryAt = geminiImageTestJobQuery.data?.status === "queued" && geminiImageTestJobQuery.data.nextRetryAt
    ? new Date(geminiImageTestJobQuery.data.nextRetryAt).getTime()
    : null;
  const geminiQueuedRetrySeconds = geminiQueuedRetryAt
    ? Math.max(0, Math.ceil((geminiQueuedRetryAt - geminiCooldownNow) / 1_000))
    : 0;
  const geminiQueuedRetryLabel = geminiQueuedRetrySeconds >= 60
    ? `${Math.floor(geminiQueuedRetrySeconds / 60)}m ${String(geminiQueuedRetrySeconds % 60).padStart(2, "0")}s`
    : `${geminiQueuedRetrySeconds}s`;
  const geminiAutomaticRetrySeconds = Math.max(geminiQueuedRetrySeconds, geminiCooldownSeconds);
  const geminiAutomaticRetryLabel = geminiAutomaticRetrySeconds >= 60
    ? `${Math.floor(geminiAutomaticRetrySeconds / 60)}m ${String(geminiAutomaticRetrySeconds % 60).padStart(2, "0")}s`
    : `${geminiAutomaticRetrySeconds}s`;
  // Validate the final compact wire manifest, rather than an editable draft.
  // This ensures browser-side success controls and the request use the same data.
  const geminiWireMaterialManifest = useMemo(() => photoRenderDraft
    ? serializeGeminiMaterialManifestForWire(photoRenderDraft.provenance.materialManifest)
    : [], [photoRenderDraft]);
  const geminiManifestValidationIssues = photoRenderDraft
    ? [
        ...photoRenderDraft.provenance.missingMaterialInputs.map((label) => `Missing exact swatch: ${label}`),
        ...geminiMaterialManifestWireValidationIssues(geminiWireMaterialManifest),
      ]
    : [];
  const geminiManifestValidationReason = geminiManifestValidationIssues.length > 0
    ? `Google image test blocked: ${geminiManifestValidationIssues.join("; ")}`
    : null;
  const geminiImageTestBlockingReason = geminiManifestValidationReason
    ? geminiManifestValidationReason
    : geminiImageTestJobId
      ? geminiAutomaticRetrySeconds > 0
        ? `Google will retry this image test automatically in ${geminiAutomaticRetryLabel}.`
        : "Google is generating this saved-plan test. Status checks continue automatically."
      : startGeminiImageTestMutation.isPending
        ? "Starting the Google image test for this locked saved plan…"
        : !photoRenderDraft
          ? "Open Final preview to prepare the locked saved-plan image for Google."
          : geminiCooldownActive
            ? `Google is rate-limited. Safe retry available in ${geminiCooldownLabel}.`
            : null;
  const geminiInferredMaterials = geminiInferredMaterialLabels(photoRenderDraft?.provenance.materialManifest);
  const photoRenderVisualReferences = photoRenderDraft?.provenance.materialManifest.map((reference) => ({
    id: reference.id,
    label: `${reference.role}: ${reference.label}`,
    url: reference.referenceSource === "locked-designer-jpeg" ? photoRenderReferenceUrl : reference.referenceUrl,
    description: reference.referenceSource === "locked-designer-jpeg"
      ? "No swatch — automatically render from the locked Designer image and saved description. Appearance is inferred, not a verified product match."
      : `Mapped to plan item${reference.itemIds.length === 1 ? "" : "s"} ${reference.itemIds.join(", ")}.`,
    missing: false,
  })) ?? (activeDoorTexture ? [{
    id: "door-sample",
    label: "Cabinet door/finish reference",
    url: activeDoorTexture,
    description: "Exact saved cabinet reference; no substitute or global recolour is permitted.",
    missing: false,
  }] : []);
  const photoRenderMissingReferences = photoRenderDraft?.provenance.missingMaterialInputs.map((label) => ({
    id: `missing:${label}`,
    label: `Missing exact swatch — ${label}`,
    url: null,
    description: "No exact saved reference was found; generation is blocked rather than using a blank or inferred substitute.",
    missing: true,
  })) ?? [];
  const photoRenderReviewReferences = [...photoRenderVisualReferences, ...photoRenderMissingReferences];
	  const resolvedCabinetFinish = selectedCabinetPreviewFinish?.color ?? gatedFinish;
  const studioLights = useMemo(() => doorLightsForFinish(resolvedCabinetFinish, renderExposure), [renderExposure, resolvedCabinetFinish]);
	  const cabinetFinishLabel = selectedCabinetPreviewFinish?.name ?? catalogFinishName ?? scene.materials?.cabinet.publicName ?? scene.materials?.cabinet.name ?? scene.materials?.cabinet.finish ?? "Active catalog finish";
	  const cycleCabinetPreviewFinish = () => {
	    setCabinetPreviewFinishId((current) => nextThreeDCabinetFinishPreviewId(cabinetFinishPreviewOptions, current));
	  };
  const countertopFinishLabel = COUNTERTOP_FINISHES.find((option) => option.color === countertopFinish)?.name ?? "Custom countertop";
  const quoteMaterials = quoteMaterialDetails({
    cabinetPreview: cabinetFinishLabel,
    countertopPreview: countertopFinishLabel,
    catalogFinishName: catalogFinishName ?? scene.materials?.cabinet.publicName ?? scene.materials?.cabinet.name ?? scene.materials?.cabinet.finish,
    catalogCountertopName,
  });
  const visibleCatalogItems = useMemo(
    () => filteredThreeDCatalogItems(catalogItems, catalogGroup, catalogSearch),
    [catalogItems, catalogGroup, catalogSearch],
  );
  const shareMutation = trpc.roomLayouts.createShare.useMutation();
  const shareThumbnailMutation = trpc.roomLayouts.updateShareThumbnail.useMutation();
  const emailQuoteMutation = trpc.roomLayouts.emailQuote.useMutation();

  useEffect(() => {
    const nextGlobal = constrainedThreeDWallHeight(roomOverride?.ceilingHeight ?? dimensions(scene.roomShape?.defaultDimensions).ceilingHeight);
    setWallHeightIn(nextGlobal);
    const nextHeights = resolvedThreeDWallHeights(roomOverride, nextGlobal);
    setWallHeights((current) => sameThreeDWallHeights(current, nextHeights) ? current : nextHeights);
  }, [roomOverride?.ceilingHeight, roomOverride?.wallCeilings, scene.roomShape?.defaultDimensions]);

  const updateWallHeight = (value: unknown) => {
    const nextHeight = constrainedThreeDWallHeight(value, wallHeightIn);
    setWallHeightIn(nextHeight);
    const nextHeights = THREE_D_WALL_SIDES.reduce((heights, side) => ({ ...heights, [side]: nextHeight }), {} as Record<WallSide, number>);
    setWallHeights(nextHeights);
    onRoomWallHeightChange?.(nextHeight);
    onRoomWallHeightsChange?.(nextHeights);
  };

  const updateWallHeightForSide = (side: WallSide, value: unknown) => {
    const nextHeight = constrainedThreeDWallHeight(value, wallHeights[side]);
    setWallHeights((current) => {
      const nextHeights = updatedThreeDWallHeights(current, side, nextHeight);
      onRoomWallHeightsChange?.(nextHeights);
      return nextHeights;
    });
  };

	  useEffect(() => {
	    const nextCabinetFinish = "catalog";
    const nextCountertopFinish = resolvedThreeDCountertopFinish(initialPresentation, catalogCountertopColor, scene);
    setCabinetFinish((current) => current === nextCabinetFinish ? current : nextCabinetFinish);
    setCountertopFinish((current: string) => current === nextCountertopFinish ? current : nextCountertopFinish);
	  }, [scene, catalogCountertopColor, initialPresentation?.cabinetFinish, initialPresentation?.countertopFinish]);

	  useEffect(() => {
	    setCabinetPreviewFinishId((current) => current && cabinetFinishPreviewOptions.some((option) => option.id === current) ? current : null);
	  }, [cabinetFinishPreviewOptions]);

  useEffect(() => {
    setMaterialTransitioning(true);
    const timer = window.setTimeout(() => setMaterialTransitioning(false), 340);
    return () => window.clearTimeout(timer);
	  }, [cabinetFinish, cabinetPreviewFinishId, countertopFinish]);

  useEffect(() => {
    if (!onPresentationChange) return;
    const key = threeDPresentationEmissionKey(cabinetFinish, countertopFinish);
    if (!shouldEmitThreeDPresentation(lastEmittedPresentationRef.current, cabinetFinish, countertopFinish)) return;
    lastEmittedPresentationRef.current = key;
    onPresentationChange({ cabinetFinish, countertopFinish });
  }, [cabinetFinish, countertopFinish, onPresentationChange]);

	  useEffect(() => {
	    const controls = controlsRef.current;
	    if (!controls) return;
	    controls.autoRotate = autoRotate;
	    controls.update();
	  }, [autoRotate]);

	  useEffect(() => {
	    if (!islandFocusRequest || !island) return;
	    const camera = cameraRef.current;
	    const controls = controlsRef.current;
	    if (!camera || !controls) return;
	    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
	    const islandCenter = islandZoneTransform(island);
	    const target = new THREE.Vector3(islandCenter.x, Math.max(2.5, STD.BASE_HEIGHT * INCH * 0.78), islandCenter.z);
	    const maxSpan = Math.max(islandCenter.guideWidth, islandCenter.guideDepth, 2.5);
	    const distance = Math.max(4.5, maxSpan * 1.85);
	    // Plan Y grows toward the physical Front. The Back view therefore looks
	    // toward the island from negative Z; the Front uses positive Z.
	    const direction = islandFocusRequest.face === "back" ? -1 : 1;
	    const destination = new THREE.Vector3(target.x, Math.max(4.4, maxSpan * 1.18), target.z + direction * distance);
	    const startPosition = camera.position.clone();
	    const startTarget = controls.target.clone();
	    const apply = (progress: number) => {
	      const eased = 1 - Math.pow(1 - progress, 3);
	      camera.position.lerpVectors(startPosition, destination, eased);
	      controls.target.lerpVectors(startTarget, target, eased);
	      controls.update();
	    };
	    if (reducedMotion) {
	      apply(1);
	      return;
	    }
	    const durationMs = 420;
	    const startedAt = performance.now();
	    let frame = 0;
	    const animate = (now: number) => {
	      const progress = Math.min(1, (now - startedAt) / durationMs);
	      apply(progress);
	      if (progress < 1) frame = window.requestAnimationFrame(animate);
	    };
	    frame = window.requestAnimationFrame(animate);
	    return () => window.cancelAnimationFrame(frame);
	  }, [cameraReadyKey, island, islandFocusRequest?.key]);

  useEffect(() => {
    const syncFullscreenState = () => setIsFullscreen(document.fullscreenElement === previewRootRef.current);
    document.addEventListener("fullscreenchange", syncFullscreenState);
    return () => document.removeEventListener("fullscreenchange", syncFullscreenState);
  }, []);

  const toggleFullscreen = async () => {
    const element = previewRootRef.current;
    if (!element) return;
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else await element.requestFullscreen();
    } catch {
      toast.error("Full-screen view is not available in this browser.");
    }
  };

  useEffect(() => {
    const host = new ThreeDRendererHost();
    rendererHostRef.current = host;
    // Only this effect gives the renderer up. Cleanup runs in declaration
    // order, and this effect is declared first, so the scene effect below tears
    // its contents down first and the canvas is detached last. The renderer is
    // parked rather than destroyed so the next 3D view reuses its context.
    return () => {
      const current = rendererHostRef.current;
      host.release();
      if (current && current !== host) current.release();
      rendererHostRef.current = null;
      disposeApplianceFrontTextureCache();
    };
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || (!scene.roomShape && !roomOverride)) return;
	    const room = roomOverride
	      ? { ...roomOverride, ceilingHeight: wallHeightIn }
	      : { ...dimensions(scene.roomShape?.defaultDimensions), ceilingHeight: wallHeightIn };
	    const renderedPlaced = renderExistingDesign ? threeDRenderPlacements(placed, room, openings) : placed;

    const roomFrameKey = threeDCameraRoomFrameKey(room);
	    const canvasWidth = Math.max(280, mount.clientWidth);
	    const canvasHeight = Math.max(280, mount.clientHeight || 420);
	    const navigatorCapabilities = typeof navigator === "undefined"
	      ? null
	      : navigator as Navigator & { deviceMemory?: number };
	    const renderQuality = threeDRenderQualityProfile({
	      canvasWidth,
	      canvasHeight,
	      devicePixelRatio: typeof window === "undefined" ? 1 : window.devicePixelRatio,
	      coarsePointer: typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches,
	      hardwareConcurrency: navigatorCapabilities?.hardwareConcurrency ?? null,
	      deviceMemoryGb: navigatorCapabilities?.deviceMemory ?? null,
	    });
	    let renderer: THREE.WebGLRenderer;
    if (!rendererHostRef.current) rendererHostRef.current = new ThreeDRendererHost();
    const hostRenderer = rendererHostRef.current.ensureMounted(mount);
    if (!hostRenderer) {
      threeDStart.startFailed();
      onGeometryRenderedRef.current?.();
      return;
    }
    threeDStart.started();
    renderer = hostRenderer;
    const detachContextRecovery = threeDStart.attach(renderer);
    sizeThreeDRenderer(renderer, canvasWidth, canvasHeight, Math.min(window.devicePixelRatio, renderQuality.pixelRatioCap));
	    renderer.domElement.dataset.renderQuality = renderQuality.tier;
    renderer.shadowMap.enabled = false;
	    renderer.outputColorSpace = THREE.SRGBColorSpace;
	    renderer.toneMapping = THREE.ACESFilmicToneMapping;
	    renderer.toneMappingExposure = studioLights.exposure;

	    const threeScene = new THREE.Scene();
	    threeScene.background = new THREE.Color(studioLights.background);
	    const pmremGenerator = new THREE.PMREMGenerator(renderer);
	    pmremGenerator.compileEquirectangularShader();
	    const roomEnvironment = createThreeDDesignerRoomEnvironment();
	    const environmentTarget = pmremGenerator.fromScene(roomEnvironment.scene, 0.04);
	    roomEnvironment.dispose();
	    threeScene.environment = environmentTarget.texture;
    threeScene.environmentIntensity = studioLights.environment;
    const camera = new THREE.PerspectiveCamera(42, canvasWidth / canvasHeight, 0.1, 100);
    const maxSpan = Math.max(room.width, room.depth) * INCH;
    const cameraDistances = threeDCameraDistanceLimits(maxSpan);
    const sharedCameraView = sharedCameraViewRef.current ? constrainedThreeDCameraShareView(sharedCameraViewRef.current, cameraDistances) : null;
    const savedCameraView = cameraViewRef.current;
    const restoreCameraView = Boolean(sharedCameraView) || threeDShouldRestoreCameraView(savedCameraView, cameraPreset, resetKey, roomFrameKey);
    const restoredView = sharedCameraView ?? savedCameraView;
    camera.position.copy(restoreCameraView && restoredView ? restoredView.position : threeDCameraPresetPosition(cameraPreset, maxSpan));
    if (restoreCameraView && restoredView) camera.zoom = restoredView.zoom;
    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    if (restoreCameraView && restoredView) controls.target.copy(restoredView.target);
    else controls.target.set(room.width * INCH * 0.5, 3.1, room.depth * INCH * 0.45);
    sharedCameraViewRef.current = null;
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.68;
    controls.zoomSpeed = 0.84;
    controls.panSpeed = 0.72;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI / 2.02;
    controls.minDistance = cameraDistances.minDistance;
    controls.maxDistance = cameraDistances.maxDistance;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.1;
    controls.update();

	    const wallHeight = Math.max(...Object.values(wallHeights)) * INCH;
	    addThreeDDesignerRoomLights(threeScene, studioLights, room.width, room.depth, wallHeight);

	    const materialDefaults = { ...(scene.materials?.defaults ?? { floor: "#b89778", countertop: "#e9e7e2", backsplash: "#d9d5cc", wall: "#efece6" }), countertop: countertopFinish };
	    const resolvedRoomWallAppearance = roomWallAppearance(roomOverride);
	    const hasRoomWallAppearance = Boolean(roomOverride?.wallAppearance);
	    const textureLoader = new THREE.TextureLoader();
	    let disposed = false;
	    let floorMaterial: THREE.MeshPhysicalMaterial | null = null;
	    let backsplashRoot: THREE.Group | null = null;
	    let backsplashImageFailed = false;
	    const hideFailedBacksplash = () => {
	      backsplashRoot?.traverse((node) => {
	        if (node instanceof THREE.Mesh && node.userData?.measuredBacksplash) node.visible = false;
	      });
	    };
	    const loadSurfaceTexture = (
	      source: ThreeDProductMaterialSource | null,
	      role: "countertop" | "flooring" | "backsplash",
	      widthIn: number,
	      depthIn: number,
	    ) => {
	      if (!source || source.textureUnavailable) return null;
	      const resolvedAsset = source.proceduralFallback
	        ? null
	        : resolveDesignerMaterialUrl(source.url, typeof window !== "undefined" ? window.location.origin : null);
	      if (!source.proceduralFallback && !resolvedAsset) return null;
	      if (resolvedAsset?.crossOrigin) textureLoader.setCrossOrigin(resolvedAsset.crossOrigin);
	      const mosaicSurface = role === "backsplash" || (role === "flooring" && isMosaicPatternKind(source.backsplashPatternKind));
	      const interlockSpec = mosaicSurface
	        ? mosaicSheetSpecFor({ key: source.key, name: source.sourceProductName, widthIn: source.backsplashModuleIn ?? source.physicalWidthIn, heightIn: source.backsplashModuleHeightIn ?? source.physicalDepthIn, patternKind: source.backsplashPatternKind })
	        : null;
	      const texture = source.proceduralFallback
	        ? threeDRepresentativeSurfaceTexture(role, source)
	        : textureLoader.load(resolvedAsset!.url, (loadedTexture) => {
	        if (role === "backsplash" && !disposed) {
	          backsplashImageFailed = false;
	          setBacksplashTextureWarning(null);
	        }
	        if (!source.curated && role === "flooring" && source.flooringPatternKind === "plank" && source.plankWidthIn && source.plankLengthIn) {
	          (loadedTexture as THREE.Texture<HTMLImageElement | HTMLCanvasElement>).image = normalizedThreeDPlankImage(
	            loadedTexture.image,
	            source.plankWidthIn,
	            source.plankLengthIn,
	            renderQuality.tier === "mobile" ? 768 : 1024,
	          );
	        } else if (mosaicSurface && interlockSpec && (() => {
	          // Hard rule (lib/backsplashMosaic.ts): the border is cut automatically and the repeat is measured from the photo.
	          const unit = buildMosaicUnitImage(loadedTexture.image as HTMLImageElement, interlockSpec, renderQuality.tier === "mobile" ? 1024 : 2048);
	          if (!unit) return false;
	          (loadedTexture as THREE.Texture<HTMLImageElement | HTMLCanvasElement>).image = unit.image;
	          loadedTexture.userData = {
	            ...loadedTexture.userData,
	            backsplashPhotoBorderCut: true,
	            backsplashMeasuredOverhangIn: unit.measuredOverhangIn,
	            backsplashFrameLineTrimmed: unit.analysis.frameLineTrimmed,
	            backsplashMeasuredModuleIn: unit.measuredRepeatIn?.x ?? null,
	            backsplashMeasuredModuleHeightIn: unit.measuredRepeatIn?.y ?? null,
	          };
	          if (unit.measuredRepeatIn) refreshThreeDMosaicFieldUvs(loadedTexture, unit.measuredRepeatIn.x, unit.measuredRepeatIn.y);
	          return true;
	        })()) {
	          // unit built from the measured photo above
	        } else if (role === "backsplash" || source.cropRetailBackground || (role === "flooring" && source.flooringPatternKind === "tile")) {
	          (loadedTexture as THREE.Texture<HTMLImageElement | HTMLCanvasElement>).image = croppedThreeDRetailImage(
	            loadedTexture.image,
	            renderQuality.tier === "mobile" ? 768 : 1280,
	          );
	          if (interlockSpec) {
	            (loadedTexture as THREE.Texture<HTMLImageElement | HTMLCanvasElement>).image = interlockedMosaicUnitImage(
	              loadedTexture.image,
	              interlockSpec,
	              renderQuality.tier === "mobile" ? 1024 : 2048,
	            );
	          }
	        } else if (!source.curated) {
	          (loadedTexture as THREE.Texture<HTMLImageElement | HTMLCanvasElement>).image = normalizedThreeDSurfaceImage(
	            loadedTexture.image,
	            role,
	            renderQuality.tier === "mobile" ? 768 : 1280,
	          );
	        }
	        if (role !== "flooring" && !source.curated) {
	          loadedTexture.repeat.set(1, 1);
	          loadedTexture.offset.set(0, 0);
	        }
	        // The unit canvas replaces the uploaded photo. Drop any mip chain built from the raw image.
	        loadedTexture.generateMipmaps = true;
	        loadedTexture.mipmaps.length = 0;
	        loadedTexture.needsUpdate = true;
	      }, undefined, () => {
	        if (role === "flooring") {
	          if (floorMaterial) {
	            floorMaterial.map = null;
	            floorMaterial.color.set(source.materialColor || THREE_D_NEUTRAL_FLOOR_COLOR);
	            floorMaterial.needsUpdate = true;
	          }
	          return;
	        }
	        if (role !== "backsplash" || disposed) return;
	        backsplashImageFailed = true;
	        setBacksplashTextureWarning(backsplashTextureWarningMessage(source.sourceProductName, "failed"));
	        hideFailedBacksplash();
	      });
	      if (!texture) return null;
	      texture.colorSpace = THREE.SRGBColorSpace;
	      texture.generateMipmaps = true;
	      texture.minFilter = THREE.LinearMipmapLinearFilter;
	      texture.magFilter = THREE.LinearFilter;
	      const anisotropyCap = role === "flooring" || role === "backsplash" ? 16 : renderQuality.maxAnisotropy;
	      texture.anisotropy = Math.min(anisotropyCap, renderer.capabilities.getMaxAnisotropy());
	      const transform = threeDProductSurfaceTextureTransform(role, source, widthIn, depthIn);
	      texture.wrapS = transform.wrap === "repeat" ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
	      texture.wrapT = transform.wrap === "repeat" ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
	      texture.repeat.set(transform.repeatX, transform.repeatY);
	      texture.offset.set(transform.offsetX, transform.offsetY);
	      texture.center.set(0.5, 0.5);
	      const mosaicFloorField = role === "flooring" && Boolean(interlockSpec);
	      texture.rotation = mosaicFloorField ? 0 : transform.rotation + (role === "flooring" ? flooringRotationRadians(flooringRotationDeg) : 0);
	      if (mosaicFloorField) {
	        texture.repeat.set(1, 1);
	        texture.offset.set(0, 0);
	        texture.wrapS = THREE.RepeatWrapping;
	        texture.wrapT = THREE.RepeatWrapping;
	      }
	      texture.userData = {
	        selectedSurfaceRole: role,
	        authoritativeWebsiteProductImage: !source.proceduralFallback,
	        approvedMaterialSwatch: !source.proceduralFallback,
	        representativePreview: source.proceduralFallback,
	        curatedSurfaceKey: source.key,
	        curatedFromManufacturerSource: source.curated,
	        sourceProductName: source.sourceProductName,
	        physicalWidthIn: source.physicalWidthIn,
	        physicalDepthIn: source.physicalDepthIn,
	        flooringPatternKind: source.flooringPatternKind,
	        flooringRotationDeg: role === "flooring" ? flooringRotationDeg : null,
	        plankWidthIn: source.plankWidthIn,
	        plankLengthIn: source.plankLengthIn,
	        staggerOffsetsIn: source.staggerOffsetsIn,
	        backsplashPatternKind: source.backsplashPatternKind ?? null,
	        // An interlocking sheet repeats at its interlock pitch, not at the photo's outer size.
	        backsplashModuleIn: texture.userData?.backsplashMeasuredModuleIn ?? (interlockSpec ? mosaicPitchIn(interlockSpec).x : (source.backsplashModuleIn ?? null)),
	        backsplashModuleHeightIn: texture.userData?.backsplashMeasuredModuleHeightIn ?? (interlockSpec ? mosaicPitchIn(interlockSpec).y : (source.backsplashModuleHeightIn ?? null)),
	        // The pitch above is `interlockSpec ? mosaicPitchIn(interlockSpec).x` unless the loaded sheet measured a repeat.
	        backsplashMeasuredModuleIn: texture.userData?.backsplashMeasuredModuleIn ?? null,
	        backsplashMeasuredModuleHeightIn: texture.userData?.backsplashMeasuredModuleHeightIn ?? null,
	        backsplashGroutJointIn: interlockSpec ? clampMosaicGroutIn(interlockSpec.groutIn) : (source.backsplashGroutJointIn ?? null),
	        backsplashInterlockKey: interlockSpec?.key ?? null,
	        backsplashMosaicSpec: interlockSpec ?? null,
	        mosaicFinish: source.mosaicFinish ?? null,
	        materialOnlyNoGeometryChange: true,
	      };
	      return texture;
	    };
	    const floorSource = threeDProductMaterialSource("flooring", catalogFlooringName, catalogFlooringImageUrl, {
	      productId: catalogFlooringProductId,
	      category: catalogFlooringCategory,
	      subCategory: catalogFlooringSubCategory,
	      size: catalogFlooringSize,
	      cardImageUrl: catalogFlooringCardImageUrl,
	      materialImageUrl: catalogFlooringMaterialImageUrl,
	    });
		    const countertopSource = threeDProductMaterialSource("countertop", catalogCountertopName, catalogCountertopImageUrl);
		    const islandCountertopSource = threeDProductMaterialSource(
		      "countertop",
		      catalogIslandCountertopName ?? catalogCountertopName,
		      catalogIslandCountertopImageUrl ?? catalogCountertopImageUrl,
		    );
	    const backsplashSource = threeDProductMaterialSource("backsplash", catalogBacksplashName, catalogBacksplashImageUrl, {
	      productId: catalogBacksplashProductId,
	      category: catalogBacksplashCategory,
	      subCategory: catalogBacksplashSubCategory,
	      size: catalogBacksplashSize,
	      cardImageUrl: catalogBacksplashCardImageUrl,
	      materialImageUrl: catalogBacksplashMaterialImageUrl,
	    });
	    setBacksplashTextureWarning(backsplashSource?.textureUnavailable
	      ? backsplashTextureWarningMessage(backsplashSource.sourceProductName, "missing")
	      : null);
	    const floorTexture = loadSurfaceTexture(floorSource, "flooring", room.width, room.depth);
		    const countertopTexture = loadSurfaceTexture(countertopSource, "countertop", room.width, room.depth);
		    const islandCountertopTexture = loadSurfaceTexture(islandCountertopSource, "countertop", room.width, room.depth);
	    const backsplashTexture = loadSurfaceTexture(backsplashSource, "backsplash", room.width, 18);
	    const backsplashRoom = roomOverride ?? ({
	      width: room.width,
	      depth: room.depth,
	      ceilingHeight: wallHeightIn,
	    } as RoomData);
	    const backsplashSegments = backsplashTexture && renderExistingDesign
	      ? threeDBacksplashSegments(renderedPlaced, openings, backsplashRoom, backsplashHeightMode, countertopBacksplashHeightIn)
	      : [];
	    const countertopUpstandSegments = renderExistingDesign
	      ? threeDCountertopUpstandSegments(renderedPlaced, openings, backsplashRoom, countertopBacksplashHeightIn)
	      : [];
    // Measured room vertices are absolute inches. Starter-layout templates use
    // normalized points, so keep their conversion separate from the saved-plan
    // path to prevent a custom room's floor and walls from being rescaled.
    const polygon = roomOverride?.vertices?.length
      ? threeDMeasuredRoomPolygon(roomOverride, room.width, room.depth)
      : roomPolygon(activeThreeDRoomGeometry(roomOverride, scene.roomShape), room.width, room.depth);
	    const floorShape = new THREE.Shape(polygon);
	    const floorGeometry = normalizeThreeDPlanarUv(new THREE.ExtrudeGeometry(floorShape, { depth: 0.08, bevelEnabled: false }));
	    const floorMosaicSpec = floorTexture?.userData?.backsplashMosaicSpec as Parameters<typeof mosaicPitchIn>[0] | null | undefined;
	    if (floorMosaicSpec) {
	      const pitch = mosaicPitchIn(floorMosaicSpec);
	      const positions = floorGeometry.getAttribute("position");
	      const uvs = floorGeometry.getAttribute("uv");
	      if (positions && uvs) {
	        const pattern = mosaicFloorPatternOrStraight(mosaicFloorPattern);
	        for (let index = 0; index < positions.count; index += 1) {
	          const uv = mosaicFloorUv(positions.getX(index) / INCH, positions.getY(index) / INCH, pitch.x, pitch.y, pattern);
	          uvs.setXY(index, uv.u, uv.v);
	        }
	        uvs.needsUpdate = true;
	      }
	      if (floorTexture) floorTexture.userData.mosaicFloorField = { geometry: floorGeometry, pattern };
	    }
	    const floorTint = floorSource?.proceduralFallback
	      ? (floorSource.materialColor || THREE_D_NEUTRAL_FLOOR_COLOR)
	      : (floorTexture ? "#ffffff" : (floorSource?.materialColor || materialDefaults.floor || THREE_D_NEUTRAL_FLOOR_COLOR));
	    const floorSurfaceMaterial = new THREE.MeshPhysicalMaterial({
	      color: floorTint,
	      map: floorTexture,
	      // Slight plank depth from the photo's own seams and grain; colour is untouched.
	      bumpMap: floorTexture,
	      bumpScale: floorTexture ? 0.02 : 0,
	      polygonOffset: true,
	      polygonOffsetFactor: 1,
	      polygonOffsetUnits: 1,
	      ...threeDPhysicalSurfaceProfile("flooring", Boolean(floorTexture)),
	    });
	    floorMaterial = floorSurfaceMaterial;
	    floorSurfaceMaterial.userData = {
	      selectedSurfaceRole: "flooring",
	      usesAuthoritativeProductImage: Boolean(floorSource && !floorSource.proceduralFallback),
	      representativePreview: Boolean(floorSource?.proceduralFallback),
	      materialOnlyNoGeometryChange: true,
	    };
	    const floor = new THREE.Mesh(
	      floorGeometry,
	      floorSurfaceMaterial,
	    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.08;
    floor.receiveShadow = false;
    threeScene.add(floor);
    if (floorSource?.proceduralFallback && catalogFlooringCardImageUrl?.trim()) {
      const cardAsset = resolveDesignerMaterialUrl(catalogFlooringCardImageUrl, typeof window !== "undefined" ? window.location.origin : null);
      if (cardAsset) {
        if (cardAsset.crossOrigin) textureLoader.setCrossOrigin(cardAsset.crossOrigin);
        textureLoader.load(cardAsset.url, (cardTexture) => {
          if (disposed || !floorMaterial) return;
          const sampled = sampleThreeDImageColor(cardTexture.image);
          cardTexture.dispose();
          if (!sampled) return;
          floorMaterial.color.set(sampled);
          floorMaterial.needsUpdate = true;
        });
      }
    }
    if (hybridPlanUnderlay && roomOverride) {
      const underlayGeometry = new THREE.ShapeGeometry(floorShape);
      underlayGeometry.computeBoundingBox();
      const bounds = underlayGeometry.boundingBox;
      const positions = underlayGeometry.getAttribute("position");
      const uvs = underlayGeometry.getAttribute("uv");
      if (bounds) {
        const spanX = Math.max(bounds.max.x - bounds.min.x, 0.0001);
        const spanY = Math.max(bounds.max.y - bounds.min.y, 0.0001);
        for (let index = 0; index < positions.count; index++) {
          uvs.setXY(index, (positions.getX(index) - bounds.min.x) / spanX, 1 - (positions.getY(index) - bounds.min.y) / spanY);
        }
        uvs.needsUpdate = true;
      }
      const underlay = new THREE.Mesh(
        underlayGeometry,
        new THREE.MeshBasicMaterial({ map: hybridPlanTexture(hybridPlanUnderlayModel(roomOverride, placed, openings)), transparent: true, opacity: 0.78, depthWrite: false, side: THREE.DoubleSide }),
      );
      underlay.rotation.x = -Math.PI / 2;
      underlay.position.y = 0.008;
      underlay.userData = { hybridPlanUnderlay: true, source: "authoritative-saved-plan" };
      threeScene.add(underlay);
    }

    // Room walls must remain visible as context without ever becoming opaque
    // screens over cabinetry when a mobile orbit moves the camera through them.
	    const wallMaterial = new THREE.MeshStandardMaterial({ color: hasRoomWallAppearance ? resolvedRoomWallAppearance.color : materialDefaults.wall, roughness: hasRoomWallAppearance ? resolvedRoomWallAppearance.roughness : 0.82, side: THREE.DoubleSide, transparent: true, opacity: showRoomContext ? (cutawayRoomWalls && !showSolidFrontWalls ? THREE_D_DESIGNER_WALL_OPACITY : THREE_D_WALL_OPACITY) : 0, depthWrite: THREE_D_WALL_DEPTH_WRITE });
	    const measuredWallSegments = threeDMeasuredWallSegments(roomOverride);
	    const rectangleWallSegments = polygon.map((start, index) => ({
	      id: `room-wall-${index}`,
	      start,
	      end: polygon[(index + 1) % polygon.length],
	      customWall: undefined,
	      interiorOnLeft: true,
	      length: start.distanceTo(polygon[(index + 1) % polygon.length]),
	      rotationY: Math.atan2(polygon[(index + 1) % polygon.length].y - start.y, polygon[(index + 1) % polygon.length].x - start.x),
	      heightIn: undefined as number | undefined,
	    }));
	    const measuredExplicitSegments = measuredWallSegments.map((segment) => ({
	      id: segment.id,
	      start: segment.start,
	      end: segment.end,
	      customWall: roomOverride?.customWalls?.find((wall) => wall.id === segment.id),
	      interiorOnLeft: customWallCabinetSide(roomOverride!, segment.id) === "left",
	      length: segment.length,
	      rotationY: segment.rotationY,
	      heightIn: segment.heightIn,
	    }));
	    const addedOntoRectangle = Boolean(roomOverride?.preserveCardinalWalls && measuredExplicitSegments.length);
	    const explicitWallSegments = addedOntoRectangle
	      ? [...rectangleWallSegments, ...measuredExplicitSegments]
	      : measuredExplicitSegments.length ? measuredExplicitSegments : rectangleWallSegments;
	    const miteredRoomWallOutlines = addedOntoRectangle
	      ? [
	          ...threeDMiteredRoomWallOutlines(rectangleWallSegments, true),
	          ...threeDMiteredRoomWallOutlines(measuredExplicitSegments, false),
	        ]
	      : threeDMiteredRoomWallOutlines(explicitWallSegments, !roomOverride?.openWallPath);
	    const roomWallMeshes: Array<{ mesh: THREE.Mesh; start: THREE.Vector2; end: THREE.Vector2 }> = [];
	    explicitWallSegments.forEach(({ start, end, customWall, heightIn }, index) => {
	      const outline = miteredRoomWallOutlines[index];
	      if (!outline) return;
	      const side = addedOntoRectangle
	        ? (index < rectangleWallSegments.length
	          ? threeDWallSideForPolygonEdge(index, rectangleWallSegments.length, start, end, room)
	          : (customWall?.id as WallSide) ?? threeDWallSideForEdge(start, end, room))
	        : threeDWallSideForPolygonEdge(index, explicitWallSegments.length, start, end, room);
	      const customWallHeight = heightIn ?? customWall?.height;
	      const sideWallHeight = (typeof customWallHeight === "number" ? customWallHeight : wallHeights[side]) * INCH;
	      const wallHoles = threeDWallOpeningHoles(openings, {
	        side,
	        customWallId: customWall?.id ?? null,
	        // The authored segment is the finished room-facing surface, which is
	        // the same datum openingTransform measures from.
	        faceStart: { x: start.x / INCH, y: -start.y / INCH },
	        faceEnd: { x: end.x / INCH, y: -end.y / INCH },
	      }, room);
	      const freestandingAddedWall = Boolean(addedOntoRectangle && customWall);
	      const wallSurface = wallMaterial.clone();
	      if (freestandingAddedWall && showRoomContext) {
	        wallSurface.opacity = THREE_D_WALL_OPACITY;
	        wallSurface.depthWrite = true;
	      }
	      const wall = new THREE.Mesh(threeDMiteredRoomWallGeometry(outline.corners, sideWallHeight, wallHoles), wallSurface);
	      wall.userData = {
	        roomWall: true,
	        physicalWallSide: side,
	        customWallId: customWall?.id ?? null,
	        freestandingAddedWall,
	        wallHeightIn: typeof customWallHeight === "number" ? customWallHeight : wallHeights[side],
	        wallThicknessIn: ROOM_WALL_THICKNESS_IN,
	        miteredStart: outline.miteredStart,
	        miteredEnd: outline.miteredEnd,
	        roomWallColor: hasRoomWallAppearance ? resolvedRoomWallAppearance.color : materialDefaults.wall,
	        roomWallTexture: hasRoomWallAppearance ? resolvedRoomWallAppearance.texture : null,
	      };
	      threeScene.add(wall);
	      roomWallMeshes.push({ mesh: wall, start, end });
	    });
	    const dollhouseInputs = roomWallMeshes.map(({ mesh, start, end }) => ({
	      side: String(mesh.userData.physicalWallSide ?? ""),
	      start: { x: start.x, y: start.y },
	      end: { x: end.x, y: end.y },
	    }));
	    const dollhouseComputed = threeDDollhouseWallFrames(dollhouseInputs);
	    let dollhouseFrameIndex = 0;
	    const dollhouseFrames = dollhouseInputs.flatMap((input, index) => {
	      const length = Math.hypot(input.end.x - input.start.x, (-input.end.y) - (-input.start.y));
	      if (length < 1e-6) return [];
	      const frame = dollhouseComputed[dollhouseFrameIndex];
	      dollhouseFrameIndex += 1;
	      const mesh = roomWallMeshes[index]?.mesh;
	      return frame && mesh ? [{ mesh, frame }] : [];
	    });
	    const dollhouseWallFrames = dollhouseFrames.map((entry) => entry.frame);
	    const dollhouseBounds = new THREE.Box3();
	    const dollhouseCenter = new THREE.Vector3();
    // Keep the floor visually warm and uncluttered; physical room edges and
    // cabinet shadows provide scale better than a generic editor grid.
    // A soft contact wash under the furniture, sized to the room's own footprint
    // rather than a fixed fraction of its longest side. The old fixed 32% circle,
    // stretched 1.35 x 0.72, drew one big grey oval across an almost empty floor —
    // which the owner read as a shadow that belonged to nothing.
    const floorContact = new THREE.Mesh(
      new THREE.PlaneGeometry(room.width * INCH, room.depth * INCH),
      new THREE.MeshBasicMaterial({ color: "#3a332c", transparent: true, opacity: 0.012, depthWrite: false }),
    );
    floorContact.rotation.x = -Math.PI / 2;
    // Use the actual wall endpoints; custom open-wall rooms can extend into
    // negative Z and should not have their contact shadow offset elsewhere.
    const fallbackWallBounds = { minX: 0, maxX: room.width * INCH, minZ: 0, maxZ: room.depth * INCH };
    const wallBounds = explicitWallSegments.reduce((bounds, segment) => ({
      minX: Math.min(bounds.minX, segment.start.x, segment.end.x),
      maxX: Math.max(bounds.maxX, segment.start.x, segment.end.x),
      minZ: Math.min(bounds.minZ, -segment.start.y, -segment.end.y),
      maxZ: Math.max(bounds.maxZ, -segment.start.y, -segment.end.y),
    }), explicitWallSegments.length
      ? { minX: Number.POSITIVE_INFINITY, maxX: Number.NEGATIVE_INFINITY, minZ: Number.POSITIVE_INFINITY, maxZ: Number.NEGATIVE_INFINITY }
      : fallbackWallBounds);
    floorContact.position.set((wallBounds.minX + wallBounds.maxX) / 2, 0.006, (wallBounds.minZ + wallBounds.maxZ) / 2);
    floorContact.userData = { presentationContactShadow: true };
    threeScene.add(floorContact);

	    const catalogRoot = new THREE.Group();
		    const cursor = { back: 3, left: 3, right: 3, front: 3 };
		    const finish = resolvedCabinetFinish;
		    const visibleCabinetFinishOverrides = selectedCabinetPreviewFinish ? undefined : cabinetFinishOverrides;
	    const fittedFillerToeKickSuppressions = renderExistingDesign
	      ? threeDFittedFillerToeKickSuppressionUids(renderedPlaced)
	      : new Set<string>();
	    const continuousToeKickSegments = renderExistingDesign && toeKick
	      ? threeDContinuousToeKickSegments(renderedPlaced, room)
	      : [];
	    const continuousToeKickMemberUids = new Set(continuousToeKickSegments.flatMap((segment) => segment.memberUids));
	    const hasAnyDoorSample = Boolean(activeDoorTexture || Object.values(cabinetDoorSampleUrls ?? {}).some(Boolean));
	    setDoorTextureState(hasAnyDoorSample ? "loading" : "not-requested");
	    catalogRoot.userData.sceneInput = threeDSceneInputDiagnostics(renderedPlaced, activeDoorTexture, catalogRoomSceneUrl);
	    catalogRoot.userData.administrationVisualReference = {
      roomSceneUrl: catalogRoomSceneUrl ?? null,
      renderedAsBackdropOrGeometry: false,
	      purpose: "material-and-lighting-reference-only",
	    };
	    catalogRoot.userData.selectedSurfaceMaterialReferences = {
	      countertopImageUrl: catalogCountertopImageUrl ?? null,
	      flooringImageUrl: catalogFlooringImageUrl ?? null,
	      backsplashImageUrl: catalogBacksplashImageUrl ?? null,
	      backsplashRenderedOnMeasuredSurfaces: backsplashSegments.length,
	      backsplashHeightMode,
	      countertopBacksplashHeightIn,
	      countertopUpstandRenderedOnSupportedSurfaces: countertopUpstandSegments.length,
	      materialOnlyNoGeometryChange: true,
	    };
	    catalogRoot.userData.renderQuality = { ...renderQuality, geometryOrCameraChanges: false };
	    backsplashRoot = catalogRoot;
    const updateDoorTextureState = (state: "loading" | "loaded" | "failed") => {
      if (!disposed) setDoorTextureState(state);
	    };
	    if (renderExistingDesign) {
	      const sharedStandardCountertopSurfaces = threeDStandardCountertopSurfaces(room, renderedPlaced, island, ponyWalls);
	      for (const cabinet of renderedPlaced) {
	        if (!shouldRenderSavedSceneCabinet(cabinet, renderedPlaced)) continue;
	        const baseSku = existingCabinetSku(cabinet, room, renderedPlaced);
	        const transitionFootprint = angledWallTransitionFootprint(cabinet, room, renderedPlaced);
        const sku = {
          ...baseSku,
          catalogImageUrl: resolvedPlacedCabinetFrontVisual(cabinet, cabinetFrontVisuals, baseSku.catalogImageUrl),
	          fillerTransitionFootprint: transitionFootprint,
          ...(isWallAngleEndCabinet(cabinet)
            ? { wallAngleEndHand: wallAngleEndHandForPlacement(cabinet, room, renderedPlaced) }
            : {}),
        };
	        const cabinetFinish = resolvedPlacedCabinetFinish(cabinet, visibleCabinetFinishOverrides, finish);
        const cabinetDoorProfile = resolvedPlacedCabinetDoorProfile(cabinet, cabinetDoorProfiles, resolvedDoorProfile);
        const cabinetDoorTexture = resolvedPlacedCabinetDoorSampleUrl(cabinet, cabinetDoorSampleUrls, catalogDoorSampleUrl, renderExistingDesign);
	        const transform = /^HOOD[-_]?/i.test(cabinet.masterCode ?? "")
	          ? savedRangeHoodTransform(cabinet, renderedPlaced, room)
          : existingCabinetTransform(cabinet, room, renderedPlaced);
	        const hasExactFarmhouseFixture = sinks.some((sink) => (
	          sink.cabinetUid === cabinet.uid
	          && sink.type === "farmhouse"
	          && Boolean(sink.pelicanProfileId)
	        ));
		        // Every saved counter-bearing base is rendered once from
		        // `countertopSurfaces` below. That shared source preserves complete
		        // LSB/ERB tops, one uninterrupted slab per touching run, and real
		        // gaps at appliances without stacking a rectangular top per box.
		        // A base whose footprint no shared slab covers (free-standing box
		        // snapped to a wall by the run builder) keeps its own top.
		        const sharedCountertopSurface = bearsCountertop(cabinet)
		          && sharedStandardCountertopSurfaces.some((surface) => countertopSurfaceCoversCabinet(surface, cabinet));
		        addCabinet(catalogRoot, sku, null, cursor, room.width, room.depth, cabinetFinish, materialDefaults.countertop, cabinetDoorProfile ?? undefined, transform, cabinetDoorTexture, updateDoorTextureState, {
		          countertop: countertopTexture,
		          suppressCountertop: sharedCountertopSurface,
		          selectedToeKick: toeKick,
		          suppressContinuousBaseToeKick: continuousToeKickMemberUids.has(cabinet.uid),
		          suppressFittedFillerToeKick: fittedFillerToeKickSuppressions.has(cabinet.uid),
		          suppressFarmhouseSinkPlaceholder: hasExactFarmhouseFixture,
		          hardwareStyleId,
		          hardwareAccent,
		          hardwareFinish,
		          pullBlocked: catalogPullIsBlocked(hardwarePullLengthIn, cabinet),
		          drawerSampleUrl: cabinet.placement === "wall" ? null : cabinetDrawerSampleUrls?.[cabinet.uid] ?? null,
		          faceSourceKind: cabinetFaceSourceKinds?.[cabinet.uid],
		          faceCrop: cabinetFaceCrops?.[cabinet.uid] ?? null,
		          maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
	        });
	        if (cabinet.masterTracConceptStorage || cabinet.masterTracStorageItems) {
	          const fixedTopIn = renderedPlaced.find((board) => board.masterTracTowerId === cabinet.masterTracTowerId
	            && board.masterTracTowerBayIndex === cabinet.masterTracTowerBayIndex && board.masterTracTowerRole === "fixed-top")?.mountBottom;
		          addMasterTracConceptStorage(catalogRoot, cabinet, room, fixedTopIn ?? undefined);
		        }
		      }
	      if (toeKick && continuousToeKickSegments.length > 0) {
	        addThreeDContinuousToeKicks(catalogRoot, continuousToeKickSegments, room, visibleCabinetFinishOverrides, finish);
	      }
	      addThreeDStandardCountertops(catalogRoot, room, renderedPlaced, materialDefaults.countertop, countertopTexture, island, ponyWalls, sinks);
	      if (roomOverride) {
	        addThreeDMeasuredWallMiterCountertops(catalogRoot, roomOverride, renderedPlaced, materialDefaults.countertop, countertopTexture, sinks);
	        addThreeDPeninsulaCountertops(catalogRoot, roomOverride, renderedPlaced, materialDefaults.countertop, countertopTexture, sinks);
	      }
	      addThreeDGlassStackerRearSupports(catalogRoot, renderedPlaced, room, visibleCabinetFinishOverrides, finish);
	      if (crown) addThreeDCrownMolding(catalogRoot, renderedPlaced, room, visibleCabinetFinishOverrides, finish);
	    } else {
      for (const suggestion of validSuggestions) {
        if (!suggestion.sku) continue;
	        addCabinet(catalogRoot, suggestion.sku, suggestion.zone.wallKey, cursor, room.width, room.depth, finish, materialDefaults.countertop, resolvedDoorProfile ?? undefined, undefined, activeDoorTexture, updateDoorTextureState, { countertop: countertopTexture, selectedToeKick: toeKick, hardwareStyleId, hardwareAccent, hardwareFinish, pullBlocked: catalogPullIsBlocked(hardwarePullLengthIn, { width: Number(suggestion.sku.width) || null, height: Number(suggestion.sku.height) || null }), drawerSampleUrl: suggestion.sku.placementType === "wall" ? null : activeDrawerTexture, faceSourceKind: activeFaceSourceKind, faceCrop: catalogFaceCrop ?? null, maxAnisotropy: renderer.capabilities.getMaxAnisotropy() });
	      }
	    }
	    if (countertopUpstandSegments.length > 0) {
	      addThreeDCountertopUpstands(catalogRoot, countertopUpstandSegments, backsplashRoom, countertopTexture, materialDefaults.countertop);
	    }
	    if (backsplashTexture && backsplashSegments.length > 0 && !backsplashImageFailed) {
	      addThreeDBacksplash(catalogRoot, backsplashSegments, backsplashRoom, backsplashTexture);
	    }
	    if (renderExistingDesign && renderedPlaced.length > 0) addThreeDBaseboards(catalogRoot, renderedPlaced, openings, backsplashRoom);
	    for (const opening of openings) {
	      // The clear-view control must reveal the narrow reach-in behind its four
	      // architectural leaves. Keep every ordinary kitchen/window opening intact.
	      if (!showRoomContext && opening.kind === "door" && opening.doorStyle === "bifold") continue;
      addWallOpening(catalogRoot, opening, room, undefined, windowSceneKind, windowFrameStyle);
	    }
    const faucetCountertops = applyApronFrontCountertopNotches(
      countertopSurfaces(renderedPlaced, room, island, ponyWalls),
      sinks,
    );
    for (const sink of sinks) addSinkFixture(catalogRoot, sink, resolveDeckFaucetPlacement(sink, room, openings, faucetCountertops), { bottomGridSurfaceNames });
    for (const potFiller of potFillers) {
      const mountedRange = potFillerMountedRange(potFiller, placed, room, island);
      if (mountedRange) addPotFillerFixture(catalogRoot, potFiller, mountedRange, room);
    }
		    if (island) addIslandZone(
		      catalogRoot,
		      island,
		      placed,
		      catalogIslandCountertopColor ?? materialDefaults.countertop,
		      islandCountertopTexture,
		      sinks,
		    );
	    for (const ponyWall of ponyWalls) addPonyWall(catalogRoot, ponyWall, room, ponyWalls);
    for (const furnitureItem of furniture) addFurniture(catalogRoot, furnitureItem, furnitureItem.uid === selectedFurnitureUid, furniture);
	    threeScene.add(catalogRoot);
	    threeScene.traverse((node) => {
	      node.castShadow = false;
	      node.receiveShadow = false;
	    });
	    renderer.shadowMap.enabled = false;
    catalogRootRef.current = catalogRoot;
	    rendererRef.current = renderer;
	    sceneRef.current = threeScene;
	    cameraRef.current = camera;
	    setCameraReadyKey((current) => current + 1);


	    let frame = 0;
	    let readyFrame = 0;
	    let firstFramePainted = false;
	    const render = () => {
	      frame = requestAnimationFrame(render);
	      controls.update();
	      if (cutawayRoomWalls && showRoomContext && !showSolidFrontWalls) {
	        const hiddenSides = new Set<string>();
	        for (const { mesh, frame: wallFrame } of dollhouseFrames) {
	          const freestanding = mesh.userData.freestandingAddedWall === true;
	          const hide = freestanding
	            ? threeDWallObscuresOrbitTarget(
	              { x: wallFrame.startX, y: -wallFrame.startZ },
	              { x: wallFrame.endX, y: -wallFrame.endZ },
	              camera.position,
	              controls.target,
	            )
	            : threeDDollhouseWallHidesFromCamera(wallFrame, camera.position);
	          mesh.visible = !hide;
	          if (hide && wallFrame.side) hiddenSides.add(wallFrame.side);
	        }
	        catalogRoot.updateMatrixWorld(true);
	        for (const child of catalogRoot.children) {
	          const center = threeDDollhouseObjectCenter(child, dollhouseBounds, dollhouseCenter);
	          const mounted = center ? threeDDollhouseMountWalls(center, dollhouseWallFrames) : [];
	          setThreeDDollhouseHidden(child, threeDDollhouseHidesWithWall(child) && mounted.some((side) => hiddenSides.has(side)));
	        }
	      }
	      renderer.render(threeScene, camera);
	      if (!firstFramePainted) {
	        firstFramePainted = true;
	        readyFrame = requestAnimationFrame(() => onGeometryRenderedRef.current?.());
	      }
	    };
    render();
    const resizeObserver = new ResizeObserver(() => {
      const width = Math.max(280, mount.clientWidth);
      const height = Math.max(280, mount.clientHeight || 420);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      sizeThreeDRenderer(renderer, width, height, Math.min(window.devicePixelRatio, renderQuality.pixelRatioCap));
    });
    resizeObserver.observe(mount);
	    return () => {
	      disposed = true;
	      cancelAnimationFrame(frame);
	      cancelAnimationFrame(readyFrame);
	      resizeObserver.disconnect();
      detachContextRecovery();
      cameraViewRef.current = {
        preset: cameraPreset,
        resetKey,
        roomFrameKey,
        position: camera.position.clone(),
        target: controls.target.clone(),
        zoom: camera.zoom,
      };
      // Only the scene contents and per-build helpers go away here. The renderer,
      // its canvas, and the WebGL context are owned by the mount-only effect above,
      // so the frame on screen survives until the rebuilt scene paints over it.
	      controls.dispose();
	      disposeObject(threeScene);
	      environmentTarget.dispose();
	      pmremGenerator.dispose();
      if (rendererRef.current === renderer) rendererRef.current = null;
      if (sceneRef.current === threeScene) sceneRef.current = null;
      if (cameraRef.current === camera) cameraRef.current = null;
      if (controlsRef.current === controls) controlsRef.current = null;
      if (catalogRootRef.current === catalogRoot) catalogRootRef.current = null;
    };
  }, [webglUnavailable, webglContextGeneration, scene, validSuggestions, placed, crown, toeKick, roomOverride, openings, sinks, potFillers, island, furniture, selectedFurnitureUid, ponyWalls, renderExistingDesign, resetKey, cameraPreset, showRoomContext, showSolidFrontWalls, cutawayRoomWalls, hybridPlanUnderlay, wallHeightIn, wallHeights, resolvedCabinetFinish, studioLights, cabinetPreviewFinishId, cabinetFinishOverrides, cabinetDoorProfiles, cabinetDoorSampleUrls, cabinetDrawerSampleUrls, cabinetFaceSourceKinds, cabinetFaceCrops, catalogFaceCrop, cabinetFrontVisuals, catalogDrawerSampleUrl, catalogFaceSourceKind, countertopFinish, cabinetFinish, catalogDoorSampleUrl, catalogRoomSceneUrl, hardwareStyleId, hardwareAccent, hardwareFinish, hardwarePullLengthIn, catalogCountertopName, catalogCountertopProductId, catalogIslandCountertopName, catalogIslandCountertopProductId, catalogIslandCountertopColor, catalogFlooringName, catalogFlooringProductId, catalogFlooringCategory, catalogFlooringSubCategory, catalogFlooringSize, catalogBacksplashName, catalogBacksplashProductId, catalogBacksplashSize, catalogBacksplashCategory, catalogBacksplashSubCategory, backsplashHeightMode, countertopBacksplashHeightIn, catalogCountertopImageUrl, catalogIslandCountertopImageUrl, catalogFlooringImageUrl, catalogFlooringCardImageUrl, flooringRotationDeg, mosaicFloorPattern, catalogBacksplashImageUrl, catalogBacksplashCardImageUrl, catalogBacksplashMaterialImageUrl, catalogFlooringMaterialImageUrl, bottomGridSurfaceNames]);

  // A catalog filler has already passed geometry/collision validation before this
	  // cue runs. Animate only its visual group, so the final coordinates and the
	  // saved plan remain authoritative while the user sees it settle into the seam.
	  useEffect(() => {
	    if (!fillerInsertionTransition || typeof window === "undefined") return undefined;
	    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
	    const root = catalogRootRef.current;
	    if (!root) return undefined;
	    const requested = new Set(fillerInsertionTransition.uids);
	    const targets = root.children.filter((node) => requested.has(String(node.userData.placedUid)));
	    if (targets.length === 0) return undefined;

	    const origins = targets.map((target) => ({
	      target,
	      position: target.position.clone(),
	      scale: target.scale.clone(),
	    }));
	    for (const { target, position, scale } of origins) {
	      target.position.set(position.x, position.y - 0.045, position.z);
	      target.scale.set(scale.x * 0.9, scale.y * 0.9, scale.z * 0.9);
	    }
    const durationMs = 280;
    let frame = 0;
    let startedAt = 0;
    const animate = (now: number) => {
      if (!startedAt) startedAt = now;
      const progress = Math.min(1, (now - startedAt) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      for (const { target, position, scale } of origins) {
        target.position.set(position.x, position.y - 0.045 * (1 - eased), position.z);
        target.scale.set(scale.x * (0.9 + 0.1 * eased), scale.y * (0.9 + 0.1 * eased), scale.z * (0.9 + 0.1 * eased));
      }
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(frame);
      for (const { target, position, scale } of origins) {
        target.position.copy(position);
        target.scale.copy(scale);
      }
    };
	  }, [fillerInsertionTransition?.key]);

	  useEffect(() => {
    const root = catalogRootRef.current;
    const removeOutline = () => {
      const current = attributesOutlineRef.current;
      if (!current) return;
      current.parent?.remove(current);
      current.geometry.dispose();
      const materials = Array.isArray(current.material) ? current.material : [current.material];
      materials.forEach((material) => material.dispose());
      attributesOutlineRef.current = null;
    };
    removeOutline();
    if (!root || !attributesTargetUid) return undefined;
    const target = root.children.find((node) => node.userData.placedUid === attributesTargetUid);
    if (!target) return undefined;
    const outline = new THREE.BoxHelper(target, new THREE.Color("#d4a75a"));
    outline.name = "cabinet-attributes-target-outline";
    outline.userData = { cabinetAttributesTarget: true, placedUid: attributesTargetUid };
    outline.renderOrder = 1000;
    const materials = Array.isArray(outline.material) ? outline.material : [outline.material];
    materials.forEach((material) => {
      material.depthTest = false;
      material.transparent = true;
      material.opacity = 0.98;
    });
    outline.update();
    root.add(outline);
    attributesOutlineRef.current = outline;
    return removeOutline;
  }, [attributesTargetUid, cameraReadyKey]);

  // Part 1: red outline on every placed cabinet with no price on the active
  // line. Shared by the Designer and the Continuous Wall Builder because both
  // render through this component.
  const missingPriceKey = missingPriceUids ? Array.from(missingPriceUids).sort().join("|") : "";
  useEffect(() => {
    const root = catalogRootRef.current;
    const removeOutlines = () => {
      for (const current of missingPriceOutlinesRef.current) {
        current.parent?.remove(current);
        current.geometry.dispose();
        const materials = Array.isArray(current.material) ? current.material : [current.material];
        materials.forEach((material) => material.dispose());
      }
      missingPriceOutlinesRef.current = [];
    };
    removeOutlines();
    if (!root || !missingPriceKey) return undefined;
    for (const uid of missingPriceKey.split("|")) {
      const target = root.children.find((node) => node.userData.placedUid === uid);
      if (!target) continue;
      const outline = new THREE.BoxHelper(target, new THREE.Color("#dc2626"));
      outline.name = "cabinet-price-missing-outline";
      outline.userData = { priceMissing: true, placedUid: uid };
      outline.renderOrder = 999;
      const materials = Array.isArray(outline.material) ? outline.material : [outline.material];
      materials.forEach((material) => {
        material.depthTest = false;
        material.transparent = true;
        material.opacity = 0.98;
      });
      outline.update();
      root.add(outline);
      missingPriceOutlinesRef.current.push(outline);
    }
    return removeOutlines;
  }, [missingPriceKey, cameraReadyKey, placed]);
  const downloadImage = () => {
    const renderer = rendererRef.current;
    const threeScene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !threeScene || !camera) return;
    const currentSize = new THREE.Vector2();
    renderer.getSize(currentSize);
    const currentPixelRatio = renderer.getPixelRatio();
    const { width: exportWidth, height: exportHeight } = THREE_D_EXPORT_SIZE;
    renderer.setPixelRatio(1);
    renderer.setSize(exportWidth, exportHeight, false);
    camera.aspect = exportWidth / exportHeight;
    camera.updateProjectionMatrix();
    renderer.render(threeScene, camera);
    const download = document.createElement("a");
    download.href = renderer.domElement.toDataURL("image/png");
    download.download = `cabinet-dealz-3d-room-${Date.now()}.png`;
    download.click();
    renderer.setPixelRatio(currentPixelRatio);
    renderer.setSize(currentSize.x, currentSize.y, false);
    camera.aspect = currentSize.x / currentSize.y;
    camera.updateProjectionMatrix();
  };

  const captureShareThumbnail = (): string | null => {
    const renderer = rendererRef.current;
    const threeScene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !threeScene || !camera) return null;
    const currentSize = new THREE.Vector2();
    renderer.getSize(currentSize);
    const currentPixelRatio = renderer.getPixelRatio();
    const exportWidth = 640;
    const exportHeight = 360;
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(exportWidth, exportHeight, false);
      camera.aspect = exportWidth / exportHeight;
      camera.updateProjectionMatrix();
      renderer.render(threeScene, camera);
      return renderer.domElement.toDataURL("image/jpeg", 0.82);
    } catch {
      return null;
    } finally {
      renderer.setPixelRatio(currentPixelRatio);
      renderer.setSize(currentSize.x, currentSize.y, false);
      camera.aspect = currentSize.x / currentSize.y;
      camera.updateProjectionMatrix();
    }
  };

  const capturePhotoRenderReference = (): string | null => {
    const renderer = rendererRef.current;
    const threeScene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !threeScene || !camera) return null;
    const currentSize = new THREE.Vector2();
    renderer.getSize(currentSize);
    const currentPixelRatio = renderer.getPixelRatio();
    const maximumAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const materialMaps: THREE.Texture[] = [];
    try {
      renderer.setPixelRatio(1);
      // This is an exact-scene offline capture, not an AI reference screenshot.
      // The larger locked canvas and supersampled material filtering are deliberately
      // separate from interactive mobile quality tiers while the scene and camera stay
      // untouched.
      renderer.setSize(2560, 1440, false);
      threeScene.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        materials.forEach((material) => {
          if (!(material instanceof THREE.Material)) return;
          const candidate = material as THREE.MeshStandardMaterial;
          [candidate.map, candidate.normalMap, candidate.roughnessMap, candidate.metalnessMap].forEach((map) => {
            if (!map) return;
            map.anisotropy = maximumAnisotropy;
            map.needsUpdate = true;
            materialMaps.push(map);
          });
        });
      });
      camera.aspect = 2560 / 1440;
      camera.updateProjectionMatrix();
      // The Gemini layout source is a clear cabinet crop. The user-facing 3D
      // viewer stays unchanged; only these two offline capture frames exclude
      // the editor's room-wall planes so no transparent/ghost wall can mask a
      // glass stacker or be mistaken for an architectural wall in the result.
      return captureWithRoomWallsHidden(threeScene, () => {
        // Render twice to settle PBR textures, shadows, and the PMREM environment.
        renderer.render(threeScene, camera);
        renderer.render(threeScene, camera);
        return renderer.domElement.toDataURL("image/jpeg", 0.98);
      });
    } catch {
      return null;
    } finally {
      renderer.setPixelRatio(currentPixelRatio);
      renderer.setSize(currentSize.x, currentSize.y, false);
      camera.aspect = currentSize.x / currentSize.y;
      camera.updateProjectionMatrix();
      materialMaps.forEach((map) => { map.needsUpdate = true; });
    }
  };

  const GOOGLE_IMAGE_TEST_MAX_DATA_URL_CHARS = 650_000;

  /**
   * The exact 2560×1440 preview remains the on-screen reference. The Google
   * request gets the same camera and rendered scene resampled to its supported
   * 1K 16:9 input. Its transport encoding is progressively compressed until it
   * stays below the live browser gateway's safe request budget.
   */
  const compactGoogleImageTestInput = (dataUrl: string): Promise<string> => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 1920;
      canvas.height = 1080;
      const context = canvas.getContext("2d");
      if (!context) { reject(new Error("The Google test image could not be prepared.")); return; }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.68, 0.58, 0.48, 0.38, 0.3]) {
        const compact = canvas.toDataURL("image/jpeg", quality);
        if (compact.length <= GOOGLE_IMAGE_TEST_MAX_DATA_URL_CHARS) {
          resolve(compact);
          return;
        }
      }
      reject(new Error("The locked Google test image is too large to send safely. Please try again after simplifying the active 3D view."));
    };
    image.onerror = () => reject(new Error("The locked Google test image could not be prepared."));
    image.src = dataUrl;
  });

  const createPathTracePreview = async () => {
    if (!isPhotoQualityTest || !IN_HOUSE_PATH_TRACE_ENABLED) return;
    if (colorGate && colorGate.status !== "pass") {
      toast.error(`${colorGate.label}. Photo renders stay blocked until the swatch matches. The 3D kitchen still shows the closest door.`);
      return;
    }
    if (!colorGate) {
      toast.error("The door color check is still running. Wait a moment, then try the production render again.");
      return;
    }
    if (!photoRenderDoorReference.ready) {
      toast.error(photoRenderDoorReference.message);
      return;
    }
    const sourceScene = sceneRef.current;
    const sourceCamera = cameraRef.current;
    const referenceUrl = captureShareThumbnail();
    const pathTraceRoom = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    if (!sourceScene || !sourceCamera || !referenceUrl) {
      toast.error("The current 3D view is still loading. Try the production-render test again in a moment.");
      return;
    }
    let renderer: THREE.WebGLRenderer | null = null;
    let pathTracer: WebGLPathTracer | null = null;
    let productionEnvironment: THREE.Texture | null = null;
    let denoiseMaterial: DenoiseMaterial | null = null;
    let denoiseQuad: FullScreenQuad | null = null;
    const convertedMaterials: THREE.Material[] = [];
    let contextLost = false;
    let copyMaterial: THREE.MeshBasicMaterial | null = null;
    const canvasIsBlack = (source: HTMLCanvasElement) => {
      const probe = document.createElement("canvas");
      probe.width = 64;
      probe.height = 36;
      const ctx = probe.getContext("2d");
      if (!ctx) return false;
      ctx.drawImage(source, 0, 0, probe.width, probe.height);
      const data = ctx.getImageData(0, 0, probe.width, probe.height).data;
      let total = 0;
      for (let i = 0; i < data.length; i += 4) total += data[i] + data[i + 1] + data[i + 2];
      return total / (data.length / 4 * 3) < 4;
    };
    setPathTracePreviewBusy(true);
    setPathTracePreviewProgress(0);
    setPathTracePreviewError(null);
    try {
      const canvas = document.createElement("canvas");
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, preserveDrawingBuffer: true });
      if (!renderer.capabilities.isWebGL2) throw new Error("This browser does not support the WebGL2 renderer required for the production-render test.");
      // Path tracing needs float render targets. Not every computer has them, so
      // when they are missing (or the result is black) the same scene is rendered
      // with the standard renderer the Designer itself uses.
      const canPathTrace = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
      renderer.getContext().canvas.addEventListener("webglcontextlost", () => { contextLost = true; });
      renderer.setPixelRatio(1);
      renderer.setSize(THREE_D_PATH_TRACE_PREVIEW.width, THREE_D_PATH_TRACE_PREVIEW.height, false);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = studioLights.exposure;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const pathTraceScene = sourceScene.clone(true);
      pathTraceScene.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const sourceMaterials = Array.isArray(node.material) ? node.material : [node.material];
        const compatibleMaterials = sourceMaterials.map(pathTraceCompatibleMaterial);
        compatibleMaterials.forEach((material) => convertedMaterials.push(material));
        node.material = Array.isArray(node.material) ? compatibleMaterials : compatibleMaterials[0];
      });
      const pathTraceCamera = sourceCamera.clone();
      pathTraceCamera.aspect = THREE_D_PATH_TRACE_PREVIEW.width / THREE_D_PATH_TRACE_PREVIEW.height;
      pathTraceCamera.updateProjectionMatrix();
      productionEnvironment = await new RGBELoader().loadAsync(THREE_D_PRODUCTION_HDRI_URL);
      productionEnvironment.mapping = THREE.EquirectangularReflectionMapping;
      pathTraceScene.environment = productionEnvironment;
      pathTraceScene.background = new THREE.Color("#f7f4ee");
      addThreeDProductionLightRig(
        pathTraceScene,
        pathTraceRoom.width * INCH,
        pathTraceRoom.depth * INCH,
        Math.max(...Object.values(wallHeights)) * INCH,
      );

      let usedStandardRender = false;
      try {
        if (!canPathTrace) throw new Error("float render targets unavailable");
        pathTracer = new WebGLPathTracer(renderer);
        pathTracer.bounces = THREE_D_PATH_TRACE_PREVIEW.bounces;
        pathTracer.multipleImportanceSampling = true;
        pathTracer.filterGlossyFactor = 0.24;
        pathTracer.minSamples = 1;
        pathTracer.renderDelay = 0;
        pathTracer.fadeDuration = 0;
        pathTracer.dynamicLowRes = false;
        pathTracer.rasterizeScene = false;
        pathTracer.renderToCanvas = false;
        pathTracer.tiles.set(2, 2);
        pathTracer.setScene(pathTraceScene, pathTraceCamera);
        for (let sample = 0; sample < THREE_D_PATH_TRACE_PREVIEW.samples; sample += 1) {
          pathTracer.renderSample();
          if ((sample + 1) % 8 === 0 || sample + 1 === THREE_D_PATH_TRACE_PREVIEW.samples) {
            setPathTracePreviewProgress(Math.round(((sample + 1) / THREE_D_PATH_TRACE_PREVIEW.samples) * 100));
          }
          await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
        }
        denoiseMaterial = new DenoiseMaterial({
          map: pathTracer.target.texture,
          sigma: THREE_D_PATH_TRACE_PREVIEW.denoise.sigma,
          kSigma: THREE_D_PATH_TRACE_PREVIEW.denoise.kSigma,
          threshold: THREE_D_PATH_TRACE_PREVIEW.denoise.threshold,
        });
        denoiseQuad = new FullScreenQuad(denoiseMaterial);
        renderer.setRenderTarget(null);
        renderer.autoClear = true;
        renderer.clear();
        denoiseQuad.render(renderer);
        if (contextLost) throw new Error("graphics context was lost");
        if (canvasIsBlack(canvas)) {
          // Denoise pass produced nothing: show the raw path-traced samples instead.
          denoiseQuad.dispose();
          copyMaterial = new THREE.MeshBasicMaterial({ map: pathTracer.target.texture, toneMapped: false });
          denoiseQuad = new FullScreenQuad(copyMaterial);
          renderer.clear();
          denoiseQuad.render(renderer);
          if (canvasIsBlack(canvas)) {
            throw new Error("path-traced image was black");
          }
        }

      } catch (pathTraceFailure) {
        console.warn("[production-render-test] path tracing unavailable, using standard render", pathTraceFailure);
        if (contextLost) throw new Error("The browser reset its graphics session during the test. Close other 3D tabs and try again.");
        pathTracer?.dispose();
        pathTracer = null;
        denoiseQuad?.dispose();
        denoiseQuad = null;
        renderer.setRenderTarget(null);
        renderer.autoClear = true;
        renderer.shadowMap.enabled = false;
        renderer.clear();
        renderer.render(pathTraceScene, pathTraceCamera);
        usedStandardRender = true;
        if (canvasIsBlack(canvas)) throw new Error("The production-render test could not draw the scene on this browser. Nothing was saved.");
      }
      const renderUrl = canvas.toDataURL("image/jpeg", 0.98);
      if (usedStandardRender) toast.message("Rendered with the standard 3D renderer at 1920×1080 (path tracing is not available on this browser).");
      setPathTracePreview({ referenceUrl, renderUrl });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The production-render test could not create a path-traced image.";
      setPathTracePreviewError(message);
      toast.error(message);
    } finally {
      pathTracer?.dispose();
      productionEnvironment?.dispose();
      denoiseQuad?.dispose();
      denoiseMaterial?.dispose();
      copyMaterial?.dispose();
      convertedMaterials.forEach((material) => material.dispose());
      renderer?.dispose();
      // dispose() alone leaves the browser graphics context open; release it so the
      // interactive 3D view can always create its own.
      renderer?.forceContextLoss();
      setPathTracePreviewBusy(false);
      setPathTracePreviewProgress(0);
    }
  };

  const zoomViewer = (direction: "in" | "out") => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const roomDimensions = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    const maxSpan = Math.max(roomDimensions.width, roomDimensions.depth) * INCH;
    const currentDistance = camera.position.distanceTo(controls.target);
    const nextDistance = threeDViewerZoomDistance(currentDistance, threeDCameraDistanceLimits(maxSpan), direction);
    const offset = camera.position.clone().sub(controls.target);
    if (offset.lengthSq() < 0.000001) return;
    camera.position.copy(controls.target.clone().add(offset.normalize().multiplyScalar(nextDistance)));
    controls.update();
    setAutoRotate(false);
  };

  const panViewer = (direction: "up" | "down" | "left" | "right") => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const step = threeDViewerPanStep(camera.position.distanceTo(controls.target));
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    if (forward.lengthSq() < 0.000001) forward.set(0, 0, -1);
    forward.normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    right.y = 0;
    if (right.lengthSq() < 0.000001) right.set(1, 0, 0);
    right.normalize();
    const delta = direction === "up" ? forward.multiplyScalar(step)
      : direction === "down" ? forward.multiplyScalar(-step)
        : direction === "left" ? right.multiplyScalar(-step)
          : right.multiplyScalar(step);
    camera.position.add(delta);
    controls.target.add(delta);
    controls.update();
    setAutoRotate(false);
  };

  const resetViewerNavigation = () => {
    setAutoRotate(false);
    setCameraPreset("presentation");
    setResetKey((current) => current + 1);
  };

  const preserveCurrentCameraView = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const currentRoom = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    cameraViewRef.current = {
      preset: cameraPreset,
      resetKey,
      roomFrameKey: threeDCameraRoomFrameKey(currentRoom),
      position: camera.position.clone(),
      target: controls.target.clone(),
      zoom: camera.zoom,
    };
  };

  const inspectCabinetAtPoint = (clientX: number, clientY: number) => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const root = catalogRootRef.current;
    if (!renderer || !camera || !root) return null;
    const bounds = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(root.children, true);
    renderer.domElement.style.cursor = hits.length > 0 ? "pointer" : "grab";
    const hitSelection = threeDCabinetHitFromIntersections(hits);
    if (!hitSelection) return null;
    const placedCabinet = hitSelection.uid ? placed.find((cabinet) => cabinet.uid === hitSelection.uid) ?? null : null;
    const selection = {
      ...hitSelection,
      description: placedCabinet?.description ?? hitSelection.description,
    };
    setSelectedCabinet(selection);
    if (selection.uid) onSelectCabinet?.(selection.uid);
    return selection;
  };

  const inspectOpeningAtPoint = (clientX: number, clientY: number) => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const root = catalogRootRef.current;
    if (!renderer || !camera || !root) return null;
    const bounds = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    return threeDOpeningHitFromIntersections(raycaster.intersectObjects(root.children, true));
  };

  const openDoorAtPoint = (clientX: number, clientY: number): boolean => {
    const hit = inspectOpeningAtPoint(clientX, clientY);
    if (hit?.kind !== "door" || !onOpenDoorEditor) return false;
    setSelectedCabinet(null);
    setMovePanelOpen(false);
    onSelectOpening?.(hit.uid);
    onOpenDoorEditor(hit.uid);
    return true;
  };

  const inspectFurnitureAtPoint = (clientX: number, clientY: number) => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const root = catalogRootRef.current;
    if (!renderer || !camera || !root) return null;
    const bounds = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const hit = threeDFurnitureHitFromIntersections(raycaster.intersectObjects(root.children, true));
    if (!hit) return null;
    renderer.domElement.style.cursor = "pointer";
    setSelectedCabinet(null);
    onSelectFurniture?.(hit.uid);
    return hit;
  };

  const catalogDropTargetAtPoint = (clientX: number, clientY: number): ThreeDCatalogDropTarget | undefined => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const root = catalogRootRef.current;
    const room = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    if (!renderer || !camera || !room) return undefined;
    const bounds = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const intersections = root ? raycaster.intersectObjects(root.children, true) : [];
    const physicalWallHit = intersections.find((intersection) => threeDRoomWallSideFromObject(intersection.object) != null);
    const targetedWall = physicalWallHit ? threeDRoomWallSideFromObject(physicalWallHit.object) ?? catalogDropWall : catalogDropWall;
    const plane = threeDCatalogDropPlane(targetedWall, room);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, hit)) return undefined;
    return threeDCatalogDropTargetFromIntersections(intersections, hit, room, targetedWall);
  };

  const requestCabinetMove = (direction: ThreeDCabinetMoveDirection) => {
    if (!selectedCabinet?.uid || !onMoveCabinet) return;
    preserveCurrentCameraView();
    setAutoRotate(false);
    let planDelta: ThreeDPlanMoveDelta | undefined;
    const selectedPlacedCabinet = placed.find((cabinet) => cabinet.uid === selectedCabinet.uid);
    if ((direction === "left" || direction === "right") && cameraRef.current && selectedPlacedCabinet) {
      const cameraRight = new THREE.Vector3(1, 0, 0).applyQuaternion(cameraRef.current.quaternion);
      const movementRoom = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
      planDelta = threeDScreenHorizontalPlanDelta(cabinetWall(selectedPlacedCabinet, movementRoom), direction, moveIncrementIn, cameraRight);
    }
    setCabinetMoveResult(onMoveCabinet(selectedCabinet.uid, direction, moveIncrementIn, planDelta));
  };

	const stopCabinetMoveControlEvent = (event: { stopPropagation: () => void }) => {
	  event.stopPropagation();
	};

	const claimCabinetMoveControlEvent = (event: { preventDefault: () => void; stopPropagation: () => void; nativeEvent?: { stopImmediatePropagation?: () => void } }) => {
	  event.preventDefault();
	  event.stopPropagation();
	  event.nativeEvent?.stopImmediatePropagation?.();
	};

  const clearRightDragGhost = () => {
    const ghost = rightDragGhostRef.current;
    if (!ghost) return;
    ghost.removeFromParent();
    ghost.geometry.dispose();
    const material = ghost.material;
    if (Array.isArray(material)) material.forEach((entry) => entry.dispose());
    else material.dispose();
    rightDragGhostRef.current = null;
  };

  const updateRightDragGhost = (source: PlacedCabinet, preview: CabinetWallDragPreview | null, room: RoomData) => {
    clearRightDragGhost();
    const candidate = preview?.ghostCandidate ?? preview?.candidate;
    const renderedScene = sceneRef.current;
    if (!candidate || !renderedScene) return;
    const box = threeDWallDragGhostBox(candidate, room);
    const boxGeometry = new THREE.BoxGeometry(box.size.width, box.size.height, box.size.depth);
    const edges = new THREE.EdgesGeometry(boxGeometry);
    boxGeometry.dispose();
    const valid = Boolean(preview?.candidate);
    const material = new THREE.LineBasicMaterial({ color: valid ? 0x059669 : 0xe11d48, transparent: true, opacity: 0.98, depthTest: false });
    const ghost = new THREE.LineSegments(edges, material);
    ghost.position.set(box.position.x, box.position.y, box.position.z);
    ghost.renderOrder = 1000;
    ghost.userData = { rightDragSnapGhost: true, placementUid: source.uid, valid };
    renderedScene.add(ghost);
    rightDragGhostRef.current = ghost;
  };

  const restoreRightDragVisual = (session: NonNullable<typeof rightDragRef.current>) => {
    session.visualOrigins.forEach(({ object, x, z }) => object.position.set(x, object.position.y, z));
  };

  const cabinetWallRunAtPoint = (clientX: number, clientY: number, wall: WallSide): number | null => {
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const room = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    if (!renderer || !camera || !room) return null;
    const bounds = renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(((clientX - bounds.left) / bounds.width) * 2 - 1, -((clientY - bounds.top) / bounds.height) * 2 + 1);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(pointer, camera);
    const hit = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(threeDCatalogDropPlane(wall, room), hit)) return null;
    const horizontal = wall === "top" || wall === "bottom";
    return horizontal
      ? Math.max(0, Math.min(room.width, hit.x / INCH))
      : Math.max(0, Math.min(room.depth, hit.z / INCH));
  };

	const handleRoomPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
	  if ((event.target as Element | null)?.closest?.("[data-ui-overlay]")) return;
	  pointerStartRef.current = { x: event.clientX, y: event.clientY, button: event.button };
    if (event.button !== 2 || !onMoveCabinetTo) return;
    if ((onOpenDoorEditor && inspectOpeningAtPoint(event.clientX, event.clientY)?.kind === "door") || (onOpenWindowEditor && inspectOpeningAtPoint(event.clientX, event.clientY)?.kind === "window")) {
      rightDragRef.current = null;
      return;
    }
    const selection = inspectCabinetAtPoint(event.clientX, event.clientY);
    const source = selection?.uid ? placed.find((cabinet) => cabinet.uid === selection.uid) ?? null : null;
    const movementRoom = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    if (!source || !isWallRunDraggable(source, movementRoom)) return;
    const visualOrigins = (catalogRootRef.current?.children ?? [])
      .filter((object) => threeDCabinetHitFromObject(object)?.uid === source.uid)
      .map((object) => ({ object, x: object.position.x, z: object.position.z }));
	    rightDragRef.current = { pointerId: event.pointerId, uid: source.uid, source, startX: event.clientX, startY: event.clientY, active: false, preview: null, targetAlong: null, visualOrigins };
    if (controlsRef.current) controlsRef.current.enabled = false;
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional on older browsers. */ }
    event.preventDefault();
  };

  const handleRoomPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const session = rightDragRef.current;
    if (!session || session.pointerId !== event.pointerId) return;
    const travelPx = Math.hypot(event.clientX - session.startX, event.clientY - session.startY);
    if (threeDRightPointerGesture(2, travelPx, true) !== "drag") return;
    session.active = true;
    event.preventDefault();
    event.stopPropagation();
    const room = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    const wall = cabinetWall(session.source, room);
    const targetAlong = cabinetWallRunAtPoint(event.clientX, event.clientY, wall);
    restoreRightDragVisual(session);
	    if (targetAlong == null) {
	      session.preview = null;
	      session.targetAlong = null;
      setCabinetDragMeasurement(null);
      clearRightDragGhost();
      return;
    }
	    session.targetAlong = targetAlong;
	    const preview = cabinetWallDragPreview(session.source, room, placed, openings, targetAlong, { disableSnapping: event.shiftKey });
    session.preview = preview;
    setCabinetDragMeasurement(preview ? { cabinet: session.source, preview } : null);
    updateRightDragGhost(session.source, preview, room);
  };

  const finishRightDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false): boolean => {
    const session = rightDragRef.current;
    if (!session || session.pointerId !== event.pointerId) return false;
    restoreRightDragVisual(session);
    clearRightDragGhost();
    if (controlsRef.current) controlsRef.current.enabled = true;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Pointer capture may already be released. */ }
    rightDragRef.current = null;
    setCabinetDragMeasurement(null);
    if (!session.active) return false;
    suppressContextMenuRef.current = true;
    window.setTimeout(() => { suppressContextMenuRef.current = false; }, 0);
	    event.preventDefault();
	    event.stopPropagation();
	    if (!cancelled && session.targetAlong != null && Boolean(session.preview?.freehand) !== event.shiftKey) {
	      const room = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
	      session.preview = cabinetWallDragPreview(session.source, room, placed, openings, session.targetAlong, { disableSnapping: event.shiftKey });
	    }
	    if (!cancelled && session.preview?.candidate) {
	      onMoveCabinetTo?.(session.uid, session.preview.candidate.x, session.preview.candidate.y, session.preview);
    } else if (!cancelled) {
      toast.error(session.preview ? threeDCabinetWallDragText(session.source, session.preview) : `${session.source.masterCode} has no valid same-wall snap at this position.`);
    }
    return true;
  };

		  const handleRoomPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
	    const start = pointerStartRef.current;
	    pointerStartRef.current = null;
	    if (finishRightDrag(event)) return;
	    if (start?.button === 2) return;
		    const travelPx = start ? Math.hypot(event.clientX - start.x, event.clientY - start.y) : Number.POSITIVE_INFINITY;
		    if (threeDPointerSelectsCabinet("up", travelPx)) {
		      const furnitureSelection = inspectFurnitureAtPoint(event.clientX, event.clientY);
		      if (furnitureSelection) {
		        setMovePanelOpen(false);
		        event.preventDefault();
		        event.stopPropagation();
		        return;
		      }
		      if (openDoorAtPoint(event.clientX, event.clientY)) {
                event.preventDefault();
                event.stopPropagation();
                return;
              }
              const openingSelection = inspectOpeningAtPoint(event.clientX, event.clientY);
	      if (threeDTouchTapOpensWindow(event.pointerType, travelPx, openingSelection?.kind) && openingSelection && onOpenWindowEditor) {
	        onSelectOpening?.(openingSelection.uid);
	        onOpenWindowEditor(openingSelection.uid);
	        setMovePanelOpen(false);
	        event.preventDefault();
	        event.stopPropagation();
	        return;
	      }
	      inspectCabinetAtPoint(event.clientX, event.clientY);
	      setMovePanelOpen(false);
	    }
	  };

  const buildQuotePdf = async () => {
    const renderer = rendererRef.current;
    if (!renderer) throw new Error("3D renderer is not ready");
    try {
      const exportRoom = roomOverride
        ? { width: roomOverride.width, depth: roomOverride.depth }
        : dimensions(scene.roomShape?.defaultDimensions);
      const planCanvas = document.createElement("canvas");
      planCanvas.width = 1000;
      planCanvas.height = 720;
      const plan = planCanvas.getContext("2d");
      if (!plan) throw new Error("Could not prepare floor plan");
      const padding = 68;
      const scale = Math.min((planCanvas.width - padding * 2) / exportRoom.width, (planCanvas.height - padding * 2) / exportRoom.depth);
      const plotWidth = exportRoom.width * scale;
      const plotHeight = exportRoom.depth * scale;
      const offsetX = (planCanvas.width - plotWidth) / 2;
      const offsetY = (planCanvas.height - plotHeight) / 2;
      plan.fillStyle = "#faf8f4";
      plan.fillRect(0, 0, planCanvas.width, planCanvas.height);
      plan.fillStyle = "#ffffff";
      plan.fillRect(offsetX, offsetY, plotWidth, plotHeight);
      plan.strokeStyle = "#26384b";
      plan.lineWidth = 10;
      plan.strokeRect(offsetX, offsetY, plotWidth, plotHeight);
      plan.fillStyle = "#4a3822";
      plan.font = "600 27px sans-serif";
      plan.fillText("Top-down 2D floor plan", 38, 42);
      const planItems = renderExistingDesign ? placed : [];
      for (const item of planItems) {
        const footprint = placedFootprint(item);
        const x = offsetX + item.x * scale;
        const y = offsetY + item.y * scale;
        const width = footprint.w * scale;
        const depth = footprint.d * scale;
        plan.fillStyle = item.placement === "appliance" ? "#d7dee4" : item.placement === "wall" ? "#d8e3ec" : item.placement === "tall" ? "#d9c3a0" : "#b88f55";
        plan.fillRect(x, y, width, depth);
        plan.strokeStyle = "#4a3822";
        plan.lineWidth = 2;
        plan.strokeRect(x, y, width, depth);
        if (width > 34 && depth > 20) {
          plan.fillStyle = "#1e2934";
          plan.font = `${Math.max(11, Math.min(18, width / 4))}px sans-serif`;
          plan.fillText(item.masterCode, x + 4, y + Math.min(depth - 4, 18));
        }
      }
      plan.fillStyle = "#526174";
      plan.font = "18px sans-serif";
      plan.fillText(`${exportRoom.width}" × ${exportRoom.depth}" room · ${planItems.length} placed item${planItems.length === 1 ? "" : "s"}`, 38, planCanvas.height - 24);
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
      pdf.setFontSize(20);
      pdf.text("CabinetDealz — 3D Room Quote", 40, 42);
      pdf.setFontSize(10);
      pdf.setTextColor(90);
      pdf.text(`Generated ${new Date().toLocaleString()} · Cabinet finish: ${quoteMaterials.cabinet} · Countertop: ${quoteMaterials.countertop}`, 40, 61);
      pdf.setFontSize(11);
      pdf.setTextColor(35);
      pdf.text("3D room view", 40, 78);
      pdf.addImage(renderer.domElement.toDataURL("image/png"), "PNG", 40, 88, 270, 189, undefined, "FAST");
      pdf.text("2D floor plan", 40, 300);
      pdf.addImage(planCanvas.toDataURL("image/png"), "PNG", 40, 310, 270, 194, undefined, "FAST");
      pdf.setTextColor(20);
      pdf.setFontSize(13);
      pdf.text("Itemized catalog quote", 340, 95);
      let y = 116;
      for (const line of orderLines.slice(0, 16)) {
        pdf.setFontSize(9);
        pdf.text(pdf.splitTextToSize(`${line.quantity} × ${line.label}${line.lineTotal == null ? " — Quote" : ` — $${line.lineTotal.toFixed(2)}`}`, 390), 340, y);
        y += 19;
      }
      pdf.setFontSize(14);
      pdf.text(`Catalog-priced subtotal: $${orderSummary?.subtotal.toFixed(2) ?? "0.00"}`, 340, Math.min(536, y + 12));
      pdf.setFontSize(8);
      pdf.setTextColor(90);
      pdf.text("Preview finishes are visual only. Final pricing is based on the orderable catalog selections in the design.", 40, 580);
      return pdf;
    } catch {
      toast.error("The PDF quote could not be created. Please try again.");
      return null;
    }
  };

  const exportPdf = async () => {
    const pdf = await buildQuotePdf();
    if (pdf) pdf.save(`cabinet-dealz-3d-quote-${Date.now()}.pdf`);
  };

  const printPdf = async () => {
    const pdf = await buildQuotePdf();
    if (!pdf) return;
    const printWindow = window.open(pdf.output("bloburl"), "_blank", "noopener,noreferrer");
    if (!printWindow) {
      toast.error("Your browser blocked the print window. Allow pop-ups and try again.");
      return;
    }
    window.setTimeout(() => printWindow.print(), 650);
  };

  const emailPdf = async () => {
    if (!orderSummary) {
      toast.error("Add catalog items before emailing a quote.");
      return;
    }
    const pdf = await buildQuotePdf();
    if (!pdf) return;
    try {
      const dataUri = pdf.output("datauristring") as string;
      const pdfBase64 = dataUri.slice(dataUri.indexOf(",") + 1);
      const { sentTo } = await emailQuoteMutation.mutateAsync({
        pdfBase64,
        itemCount: orderSummary.itemCount,
        subtotal: orderSummary.subtotal,
        cabinetFinish: quoteMaterials.cabinet,
        countertopFinish: quoteMaterials.countertop,
      });
      toast.success(`Quote sent to ${sentTo}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Quote email could not be sent.");
    }
  };

  const shareUrl = async (url: string, text: string) => {
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
        toast.success("Link copied to clipboard.");
      } catch {
        // Native sharing remains available on devices where clipboard permission is denied.
      }
    }
    if (navigator.share) {
      await navigator.share({ title: "CabinetDealz 3D Room", text, url });
    } else if (!copied) {
      throw new Error("Clipboard access is unavailable.");
    }
  };

  const shareConfiguration = async (cameraView?: ThreeDCameraShareView) => {
    if (!shareContext || !roomOverride) {
      toast.error("Add your room and choose an active catalog door style before sharing.");
      return;
    }
    try {
      const thumbnailDataUrl = cameraView ? captureShareThumbnail() ?? undefined : undefined;
      const { token } = await shareMutation.mutateAsync({
        ...shareContext,
        room: { ...roomOverride },
        placed,
        openings,
        sinks,
        presentation: { cabinetFinish, countertopFinish },
        orderSummary,
        thumbnailDataUrl,
      });
      // Always hand the recipient the public `/3d/:token` page on the canonical
      // site. The old `/api/shared-3d-view/:token` hop relied on the API host
      // resolving the public origin, which sent recipients to the Railway
      // deployment address, and an affiliate subdomain would rewrite the path
      // into a store route that has no shared view.
      const url = buildPublicDesignViewUrl({
        origin: window.location.origin,
        token,
        view: cameraView ? serializeThreeDCameraShareView(cameraView) : null,
      });
      await shareUrl(url, cameraView ? "View this CabinetDealz 3D room from the shared inspection perspective." : "View this CabinetDealz 3D room configuration.");
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError") toast.error("Could not create the share link. Please try again.");
    }
  };

  const shareCurrentView = async () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) {
      toast.error("The 3D view is still loading. Please try Share View again in a moment.");
      return;
    }
    const cameraView = { position: camera.position.clone(), target: controls.target.clone(), zoom: camera.zoom };
    const thumbnailDataUrl = captureShareThumbnail();
    if (window.location.pathname.startsWith("/3d/")) {
      try {
        const serializedView = serializeThreeDCameraShareView(cameraView);
        if (!serializedView) throw new Error("The current view could not be encoded.");
        const token = window.location.pathname.split("/").filter(Boolean).at(-1);
        if (!token) throw new Error("The shared room could not be identified.");
        if (thumbnailDataUrl && token) {
          await shareThumbnailMutation.mutateAsync({ token, thumbnailDataUrl });
        }
        const url = buildPublicDesignViewUrl({
          origin: window.location.origin,
          token,
          view: serializedView,
        });
        await shareUrl(url, "View this CabinetDealz 3D room from the shared inspection perspective.");
      } catch (error) {
        if ((error as DOMException)?.name !== "AbortError") toast.error("Could not create the Share View link. Please try again.");
      }
      return;
    }
    await shareConfiguration(cameraView);
  };

  const shareSavedKitchenImage = async () => {
    if (!photoRenderUrl) return;
    try {
      await shareUrl(
        photoRenderUrl,
        "View my CabinetDealz kitchen image, prepared from my saved kitchen plan.",
      );
    } catch (error) {
      if ((error as DOMException)?.name !== "AbortError") {
        toast.error("Could not share this kitchen image. Please try again.");
      }
    }
  };

  const openPhotoRenderDialog = async () => {
    const renderRoom = roomOverride ?? dimensions(scene.roomShape?.defaultDimensions);
    if (colorGate && colorGate.status !== "pass") {
      toast.error(`${colorGate.label}. Photo renders stay blocked until the swatch matches. The 3D kitchen still shows the closest door.`);
      return;
    }
    if (!colorGate) {
      toast.error("The door color check is still running. Wait a moment, then open the photo render again.");
      return;
    }
    if (!user) {
      toast.error("Sign in to create a high-resolution 3D preview for your saved design.");
      return;
    }
    if (!renderExistingDesign || placed.length === 0 || temporaryPreviewMessage) {
      toast.error("Finish the current placement preview before creating a high-resolution 3D preview.");
      return;
    }
    if ((!savedDesignId || !isCurrentPlanSaved) && !isPhotoQualityTest) {
      toast.error("Save this design before creating a high-resolution 3D preview so the image remains tied to its exact plan.");
      return;
    }
    const reference = capturePhotoRenderReference();
    if (!reference) {
      toast.error("The 3D view is still loading. Please try the high-resolution preview again in a moment.");
      return;
    }
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) {
      toast.error("The 3D view is still loading. Please try the high-resolution preview again in a moment.");
      return;
    }
    const geometryLock = threeDExactPlanGeometryLock({
      roomOverride,
      placed,
      openings,
      sinks,
      island,
      furniture,
      ponyWalls,
      catalogDoorSampleUrl,
      catalogFinishOverride,
      catalogFinishName,
      catalogCountertopName,
      catalogCountertopColor,
      initialPresentation,
    });
    const cameraSnapshot = {
      position: camera.position.toArray().map((value) => Number(value.toFixed(4))) as [number, number, number],
      target: controls.target.toArray().map((value) => Number(value.toFixed(4))) as [number, number, number],
      zoom: Number(camera.zoom.toFixed(4)),
    };
    const approvedMaterialUrl = (value: string | null | undefined) =>
      absoluteApprovedMaterialUrl(value, window.location.origin);
    const materialManifest: GeminiMaterialManifestEntry[] = [];
    // Missing swatches are resolved against the locked scene, not blockers.
    const missingMaterialInputs: string[] = [];
    const addManifestEntry = (entry: { id: string; role: string; label: string; itemIds: string[]; referenceUrl: string | null | undefined; fidelityNote?: string }) => {
      materialManifest.push(geminiMaterialReference(entry));
    };
    const cabinetManifestGroups = new Map<string, { label: string; referenceUrl: string | null; itemIds: string[] }>();
    for (const cabinet of placed) {
      if (cabinet.placement === "appliance" || isRefrigerator(cabinet) || isRangeOrOven(cabinet.masterCode)) continue;
      const referenceUrl = approvedMaterialUrl(
        resolvedPlacedCabinetDoorSampleUrl(cabinet, cabinetDoorSampleUrls, catalogDoorSampleUrl, renderExistingDesign)
          ?? cabinetFrontVisuals?.[cabinet.uid],
      );
      const label = `${cabinet.masterCode}${cabinet.description ? ` — ${cabinet.description}` : ""}`;
      const key = `${label}|${referenceUrl ?? "missing"}`;
      const current = cabinetManifestGroups.get(key) ?? { label, referenceUrl, itemIds: [] };
      current.itemIds.push(cabinet.uid);
      cabinetManifestGroups.set(key, current);
    }
    // Identity is snapshot-local; keep long labels/URLs in their own fields,
    // not in the schema-bounded reference ID.
    let cabinetManifestIndex = 0;
    cabinetManifestGroups.forEach((entry) => addManifestEntry({ id: `cabinet:${cabinetManifestIndex++}`, role: "cabinet door/finish", ...entry }));
    const drawerManifestGroups = new Map<string, { label: string; referenceUrl: string | null; itemIds: string[] }>();
    for (const cabinet of placed) {
      if (cabinet.placement === "wall" || cabinet.placement === "appliance" || isRefrigerator(cabinet) || isRangeOrOven(cabinet.masterCode)) continue;
      if (cabinetFaceSourceKinds?.[cabinet.uid] === "combined") continue;
      const drawerReference = approvedMaterialUrl(cabinetDrawerSampleUrls?.[cabinet.uid]);
      if (!drawerReference) continue;
      const label = `${cabinet.masterCode} drawer front`;
      const key = `${label}|${drawerReference}`;
      const current = drawerManifestGroups.get(key) ?? { label, referenceUrl: drawerReference, itemIds: [] };
      current.itemIds.push(cabinet.uid);
      drawerManifestGroups.set(key, current);
    }
    drawerManifestGroups.forEach((entry) => addManifestEntry({
      id: `drawer:${cabinetManifestIndex++}`,
      role: "drawer front",
      fidelityNote: "DRAWER_FRONT only. Do not merge this onto a door or a wall cabinet.",
      ...entry,
    }));
    addManifestEntry({ id: "surface:countertop", role: "countertop", label: catalogCountertopName ?? "Selected countertop", itemIds: ["surface:countertop"], referenceUrl: approvedMaterialUrl(catalogCountertopReferenceUrl ?? catalogCountertopImageUrl) });
    addManifestEntry({ id: "surface:flooring", role: "flooring", label: catalogFlooringName ?? "Selected flooring", itemIds: ["surface:flooring"], referenceUrl: approvedMaterialUrl(catalogFlooringReferenceUrl ?? catalogFlooringImageUrl) });
    addManifestEntry({
      id: "surface:backsplash",
      role: "backsplash",
      label: catalogBacksplashName ?? "Selected backsplash",
      itemIds: ["surface:backsplash"],
      referenceUrl: approvedMaterialUrl(catalogBacksplashReferenceUrl ?? catalogBacksplashImageUrl),
      fidelityNote: catalogBacksplashName || catalogBacksplashImageUrl || catalogBacksplashReferenceUrl ? BACKSPLASH_ROOM_SCENE_FIDELITY : undefined,
    });
    if (hardwareStyleId !== "none") {
      const selectedHardware = hardwareStyle(hardwareStyleId);
      const hardwareReference = geminiHardwareReference(hardwareStyleId, placed.map((cabinet) => cabinet.uid), approvedMaterialUrl(catalogHardwareReferenceUrl ?? selectedHardware.referenceUrl), catalogHardwareName);
      if (hardwareReference) materialManifest.push(hardwareReference);
    }
    for (const sink of sinks) {
      addManifestEntry({ id: `sink:${sink.uid}`, role: "sink", label: sink.pelicanProductName ?? "Selected sink", itemIds: [sink.uid], referenceUrl: approvedMaterialUrl(sink.pelicanProductImage) });
      if (sink.pelicanFaucetProductId != null || sink.pelicanFaucetProductName) addManifestEntry({ id: `faucet:${sink.uid}`, role: "faucet", label: sink.pelicanFaucetProductName ?? "Selected faucet", itemIds: [sink.uid], referenceUrl: approvedMaterialUrl(sink.pelicanFaucetProductImage) });
    }
    for (const appliance of placed.filter((cabinet) => (cabinet as { placement?: string | null }).placement === "appliance" || isRefrigerator(cabinet) || isRangeOrOven(cabinet.masterCode))) {
      addManifestEntry({ id: `appliance:${appliance.uid}`, role: "appliance", label: `${appliance.masterCode}${appliance.description ? ` — ${appliance.description}` : ""}`, itemIds: [appliance.uid], referenceUrl: approvedMaterialUrl(appliance.catalogImageUrl ?? (appliance.applianceProductId ? appliance.rangeTopImageUrl : null)) });
    }
    const materials = [
      { role: "cabinet" as const, productId: catalogFinishProductId ?? null, name: catalogFinishName ?? null, materialImageUrl: approvedMaterialUrl(catalogDoorSampleUrl) },
      { role: "countertop" as const, productId: catalogCountertopProductId ?? null, name: catalogCountertopName ?? null, materialImageUrl: approvedMaterialUrl(catalogCountertopImageUrl) },
      { role: "flooring" as const, productId: catalogFlooringProductId ?? null, name: catalogFlooringName ?? null, materialImageUrl: approvedMaterialUrl(catalogFlooringImageUrl) },
      { role: "backsplash" as const, productId: catalogBacksplashProductId ?? null, name: catalogBacksplashName ?? null, materialImageUrl: approvedMaterialUrl(catalogBacksplashImageUrl) },
      { role: "faucet" as const, productId: sinks.find((sink) => sink.pelicanFaucetProductId != null)?.pelicanFaucetProductId ?? null, name: sinks.find((sink) => sink.pelicanFaucetProductName)?.pelicanFaucetProductName ?? null, materialImageUrl: approvedMaterialUrl(sinks.find((sink) => sink.pelicanFaucetProductImage)?.pelicanFaucetProductImage) },
      { role: "sink" as const, productId: sinks.find((sink) => sink.pelicanProductId != null)?.pelicanProductId ?? null, name: sinks.find((sink) => sink.pelicanProductName)?.pelicanProductName ?? null, materialImageUrl: approvedMaterialUrl(sinks.find((sink) => sink.pelicanProductImage)?.pelicanProductImage) },
    ];
    const hash = async (value: string) => {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
      return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    };
    const administratorSnapshot = isPhotoQualityTest && !isCurrentPlanSaved;
    const planFingerprint = await hash(administratorSnapshot
      ? JSON.stringify({ geometryLock, camera: cameraSnapshot, materials })
      : savedPlanFingerprintPayload ?? "");
    const hashCaptureBytes = async (dataUrl: string) => {
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    };
    // Match the protected server-side validation: provenance covers the JPEG
    // bytes that will be stored, not the data-URL text wrapper.
    const sourceImageHash = await hashCaptureBytes(reference);
    const renderSpecification = {
      perimeterCabinets: {
        name: catalogFinishName ?? null,
        color: catalogFinishName ?? catalogFinishOverride ?? null,
        doorStyle: catalogDoorProfile?.doorStyle ?? null,
        productId: catalogFinishProductId ?? null,
        materialImageUrl: approvedMaterialUrl(catalogDoorSampleUrl),
      },
      islandCabinets: island ? {
        name: catalogIslandCabinetName ?? null,
        color: catalogIslandCabinetName ?? catalogIslandCabinetColor ?? null,
        doorStyle: catalogDoorProfile?.doorStyle ?? null,
        productId: catalogIslandCabinetProductId ?? null,
        materialImageUrl: approvedMaterialUrl(catalogIslandDoorSampleUrl),
      } : null,
      perimeterCountertop: catalogCountertopName ?? null,
      islandCountertop: island ? catalogIslandCountertopName ?? catalogCountertopName ?? null : null,
      hardware: hardwareStyleId === "none" ? "none" : hardwareStyleId,
      appliances: placed
        .filter((cabinet) => (cabinet as { placement?: string | null }).placement === "appliance" || isRefrigerator(cabinet) || isRangeOrOven(cabinet.masterCode))
        .map((cabinet) => `${cabinet.masterCode}${cabinet.description ? ` — ${cabinet.description}` : ""}`),
      // The wall and facing direction of every appliance, read from the exact
      // 3D placement and the locked camera. The photo render states these so it
      // cannot turn an appliance sideways down its own run.
      applianceFacing: buildRenderApplianceFacing({
        placed,
        sinks,
        room: renderRoom,
        camera: cameraSnapshot,
        rotationFor: (cabinet) => existingCabinetTransform(cabinet, renderRoom).rotation,
      }),
      glassStackers: placed.filter((cabinet) => isStacker(cabinet) && isGlassDoorCabinet(cabinet) && cabinet.stackedOnCabinetUid).map((stacker) => {
        const parent = placed.find((cabinet) => cabinet.uid === stacker.stackedOnCabinetUid);
        const falseBack = parent ? Number(parent.depth) - Number(stacker.depth) > 0.25 : false;
        return {
          code: `${stacker.masterCode}${stacker.description ? ` — ${stacker.description}` : ""}`,
          parentCode: parent ? `${parent.masterCode}${parent.description ? ` — ${parent.description}` : ""}` : "its selected parent wall cabinet",
          frontFlush: Boolean(stacker.depthPositionAdjusted) || falseBack,
          falseBack,
        };
      }),
    };
    const provenance = {
      contractVersion: "exact-plan-v1" as const,
      // An administrator may explicitly test a locked current-design snapshot
      // without turning that test into a customer lead or saved-plan request.
      // Customer requests remain saved-design gated above and on the server.
      designId: administratorSnapshot ? 0 : savedDesignId ?? 0,
      designRevision: administratorSnapshot ? null : savedDesignRevision ?? null,
      planFingerprint,
      geometryLock,
      camera: cameraSnapshot,
      materials,
      materialManifest,
      materialManifestWireVersion: GEMINI_MATERIAL_MANIFEST_WIRE_VERSION,
      missingMaterialInputs,
      renderSpecification,
      sourceImageHash,
      generationMethod: "manual-final-review-deterministic-webgl-v1" as const,
    };
    const sceneSignature = await hash(JSON.stringify({
      designId: provenance.designId,
      designRevision: provenance.designRevision,
      geometryLock: provenance.geometryLock,
      camera: provenance.camera,
      materials: provenance.materials,
      generationMethod: provenance.generationMethod,
      backsplashHeightMode,
      countertopBacksplashHeightIn,
    }));
    setPhotoRenderDraft({ sceneSignature, sceneImageDataUrl: reference, provenance });
    setPhotoRenderReferenceUrl(reference);
    setPhotoRenderError(null);
    setPhotoVerificationCode("");
    setPhotoVerificationStatus("idle");
    if (!isPhotoQualityTest) {
      setPhotoQualityLead((current) => ({
        ...current,
        name: current.name || user?.name || "",
        email: current.email || user?.email || "",
      }));
    }
    setPhotoRenderOpen(true);
  };

  // Admin "Bake room scene now" deep link (?bakeRoomScene=1 from the door style editor): open the EXISTING
  // Final preview flow once the plan can render. It only opens the dialog; every confirmation/approval step stays manual
  // and the Gemini path is never started automatically.
  const bakeRoomSceneStartedRef = useRef(false);
  useEffect(() => {
    if (bakeRoomSceneStartedRef.current || typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("bakeRoomScene") !== "1") return;
    if (!renderExistingDesign || (!savedDesignId && !isPhotoQualityTest) || !colorGate) return;
    bakeRoomSceneStartedRef.current = true;
    void openPhotoRenderDialog();
  });

  const saveCurrentPlanForGoogleTest = () => {
    if (!onSaveToAccount) {
      setGeminiImageTestError("Save the current kitchen plan, then reopen Final preview before running the Google test.");
      return;
    }
    onSaveToAccount();
    setPhotoRenderError(null);
    setPhotoRenderOpen(false);
    toast.info("Saving the current kitchen plan. Reopen Final preview after the save completes, then run the Google test.");
  };

  const createPhotoRender = async () => {
    if (!user) {
      toast.error("Sign in to create a high-resolution 3D preview for your saved design.");
      return;
    }
    if (!renderExistingDesign || placed.length === 0 || temporaryPreviewMessage) {
      toast.error("Finish the current placement preview before creating a high-resolution 3D preview.");
      return;
    }
    if (!photoRenderDraft) {
      toast.error("Review the locked 3D reference before confirming the final image.");
      return;
    }
    if (photoRenderDraft.provenance.missingMaterialInputs.length > 0) {
      toast.error(`Add exact saved references before generating: ${photoRenderDraft.provenance.missingMaterialInputs.join(", ")}`);
      return;
    }
    if (!isPhotoQualityTest && photoVerificationStatus !== "verified") {
      toast.error("Verify your mobile number for this exact saved kitchen plan before creating an image.");
      return;
    }
    const normalizedLead = {
      name: photoQualityLead.name.trim(),
      email: photoQualityLead.email.trim(),
      phone: photoQualityLead.phone.trim(),
      followUpConsent: photoQualityLead.followUpConsent,
    };
    if (!isPhotoQualityTest && (!normalizedLead.name || !/^\S+@\S+\.\S+$/.test(normalizedLead.email) || normalizedLead.phone.length < 7 || !normalizedLead.followUpConsent)) {
      toast.error("Enter your name, email, mobile number, and consent to follow up before requesting the high-resolution preview.");
      return;
    }
    setPhotoRenderError(null);
    try {
      if (!isPhotoQualityTest) {
        const result = await manualAiHandoffMutation.mutateAsync({
          sceneSignature: photoRenderDraft.sceneSignature,
          sceneImageDataUrl: photoRenderDraft.sceneImageDataUrl,
          provenance: photoRenderDraft.provenance,
        });
        setPhotoRenderOpen(false);
        toast.success(result.customerMessage);
      } else {
        const result = await photoRenderMutation.mutateAsync({
          sceneSignature: photoRenderDraft.sceneSignature,
          sceneImageDataUrl: photoRenderDraft.sceneImageDataUrl,
          provenance: photoRenderDraft.provenance,
          confirmation: true,
        });
        setPhotoRenderUrl(result.imageUrl);
        setPhotoRenderReused(result.reused);
        setPhotoRenderOpen(false);
        toast.success(result.reused ? "Your saved kitchen image is ready to open." : "Your kitchen image is ready and saved to this plan. We will email you a link to return here.");
        await latestCustomerReadyImageQuery.refetch();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "The photo render could not be created. Please try again.";
      setPhotoRenderError(message);
      toast.error(message);
    }
  };

  useEffect(() => {
    const job = geminiImageTestJobQuery.data;
    if (job?.status === "completed" && job.imageUrl && geminiImageTestJobId === job.jobId) {
      setGeminiImageTest({ referenceUrl: photoRenderReferenceUrl, imageUrl: job.imageUrl });
      setGeminiImageTestJobId(null);
      setGeminiImageTestError(null);
      return;
    }
    if (job?.status === "queued" && job.nextRetryAt) {
      const retryAt = new Date(job.nextRetryAt).getTime();
      setGeminiImageTestJobId(job.jobId);
      setGeminiRateLimitUntil(retryAt);
      return;
    }
    if (job?.status === "pending") {
      const stale = Date.now() - new Date(job.startedAt).getTime() >= 5 * 60 * 1000;
      if (stale) {
        setGeminiImageTestJobId(null);
        setGeminiImageTestError("The earlier Google image test expired before it completed. You can start a new test.");
        return;
      }
      setGeminiImageTestJobId(job.jobId);
    }
    if (job?.status === "failed") {
      const message = job.errorMessage ?? "Google image test could not be completed. Please try again.";
      setGeminiImageTestError(message);
      if (message.toLowerCase().includes("rate-limit")) {
        setGeminiRateLimitUntil(new Date(job.startedAt).getTime() + 2 * 60 * 1_000);
      }
    }
  }, [geminiImageTestJobQuery.data]);

  useEffect(() => {
    if (!geminiRateLimitUntil) return;
    const interval = window.setInterval(() => setGeminiCooldownNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, [geminiRateLimitUntil]);

  useEffect(() => {
    if (geminiRateLimitUntil && geminiCooldownNow >= geminiRateLimitUntil) setGeminiRateLimitUntil(null);
  }, [geminiCooldownNow, geminiRateLimitUntil]);

  useEffect(() => {
    if (!geminiImageTestJobId) return;
    let active = true;
    const check = async () => {
      try {
        const result = await pollGeminiImageTest({ jobId: geminiImageTestJobId });
        if (!active) return;
        if (result.status === "completed") {
          setGeminiImageTest({ referenceUrl: photoRenderReferenceUrl, imageUrl: result.imageUrl });
          setGeminiImageTestJobId(null);
          await utils.designPhotoRenders.getSavedGeminiImageTest.invalidate({ designId: savedDesignId ?? 0 });
          await utils.designPhotoRenders.getGeminiImageTestJob.invalidate({ designId: savedDesignId ?? 0 });
        } else if (result.status === "failed") {
          setGeminiImageTestError(result.message);
          setGeminiImageTestJobId(null);
          await utils.designPhotoRenders.getGeminiImageTestJob.invalidate({ designId: savedDesignId ?? 0 });
        } else if ("nextRetryAt" in result && result.nextRetryAt) {
          setGeminiRateLimitUntil(new Date(result.nextRetryAt).getTime());
        }
      } catch {
        if (active) setGeminiImageTestError("Checking Google image test status again. Your locked plan remains unchanged.");
      }
    };
    void check();
    const timer = window.setInterval(() => { void check(); }, 5_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [geminiImageTestJobId, photoRenderReferenceUrl, pollGeminiImageTest, savedDesignId, utils]);

  const startGeminiImageTest = async () => {
    if (!canUseGeminiImageTest) return;
    if (geminiCooldownActive) return;
    if (!photoRenderDraft) {
      setGeminiImageTestError("The locked view is still preparing. Close Final preview, reopen it, then start the Google test.");
      return;
    }
    if (geminiManifestValidationReason) {
      setGeminiImageTestError(geminiManifestValidationReason);
      return;
    }
    setGeminiImageTestError(null);
    try {
      const googleImageInput = await compactGoogleImageTestInput(photoRenderDraft.sceneImageDataUrl);
      const requestProvenance = serializeGeminiImageTestProvenanceForWire(photoRenderDraft.provenance);
      const result = await startGeminiImageTestMutation.mutateAsync({
        sceneSignature: `${photoRenderDraft.sceneSignature}-gemini-test-v2`,
        sceneImageDataUrl: googleImageInput,
        provenance: requestProvenance,
        restartPending: Boolean(geminiImageTestJobId),
      });
      setGeminiImageTestJobId(result.jobId);
      await utils.designPhotoRenders.getGeminiImageTestJob.invalidate({ designId: photoRenderDraft.provenance.designId });
    } catch (error) {
      const message = error instanceof Error ? error.message : "The Google image test could not be created. Please try again.";
      if (message.toLowerCase().includes("rate-limit")) {
        setGeminiRateLimitUntil(Date.now() + 2 * 60 * 1_000);
      }
      setGeminiImageTestError(message === "Failed to fetch"
        ? "The Google test request could not reach the server. Please refresh once and try again."
        : message);
    }
  };

  const openSavedGeminiImageTest = () => {
    const saved = savedGeminiImageTestQuery.data;
    if (!saved) return;
    setGeminiImageTest({ referenceUrl: null, imageUrl: saved.imageUrl });
  };

  const openCompletedGeminiImageTest = () => {
    const completed = geminiImageTestJobQuery.data;
    if (completed?.status !== "completed" || !completed.imageUrl) return;
    setGeminiImageTest({ referenceUrl: null, imageUrl: completed.imageUrl });
    setGeminiImageTestError(null);
  };

  const requestPhotoVerification = async () => {
    if (!photoRenderDraft) {
      toast.error("Review the locked 3D reference before requesting a verification code.");
      return;
    }
    const normalizedLead = {
      name: photoQualityLead.name.trim(),
      email: photoQualityLead.email.trim(),
      phone: photoQualityLead.phone.trim(),
      followUpConsent: photoQualityLead.followUpConsent,
    };
    if (!normalizedLead.name || !/^\S+@\S+\.\S+$/.test(normalizedLead.email) || normalizedLead.phone.length < 7 || !normalizedLead.followUpConsent) {
      toast.error("Enter your name, email, mobile number, and consent before requesting a verification code.");
      return;
    }
    setPhotoRenderError(null);
    try {
      const result = await requestPhotoVerificationMutation.mutateAsync({
        sceneSignature: photoRenderDraft.sceneSignature,
        provenance: photoRenderDraft.provenance,
        lead: { ...normalizedLead, followUpConsent: true },
      });
      setPhotoVerificationStatus(result.verificationStatus);
      if (result.verificationStatus === "verified") {
        toast.success("Your mobile number is already verified for this exact saved plan.");
      } else if (result.verificationStatus === "pending") {
        toast.success("Verification code sent. Enter it below to unlock the image.");
      } else {
        toast.error("Phone verification is not configured yet. Please contact CabinetDealz for assistance.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "We could not send a verification code. Please try again.";
      setPhotoVerificationStatus("failed");
      setPhotoRenderError(message);
      toast.error(message);
    }
  };

  const confirmPhotoVerification = async () => {
    if (!photoRenderDraft || !/^\d{4,10}$/.test(photoVerificationCode.trim())) {
      toast.error("Enter the verification code from your text message.");
      return;
    }
    setPhotoRenderError(null);
    try {
      const result = await confirmPhotoVerificationMutation.mutateAsync({
        sceneSignature: photoRenderDraft.sceneSignature,
        code: photoVerificationCode.trim(),
      });
      setPhotoVerificationStatus(result.verificationStatus);
      if (result.canCreateImage) toast.success("Mobile number verified. Your locked image is ready to create.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "We could not verify that code. Please try again.";
      setPhotoVerificationStatus("failed");
      setPhotoRenderError(message);
      toast.error(message);
    }
  };

  const openPlacedItemContextMenu = (event: ReactMouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (suppressContextMenuRef.current || rightDragRef.current?.active) {
      suppressContextMenuRef.current = false;
      return;
    }
    const start = pointerStartRef.current;
    const travel = start && start.button === 2 ? Math.hypot(event.clientX - start.x, event.clientY - start.y) : 0;
    if (threeDRightPointerGesture(2, travel, true) === "drag") return;
    if (openDoorAtPoint(event.clientX, event.clientY)) return;
    const openingSelection = inspectOpeningAtPoint(event.clientX, event.clientY);
    if (openingSelection?.kind === "window" && onOpenWindowEditor) {
      setMovePanelOpen(false);
      setPlacedItemMenu(null);
      onSelectOpening?.(openingSelection.uid);
      onOpenWindowEditor(openingSelection.uid);
      return;
    }
    const selection = inspectCabinetAtPoint(event.clientX, event.clientY);
    if (selection?.uid) {
      setPlacedItemMenu({ x: event.clientX, y: event.clientY, uid: selection.uid, label: selection.masterCode || "Item" });
      return;
    }
    setPlacedItemMenu(null);
  };

  if (!scene.roomShape && !roomOverride) {
    return <div className="flex min-h-[320px] items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 text-center text-sm text-muted-foreground">Choose a room layout or open a saved design to generate the deterministic 3D preview.</div>;
  }
  if (threeDStart.status === "starting" || threeDStart.status === "suspended") {
    return <div data-testid="webgl-starting" role="status" className="flex min-h-[320px] items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 text-center text-sm text-muted-foreground">{THREE_D_STARTING_MESSAGE}</div>;
  }
  if (threeDStart.status === "blocked") {
    return <div data-testid="webgl-unavailable" data-reason="blocked" role="status" className="flex min-h-[320px] items-center justify-center rounded-xl border border-dashed bg-muted/30 px-6 text-center text-sm text-muted-foreground"><p>{THREE_D_BLOCKED_MESSAGE}</p></div>;
  }
  if (threeDStart.status === "unavailable") {
    return <div data-testid="webgl-unavailable" role="status" className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/30 px-6 text-center text-sm text-muted-foreground"><p>{THREE_D_UNAVAILABLE_MESSAGE}</p><button type="button" className="rounded-md border bg-background px-3 py-1.5 text-sm font-semibold text-foreground" onClick={threeDStart.retryNow}>Try again now</button></div>;
  }
  const fillerNoticeEntries = threeDFillerMeasurementNoticeEntries(placed);
  const fillerNoticePieceCount = fillerNoticeEntries.reduce((total, entry) => total + entry.quantity, 0);
  const hasOverMaximumFiller = fillerNoticeEntries.some((entry) => entry.over);
  const frontDatumSnaps = threeDFrontDatumSnapIndicators(placed);

  const temporaryPreviewCounterText = threeDTemporaryPreviewCounterText(temporaryPreviewCounter);
  const faucetWindowWarning = deckFaucetWindowWarning(
    sinks,
    roomOverride ?? ({ width: 144, depth: 120, ceilingHeight: 96 } as RoomData),
    openings,
  );

  /**
   * The canvas controls that used to sit in their own rows at the top of the
   * canvas: the color preview toggle, the flooring pattern, the wall heights,
   * the room-walls context and the wall-cabinet layer. They are now one menu
   * button in the floating column, so the right edge is a single line of
   * buttons and nothing juts out. The menu keeps every action and its wording.
   */
  const floatingCanvasMenu = embedded ? (
    <div className="relative">
      <FloatingColumnButton
        data-testid="three-d-mobile-canvas-tools-trigger"
        label="Canvas controls"
        tooltip="Canvas controls — color preview, flooring, wall heights, room walls, wall cabinets"
        onClick={() => setMobileCanvasToolsOpen((open) => !open)}
        aria-expanded={mobileCanvasToolsOpen}
        aria-haspopup="true"
      >
        <PanelTop className="h-5 w-5" aria-hidden="true" />
      </FloatingColumnButton>
      {mobileCanvasToolsOpen && (
        <div
          data-testid="three-d-mobile-canvas-tools-menu"
          className="absolute right-full top-0 z-40 mr-1 w-60 rounded-lg border border-slate-300 bg-white/98 p-1.5 text-xs text-[#1a2744] shadow-xl backdrop-blur"
        >
          {cabinetFinishPreviewOptions.length > 1 && (
            <button type="button" data-testid="three-d-mobile-cabinet-color-toggle" onClick={() => { cycleCabinetPreviewFinish(); setMobileCanvasToolsOpen(false); }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-semibold text-[#1a2744] hover:bg-muted" aria-pressed={Boolean(selectedCabinetPreviewFinish)}>
              <Palette className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: selectedCabinetPreviewFinish?.color ?? catalogFinish }} />
              <span className="truncate">Color: {selectedCabinetPreviewFinish?.name ?? "Plan colors"}</span>
            </button>
          )}
          <button type="button" data-testid="three-d-mobile-wall-heights" onClick={() => { setWorkspacePanel("room"); setMobileCanvasToolsOpen(false); }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-semibold text-[#1a2744] hover:bg-muted">
            <Rotate3D className="h-3.5 w-3.5" aria-hidden="true" />Move wall
          </button>
          <button type="button" data-testid="three-d-room-context-toggle" onClick={() => { setShowRoomContext((current) => !current); setMobileCanvasToolsOpen(false); }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-semibold text-[#1a2744] hover:bg-muted" aria-pressed={showRoomContext}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />{showRoomContext ? "Hide room walls" : "Show room walls"}
          </button>
          {onToggleWallLayer && (
            <button type="button" data-testid="three-d-mobile-toggle-wall-cabinets" onClick={() => { onToggleWallLayer(); setMobileCanvasToolsOpen(false); }} className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-semibold text-[#1a2744] hover:bg-muted" aria-pressed={showWallLayer}>
              <PanelTop className="h-3.5 w-3.5" aria-hidden="true" />{showWallLayer ? "Hide walls" : "Show walls"}
            </button>
          )}
          {fillerNoticeEntries.length > 0 && (
            <div data-testid="three-d-mobile-filler-notice" className={`mt-1 border-t px-2.5 pt-2 ${hasOverMaximumFiller ? "border-red-300 text-red-950" : "border-[#ead9b6] text-[#634b20]"}`}>
              <p className="font-semibold">Fillers</p>
              {fillerNoticeEntries.map((label) => <p key={`${label.masterCode}-${label.installedWidth}-${label.maximum}-${label.over}`} className="mt-1 truncate font-medium">{label.masterCode} · {formatEighthInches(label.installedWidth)} installed · {formatEighthInches(label.maximum)} max{label.over ? " · OVER MAX" : ""}{label.quantity > 1 ? <> · ×{label.quantity}</> : null}</p>)}
            </div>
          )}
        </div>
      )}
    </div>
  ) : null;

  return (
    <section ref={previewRootRef} onDragOver={(event) => event.preventDefault()} data-immersive={immersive ? "true" : undefined} className={`relative ${embedded ? "flex h-full min-h-0 flex-col" : ""} ${isFullscreen ? "h-screen w-screen overflow-y-auto bg-background p-3 sm:p-5" : ""} ${immersive ? "h-full min-h-0 flex-col bg-background" : ""} ${className ?? ""}`} aria-label="Interactive three-dimensional room preview">
	  {backsplashTextureWarning && <div role="alert" data-testid="backsplash-texture-warning" className="absolute left-1/2 top-3 z-40 max-w-[min(36rem,calc(100%-1.5rem))] -translate-x-1/2 rounded-lg border border-amber-600 bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-950 shadow-lg">{backsplashTextureWarning}</div>}
	  {temporaryPreviewMessage && <div data-testid="three-d-temporary-preview" className="absolute left-3 top-3 z-30 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs font-semibold text-amber-900 shadow-sm backdrop-blur"><span>{temporaryPreviewMessage}</span>{temporaryPreviewCounterText && <span data-testid="three-d-temporary-preview-counter" className="shrink-0 rounded-full border border-amber-400 bg-white px-2 py-1 text-[11px] font-bold text-amber-900">{temporaryPreviewCounterText}</span>}{onClearTemporaryPreview && <button type="button" onClick={onClearTemporaryPreview} className="rounded border border-amber-400 bg-white px-2 py-1 text-[11px] font-bold text-amber-900 active:scale-95">Clear preview</button>}</div>}
      {/* Admin color debug (`?colorTrace=1`). Read-only, and only when a trace was
          recorded: it shows the accepted run, the winning layer, any override, and
          the hex every surface ended up with. */}
      {colorTrace && !colorTraceDismissed && (
        <ColorTracePanel
          trace={colorTrace}
          onClose={() => setColorTraceDismissed(true)}
          onCopy={() => { void navigator.clipboard?.writeText(colorTraceToText(colorTrace)); }}
        />
      )}
      {!embedded && <div className="sticky top-0 z-30 mb-2 flex items-center justify-between gap-3 border-b bg-background/95 py-2 backdrop-blur">
        <div className="min-w-0"><p className="text-sm font-semibold">3D Designer</p><p className="truncate text-[11px] text-muted-foreground">{renderExistingDesign ? `${placed.length} cabinets · synchronized with your plan` : "Start placing catalog cabinets"}</p></div>
        <div className="flex shrink-0 gap-1"><Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={toggleFullscreen}>{isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</Button><Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setResetKey((current) => current + 1)}><Camera className="h-4 w-4" /></Button></div>
      </div>}
      <div className={`relative overflow-hidden ${immersive ? "min-h-0 flex-1 rounded-none border-0 bg-[#f6f3ed] shadow-none" : "rounded-xl border bg-[#f6f3ed] shadow-inner"} transition-opacity duration-300 touch-none ${embedded ? "min-h-[300px] flex-1" : isFullscreen ? "h-[calc(100vh-9rem)] min-h-[480px]" : "h-[58dvh] min-h-[400px] sm:h-[62vh]"} ${materialTransitioning ? "opacity-75" : "opacity-100"}`} onPointerDown={handleRoomPointerDown} onPointerMove={handleRoomPointerMove} onPointerUp={handleRoomPointerUp} onPointerCancel={(event) => { pointerStartRef.current = null; finishRightDrag(event, true); }} onDoubleClick={(event) => { if (openDoorAtPoint(event.clientX, event.clientY)) return; const openingSelection = inspectOpeningAtPoint(event.clientX, event.clientY); if (openingSelection?.kind === "window" && onOpenWindowEditor) { setMovePanelOpen(false); onSelectOpening?.(openingSelection.uid); onOpenWindowEditor(openingSelection.uid); return; } const selection = inspectCabinetAtPoint(event.clientX, event.clientY); if (selection?.uid && onOpenCabinetEditor) { setMovePanelOpen(false); onOpenCabinetEditor(selection.uid); } }} onContextMenu={openPlacedItemContextMenu} onDragOver={(event) => {
        event.preventDefault();
        const key = event.dataTransfer.getData("text/plain") || draggedCatalogId || "";
        const item = catalogItems.find((candidate) => `${candidate.category}:${candidate.id}` === key) ?? catalogDragItem;
        if (!item || !roomOverride || !item.width || item.width <= 0) { setCatalogDragMeasurement(null); return; }
        const target = catalogDropTargetAtPoint(event.clientX, event.clientY);
        const wall = target?.wall ?? catalogDropWall;
        if (!target || !wall) { setCatalogDragMeasurement(null); return; }
        const layer = item.placement === "wall" ? "wall" : "base";
	        const lowerTarget = !event.shiftKey && item.placement === "wall" && target.placementUid
          ? placed.find((cabinet) => cabinet.uid === target.placementUid) ?? null
          : null;
        const lowerSpot = lowerTarget
          ? selectedLowerCabinetWallPlacement(lowerTarget, roomOverride, item.width, item.depth ?? STD.WALL_DEPTH, item.height ?? STD.WALL_HEIGHT, placed, openings)
          : null;
        if (lowerSpot) {
          const targetWall = cabinetWall(lowerTarget!, roomOverride);
          const horizontal = targetWall === "top" || targetWall === "bottom";
          const snapStart = horizontal ? lowerSpot.x : lowerSpot.y;
          const exactGap = { side: targetWall, layer: "wall" as const, start: snapStart, length: item.width, center: snapStart + item.width / 2, isStandardSize: true, isFillerSize: false };
	          setCatalogDragMeasurement({ item, fit: { gap: exactGap, containsTarget: true, requiredSpan: item.width, availableSpan: item.width, shortage: 0, snapStart, snapEnd: snapStart + item.width, before: 0, after: 0, status: "valid" }, wall: targetWall, freehand: false });
          return;
        }
        const gaps = wallGaps(roomOverride, placed, openings, 0.5).filter((gap) => gap.side === wall && gap.layer === layer);
        const targetAlong = wall === "top" || wall === "bottom" ? target.x : target.y;
	        const fit = event.shiftKey ? wallGapFreehandPreview(gaps, targetAlong, item.width) : wallGapFitPreview(gaps, targetAlong, item.width);
	        setCatalogDragMeasurement(fit ? { item, fit, wall, freehand: event.shiftKey } : null);
	      }} onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCatalogDragMeasurement(null); }} onDrop={(event) => { event.preventDefault(); const key = event.dataTransfer.getData("text/plain"); const item = catalogItems.find((candidate) => `${candidate.category}:${candidate.id}` === key) ?? catalogDragItem; if (item) onAddCatalogItem?.(item, catalogDropTargetAtPoint(event.clientX, event.clientY), event.shiftKey); setDraggedCatalogId(null); setCatalogDragMeasurement(null); }}>
			        <div ref={mountRef} className="h-full w-full" />
			        {webglContextLost && (
			          <div data-testid="webgl-context-lost" role="status" className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 px-6 text-center text-sm font-medium text-foreground">
			            {THREE_D_RECONNECTING_MESSAGE}
			          </div>
			        )}
			        {placedItemMenu && <PlacedItemContextMenu menu={placedItemMenu} onEdit={onOpenCabinetEditor ? (uid) => { setPlacedItemMenu(null); onOpenCabinetEditor(uid); } : undefined} onMove={onMoveCabinet ? (uid) => { setPlacedItemMenu(null); onSelectCabinet?.(uid); setMovePanelOpen(true); } : undefined} onRemove={onRemoveCabinet ? (uid) => { setPlacedItemMenu(null); preserveCurrentCameraView(); onRemoveCabinet(uid); setSelectedCabinet(null); setMovePanelOpen(false); } : undefined} onClose={() => setPlacedItemMenu(null)} />}
			        {faucetWindowWarning && (
			          <div data-testid="faucet-window-conflict" role="alert" className="pointer-events-none absolute bottom-16 left-3 z-30 max-w-sm rounded-lg border border-amber-500 bg-amber-50/95 px-3 py-2 text-xs font-semibold leading-snug text-amber-950 shadow-lg">
			            {faucetWindowWarning}
			          </div>
			        )}
			        {selectedFurnitureUid && (() => {
		          const item = furniture.find((candidate) => candidate.uid === selectedFurnitureUid);
		          const definition = FURNITURE_CATALOG.find((candidate) => candidate.id === item?.defId);
		          const profile = verifiedPelicanBathroomFixtureProfile(item?.pelicanCode ?? definition?.pelicanCode);
		          if (!item || !definition || !profile) return null;
			          return <div data-testid="three-d-bathroom-fixture-canvas-actions" data-ui-overlay="bathroom-fixture-actions" className="absolute bottom-3 left-3 z-30 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-white/95 p-2 text-xs shadow-lg backdrop-blur" onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
			            <span className="min-w-0 max-w-32 truncate font-semibold text-[#1a2744]" title={profile?.pelicanCode ?? definition.name}>{profile?.pelicanCode ?? definition.name.split(" · ")[0]}</span>
			            {onRotateFurniture && <button type="button" data-testid="three-d-bathroom-rotate" onClick={() => onRotateFurniture(item.uid)} className="inline-flex min-h-10 items-center gap-1 rounded border border-[#1a2744]/35 px-2 font-semibold text-[#1a2744] hover:bg-slate-100 active:scale-95"><Rotate3D className="h-4 w-4" />Rotate 90°</button>}
			            {onRemoveFurniture && <button type="button" data-testid="three-d-bathroom-remove" onClick={() => { preserveCurrentCameraView(); onRemoveFurniture(item.uid); onSelectFurniture?.(null); }} className="inline-flex min-h-10 items-center gap-1 rounded border border-rose-300 px-2 font-semibold text-rose-700 hover:bg-rose-50 active:scale-95"><Trash2 className="h-4 w-4" />Remove</button>}
		          </div>;
			        })()}
			        {selectedCabinetPreviewFinish && <div data-testid="three-d-cabinet-color-preview-status" role="status" className="pointer-events-none absolute bottom-3 left-3 z-20 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-lg border border-[#d9c196] bg-[#fffaf1]/95 px-3 py-2 text-xs font-semibold text-[#614512] shadow-sm backdrop-blur"><span className="h-4 w-4 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: selectedCabinetPreviewFinish.color }} /><span className="truncate">Color check: {selectedCabinetPreviewFinish.name} · rear filler matches · not saved</span></div>}
		        {cabinetDragMeasurement && <div data-testid="three-d-cabinet-drag-highlight" aria-hidden="true" className={`pointer-events-none absolute inset-1 z-20 rounded-xl border-4 transition-colors ${cabinetDragMeasurement.preview.candidate ? "border-emerald-500 shadow-[inset_0_0_32px_rgba(16,185,129,0.2)]" : "border-rose-500 shadow-[inset_0_0_32px_rgba(244,63,94,0.2)]"}`} />}
		        {cabinetDragMeasurement && <div data-testid="three-d-cabinet-drag-measurement" role="status" aria-live="polite" className={`pointer-events-none absolute left-3 top-14 z-30 max-w-[calc(100%-1.5rem)] rounded-lg border px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur ${cabinetDragMeasurement.preview.candidate ? "border-emerald-600 bg-emerald-50/95 text-emerald-950" : "border-rose-600 bg-rose-50/95 text-rose-950"}`}><span className="block text-[10px] font-bold uppercase tracking-wide">{cabinetDragMeasurement.preview.candidate ? (cabinetDragMeasurement.preview.freehand ? "Shift freehand position" : cabinetDragMeasurement.preview.snapped ? "Valid zero-gap snap" : "Valid drop position") : "Invalid cabinet position"} · {cabinetDragMeasurement.preview.wall} wall · 0&quot; overlap required</span><span>{threeDCabinetWallDragText(cabinetDragMeasurement.cabinet, cabinetDragMeasurement.preview)}</span></div>}
		        {cabinetDragMeasurement?.preview.fit.status === "valid" && <ThreeDRemainingSpaceLine before={cabinetDragMeasurement.preview.fit.before} after={cabinetDragMeasurement.preview.fit.after} />}
		        {catalogDragMeasurement && <div data-testid="three-d-catalog-drag-highlight" aria-hidden="true" className={`pointer-events-none absolute inset-1 z-20 rounded-xl border-4 transition-colors ${catalogDragMeasurement.fit.status === "valid" ? "border-emerald-500 shadow-[inset_0_0_32px_rgba(16,185,129,0.2)]" : "border-rose-500 shadow-[inset_0_0_32px_rgba(244,63,94,0.2)]"}`} />}
		        {catalogDragMeasurement && <div data-testid="three-d-catalog-drag-measurement" role="status" aria-live="polite" className={`pointer-events-none absolute left-3 top-14 z-30 max-w-[calc(100%-1.5rem)] rounded-lg border px-3 py-2 text-xs font-semibold shadow-lg backdrop-blur ${catalogDragMeasurement.fit.status === "valid" ? "border-emerald-600 bg-emerald-50/95 text-emerald-950" : "border-rose-600 bg-rose-50/95 text-rose-950"}`}><span className="block text-[10px] font-bold uppercase tracking-wide">{catalogDragMeasurement.fit.status === "valid" ? (catalogDragMeasurement.freehand ? "Shift freehand space" : "Valid snap space") : "Invalid drop space"} · {catalogDragMeasurement.wall} wall · 0&quot; overlap required</span><span>{threeDCatalogDragFitText(catalogDragMeasurement.item, catalogDragMeasurement.fit)}</span></div>}
		        {catalogDragMeasurement?.fit.status === "valid" && <ThreeDRemainingSpaceLine before={catalogDragMeasurement.fit.before} after={catalogDragMeasurement.fit.after} />}
		        {hybridPlanUnderlay && <div data-testid="three-d-plan-underlay-badge" className="pointer-events-none absolute left-3 top-3 z-20 rounded-md border border-[#d9c196] bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#634b20] shadow-sm backdrop-blur">3D over plan · same placement rules</div>}
	        {temporaryPreviewMessage && <div data-testid="three-d-preview-fade" aria-hidden="true" className={`pointer-events-none absolute inset-0 z-10 bg-background transition-opacity duration-200 motion-reduce:hidden ${temporaryPreviewFading ? "opacity-40" : "opacity-0"}`} />}
        {embedded && onDoorStyleChange && isFullscreen && <div className="absolute bottom-3 left-3 z-30 flex max-w-[calc(100%-1.5rem)]" onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}><ColorStyleQuickPicker testId="three-d-color-style-picker" styles={doorStyleChoices} value={selectedDoorStyleId} onChange={onDoorStyleChange} /></div>}
        {embedded && <div className={`${THREE_D_EMBEDDED_TOOLBAR_CLASS} ${tabletOverlay ? "hidden" : "hidden sm:flex"} ${onToggleImmersive ? "top-[3.75rem]" : ""}`} onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}><button type="button" data-testid="three-d-add-cabinet" onClick={() => setWorkspacePanel("catalog")} className="inline-flex items-center gap-1.5 rounded-md bg-[#1a2744] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1a2744]/85 active:scale-95"><Plus className="h-3.5 w-3.5" />Add cabinet</button>{cabinetFinishPreviewOptions.length > 1 && <button type="button" data-testid="three-d-cabinet-color-toggle" onClick={cycleCabinetPreviewFinish} aria-pressed={Boolean(selectedCabinetPreviewFinish)} className={`inline-flex max-w-52 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${selectedCabinetPreviewFinish ? "border-[#a87f33] bg-[#fff7e8] text-[#614512]" : "bg-background text-[#1a2744] hover:bg-muted"}`} title="Temporarily show every cabinet and rear filler in the next selected finish"><Palette className="h-3.5 w-3.5" /><span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: selectedCabinetPreviewFinish?.color ?? catalogFinish }} /><span className="truncate">Color: {selectedCabinetPreviewFinish?.name ?? "Plan colors"}</span></button>}<ThreeDFloorMaterialControl mosaicFloor={isMosaicFloorProduct({ name: catalogFlooringName, category: catalogFlooringCategory, subCategory: catalogFlooringSubCategory })} mosaicFloorPattern={mosaicFloorPattern} onMosaicFloorPatternChange={onMosaicFloorPatternChange} rotation={flooringRotationDeg} onRotationChange={onFlooringRotationChange} testId="three-d-flooring-rotation" /><button type="button" data-testid="three-d-wall-heights" onClick={() => setWorkspacePanel("room")} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold text-[#1a2744] transition hover:bg-muted active:scale-95" aria-label="Set individual wall heights"><Rotate3D className="h-3.5 w-3.5" />Wall heights</button><button type="button" data-testid="three-d-room-context-toggle" onClick={() => setShowRoomContext((current) => !current)} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold text-[#1a2744] transition hover:bg-muted active:scale-95" aria-pressed={showRoomContext} title={showRoomContext ? "Hide the room walls for an unobstructed cabinet view" : "Show the finished-thickness room walls and mitered corners"}><Eye className="h-3.5 w-3.5" />{showRoomContext ? "Hide room walls" : "Show room walls"}</button>{onToggleWallLayer && <button type="button" data-testid="three-d-toggle-wall-cabinets" onClick={onToggleWallLayer} className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold text-[#1a2744] transition hover:bg-muted active:scale-95" aria-pressed={showWallLayer}><PanelTop className="h-3.5 w-3.5" />{showWallLayer ? "Hide wall cabinets" : "Show wall cabinets"}</button>}</div>}
        {fillerNoticeEntries.length > 0 && <div data-testid="three-d-filler-notice-chip" className={`absolute left-3 z-20 ${tabletOverlay ? "top-3" : "bottom-16"}`} onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => setFillerChipOpen((open) => !open)} aria-expanded={fillerChipOpen} className={`inline-flex h-11 items-center gap-1.5 rounded-full border bg-[#fffaf1]/95 px-3 text-xs font-semibold shadow-sm backdrop-blur active:scale-95 ${hasOverMaximumFiller ? "border-red-300 text-red-950" : "border-[#d9c196] text-[#634b20]"}`}>Fillers ({fillerNoticePieceCount})</button>
          {fillerChipOpen && <div className={`mt-1 w-56 rounded-lg border bg-[#fffaf1]/98 px-2.5 py-2 text-xs shadow-lg backdrop-blur ${hasOverMaximumFiller ? "border-red-300 text-red-950" : "border-[#d9c196] text-[#634b20]"}`}><p className="font-semibold">Fillers</p>{fillerNoticeEntries.map((label) => <p key={`${label.masterCode}-${label.installedWidth}-${label.maximum}-${label.over}`} className="mt-0.5 truncate font-medium">{label.masterCode} · {formatEighthInches(label.installedWidth)} installed · {formatEighthInches(label.maximum)} max{label.over ? " · OVER MAX" : ""}{label.quantity > 1 ? <> · ×{label.quantity}</> : null}</p>)}</div>}
        </div>}
	        {frontDatumSnaps.length > 0 && <div data-testid="three-d-45-degree-front-datum-snap" role="status" aria-live="polite" className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[calc(100%-11rem)] rounded-lg border border-emerald-500 bg-emerald-50/95 px-2.5 py-2 text-xs text-emerald-950 shadow-lg backdrop-blur">
	          <div className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" /><div><p className="font-bold uppercase tracking-wide">45° front datum snapped</p>{frontDatumSnaps.map((snap) => <p key={snap.groupId} className="mt-0.5 font-medium"><span className="font-bold">{snap.datumIn}&quot;</span> {snap.placement === "wall" ? "wall-cabinet" : "base/tall cabinet"} front · {snap.cabinetCodes[0]} ↔ {snap.cabinetCodes[1]}</p>)}</div></div>
	        </div>}
	        {materialTransitioning && <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/25 backdrop-blur-[1px]"><span className="inline-flex items-center gap-2 rounded-full bg-background/95 px-3 py-1.5 text-xs font-medium shadow-sm"><LoaderCircle className="h-3.5 w-3.5 animate-spin text-[#a87f33]" />Updating preview</span></div>}
        {renderExistingDesign && rangeHoodStatus.needs2DPlacement && <div data-testid="three-d-range-hood-status" className="absolute left-3 top-3 max-w-[calc(100%-1.5rem)] rounded-lg border border-amber-200 bg-amber-50/95 px-3 py-2 text-xs text-amber-900 shadow-sm backdrop-blur"><span>Add a range hood in the catalog to show it above this saved range.</span>{onAddRangeHood && <button type="button" onClick={onAddRangeHood} className="ml-1 font-semibold underline underline-offset-2">Add now</button>}</div>}
	        {/* One column, one axis. Every floating control on the right edge of
	            the drawing surface lives here: fullscreen, the canvas controls
	            menu, zoom, the page's quick adds, reset, share, the
	            final preview, and the PAN pad last at the bottom. */}
	        <div
	          data-testid={THREE_D_FLOATING_COLUMN_TEST_ID}
	          role="group"
	          aria-label="3D view controls"
	          className={`${THREE_D_VIEWER_COLUMN_CLASS} ${tabletOverlay ? "" : "hidden sm:flex"}`}
	          onPointerDown={(event) => event.stopPropagation()}
	          onPointerUp={(event) => event.stopPropagation()}
	        >
	          <ThreeDViewerNavigationControls
	            onZoom={zoomViewer}
	            onReset={resetViewerNavigation}
	            onShare={shareCurrentView}
	            onPhotoRender={openPhotoRenderDialog}
	            onPan={panViewer}
	            hidePan={tabletTier.touch}
	            {...(tabletOverlay ? { testId: "three-d-tablet-navigation" } : {})}
	            leading={
	              <>
	                {onToggleImmersive && (
	                  <FloatingColumnButton
	                    data-testid="three-d-immersive-toggle"
	                    data-immersive={immersive ? "true" : "false"}
	                    label={immersiveToggleLabel(immersive).ariaLabel}
	                    tooltip={immersiveToggleLabel(immersive).title}
	                    onClick={onToggleImmersive}
	                    aria-pressed={immersive}
	                  >
	                    {immersive ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
	                  </FloatingColumnButton>
	                )}
	                {floatingCanvasMenu}
	              </>
	            }
	            quickActions={floatingQuickActions}
	            trailing={
              <>
                {floatingAutoDesignAction}
                {floatingChecklistAction}
              </>
            }
	          />
	        </div>
	        {!tabletOverlay && (
	          <MobileThreeDViewerNavigation onZoom={zoomViewer} onReset={resetViewerNavigation} onShare={shareCurrentView} onPhotoRender={openPhotoRenderDialog} onPan={panViewer} quickActions={floatingQuickActions} trailing={floatingAutoDesignAction} />
	        )}
	      </div>
	      {selectedCabinet && (() => {
		        const line = threeDOrderLineForSelectedCabinet(orderLines, selectedCabinet);
		        const masterTracItem = masterTracProduct(selectedCabinet.masterCode);
		        const selectedPrice = line?.lineTotal ?? masterTracItem?.listEachUsd ?? null;
		        const description = threeDSelectedCabinetDescription(selectedCabinet);
		        const selectedPlacedCabinet = selectedCabinet.uid ? placed.find((cabinet) => cabinet.uid === selectedCabinet.uid) ?? null : null;
		        const selectedStackerParent = selectedPlacedCabinet?.stackedOnCabinetUid
		          ? placed.find((cabinet) => cabinet.uid === selectedPlacedCabinet.stackedOnCabinetUid) ?? null
		          : null;
		        const canSnapSelectedGlassToFront = Boolean(
		          onSnapGlassCabinetToFront &&
		          selectedPlacedCabinet &&
		          selectedStackerParent &&
		          isStacker(selectedPlacedCabinet) &&
		          isGlassDoorCabinet(selectedPlacedCabinet) &&
		          Number(selectedStackerParent.depth) - Number(selectedPlacedCabinet.depth) > 0.25,
		        );
		        const adminConfigHref = selectedPlacedCabinet ? cabinetConfigHref?.(selectedPlacedCabinet) ?? null : null;
	        const selectedWall = selectedPlacedCabinet && roomOverride ? cabinetWall(selectedPlacedCabinet, roomOverride) : null;
		        const wallFit = selectedPlacedCabinet && island && selectedPlacedCabinet.islandFace
		          ? islandFaceFitMeasure(selectedPlacedCabinet, island, placed)
		          : selectedPlacedCabinet && roomOverride && selectedWall
		            ? wallCabinetFitMeasure(selectedPlacedCabinet, roomOverride, placed, openings, selectedWall)
		            : null;
	        const wallFitText = threeDWallFitGuideText(wallFit);
	        const fittedFillerWidthText = selectedPlacedCabinet ? threeDFittedFillerWidthText(selectedPlacedCabinet) : null;
	        const refrigeratorBayProof = selectedPlacedCabinet && roomOverride && isRefrigerator(selectedPlacedCabinet)
	          ? refrigeratorBayVerificationMetrics(placed, selectedPlacedCabinet, roomOverride)
	          : null;
		        return <div data-testid="three-d-cabinet-attributes" className={threeDSelectedCabinetDockClass()}>
		          <button type="button" aria-label="Close cabinet attributes" onClick={() => { setSelectedCabinet(null); setMovePanelOpen(false); }} className="absolute right-1.5 top-1 z-10 flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground">×</button>
		          <div data-testid="three-d-cabinet-attributes-compact" className={embedded && !selectedCabinetInspectorExpanded ? "flex min-w-0 items-center gap-2 pr-7" : "hidden"}>
		            <Info className="h-3.5 w-3.5 shrink-0 text-[#a87f33]" />
		            <p className="shrink-0 text-xs font-bold">{selectedCabinet.masterCode}</p>
		            {onRemoveCabinet && selectedCabinet.uid && <button type="button" data-testid="three-d-delete-selected-compact" aria-label={`Delete ${selectedCabinet.masterCode}`} title="Delete" onClick={() => { preserveCurrentCameraView(); onRemoveCabinet(selectedCabinet.uid!); setSelectedCabinet(null); setMovePanelOpen(false); setPlacedItemMenu(null); }} className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-red-300 text-red-700 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>}
		            <p data-testid="three-d-cabinet-description" className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={description}>{description}</p>
		            <span className={`shrink-0 text-xs font-semibold ${selectedPrice == null ? "text-rose-700" : "text-foreground"}`}>{selectedPrice == null ? "Unavailable" : `$${selectedPrice.toFixed(2)}${masterTracItem ? " 2022 List" : ""}`}</span>
		            <button type="button" data-testid="three-d-expand-cabinet-attributes" aria-expanded="false" onClick={() => setSelectedCabinetInspectorExpanded(true)} className="inline-flex h-7 shrink-0 items-center gap-1 rounded border bg-white px-2 text-[11px] font-semibold text-[#1a2744] shadow-sm transition hover:bg-muted active:scale-95">Details <ChevronDown className="h-3.5 w-3.5" /></button>
		          </div>
		  <div className={`grid min-w-0 gap-1 pr-6 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)_auto_auto] md:items-center ${embedded && !selectedCabinetInspectorExpanded ? "hidden" : ""}`}>
		            <div data-testid="three-d-cabinet-summary" className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-1.5">
		              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#a87f33]" />
		              <div className="min-w-0">
		                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
		                  <p className="shrink-0 text-xs font-bold">{selectedCabinet.masterCode}</p>
		                  {onRemoveCabinet && selectedCabinet.uid && <button type="button" data-testid="three-d-delete-selected" aria-label={`Delete ${selectedCabinet.masterCode}`} title="Delete" onClick={() => { preserveCurrentCameraView(); onRemoveCabinet(selectedCabinet.uid!); setSelectedCabinet(null); setMovePanelOpen(false); setPlacedItemMenu(null); }} className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-red-300 text-red-700 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></button>}
		                  <p data-testid="three-d-cabinet-description" className="min-w-0 truncate text-muted-foreground" title={description}>{description}</p>
		                </div>
		                <div className="mt-0.5 flex min-w-0 flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
		                  <span className="truncate">{masterTracItem ? `MasterTrac · ${masterTracItem.finish}` : `${scene.materials?.cabinet.doorStyle ?? "Catalog"} · ${scene.materials?.cabinet.doorPanelType ?? "panel"}`}</span>
		                  <span className={`font-semibold ${selectedPrice == null ? "text-rose-700" : "text-foreground"}`}>{selectedPrice == null ? "Unavailable" : `$${selectedPrice.toFixed(2)}${masterTracItem ? " · 2022 List reference" : ""}`}</span>
		                </div>
			                {selectedPlacedCabinet?.masterTracConceptStorage && <p className="mt-1 text-[10px] font-medium text-amber-800">Illustrative {selectedPlacedCabinet.masterTracConceptStorage.kind} in this bay · pictured configuration, not installation geometry. See reference SKU lines in Materials.</p>}
			                {selectedPlacedCabinet?.masterTracShelfCut && <p data-testid="three-d-mastertrac-cut" className="mt-1 text-[10px] font-semibold text-amber-800">Installed {selectedPlacedCabinet.masterTracShelfCut.installedWidthIn}″ from {selectedPlacedCabinet.masterTracShelfCut.stockWidthIn}″ purchased stock · {selectedPlacedCabinet.masterTracShelfCut.offcutIn}″ offcut. Field cut and template/rebore required.</p>}
		                {fittedFillerWidthText && <p data-testid="three-d-fitted-filler-width" className="mt-1 inline-flex max-w-full rounded border border-[#d9c196] bg-[#fffaf1] px-1.5 py-0.5 font-semibold text-[#634b20]">{fittedFillerWidthText}</p>}
		                {selectedPlacedCabinet && refrigeratorEndPanelCutDownNote(selectedPlacedCabinet.refrigeratorPanelStockDepth, selectedPlacedCabinet.depth) && (
		                  <p data-testid="three-d-refrigerator-panel-depth" className="mt-1 text-[10px] font-semibold text-amber-800">{formatEighthInches(selectedPlacedCabinet.depth)} deep · {refrigeratorEndPanelCutDownNote(selectedPlacedCabinet.refrigeratorPanelStockDepth, selectedPlacedCabinet.depth)}</p>
		                )}
		                {refrigeratorBayProof && <div data-testid="three-d-refrigerator-bay-proof" className={`mt-1 rounded border px-1.5 py-1 text-[10px] ${refrigeratorBayProof.hasLeftPanel && refrigeratorBayProof.hasRightPanel && refrigeratorBayProof.bridgeCenterOffset != null ? "border-emerald-300 bg-emerald-50 text-emerald-950" : "border-amber-300 bg-amber-50 text-amber-950"}`}>
		                  <div className="font-bold uppercase tracking-wide">Refrigerator dimensions · selected parts</div>
		                  <dl className="mt-0.5 grid grid-cols-2 gap-x-2 gap-y-0.5 sm:grid-cols-4">
		                    <div><dt className="uppercase opacity-70">Depth</dt><dd className="font-semibold">{formatEighthInches(selectedPlacedCabinet?.depth ?? 0)}</dd></div>
		                    <div><dt className="uppercase opacity-70">Opening</dt><dd className="font-semibold">{formatEighthInches(refrigeratorBayProof.openingWidth)}</dd></div>
		                    <div><dt className="uppercase opacity-70">Left gap</dt><dd className="font-semibold">{refrigeratorBayProof.leftGap == null ? "Panel missing" : formatEighthInches(refrigeratorBayProof.leftGap)}</dd></div>
		                    <div><dt className="uppercase opacity-70">Right gap</dt><dd className="font-semibold">{refrigeratorBayProof.rightGap == null ? "Panel missing" : formatEighthInches(refrigeratorBayProof.rightGap)}</dd></div>
		                    <div><dt className="uppercase opacity-70">Cap center</dt><dd className="font-semibold">{refrigeratorBayProof.bridgeCenterOffset == null ? "Cap missing" : `${formatEighthInches(Math.abs(refrigeratorBayProof.bridgeCenterOffset))} offset`}</dd></div>
		                  </dl>
		                </div>}
		              </div>
		            </div>
		            {wallFitText && wallFit && <div data-testid="three-d-active-wall-clearance" role="status" aria-live="polite" className={`min-w-0 rounded border px-1.5 py-1 ${!wallFit.seated ? "border-amber-300 bg-amber-50 text-amber-900" : wallFit.status === "fits" ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-rose-300 bg-rose-50 text-rose-900"}`}>
		              <div className="flex items-center justify-between gap-2"><span className="text-[9px] font-bold uppercase tracking-wide">Placement · 0&quot; overlap</span><span className="font-bold">{wallFit.status === "fits" ? "Fits" : wallFit.status === "overlap" ? "Overlap" : "Check"}</span></div>
		              <dl data-testid="three-d-cabinet-measurement-grid" className="mt-0.5 grid grid-cols-2 gap-x-2 gap-y-0.5 sm:grid-cols-4">
		                <div className="min-w-0"><dt className="text-[9px] uppercase opacity-75">Opening</dt><dd className="truncate font-semibold">{formatEighthInches(wallFit.availableSpan)}</dd></div>
		                <div className="min-w-0"><dt className="text-[9px] uppercase opacity-75">Cabinet</dt><dd className="truncate font-semibold">{formatEighthInches(wallFit.requiredSpan)}</dd></div>
		                <div className="min-w-0"><dt className="text-[9px] uppercase opacity-75">Position</dt><dd className="truncate font-semibold">{formatEighthInches(wallFit.snapStart)}–{formatEighthInches(wallFit.snapEnd)}</dd></div>
		                <div className="min-w-0"><dt className="text-[9px] uppercase opacity-75">Remaining</dt><dd className="truncate font-semibold">{formatEighthInches(wallFit.before)} L · {formatEighthInches(wallFit.after)} R</dd></div>
		              </dl>
		              <span className="sr-only">{wallFitText}</span>
		            </div>}
		            {selectedCabinet.uid && onMoveCabinet && <div data-testid="three-d-selected-cabinet-dpad" data-ui-overlay="cabinet-move" aria-label="Move selected cabinet" onWheelCapture={claimCabinetMoveControlEvent} onContextMenu={claimCabinetMoveControlEvent} onPointerDown={stopCabinetMoveControlEvent} onPointerUp={stopCabinetMoveControlEvent} onClick={stopCabinetMoveControlEvent} className="pointer-events-auto relative z-30 flex shrink-0 items-end justify-start gap-1 rounded border bg-muted/30 p-0.5 md:justify-center">
                      <div className="grid grid-cols-3 gap-0.5">
		                <span />
		                <ThreeDCabinetMoveButton testId="three-d-move-up" direction="up" onMove={requestCabinetMove} className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-t-md border border-border bg-white shadow-sm active:scale-95" title={`Move up ${formatEighthInches(moveIncrementIn)}`}><ArrowUp className="h-4 w-4 text-[#1a2744]" /></ThreeDCabinetMoveButton>
		                <span />
		                <ThreeDCabinetMoveButton testId="three-d-move-left" direction="left" onMove={requestCabinetMove} className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-l-md border border-border bg-white shadow-sm active:scale-95" title={`Move left ${formatEighthInches(moveIncrementIn)}`}><ArrowLeft className="h-4 w-4 text-[#1a2744]" /></ThreeDCabinetMoveButton>
		                <button type="button" onClick={(event) => { event.stopPropagation(); preserveCurrentCameraView(); setAutoRotate(false); onRotateCabinet?.(selectedCabinet.uid!); }} className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-sm border border-[#1a2744] bg-[#1a2744] shadow-sm active:scale-95" title="Rotate 90 degrees"><Rotate3D className="h-4 w-4 text-white" /></button>
		                <ThreeDCabinetMoveButton testId="three-d-move-right" direction="right" onMove={requestCabinetMove} className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-r-md border border-border bg-white shadow-sm active:scale-95" title={`Move right ${formatEighthInches(moveIncrementIn)}`}><ArrowRight className="h-4 w-4 text-[#1a2744]" /></ThreeDCabinetMoveButton>
		                <span />
                        <ThreeDCabinetMoveButton testId="three-d-move-down" direction="down" onMove={requestCabinetMove} className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-b-md border border-amber-500 bg-amber-50 shadow-sm active:scale-95" title={`Move down ${formatEighthInches(moveIncrementIn)}`}><ArrowDown className="h-4 w-4 text-[#1a2744]" /></ThreeDCabinetMoveButton>
		                <span />
		              </div>
		              <label className="flex min-w-[92px] flex-col rounded border border-border bg-white px-1.5 py-1 text-[#1a2744] shadow-sm" title="Type an exact movement amount in inches, such as 2.5, 1/2, 1 3/8, or ¾">
		                <span className="text-[8px] font-bold uppercase tracking-wide">Move distance</span>
		                <span className="flex items-center gap-0.5">
		                  <input data-testid="three-d-move-increment" aria-label="Move distance in inches" type="text" inputMode="decimal" value={moveIncrementText} onFocus={(event) => event.currentTarget.select()} onChange={(event) => setMoveIncrementText(event.currentTarget.value)} onBlur={() => setMoveIncrementText(String(moveIncrementIn))} onKeyDown={(event) => { if (event.key === "Enter") { setMoveIncrementText(String(moveIncrementIn)); event.currentTarget.blur(); } else if (event.key === "Escape") { setMoveIncrementText(String(moveIncrementIn)); event.currentTarget.blur(); } }} className="h-6 min-w-0 w-16 bg-transparent text-right text-[11px] font-bold tabular-nums outline-none" />
		                  <span className="text-[10px] font-bold" aria-hidden="true">&quot;</span>
		                </span>
		              </label>
		              {cabinetMoveResult && <p data-testid="three-d-cabinet-move-result" role="status" aria-live="polite" className={`max-w-36 text-[9px] font-semibold leading-tight ${cabinetMoveResult.status === "moved" ? "text-emerald-700" : "text-rose-700"}`}>{cabinetMoveResult.message}</p>}
		            </div>}
			            {selectedCabinet.uid && <div data-testid="three-d-cabinet-actions" className="flex min-w-0 items-center gap-1 overflow-x-auto pt-0.5 md:pt-0">
			              {embedded && <button type="button" data-testid="three-d-collapse-cabinet-attributes" aria-expanded="true" onClick={() => setSelectedCabinetInspectorExpanded(false)} className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded border bg-white px-2 text-[11px] font-semibold text-[#1a2744] shadow-sm transition hover:bg-muted active:scale-95"><ChevronDown className="h-3.5 w-3.5 rotate-180" />Collapse</button>}
			              {canSnapSelectedGlassToFront && <button type="button" data-testid="three-d-glass-stacker-snap-to-front" onClick={() => { preserveCurrentCameraView(); setAutoRotate(false); setCabinetMoveResult(onSnapGlassCabinetToFront!(selectedCabinet.uid!)); }} className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded border border-emerald-400 bg-emerald-50 px-2 font-semibold text-emerald-900 transition hover:bg-emerald-100 active:scale-95" title={`Align with the front of ${selectedStackerParent?.masterCode ?? "the deeper parent cabinet"}`}><Magnet className="h-3 w-3" />Snap to Front</button>}
			              {onOpenCabinetEditor && <button type="button" data-testid="three-d-edit-cabinet" onClick={() => onOpenCabinetEditor(selectedCabinet.uid!)} className="h-7 shrink-0 whitespace-nowrap rounded bg-[#1a2744] px-2 font-semibold text-white shadow-sm transition hover:bg-[#1a2744]/85 active:scale-95">{masterTracItem ? "Board elevation & SKU" : "Cabinet attributes"}</button>}
		              {onOpenCabinetEditor && !masterTracItem && <button type="button" data-testid="three-d-end-panel-treatment" onClick={() => onOpenCabinetEditor(selectedCabinet.uid!)} className="h-7 shrink-0 whitespace-nowrap rounded border border-[#8a651f]/30 bg-amber-50 px-2 font-semibold text-[#765416] transition hover:bg-amber-100 active:scale-95">End panels</button>}
			              {onRequestFiller && !masterTracItem && selectedPlacedCabinet && ["base", "wall", "tall"].includes(selectedPlacedCabinet.placement) && !fittedFillerWidthText && <button type="button" data-testid="three-d-add-filler" onClick={() => onRequestFiller(selectedCabinet.uid!)} className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded border border-[#8a651f]/30 bg-amber-50 px-2 font-semibold text-[#765416] transition hover:bg-amber-100 active:scale-95"><Plus className="h-3 w-3" />Add filler</button>}
			              {onRequestFiller && !masterTracItem && selectedPlacedCabinet && fittedFillerWidthText && <button type="button" data-testid="three-d-edit-filler" onClick={() => onRequestFiller(selectedCabinet.uid!)} className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded border border-[#8a651f]/30 bg-amber-50 px-2 font-semibold text-[#765416] transition hover:bg-amber-100 active:scale-95">Edit filler</button>}
		              {adminConfigHref && <a data-testid="three-d-admin-edit-config" href={adminConfigHref} target="_blank" rel="noopener noreferrer" className="inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded border border-slate-300 bg-white px-2 font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-95">Admin: Edit Config ↗</a>}
			              {onRemoveCabinet && <button type="button" data-testid="three-d-remove-cabinet" onClick={() => { preserveCurrentCameraView(); onRemoveCabinet(selectedCabinet.uid!); setSelectedCabinet(null); setMovePanelOpen(false); }} className="inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap px-1 font-medium text-red-700 underline-offset-4 hover:underline"><Trash2 className="h-3 w-3" />{fittedFillerWidthText ? "Remove filler" : "Remove"}</button>}
		            </div>}
		          </div>
		        </div>;
      })()}
      {selectedFurnitureUid && (() => {
        const selectedFurniture = furniture.find((item) => item.uid === selectedFurnitureUid) ?? null;
        if (!selectedFurniture) return null;
        const definition = FURNITURE_CATALOG.find((item) => item.id === selectedFurniture.defId) ?? null;
        const profile = verifiedPelicanBathroomFixtureProfile(selectedFurniture.pelicanCode ?? definition?.pelicanCode);
        const label = profile?.name ?? definition?.name ?? "Movable item";
        const kind = profile?.kind ? profile.kind.replace(/-/g, " ") : definition?.category ?? "fixture";
        return <div data-testid="three-d-furniture-attributes" className={threeDSelectedCabinetDockClass()}>
          <button type="button" aria-label="Close fixture attributes" onClick={() => onSelectFurniture?.(null)} className="absolute right-1.5 top-1 z-10 flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground">×</button>
          <div className="flex min-w-0 items-center gap-1.5 pr-6">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#a87f33]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold" title={label}>{label}</p>
              <p className="truncate text-[10px] text-muted-foreground">{profile?.footprintBasis ? `${formatEighthInches(profile.heightIn)} source height · floor-mounted · illustrative footprint` : profile ? `${formatEighthInches(profile.widthIn)} W × ${formatEighthInches(profile.depthIn)} D × ${formatEighthInches(profile.heightIn)} H` : kind}</p>
              {profile?.footprintBasis && <p className="text-[10px] leading-snug text-amber-800">Visual planning only — verify spout-to-basin fit, rough-in, mounting and hose clearance.</p>}
            </div>
            <div data-testid="three-d-furniture-actions" className="flex shrink-0 items-center gap-1">
              {onRotateFurniture && <button type="button" data-testid="three-d-rotate-furniture" onClick={() => onRotateFurniture(selectedFurniture.uid)} className="inline-flex h-7 items-center gap-1 rounded border bg-white px-2 text-[11px] font-semibold text-[#1a2744] shadow-sm transition hover:bg-muted active:scale-95"><Rotate3D className="h-3 w-3" />Rotate</button>}
              {onRemoveFurniture && <button type="button" data-testid="three-d-remove-furniture" onClick={() => { preserveCurrentCameraView(); onRemoveFurniture(selectedFurniture.uid); onSelectFurniture?.(null); }} className="inline-flex h-7 items-center gap-1 rounded px-1 font-medium text-red-700 underline-offset-4 transition hover:underline active:scale-95"><Trash2 className="h-3 w-3" />Remove</button>}
            </div>
          </div>
        </div>;
      })()}
      {!isPhotoQualityTest && latestCustomerReadyImageQuery.data && (
        <div data-testid="customer-image-ready-notice" role="status" className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-emerald-950">
          <div>
            <p className="text-sm font-bold">Your kitchen image is ready</p>
            <p className="text-xs">It is saved with this verified kitchen plan. We will also email you a link back to this plan.</p>
          </div>
          <Button type="button" size="sm" className="shrink-0" onClick={() => {
            setPhotoRenderReferenceUrl(null);
            setPhotoRenderReused(true);
            setPhotoRenderUrl(latestCustomerReadyImageQuery.data!.imageUrl!);
          }}>
            <Sparkles className="mr-1.5 h-4 w-4" />Open image
          </Button>
        </div>
      )}
      {!embedded && <>
        <div className="mt-2 flex snap-x gap-2 overflow-x-auto border-t pt-2" aria-label="3D designer action bar">
          <Button type="button" size="sm" variant="outline" className="h-10 shrink-0 snap-start gap-1.5" onClick={() => setWorkspacePanel("catalog")}><Move3D className="h-4 w-4" />Catalog{catalogItems.length ? ` (${catalogItems.length})` : ""}</Button>
          <Button type="button" size="sm" variant="outline" className="h-10 shrink-0 snap-start gap-1.5" onClick={() => setWorkspacePanel("view")}><Camera className="h-4 w-4" />View</Button>
	          <Button type="button" size="sm" variant="outline" className="h-10 shrink-0 snap-start gap-1.5" onClick={() => setWorkspacePanel("finish")}><Sparkles className="h-4 w-4" />Finish</Button>
	          {cabinetFinishPreviewOptions.length > 1 && <Button type="button" size="sm" variant={selectedCabinetPreviewFinish ? "default" : "outline"} data-testid="three-d-cabinet-color-toggle" className="h-10 max-w-56 shrink-0 snap-start gap-1.5" onClick={cycleCabinetPreviewFinish}><Palette className="h-4 w-4" /><span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: selectedCabinetPreviewFinish?.color ?? catalogFinish }} /><span className="truncate">Color: {selectedCabinetPreviewFinish?.name ?? "Plan colors"}</span></Button>}
          <Button type="button" size="sm" variant="outline" className="h-10 shrink-0 snap-start gap-1.5" onClick={() => setWorkspacePanel("room")}><Rotate3D className="h-4 w-4" />Room</Button>
          <Button type="button" size="sm" variant="outline" className="h-10 shrink-0 snap-start gap-1.5" onClick={() => setWorkspacePanel("output")}><Share2 className="h-4 w-4" />Output</Button>
          {orderSummary && <Button type="button" size="sm" className="h-10 shrink-0 snap-start" onClick={() => setPricingOpen(true)}>${orderSummary.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Button>}
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">Tap a cabinet to edit or move it · Drag to orbit · Pinch or scroll to zoom</p>
      </>}
      <Sheet open={workspacePanel !== null} onOpenChange={(open) => { if (!open) setWorkspacePanel(null); }}>
        <SheetContent
          side="bottom"
          data-testid={workspacePanel === "room" ? "three-d-room-controls-sheet" : "three-d-workspace-sheet"}
          className="max-h-[calc(100dvh-0.75rem)] overflow-y-auto overscroll-contain rounded-t-2xl px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-1 sm:top-1/2 sm:right-auto sm:bottom-auto sm:left-1/2 sm:w-[min(42rem,calc(100vw-2rem))] sm:max-h-[calc(100dvh-2rem)] sm:max-w-none sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:px-5 sm:pb-5"
        >
          {workspacePanel === "catalog" && <>
            <SheetHeader><SheetTitle>Add from catalog</SheetTitle></SheetHeader>
            <p className="mt-2 text-sm text-muted-foreground">Browse the complete active cabinet catalog, then add an item to the active wall. It immediately joins this 3D room and the saved 2D plan.</p>
            <div data-testid="three-d-catalog-category-row" className="mt-4 flex h-10 min-h-10 shrink-0 items-center gap-1 overflow-x-auto overflow-y-hidden rounded-lg border bg-muted/30 p-1" aria-label="3D catalog categories">{THREE_D_CATALOG_GROUPS.map((group) => <button key={group} type="button" onClick={() => setCatalogGroup(group)} className={`h-8 shrink-0 rounded-md px-3 text-xs font-semibold leading-none transition-colors ${catalogGroup === group ? "bg-[#1a2744] text-white" : "text-muted-foreground hover:bg-background hover:text-foreground"}`}>{group}</button>)}</div>
            <Input value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)} placeholder="Search cabinet name or code" className="mt-4" aria-label="Search 3D catalog" />
            <p className="mt-2 text-xs text-muted-foreground">{visibleCatalogItems.length} matching items</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {visibleCatalogItems.map((item, index) => <button key={`${item.category}-${item.id}-${item.masterCode}-${index}`} type="button" draggable onDragStart={(event) => { const key = `${item.category}:${item.id}`; event.dataTransfer.effectAllowed = "copy"; event.dataTransfer.setData("text/plain", key); setDraggedCatalogId(key); }} onDragEnd={() => setDraggedCatalogId(null)} onClick={() => { onAddCatalogItem?.(item); setWorkspacePanel(null); }} className="rounded-xl border bg-card p-3 text-left transition hover:border-[#a87f33] hover:bg-[#fffaf1]">
                <span className="block font-semibold">{item.masterCode}</span><span className="mt-0.5 block text-xs text-muted-foreground">{item.description ?? item.category}</span><span className="mt-2 block text-[10px] font-semibold uppercase tracking-wide text-[#a87f33]">Add {item.category}</span>
              </button>) || <p className="col-span-full rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">No matching catalog items.</p>}
            </div>
          </>}
          {workspacePanel === "view" && <>
            <SheetHeader><SheetTitle>3D view</SheetTitle></SheetHeader>
            <div className="mt-4"><ThreeDFloorMaterialControl mosaicFloor={isMosaicFloorProduct({ name: catalogFlooringName, category: catalogFlooringCategory, subCategory: catalogFlooringSubCategory })} mosaicFloorPattern={mosaicFloorPattern} onMosaicFloorPatternChange={onMosaicFloorPatternChange} rotation={flooringRotationDeg} onRotationChange={onFlooringRotationChange} testId="three-d-view-flooring-rotation" /></div><div className="mt-4 flex flex-wrap gap-2" aria-label="3D camera presets">{([ ["presentation", "Perspective"], ["front", "Front"], ["wide", "Wide"], ["detail", "Detail"] ] as const).map(([preset, label]) => <Button key={preset} type="button" variant={cameraPreset === preset ? "default" : "outline"} onClick={() => { setCameraPreset(preset); setWorkspacePanel(null); }}>{label}</Button>)}</div>
            {cutawayRoomWalls && <Button type="button" className="mt-4" variant="outline" aria-pressed={showSolidFrontWalls} onClick={() => setShowSolidFrontWalls((current) => !current)}>{showSolidFrontWalls ? "Clear view (cut away front walls)" : "Show solid front walls"}</Button>}
            <div className="mt-4 flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setShowRoomContext((current) => !current)}>{showRoomContext ? "Hide room walls" : "Show room walls"}</Button><Button type="button" variant="outline" onClick={() => setAutoRotate((current) => !current)}><Rotate3D className="mr-1.5 h-4 w-4" />{autoRotate ? "Pause rotation" : "Rotate room"}</Button><Button type="button" variant="outline" onClick={toggleFullscreen}>{isFullscreen ? "Exit full screen" : "Full screen"}</Button></div>
          </>}
	          {workspacePanel === "finish" && <>
	            <SheetHeader><SheetTitle>Preview finish</SheetTitle></SheetHeader>
	            <p className="mt-2 text-sm text-muted-foreground">Temporarily show every cabinet and concealed rear filler in one of the real catalog finishes selected for this plan. This color check does not change the saved design, cart, or order.</p>
	            <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#d9c196] bg-[#fffaf1] p-3"><span className="h-8 w-8 rounded-full border border-black/10" style={{ backgroundColor: catalogFinish }} /><div><p className="text-xs font-semibold text-[#4b3a20]">Active cabinet finish</p><p className="text-sm font-semibold text-[#382710]">{cabinetFinishLabel}</p></div></div>
	            {cabinetFinishPreviewOptions.length > 1 && <div className="mt-3 flex flex-wrap gap-2" aria-label="Cabinet color check choices"><button type="button" onClick={() => setCabinetPreviewFinishId(null)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold ${selectedCabinetPreviewFinish ? "border-border bg-background" : "border-[#a87f33] bg-[#fff7e8]"}`}>Plan colors</button>{cabinetFinishPreviewOptions.map((option) => <button key={option.id} type="button" onClick={() => setCabinetPreviewFinishId(option.id)} className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold ${selectedCabinetPreviewFinish?.id === option.id ? "border-[#a87f33] bg-[#fff7e8]" : "border-border bg-background"}`}><span className="h-3 w-3 shrink-0 rounded-full border border-black/10" style={{ backgroundColor: option.color }} /><span className="truncate">{option.name}</span></button>)}</div>}
            <p className="mt-5 text-xs font-semibold">Countertop preview</p><div className="mt-2 flex flex-wrap gap-2">{COUNTERTOP_FINISHES.map((option) => <button key={option.name} type="button" onClick={() => setCountertopFinish(option.color)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs ${countertopFinish === option.color ? "border-[#a87f33] bg-[#fff7e8]" : "border-border bg-background"}`}><span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: option.color }} />{option.name}</button>)}</div>
          </>}
          {workspacePanel === "room" && <>
            <SheetHeader className="px-1 pb-0 pt-3 sm:px-0"><SheetTitle>Room controls</SheetTitle></SheetHeader>
            <label data-testid="three-d-wall-height-control" className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#a87f33]/60 bg-[#fffaf1] p-2.5 text-sm font-semibold text-[#4b3a20]"><span>All wall height</span><span className="flex items-center gap-1"><Input aria-label="3D wall height in inches" type="number" min={1} max={120} step={1} value={wallHeightIn} onChange={(event) => updateWallHeight(event.target.value)} className="h-8 w-16 border border-[#d9c196] bg-background text-center font-semibold shadow-none" />in</span></label>
            <div data-testid="three-d-per-wall-height-controls" className="mt-2 grid grid-cols-2 gap-2" aria-label="Individual wall heights">{([ ["top", "Back"], ["left", "Left"], ["right", "Right"], ["bottom", "Front"] ] as const).map(([side, label]) => <label key={side} className={`flex items-center justify-between rounded-lg border p-2 text-xs font-semibold ${wallHeights[side] < (upperCabinetWallMinimums[side] ?? 0) ? "border-amber-300 bg-amber-50 text-amber-900" : ""}`}><span>{label}</span><Input aria-label={`${label} wall height in inches`} type="number" min={1} max={120} step={1} value={wallHeights[side]} onChange={(event) => updateWallHeightForSide(side, event.target.value)} className="h-8 w-14 text-center text-xs" /></label>)}</div>
            <p className="mt-3 px-1 text-xs text-muted-foreground">Changes apply to the room immediately.</p>
          </>}
          {workspacePanel === "output" && <>
            <SheetHeader><SheetTitle>Save, quote & share</SheetTitle></SheetHeader>
            {orderSummary && <div className="mt-4 flex items-center justify-between rounded-xl border border-[#d9c196] bg-[#fffaf1] p-3"><div><p className="text-sm font-semibold text-[#4b3a20]">Current design</p><p className="text-xs text-[#6e5d42]">{orderSummary.itemCount} items · {orderSummary.pricedLineCount} priced lines</p></div><p className="text-lg font-semibold text-[#382710]">${orderSummary.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p></div>}
	            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3"><Button type="button" variant="outline" onClick={downloadImage}><Download className="mr-1.5 h-4 w-4" />Image</Button><Button type="button" variant="outline" onClick={exportPdf}><FileDown className="mr-1.5 h-4 w-4" />PDF</Button><Button type="button" variant="outline" onClick={printPdf}><Printer className="mr-1.5 h-4 w-4" />Print</Button><Button type="button" variant="outline" onClick={emailPdf} disabled={emailQuoteMutation.isPending || !orderSummary}><Mail className="mr-1.5 h-4 w-4" />Email</Button><Button data-testid="three-d-photo-render" type="button" title="High-resolution exact 3D preview" className="bg-[#1a2744] text-white hover:bg-[#24375f]" onClick={() => void openPhotoRenderDialog()} disabled={!renderExistingDesign || (!savedDesignId && !isPhotoQualityTest) || photoRenderMutation.isPending}><Sparkles className="mr-1.5 h-4 w-4" />Final preview</Button>{onSaveToAccount && <Button type="button" variant="outline" onClick={onSaveToAccount}><Save className="mr-1.5 h-4 w-4" />Save</Button>}{onSyncCart && <Button type="button" variant="outline" onClick={() => { onSyncCart(); setWorkspacePanel(null); }} disabled={!canSyncThreeDOrderToCart(orderLines)}><RefreshCw className="mr-1.5 h-4 w-4" />Sync cart</Button>}<Button type="button" onClick={() => void shareConfiguration()} disabled={!shareContext || !roomOverride || shareMutation.isPending}><Share2 className="mr-1.5 h-4 w-4" />Share</Button></div>
          </>}
        </SheetContent>
      </Sheet>
      <Sheet open={pricingOpen} onOpenChange={setPricingOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>Itemized design pricing</SheetTitle></SheetHeader>
          <p className="mt-2 text-sm text-muted-foreground">Only catalog-priced lines are included in the subtotal. Quote-only materials remain clearly marked.</p>
          <div className="mt-5 divide-y rounded-lg border">
	            {orderLines.length ? orderLines.map((line) => <div key={line.id} className="flex gap-3 p-3 text-sm"><div className="min-w-0 flex-1"><p className="font-medium">{line.label}</p>{line.detail && <p className="mt-0.5 text-xs text-muted-foreground">{line.detail}</p>}<p className="mt-1 text-xs text-muted-foreground">Qty {line.quantity}{line.unitPrice == null ? " · Quote required" : ` · $${line.unitPrice.toFixed(2)} each`}</p></div><p className="whitespace-nowrap font-semibold">{line.lineTotal == null ? "Quote required" : `$${line.lineTotal.toFixed(2)}`}</p></div>) : <p className="p-4 text-sm text-muted-foreground">No orderable cabinet lines have been added yet.</p>}
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg bg-muted p-3"><span className="font-semibold">Catalog-priced subtotal</span><span className="text-lg font-semibold">${orderSummary?.subtotal.toFixed(2) ?? "0.00"}</span></div>
        </SheetContent>
      </Sheet>
	      <Dialog open={photoRenderOpen} onOpenChange={(open) => {
		    if (!open && (photoRenderMutation.isPending || manualAiHandoffMutation.isPending)) {
		      toast.message("Your final image request is already in progress. It cannot be cancelled after confirmation, but your locked plan remains unchanged.");
	          return;
	        }
	        setPhotoRenderOpen(open);
	        if (!open) { setPhotoRenderDraft(null); setPhotoRenderReferenceUrl(null); setPhotoRenderError(null); }
	      }}>
	        <DialogContent data-testid="photo-quality-mobile-scroll-dialog" className="flex max-h-[calc(100dvh-1rem)] max-w-md flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100dvh-2rem)]">
	          <div data-testid="photo-quality-mobile-scroll-content" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-5 sm:px-6 sm:pt-6">
	          <DialogHeader className="pr-7">
		          <DialogTitle>Request your photo-quality kitchen image</DialogTitle>
		          <DialogDescription>We create one locked reference package from your saved plan, selected CabinetDealz and Pelican products, and camera view. Your editable plan does not change.</DialogDescription>
	          </DialogHeader>
          {canUseGeminiImageTest && <section data-testid="gemini-image-test" className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-950"><p className="font-semibold">Google/Gemini image test — locked plan</p><p className="mt-1">This sends the locked plan and selected-material names to Google Gemini. Affiliate results are saved automatically in this storefront’s Image Cabinet and become the selected door style’s newest primary room scene. It does not change pricing, customer image flow, or CRM.</p><Button type="button" size="sm" className="mt-2 bg-[#1a2744] text-white hover:bg-[#24375f]" onClick={() => void startGeminiImageTest()} disabled={Boolean(geminiManifestValidationReason) || startGeminiImageTestMutation.isPending || geminiCooldownActive} title={geminiImageTestBlockingReason ?? undefined}>{startGeminiImageTestMutation.isPending ? <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}{startGeminiImageTestMutation.isPending ? "Starting Google image test…" : geminiCooldownActive ? `Try Google again in ${geminiCooldownLabel}` : geminiImageTestJobId ? "Start fresh Google image test" : "Run Google image test"}</Button>{geminiImageTestBlockingReason && <p data-testid="gemini-image-test-blocking-reason" role="status" className="mt-2 text-sky-900">{geminiImageTestBlockingReason}</p>}{geminiImageTestError && <p role="alert" className="mt-2 text-rose-800">{geminiImageTestError}</p>}</section>}
          {canUseGeminiImageTest && geminiInferredMaterials.length > 0 && <p data-testid="gemini-automatic-predictions" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"><strong>Automatic predictions:</strong> No swatch for {geminiInferredMaterials.join("; ")}. Gemini will render these from the locked 3D view and descriptions. Appearance is inferred, not a verified product match. Supplied swatches stay exact.</p>}
          {canUseGeminiImageTest && photoRenderDraft && !geminiManifestValidationReason && geminiImageTestJobQuery.data?.status === "completed" && geminiImageTestJobQuery.data.imageUrl && <section data-testid="completed-gemini-image-test" className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-950"><p className="font-semibold">Google image test is ready</p><p className="mt-1">The completed illustrative image is saved and can be reopened after a refresh. An affiliate result is also added to Image Cabinet and becomes this style’s newest primary room scene.</p><Button data-testid="open-completed-gemini-image-test" type="button" size="sm" className="mt-2 bg-[#1a2744] text-white hover:bg-[#24375f]" onClick={openCompletedGeminiImageTest}><Sparkles className="mr-1.5 h-3.5 w-3.5" />Open completed Google image</Button></section>}
          {canUseGeminiImageTest && !geminiManifestValidationReason && savedGeminiImageTestQuery.data && <section data-testid="saved-gemini-image-test" className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-950"><p className="font-semibold">Saved Google image test</p><p className="mt-1">Reopen the illustrative result saved for this exact plan revision after leaving the Designer page.</p><Button data-testid="open-saved-gemini-image-test" type="button" size="sm" className="mt-2 bg-[#1a2744] text-white hover:bg-[#24375f]" onClick={openSavedGeminiImageTest}><Sparkles className="mr-1.5 h-3.5 w-3.5" />Open saved Google test</Button></section>}
		          <div className="space-y-2 rounded-lg border border-[#d9c196] bg-[#fffaf1] p-3 text-sm text-[#4b3a20]">
		            <p className="font-semibold">Your exact plan is protected before a photo-quality image is made.</p>
		            <p className="text-xs leading-relaxed">Cabinet locations, sizes, doors, fillers, appliances, openings, walls, islands, countertops, faucet, sink, flooring, backsplash, and camera framing are locked from your saved plan. Your selected CabinetDealz and Pelican product references are included in one review package. The saved 2D/3D plan and pricing remain authoritative.</p>
	          </div>
          {photoRenderReviewReferences.length > 0 && <section data-testid="photo-quality-selected-door-input" className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="text-xs font-semibold text-[#1a2744]">Saved material inputs</p><p className="mt-1 text-[11px] leading-relaxed text-slate-600">Every card is keyed to the saved plan. Gemini may enhance realism but must not replace, recolor, move, add, or remove plan items.</p><div className="mt-3 grid grid-cols-1 gap-2">{photoRenderReviewReferences.map((reference) => <figure key={reference.id} className={`min-w-0 rounded border p-2 ${reference.missing ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white"}`}>{reference.url ? <img src={reference.url} alt={reference.label} className="h-20 w-full rounded border bg-white object-contain" /> : <div role="img" aria-label={reference.label} className="flex h-20 items-center justify-center rounded border border-dashed border-amber-400 bg-amber-100 px-3 text-center text-[10px] font-semibold text-amber-950">Automatic appearance from locked 3D view</div>}<figcaption className="mt-1 text-[10px] font-semibold text-slate-700">{reference.label}</figcaption><p className="text-[9px] leading-snug text-slate-500">{reference.description}</p></figure>)}</div><p className="mt-3 text-[11px] font-semibold text-[#1a2744]">Manifest: {photoRenderDraft?.provenance.materialManifest.length ?? 0} exact references · {photoRenderDraft?.provenance.missingMaterialInputs.length ?? 0} missing</p>{photoRenderDraft?.provenance.missingMaterialInputs.length ? <p data-testid="photo-quality-missing-materials" role="alert" className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-[11px] font-semibold text-amber-950">Generation blocked until these exact saved references are supplied: {photoRenderDraft.provenance.missingMaterialInputs.join(", ")}</p> : <p data-testid="photo-quality-materials-complete" className="mt-2 text-[11px] font-semibold text-emerald-800">Every visible saved-plan item has a reference: supplied swatches stay exact; missing swatches render automatically from the locked 3D view.</p>}<p data-testid="photo-quality-door-reference-status" className={`mt-3 text-[11px] font-semibold ${photoRenderDoorReference.ready ? "text-emerald-800" : "text-amber-800"}`}>{photoRenderDoorReference.message}</p></section>}
	          {catalogRoomSceneUrl && <div data-testid="photo-quality-room-scene-not-applied" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950"><strong>Style room-scene picture:</strong> catalog reference only. It is not sent as geometry, texture, or a substitute kitchen layout. This exact 3D preview does not use it to change lighting, cabinet materials, camera, or any kitchen object.</div>}
		          {isPhotoQualityTest ? <div data-testid="photo-quality-admin-test" className="space-y-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-950"><p><strong>Administrator test preview.</strong> Use the exact high-resolution 3D capture to confirm plan fidelity. No customer lead is created and no customer contact information is required.</p>{IN_HOUSE_PATH_TRACE_ENABLED ? <div className="rounded-md border border-sky-200 bg-white/70 p-2.5"><p className="font-semibold">Production render test — experimental</p><p className="mt-1">Creates a 1920×1080 WebGL2 path trace from a cloned current scene and camera, preserving loaded PBR material maps while adding a clone-only deterministic daylight and interior-light rig. It then applies a conservative final denoise pass. It does not use AI or the room-scene picture, does not save a customer render, and must be visually approved before any Photo Quality claim.</p><Button data-testid="path-trace-production-test" type="button" size="sm" className="mt-2 bg-[#1a2744] text-white hover:bg-[#24375f]" onClick={() => void createPathTracePreview()} disabled={pathTracePreviewBusy || !photoRenderDoorReference.ready}>{pathTracePreviewBusy ? <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <Sparkles className="mr-1.5 h-3.5 w-3.5" />}{pathTracePreviewBusy ? `Tracing exact scene… ${pathTracePreviewProgress}%` : "Run HD production render test"}</Button>{pathTracePreviewBusy && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sky-100"><div className="h-full bg-[#1a2744]" style={{ width: `${pathTracePreviewProgress}%` }} /></div>}{pathTracePreviewError && <p role="alert" className="mt-2 text-rose-800">{pathTracePreviewError}</p>}</div> : <div data-testid="in-house-render-disabled" className="rounded-md border border-sky-200 bg-white/70 p-2.5"><p className="font-semibold">Photo-quality image</p><p className="mt-1">Use the Google image test for photo-quality results. The in-house browser render is switched off so it can never interfere with the 3D Designer.</p></div>}</div> : isAffiliateGeminiImageTest ? <div data-testid="photo-quality-affiliate-test" className="space-y-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-950"><p className="font-semibold">Affiliate saved-plan image</p><p>This Google image stays attached to this exact saved plan, is added automatically to this storefront’s Image Cabinet, and becomes the selected door style’s newest primary room scene. No customer lead, phone verification, pricing change, or CRM record is created.</p></div> : <div data-testid="photo-quality-contact-lead" className="space-y-3 rounded-lg border border-[#b7c8df] bg-[#f5f8fc] p-3"><div><p className="text-sm font-semibold text-[#1a2744]">Request your photo-quality kitchen image</p><p className="mt-1 text-xs leading-relaxed text-slate-700">After mobile verification, CabinetDealz sends your exact saved plan, selected materials, and Pelican fixture references to the review team as one AI reference package. We will email you when the finished image is attached back to this plan.</p></div><div className="grid gap-2 sm:grid-cols-2"><label className="space-y-1 text-xs font-semibold text-slate-700">Name<Input value={photoQualityLead.name} onChange={(event) => setPhotoQualityLead((current) => ({ ...current, name: event.target.value }))} autoComplete="name" /></label><label className="space-y-1 text-xs font-semibold text-slate-700">Email<Input value={photoQualityLead.email} onChange={(event) => setPhotoQualityLead((current) => ({ ...current, email: event.target.value }))} type="email" autoComplete="email" /></label></div><label className="block space-y-1 text-xs font-semibold text-slate-700">Mobile phone<Input value={photoQualityLead.phone} onChange={(event) => setPhotoQualityLead((current) => ({ ...current, phone: event.target.value }))} type="tel" inputMode="tel" autoComplete="tel" placeholder="(555) 555-5555" /></label><label className="flex items-start gap-2 text-xs leading-relaxed text-slate-700"><input type="checkbox" checked={photoQualityLead.followUpConsent} onChange={(event) => setPhotoQualityLead((current) => ({ ...current, followUpConsent: event.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-[#1a2744]" />I agree that CabinetDealz may contact me about this kitchen design and photo-quality image request. Mobile-number verification protects the exact saved plan and confirmed follow-up information.</label></div>}
                  {!isPhotoQualityTest && !isAffiliateGeminiImageTest && <section data-testid="photo-quality-phone-verification" className="space-y-3 rounded-lg border border-[#b7c8df] bg-white p-3 text-sm text-[#1a2744]">
                    <div><p className="font-semibold">Step 1 — Verify your mobile number</p><p className="mt-1 text-xs leading-relaxed text-slate-700">We send a one-time code only after this exact saved kitchen plan and your follow-up consent are confirmed. The code is never stored in this plan.</p></div>
                    {photoVerificationStatus === "provider_unavailable" && <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">Phone verification is being configured. A customer image cannot be created until this service is active.</p>}
		            {photoVerificationStatus === "verified" && <p role="status" className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">Mobile number verified for this exact saved plan. Send your plan to the render team and we will notify you in the Designer and by email when the finished image is attached here.</p>}
                    {photoVerificationStatus !== "verified" && photoVerificationStatus !== "provider_unavailable" && <>
                      {photoVerificationStatus === "pending" && <label className="block space-y-1 text-xs font-semibold text-slate-700">Verification code<Input value={photoVerificationCode} onChange={(event) => setPhotoVerificationCode(event.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="one-time-code" placeholder="Enter code from text" disabled={requestPhotoVerificationMutation.isPending || confirmPhotoVerificationMutation.isPending} /></label>}
                      <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" onClick={() => void requestPhotoVerification()} disabled={requestPhotoVerificationMutation.isPending || confirmPhotoVerificationMutation.isPending}>{requestPhotoVerificationMutation.isPending ? <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}{photoVerificationStatus === "pending" ? "Send another code" : "Send verification code"}</Button>{photoVerificationStatus === "pending" && <Button type="button" size="sm" onClick={() => void confirmPhotoVerification()} disabled={!/^\d{4,10}$/.test(photoVerificationCode) || requestPhotoVerificationMutation.isPending || confirmPhotoVerificationMutation.isPending}>{confirmPhotoVerificationMutation.isPending ? <LoaderCircle className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}Verify code</Button>}</div>
                    </>}
                  </section>}
	          {photoRenderReferenceUrl && <div className="space-y-1"><p className="text-xs font-semibold text-muted-foreground">Locked Designer view to render</p><img src={photoRenderReferenceUrl} alt="Current locked CabinetDealz 3D camera view" className="h-28 w-full rounded-md border object-contain sm:h-36" /></div>}
		  {(photoRenderMutation.isPending || manualAiHandoffMutation.isPending) && <div role="status" className="rounded-md border border-[#b7c8df] bg-[#f2f7fd] px-3 py-2 text-xs text-[#1a2744]"><LoaderCircle className="mr-1.5 inline h-3.5 w-3.5 animate-spin" />Your kitchen image request was received. We are preparing the exact plan and Pelican reference package for review, then will notify you in the Designer and by email when the finished image is attached. Your editable Designer plan is unchanged.</div>}
	          {photoRenderError && <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"><p>{isPhotoQualityTest ? "The current 3D view differs from the saved kitchen plan. Save the plan and reopen Final preview before starting Google; no phone verification is required for this administrator test." : photoRenderError}</p>{isPhotoQualityTest ? <Button type="button" size="sm" variant="outline" className="mt-2 border-red-300 bg-white text-red-800" onClick={saveCurrentPlanForGoogleTest}><Save className="mr-1.5 h-3.5 w-3.5" />Save current plan and refresh</Button> : <Button type="button" size="sm" variant="outline" className="mt-2 border-red-300 bg-white text-red-800" onClick={() => void createPhotoRender()} disabled={photoRenderMutation.isPending || !photoRenderDraft}><RefreshCw className="mr-1.5 h-3.5 w-3.5" />Retry same locked view</Button>}</div>}
	          <div className="h-3 shrink-0" aria-hidden="true" />
	          </div>
		  <div data-testid="photo-quality-mobile-action-footer" className="shrink-0 border-t border-slate-200 bg-background px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-4">{(isPhotoQualityTest || isAffiliateGeminiImageTest) ? <div className="flex justify-end"><Button type="button" variant="outline" onClick={() => setPhotoRenderOpen(false)}>Close preview</Button></div> : <div className="flex gap-2"><Button type="button" variant="outline" className="flex-1" onClick={() => setPhotoRenderOpen(false)} disabled={photoRenderMutation.isPending || manualAiHandoffMutation.isPending}>Cancel</Button><Button type="button" className="flex-[2]" onClick={() => void createPhotoRender()} disabled={manualAiHandoffMutation.isPending || !photoRenderDraft || photoVerificationStatus !== "verified"} title={photoVerificationStatus !== "verified" ? "Verify the mobile number for this saved kitchen plan first" : undefined}>{manualAiHandoffMutation.isPending ? <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1.5 h-4 w-4" />}Send plan to render team</Button></div>}</div>
	        </DialogContent>
	      </Dialog>
		      <Dialog open={photoRenderUrl !== null} onOpenChange={(open) => { if (!open) { setPhotoRenderUrl(null); setPhotoRenderReused(false); setPhotoRenderDraft(null); setPhotoRenderReferenceUrl(null); } }}>
		        <DialogContent className="max-w-5xl"><DialogHeader><DialogTitle>High-resolution 3D preview</DialogTitle><DialogDescription>{photoRenderReused ? "Reused from the same saved plan, materials, and camera—no new capture was created." : "A deterministic capture of the current exact Designer plan and camera view."}</DialogDescription></DialogHeader>{photoRenderUrl && <><div className="grid gap-4 md:grid-cols-2"><figure className="min-w-0"><figcaption className="mb-1 text-xs font-semibold text-muted-foreground">Locked Designer reference</figcaption>{photoRenderReferenceUrl ? <img src={photoRenderReferenceUrl} alt="Locked 3D Designer reference for exact preview review" className="max-h-[55dvh] w-full rounded-md border object-contain" /> : <div className="flex h-48 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">The original locked reference is not available in this session.</div>}</figure><figure className="min-w-0"><figcaption className="mb-1 text-xs font-semibold text-muted-foreground">High-resolution 3D preview</figcaption><img src={photoRenderUrl} alt="High-resolution 3D preview of the current locked CabinetDealz kitchen plan" className="max-h-[55dvh] w-full rounded-md border object-contain" /></figure></div><div role="alert" className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950"><strong>Exact 3D capture—not photo quality.</strong> This image intentionally remains the same locked Designer scene, camera, and loaded product materials at higher resolution. The saved 2D/3D plan and pricing remain authoritative.</div><div className="flex flex-wrap justify-end gap-2">{!isPhotoQualityTest && <Button type="button" variant="outline" onClick={() => void shareSavedKitchenImage()}><Share2 className="mr-1.5 h-4 w-4" />Share image</Button>}<a href={photoRenderUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1a2744] px-3 text-sm font-semibold text-white"><Download className="h-4 w-4" />Open or download</a></div></>}</DialogContent>
	      </Dialog>
	      <Dialog open={pathTracePreview !== null} onOpenChange={(open) => { if (!open) setPathTracePreview(null); }}>
	        <DialogContent data-testid="path-trace-production-result" className="max-w-5xl"><DialogHeader><DialogTitle>Production render test — exact scene</DialogTitle><DialogDescription>A 1920×1080 WebGL2 path-traced comparison from a cloned locked Three.js scene and the same camera. It preserves loaded PBR maps, adds a clone-only deterministic daylight and interior-light rig, converges to 256 samples, and uses a conservative final denoise pass. It is not yet Photo Quality and is not saved as a customer render.</DialogDescription></DialogHeader>{pathTracePreview && <><div className="grid gap-4 md:grid-cols-2"><figure className="min-w-0"><figcaption className="mb-1 text-xs font-semibold text-muted-foreground">Current Designer view</figcaption><img src={pathTracePreview.referenceUrl} alt="Current locked Designer view before the path-tracing test" className="max-h-[55dvh] w-full rounded-md border object-contain" /></figure><figure className="min-w-0"><figcaption className="mb-1 text-xs font-semibold text-muted-foreground">HD path-traced exact-scene test</figcaption><img src={pathTracePreview.renderUrl} alt="Experimental HD exact-scene path-traced production render test" className="max-h-[55dvh] w-full rounded-md border object-contain" /></figure></div><div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-950"><strong>What this test uses:</strong> the current exact geometry, camera, and loaded 3D materials, plus clone-only deterministic daylight and interior lighting. It does not use AI, substitute a catalog room scene, change products, or create a customer lead. Approve visual quality only after comparing both images.</div><div className="flex justify-end"><a href={pathTracePreview.renderUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1a2744] px-3 text-sm font-semibold text-white"><Download className="h-4 w-4" />Open HD image</a></div></>}</DialogContent>
	      </Dialog>
	      <Dialog open={geminiImageTest !== null} onOpenChange={(open) => { if (!open) setGeminiImageTest(null); }}>
	        <DialogContent data-testid="gemini-image-test-result" className="max-w-5xl"><DialogHeader><DialogTitle>Google/Gemini image test — locked saved plan</DialogTitle><DialogDescription>Illustrative output from the locked Designer JPEG. Affiliate results are stored in Image Cabinet and become the selected style’s newest primary room scene; the saved plan, price, and customer workflow remain authoritative.</DialogDescription></DialogHeader>{geminiImageTest && <><div className={`grid gap-4 ${geminiImageTest.referenceUrl ? "md:grid-cols-2" : ""}`}>{geminiImageTest.referenceUrl && <figure className="min-w-0"><figcaption className="mb-1 text-xs font-semibold text-muted-foreground">Locked Designer reference</figcaption><img src={geminiImageTest.referenceUrl} alt="Locked saved-plan Designer reference sent to Google image test" className="max-h-[55dvh] w-full rounded-md border object-contain" /></figure>}<figure className="min-w-0"><figcaption className="mb-1 text-xs font-semibold text-muted-foreground">Google/Gemini illustrative test</figcaption><img src={geminiImageTest.imageUrl} alt="Google Gemini illustrative image test for the locked saved plan" className="max-h-[55dvh] w-full rounded-md border object-contain" /></figure></div>{!geminiImageTest.referenceUrl && <p className="mt-3 text-xs text-muted-foreground">The original in-session Designer capture is no longer open, but this saved Google test remains tied to the same locked plan revision.</p>}<div className="rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-relaxed text-sky-950"><strong>Test only.</strong> Check whether Gemini kept the exact plan, camera, and selected materials. Items without swatches are automatically predicted from the locked 3D view and descriptions; their appearance is not a verified product match. Supplied swatches remain authoritative. This image is illustrative and may carry a provider watermark; it does not alter the saved plan or enable customer generation.</div><div className="flex justify-end"><a href={geminiImageTest.imageUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1a2744] px-3 text-sm font-semibold text-white"><Download className="h-4 w-4" />Open image</a></div></>}</DialogContent>
	      </Dialog>
    </section>
  );
}
