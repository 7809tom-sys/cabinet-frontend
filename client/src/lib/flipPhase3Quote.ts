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

export const FLIP_ADA_NOTICE = "Designed to ADA guidelines. Verify with local code.";
export const FLIP_ADA_BASE_HEIGHT_IN = 32.5;
export const FLIP_COUNTERTOP_THICKNESS_IN = 1.5;
export const FLIP_ADA_COUNTER_HEIGHT_MAX_IN = 34;
export const FLIP_STANDARD_BASE_HEIGHT_IN = 34.5;
export const FLIP_STANDARD_COUNTER_HEIGHT_IN = 36;
export const FLIP_MARGIN_FLOOR = 0.2;
export const FLIP_NEW_KITCHEN_LTL_FREIGHT_USD = 800;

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

export type FlipPhase3Intake = {
  isAda: boolean;
  roomType: FlipRoomType;
  projectGoal: FlipProjectGoal;
};

export const DEFAULT_FLIP_PHASE3_INTAKE: FlipPhase3Intake = {
  isAda: false,
  roomType: "kitchen",
  projectGoal: "compare",
};

export type FlipLayoutFront = {
  kind: string;
  needsInput?: boolean;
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
};

export type FlipPhase3Comparison = {
  isAda: boolean;
  adaNotice: string | null;
  baseHeightIn: number;
  counterHeightIn: number;
  counts: FlipPhase3Counts;
  reface: FlipPhase3QuoteSide;
  newKitchen: FlipPhase3QuoteSide;
};

