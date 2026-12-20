/**
 * Quest Engineering CLOzX closet catalog for Closet Studio.
 * Construction, dimensions, mounting, door styles, and color codes come from the
 * 2025 Quest catalog PDF and CLOzX install sheet. Prices are placeholder /
 * estimated reference figures only — not official Quest dealer prices.
 */
import catalog from "./clozx-catalog.json";

export const CLOZX_CATALOG = catalog;
export const CLOZX_PRICE_STATUS = catalog.pricing.status;
export const CLOZX_PRICE_LABEL = catalog.pricing.label;
export const CLOZX_STANDARD_DEPTH_IN = catalog.dimensions.standardPartitionDepthIn;
export const CLOZX_TOE_KICK_HEIGHT_IN = catalog.mounting.wallTrackFloor.toeKickHeightIn;
export const CLOZX_TOE_KICK_DEPTH_IN = catalog.mounting.wallTrackFloor.toeKickDepthIn;
export const CLOZX_HANG_RAIL_BELOW_TOP_IN = catalog.mounting.wallTrackHanging.hangRailBottomBelowTopIn;
export const CLOZX_CLEAT_WIDTH_IN = catalog.mounting.wallCleat.cleatWidthIn;
export const CLOZX_P86_HEIGHT_IN = 86.4375;
export const CLOZX_P96_HEIGHT_IN = 95.25;
export const CLOZX_DEFAULT_FINISH = "White Velvet";
export const CLOZX_HARDWARE_FINISH = "Matte Nickel";
export const CLOZX_DRAWER_BOX = catalog.drawerBox;
export const CLOZX_PULLS = catalog.pulls;
export const CLOZX_PULL_DRILLING_NOTE = catalog.pulls.drillingNote;
export type ClozxPullStyle = (typeof catalog.pulls.styles)[number]["id"];

export type ClozxFinishName = (typeof catalog.colors)[number]["name"];
export type ClozxDoorStyleId = (typeof catalog.doorStyles)[number]["id"];
export type ClozxHardwareFinish = (typeof catalog.hardwareFinishes)[number]["name"];
export type ClozxPriceGroup = "0" | "1" | "3" | "5" | "6" | "6.1" | "aluminum";

export interface ClozxProduct {
  sku: string;
  description: string;
  finish: string;
  category: string;
  listEachUsd: number;
  listPackUsd: number;
  packQty: number;
  sourceRow: number;
  lengthIn: number | null;
  thicknessIn: number | null;
  depthIn: number | null;
  placeable: boolean;
  shape: "panel" | "shelf" | null;
  placement: "wall" | "floor" | null;
  widthIn: number | null;
  heightIn: number | null;
  priceGroup: string;
  pricingStatus: typeof CLOZX_PRICE_STATUS;
  colorCode?: string;
}

export type ClozxPublicReference = Pick<ClozxProduct,
  "sku" | "description" | "finish" | "category" | "listEachUsd" | "listPackUsd" | "packQty" |
  "lengthIn" | "thicknessIn" | "depthIn" | "widthIn" | "heightIn" | "placeable" | "priceGroup" | "pricingStatus">;

const WIDTHS = catalog.dimensions.planningBayWidthsIn;
const HEIGHTS = catalog.dimensions.partitions.map((part) => part.heightIn);
const GROUP_PRICE = catalog.pricing.byPriceGroup as Record<string, { partitionP86Usd: number; shelf24Usd: number; drawer24Usd: number }>;

export const CLOZX_FINISHES: ClozxFinishName[] = catalog.colors.map((color) => color.name);
export const CLOZX_COLOR_BY_NAME = Object.fromEntries(catalog.colors.map((color) => [color.name, color])) as Record<string, (typeof catalog.colors)[number]>;

const LEGACY_FINISH_MAP: Record<string, ClozxFinishName> = {
  "Glacier White": "White Velvet",
  "Slate Rift": "Grey Velvet",
  "Spiced Mahogany": "Boardwalk",
};

