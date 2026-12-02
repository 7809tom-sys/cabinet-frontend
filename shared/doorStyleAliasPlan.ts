import { customerDoorStyleName } from "./doorStyleOrderIdentity";

/**
 * Distributor abbreviations already used as the first token of an order SKU.
 * Faircrest / Clark and Son stays CS. A new FC prefix would change the SKU.
 */
export const DOOR_STYLE_DISTRIBUTORS: Record<number, { label: string; orderCode: string }> = {
  180001: { label: "Skyline / Milestone (Preston)", orderCode: "SK" },
  210001: { label: "Faircrest / Clark and Son (Ashford)", orderCode: "CS" },
  210002: { label: "U.S. Cabinet Depot (Madison)", orderCode: "USCD" },
  270001: { label: "U.S. Cabinet Depot frameless / Alta Euro", orderCode: "AEF" },
  450001: { label: "DL Cabinetry", orderCode: "DL" },
};

export const DL_DISTRIBUTOR_ID = 450001;

export type CatalogDoorStyle = {
  id: number;
  distributorId: number;
  styleCode: string;
  ourName: string;
  aliasName: string | null;
  doorStyle?: string | null;
  color?: string | null;
};

export type AliasStatus = "kept" | "renamed" | "unchanged";

export type AliasDecision = {
  id: number;
  distributorId: number;
  distributor: string;
  orderCode: string;
  styleCode: string;
  ourName: string;
  status: AliasStatus;
  before: string;
  after: string;
  reason: string;
};

/**
 * Blank-alias rows whose color and style are both in the catalog.
 * Applied only for DL Cabinetry, and only when aliasName is empty.
 */
export const DL_ALIAS_FILLS: Record<string, { ourName: string; alias: string; reason: string }> = {
  "DL-SSA": {
    ourName: "Slim Shaker Alabaster",
    alias: "Alabaster Slim Shaker",
    reason: "Color Alabaster and style Slim Shaker are both stored (ourName, doorStyle, color).",
  },
  "DL-SSE": {
    ourName: "Slim Shaker Ebony",
    alias: "Ebony Slim Shaker",
    reason: "Color Ebony and style Slim Shaker are both stored (ourName, doorStyle, color).",
  },
  "DL-PW": {
    ourName: "Pearl White",
    alias: "Pearl White Raised Panel",
    reason: "Color Pearl White and doorStyle Raised Panel are both stored on the catalog row.",
  },
  "DL-DC": {
    ourName: "Dark Caramel",
    alias: "Dark Caramel Raised Panel",
    reason: "Color Dark Caramel and doorStyle Raised Panel are both stored on the catalog row.",
  },
  "DL-EWO": {
    ourName: "European White Oak",
    alias: "European White Oak Traditional Panel",
    reason: "Finish European White Oak and doorStyle Traditional Panel are both stored on the catalog row.",
  },
  "DL-GW": {
    ourName: "Glacier White",
    alias: "Glacier White Raised Panel",
    reason: "DL design catalog p.25 calls Glacier White \"The Perfect Transitional Raised Panel\" (shared/doorBoxBlueprint.ts). The doorStyle column itself stays blank.",
  },
};

/** Blank aliases whose current name is already what a customer should read. */
export const DL_ALIAS_UNCHANGED: Record<string, string> = {
  "DL-WS": "Already reads White Shaker (color plus Shaker). A blank alias falls back to that name.",
  "DL-VS": "The stored name is Versa Shaker and the door style is Shaker. No separate color is stored.",
  "DL-DW": "doorStyle is blank. Driftwood is only the finish name, so the style type is not invented.",
  "DL-DG": "doorStyle is blank. Dove Grey is only the finish name, so the style type is not invented.",
  "DL-CG": "doorStyle is blank. Cyber Grey is only the finish name, so the style type is not invented.",
};

export function decideDoorStyleAlias(style: CatalogDoorStyle): AliasDecision {
  const distributor = DOOR_STYLE_DISTRIBUTORS[style.distributorId];
  const before = customerDoorStyleName(style);
  const existing = (style.aliasName ?? "").replace(/\s+/g, " ").trim();
  const decision = {
    id: style.id,
    distributorId: style.distributorId,
    distributor: distributor?.label ?? `Distributor ${style.distributorId}`,
    orderCode: distributor?.orderCode ?? "",
    styleCode: style.styleCode,
    ourName: style.ourName,
  };
  if (existing) {
    return {
      ...decision,
      status: "kept",
      before,
      after: before,
      reason: "Alias is already set. A name saved in the door editor is not overwritten.",
    };
  }
  const fill = style.distributorId === DL_DISTRIBUTOR_ID ? DL_ALIAS_FILLS[style.styleCode] : undefined;
  if (fill && fill.ourName === style.ourName) {
    return {
      ...decision,
      status: "renamed",
      before,
      after: fill.alias,
      reason: fill.reason,
    };
  }
  return {
    ...decision,
    status: "unchanged",
    before,
    after: before,
    reason: DL_ALIAS_UNCHANGED[style.styleCode]
      ?? "No alias is stored, and the catalog does not have both a color and a style to build a different name.",
  };
}

/** The alias a customer will see after the un-run SQL, without writing it. */
export function aliasAfterPlan(style: CatalogDoorStyle): string | null {
  const decision = decideDoorStyleAlias(style);
  if (decision.status !== "renamed") return style.aliasName;
  return decision.after;
}
