import { isFrameFreeGrainTexture } from "./doorFrontFinish";

/** Skyline / Milestone line sold as Preston. See shared/shakerDoorBlueprint.ts. */
export const PRESTON_DISTRIBUTOR_ID = 180001;

export function isPrestonDistributor(input: {
  distributorId?: number | null;
  distributorName?: string | null;
}): boolean {
  if (input.distributorId === PRESTON_DISTRIBUTOR_ID) return true;
  return /\bpreston\b/i.test(input.distributorName ?? "");
}

/**
 * A Preston door photograph already contains the finish color, the wood grain,
 * and the door profile (including a top rail when the sample has one).
 * The compare pane and the 3D cabinet fronts draw that photograph as the door.
 * Grain tiles, DLC studio crops, and every other vendor stay on their own path.
 */
export function prestonDoorFrontCopiesSample(input: {
  distributorId?: number | null;
  distributorName?: string | null;
  samplePhotoUrl?: string | null;
}): boolean {
  if (!isPrestonDistributor(input)) return false;
  const url = (input.samplePhotoUrl ?? "").trim();
  if (!url) return false;
  if (url.startsWith("blob:")) return false;
  if (isFrameFreeGrainTexture(url)) return false;
  if (/\/dlc-fr2[26]\//i.test(url)) return false;
  if (/rustic_hickory_vertical_grain/i.test(url)) return false;
  return true;
}

/**
 * Drawer-over-door sample photographs. Measured across the audited catalog,
 * the reveal sits between about 21% and 27% of the image height. A door crop
 * at 25.5% still left the drawer rail on Haven Harbor, Oxford Cashmere,
 * Slim Cava SCM, European White Oak, and the high-gloss Milestone samples,
 * so the door is everything below 28% and the drawer band ends above 20%.
 */
export const PRESTON_COMPOSITE_SWATCH_DOOR_TOP = 0.28;
/** The drawer band of the same photo ends above the earliest reveal (21%). */
export const PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM = 0.2;

/**
 * Skyline Milestone files whose photograph is a drawer front over a door.
 * The folder also holds door-only glass samples (Crystal Glass 390027 and
 * Midnight Glass 390028). Those style ids are absent here, so a folder match
 * cannot crop a single glass door.
 */
const MILESTONE_COMPOSITE_STYLE =
  /\/door-samples\/milestone\/3900(?:0[1-9]|1[0-4]|1[6-9]|2[0-6])_/i;

/**
 * Every other audited drawer-over-door photograph, keyed by the stable file
 * token in its catalog, accepted-face, thumbnail, or CDN URL. Door-only photos
 * and separate drawer photos are not listed. A new upload is covered when it
 * keeps the same token; a Milestone re-upload is covered by the style id above.
 */
export const COMPOSITE_SWATCH_FILE_TOKENS: readonly string[] = [
  // Preston copies stored outside the Milestone folder.
  "1785510786737_10279_c89fe895", // Treasure Chest / Aurum Vault 390009
  "aspen-charcoal-ac-door-reference", // Aspen Charcoal / Carbon Frost 390012 accepted face
  "390003-thumbnail_4ef5bcb0", // Navy Blue catalog thumbnail
  "1784687798236_1000002585", // Matte Ivory catalog thumbnail
  // Ashford Classic Cream: the accepted 3D face is the drawer-over-door photo.
  "1786710006445_11201_93d61e10",
  // Madison catalog thumbnails that are drawer-over-door photos. The door
  // samples themselves are separate door-only files and are not listed.
  "1789937682528_watermarked_img_1986564652958852718", // Oxford Cashmere
  "1796171421865_uscd_haven_sage_door", // Haven Sage thumbnail
  "1789888557746_harbor_door_0d168e09", // Haven Harbor thumbnail
  "1784681392824_Casselberry_Saddle", // Casselberry Saddle thumbnail
  // Frameless catalog swatches that show a drawer band over a slab.
  "TWP_2f0bf5fe",
  "TGW_832184e9",
  "TDW_1afbd203",
  "1794784774177_images__3__877103c2", // Palermo PGW thumbnail
  "aef-syncron-ssj-clean-swatch",
  "aef-syncron-ssn-clean-swatch",
  "aef-syncron-ssl-clean-swatch",
  // Slim Cava clean swatches are drawer-over-door photographs too. The separate
  // SCM door and drawer files do not use these tokens, so they stay whole.
  "aef-syncron-scm-clean-swatch",
  "aef-syncron-scz-clean-swatch",
  // Line DL supplier photographs. Every current DL sample is drawer-over-door.
  "036bd4_90049ee3006a4f14a297b76cfe211385", // White Shaker
  "036bd4_b53a6ff0e8c54384823f5c617acbe921", // Slim Shaker Alabaster
  "036bd4_464438d9cdcb4c43987f5837e14e1159", // Versa Shaker
  "036bd4_3fc9c355e975457086694b61d2007631", // Pearl White
  "036bd4_dace97097f16498cb3060363b9da35ab", // Glacier White
  "036bd4_c92d989e97b0433baa1b8c2578026de6", // European White Oak
  "036bd4_5f4c6789cab54564b781feac9d7ab224", // Driftwood
  "036bd4_45048b6e533448d7a6754e900444ccc2", // Dove Grey
  "036bd4_f5976823f3dd46f3b5aa09906768268c", // Dark Caramel
  "036bd4_cc5c724139c24be6b5d338d00fea97d1", // Cyber Grey
  "036bd4_b67e74ffa0364c189b61c66decede0d8", // Slim Shaker Ebony
];

export function isPrestonCompositeSwatch(url: string | null | undefined): boolean {
  const value = url ?? "";
  if (!value) return false;
  if (MILESTONE_COMPOSITE_STYLE.test(value)) return true;
  return COMPOSITE_SWATCH_FILE_TOKENS.some((token) => value.includes(token));
}

type CompositeFaceWindow = {
  offsetX: number;
  offsetY: number;
  repeatX: number;
  repeatY: number;
};

/** Photo rectangle. x and y are fractions of the image, y measured from the top. */
type PhotoBand = { x0: number; x1: number; y0: number; y1: number };

function textureWindow(band: PhotoBand): CompositeFaceWindow {
  return {
    offsetX: band.x0,
    offsetY: 1 - band.y1,
    repeatX: band.x1 - band.x0,
    repeatY: band.y1 - band.y0,
  };
}

const DEFAULT_COMPOSITE_DOOR_BAND: PhotoBand = {
  x0: 0,
  x1: 1,
  y0: PRESTON_COMPOSITE_SWATCH_DOOR_TOP,
  y1: 1,
};
const DEFAULT_COMPOSITE_DRAWER_BAND: PhotoBand = {
  x0: 0,
  x1: 1,
  y0: 0.01,
  y1: PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM,
};

/**
 * Audited photographs whose door or drawer is not the default full-width band.
 * Syncron SCZ is a framed drawer-over-door beside a second partial door, so a
 * vertical crop alone still paints that side strip. Torino TWP, TGW, and TDW
 * catalog cards put a caption under the door and white margins beside it.
 * Palermo PGW's reveal sits lower than the other composites, so its door
 * starts at 29% rather than the default 28%.
 */
const COMPOSITE_LAYOUT_BANDS: readonly { token: string; door: PhotoBand; drawer: PhotoBand }[] = [
  {
    token: "aef-syncron-scz-clean-swatch",
    door: { x0: 0, x1: 0.79, y0: PRESTON_COMPOSITE_SWATCH_DOOR_TOP, y1: 1 },
    drawer: { x0: 0, x1: 0.79, y0: 0.02, y1: PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM },
  },
  {
    token: "TWP_2f0bf5fe",
    door: { x0: 0.07, x1: 0.9, y0: PRESTON_COMPOSITE_SWATCH_DOOR_TOP, y1: 0.833 },
    drawer: { x0: 0.07, x1: 0.9, y0: 0.06, y1: PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM },
  },
  {
    token: "TGW_832184e9",
    door: { x0: 0.06, x1: 0.89, y0: PRESTON_COMPOSITE_SWATCH_DOOR_TOP, y1: 0.833 },
    drawer: { x0: 0.06, x1: 0.89, y0: 0.06, y1: PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM },
  },
  {
    token: "TDW_1afbd203",
    door: { x0: 0.05, x1: 0.88, y0: PRESTON_COMPOSITE_SWATCH_DOOR_TOP, y1: 0.833 },
    drawer: { x0: 0.05, x1: 0.88, y0: 0.06, y1: PRESTON_COMPOSITE_SWATCH_DRAWER_BOTTOM },
  },
  {
    token: "1794784774177_images__3__877103c2",
    door: { x0: 0, x1: 1, y0: 0.29, y1: 1 },
    drawer: DEFAULT_COMPOSITE_DRAWER_BAND,
  },
];

function compositeLayoutBand(url: string, face: "door" | "drawer"): PhotoBand {
  const layout = COMPOSITE_LAYOUT_BANDS.find((entry) => url.includes(entry.token));
  if (layout) return layout[face];
  return face === "drawer" ? DEFAULT_COMPOSITE_DRAWER_BAND : DEFAULT_COMPOSITE_DOOR_BAND;
}

/**
 * Texture window (three.js UV, flipY on) for one face of a drawer-over-door
 * sample. Door faces take only the door band and drawer faces only the drawer
 * band, so a wall door, an oven's top doors or a base door never show the
 * sample's drawer. Any other photo returns null and keeps the whole picture,
 * because it already is a single door or a single drawer front.
 */
export function prestonCompositeSwatchWindow(
  url: string | null | undefined,
  face: "door" | "drawer",
): CompositeFaceWindow | null {
  if (!isPrestonCompositeSwatch(url)) return null;
  return textureWindow(compositeLayoutBand(url ?? "", face));
}
