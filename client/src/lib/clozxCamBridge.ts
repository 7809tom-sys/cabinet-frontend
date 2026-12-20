/**
 * Quest Engineering CABnX/CLOzX 2025 catalog p. 242 — Cam & Bridge Corner Color Options.
 * CLOzX joins two standard straight 3/4" shelves at a 90° interior corner with an extruded
 * H-channel Bridge, color-matched with the cam hardware from this table.
 *
 * The 2025 refresh PDF publishes the color chart and does not publish a Bridge unit price.
 */
import { clozxCanonicalFinish, clozxColor, clozxFinishHex } from "./clozxCatalog";

export const CLOZX_CAM_BRIDGE_SOURCE = "Quest Engineering CABnX/CLOzX 2025 catalog p. 242 Cam & Bridge Corner Color Options";
export const CLOZX_BRIDGE_PRICE_NOTE = "Included/placeholder · $0 · Confirm with Quest dealer quote · no published unit price in the 2025 refresh PDF";
export const CLOZX_BRIDGE_DEPTH_IN = 14;

export type ClozxCamColor = "White" | "Almond" | "Lt. Silver" | "Dk Silver" | "Brown" | "Black";
export type ClozxBridgeColor = "White" | "Lt. Silver" | "Gray" | "Almond" | "Brown" | "Black" | "Dark Silver";

export type ClozxCamBridgeMatch = {
  finish: string;
  camColor: ClozxCamColor;
  bridgeColor: ClozxBridgeColor;
  source: "p242" | "fallback";
  catalogPage: 242;
};

