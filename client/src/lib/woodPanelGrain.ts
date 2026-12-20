/**
 * Flat center of a photographed door, used on the door front itself.
 * Image coordinates, origin at the top-left. About 40% of the width and 70%
 * of the height. Door fronts keep this window (the #532 look).
 */
export const WOOD_PANEL_WINDOW = { x: 0.3, y: 0.15, width: 0.4, height: 0.7 } as const;

/**
 * Frame-free center for every face that is not the door front: sides, end
 * skins, toe kicks, face-frame stiles and rails, and cropped drawer fronts.
 * About y 0.24–0.76 and x 0.35–0.65, inside the flat panel so the photo's
 * rails, bevel and stile highlights are not sampled.
 */
export const WOOD_LARGE_FACE_WINDOW = { x: 0.35, y: 0.24, width: 0.3, height: 0.52 } as const;

export type WoodSampleWindow = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

function previewUv(win: WoodSampleWindow) {
  return {
    offsetX: win.x,
    offsetY: 1 - win.y - win.height,
    repeatX: win.width,
    repeatY: win.height,
  };
}

/** Three.js UV origin is the bottom of the image when flipY is on. Door fronts. */
export function woodPanelPreviewUv() {
  return previewUv(WOOD_PANEL_WINDOW);
}

/** Same UV mapping for the tighter large-face window. */
export function largeFacePreviewUv() {
  return previewUv(WOOD_LARGE_FACE_WINDOW);
}

export function woodPanelSourceRect(imageWidth: number, imageHeight: number, win: WoodSampleWindow = WOOD_PANEL_WINDOW) {
  const width = Math.max(1, Math.round(imageWidth * win.width));
  const height = Math.max(1, Math.round(imageHeight * win.height));
  const x = Math.min(Math.round(imageWidth * win.x), Math.max(0, imageWidth - width));
  const y = Math.min(Math.round(imageHeight * win.y), Math.max(0, imageHeight - height));
  return { x, y, width, height };
}

function fraction(value: number) {
  return value - Math.floor(value);
}

/**
 * One crop of the center panel for a single piece.
 *
 * The crop's aspect matches the piece, so the grain is stretched onto that
 * piece once instead of being tiled. A long piece takes a taller (or, for a
 * rail, a longer) strip inside the same frame-free window. `salt` slides the
 * crop so neighboring doors are not the same patch. Nothing here repeats.
 */
export function woodPanelPieceCrop(
  widthIn: number,
  heightIn: number,
  grain: "vertical" | "horizontal",
  salt = 0,
  win: WoodSampleWindow = WOOD_PANEL_WINDOW,
) {
  const pieceW = Math.max(widthIn, 0.5);
  const pieceH = Math.max(heightIn, 0.5);
  // A rail turns the crop a quarter turn, so the crop itself is tall when the
  // rail is long. Image aspect is width / height.
  const aspect = grain === "horizontal" ? pieceH / pieceW : pieceW / pieceH;
  const winAspect = win.width / win.height;
  let cropW: number;
  let cropH: number;
  if (aspect >= winAspect) {
    cropW = win.width;
    cropH = win.width / aspect;
  } else {
    cropH = win.height;
    cropW = win.height * aspect;
  }
  // Leave a little of the window unused so each piece can sit on a different
  // patch. The aspect stays the piece's aspect.
  const inset = 0.84;
  cropW = Math.min(win.width, Math.max(0.05, cropW * inset));
  cropH = Math.min(win.height, Math.max(0.05, cropH * inset));
  const slackX = Math.max(0, win.width - cropW);
  const slackY = Math.max(0, win.height - cropH);
  const x = win.x + slackX * fraction(salt * 0.618033 + 0.11);
  const y = win.y + slackY * fraction(salt * 0.414214 + 0.37);
  return {
    x,
    y,
    width: cropW,
    height: cropH,
    rotation: grain === "horizontal" ? Math.PI / 2 : 0,
  };
}

/** Bottom-left UV for one clamped copy of `woodPanelPieceCrop`. Repeat never exceeds 1. */
export function woodPanelPieceUv(
  widthIn: number,
  heightIn: number,
  grain: "vertical" | "horizontal",
  salt = 0,
  win: WoodSampleWindow = WOOD_PANEL_WINDOW,
) {
  const crop = woodPanelPieceCrop(widthIn, heightIn, grain, salt, win);
  return {
    offsetX: crop.x,
    offsetY: 1 - crop.y - crop.height,
    repeatX: crop.width,
    repeatY: crop.height,
    rotation: crop.rotation,
  };
}

