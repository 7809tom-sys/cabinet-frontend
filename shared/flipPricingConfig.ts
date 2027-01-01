/**
 * Flip My Kitchen pricing config shared with cabinet-backend.
 *
 * Live `flipMyKitchen.projects.getPricingConfig` values win when the Innovation (Eagle)
 * supplier record includes door materials. Until that backend catalog is
 * deployed, the frontend falls back to FLIP_DEFAULT_REFACE_MATERIALS so the
 * intake dropdown and Reface sq-ft quote never go blank.
 */

export const FLIP_DEFAULT_REFACE_MARGIN_PERCENT = 20;
export const FLIP_DEFAULT_NEW_KITCHEN_HOMEOWNER_MARKUP_PERCENT = 55;
export const FLIP_DEFAULT_NEW_KITCHEN_CONTRACTOR_MARGIN_PERCENT = 20;
export const FLIP_DEFAULT_REFACE_SUPPLIER_NAME = "Innovation (Eagle)";
export const FLIP_DEFAULT_NEW_KITCHEN_SUPPLIER_NAME = "RTA Catalog";
export const FLIP_DEFAULT_REFACE_MATERIAL_ID = "paint_grade_maple";
export const FLIP_REFACE_MIN_SQ_FT_PER_PIECE = 1;
export const FLIP_MARGIN_PERCENT_MIN = 0;
export const FLIP_MARGIN_PERCENT_MAX = 80;
export const FLIP_MARKUP_PERCENT_MIN = 0;
export const FLIP_MARKUP_PERCENT_MAX = 200;
export const FLIP_REFACE_RATE_MIN = 0.01;
export const FLIP_REFACE_RATE_MAX = 500;

export const FLIP_REFACE_MATERIAL_IDS = [
  "paint_grade_maple",
  "mdf",
  "red_oak",
  "birch",
  "white_oak",
  "hard_maple",
  "cherry",
  "walnut",
  "rift_white_oak",
] as const;

export type FlipRefaceMaterialId = (typeof FLIP_REFACE_MATERIAL_IDS)[number] | string;

export type FlipRefaceMaterial = {
  id: string;
  name: string;
  grade: string;
  doorPerSqFtUsd: number;
  drawerPerSqFtUsd: number;
  endPanelPerSqFtUsd: number;
  isDefault?: boolean;
};

export type FlipPricingConfig = {
  refaceMarginPercent: number;
  refaceSupplierName: string;
  newKitchenHomeownerMarkupPercent: number;
  newKitchenContractorMarginPercent: number;
  newKitchenSupplierName: string;
  refaceMaterials: FlipRefaceMaterial[];
  defaultRefaceMaterialId: string;
};

export const FLIP_DEFAULT_REFACE_MATERIALS: readonly FlipRefaceMaterial[] = [
  {
    id: "paint_grade_maple",
    name: "Paint-Grade Hard Maple (MDF Center)",
    grade: "Paint Grade",
    doorPerSqFtUsd: 23.5,
    drawerPerSqFtUsd: 18,
    endPanelPerSqFtUsd: 14,
    isDefault: true,
  },
  {
    id: "mdf",
    name: "MDF (1-Piece CNC Paint Grade)",
    grade: "Paint Grade",
    doorPerSqFtUsd: 15,
    drawerPerSqFtUsd: 12,
    endPanelPerSqFtUsd: 10,
  },
  {
    id: "red_oak",
    name: "Red Oak (Solid Wood)",
    grade: "Solid Wood",
    doorPerSqFtUsd: 17.95,
    drawerPerSqFtUsd: 14.5,
    endPanelPerSqFtUsd: 12,
  },
  {
    id: "birch",
    name: "Birch (Solid Wood)",
    grade: "Solid Wood",
    doorPerSqFtUsd: 22,
    drawerPerSqFtUsd: 17.5,
    endPanelPerSqFtUsd: 14,
  },
  {
    id: "white_oak",
    name: "White Oak (Solid Wood)",
    grade: "Solid Wood",
    doorPerSqFtUsd: 25.9,
    drawerPerSqFtUsd: 20.5,
    endPanelPerSqFtUsd: 16.5,
  },
  {
    id: "hard_maple",
    name: "Hard Maple (Solid Wood)",
    grade: "Solid Wood",
    doorPerSqFtUsd: 26.51,
    drawerPerSqFtUsd: 21,
    endPanelPerSqFtUsd: 17,
  },
  {
    id: "cherry",
    name: "Cherry (Solid Wood)",
    grade: "Solid Wood",
    doorPerSqFtUsd: 28,
    drawerPerSqFtUsd: 22,
    endPanelPerSqFtUsd: 18,
  },
  {
    id: "walnut",
    name: "Walnut (Solid Wood)",
    grade: "Solid Wood",
    doorPerSqFtUsd: 29.9,
    drawerPerSqFtUsd: 23.5,
    endPanelPerSqFtUsd: 19,
  },
  {
    id: "rift_white_oak",
    name: "Rift-Sawn White Oak (Solid Wood)",
    grade: "Solid Wood",
    doorPerSqFtUsd: 29.95,
    drawerPerSqFtUsd: 23.5,
    endPanelPerSqFtUsd: 19,
  },
];

