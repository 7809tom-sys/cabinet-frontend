/**
 * Pelican's deck plate is one oblong escutcheon. It covers a 3-hole deck so a
 * single-hole faucet can mount through the center hole
 * (pelicansinks.com/products/deck-plates).
 *
 * Kitchen plates are 9 3/4 in long (BN, CHR, MB, BG, ORB). Bathroom plates are
 * 6 1/4 in long (BN, CHR, MB, BG). Width and thickness are not published; the
 * drawn plate uses 2.5 in by 0.25 in and marks that as an approximation.
 *
 * The plate is drawn only when a source says the deck has 3 holes and the
 * chosen faucet uses 1. A sink with no published hole count — every verified
 * kitchen sink — draws nothing. An 8 in center-to-center spread is used only
 * when the sheet says 3 holes and does not publish the spacing.
 */
import { pelicanVanitySinkProfile } from "@shared/pelicanBathroomFixtures";
import {
  verifiedPelicanFaucetProfileById,
  type VerifiedPelicanFaucetProfile,
} from "./pelicanFixtureProfiles";

export const KITCHEN_DECK_PLATE_LENGTH_IN = 9.75;
export const BATHROOM_DECK_PLATE_LENGTH_IN = 6.25;
/** Not published. Modest stand-in so the plate has a body. */
export const DECK_PLATE_WIDTH_IN = 2.5;
/** Not published. Modest stand-in so the plate has a body. */
export const DECK_PLATE_THICKNESS_IN = 0.25;
/** Standard 3-hole spread, used only when the sheet says 3 holes and omits spacing. */
export const UNPUBLISHED_THREE_HOLE_SPREAD_IN = 8;
/** Center opening the single-hole faucet passes through. */
export const DECK_PLATE_CENTER_HOLE_DIAMETER_IN = 1.375;

export type DeckPlateFinish = VerifiedPelicanFaucetProfile["finish"];

export type DeckPlateLayout = {
  lengthIn: number;
  /** Approximate. Pelican does not publish the plate width. */
  widthIn: number;
  /** Approximate. Pelican does not publish the plate thickness. */
  thicknessIn: number;
  centerHoleDiameterIn: number;
  family: "kitchen" | "bathroom";
  /**
   * Center-to-center distance of the three holes the plate covers.
   * 4 or 8 when the sink sheet publishes it; otherwise 8 because the sheet
   * said 3 holes and nothing else.
   */
  spreadIn: 4 | 8;
  finish: DeckPlateFinish | null;
  widthAndThicknessApproximate: true;
};

/** Hole count a faucet profile actually states. Wall mounts are not deck holes. */
export function faucetDeckHoleCount(
  profile: Pick<VerifiedPelicanFaucetProfile, "installation" | "deckHoles"> | null | undefined,
): 1 | 3 | null {
  if (!profile) return null;
  if (profile.deckHoles === 1 || profile.deckHoles === 3) return profile.deckHoles;
  if (profile.installation === "single-hole") return 1;
  if (profile.installation === "centerset-4" || profile.installation === "widespread-8") return 3;
  return null;
}

/**
 * One plate, or null when the deck is not a published 3-hole deck under a
 * single-hole faucet. Missing hole counts stay missing.
 */
export function deckPlateLayout(input: {
  deckHoles: 1 | 3 | null | undefined;
  deckSpreadIn?: 4 | 8 | null;
  faucetHoles: 1 | 3 | null | undefined;
  bathroom: boolean;
  finish?: DeckPlateFinish | null;
}): DeckPlateLayout | null {
  if (input.deckHoles !== 3 || input.faucetHoles !== 1) return null;
  const spreadIn: 4 | 8 = input.deckSpreadIn === 4 || input.deckSpreadIn === 8
    ? input.deckSpreadIn
    : UNPUBLISHED_THREE_HOLE_SPREAD_IN;
  return {
    lengthIn: input.bathroom ? BATHROOM_DECK_PLATE_LENGTH_IN : KITCHEN_DECK_PLATE_LENGTH_IN,
    widthIn: DECK_PLATE_WIDTH_IN,
    thicknessIn: DECK_PLATE_THICKNESS_IN,
    centerHoleDiameterIn: DECK_PLATE_CENTER_HOLE_DIAMETER_IN,
    family: input.bathroom ? "bathroom" : "kitchen",
    spreadIn,
    finish: input.finish ?? null,
    widthAndThicknessApproximate: true,
  };
}

/**
 * Resolve a placed sink. Kitchen profiles publish no faucet-hole count, so
 * they return null even with a single-hole kitchen faucet.
 */
export function deckPlateForPlacedSink(sink: {
  pelicanCode?: string | null;
  pelicanFaucetProfileId?: string | null;
  bathroomVanitySink?: boolean;
  faucet?: boolean;
  faucetFinish?: DeckPlateFinish | null;
}): DeckPlateLayout | null {
  if (sink.faucet === false) return null;
  const vanity = pelicanVanitySinkProfile(sink.pelicanCode);
  const faucet = verifiedPelicanFaucetProfileById(sink.pelicanFaucetProfileId);
  return deckPlateLayout({
    deckHoles: vanity?.faucetHoles ?? null,
    deckSpreadIn: vanity?.faucetSpreadIn ?? null,
    faucetHoles: faucetDeckHoleCount(faucet),
    bathroom: Boolean(vanity) || sink.bathroomVanitySink === true,
    finish: faucet?.finish ?? sink.faucetFinish ?? null,
  });
}