export function centerPanelGrainCanvas(image: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement | null {
  if (typeof document === "undefined" || image.width < 4 || image.height < 4) return null;
  const rect = woodPanelSourceRect(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = rect.width;
  canvas.height = rect.height;
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
  return canvas;
}

/**
 * The photograph is one door. Fifteen inches across the picture is the nominal
 * real width; the height follows the photo's own aspect. A large-face tile is
 * the tighter frame-free window at that same inch scale, so the grain stays
 * the size it is on the door and is never stretched to fill the board.
 * Door fronts do not use this scale.
 */
export const WOOD_PHOTO_DOOR_WIDTH_IN = 15;

export const WOOD_LARGE_FACE_ANISOTROPY = 16;

export function woodPanelSampleInches(imageWidth: number, imageHeight: number) {
  const doorWidth = WOOD_PHOTO_DOOR_WIDTH_IN;
  const doorHeight = doorWidth * (imageHeight / Math.max(1, imageWidth));
  return {
    width: doorWidth * WOOD_LARGE_FACE_WINDOW.width,
    height: doorHeight * WOOD_LARGE_FACE_WINDOW.height,
  };
}

/**
 * Flat panel of a photographed door, inside the stiles and rails.
 * The whole photograph is one real door (WOOD_PHOTO_DOOR_WIDTH_IN across),
 * so this window is that many inches of wood. Tiling it keeps knots the size
 * they are in the photo. A tighter crop stretched across the door is what
 * turned Hickory's small knots into large swirls.
 */
export const PHOTO_WOOD_WINDOW = { x: 0.16, y: 0.14, width: 0.66, height: 0.68 } as const;

/**
 * Pale, straight strips of the door photo, side by side.
 * The center of the Hickory sample is one large knot. These windows sit
 * beside it, so a door shows a few small knots and a change of tone
 * from board to board, the way a Shaker panel is glued up.
 */
export const PHOTO_WOOD_BOARDS = [
  { x: 0.175, y: 0.19, width: 0.155, height: 0.6 },
  { x: 0.62, y: 0.19, width: 0.16, height: 0.6 },
  { x: 0.21, y: 0.22, width: 0.14, height: 0.56 },
] as const;

/** One glued-up board in the panel, in inches. Three of them fill a typical door panel. */
export const PHOTO_WOOD_BOARD_IN = 4.5;

export function photoWoodSampleInches(imageWidth: number, imageHeight: number) {
  const first = woodPanelSourceRect(imageWidth, imageHeight, PHOTO_WOOD_BOARDS[0]);
  const aspect = first.height / Math.max(1, first.width);
  return {
    width: PHOTO_WOOD_BOARD_IN * PHOTO_WOOD_BOARDS.length,
    height: PHOTO_WOOD_BOARD_IN * aspect,
  };
}

function pixelAt(data: Uint8ClampedArray, width: number, x: number, y: number) {
  const index = (y * width + x) * 4;
  return [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0, data[index + 3] ?? 255] as const;
}

/**
 * Crossfade only the outer band so a repeated photo meets itself.
 * The middle of the photograph, including its knots, is copied unchanged.
 */
export function blendSeamlessEdges(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  bandFraction = 0.1,
): Uint8ClampedArray {
  const bandX = Math.max(1, Math.min(Math.floor((width - 1) / 2), Math.round(width * bandFraction)));
  const bandY = Math.max(1, Math.min(Math.floor((height - 1) / 2), Math.round(height * bandFraction)));
  const horizontal = new Uint8ClampedArray(source);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const edge = Math.min(x, width - 1 - x);
      if (edge >= bandX) continue;
      const fade = edge / bandX;
      const smooth = fade * fade * (3 - 2 * fade);
      const self = pixelAt(source, width, x, y);
      const opposite = pixelAt(source, width, width - 1 - x, y);
      const index = (y * width + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) {
        const shared = Math.round((self[channel] ?? 0) * 0.5 + (opposite[channel] ?? 0) * 0.5);
        horizontal[index + channel] = Math.round(shared * (1 - smooth) + (self[channel] ?? 0) * smooth);
      }
    }
  }
  const seamless = new Uint8ClampedArray(horizontal);
  for (let y = 0; y < height; y += 1) {
    const edge = Math.min(y, height - 1 - y);
    if (edge >= bandY) continue;
    const fade = edge / bandY;
    const smooth = fade * fade * (3 - 2 * fade);
    for (let x = 0; x < width; x += 1) {
      const self = pixelAt(horizontal, width, x, y);
      const opposite = pixelAt(horizontal, width, x, height - 1 - y);
      const index = (y * width + x) * 4;
      for (let channel = 0; channel < 4; channel += 1) {
        const shared = Math.round((self[channel] ?? 0) * 0.5 + (opposite[channel] ?? 0) * 0.5);
        seamless[index + channel] = Math.round(shared * (1 - smooth) + (self[channel] ?? 0) * smooth);
      }
    }
  }
  return seamless;
}

/**
 * A bright yellow wood pixel, pulled a little toward Tom's honey-tan door.
 * Contrast comes in so the streaks are not harsh. The knot stays darker
 * than the board around it.
 */
export function warmHoneyRgb(red: number, green: number, blue: number): [number, number, number] {
  const soften = 0.72;
  let nextRed = red * soften + 192 * (1 - soften);
  let nextGreen = green * soften + 142 * (1 - soften);
  let nextBlue = blue * soften + 88 * (1 - soften);
  nextGreen = nextGreen * 0.94;
  nextRed = Math.min(255, nextRed * 1.02);
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  return [channel(nextRed), channel(nextGreen), channel(nextBlue)];
}