export function clozxCanonicalFinish(finish: string): ClozxFinishName | null {
  if (CLOZX_FINISHES.includes(finish as ClozxFinishName)) return finish as ClozxFinishName;
  return LEGACY_FINISH_MAP[finish] ?? null;
}

export function clozxColor(finish: string) {
  const name = clozxCanonicalFinish(finish) ?? CLOZX_DEFAULT_FINISH;
  return CLOZX_COLOR_BY_NAME[name];
}

export function clozxFinishHex(finish: string): string {
  return clozxColor(finish)?.hex ?? "#d4cfc7";
}

export function clozxFinishSwatchSrc(finish: string): string {
  return clozxColor(finish)?.swatchSrc ?? "/clozx/swatches/sm10.webp";
}

export function clozxPriceGroupForFinish(finish: string, doorStyle: string = "quest-pure"): ClozxPriceGroup {
  if (doorStyle.startsWith("aluminum")) return "aluminum";
  if (doorStyle === "quest-profile") return "6";
  if (doorStyle === "quest-profile-slim") return "6.1";
  const color = clozxColor(finish);
  const group = color?.priceGroups.find((entry) => entry !== "6" && entry !== "6.1") ?? color?.priceGroups[0] ?? "1";
  return group as ClozxPriceGroup;
}

function moneyFor(group: string, kind: "partition" | "shelf" | "drawer" | "hardware" | "accessory", widthIn = 24, heightIn = CLOZX_P86_HEIGHT_IN) {
  const row = GROUP_PRICE[group] ?? GROUP_PRICE["1"];
  if (kind === "partition") return Math.round(row.partitionP86Usd * (heightIn / CLOZX_P86_HEIGHT_IN) * 100) / 100;
  if (kind === "shelf") return Math.round(row.shelf24Usd * (widthIn / 24) * 100) / 100;
  if (kind === "drawer") return Math.round(row.drawer24Usd * (widthIn / 24) * 100) / 100;
  if (kind === "hardware") return 8;
  return 18;
}

function part(partial: Omit<ClozxProduct, "listPackUsd" | "packQty" | "sourceRow" | "pricingStatus" | "placeable" | "shape" | "placement" | "lengthIn" | "thicknessIn"> & Partial<ClozxProduct>): ClozxProduct {
  return {
    listPackUsd: partial.listEachUsd,
    packQty: 1,
    sourceRow: 0,
    pricingStatus: CLOZX_PRICE_STATUS,
    placeable: partial.placeable ?? true,
    shape: partial.shape ?? null,
    placement: partial.placement ?? null,
    lengthIn: partial.lengthIn ?? partial.widthIn ?? null,
    thicknessIn: partial.thicknessIn ?? 0.75,
    ...partial,
  };
}