export type FlipBackendQuoteFields = {
  reface?: Partial<FlipPhase3QuoteSide> & {
    total?: number;
    estimateUsd?: number;
    doorCount?: number;
    drawerFrontCount?: number;
    exposedEndPanelCount?: number;
    hardwareCount?: number;
  };
  newKitchen?: Partial<FlipPhase3QuoteSide> & {
    total?: number;
    estimateUsd?: number;
    freight?: number;
    ltlFreightUsd?: number;
  };
  isAda?: boolean;
  doorCount?: number;
  drawerFrontCount?: number;
  exposedEndPanelCount?: number;
  hardwareCount?: number;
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

const NEW_KITCHEN_UNIT_COST_USD = {
  baseCabinet: 280,
  wallCabinet: 190,
  tallCabinet: 520,
  endPanel: 85,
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

function line(key: string, label: string, quantity: number, unitCostUsd: number): FlipQuoteLine {
  const unitUsd = applyFlipMarginFloor(unitCostUsd);
  return {
    key,
    label,
    quantity,
    unitUsd,
    amountUsd: roundUsd(quantity * unitUsd),
  };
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
  needsInputItems: string[];
  notes: string[];
  source?: "client" | "backend";
}): FlipPhase3QuoteSide {
  const productUsd = sumLines(input.lines);
  const freightUsd = roundUsd(input.freightUsd);
  return {
    mode: input.mode,
    title: input.title,
    counts: input.counts,
    lines: input.lines,
    productUsd,
    freightUsd,
    marginFloor: FLIP_MARGIN_FLOOR,
    totalUsd: roundUsd(productUsd + freightUsd),
    estimateLabel: "Estimate only — not a final quote",
    needsInput: input.needsInputItems.length > 0,
    needsInputItems: input.needsInputItems,
    notes: input.notes,
    source: input.source ?? "client",
  };
}

export function buildFlipPhase3Comparison(
  items: readonly FlipLayoutItem[],
  options?: {
    isAda?: boolean;
    roomType?: FlipRoomType;
    backendQuote?: FlipBackendQuoteFields | null;
  },
): FlipPhase3Comparison {
  const isAda = options?.isAda === true;
  const counts = countFlipPhase3Items(items);
  const needsItems = needsInputLabels(items);
  const adaNotes = isAda
    ? [
        FLIP_ADA_NOTICE,
        `ADA bases calibrate to ${FLIP_ADA_BASE_HEIGHT_IN}" + ${FLIP_COUNTERTOP_THICKNESS_IN}" countertop = ${FLIP_ADA_COUNTER_HEIGHT_MAX_IN}" max.`,
      ]
    : [];

  const refaceLines = [
    line("doors", "Door fronts", counts.doorCount, REFACE_UNIT_COST_USD.door),
    line("drawers", "Drawer fronts", counts.drawerFrontCount, REFACE_UNIT_COST_USD.drawerFront),
    line("end-panels", "Exposed end panels", counts.exposedEndPanelCount, REFACE_UNIT_COST_USD.endPanel),
    line("hardware", "Hardware", counts.hardwareCount, REFACE_UNIT_COST_USD.hardware),
  ];
  const newKitchenLines = [
    line("bases", "Base cabinets (box + door)", counts.baseCabinetCount, NEW_KITCHEN_UNIT_COST_USD.baseCabinet),
    line("walls", "Wall cabinets (box + door)", counts.wallCabinetCount, NEW_KITCHEN_UNIT_COST_USD.wallCabinet),
    line("talls", "Tall cabinets (box + door)", counts.tallCabinetCount, NEW_KITCHEN_UNIT_COST_USD.tallCabinet),
    line("end-panels", "Exposed end panels", counts.exposedEndPanelCount, NEW_KITCHEN_UNIT_COST_USD.endPanel),
  ];

  let reface = quoteSide({
    mode: "reface",
    title: "Reface Existing Boxes",
    counts,
    lines: refaceLines,
    freightUsd: 0,
    needsInputItems: needsItems,
    notes: [
      "Keeps the existing cabinet boxes and replaces doors, drawer fronts, exposed ends and hardware.",
      "Includes a 20% margin floor.",
      ...adaNotes,
    ],
  });
  let newKitchen = quoteSide({
    mode: "new_construction",
    title: "New Kitchen (Auto Design New Construction Rules)",
    counts,
    lines: newKitchenLines,
    freightUsd: FLIP_NEW_KITCHEN_LTL_FREIGHT_USD,
    needsInputItems: needsItems,
    notes: [
      "Full replacement boxes and doors, laid out with Auto Design New Construction rules.",
      `RTA LTL freight is itemized at ${formatUsd(FLIP_NEW_KITCHEN_LTL_FREIGHT_USD)}.`,
      "Includes a 20% margin floor on cabinet product.",
      ...adaNotes,
    ],
  });

  const backend = options?.backendQuote;
  if (backend) {
    reface = mergeBackendQuote(reface, backend.reface, {
      doorCount: backend.doorCount,
      drawerFrontCount: backend.drawerFrontCount,
      exposedEndPanelCount: backend.exposedEndPanelCount,
      hardwareCount: backend.hardwareCount,
    });
    newKitchen = mergeBackendQuote(newKitchen, backend.newKitchen, {});
  }

  return {
    isAda,
    adaNotice: flipAdaNotice(isAda),
    baseHeightIn: flipBaseHeightIn(isAda),
    counterHeightIn: flipCounterHeightIn(isAda),
    counts: reface.counts,
    reface,
    newKitchen,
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
  const totalUsd =
    positiveUsd(backend?.totalUsd) ??
    positiveUsd(backend?.total) ??
    positiveUsd(backend?.estimateUsd) ??
    client.totalUsd;
  const productUsd = positiveUsd(backend?.productUsd) ?? roundUsd(Math.max(0, totalUsd - freightUsd));
  return {
    ...client,
    counts,
    freightUsd,
    productUsd,
    totalUsd,
    source: backend ? "backend" : client.source,
    needsInput: backend?.needsInput ?? client.needsInput,
    needsInputItems: backend?.needsInputItems ?? client.needsInputItems,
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
    fronts?: readonly { kind: string; needsInput?: boolean }[];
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