/** Official p. 242 rows. Catalog spelling is Armory; the printed chart also reads Amory. */
export const CLOZX_CAM_BRIDGE_P242: Record<string, { camColor: ClozxCamColor; bridgeColor: ClozxBridgeColor }> = {
  "White Velvet": { camColor: "White", bridgeColor: "White" },
  Cloud: { camColor: "Almond", bridgeColor: "Lt. Silver" },
  "Grey Velvet": { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Greywash: { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Armory: { camColor: "Dk Silver", bridgeColor: "Gray" },
  Amory: { camColor: "Dk Silver", bridgeColor: "Gray" },
  Grappa: { camColor: "White", bridgeColor: "White" },
  "Natural Feel": { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Bayshore: { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Cavern: { camColor: "Dk Silver", bridgeColor: "Gray" },
  "Cream City": { camColor: "Almond", bridgeColor: "Almond" },
  Everyday: { camColor: "Brown", bridgeColor: "Brown" },
  Boardwalk: { camColor: "Brown", bridgeColor: "Brown" },
  Forever: { camColor: "Brown", bridgeColor: "Brown" },
  Resonance: { camColor: "Brown", bridgeColor: "Brown" },
  Hardy: { camColor: "Brown", bridgeColor: "Black" },
  Penny: { camColor: "Brown", bridgeColor: "Brown" },
  Milano: { camColor: "Brown", bridgeColor: "Brown" },
  Nero: { camColor: "Black", bridgeColor: "Black" },
  Concrete: { camColor: "Lt. Silver", bridgeColor: "Gray" },
  "Dark Concrete": { camColor: "Dk Silver", bridgeColor: "Black" },
  "Light Hide": { camColor: "Lt. Silver", bridgeColor: "Dark Silver" },
  Bone: { camColor: "White", bridgeColor: "White" },
  Cashmere: { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Fleece: { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Napery: { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Graphite: { camColor: "Dk Silver", bridgeColor: "Gray" },
  Vacant: { camColor: "Black", bridgeColor: "Black" },
  Navy: { camColor: "Black", bridgeColor: "Black" },
  Sandestin: { camColor: "Lt. Silver", bridgeColor: "Gray" },
  Lure: { camColor: "Almond", bridgeColor: "Almond" },
  "Summer Wheat": { camColor: "Almond", bridgeColor: "Almond" },
  Campari: { camColor: "Brown", bridgeColor: "Brown" },
  Torino: { camColor: "Brown", bridgeColor: "Brown" },
  Resolve: { camColor: "Black", bridgeColor: "Black" },
};

export const CLOZX_P242_FINISHES = [
  "White Velvet", "Cloud", "Grey Velvet", "Greywash", "Armory", "Grappa", "Natural Feel", "Bayshore",
  "Cavern", "Cream City", "Everyday", "Boardwalk", "Forever", "Resonance", "Hardy", "Penny", "Milano",
  "Nero", "Concrete", "Dark Concrete", "Light Hide", "Bone", "Cashmere", "Fleece", "Napery", "Graphite",
  "Vacant", "Navy", "Sandestin", "Lure", "Summer Wheat", "Campari", "Torino", "Resolve",
] as const;

export const CLOZX_BRIDGE_COLORS: ClozxBridgeColor[] = ["White", "Lt. Silver", "Gray", "Almond", "Brown", "Black", "Dark Silver"];

export const CLOZX_BRIDGE_COLOR_HEX: Record<ClozxBridgeColor, string> = {
  White: "#f4f4f2",
  "Lt. Silver": "#c5c9cd",
  Gray: "#8b8e91",
  Almond: "#d8cbb0",
  Brown: "#6b4a32",
  Black: "#1c1c1c",
  "Dark Silver": "#5f656b",
};

const BRIDGE_SKU_SLUG: Record<ClozxBridgeColor, string> = {
  White: "WHITE",
  "Lt. Silver": "LT-SILVER",
  Gray: "GRAY",
  Almond: "ALMOND",
  Brown: "BROWN",
  Black: "BLACK",
  "Dark Silver": "DARK-SILVER",
};

export const clozxBridgeSku = (bridgeColor: ClozxBridgeColor, depthIn = CLOZX_BRIDGE_DEPTH_IN) =>
  `CLOZX-BRIDGE-H-${depthIn}-${BRIDGE_SKU_SLUG[bridgeColor]}`;

const normalizeFinishKey = (finish: string) => finish.trim().replace(/\s+/g, " ");

function lookupP242(finish: string) {
  const key = normalizeFinishKey(finish);
  if (CLOZX_CAM_BRIDGE_P242[key]) return CLOZX_CAM_BRIDGE_P242[key];
  const compact = key.replace(/\s+/g, "").toLowerCase();
  const found = Object.entries(CLOZX_CAM_BRIDGE_P242).find(([name]) => name.replace(/\s+/g, "").toLowerCase() === compact);
  return found?.[1];
}

/** Sensible fallback when a Studio finish is a catalog variant that p. 242 does not name. */
function fallbackFromFinish(finish: string): { camColor: ClozxCamColor; bridgeColor: ClozxBridgeColor } {
  const hex = clozxFinishHex(finish).replace("#", "");
  const r = Number.parseInt(hex.slice(0, 2), 16) || 0;
  const g = Number.parseInt(hex.slice(2, 4), 16) || 0;
  const b = Number.parseInt(hex.slice(4, 6), 16) || 0;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const warmth = (r - b) / 255;
  const color = clozxColor(finish);
  if (luminance >= 0.86) return { camColor: "White", bridgeColor: "White" };
  if (luminance <= 0.18) return { camColor: "Black", bridgeColor: "Black" };
  if (color?.kind === "woodgrain" || warmth > 0.12) {
    if (luminance < 0.38) return { camColor: "Brown", bridgeColor: "Black" };
    return { camColor: "Brown", bridgeColor: "Brown" };
  }
  if (warmth > 0.04 && luminance > 0.55) return { camColor: "Almond", bridgeColor: "Almond" };
  if (luminance < 0.42) return { camColor: "Dk Silver", bridgeColor: "Gray" };
  return { camColor: "Lt. Silver", bridgeColor: "Gray" };
}

export function clozxCamBridgeForFinish(finish: string): ClozxCamBridgeMatch {
  const canonical = clozxCanonicalFinish(finish) ?? normalizeFinishKey(finish);
  const exact = lookupP242(finish) ?? lookupP242(canonical);
  if (exact) {
    return { finish: canonical, camColor: exact.camColor, bridgeColor: exact.bridgeColor, source: "p242", catalogPage: 242 };
  }
  const fallback = fallbackFromFinish(canonical);
  return { finish: canonical, ...fallback, source: "fallback", catalogPage: 242 };
}

export function clozxBridgeColorHex(bridgeColor: ClozxBridgeColor): string {
  return CLOZX_BRIDGE_COLOR_HEX[bridgeColor];
}
