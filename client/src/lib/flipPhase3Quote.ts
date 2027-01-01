/**
 * Flip My Kitchen Phase 3: client-side Reface vs New Kitchen estimates and
 * the 3D Designer handoff payload.
 *
 * Quotes are computed from detected layout items so the comparison panel
 * still works before the backend Phase 3 quote endpoint is deployed. When
 * that endpoint later returns quote fields, those numbers win.
 */

import { parseInchInput } from "@shared/flipMyKitchen";
import type { FlipItemKind } from "@shared/flipLayout";
import { DEFAULT_PRICING_TIER, normalizeTier, type PricingTier } from "@shared/pricingTier";
import {
  FLIP_DEFAULT_REFACE_MATERIAL_ID,
  FLIP_DEFAULT_REFACE_MATERIALS,
  FLIP_REFACE_MIN_SQ_FT_PER_PIECE,
  findFlipRefaceMaterial,
  formatFlipRefaceMaterialRate,
  normalizeFlipRefaceMaterialId,
  resolveFlipRefaceMaterials,
  type FlipRefaceMaterial,
} from "@shared/flipPricingConfig";

export const FLIP_ADA_NOTICE = "Designed to ADA guidelines. Verify with local code.";
export const FLIP_ADA_BASE_HEIGHT_IN = 32.5;
export const FLIP_COUNTERTOP_THICKNESS_IN = 1.5;
export const FLIP_ADA_COUNTER_HEIGHT_MAX_IN = 34;
export const FLIP_STANDARD_BASE_HEIGHT_IN = 34.5;
export const FLIP_STANDARD_COUNTER_HEIGHT_IN = 36;
export const FLIP_MARGIN_FLOOR = 0.2;
export const FLIP_NEW_KITCHEN_LTL_FREIGHT_USD = 800;
/** 55% Homeowner markup applies only to New Kitchen RTA cabinets. */
export const FLIP_NEW_KITCHEN_HOMEOWNER_MARKUP = 0.55;
/** Contractor New Kitchen sell price is the documented trade floor: cost × 1.38. */
export const FLIP_NEW_KITCHEN_CONTRACTOR_MARKUP = 0.38;
/** Previous default kept so saved configs that still use it pick up the new names. */
export const FLIP_LEGACY_DEFAULT_SUPPLIER_NAME = "Brad's Factory";
export const FLIP_DEFAULT_REFACE_SUPPLIER_NAME = "Innovation (Eagle)";
export const FLIP_DEFAULT_NEW_KITCHEN_SUPPLIER_NAME = "RTA Catalog";
/** @deprecated Use FLIP_DEFAULT_REFACE_SUPPLIER_NAME. */
export const FLIP_DEFAULT_SUPPLIER_NAME = FLIP_DEFAULT_REFACE_SUPPLIER_NAME;
export const FLIP_PHASE3_PRICING_KEY = "cabinetdealz.flipPhase3Pricing.v1";
export const FLIP_PHASE3_PRICING_EVENT = "cabinetdealz.flipPhase3Pricing.changed";

export const FLIP_ROOM_LAYOUT_HANDOFF_KEY = "cabinetdealz_room_layout_handoff_v1";
export const FLIP_DESIGNER_HANDOFF_KEY = "cabinetdealz_flip_designer_handoff_v1";
export const FLIP_PHASE3_INTAKE_KEY = "cabinetdealz.flipPhase3Intake.v1";
export const FLIP_DESIGNER_LAYOUT_PRESET_ID = "flip-my-kitchen";

export const FLIP_ROOM_TYPES = ["kitchen", "bathroom"] as const;
export type FlipRoomType = (typeof FLIP_ROOM_TYPES)[number];

export const FLIP_PROJECT_GOALS = ["compare", "reface", "new_kitchen"] as const;
export type FlipProjectGoal = (typeof FLIP_PROJECT_GOALS)[number];

export const FLIP_DESIGNER_MODES = ["reface", "new_construction"] as const;
export type FlipDesignerMode = (typeof FLIP_DESIGNER_MODES)[number];

export type FlipPhase3PricingConfig = {
  /** Reface gross margin percent. Default 20% (sell = cost / 0.80). */
  refaceMarginPercent: number;
  /** New Kitchen Homeowner markup percent on RTA cabinets only. Default 55%. */
  newKitchenHomeownerMarkupPercent: number;
  newKitchenContractorMarkupPercent: number;
  refaceSupplierName: string;
  newKitchenSupplierName: string;
  refaceMaterials: FlipRefaceMaterial[];
  defaultRefaceMaterialId: string;
};

export const DEFAULT_FLIP_PHASE3_PRICING: FlipPhase3PricingConfig = {
  refaceMarginPercent: 20,
  newKitchenHomeownerMarkupPercent: 55,
  newKitchenContractorMarkupPercent: 38,
  refaceSupplierName: FLIP_DEFAULT_REFACE_SUPPLIER_NAME,
  newKitchenSupplierName: FLIP_DEFAULT_NEW_KITCHEN_SUPPLIER_NAME,
  refaceMaterials: FLIP_DEFAULT_REFACE_MATERIALS.map((material) => ({ ...material })),
  defaultRefaceMaterialId: FLIP_DEFAULT_REFACE_MATERIAL_ID,
};

export type FlipPhase3Intake = {
  isAda: boolean;
  roomType: FlipRoomType;
  projectGoal: FlipProjectGoal;
  refaceMaterialId: string;
};

export const DEFAULT_FLIP_PHASE3_INTAKE: FlipPhase3Intake = {
  isAda: false,
  roomType: "kitchen",
  projectGoal: "compare",
  refaceMaterialId: FLIP_DEFAULT_REFACE_MATERIAL_ID,
};

export type FlipLayoutFront = {
  kind: string;
  needsInput?: boolean;
  widthIn?: number | null;
  heightIn?: number | null;
};

export type FlipLayoutItem = {
  kind: FlipItemKind | string;
  label?: string | null;
  leftIn?: number | null;
  widthIn?: number | null;
  heightIn?: number | null;
  bottomIn?: number | null;
  needsInput?: boolean;
  fronts?: readonly FlipLayoutFront[];
  /** Original photo-derived position, kept so a stale clamped edge doorway can be recognized. */
  aiLeftIn?: number | null;
  aiWidthIn?: number | null;
};

export type FlipQuoteLine = {
  key: string;
  label: string;
  quantity: number;
  unitUsd: number;
  amountUsd: number;
};

export type FlipPhase3Counts = {
  doorCount: number;
  drawerFrontCount: number;
  exposedEndPanelCount: number;
  hardwareCount: number;
  baseCabinetCount: number;
  wallCabinetCount: number;
  tallCabinetCount: number;
  needsInputCount: number;
};

export type FlipPhase3QuoteSide = {
  mode: FlipDesignerMode;
  title: string;
  counts: FlipPhase3Counts;
  lines: FlipQuoteLine[];
  productUsd: number;
  freightUsd: number;
  marginFloor: number;
  totalUsd: number;
  estimateLabel: string;
  needsInput: boolean;
  needsInputItems: string[];
  notes: string[];
  source: "client" | "backend";
  cabinetCostUsd: number;
  costUsd: number;
  marginUsd: number;
  marginPercent: number;
  markupPercent: number;
  markupLabel: string;
  supplierName: string;
  pricingTier: PricingTier;
  estimateLineLabel: string;
  yourCostLabel: string;
  refaceMaterialId?: string;
  refaceMaterialName?: string;
  refaceMaterialRateLabel?: string;
  refaceDoorRateUsd?: number;
};