/** Small knots in the Hickory sample, outside the large center knot. Fractions of a 206×268 photo. */
const PHOTO_WOOD_KNOTS = [
  { x: 24 / 206, y: 148 / 268, width: 18 / 206, height: 22 / 268, u: 0.22, v: 0.3 },
  { x: 24 / 206, y: 148 / 268, width: 16 / 206, height: 18 / 268, u: 0.7, v: 0.66 },
  { x: 134 / 206, y: 68 / 268, width: 16 / 206, height: 20 / 268, u: 0.46, v: 0.44 },
  { x: 134 / 206, y: 68 / 268, width: 14 / 206, height: 16 / 268, u: 0.8, v: 0.18 },
  { x: 24 / 206, y: 148 / 268, width: 14 / 206, height: 16 / 268, u: 0.36, v: 0.82 },
] as const;

function stampFeatheredKnot(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceX: number,
  sourceY: number,
  sourceWidth: number,
  sourceHeight: number,
  destX: number,
  destY: number,
) {
  const knot = document.createElement("canvas");
  knot.width = Math.max(2, sourceWidth);
  knot.height = Math.max(2, sourceHeight);
  const knotContext = knot.getContext("2d");
  if (!knotContext || typeof knotContext.createRadialGradient !== "function") return;
  knotContext.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, knot.width, knot.height);
  knotContext.globalCompositeOperation = "destination-in";
  const gradient = knotContext.createRadialGradient(
    knot.width / 2, knot.height / 2, knot.width * 0.12,
    knot.width / 2, knot.height / 2, knot.width * 0.55,
  );
  gradient.addColorStop(0, "rgba(0,0,0,1)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  knotContext.fillStyle = gradient;
  knotContext.fillRect(0, 0, knot.width, knot.height);
  context.drawImage(knot, destX, destY);
}

/**
 * Three pale strips of the door photo, side by side, at the photo's own
 * resolution. A few of the photo's small knots are set into the boards.
 * The outer band is blended so a repeat has no hard edge.
 * The large center knot of the sample is left out.
 */
export function photoWoodCanvas(
  image: CanvasImageSource & { width: number; height: number },
  options?: { knots?: boolean },
): HTMLCanvasElement | null {
  if (typeof document === "undefined" || image.width < 4 || image.height < 4) return null;
  const rects = PHOTO_WOOD_BOARDS.map((window) => woodPanelSourceRect(image.width, image.height, window));
  const height = Math.max(...rects.map((rect) => rect.height));
  const width = rects.reduce((sum, rect) => sum + rect.width, 0);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(2, width);
  canvas.height = Math.max(2, height);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingEnabled = false;
  let destX = 0;
  for (const rect of rects) {
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height, destX, 0, rect.width, height);
    destX += rect.width;
  }
  if (options?.knots !== false) for (const knot of PHOTO_WOOD_KNOTS) {
    const sourceWidth = Math.max(4, Math.round(image.width * knot.width));
    const sourceHeight = Math.max(4, Math.round(image.height * knot.height));
    const sourceX = Math.max(0, Math.min(image.width - sourceWidth, Math.round(image.width * knot.x)));
    const sourceY = Math.max(0, Math.min(image.height - sourceHeight, Math.round(image.height * knot.y)));
    const destX = Math.round(canvas.width * knot.u - sourceWidth / 2);
    const destY = Math.round(canvas.height * knot.v - sourceHeight / 2);
    stampFeatheredKnot(context, image, sourceX, sourceY, sourceWidth, sourceHeight, destX, destY);
  }
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  if (pixels.data.length < canvas.width * canvas.height * 4) return canvas;
  const blended = blendSeamlessEdges(pixels.data, canvas.width, canvas.height, 0.08);
  for (let index = 0; index < blended.length; index += 4) {
    const [red, green, blue] = warmHoneyRgb(blended[index] ?? 0, blended[index + 1] ?? 0, blended[index + 2] ?? 0);
    blended[index] = red;
    blended[index + 1] = green;
    blended[index + 2] = blue;
  }
  pixels.data.set(blended);
  context.putImageData(pixels, 0, 0);
  return canvas;
}

/**
 * UVs for the unmirrored panel tile. One 0–1 cycle is `sample` inches, the
 * size of that wood on the photographed door.
 */
