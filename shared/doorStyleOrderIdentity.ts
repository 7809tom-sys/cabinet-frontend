import { buildPoSku } from "./poSku";

/**
 * Customer-facing door name. Same rule as client `styleDisplayName`:
 * alias, then internal name, then the style code. A trailing distributor
 * tag such as "(Ashford)" is presentation only.
 *
 * This string is never the order identifier. Orders use `orderNomenclatureSku`.
 */
export function customerDoorStyleName(style: {
  aliasName?: string | null;
  ourName?: string | null;
  styleCode?: string | null;
}): string {
  const raw = style.aliasName || style.ourName || style.styleCode || "";
  return raw.replace(/\s+\([^)]*\)\s*$/, "").trim() || style.styleCode || "";
}

/**
 * SKU stored on an order before the admin page collapses a repeated token.
 * Matches the backend order enrichment:
 * `{distributorCode}-{styleCode}-{model}` lowercased.
 * The alias and the internal name are not parameters.
 */
export function storedOrderPoSku(
  distributorCode: string,
  styleCode: string,
  modelNumber: string,
): string {
  return `${distributorCode.toLowerCase()}-${styleCode.toLowerCase()}-${modelNumber.toLowerCase()}`;
}

/**
 * Order identifier the distributor receives: distributor abbreviation, door
 * style code, and model number. `aliasName` and `ourName` are accepted so a
 * caller can pass a whole door-style record, and they are ignored.
 */
export function orderNomenclatureSku(input: {
  distributorCode: string | null | undefined;
  styleCode: string | null | undefined;
  modelNumber: string | null | undefined;
  aliasName?: string | null;
  ourName?: string | null;
}): string {
  return buildPoSku(input.distributorCode, input.styleCode, input.modelNumber);
}

/** Cart line identity. The customer label is not part of the key. */
export function cartCabinetIdentity(item: {
  masterCode: string;
  styleId: number;
  styleLabel?: string | null;
}): string {
  return `${item.masterCode}::${item.styleId}`;
}