export type FlipPhase3Comparison = {
  isAda: boolean;
  adaNotice: string | null;
  baseHeightIn: number;
  counterHeightIn: number;
  counts: FlipPhase3Counts;
  reface: FlipPhase3QuoteSide;
  newKitchen: FlipPhase3QuoteSide;
  pricingTier: PricingTier;
  pricingConfig: FlipPhase3PricingConfig;
};

export type FlipBackendQuoteFields = {
  reface?: Partial<FlipPhase3QuoteSide> & {
    total?: number;
    estimateUsd?: number;
    doorCount?: number;
    drawerFrontCount?: number;
    exposedEndPanelCount?: number;
    hardwareCount?: number;
    materialCostUsd?: number;
    totalCostUsd?: number;
    costUsd?: number;
    supplierName?: string;
  };
  newKitchen?: Partial<FlipPhase3QuoteSide> & {
    total?: number;
    estimateUsd?: number;
    freight?: number;
    ltlFreightUsd?: number;
    materialCostUsd?: number;
    totalCostUsd?: number;
    costUsd?: number;
    cabinetCostUsd?: number;
    supplierName?: string;
  };
  isAda?: boolean;
  doorCount?: number;
  drawerFrontCount?: number;
  exposedEndPanelCount?: number;
  hardwareCount?: number;
  pricingTier?: PricingTier | string;
  refaceMarginPercent?: number;
  newKitchenHomeownerMarkupPercent?: number;
  refaceSupplierName?: string;
  newKitchenSupplierName?: string;
};

export type FlipDesignerWallPayload = {
  id: number;
  label: string;
  kind: string;
  lengthIn: number | null;
  items: FlipLayoutItem[];
};

export type FlipDesignerHandoffInput = {
  walls: readonly FlipDesignerWallPayload[];
  widthIn: number | null;
  depthIn: number | null;
  ceilingHeightIn: number | null;
  isAda: boolean;
  mode: FlipDesignerMode;
  roomType: FlipRoomType;
  projectId?: number | null;
};

export type FlipDesignerHandoffPayload = {
  version: 1;
  source: "flip-my-kitchen";
  projectId: number | null;
  isAda: boolean;
  mode: FlipDesignerMode;
  roomType: FlipRoomType;
  adaNotice: string | null;
  baseHeightIn: number;
  counterHeightIn: number;
  walls: FlipDesignerWallPayload[];
  room: {
    width: number;
    depth: number;
    ceilingHeight: number;
  };
  layoutPresetId: string;
};

const REFACE_UNIT_COST_USD = {
  door: 120,
  drawerFront: 70,
  endPanel: 90,
  hardware: 18,
} as const;

const FLIP_NEW_KITCHEN_AREA_ALLOWANCES = {
  baseBox: 42,
  wallBox: 36,
  tallBox: 48,
  door: 32,
  drawerFront: 24,
  endPanel: 18,
  hinge: 4.5,
  pull: 7,
} as const;

export function flipAdaNotice(isAda: boolean): string | null {
  return isAda ? FLIP_ADA_NOTICE : null;
}

export function flipBaseHeightIn(isAda: boolean): number {
  return isAda ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN;
}

export function flipCounterHeightIn(isAda: boolean): number {
  return isAda ? FLIP_ADA_COUNTER_HEIGHT_MAX_IN : FLIP_STANDARD_COUNTER_HEIGHT_IN;
}

export function applyFlipMarginFloor(costUsd: number, marginFloor = FLIP_MARGIN_FLOOR): number {
  const cost = Number.isFinite(costUsd) && costUsd > 0 ? costUsd : 0;
  const margin = Number.isFinite(marginFloor) && marginFloor > 0 && marginFloor < 1 ? marginFloor : FLIP_MARGIN_FLOOR;
  return roundUsd(cost / (1 - margin));
}

export function clampPercent(value: unknown, fallback: number, max = 90): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(0, Math.round(number * 100) / 100));
}

export function normalizeFlipPhase3PricingConfig(
  value: Partial<FlipPhase3PricingConfig> | null | undefined,
): FlipPhase3PricingConfig {
  const supplier = (name: unknown, fallback: string) => {
    const text = typeof name === "string" ? name.trim() : "";
    return text || fallback;
  };
  const remapLegacySupplier = (name: string, fallback: string) =>
    name === FLIP_LEGACY_DEFAULT_SUPPLIER_NAME ? fallback : name;
  return {
    refaceMarginPercent: clampPercent(value?.refaceMarginPercent, DEFAULT_FLIP_PHASE3_PRICING.refaceMarginPercent, 80),
    newKitchenHomeownerMarkupPercent: clampPercent(
      value?.newKitchenHomeownerMarkupPercent,
      DEFAULT_FLIP_PHASE3_PRICING.newKitchenHomeownerMarkupPercent,
    ),
    newKitchenContractorMarkupPercent: clampPercent(
      value?.newKitchenContractorMarkupPercent,
      DEFAULT_FLIP_PHASE3_PRICING.newKitchenContractorMarkupPercent,
    ),
    refaceSupplierName: remapLegacySupplier(
      supplier(value?.refaceSupplierName, DEFAULT_FLIP_PHASE3_PRICING.refaceSupplierName),
      DEFAULT_FLIP_PHASE3_PRICING.refaceSupplierName,
    ),
    newKitchenSupplierName: remapLegacySupplier(
      supplier(value?.newKitchenSupplierName, DEFAULT_FLIP_PHASE3_PRICING.newKitchenSupplierName),
      DEFAULT_FLIP_PHASE3_PRICING.newKitchenSupplierName,
    ),
    refaceMaterials: resolveFlipRefaceMaterials(value),
    defaultRefaceMaterialId: normalizeFlipRefaceMaterialId(
      value?.defaultRefaceMaterialId ?? DEFAULT_FLIP_PHASE3_PRICING.defaultRefaceMaterialId,
      resolveFlipRefaceMaterials(value),
    ),
  };
}

export function readFlipPhase3PricingConfig(
  storage: Pick<Storage, "getItem"> | null | undefined = typeof localStorage === "undefined" ? null : localStorage,
): FlipPhase3PricingConfig {
  try {
    const raw = storage?.getItem(FLIP_PHASE3_PRICING_KEY);
    if (!raw) return { ...DEFAULT_FLIP_PHASE3_PRICING };
    return normalizeFlipPhase3PricingConfig(JSON.parse(raw) as Partial<FlipPhase3PricingConfig>);
  } catch {
    return { ...DEFAULT_FLIP_PHASE3_PRICING };
  }
}

export function writeFlipPhase3PricingConfig(
  config: Partial<FlipPhase3PricingConfig>,
  storage: Pick<Storage, "setItem"> | null | undefined = typeof localStorage === "undefined" ? null : localStorage,
): FlipPhase3PricingConfig {
  const next = normalizeFlipPhase3PricingConfig({ ...readFlipPhase3PricingConfig(storage as Pick<Storage, "getItem"> | null), ...config });
  try {
    storage?.setItem(FLIP_PHASE3_PRICING_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(FLIP_PHASE3_PRICING_EVENT, { detail: next }));
    }
  } catch {
    /* event target unavailable */
  }
  return next;
}