export function photoWoodPositionUvs(
  pointsInches: Vec3[],
  grain: LargeFaceGrain,
  sample: { width: number; height: number },
  salt = 0,
  saltAcross = salt,
): Array<{ u: number; v: number }> {
  const uvs = pointsInches.map(() => ({ u: 0, v: 0 }));
  const groups = new Map<string, number[]>();
  for (let index = 0; index + 2 < pointsInches.length; index += 3) {
    const normal = faceNormal(pointsInches[index]!, pointsInches[index + 1]!, pointsInches[index + 2]!);
    if (lengthOf(normal) < 1e-8) continue;
    const unit = normalise(normal);
    const key = `${Math.round(unit.x * 10)},${Math.round(unit.y * 10)},${Math.round(unit.z * 10)}`;
    const list = groups.get(key) ?? [];
    list.push(index, index + 1, index + 2);
    groups.set(key, list);
  }
  for (const indices of groups.values()) {
    const normal = faceNormal(
      pointsInches[indices[0]!]!,
      pointsInches[indices[1]!]!,
      pointsInches[indices[2]!]!,
    );
    const points = indices.map((index) => pointsInches[index]!);
    const { along, across } = axesForFace(normal, grain, points);
    const alongSpan = projectSpan(points, along);
    const acrossSpan = projectSpan(points, across);
    const faceAcross = fractionOf(saltAcross + normalise(normal).x * 0.17 + normalise(normal).z * 0.31);
    const faceAlong = fractionOf(salt + normalise(normal).y * 0.23 + normalise(normal).z * 0.19);
    const alongTile = Math.max(sample.height, 0.5);
    const acrossTile = Math.max(sample.width, 0.5);
    for (const index of indices) {
      const point = pointsInches[index]!;
      uvs[index] = {
        u: (dot(point, across) - acrossSpan.min) / acrossTile + faceAcross,
        v: (dot(point, along) - alongSpan.min) / alongTile + faceAlong,
      };
    }
  }
  return uvs;
}

export type LargeFaceGrain = "vertical" | "along-length";

type Vec3 = { x: number; y: number; z: number };