export const FLIP_DEFAULT_PRICING_CONFIG: FlipPricingConfig = {
  refaceMarginPercent: FLIP_DEFAULT_REFACE_MARGIN_PERCENT,
  refaceSupplierName: FLIP_DEFAULT_REFACE_SUPPLIER_NAME,
  newKitchenHomeownerMarkupPercent: FLIP_DEFAULT_NEW_KITCHEN_HOMEOWNER_MARKUP_PERCENT,
  newKitchenContractorMarginPercent: FLIP_DEFAULT_NEW_KITCHEN_CONTRACTOR_MARGIN_PERCENT,
  newKitchenSupplierName: FLIP_DEFAULT_NEW_KITCHEN_SUPPLIER_NAME,
  refaceMaterials: FLIP_DEFAULT_REFACE_MATERIALS.map((material) => ({ ...material })),
  defaultRefaceMaterialId: FLIP_DEFAULT_REFACE_MATERIAL_ID,
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed * 100) / 100));
}

function cleanName(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim().slice(0, 120);
  return trimmed || fallback;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function rate(value: unknown, fallback: number): number {
  return clampNumber(value, fallback, FLIP_REFACE_RATE_MIN, FLIP_REFACE_RATE_MAX);
}

function gradeFromName(name: string, fallback: string): string {
  const match = name.match(/\(([^)]+)\)\s*$/);
  return match?.[1]?.trim() || fallback;
}

