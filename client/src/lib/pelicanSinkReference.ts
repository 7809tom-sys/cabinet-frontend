/**
 * What staff see beside the sink measurement fields.
 *
 * The dimensioned drawing is the Pelican specification PDF (`specificationUrl`
 * on the published fixture profile, an accentuate.io sheet when one exists).
 * `pelican_products.imageUrl` is only the small catalog photo. Manufacturer CAD
 * files live in `pelicanCadCatalog.ts` and are the fallback when no sheet exists.
 */
import { pelicanVanitySinkProfile } from "@shared/pelicanBathroomFixtures";
import { pelicanCadDownloads, type PelicanCadAsset } from "./pelicanCadModels";
import { verifiedPelicanSinkProfile } from "./pelicanFixtureProfiles";
import {
  emptyPelicanSinkMeasurementDraft,
  formatInches,
  pelicanSinkMeasurementFields,
  type PelicanSinkMeasurementDraft,
  type PelicanSinkMeasurementInput,
} from "./pelicanSinkMeasurements";

export function isPelicanSinkCatalogRow(row: {
  subCategory?: string | null;
  pelicanCode?: string | null;
  name?: string | null;
}): boolean {
  if ((row.subCategory ?? "").trim().toLowerCase() === "sinks") return true;
  return Boolean(verifiedPelicanSinkProfile(row.pelicanCode) || pelicanVanitySinkProfile(row.pelicanCode));
}

/** Accentuate (or other) spec-sheet PDF. Page links are not drawings. */
export function pelicanSinkSpecSheetUrl(code: string | null | undefined): string | null {
  const candidates = [
    pelicanVanitySinkProfile(code)?.specificationUrl,
    verifiedPelicanSinkProfile(code)?.specificationUrl,
  ];
  for (const candidate of candidates) {
    const url = candidate?.trim() ?? "";
    if (/\.pdf(?:$|\?)/i.test(url)) return url;
  }
  return null;
}

export function pelicanSinkCadFiles(code: string | null | undefined): readonly PelicanCadAsset[] {
  return pelicanCadDownloads(code);
}

/**
 * True when the Designer is hiding this sink for lack of a published bowl, and
 * staff have not saved a complete measurement row yet.
 */
export function sinkBowlSizeMissing(code: string | null | undefined, stored: PelicanSinkMeasurementInput | null | undefined): boolean {
  const saved = stored && [
    stored.bowlWidthIn, stored.bowlDepthIn, stored.bowlHeightIn,
    stored.exteriorWidthIn, stored.exteriorDepthIn, stored.exteriorHeightIn, stored.minimumCabinetWidthIn,
  ].every((value) => value != null && value !== "" && Number(value) > 0);
  if (saved) return false;
  const vanity = pelicanVanitySinkProfile(code);
  if (vanity) return vanity.bowlWidthIn == null || vanity.bowlDepthIn == null || vanity.bowlHeightIn == null;
  return verifiedPelicanSinkProfile(code) == null;
}

function storedHasAny(stored: PelicanSinkMeasurementInput): boolean {
  return Object.values(stored).some((value) => value != null && String(value).trim() !== "");
}

/** Saved inches win. Otherwise the published exterior is filled in, and bowls only when the sheet published them. */
export function measurementDraftForProduct(product: {
  pelicanCode?: string | null;
} & PelicanSinkMeasurementInput): PelicanSinkMeasurementDraft {
  const stored = pelicanSinkMeasurementFields(product);
  if (storedHasAny(stored)) {
    const second = stored.bowl2WidthIn != null && String(stored.bowl2WidthIn).trim() !== ""
      || stored.bowl2DepthIn != null && String(stored.bowl2DepthIn).trim() !== ""
      || stored.bowl2HeightIn != null && String(stored.bowl2HeightIn).trim() !== ""
      || Number(stored.bowlCount) === 2;
    return {
      exteriorWidthIn: formatInches(stored.exteriorWidthIn),
      exteriorDepthIn: formatInches(stored.exteriorDepthIn),
      exteriorHeightIn: formatInches(stored.exteriorHeightIn),
      minimumCabinetWidthIn: formatInches(stored.minimumCabinetWidthIn),
      bowlCount: second ? 2 : 1,
      bowlWidthIn: formatInches(stored.bowlWidthIn),
      bowlDepthIn: formatInches(stored.bowlDepthIn),
      bowlHeightIn: formatInches(stored.bowlHeightIn),
      bowl2WidthIn: formatInches(stored.bowl2WidthIn),
      bowl2DepthIn: formatInches(stored.bowl2DepthIn),
      bowl2HeightIn: formatInches(stored.bowl2HeightIn),
    };
  }
  const draft = emptyPelicanSinkMeasurementDraft();
  const profile = verifiedPelicanSinkProfile(product.pelicanCode);
  if (!profile) return draft;
  draft.exteriorWidthIn = formatInches(profile.exteriorWidthIn);
  draft.exteriorDepthIn = formatInches(profile.exteriorDepthIn);
  draft.exteriorHeightIn = formatInches(profile.exteriorHeightIn);
  draft.minimumCabinetWidthIn = formatInches(profile.minimumCabinetWidthIn);
  const vanity = pelicanVanitySinkProfile(product.pelicanCode);
  const publishedBowls = vanity
    ? vanity.bowlWidthIn != null && vanity.bowlDepthIn != null && vanity.bowlHeightIn != null
    : true;
  if (!publishedBowls) return draft;
  const widths = profile.bowlWidthsIn ?? [profile.bowlWidthIn, profile.bowlWidthIn];
  const depths = profile.bowlDepthsIn ?? [profile.bowlDepthIn, profile.bowlDepthIn];
  const heights = profile.bowlHeightsIn ?? [profile.bowlHeightIn, profile.bowlHeightIn];
  draft.bowlWidthIn = formatInches(widths[0]);
  draft.bowlDepthIn = formatInches(depths[0]);
  draft.bowlHeightIn = formatInches(heights[0]);
  if (profile.bowlCount === 2) {
    draft.bowlCount = 2;
    draft.bowl2WidthIn = formatInches(widths[1] ?? widths[0]);
    draft.bowl2DepthIn = formatInches(depths[1] ?? depths[0]);
    draft.bowl2HeightIn = formatInches(heights[1] ?? heights[0]);
  }
  return draft;
}