function fractionOf(value: number) {
  return value - Math.floor(value);
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function lengthOf(v: Vec3) {
  return Math.hypot(v.x, v.y, v.z);
}

function normalise(v: Vec3): Vec3 {
  const length = lengthOf(v) || 1;
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function dot(a: Vec3, b: Vec3) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function reject(v: Vec3, n: Vec3): Vec3 {
  const amount = dot(v, n);
  return { x: v.x - n.x * amount, y: v.y - n.y * amount, z: v.z - n.z * amount };
}

/**
 * Inches on a face, across the grain (u) and along it (v).
 * A horizontal face (top or bottom) runs the grain along cabinet width.
 */
export function woodGrainAxes(normal: Vec3, grain: "vertical" | "horizontal"): { along: Vec3; across: Vec3 } {
  const n = normalise(normal);
  if (Math.abs(n.y) > 0.65) {
    return { along: { x: 1, y: 0, z: 0 }, across: { x: 0, y: 0, z: 1 } };
  }
  if (grain === "horizontal") {
    let along = cross({ x: 0, y: 1, z: 0 }, n);
    if (lengthOf(along) < 0.2) along = { x: 1, y: 0, z: 0 };
    along = normalise(along);
    return { along, across: normalise(cross(n, along)) };
  }
  let along = reject({ x: 0, y: 1, z: 0 }, n);
  if (lengthOf(along) < 0.2) along = { x: 1, y: 0, z: 0 };
  along = normalise(along);
  return { along, across: normalise(cross(n, along)) };
}

function faceNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  return cross(sub(b, a), sub(c, a));
}

function projectSpan(points: Vec3[], axis: Vec3) {
  let min = Infinity;
  let max = -Infinity;
  for (const point of points) {
    const value = dot(point, axis);
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max, span: max - min };
}

/**
 * Large wood faces: carcass sides, end panels, tops, bottoms, and toe kicks.
 * They are named here so the 3D pass can find them. The paint itself is plain
 * straight grain, not a crop of the door photograph — that crop still holds
 * the door's rails and reads as grooves across the side. Face frames, fillers,
 * stiles, rails, and drawer fronts are not large faces.
 */
/**
 * Grain direction for an exposed side, end, carcass, or toe kick.
 * Null for door fronts and for anything that is not a side face.
 * "horizontal" is the toe kick, which runs along the cabinet.
 */
export function exposedCabinetSideGrain(userData: Record<string, unknown> | null | undefined): PlainWoodGrain | null {
  const face = largeWoodFaceGrain(userData);
  if (!face) return null;
  return face === "along-length" ? "horizontal" : "vertical";
}

export function largeWoodFaceGrain(userData: Record<string, unknown> | null | undefined): LargeFaceGrain | null {
  if (!userData) return null;
  if (plainWoodMemberGrain(userData)) return null;
  if (
    userData.cabinetFront
    || userData.physicalRail
    || userData.grainPiece
    || userData.cabinetDrawerFront
    || userData.falseDrawerFront
    || userData.shakerNotch
    || userData.shakerFrameOutline
    || userData.cabinetHardware
    || userData.decorativeEndIsDoor
    || userData.lCornerDoor
    || userData.selectionOnly
    || userData.glassCabinetDoor
    || userData.refrigeratorNeutralShell
    || userData.neutralApplianceSidesAndTop
  ) return null;
  if (
    userData.baseToeKick
    || userData.floorStandingToeKick
    || userData.selectedToeKickFinishSkin
    || userData.cabinetSideToFloor
    || userData.decorativeEndToFloor
  ) return "along-length";
  if (
    userData.selectedStyleSideSkin
    || userData.selectedFinishSideSkin
    || userData.decorativeEndPanel
    || userData.carcassShell
    || userData.refrigeratorEndPanel
    || userData.selectedFinishStructuralSurface
  ) return "vertical";
  return null;
}

function axesForFace(normal: Vec3, grain: LargeFaceGrain, points: Vec3[]) {
  if (Math.abs(normalise(normal).y) > 0.65) return woodGrainAxes(normal, "vertical");
  if (grain === "vertical") return woodGrainAxes(normal, "vertical");
  const vertical = woodGrainAxes(normal, "vertical");
  const horizontal = woodGrainAxes(normal, "horizontal");
  return projectSpan(points, vertical.along).span >= projectSpan(points, horizontal.along).span
    ? vertical
    : horizontal;
}

/**
 * UVs for one non-indexed triangle list, in inches.
 *
 * The canvas is the frame-free crop mirrored on both axes, so one 0–1 cycle is
 * two tiles and a repeat meets the same pixels on every edge. Both axes stay
 * at that real inch scale. A face wider than the tile repeats; it is never
 * stretched, and the mirror join is the same row of pixels.
 */
export function largeFacePositionUvs(
  pointsInches: Vec3[],
  grain: LargeFaceGrain,
  sample: { width: number; height: number },
  salt = 0,
): Array<{ u: number; v: number }> {
  const uvs = pointsInches.map(() => ({ u: 0, v: 0 }));
  const groups = new Map<string, number[]>();
  for (let index = 0; index + 2 < pointsInches.length; index += 3) {
    const normal = faceNormal(pointsInches[index]!, pointsInches[index + 1]!, pointsInches[index + 2]!);
    if (lengthOf(normal) < 1e-8) continue;
    const unit = normalise(normal);
    const key = `${Math.round(unit.x * 10)},${Math.round(unit.y * 10)},${Math.round(unit.z * 10)}`;
    const list = groups.get(key) ?? [];
    list.push(index, index + 1, index + 2);
    groups.set(key, list);
  }
  for (const indices of groups.values()) {
    const normal = faceNormal(
      pointsInches[indices[0]!]!,
      pointsInches[indices[1]!]!,
      pointsInches[indices[2]!]!,
    );
    const points = indices.map((index) => pointsInches[index]!);
    const { along, across } = axesForFace(normal, grain, points);
    const alongSpan = projectSpan(points, along);
    const acrossSpan = projectSpan(points, across);
    const faceSalt = fractionOf(salt + normalise(normal).x * 0.17 + normalise(normal).y * 0.41 + normalise(normal).z * 0.73 + 0.05);
    const tile = Math.max(sample.height, 0.5);
    const acrossTile = Math.max(sample.width, 0.5);
    const acrossPhase = fractionOf(faceSalt * 0.618033 + 0.17);
    for (const index of indices) {
      const point = pointsInches[index]!;
      const alongIn = dot(point, along) - alongSpan.min;
      const acrossIn = dot(point, across) - acrossSpan.min;
      uvs[index] = {
        u: acrossIn / (acrossTile * 2) + acrossPhase,
        v: alongIn / (tile * 2) + faceSalt,
      };
    }
  }
  return uvs;
}

/**
 * Frame-free center of the door photo, mirrored on both axes. Each edge of the
 * canvas is the same row of pixels as the edge it meets when the texture
 * repeats, so the tile has no seam and the grain is never stretched.
 */
export function largeFaceGrainCanvas(image: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement | null {
  if (typeof document === "undefined" || image.width < 4 || image.height < 4) return null;
  const rect = woodPanelSourceRect(image.width, image.height, WOOD_LARGE_FACE_WINDOW);
  const canvas = document.createElement("canvas");
  canvas.width = rect.width * 2;
  canvas.height = rect.height * 2;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const paint = (flipX: boolean, flipY: boolean, destX: number, destY: number) => {
    context.save();
    context.translate(destX + (flipX ? rect.width : 0), destY + (flipY ? rect.height : 0));
    context.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
    context.restore();
  };
  paint(false, false, 0, 0);
  paint(true, false, rect.width, 0);
  paint(false, true, 0, rect.height);
  paint(true, true, rect.width, rect.height);
  return canvas;
}

/**
 * Straight grain for pieces that must not show the door photo: face-frame
 * stiles and rails, fillers, door and drawer stiles and rails, and drawer
 * slabs. Vertical on stiles, horizontal on rails. The door's raised center
 * is not one of these.
 */
export type PlainWoodGrain = "vertical" | "horizontal";

export function plainWoodMemberGrain(userData: Record<string, unknown> | null | undefined): PlainWoodGrain | null {
  if (!userData) return null;
  if (userData.raisedDoorBacking) return "vertical";
  if (userData.grainPiece === "rail") return "horizontal";
  if (userData.grainPiece === "stile") return "vertical";
  if (userData.cabinetFaceFrame) {
    const edge = userData.faceFrameEdge;
    return edge === "top" || edge === "bottom" ? "horizontal" : "vertical";
  }
  if (
    userData.baseFillerFace
    || userData.installedFillerFrontAligned
    || userData.ovenTowerFiller
    || userData.fullOwnerEnvelopeFiller
    || userData.angledWallMiteredFiller
    || userData.angledWallTransitionFiller
  ) return "vertical";
  return null;
}

/**
 * A few percent at the dead center of the flat panel. Small enough that a
 * raised-panel bevel cannot fall inside it.
 */
export const WOOD_FLAT_CENTER = { x: 0.46, y: 0.44, width: 0.08, height: 0.12 } as const;

/** One straight-grain tile, in inches. Lines run the long way and stay fine. */
export const FLAT_GRAIN_SAMPLE_IN = { across: 1.5, along: 8 } as const;

/**
 * UVs for plain straight grain. One 0–1 cycle is `sample` inches. The lines
 * are constant along the grain, so repeating them cannot reprint a rail.
 */
export function flatGrainPositionUvs(
  pointsInches: Vec3[],
  grain: PlainWoodGrain,
  sample: { across: number; along: number } = FLAT_GRAIN_SAMPLE_IN,
  salt = 0,
): Array<{ u: number; v: number }> {
  const uvs = pointsInches.map(() => ({ u: 0, v: 0 }));
  const groups = new Map<string, number[]>();
  for (let index = 0; index + 2 < pointsInches.length; index += 3) {
    const normal = faceNormal(pointsInches[index]!, pointsInches[index + 1]!, pointsInches[index + 2]!);
    if (lengthOf(normal) < 1e-8) continue;
    const unit = normalise(normal);
    const key = `${Math.round(unit.x * 10)},${Math.round(unit.y * 10)},${Math.round(unit.z * 10)}`;
    const list = groups.get(key) ?? [];
    list.push(index, index + 1, index + 2);
    groups.set(key, list);
  }
  for (const indices of groups.values()) {
    const normal = faceNormal(
      pointsInches[indices[0]!]!,
      pointsInches[indices[1]!]!,
      pointsInches[indices[2]!]!,
    );
    const points = indices.map((index) => pointsInches[index]!);
    const { along, across } = axesForFace(normal, grain === "horizontal" ? "along-length" : "vertical", points);
    const alongSpan = projectSpan(points, along);
    const acrossSpan = projectSpan(points, across);
    const faceSalt = fractionOf(salt + normalise(normal).x * 0.17 + normalise(normal).z * 0.73 + 0.05);
    const alongTile = Math.max(sample.along, 0.5);
    const acrossTile = Math.max(sample.across, 0.25);
    for (const index of indices) {
      const point = pointsInches[index]!;
      uvs[index] = {
        u: (dot(point, across) - acrossSpan.min) / acrossTile + faceSalt * 0.37,
        v: (dot(point, along) - alongSpan.min) / alongTile + faceSalt,
      };
    }
  }
  return uvs;
}

function channel(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

/**
 * Hickory sides, end panels, fridge panels, upper fillers, and corner toe kicks:
 * the same fine straight grain (no board seams), painted in the average colour
 * of the pale honey boards the Hickory doors use. Returns null when the honey
 * board cannot be built, so the caller keeps the plain straight grain.
 */
export function honeyStraightGrainCanvas(
  image: CanvasImageSource & { width: number; height: number },
  grain: PlainWoodGrain,
): HTMLCanvasElement | null {
  if (typeof document === "undefined" || image.width < 4 || image.height < 4) return null;
  const honey = photoWoodCanvas(image, { knots: false });
  if (!honey) return null;
  const honeyContext = honey.getContext("2d", { willReadFrequently: true });
  if (!honeyContext) return null;
  const pixels = honeyContext.getImageData(0, 0, honey.width, honey.height).data;
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;
  const lums: number[] = [];
  for (let index = 0; index < pixels.length; index += 4) {
    const r = pixels[index] ?? 0;
    const g = pixels[index + 1] ?? 0;
    const b = pixels[index + 2] ?? 0;
    red += r;
    green += g;
    blue += b;
    lums.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
    count += 1;
  }
  if (!count) return null;
  red /= count;
  green /= count;
  blue /= count;
  const meanLum = lums.reduce((sum, value) => sum + value, 0) / count;
  const variance = lums.reduce((sum, value) => sum + (value - meanLum) ** 2, 0) / count;
  const spread = Math.min(14, Math.max(5, Math.sqrt(variance) * 0.45));
  const across = 32;
  const along = 64;
  const canvas = document.createElement("canvas");
  canvas.width = grain === "horizontal" ? along * 2 : across * 2;
  canvas.height = grain === "horizontal" ? across * 2 : along * 2;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const half = grain === "horizontal" ? canvas.height / 2 : canvas.width / 2;
  for (let line = 0; line < half; line += 1) {
    const wave = Math.sin(line * 1.31 + 0.4) * 0.62 + Math.sin(line * 0.47 + 1.7) * 0.38;
    const shift = wave * spread;
    context.fillStyle = `rgb(${channel(red + shift)}, ${channel(green + shift * 0.92)}, ${channel(blue + shift * 0.8)})`;
    if (grain === "horizontal") {
      context.fillRect(0, line, canvas.width, 1);
      context.fillRect(0, canvas.height - 1 - line, canvas.width, 1);
    } else {
      context.fillRect(line, 0, 1, canvas.height);
      context.fillRect(canvas.width - 1 - line, 0, 1, canvas.height);
    }
  }
  return canvas;
}

/**
 * Fine straight grain in the colour of the photo's flat center. The tile is
 * painted from the average colour and a small capped variation. No pixels from
 * the door's bevel or rails are copied, so a narrow stile cannot show chips.
 */
export function flatStainGrainCanvas(
  image: CanvasImageSource & { width: number; height: number },
  grain: PlainWoodGrain,
): HTMLCanvasElement | null {
  if (typeof document === "undefined" || image.width < 4 || image.height < 4) return null;
  const rect = woodPanelSourceRect(image.width, image.height, WOOD_FLAT_CENTER);
  const probe = document.createElement("canvas");
  probe.width = Math.max(4, Math.min(24, rect.width));
  probe.height = Math.max(4, Math.min(24, rect.height));
  const probeContext = probe.getContext("2d", { willReadFrequently: true });
  if (!probeContext) return null;
  probeContext.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, probe.width, probe.height);
  const pixels = probeContext.getImageData(0, 0, probe.width, probe.height).data;
  let red = 0;
  let green = 0;
  let blue = 0;
  let count = 0;
  const lums: number[] = [];
  for (let index = 0; index < pixels.length; index += 4) {
    const r = pixels[index] ?? 0;
    const g = pixels[index + 1] ?? 0;
    const b = pixels[index + 2] ?? 0;
    red += r;
    green += g;
    blue += b;
    lums.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
    count += 1;
  }
  if (!count) return null;
  red /= count;
  green /= count;
  blue /= count;
  const meanLum = lums.reduce((sum, value) => sum + value, 0) / count;
  const variance = lums.reduce((sum, value) => sum + (value - meanLum) ** 2, 0) / count;
  const spread = Math.min(14, Math.max(5, Math.sqrt(variance) * 0.45));
  const across = 32;
  const along = 64;
  const canvas = document.createElement("canvas");
  canvas.width = grain === "horizontal" ? along * 2 : across * 2;
  canvas.height = grain === "horizontal" ? across * 2 : along * 2;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const half = grain === "horizontal" ? canvas.height / 2 : canvas.width / 2;
  for (let line = 0; line < half; line += 1) {
    const wave = Math.sin(line * 1.31 + 0.4) * 0.62 + Math.sin(line * 0.47 + 1.7) * 0.38;
    const shift = wave * spread;
    context.fillStyle = `rgb(${channel(red + shift)}, ${channel(green + shift * 0.92)}, ${channel(blue + shift * 0.8)})`;
    if (grain === "horizontal") {
      context.fillRect(0, line, canvas.width, 1);
      context.fillRect(0, canvas.height - 1 - line, canvas.width, 1);
    } else {
      context.fillRect(line, 0, 1, canvas.height);
      context.fillRect(canvas.width - 1 - line, 0, 1, canvas.height);
    }
  }
  return canvas;
}

/**
 * Drawer fronts: the photo's vertical grain turned so it runs across the
 * drawer. One UV cycle is the mirrored pair, so the repeat stays at the
 * door photo's real inch size and does not reprint a rail.
 */
export function drawerGrainPositionUvs(
  pointsInches: Vec3[],
  sample: { width: number; height: number },
  salt = 0,
): Array<{ u: number; v: number }> {
  const uvs = pointsInches.map(() => ({ u: 0, v: 0 }));
  const groups = new Map<string, number[]>();
  for (let index = 0; index + 2 < pointsInches.length; index += 3) {
    const normal = faceNormal(pointsInches[index]!, pointsInches[index + 1]!, pointsInches[index + 2]!);
    if (lengthOf(normal) < 1e-8) continue;
    const unit = normalise(normal);
    const key = `${Math.round(unit.x * 10)},${Math.round(unit.y * 10)},${Math.round(unit.z * 10)}`;
    const list = groups.get(key) ?? [];
    list.push(index, index + 1, index + 2);
    groups.set(key, list);
  }
  for (const indices of groups.values()) {
    const normal = faceNormal(
      pointsInches[indices[0]!]!,
      pointsInches[indices[1]!]!,
      pointsInches[indices[2]!]!,
    );
    const points = indices.map((index) => pointsInches[index]!);
    const { along, across } = woodGrainAxes(normal, "horizontal");
    const alongSpan = projectSpan(points, along);
    const acrossSpan = projectSpan(points, across);
    const faceSalt = fractionOf(salt + normalise(normal).x * 0.17 + normalise(normal).y * 0.41 + 0.05);
    const alongTile = Math.max(sample.height, 0.5) * 2;
    const acrossTile = Math.max(sample.width, 0.5) * 2;
    for (const index of indices) {
      const point = pointsInches[index]!;
      uvs[index] = {
        u: (dot(point, across) - acrossSpan.min) / acrossTile + faceSalt * 0.37,
        v: (dot(point, along) - alongSpan.min) / alongTile + faceSalt,
      };
    }
  }
  return uvs;
}

/**
 * Lift the photograph's lighting off a flat panel sample. A slow row or
 * column shift (the light top band, the gray haze) is removed. What remains
 * is the wood's own fine grain, held on the darker wood colour so highlights
 * cannot wash out to gray.
 */
export function evenStainPixels(data: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const count = width * height;
  const lums = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const offset = index * 4;
    lums[index] = 0.2126 * (data[offset] ?? 0) + 0.7152 * (data[offset + 1] ?? 0) + 0.0722 * (data[offset + 2] ?? 0);
  }
  const rowMean = new Float32Array(height);
  for (let y = 0; y < height; y += 1) {
    let sum = 0;
    for (let x = 0; x < width; x += 1) sum += lums[y * width + x] ?? 0;
    rowMean[y] = sum / width;
  }
  const sorted = Array.from(lums).sort((a, b) => a - b);
  const median = sorted[Math.floor(count / 2)] ?? 1;
  let baseR = 0;
  let baseG = 0;
  let baseB = 0;
  let baseCount = 0;
  for (let index = 0; index < count; index += 1) {
    if ((lums[index] ?? 0) > median) continue;
    const offset = index * 4;
    baseR += data[offset] ?? 0;
    baseG += data[offset + 1] ?? 0;
    baseB += data[offset + 2] ?? 0;
    baseCount += 1;
  }
  baseR /= baseCount || 1;
  baseG /= baseCount || 1;
  baseB /= baseCount || 1;
  const out = new Uint8ClampedArray(count * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const detail = Math.max(-12, Math.min(12, (lums[index] ?? median) - (rowMean[y] ?? median)));
      const scale = 1 + detail / Math.max(28, median);
      const offset = index * 4;
      out[offset] = Math.max(0, Math.min(255, Math.round(baseR * scale)));
      out[offset + 1] = Math.max(0, Math.min(255, Math.round(baseG * scale)));
      out[offset + 2] = Math.max(0, Math.min(255, Math.round(baseB * scale)));
      out[offset + 3] = 255;
    }
  }
  return out;
}