function buildParts(): ClozxProduct[] {
  const parts: ClozxProduct[] = [];
  for (const color of catalog.colors) {
    const group = clozxPriceGroupForFinish(color.name);
    for (const heightIn of HEIGHTS) {
      for (const mount of [
        { category: "Panels (Hang)", suffix: "HANG", placement: "wall" as const },
        { category: "Panels (Floor)", suffix: "FLOOR", placement: "floor" as const },
        { category: "Panels (Cleat)", suffix: "CLEAT", placement: "floor" as const },
      ]) {
        for (const role of ["Left End", "Center Upright", "Right End"] as const) {
          parts.push(part({
            sku: `CLOZX-${mount.suffix}-${role.replace(" ", "").toUpperCase()}-${Math.round(heightIn * 1000)}-${color.code}`,
            description: `${role} ${heightIn}"`,
            finish: color.name,
            category: mount.category,
            listEachUsd: moneyFor(group, "partition", 14, heightIn),
            depthIn: CLOZX_STANDARD_DEPTH_IN,
            widthIn: 0.75,
            heightIn,
            priceGroup: group,
            colorCode: color.code,
            shape: "panel",
            placement: mount.placement,
          }));
        }
      }
    }
    for (const widthIn of WIDTHS) {
      parts.push(part({
        sku: `CLOZX-SHELF-FIX-${widthIn}-${color.code}`,
        description: `${widthIn}" Fixed Shelf`,
        finish: color.name, category: "Shelves", listEachUsd: moneyFor(group, "shelf", widthIn),
        depthIn: CLOZX_STANDARD_DEPTH_IN, widthIn, heightIn: 0.75, priceGroup: group, colorCode: color.code, shape: "shelf", placement: "wall",
      }));
      parts.push(part({
        sku: `CLOZX-SHELF-ADJ-${widthIn}-${color.code}`,
        description: `${widthIn}" Adj Shelf`,
        finish: color.name, category: "Shelves", listEachUsd: moneyFor(group, "shelf", widthIn) - 1,
        depthIn: CLOZX_STANDARD_DEPTH_IN, widthIn, heightIn: 0.75, priceGroup: group, colorCode: color.code, shape: "shelf", placement: "wall",
      }));
      parts.push(part({
        sku: `CLOZX-CLEAT-${widthIn}-${color.code}`,
        description: `${widthIn}" Cleat`,
        finish: color.name, category: "Cleats", listEachUsd: moneyFor(group, "hardware"),
        depthIn: 0.75, widthIn, heightIn: CLOZX_CLEAT_WIDTH_IN, priceGroup: group, colorCode: color.code, placeable: false,
      }));
      parts.push(part({
        sku: `CLOZX-TOE-${widthIn}-${color.code}`,
        description: `${widthIn}" Toe Kick`,
        finish: color.name, category: "Toe Kicks", listEachUsd: moneyFor(group, "hardware"),
        depthIn: CLOZX_TOE_KICK_DEPTH_IN, widthIn, heightIn: CLOZX_TOE_KICK_HEIGHT_IN, priceGroup: group, colorCode: color.code, placeable: false,
      }));
      if (widthIn >= 12 && widthIn <= 30) {
        parts.push(part({
          sku: `CLOZX-DRAWER-${widthIn}-${color.code}`,
          description: `${widthIn}" Small Drawer w/SC slides`,
          finish: color.name, category: "Drawer Boxes", listEachUsd: moneyFor(group, "drawer", widthIn),
          depthIn: CLOZX_STANDARD_DEPTH_IN, widthIn, heightIn: 6, priceGroup: group, colorCode: color.code, placeable: false,
        }));
        parts.push(part({
          sku: `CLOZX-DRAWER-FRONT-${widthIn}-${color.code}`,
          description: `${widthIn}" Small Slab Drawer Front`,
          finish: color.name, category: "Drawer Fronts", listEachUsd: moneyFor(group, "drawer", widthIn) * 0.35,
          depthIn: 0.75, widthIn, heightIn: 6, priceGroup: group, colorCode: color.code, placeable: false,
        }));
        parts.push(part({
          sku: `CLOZX-SHOE-${widthIn}-${color.code}`,
          description: `${widthIn}" Shoe Shelf`,
          finish: color.name, category: "Accessories", listEachUsd: moneyFor(group, "shelf", widthIn),
          depthIn: CLOZX_STANDARD_DEPTH_IN, widthIn, heightIn: 0.75, priceGroup: group, colorCode: color.code, placeable: false,
        }));
      }
    }
  }
  for (const finish of catalog.hardwareFinishes) {
    for (const style of catalog.pulls.styles) {
      if (style.id === "handleless") continue;
      parts.push(part({
        sku: clozxPullSku(finish.name, style.id),
        description: `${style.name} · ${finish.name} · placeholder SKU pending Quest dealer catalog`,
        finish: finish.name, category: "Hardware", listEachUsd: 8, depthIn: 1, widthIn: 4, heightIn: 1,
        priceGroup: "hardware", placeable: false,
      }));
    }
  }
  parts.push(part({
    sku: "CLOZX-ROD-8FT", description: "8' Rod", finish: CLOZX_HARDWARE_FINISH, category: "Accessories",
    listEachUsd: 18, depthIn: 1, widthIn: 96, heightIn: 1, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-ROD-CUP-10", description: "Rod Cup (10 Each)", finish: CLOZX_HARDWARE_FINISH, category: "Accessories",
    listEachUsd: 1.2, listPackUsd: 12, packQty: 10, depthIn: 1, widthIn: 1, heightIn: 1, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-WALL-TRACK", description: "Wall hang rail", finish: "Aluminum", category: "Hardware",
    listEachUsd: 28, depthIn: 1, widthIn: 96, heightIn: 2, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-WALL-TRACK-CAP", description: "Wall track cover cap", finish: "Aluminum", category: "Hardware",
    listEachUsd: 12, depthIn: 1, widthIn: 96, heightIn: 1, priceGroup: "hardware", placeable: false,
  }));
  const dealerQuote = "Confirm with Quest dealer quote";
  parts.push(part({
    sku: "CLOZX-PANEL-HANGER-L", description: `Left panel hanger · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 1, widthIn: 1, heightIn: 2, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-PANEL-HANGER-R", description: `Right panel hanger · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 1, widthIn: 1, heightIn: 2, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-EURO-SCREW-5MM", description: `5mm Euro-screw · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 0.2, widthIn: 0.2, heightIn: 0.5, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-CONNECTOR-DOWEL", description: `Connector dowel · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 0.3, widthIn: 0.3, heightIn: 1, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-SHELF-PIN-5MM", description: `5mm nickel shelf pin · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 0.2, widthIn: 0.2, heightIn: 0.4, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-ROD-FLANGE-CLOSED", description: `Closed clothes-rod flange · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 0.5, widthIn: 1.5, heightIn: 1.5, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-ROD-FLANGE-OPEN", description: `Open clothes-rod flange · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 0.5, widthIn: 1.5, heightIn: 1.5, priceGroup: "hardware", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-TOE-KICK-CLEAT", description: `Toe kick cleat · ${dealerQuote}`, finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 0.75, widthIn: 96, heightIn: 3.75, priceGroup: "hardware", placeable: false,
  }));
  for (const [slug, finish] of [
    ["WHITE", "White"], ["ALMOND", "Almond"], ["LT-SILVER", "Lt. Silver"], ["DK-SILVER", "Dk Silver"],
    ["BROWN", "Brown"], ["BLACK", "Black"],
  ] as const) {
    parts.push(part({
      sku: `CLOZX-CAM-LOCK-${slug}`,
      description: `RTA cam lock · ${finish} · ${dealerQuote}`,
      finish, category: "Hardware",
      listEachUsd: 0, depthIn: 0.6, widthIn: 0.6, heightIn: 0.5, priceGroup: "hardware", placeable: false,
    }));
  }
  for (const [slug, finish] of [
    ["WHITE", "White"], ["LT-SILVER", "Lt. Silver"], ["GRAY", "Gray"], ["ALMOND", "Almond"],
    ["BROWN", "Brown"], ["BLACK", "Black"], ["DARK-SILVER", "Dark Silver"],
  ] as const) {
    parts.push(part({
      sku: `CLOZX-BRIDGE-H-14-${slug}`,
      description: `14" H-channel Corner Bridge · ${finish} · Confirm with Quest dealer quote`,
      finish, category: "Hardware",
      listEachUsd: 0, depthIn: CLOZX_STANDARD_DEPTH_IN, widthIn: 1.15, heightIn: 1.05,
      priceGroup: "hardware", placeable: false,
    }));
  }
  for (const [height, widths] of [[6, [18, 24, 30]], [11, [18, 24, 30]], [17, [18, 24, 30]]] as const) {
    for (const width of widths) {
      parts.push(part({
        sku: `CLOZX-BASKET-${height}-${width}`,
        description: `${height} in. x ${width} in. Basket`,
        finish: CLOZX_HARDWARE_FINISH, category: "Accessories",
        listEachUsd: 42 + height + width, depthIn: CLOZX_STANDARD_DEPTH_IN, widthIn: width, heightIn: height,
        priceGroup: "hardware", placeable: false,
      }));
    }
  }
  parts.push(part({
    sku: "CLOZX-DOOR-PURE", description: '24" Slab Door', finish: CLOZX_DEFAULT_FINISH, category: "Doors",
    listEachUsd: 64, depthIn: 0.75, widthIn: 24, heightIn: 30, priceGroup: "1", placeable: false,
  }));
  parts.push(part({
    sku: "CLOZX-HINGE-110-SC", description: "110° 6-way concealed soft-close hinge", finish: CLOZX_HARDWARE_FINISH, category: "Hardware",
    listEachUsd: 0, depthIn: 0.5, widthIn: 2.4, heightIn: 2.4, priceGroup: "hardware", placeable: false,
  }));
  return parts;
}