export function isFlipRefaceMaterialId(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizeFlipRefaceMaterial(
  input: unknown,
  fallback?: FlipRefaceMaterial | null,
): FlipRefaceMaterial | null {
  const record = asRecord(input);
  if (!record && !fallback) return null;
  const id = cleanName(record?.id ?? record?.materialId, fallback?.id ?? "");
  if (!id) return null;
  const name = cleanName(record?.name ?? record?.label, fallback?.name ?? id);
  const grade = cleanName(record?.grade ?? record?.finish, fallback?.grade ?? gradeFromName(name, "Standard"));
  return {
    id,
    name,
    grade,
    doorPerSqFtUsd: rate(
      record?.doorPerSqFtUsd ?? record?.doorUsdPerSqFt ?? record?.doorRateUsd,
      fallback?.doorPerSqFtUsd ?? 23.5,
    ),
    drawerPerSqFtUsd: rate(
      record?.drawerPerSqFtUsd ?? record?.drawerFrontPerSqFtUsd ?? record?.drawerUsdPerSqFt ?? record?.drawerRateUsd,
      fallback?.drawerPerSqFtUsd ?? 18,
    ),
    endPanelPerSqFtUsd: rate(
      record?.endPanelPerSqFtUsd ?? record?.endPanelUsdPerSqFt ?? record?.endPanelRateUsd,
      fallback?.endPanelPerSqFtUsd ?? 14,
    ),
    isDefault: record?.isDefault === true || fallback?.isDefault === true,
  };
}

function materialsFromUnknown(value: unknown): FlipRefaceMaterial[] {
  if (!Array.isArray(value)) return [];
  const byId = new Map(FLIP_DEFAULT_REFACE_MATERIALS.map((material) => [material.id, material]));
  const next: FlipRefaceMaterial[] = [];
  const seen = new Set<string>();
  for (const entry of value) {
    const record = asRecord(entry);
    const id = typeof record?.id === "string" ? record.id : typeof record?.materialId === "string" ? record.materialId : "";
    const normalized = normalizeFlipRefaceMaterial(entry, byId.get(id) ?? null);
    if (!normalized || seen.has(normalized.id)) continue;
    seen.add(normalized.id);
    next.push(normalized);
  }
  return next;
}

function supplierLooksLikeInnovationEagle(value: unknown): boolean {
  const record = asRecord(value);
  if (!record) return false;
  const name = String(record.name ?? record.supplierName ?? record.id ?? "").toLowerCase();
  return name.includes("innovation") || name.includes("eagle");
}

/**
 * Pull Innovation (Eagle) door materials from a live pricing-config payload.
 * Accepts a top-level `refaceMaterials` list or a nested supplier record.
 */
export function extractFlipRefaceMaterials(source: unknown): FlipRefaceMaterial[] {
  const record = asRecord(source);
  if (!record) return [];
  const direct = materialsFromUnknown(record.refaceMaterials ?? record.doorMaterials ?? record.materials);
  if (direct.length > 0) return direct;

  const supplier = record.refaceSupplier ?? record.innovationEagle ?? record.supplier;
  if (supplierLooksLikeInnovationEagle(supplier) || asRecord(supplier)?.refaceMaterials) {
    const nested = materialsFromUnknown(
      asRecord(supplier)?.refaceMaterials ?? asRecord(supplier)?.materials ?? asRecord(supplier)?.doorMaterials,
    );
    if (nested.length > 0) return nested;
  }

  const suppliers = record.suppliers ?? record.refaceSuppliers;
  if (Array.isArray(suppliers)) {
    const eagle = suppliers.find((entry) => supplierLooksLikeInnovationEagle(entry)) ?? suppliers[0];
    const nested = materialsFromUnknown(
      asRecord(eagle)?.refaceMaterials ?? asRecord(eagle)?.materials ?? asRecord(eagle)?.doorMaterials,
    );
    if (nested.length > 0) return nested;
  }
  return [];
}

/** The server calls these fields by other names and refuses a save without them. */
export function flipRefaceMaterialsForServer(materials: readonly FlipRefaceMaterial[]) {
  return materials.map((material) => ({
    id: material.id,
    label: material.name,
    grade: /paint/i.test(`${material.grade} ${material.name}`) ? ("paint" as const) : ("stain" as const),
    doorPerSqFtUsd: material.doorPerSqFtUsd,
    drawerFrontPerSqFtUsd: material.drawerPerSqFtUsd,
    endPanelPerSqFtUsd: material.endPanelPerSqFtUsd,
    minPieceSqFt: FLIP_REFACE_MIN_SQ_FT_PER_PIECE,
  }));
}

export function resolveFlipRefaceMaterials(source?: unknown): FlipRefaceMaterial[] {
  const live = extractFlipRefaceMaterials(source);
  if (live.length === 0) return FLIP_DEFAULT_REFACE_MATERIALS.map((material) => ({ ...material }));
  const liveById = new Map(live.map((material) => [material.id, material]));
  const merged = FLIP_DEFAULT_REFACE_MATERIALS.map((fallback) => liveById.get(fallback.id) ?? { ...fallback });
  for (const material of live) {
    if (!merged.some((entry) => entry.id === material.id)) merged.push(material);
  }
  return merged;
}

export function findFlipRefaceMaterial(
  materials: readonly FlipRefaceMaterial[] | null | undefined,
  materialId?: string | null,
): FlipRefaceMaterial {
  const list = materials && materials.length > 0 ? materials : FLIP_DEFAULT_REFACE_MATERIALS;
  const requested = typeof materialId === "string" ? materialId.trim() : "";
  return (
    list.find((material) => material.id === requested) ??
    list.find((material) => material.isDefault) ??
    list.find((material) => material.id === FLIP_DEFAULT_REFACE_MATERIAL_ID) ??
    list[0] ??
    FLIP_DEFAULT_REFACE_MATERIALS[0]
  );
}

export function formatFlipRefaceMaterialOption(material: FlipRefaceMaterial): string {
  const rateLabel = material.doorPerSqFtUsd.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${material.name} — $${rateLabel}/sq ft`;
}

export function formatFlipRefaceMaterialRate(material: FlipRefaceMaterial): string {
  const rateLabel = material.doorPerSqFtUsd.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${material.name} — $${rateLabel}/sq ft`;
}

export function normalizeFlipRefaceMaterialId(
  value: unknown,
  materials: readonly FlipRefaceMaterial[] = FLIP_DEFAULT_REFACE_MATERIALS,
): string {
  return findFlipRefaceMaterial(materials, typeof value === "string" ? value : null).id;
}

export function normalizeFlipPricingConfig(input?: Partial<FlipPricingConfig> | Record<string, unknown> | null): FlipPricingConfig {
  const record = (input ?? {}) as Partial<FlipPricingConfig> & Record<string, unknown>;
  const refaceMaterials = resolveFlipRefaceMaterials(record);
  return {
    refaceMarginPercent: clampNumber(
      record.refaceMarginPercent,
      FLIP_DEFAULT_REFACE_MARGIN_PERCENT,
      FLIP_MARGIN_PERCENT_MIN,
      FLIP_MARGIN_PERCENT_MAX,
    ),
    refaceSupplierName: cleanName(record.refaceSupplierName, FLIP_DEFAULT_REFACE_SUPPLIER_NAME),
    newKitchenHomeownerMarkupPercent: clampNumber(
      record.newKitchenHomeownerMarkupPercent,
      FLIP_DEFAULT_NEW_KITCHEN_HOMEOWNER_MARKUP_PERCENT,
      FLIP_MARKUP_PERCENT_MIN,
      FLIP_MARKUP_PERCENT_MAX,
    ),
    newKitchenContractorMarginPercent: clampNumber(
      record.newKitchenContractorMarginPercent,
      FLIP_DEFAULT_NEW_KITCHEN_CONTRACTOR_MARGIN_PERCENT,
      FLIP_MARGIN_PERCENT_MIN,
      FLIP_MARGIN_PERCENT_MAX,
    ),
    newKitchenSupplierName: cleanName(record.newKitchenSupplierName, FLIP_DEFAULT_NEW_KITCHEN_SUPPLIER_NAME),
    refaceMaterials,
    defaultRefaceMaterialId: normalizeFlipRefaceMaterialId(
      record.defaultRefaceMaterialId ?? FLIP_DEFAULT_REFACE_MATERIAL_ID,
      refaceMaterials,
    ),
  };
}

/** Convert a gross-margin percent (20) into a sell multiplier (1.25). */
export function sellMultiplierFromGrossMarginPercent(marginPercent: number): number {
  const margin = clampNumber(marginPercent, 0, FLIP_MARGIN_PERCENT_MIN, FLIP_MARGIN_PERCENT_MAX) / 100;
  if (margin <= 0) return 1;
  if (margin >= 1) return 1;
  return 1 / (1 - margin);
}

/** Convert a markup percent (55) into a sell multiplier (1.55). */
export function sellMultiplierFromMarkupPercent(markupPercent: number): number {
  const markup = clampNumber(markupPercent, 0, FLIP_MARKUP_PERCENT_MIN, FLIP_MARKUP_PERCENT_MAX) / 100;
  return Math.round((1 + markup) * 10000) / 10000;
}

export function markupBpsFromMultiplier(multiplier: number): number {
  return Math.round(multiplier * 10000);
}