export function computeFlipRefaceCostUsd(counts: Pick<FlipPhase3Counts, "doorCount" | "drawerFrontCount" | "exposedEndPanelCount" | "hardwareCount">): number {
  return roundUsd(
    counts.doorCount * REFACE_UNIT_COST_USD.door +
      counts.drawerFrontCount * REFACE_UNIT_COST_USD.drawerFront +
      counts.exposedEndPanelCount * REFACE_UNIT_COST_USD.endPanel +
      counts.hardwareCount * REFACE_UNIT_COST_USD.hardware,
  );
}

function finitePositive(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function inchesToSqFt(widthIn: number, heightIn: number): number {
  return (widthIn * heightIn) / 144;
}

function billedSqFt(areaSqFt: number): number {
  const area = Number.isFinite(areaSqFt) && areaSqFt > 0 ? areaSqFt : 0;
  return Math.max(area, FLIP_REFACE_MIN_SQ_FT_PER_PIECE);
}

function defaultFrontHeightIn(kind: string, itemHeightIn: number | null, isAda: boolean): number {
  if (itemHeightIn != null && itemHeightIn > 0) return itemHeightIn;
  if (kind === "wall_cabinet") return 30;
  if (kind === "tall_cabinet") return 84;
  return isAda ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN;
}

export type FlipRefaceSqFtTotals = {
  doorSqFt: number;
  drawerSqFt: number;
  endPanelSqFt: number;
};

export function measureFlipRefaceSqFt(
  items: readonly FlipLayoutItem[],
  isAda = false,
): FlipRefaceSqFtTotals {
  let doorSqFt = 0;
  let drawerSqFt = 0;
  let endPanelSqFt = 0;
  for (const item of items) {
    const widthIn = finitePositive(item.widthIn);
    const heightIn = finitePositive(item.heightIn);
    if (item.kind === "end_panel") {
      const panelHeight = heightIn ?? (isAda ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN);
      const area = widthIn != null ? inchesToSqFt(widthIn, panelHeight) : 0;
      endPanelSqFt += billedSqFt(area);
      continue;
    }
    if (item.kind !== "base_cabinet" && item.kind !== "wall_cabinet" && item.kind !== "tall_cabinet") continue;
    const fronts = item.fronts ?? [];
    if (fronts.length === 0 && widthIn != null) {
      const inferredDoors = widthIn >= 24 ? 2 : 1;
      const doorWidth = widthIn / inferredDoors;
      const doorHeight = defaultFrontHeightIn(String(item.kind), heightIn, isAda);
      for (let i = 0; i < inferredDoors; i += 1) {
        doorSqFt += billedSqFt(inchesToSqFt(doorWidth, doorHeight));
      }
      continue;
    }
    for (const front of fronts) {
      const frontWidth =
        finitePositive(front.widthIn) ?? (widthIn != null && fronts.length > 0 ? widthIn / fronts.length : null);
      const frontHeight =
        finitePositive(front.heightIn) ??
        (front.kind === "drawer_front"
          ? Math.min(defaultFrontHeightIn(String(item.kind), heightIn, isAda), 8)
          : defaultFrontHeightIn(String(item.kind), heightIn, isAda));
      const area = frontWidth != null ? inchesToSqFt(frontWidth, frontHeight) : 0;
      if (front.kind === "drawer_front") drawerSqFt += billedSqFt(area);
      else doorSqFt += billedSqFt(area);
    }
  }
  return {
    doorSqFt: Math.round(doorSqFt * 1000) / 1000,
    drawerSqFt: Math.round(drawerSqFt * 1000) / 1000,
    endPanelSqFt: Math.round(endPanelSqFt * 1000) / 1000,
  };
}

export function computeFlipRefaceSqFtCostUsd(
  items: readonly FlipLayoutItem[],
  options?: {
    isAda?: boolean;
    refaceMaterialId?: string | null;
    materials?: readonly FlipRefaceMaterial[] | null;
    hardwareCount?: number;
  },
): number {
  const material = findFlipRefaceMaterial(options?.materials ?? FLIP_DEFAULT_REFACE_MATERIALS, options?.refaceMaterialId);
  const areas = measureFlipRefaceSqFt(items, options?.isAda === true);
  const hardwareCount = options?.hardwareCount ?? countFlipPhase3Items(items).hardwareCount;
  return roundUsd(
    areas.doorSqFt * material.doorPerSqFtUsd +
      areas.drawerSqFt * material.drawerPerSqFtUsd +
      areas.endPanelSqFt * material.endPanelPerSqFtUsd +
      hardwareCount * REFACE_UNIT_COST_USD.hardware,
  );
}

export type FlipNewKitchenAreas = {
  baseBoxSqFt: number;
  wallBoxSqFt: number;
  tallBoxSqFt: number;
  doorSqFt: number;
  drawerSqFt: number;
  endPanelSqFt: number;
  hingeCount: number;
  pullCount: number;
  doorCount: number;
  drawerFrontCount: number;
  exposedEndPanelCount: number;
};

function newKitchenBoxHeightIn(
  kind: string,
  itemHeightIn: number | null | undefined,
  isAda: boolean,
): number {
  if (itemHeightIn != null && Number.isFinite(itemHeightIn) && itemHeightIn > 0) return itemHeightIn;
  if (kind === "wall_cabinet") return 30;
  if (kind === "tall_cabinet") return 84;
  return isAda ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN;
}

function newKitchenHingesForDoor(frontHeightIn: number): number {
  return frontHeightIn > 40 ? 3 : 2;
}

function roundSquareFeet(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * The New Kitchen estimate is an area takeoff: boxes, door/drawer fronts,
 * exposed end panels and their hardware. It must move when a width or height
 * changes; a per-cabinet count is not enough. This mirrors the server's
 * planning allowances in shared/flipQuote.ts.
 */
export function measureFlipNewKitchenAreas(
  items: readonly FlipLayoutItem[],
  isAda = false,
): FlipNewKitchenAreas {
  let baseBoxSqFt = 0;
  let wallBoxSqFt = 0;
  let tallBoxSqFt = 0;
  let doorSqFt = 0;
  let drawerSqFt = 0;
  let endPanelSqFt = 0;
  let hingeCount = 0;
  let pullCount = 0;
  let doorCount = 0;
  let drawerFrontCount = 0;
  let exposedEndPanelCount = 0;
  for (const item of items) {
    const kind = String(item.kind);
    const widthIn = finitePositive(item.widthIn);
    const heightIn = finitePositive(item.heightIn);
    const isCabinet =
      kind === "base_cabinet" || kind === "wall_cabinet" || kind === "tall_cabinet";
    if (isCabinet && widthIn != null) {
      const boxHeight = newKitchenBoxHeightIn(kind, heightIn, isAda);
      const boxArea = inchesToSqFt(widthIn, boxHeight);
      if (kind === "base_cabinet") baseBoxSqFt += boxArea;
      else if (kind === "wall_cabinet") wallBoxSqFt += boxArea;
      else tallBoxSqFt += boxArea;
    }
    if (kind === "end_panel") {
      exposedEndPanelCount += 1;
      const panelHeight =
        heightIn ?? (isAda ? FLIP_ADA_BASE_HEIGHT_IN : FLIP_STANDARD_BASE_HEIGHT_IN);
      if (widthIn != null) endPanelSqFt += inchesToSqFt(widthIn, panelHeight);
    }
    if (!isCabinet) continue;
    const fronts = item.fronts ?? [];
    if (fronts.length === 0 && widthIn != null) {
      const inferredDoors = widthIn >= 24 ? 2 : 1;
      const doorWidth = widthIn / inferredDoors;
      const doorHeight = newKitchenBoxHeightIn(kind, heightIn, isAda);
      doorCount += inferredDoors;
      hingeCount += inferredDoors * newKitchenHingesForDoor(doorHeight);
      pullCount += inferredDoors;
      doorSqFt += inferredDoors * inchesToSqFt(doorWidth, doorHeight);
      continue;
    }
    for (const front of fronts) {
      const frontWidth =
        finitePositive(front.widthIn) ??
        (widthIn != null && fronts.length > 0 ? widthIn / fronts.length : null);
      const frontHeight =
        finitePositive(front.heightIn) ?? newKitchenBoxHeightIn(kind, heightIn, isAda);
      if (front.kind === "drawer_front") {
        drawerFrontCount += 1;
        pullCount += 1;
        if (frontWidth != null) drawerSqFt += inchesToSqFt(frontWidth, frontHeight);
      } else {
        doorCount += 1;
        hingeCount += newKitchenHingesForDoor(frontHeight);
        pullCount += 1;
        if (frontWidth != null) doorSqFt += inchesToSqFt(frontWidth, frontHeight);
      }
    }
  }
  return {
    baseBoxSqFt: roundSquareFeet(baseBoxSqFt),
    wallBoxSqFt: roundSquareFeet(wallBoxSqFt),
    tallBoxSqFt: roundSquareFeet(tallBoxSqFt),
    doorSqFt: roundSquareFeet(doorSqFt),
    drawerSqFt: roundSquareFeet(drawerSqFt),
    endPanelSqFt: roundSquareFeet(endPanelSqFt),
    hingeCount,
    pullCount,
    doorCount,
    drawerFrontCount,
    exposedEndPanelCount,
  };
}

type FlipNewKitchenMaterialLine = {
  key: string;
  label: string;
  quantity: number;
  allowanceUsd: number;
};

function newKitchenMaterialLines(areas: FlipNewKitchenAreas): FlipNewKitchenMaterialLine[] {
  return [
    {
      key: "bases",
      label: "New base cabinet boxes (planning allowance)",
      quantity: areas.baseBoxSqFt,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.baseBox,
    },
    {
      key: "walls",
      label: "New wall cabinet boxes (planning allowance)",
      quantity: areas.wallBoxSqFt,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.wallBox,
    },
    {
      key: "talls",
      label: "New tall cabinet boxes (planning allowance)",
      quantity: areas.tallBoxSqFt,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.tallBox,
    },
    {
      key: "doors",
      label: "New door fronts (planning allowance)",
      quantity: areas.doorSqFt,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.door,
    },
    {
      key: "drawers",
      label: "New drawer fronts (planning allowance)",
      quantity: areas.drawerSqFt,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.drawerFront,
    },
    {
      key: "end-panels",
      label: "New exposed end panels (planning allowance)",
      quantity: areas.endPanelSqFt,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.endPanel,
    },
    {
      key: "hinges",
      label: "New hinge hardware (planning allowance)",
      quantity: areas.hingeCount,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.hinge,
    },
    {
      key: "pulls",
      label: "New pulls (planning allowance)",
      quantity: areas.pullCount,
      allowanceUsd: FLIP_NEW_KITCHEN_AREA_ALLOWANCES.pull,
    },
  ];
}

function newKitchenMaterialCostUsd(areas: FlipNewKitchenAreas): number {
  return roundUsd(
    newKitchenMaterialLines(areas).reduce(
      (sum, entry) => sum + roundUsd(entry.quantity * entry.allowanceUsd),
      0,
    ),
  );
}

function newKitchenAreaSellLine(
  entry: FlipNewKitchenMaterialLine,
  pricingTier: PricingTier,
  pricingConfig: FlipPhase3PricingConfig,
): FlipQuoteLine {
  const costAmountUsd = roundUsd(entry.quantity * entry.allowanceUsd);
  return {
    key: entry.key,
    label: entry.label,
    quantity: entry.quantity,
    unitUsd: newKitchenSellUnit(entry.allowanceUsd, pricingTier, pricingConfig),
    // Keep the rounding tied to the same cost line the server uses so the
    // marked-up line amounts sum back to the backend area takeoff.
    amountUsd: roundUsd(costAmountUsd * (1 + flipNewKitchenMarkupRate(pricingTier, pricingConfig))),
  };
}

export function computeFlipNewKitchenCabinetCostUsd(
  items: readonly FlipLayoutItem[],
  isAda = false,
): number {
  return newKitchenMaterialCostUsd(measureFlipNewKitchenAreas(items, isAda));
}

export function flipNewKitchenMarkupRate(tier: PricingTier, config: FlipPhase3PricingConfig): number {
  if (tier === "wholesale") return 0;
  if (tier === "contractor") return config.newKitchenContractorMarkupPercent / 100;
  return config.newKitchenHomeownerMarkupPercent / 100;
}

export function flipRefaceMarginRate(tier: PricingTier, config: FlipPhase3PricingConfig): number {
  if (tier === "wholesale") return 0;
  return config.refaceMarginPercent / 100;
}

export function formatFlipYourCostLabel(side: Pick<FlipPhase3QuoteSide, "mode" | "costUsd" | "cabinetCostUsd" | "freightUsd">): string {
  if (side.mode === "new_construction") {
    return `Your Cost: ${formatUsd(side.costUsd)} (${formatUsd(side.cabinetCostUsd)} cabinets + ${formatUsd(side.freightUsd)} freight)`;
  }
  return `Your Cost: ${formatUsd(side.costUsd)}`;
}

export function formatFlipMarginLabel(side: Pick<FlipPhase3QuoteSide, "marginUsd" | "marginPercent">): string {
  const pct = Number.isInteger(side.marginPercent) ? String(side.marginPercent) : side.marginPercent.toFixed(1);
  return `Margin: ${formatUsd(side.marginUsd)} (${pct}%)`;
}

export type FlipAdminPriceView = {
  customerPriceUsd: number;
  wholesalePriceUsd: number;
  yourCostUsd: number;
  customerMarginUsd: number;
  customerMarginPercent: number;
};

/** Homeowner retail, wholesale, and cost shown together on Admin Flip estimate cards. */
export function computeFlipAdminPriceView(
  side: Pick<FlipPhase3QuoteSide, "mode" | "costUsd" | "cabinetCostUsd" | "freightUsd">,
  config: FlipPhase3PricingConfig,
): FlipAdminPriceView {
  const yourCostUsd = roundUsd(side.costUsd);
  const customerPriceUsd =
    side.mode === "reface"
      ? refaceSellFromCost(yourCostUsd, "homeowner", config)
      : roundUsd(side.cabinetCostUsd * (1 + config.newKitchenHomeownerMarkupPercent / 100) + side.freightUsd);
  const wholesalePriceUsd =
    side.mode === "reface" ? yourCostUsd : roundUsd(side.cabinetCostUsd + side.freightUsd);
  const customerMarginUsd = roundUsd(customerPriceUsd - yourCostUsd);
  const customerMarginPercent = customerPriceUsd > 0 ? roundUsd((customerMarginUsd / customerPriceUsd) * 100) : 0;
  return {
    customerPriceUsd,
    wholesalePriceUsd,
    yourCostUsd,
    customerMarginUsd,
    customerMarginPercent,
  };
}

function markupLabelFor(mode: FlipDesignerMode, tier: PricingTier, config: FlipPhase3PricingConfig): string {
  if (tier === "wholesale") return "Wholesale ×1.00";
  if (mode === "reface") {
    return `${tier === "contractor" ? "Contractor" : "Homeowner"} · ${config.refaceMarginPercent}% gross margin`;
  }
  const markup = tier === "contractor" ? config.newKitchenContractorMarkupPercent : config.newKitchenHomeownerMarkupPercent;
  return `${tier === "contractor" ? "Contractor" : "Homeowner"} · +${markup}% RTA markup`;
}

export function roundUsd(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function formatUsd(value: number): string {
  return `$${roundUsd(value).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function positiveCount(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : null;
}

function positiveUsd(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? roundUsd(number) : null;
}

function itemNeedsInput(item: FlipLayoutItem): boolean {
  if (item.needsInput) return true;
  return (item.fronts ?? []).some((front) => front.needsInput);
}

function countFronts(item: FlipLayoutItem, kind: "door" | "drawer_front"): number {
  const fronts = item.fronts ?? [];
  if (fronts.length > 0) return fronts.filter((front) => front.kind === kind).length;
  if (kind === "door" && (item.kind === "base_cabinet" || item.kind === "wall_cabinet" || item.kind === "tall_cabinet")) {
    const width = typeof item.widthIn === "number" ? item.widthIn : 0;
    return width >= 24 ? 2 : 1;
  }
  return 0;
}

export function countFlipPhase3Items(items: readonly FlipLayoutItem[]): FlipPhase3Counts {
  let doorCount = 0;
  let drawerFrontCount = 0;
  let exposedEndPanelCount = 0;
  let baseCabinetCount = 0;
  let wallCabinetCount = 0;
  let tallCabinetCount = 0;
  let needsInputCount = 0;
  for (const item of items) {
    if (itemNeedsInput(item)) needsInputCount += 1;
    doorCount += countFronts(item, "door");
    drawerFrontCount += countFronts(item, "drawer_front");
    if (item.kind === "end_panel") exposedEndPanelCount += 1;
    if (item.kind === "base_cabinet") baseCabinetCount += 1;
    if (item.kind === "wall_cabinet") wallCabinetCount += 1;
    if (item.kind === "tall_cabinet") tallCabinetCount += 1;
  }
  return {
    doorCount,
    drawerFrontCount,
    exposedEndPanelCount,
    hardwareCount: doorCount + drawerFrontCount,
    baseCabinetCount,
    wallCabinetCount,
    tallCabinetCount,
    needsInputCount,
  };
}

function needsInputLabels(items: readonly FlipLayoutItem[]): string[] {
  const labels: string[] = [];
  for (const item of items) {
    if (!itemNeedsInput(item)) continue;
    labels.push((item.label ?? "").trim() || String(item.kind));
  }
  return labels;
}

function line(key: string, label: string, quantity: number, unitSellUsd: number): FlipQuoteLine {
  const unitUsd = roundUsd(unitSellUsd);
  return {
    key,
    label,
    quantity,
    unitUsd,
    amountUsd: roundUsd(quantity * unitUsd),
  };
}

function refaceSellUnit(unitCostUsd: number, tier: PricingTier, config: FlipPhase3PricingConfig): number {
  const margin = flipRefaceMarginRate(tier, config);
  if (tier === "wholesale" || margin <= 0) return roundUsd(unitCostUsd);
  return applyFlipMarginFloor(unitCostUsd, margin);
}

function newKitchenSellUnit(unitCostUsd: number, tier: PricingTier, config: FlipPhase3PricingConfig): number {
  return roundUsd(unitCostUsd * (1 + flipNewKitchenMarkupRate(tier, config)));
}

function refaceSellFromCost(costUsd: number, tier: PricingTier, config: FlipPhase3PricingConfig): number {
  const margin = flipRefaceMarginRate(tier, config);
  if (tier === "wholesale" || margin <= 0) return roundUsd(costUsd);
  return applyFlipMarginFloor(costUsd, margin);
}

function sumLines(lines: readonly FlipQuoteLine[]): number {
  return roundUsd(lines.reduce((sum, entry) => sum + entry.amountUsd, 0));
}

function quoteSide(input: {
  mode: FlipDesignerMode;
  title: string;
  counts: FlipPhase3Counts;
  lines: FlipQuoteLine[];
  freightUsd: number;
  cabinetCostUsd: number;
  costUsd: number;
  needsInputItems: string[];
  notes: string[];
  pricingTier: PricingTier;
    pricingConfig: FlipPhase3PricingConfig;
  source?: "client" | "backend";
  refaceMaterial?: FlipRefaceMaterial | null;
}): FlipPhase3QuoteSide {
  const productUsd = sumLines(input.lines);
  const freightUsd = roundUsd(input.freightUsd);
  const totalUsd = roundUsd(productUsd + freightUsd);
  const costUsd = roundUsd(input.costUsd);
  const marginUsd = roundUsd(totalUsd - costUsd);
  const marginPercent = totalUsd > 0 ? roundUsd((marginUsd / totalUsd) * 100) : 0;
  const refaceMargin = flipRefaceMarginRate(input.pricingTier, input.pricingConfig);
  const markupPercent =
    input.mode === "reface"
      ? input.pricingTier === "wholesale" || refaceMargin <= 0
        ? 0
        : roundUsd((1 / (1 - refaceMargin) - 1) * 100)
      : roundUsd(flipNewKitchenMarkupRate(input.pricingTier, input.pricingConfig) * 100);
  const supplierName =
    input.mode === "reface" ? input.pricingConfig.refaceSupplierName : input.pricingConfig.newKitchenSupplierName;
  const side: FlipPhase3QuoteSide = {
    mode: input.mode,
    title: input.title,
    counts: input.counts,
    lines: input.lines,
    productUsd,
    freightUsd,
    marginFloor: input.mode === "reface" ? flipRefaceMarginRate(input.pricingTier, input.pricingConfig) : FLIP_MARGIN_FLOOR,
    totalUsd,
    estimateLabel: "Estimate only — not a final quote",
    needsInput: input.needsInputItems.length > 0,
    needsInputItems: input.needsInputItems,
    notes: input.notes,
    source: input.source ?? "client",
    cabinetCostUsd: roundUsd(input.cabinetCostUsd),
    costUsd,
    marginUsd,
    marginPercent,
    markupPercent,
    markupLabel: markupLabelFor(input.mode, input.pricingTier, input.pricingConfig),
    supplierName,
    pricingTier: input.pricingTier,
    estimateLineLabel:
      input.mode === "reface" ? `Reface Estimate: ${formatUsd(totalUsd)}` : `New Kitchen Estimate: ${formatUsd(totalUsd)}`,
    yourCostLabel: "",
    refaceMaterialId: input.mode === "reface" ? input.refaceMaterial?.id : undefined,
    refaceMaterialName: input.mode === "reface" ? input.refaceMaterial?.name : undefined,
    refaceMaterialRateLabel:
      input.mode === "reface" && input.refaceMaterial ? formatFlipRefaceMaterialRate(input.refaceMaterial) : undefined,
    refaceDoorRateUsd: input.mode === "reface" ? input.refaceMaterial?.doorPerSqFtUsd : undefined,
  };
  side.yourCostLabel = formatFlipYourCostLabel(side);
  return side;
}

function withRefaceSellFromCost(
  side: FlipPhase3QuoteSide,
  pricingTier: PricingTier,
  pricingConfig: FlipPhase3PricingConfig,
): FlipPhase3QuoteSide {
  const totalUsd = refaceSellFromCost(side.costUsd, pricingTier, pricingConfig);
  const next: FlipPhase3QuoteSide = {
    ...side,
    productUsd: totalUsd,
    totalUsd,
    marginUsd: roundUsd(totalUsd - side.costUsd),
    marginPercent: totalUsd > 0 ? roundUsd(((totalUsd - side.costUsd) / totalUsd) * 100) : 0,
    estimateLineLabel: `Reface Estimate: ${formatUsd(totalUsd)}`,
  };
  next.yourCostLabel = formatFlipYourCostLabel(next);
  return next;
}

export function buildFlipPhase3Comparison(
  items: readonly FlipLayoutItem[],
  options?: {
    isAda?: boolean;
    roomType?: FlipRoomType;
    backendQuote?: FlipBackendQuoteFields | null;
    pricingTier?: PricingTier | string | null;
    pricingConfig?: Partial<FlipPhase3PricingConfig> | null;
    refaceMaterialId?: string | null;
    /** When true, customer prices always follow the current tier/margin config. */
    recomputeFromCost?: boolean;
  },
): FlipPhase3Comparison {
  const isAda = options?.isAda === true;
  const counts = countFlipPhase3Items(items);
  const needsItems = needsInputLabels(items);
  const pricingTier = normalizeTier(options?.pricingTier ?? options?.backendQuote?.pricingTier ?? DEFAULT_PRICING_TIER);
  const pricingConfig = normalizeFlipPhase3PricingConfig({
    ...DEFAULT_FLIP_PHASE3_PRICING,
    refaceMarginPercent: options?.backendQuote?.refaceMarginPercent ?? DEFAULT_FLIP_PHASE3_PRICING.refaceMarginPercent,
    newKitchenHomeownerMarkupPercent:
      options?.backendQuote?.newKitchenHomeownerMarkupPercent ?? DEFAULT_FLIP_PHASE3_PRICING.newKitchenHomeownerMarkupPercent,
    refaceSupplierName: options?.backendQuote?.refaceSupplierName ?? DEFAULT_FLIP_PHASE3_PRICING.refaceSupplierName,
    newKitchenSupplierName: options?.backendQuote?.newKitchenSupplierName ?? DEFAULT_FLIP_PHASE3_PRICING.newKitchenSupplierName,
    ...options?.pricingConfig,
  });
  const adaNotes = isAda
    ? [
        FLIP_ADA_NOTICE,
        `ADA bases calibrate to ${FLIP_ADA_BASE_HEIGHT_IN}" + ${FLIP_COUNTERTOP_THICKNESS_IN}" countertop = ${FLIP_ADA_COUNTER_HEIGHT_MAX_IN}" max.`,
      ]
    : [];

  const refaceMaterial = findFlipRefaceMaterial(
    pricingConfig.refaceMaterials,
    options?.refaceMaterialId ?? pricingConfig.defaultRefaceMaterialId,
  );
  const refaceAreas = measureFlipRefaceSqFt(items, isAda);
  const refaceCostUsd = computeFlipRefaceSqFtCostUsd(items, {
    isAda,
    refaceMaterialId: refaceMaterial.id,
    materials: pricingConfig.refaceMaterials,
    hardwareCount: counts.hardwareCount,
  });
  const newKitchenAreas = measureFlipNewKitchenAreas(items, isAda);
  const newKitchenCabinetCostUsd = newKitchenMaterialCostUsd(newKitchenAreas);
  const doorSellPerSqFt = refaceSellUnit(refaceMaterial.doorPerSqFtUsd, pricingTier, pricingConfig);
  const drawerSellPerSqFt = refaceSellUnit(refaceMaterial.drawerPerSqFtUsd, pricingTier, pricingConfig);
  const endPanelSellPerSqFt = refaceSellUnit(refaceMaterial.endPanelPerSqFtUsd, pricingTier, pricingConfig);
  const refaceLines = [
    line("doors", `Door fronts (${refaceAreas.doorSqFt} sq ft)`, refaceAreas.doorSqFt, doorSellPerSqFt),
    line("drawers", `Drawer fronts (${refaceAreas.drawerSqFt} sq ft)`, refaceAreas.drawerSqFt, drawerSellPerSqFt),
    line("end-panels", `Exposed end panels (${refaceAreas.endPanelSqFt} sq ft)`, refaceAreas.endPanelSqFt, endPanelSellPerSqFt),
    line("hardware", "Hardware", counts.hardwareCount, refaceSellUnit(REFACE_UNIT_COST_USD.hardware, pricingTier, pricingConfig)),
  ];
  const newKitchenLines = newKitchenMaterialLines(newKitchenAreas).map((entry) =>
    newKitchenAreaSellLine(entry, pricingTier, pricingConfig),
  );

  const refaceMarkupNote =
    pricingTier === "wholesale"
      ? "Wholesale pricing sells Reface at cost (×1.00)."
      : `Reface uses a ${pricingConfig.refaceMarginPercent}% gross margin floor (+${roundUsd((1 / (1 - pricingConfig.refaceMarginPercent / 100) - 1) * 100)}% markup).`;
  const newKitchenMarkupNote =
    pricingTier === "wholesale"
      ? "Wholesale pricing sells New Kitchen RTA cabinets at cost (×1.00)."
      : pricingTier === "contractor"
        ? `Contractor New Kitchen pricing uses a +${pricingConfig.newKitchenContractorMarkupPercent}% markup on RTA cabinets.`
        : `Homeowner New Kitchen pricing uses a +${pricingConfig.newKitchenHomeownerMarkupPercent}% markup on RTA cabinets only.`;

  let reface = quoteSide({
    mode: "reface",
    title: "Reface Existing Boxes",
    counts,
    lines: refaceLines,
    freightUsd: 0,
    cabinetCostUsd: refaceCostUsd,
    costUsd: refaceCostUsd,
    needsInputItems: needsItems,
    pricingTier,
    pricingConfig,
    refaceMaterial,
    notes: [
      "Keeps the existing cabinet boxes and replaces doors, drawer fronts, exposed ends and hardware.",
      `Door Material / Finish: ${formatFlipRefaceMaterialRate(refaceMaterial)}.`,
      "Planning sq-ft rates use a 1 sq ft minimum per piece until the official supplier price sheet is entered.",
      refaceMarkupNote,
      `Supplier: ${pricingConfig.refaceSupplierName}.`,
      ...adaNotes,
    ],
  });
  reface = withRefaceSellFromCost(reface, pricingTier, pricingConfig);
  let newKitchen = quoteSide({
    mode: "new_construction",
    title: "New Kitchen (Auto Design New Construction Rules)",
    counts,
    lines: newKitchenLines,
    freightUsd: FLIP_NEW_KITCHEN_LTL_FREIGHT_USD,
    cabinetCostUsd: newKitchenCabinetCostUsd,
    costUsd: roundUsd(newKitchenCabinetCostUsd + FLIP_NEW_KITCHEN_LTL_FREIGHT_USD),
    needsInputItems: needsItems,
    pricingTier,
    pricingConfig,
    notes: [
      "Full replacement boxes and doors, laid out with Auto Design New Construction rules.",
      `RTA LTL freight is itemized at ${formatUsd(FLIP_NEW_KITCHEN_LTL_FREIGHT_USD)}.`,
      newKitchenMarkupNote,
      `Supplier: ${pricingConfig.newKitchenSupplierName}.`,
      ...adaNotes,
    ],
  });

  const backend = options?.backendQuote;
  const recomputeFromCost = options?.recomputeFromCost === true || options?.pricingConfig != null;
  if (backend) {
    reface = mergeBackendQuote(
      reface,
      backend.reface,
      {
        doorCount: backend.doorCount,
        drawerFrontCount: backend.drawerFrontCount,
        exposedEndPanelCount: backend.exposedEndPanelCount,
        hardwareCount: backend.hardwareCount,
      },
      { recomputeFromCost, pricingTier, pricingConfig, refaceCostUsd, refaceMaterial },
    );
    newKitchen = mergeBackendQuote(newKitchen, backend.newKitchen, {}, { recomputeFromCost, pricingTier, pricingConfig });
    if (recomputeFromCost) reface = withRefaceSellFromCost(reface, pricingTier, pricingConfig);
  }

  return {
    isAda,
    adaNotice: flipAdaNotice(isAda),
    baseHeightIn: flipBaseHeightIn(isAda),
    counterHeightIn: flipCounterHeightIn(isAda),
    counts: reface.counts,
    reface,
    newKitchen,
    pricingTier,
    pricingConfig,
  };
}

function mergeBackendQuote(
  client: FlipPhase3QuoteSide,
  backend: FlipBackendQuoteFields["reface"] | FlipBackendQuoteFields["newKitchen"] | undefined,
  fallbackCounts: {
    doorCount?: number;
    drawerFrontCount?: number;
    exposedEndPanelCount?: number;
    hardwareCount?: number;
  },
  options: {
    recomputeFromCost: boolean;
    pricingTier: PricingTier;
    pricingConfig: FlipPhase3PricingConfig;
    refaceCostUsd?: number;
    refaceMaterial?: FlipRefaceMaterial | null;
  },
): FlipPhase3QuoteSide {
  if (!backend && Object.values(fallbackCounts).every((value) => value == null)) return client;
  const counts: FlipPhase3Counts = {
    ...client.counts,
    doorCount: positiveCount(backend && "doorCount" in backend ? backend.doorCount : undefined) ?? positiveCount(fallbackCounts.doorCount) ?? client.counts.doorCount,
    drawerFrontCount:
      positiveCount(backend && "drawerFrontCount" in backend ? backend.drawerFrontCount : undefined) ??
      positiveCount(fallbackCounts.drawerFrontCount) ??
      client.counts.drawerFrontCount,
    exposedEndPanelCount:
      positiveCount(backend && "exposedEndPanelCount" in backend ? backend.exposedEndPanelCount : undefined) ??
      positiveCount(fallbackCounts.exposedEndPanelCount) ??
      client.counts.exposedEndPanelCount,
    hardwareCount:
      positiveCount(backend && "hardwareCount" in backend ? backend.hardwareCount : undefined) ??
      positiveCount(fallbackCounts.hardwareCount) ??
      client.counts.hardwareCount,
  };
  const freightUsd =
    positiveUsd(backend && "freightUsd" in backend ? backend.freightUsd : undefined) ??
    positiveUsd(backend && "ltlFreightUsd" in backend ? backend.ltlFreightUsd : undefined) ??
    positiveUsd(backend && "freight" in backend ? backend.freight : undefined) ??
    client.freightUsd;
  const formulaCabinetCost =
    client.mode === "reface"
      ? options.refaceCostUsd ?? client.cabinetCostUsd
      : client.cabinetCostUsd;
  const cabinetCostUsd =
    options.recomputeFromCost && client.mode === "reface"
      ? formulaCabinetCost
      : positiveUsd(backend && "cabinetCostUsd" in backend ? backend.cabinetCostUsd : undefined) ??
        positiveUsd(backend && "materialCostUsd" in backend ? backend.materialCostUsd : undefined) ??
        (client.mode === "reface"
          ? positiveUsd(backend && "totalCostUsd" in backend ? backend.totalCostUsd : undefined) ??
            positiveUsd(backend && "costUsd" in backend ? backend.costUsd : undefined)
          : null) ??
        formulaCabinetCost;
  const costUsd =
    client.mode === "new_construction"
      ? positiveUsd(backend && "totalCostUsd" in backend ? backend.totalCostUsd : undefined) ??
        positiveUsd(backend && "costUsd" in backend ? backend.costUsd : undefined) ??
        roundUsd(cabinetCostUsd + freightUsd)
      : cabinetCostUsd;
  const backendTotal =
    positiveUsd(backend?.totalUsd) ?? positiveUsd(backend?.total) ?? positiveUsd(backend?.estimateUsd);
  const derivedProduct =
    client.mode === "reface"
      ? refaceSellFromCost(costUsd, options.pricingTier, options.pricingConfig)
      : roundUsd(cabinetCostUsd * (1 + flipNewKitchenMarkupRate(options.pricingTier, options.pricingConfig)));
  const totalUsd = options.recomputeFromCost || backendTotal == null ? roundUsd(derivedProduct + freightUsd) : backendTotal;
  const productUsd =
    options.recomputeFromCost || backend?.productUsd == null
      ? derivedProduct
      : (positiveUsd(backend.productUsd) ?? roundUsd(Math.max(0, totalUsd - freightUsd)));
  const supplierName =
    (typeof backend?.supplierName === "string" && backend.supplierName.trim()) || client.supplierName;
  const merged = quoteSide({
    mode: client.mode,
    title: client.title,
    counts,
    lines: client.lines,
    freightUsd,
    cabinetCostUsd,
    costUsd,
    needsInputItems: backend?.needsInputItems ?? client.needsInputItems,
    notes: client.notes,
    pricingTier: options.pricingTier,
    pricingConfig: options.pricingConfig,
    source: backend ? "backend" : client.source,
    refaceMaterial: options.refaceMaterial ?? null,
  });
  return {
    ...merged,
    productUsd,
    totalUsd,
    costUsd,
    cabinetCostUsd,
    marginUsd: roundUsd(totalUsd - costUsd),
    marginPercent: totalUsd > 0 ? roundUsd(((totalUsd - costUsd) / totalUsd) * 100) : 0,
    supplierName,
    needsInput: backend?.needsInput ?? client.needsInput,
    estimateLineLabel:
      client.mode === "reface" ? `Reface Estimate: ${formatUsd(totalUsd)}` : `New Kitchen Estimate: ${formatUsd(totalUsd)}`,
    yourCostLabel: formatFlipYourCostLabel({
      mode: client.mode,
      costUsd,
      cabinetCostUsd,
      freightUsd,
    }),
  };
}

export function flipLayoutItemsFromDrafts(
  drafts: readonly {
    kind: string;
    label?: string;
    leftText?: string;
    widthText?: string;
    heightText?: string;
    bottomText?: string;
    needsInput?: boolean;
    fronts?: readonly { kind: string; needsInput?: boolean; widthText?: string; heightText?: string; widthIn?: number | null; heightIn?: number | null }[];
  }[],
): FlipLayoutItem[] {
  return drafts.map((draft) => ({
    kind: draft.kind,
    label: draft.label ?? null,
    leftIn: draft.leftText?.trim() ? parseInchInput(draft.leftText) : null,
    widthIn: draft.widthText?.trim() ? parseInchInput(draft.widthText) : null,
    heightIn: draft.heightText?.trim() ? parseInchInput(draft.heightText) : null,
    bottomIn: draft.bottomText?.trim() ? parseInchInput(draft.bottomText) : null,
    needsInput: Boolean(draft.needsInput),
    fronts: (draft.fronts ?? []).map((front) => ({
      kind: front.kind,
      needsInput: Boolean(front.needsInput),
      widthIn: front.widthIn ?? (front.widthText?.trim() ? parseInchInput(front.widthText) : null),
      heightIn: front.heightIn ?? (front.heightText?.trim() ? parseInchInput(front.heightText) : null),
    })),
  }));
}

export function readFlipBackendQuoteFields(source: unknown): FlipBackendQuoteFields | null {
  if (!source || typeof source !== "object") return null;
  const record = source as Record<string, unknown>;
  const nested =
    (record.phase3Quote as Record<string, unknown> | undefined) ??
    (record.quote as Record<string, unknown> | undefined) ??
    record;
  if (!nested || typeof nested !== "object") return null;
  const hasQuote =
    nested.reface != null ||
    nested.newKitchen != null ||
    nested.doorCount != null ||
    nested.hardwareCount != null;
  return hasQuote ? (nested as FlipBackendQuoteFields) : null;
}

function positiveDimension(value: number | null | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

function finiteOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function spansOverlap(aStart: number, aWidth: number, bStart: number, bWidth: number): boolean {
  const epsilon = 0.01;
  return aStart < bStart + bWidth - epsilon && bStart < aStart + aWidth - epsilon;
}

const FLIP_DOOR_GUARD_CABINET_KINDS = new Set([
  "base_cabinet",
  "wall_cabinet",
  "tall_cabinet",
  "base_filler",
  "wall_filler",
  "end_panel",
  "refrigerator",
  "range",
  "microwave",
  "hood",
  "dishwasher",
  "sink",
]);

/**
 * A partial doorway photographed at the far edge of a wall (its AI position
 * runs past the wall end) was clamped inward by its full width, which lands it
 * on top of the cabinets at that end. Such a stale edge doorway is not a real
 * in-wall door and must not be drawn over the cabinets.
 *
 * Stale when the AI saw it start within 12" of the wall end, or when it was
 * pulled inward more than 6" from where the AI saw it and now overlaps a
 * cabinet or appliance on the same wall.
 */
export function isStaleClampedEdgeDoorway(
  item: FlipLayoutItem,
  wallLengthIn: number | null | undefined,
  wallItems: readonly FlipLayoutItem[],
): boolean {
  if (String(item.kind) !== "door_opening") return false;
  const aiLeft = finiteOrNull(item.aiLeftIn);
  if (aiLeft == null) return false;
  const wall = finiteOrNull(wallLengthIn);
  if (wall != null && wall > 0 && aiLeft >= wall - 12) return true;
  const left = finiteOrNull(item.leftIn);
  if (left == null || !(left < aiLeft - 6)) return false;
  const width = finiteOrNull(item.widthIn) ?? 36;
  return wallItems.some((other) => {
    if (other === item || !FLIP_DOOR_GUARD_CABINET_KINDS.has(String(other.kind))) return false;
    const otherLeft = finiteOrNull(other.leftIn);
    const otherWidth = finiteOrNull(other.widthIn);
    if (otherLeft == null || otherWidth == null || otherWidth <= 0) return false;
    return spansOverlap(left, width, otherLeft, otherWidth);
  });
}

/** Drop stale clamped edge doorways from a wall's items; everything else is kept as-is. */
export function dropStaleClampedEdgeDoorways(
  items: readonly FlipLayoutItem[],
  wallLengthIn: number | null | undefined,
): FlipLayoutItem[] {
  return items.filter((item) => !isStaleClampedEdgeDoorway(item, wallLengthIn, items));
}

export function buildFlipDesignerHandoffPayload(input: FlipDesignerHandoffInput): FlipDesignerHandoffPayload {
  const width = positiveDimension(input.widthIn, 144);
  const depth = positiveDimension(input.depthIn, 120);
  const ceilingHeight = positiveDimension(input.ceilingHeightIn, 96);
  return {
    version: 1,
    source: "flip-my-kitchen",
    projectId: input.projectId ?? null,
    isAda: input.isAda === true,
    mode: input.mode,
    roomType: input.roomType,
    adaNotice: flipAdaNotice(input.isAda === true),
    baseHeightIn: flipBaseHeightIn(input.isAda === true),
    counterHeightIn: flipCounterHeightIn(input.isAda === true),
    walls: input.walls.map((wall) => ({
      id: wall.id,
      label: wall.label,
      kind: wall.kind,
      lengthIn: wall.lengthIn,
      items: dropStaleClampedEdgeDoorways(wall.items ?? [], wall.lengthIn),
    })),
    room: { width, depth, ceilingHeight },
    layoutPresetId: FLIP_DESIGNER_LAYOUT_PRESET_ID,
  };
}

export function flipDesignerHref(payload: FlipDesignerHandoffPayload, options?: { designId?: number | null; flipTest?: boolean }): string {
  const params = new URLSearchParams();
  params.set("room", payload.roomType === "bathroom" ? "bathroom" : "kitchen");
  params.set("panel", "room");
  params.set("flipMode", payload.mode);
  if (payload.isAda) params.set("isAda", "1");
  if (options?.designId != null && options.designId > 0) params.set("load", String(options.designId));
  if (options?.flipTest) params.set("flipTest", "1");
  return `/design?${params.toString()}`;
}

export function writeFlipDesignerHandoff(
  payload: FlipDesignerHandoffPayload,
  storage: Pick<Storage, "setItem"> | null | undefined = typeof sessionStorage === "undefined" ? null : sessionStorage,
): void {
  if (!storage) return;
  storage.setItem(
    FLIP_ROOM_LAYOUT_HANDOFF_KEY,
    JSON.stringify({
      room: payload.room,
      layoutPresetId: payload.layoutPresetId,
    }),
  );
  storage.setItem(FLIP_DESIGNER_HANDOFF_KEY, JSON.stringify(payload));
}

export function readFlipPhase3Intake(
  storage: Pick<Storage, "getItem"> | null | undefined = typeof sessionStorage === "undefined" ? null : sessionStorage,
): FlipPhase3Intake {
  try {
    const raw = storage?.getItem(FLIP_PHASE3_INTAKE_KEY);
    if (!raw) return { ...DEFAULT_FLIP_PHASE3_INTAKE };
    const parsed = JSON.parse(raw) as Partial<FlipPhase3Intake>;
    return {
      isAda: parsed.isAda === true,
      roomType: parsed.roomType === "bathroom" ? "bathroom" : "kitchen",
      projectGoal:
        parsed.projectGoal === "reface" || parsed.projectGoal === "new_kitchen" ? parsed.projectGoal : "compare",
      refaceMaterialId: normalizeFlipRefaceMaterialId(parsed.refaceMaterialId),
    };
  } catch {
    return { ...DEFAULT_FLIP_PHASE3_INTAKE };
  }
}

export function writeFlipPhase3Intake(
  intake: FlipPhase3Intake,
  storage: Pick<Storage, "setItem"> | null | undefined = typeof sessionStorage === "undefined" ? null : sessionStorage,
): void {
  try {
    storage?.setItem(FLIP_PHASE3_INTAKE_KEY, JSON.stringify(intake));
  } catch {
    /* storage unavailable */
  }
}

export function detectWallInputWithAda<T extends { projectId: number; wallId: number }>(
  input: T,
  intake: Pick<FlipPhase3Intake, "isAda" | "roomType">,
): T & { isAda: boolean; roomType: FlipRoomType } {
  return {
    ...input,
    isAda: intake.isAda === true,
    roomType: intake.roomType,
  };
}
