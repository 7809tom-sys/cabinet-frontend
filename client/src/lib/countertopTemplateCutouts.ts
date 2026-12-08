import type { FabricationCutout } from "@/lib/countertopFabricationSheet";
import type { SinkFixture } from "@/lib/design";
import {
  verifiedPelicanFaucetProfile,
  verifiedPelicanFaucetProfileById,
  verifiedPelicanSinkProfile,
  type VerifiedPelicanFaucetProfile,
  type VerifiedPelicanSinkProfile,
} from "@/lib/pelicanFixtureProfiles";

/**
 * Shop-template cutouts. When the design names a Pelican sink or faucet whose
 * specification sheet is in the catalog, the opening uses those published
 * inches. A sink with no verified profile keeps the size the design stored.
 */

const INCH = (value: number) => (Number.isInteger(value) ? `${value}"` : `${Math.round(value * 1000) / 1000}"`);

export type TemplateSinkCutout = {
  sku: string | null;
  /** Opening the shop cuts, in the run's frame. */
  alongIn: number;
  acrossIn: number;
  centerFromStartIn: number | null;
  centerFromFrontIn: number | null;
  /** Front of the opening to the finished front edge. */
  frontSetbackIn: number | null;
  exteriorLabel: string | null;
  interiorLabel: string | null;
  source: "pelican-interior" | "design";
  apronFront: boolean;
  note: string;
};

export type TemplateFaucetHole = {
  sku: string;
  diameterIn: number;
  centerFromStartIn: number;
  centerFromFrontIn: number;
  maxDeckThicknessIn: number | null;
  note: string;
};

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function sinkCentre(sink: SinkFixture): { x: number; y: number } {
  return { x: sink.x + (sink.width || 0) / 2, y: sink.y + (sink.depth || 0) / 2 };
}

/** The placed sink whose centre matches this opening. */
export function sinkForCutout(cutout: FabricationCutout, sinks: readonly SinkFixture[]): SinkFixture | null {
  if (cutout.kind !== "sink" || !cutout.planCenter) return null;
  let best: { sink: SinkFixture; distance: number } | null = null;
  for (const sink of sinks) {
    const centre = sinkCentre(sink);
    const distance = Math.hypot(centre.x - cutout.planCenter.x, centre.y - cutout.planCenter.y);
    if (!best || distance < best.distance) best = { sink, distance };
  }
  return best && best.distance <= 6 ? best.sink : null;
}

function skuOf(sink: SinkFixture): string | null {
  const code = (sink.pelicanCode || sink.pelicanProductName || "").trim();
  return code || null;
}

function orientInterior(profile: VerifiedPelicanSinkProfile, cutout: FabricationCutout): { along: number; across: number } {
  const width = profile.bowlWidthIn;
  const depth = profile.bowlDepthIn;
  const planAlong = cutout.alongIn ?? width;
  const planAcross = cutout.acrossIn ?? depth;
  if (planAlong + 0.5 < planAcross && width > depth) return { along: depth, across: width };
  return { along: width, across: depth };
}

function faucetProfile(sink: SinkFixture): VerifiedPelicanFaucetProfile | null {
  return verifiedPelicanFaucetProfile(sink.pelicanFaucetProductName)
    ?? verifiedPelicanFaucetProfileById(sink.pelicanFaucetProfileId)
    ?? null;
}

/**
 * Sink opening for the template. A verified Pelican sink uses its interior
 * (the bowl) as the cutout and keeps the design's front setback, so a 2" to
 * 2.5" setback is not lost when the catalog bowl is a different depth.
 */
export function templateSinkCutout(cutout: FabricationCutout, sink: SinkFixture | null): TemplateSinkCutout {
  const along = cutout.alongIn ?? 0;
  const across = cutout.acrossIn ?? 0;
  const placedSetback = cutout.centerFromFrontIn != null && across > 0
    ? round(cutout.centerFromFrontIn - across / 2)
    : null;
  const profile = sink ? verifiedPelicanSinkProfile(sink.pelicanCode || sink.pelicanProductName, null, sink.pelicanProductName) : null;
  if (!profile || !sink) {
    return {
      sku: sink ? skuOf(sink) : null,
      alongIn: along,
      acrossIn: across,
      centerFromStartIn: cutout.centerFromStartIn,
      centerFromFrontIn: cutout.centerFromFrontIn,
      frontSetbackIn: placedSetback,
      exteriorLabel: null,
      interiorLabel: null,
      source: "design",
      apronFront: Boolean(sink?.apronFront),
      note: sink ? "No verified Pelican sheet for this sink, so the cutout is the size saved on the design." : "Sink opening from the saved design.",
    };
  }
  const oriented = orientInterior(profile, cutout);
  const apron = profile.apronFront || Boolean(sink.apronFront);
  const setback = apron ? 0 : placedSetback;
  const centerFromFront = setback != null && cutout.centerFromStartIn != null
    ? round(setback + oriented.across / 2)
    : cutout.centerFromFrontIn;
  const exterior = `exterior ${INCH(profile.exteriorWidthIn)} × ${INCH(profile.exteriorDepthIn)} × ${INCH(profile.exteriorHeightIn)}`;
  const interior = `interior ${INCH(profile.bowlWidthIn)} × ${INCH(profile.bowlDepthIn)} × ${INCH(profile.bowlHeightIn)}`;
  return {
    sku: profile.pelicanCode,
    alongIn: oriented.along,
    acrossIn: oriented.across,
    centerFromStartIn: cutout.centerFromStartIn,
    centerFromFrontIn: centerFromFront,
    frontSetbackIn: setback,
    exteriorLabel: exterior,
    interiorLabel: interior,
    source: "pelican-interior",
    apronFront: apron,
    note: apron
      ? `${profile.pelicanCode} apron-front. Cut the interior opening; the apron is the finished front. ${exterior}; ${interior}.`
      : `${profile.pelicanCode} undermount. Cutout is the interior bowl. ${exterior}; ${interior}.`,
  };
}

/**
 * Single deck hole behind the bowl. Diameter only when the faucet's own sheet
 * states it (PL-8237 is Ø1 7/8"). Location is the design's rear-deck offset
 * past the back of the cutout, on the sink centerline.
 */
export function templateFaucetHole(cutout: TemplateSinkCutout, sink: SinkFixture | null): TemplateFaucetHole | null {
  if (!sink || sink.faucet === false) return null;
  const profile = faucetProfile(sink);
  const diameter = profile?.baseDiameterIn;
  if (!profile || diameter == null || cutout.centerFromStartIn == null || cutout.centerFromFrontIn == null || !(cutout.acrossIn > 0)) return null;
  const offset = sink.faucetRearDeckOffsetIn ?? (cutout.apronFront ? 0 : 1.25);
  if (cutout.apronFront && sink.faucetRearDeckOffsetIn == null) return null;
  return {
    sku: profile.pelicanCode,
    diameterIn: diameter,
    centerFromStartIn: cutout.centerFromStartIn,
    centerFromFrontIn: round(cutout.centerFromFrontIn + cutout.acrossIn / 2 + offset),
    maxDeckThicknessIn: profile.maxDeckThicknessIn ?? null,
    note: `${profile.pelicanCode} single-hole, Ø${INCH(diameter)} base${profile.maxDeckThicknessIn != null ? `, max deck ${INCH(profile.maxDeckThicknessIn)}` : ""}. Hole is ${INCH(offset)} behind the bowl, on the sink centerline.`,
  };
}