export const CLOZX_PARTS: ClozxProduct[] = buildParts();
const bySku = new Map(CLOZX_PARTS.map((item) => [item.sku, item]));

export function clozxProduct(sku: string): ClozxProduct | undefined {
  return bySku.get(sku);
}

export function clozxPublicReferenceCatalog(): ClozxPublicReference[] {
  return CLOZX_PARTS.map(({ sku, description, finish, category, listEachUsd, listPackUsd, packQty, lengthIn, thicknessIn, depthIn, widthIn, heightIn, placeable, priceGroup, pricingStatus }) => ({
    sku, description, finish, category, listEachUsd, listPackUsd, packQty, lengthIn, thicknessIn, depthIn, widthIn, heightIn, placeable, priceGroup, pricingStatus,
  })).sort((a, b) => a.category.localeCompare(b.category) || a.description.localeCompare(b.description) || a.finish.localeCompare(b.finish) || a.sku.localeCompare(b.sku));
}

export function clozxPullSku(finish: string, style: ClozxPullStyle): string {
  const token = finish.replace(/\s+/g, "-").toUpperCase();
  return `CLOZX-PLAN-PULL-${style.toUpperCase()}-${token}`;
}

export const CLOZX_BASKET_SKUS = [
  { sku: "CLOZX-BASKET-6-18", nominalHeightIn: 6 as const, nominalWidthIn: 18 as const },
  { sku: "CLOZX-BASKET-6-24", nominalHeightIn: 6 as const, nominalWidthIn: 24 as const },
  { sku: "CLOZX-BASKET-6-30", nominalHeightIn: 6 as const, nominalWidthIn: 30 as const },
  { sku: "CLOZX-BASKET-11-18", nominalHeightIn: 11 as const, nominalWidthIn: 18 as const },
  { sku: "CLOZX-BASKET-11-24", nominalHeightIn: 11 as const, nominalWidthIn: 24 as const },
  { sku: "CLOZX-BASKET-11-30", nominalHeightIn: 11 as const, nominalWidthIn: 30 as const },
  { sku: "CLOZX-BASKET-17-18", nominalHeightIn: 17 as const, nominalWidthIn: 18 as const },
  { sku: "CLOZX-BASKET-17-24", nominalHeightIn: 17 as const, nominalWidthIn: 24 as const },
  { sku: "CLOZX-BASKET-17-30", nominalHeightIn: 17 as const, nominalWidthIn: 30 as const },
];

export function clozxHangRailBottomIn(panelHeightIn: number): number {
  if (Math.abs(panelHeightIn - CLOZX_P86_HEIGHT_IN) < 0.01) return 82.5;
  return Math.round((panelHeightIn - CLOZX_HANG_RAIL_BELOW_TOP_IN) * 1000) / 1000;
}

export const CLOZX_HARDWARE_PRICE_NOTE = "Included/placeholder · $0 · Confirm with Quest dealer quote · no published unit price in the 2025 refresh PDF";

export const clozxCamLockSku = (camColor: string) =>
  `CLOZX-CAM-LOCK-${camColor.replace(/\s+/g, "-").replace(/\./g, "").toUpperCase()}`;
