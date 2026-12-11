/**
 * 2D elevation door and drawer faces.
 *
 * A catalog door photograph is a whole front — often a base cabinet, with a
 * drawer band across the top. Painting that photo onto a wall door reprints
 * the drawer as an extra rail. The elevation draws the frame itself (slim
 * shaker at one inch, a measured shaker at its own stile) and fills it from
 * the finish color, with a fine vertical grain. A frame-free grain tile can
 * still tint that wash. A framed photograph cannot.
 */
import { isFrameFreeGrainTexture } from "@shared/doorFrontFinish";

/** One soft hairline at the panel recess. Not a dark beveled border. */
export const ELEVATION_RECESS_EDGE = "inset 0 0 0 1px rgba(90, 74, 52, 0.32)";

export type ElevationDoorPaint = {
  /** Rail and stile. Same family as the finish, paler for a light warm wood. */
  rail: string;
  /** Recessed center, a hair deeper than the rail. */
  panel: string;
  /** Fine vertical grain for the rail, in the rail color. */
  railGrain: string;
  /** Fine vertical grain for the panel. A frame-free grain tile is layered under the wash. */
  grainImage: string;
  grainSample: string | null;
  /** A door photograph was supplied and left off the face so its rails are not reprinted. */
  framedPhotoOmitted: boolean;
};

function channel(value: number): number {
  return Math.round(Math.min(255, Math.max(0, value)));
}

function hexOf(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((part) => channel(part).toString(16).padStart(2, "0")).join("")}`;
}

function parseHex(face: string): [number, number, number] | null {
  const match = /^#([0-9a-f]{6})$/i.exec(face.trim());
  if (!match) return null;
  const raw = match[1];
  return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
}

/**
 * Light warm woods (Air Dawn's #d1ba8f and the same family) read orange when the
 * elevation darkens them. Pull those toward the pale beige-gray of the product
 * photo. Greens, whites, navies, and dark stains stay on their own hex.
 */
export function elevationFinishWash(face: string): { rail: string; panel: string } {
  const rgb = parseHex(face);
  if (!rgb) return { rail: face, panel: face };
  const [r, g, b] = rgb;
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  const warmWood = r + 4 >= g && g + 8 >= b && chroma < 100 && y > 120 && y < 230;
  let rr = r;
  let gg = g;
  let bb = b;
  if (warmWood) {
    const sat = 0.59;
    const lift = 0.17;
    rr = (y + (r - y) * sat) * (1 - lift) + 255 * lift;
    gg = (y + (g - y) * sat) * (1 - lift) + 255 * lift;
    bb = (y + (b - y) * sat) * (1 - lift) + 255 * lift;
  }
  const rail = hexOf(rr, gg, bb);
  const panel = hexOf(rr * 0.97, gg * 0.965, bb * 0.96);
  return { rail, panel };
}

/** A repeating grain board. A photograph of a finished door is not one. */
export function elevationGrainSampleUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim() ?? "";
  if (!trimmed || !isFrameFreeGrainTexture(trimmed)) return null;
  return trimmed;
}

function verticalGrain(base: string): string {
  const rgb = parseHex(base) ?? [180, 170, 155];
  const line = hexOf(rgb[0] * 0.97, rgb[1] * 0.965, rgb[2] * 0.96);
  return `repeating-linear-gradient(90deg, ${base} 0px, ${base} 1px, ${line} 1.15px, ${base} 1.45px, ${base} 3px)`;
}

export function elevationDoorPaint(face: string, sampleUrl?: string | null): ElevationDoorPaint {
  const wash = elevationFinishWash(face);
  const grainSample = elevationGrainSampleUrl(sampleUrl);
  const grain = verticalGrain(wash.panel);
  const grainImage = grainSample
    ? `${grain}, linear-gradient(${wash.panel}cc, ${wash.panel}cc), url(${grainSample})`
    : grain;
  return {
    rail: wash.rail,
    panel: wash.panel,
    railGrain: verticalGrain(wash.rail),
    grainImage,
    grainSample,
    framedPhotoOmitted: Boolean(sampleUrl?.trim()) && grainSample == null,
  };
}

/** Cabinet box behind the doors, in the same wash as the rails. */
export function elevationCabinetFill(face: string): string {
  const rail = elevationFinishWash(face).rail;
  return `linear-gradient(180deg, color-mix(in srgb, ${rail} 96%, #ffffff) 0%, ${rail} 100%)`;
}