/** The flat panel with its lighting removed, safe to put on a door center. */
export function evenStainGrainCanvas(image: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement | null {
  if (typeof document === "undefined" || image.width < 4 || image.height < 4) return null;
  const rect = woodPanelSourceRect(image.width, image.height, WOOD_LARGE_FACE_WINDOW);
  const probe = document.createElement("canvas");
  probe.width = rect.width;
  probe.height = rect.height;
  const probeContext = probe.getContext("2d", { willReadFrequently: true });
  if (!probeContext) return null;
  probeContext.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
  const source = probeContext.getImageData(0, 0, rect.width, rect.height);
  const even = evenStainPixels(source.data, rect.width, rect.height);
  const canvas = document.createElement("canvas");
  canvas.width = rect.width * 2;
  canvas.height = rect.height * 2;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const tile = document.createElement("canvas");
  tile.width = rect.width;
  tile.height = rect.height;
  const tileContext = tile.getContext("2d");
  if (!tileContext) return null;
  tileContext.putImageData(new ImageData(even, rect.width, rect.height), 0, 0);
  const paint = (flipX: boolean, flipY: boolean, destX: number, destY: number) => {
    context.save();
    context.translate(destX + (flipX ? rect.width : 0), destY + (flipY ? rect.height : 0));
    context.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    context.drawImage(tile, 0, 0);
    context.restore();
  };
  paint(false, false, 0, 0);
  paint(true, false, rect.width, 0);
  paint(false, true, 0, rect.height);
  paint(true, true, rect.width, rect.height);
  return canvas;
}

/** One aspect-matched copy of the center grain. Rails are already turned. */
export function pieceGrainCanvas(
  image: CanvasImageSource & { width: number; height: number },
  widthIn: number,
  heightIn: number,
  grain: "vertical" | "horizontal",
  salt = 0,
  win: WoodSampleWindow = WOOD_PANEL_WINDOW,
): HTMLCanvasElement | null {
  if (typeof document === "undefined" || image.width < 4 || image.height < 4) return null;
  const crop = woodPanelPieceCrop(widthIn, heightIn, grain, salt, win);
  const sx = Math.round(image.width * crop.x);
  const sy = Math.round(image.height * crop.y);
  const sw = Math.max(1, Math.round(image.width * crop.width));
  const sh = Math.max(1, Math.round(image.height * crop.height));
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  if (grain === "horizontal") {
    canvas.width = sh;
    canvas.height = sw;
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(-Math.PI / 2);
    context.drawImage(image, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  } else {
    canvas.width = sw;
    canvas.height = sh;
    context.drawImage(image, sx, sy, sw, sh, 0, 0, sw, sh);
  }
  return canvas;
}
