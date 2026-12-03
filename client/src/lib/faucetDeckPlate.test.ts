import { describe, expect, it } from "vitest";
import { verifiedPelicanFaucetProfile, verifiedPelicanFaucetProfileById } from "./pelicanFixtureProfiles";
import {
  BATHROOM_DECK_PLATE_LENGTH_IN,
  DECK_PLATE_THICKNESS_IN,
  DECK_PLATE_WIDTH_IN,
  KITCHEN_DECK_PLATE_LENGTH_IN,
  deckPlateForPlacedSink,
  deckPlateLayout,
  faucetDeckHoleCount,
} from "./faucetDeckPlate";

describe("faucet deck plate", () => {
  it("reads a hole count only from what the faucet profile states", () => {
    expect(faucetDeckHoleCount(null)).toBeNull();
    expect(faucetDeckHoleCount(verifiedPelicanFaucetProfile("PL-8237 BN"))).toBe(1);
    expect(faucetDeckHoleCount(verifiedPelicanFaucetProfile("PL-8312 BN"))).toBe(3);
    expect(faucetDeckHoleCount(verifiedPelicanFaucetProfile("PL-8410 BN"))).toBeNull();
    expect(verifiedPelicanFaucetProfileById("pelican-pl-8312-vanity-brushed-nickel")?.deckHoles).toBe(3);
    expect(verifiedPelicanFaucetProfileById("pelican-pl-8112-cascade-vanity-brushed-nickel")?.installation).toBe("single-hole");
  });

  it("draws one bathroom plate on a published 3-hole deck with a single-hole faucet", () => {
    const published = deckPlateForPlacedSink({
      pelicanCode: 'PL-1011 Spread 4"',
      pelicanFaucetProfileId: "pelican-pl-8112-cascade-vanity-brushed-nickel",
      faucet: true,
    });
    expect(published).toMatchObject({
      family: "bathroom",
      lengthIn: BATHROOM_DECK_PLATE_LENGTH_IN,
      widthIn: DECK_PLATE_WIDTH_IN,
      thicknessIn: DECK_PLATE_THICKNESS_IN,
      spreadIn: 4,
      finish: "brushed-nickel",
      widthAndThicknessApproximate: true,
    });
    expect(BATHROOM_DECK_PLATE_LENGTH_IN).toBe(6.25);
    expect(DECK_PLATE_WIDTH_IN).toBe(2.5);
    expect(DECK_PLATE_THICKNESS_IN).toBe(0.25);

    // Cove tops say "3 holes" and publish no spacing, so the plate uses the 8 in spread.
    const unpublished = deckPlateForPlacedSink({
      pelicanCode: "PL-R4922W",
      pelicanFaucetProfileId: "pelican-pl-8112-cascade-vanity-brushed-nickel",
      bathroomVanitySink: true,
      faucet: true,
    });
    expect(unpublished).toMatchObject({ family: "bathroom", lengthIn: 6.25, spreadIn: 8 });
  });

  it("uses the kitchen plate length only when the caller already knows the deck is 3-hole", () => {
    expect(deckPlateLayout({
      deckHoles: 3,
      faucetHoles: 1,
      bathroom: false,
      finish: "chrome",
    })).toMatchObject({
      family: "kitchen",
      lengthIn: KITCHEN_DECK_PLATE_LENGTH_IN,
      spreadIn: 8,
      finish: "chrome",
    });
    expect(KITCHEN_DECK_PLATE_LENGTH_IN).toBe(9.75);
    expect(deckPlateLayout({ deckHoles: 3, deckSpreadIn: 4, faucetHoles: 1, bathroom: false })!.spreadIn).toBe(4);
  });

  it("draws nothing when the hole count is missing, the faucet uses the holes, or the sink is off", () => {
    expect(deckPlateLayout({ deckHoles: null, faucetHoles: 1, bathroom: true })).toBeNull();
    expect(deckPlateLayout({ deckHoles: 1, faucetHoles: 1, bathroom: true })).toBeNull();
    expect(deckPlateLayout({ deckHoles: 3, faucetHoles: 3, bathroom: true })).toBeNull();
    expect(deckPlateLayout({ deckHoles: 3, faucetHoles: null, bathroom: false })).toBeNull();
    // No verified kitchen sink publishes a faucet-hole count.
    expect(deckPlateForPlacedSink({
      pelicanCode: "PL-HA118 R15 16g",
      pelicanFaucetProfileId: "pelican-pl-8237-fountain-standard-arc-brushed-nickel",
      faucet: true,
    })).toBeNull();
    // A 3-hole faucet already fills the deck.
    expect(deckPlateForPlacedSink({
      pelicanCode: 'PL-1011 Spread 8"',
      pelicanFaucetProfileId: "pelican-pl-8312-vanity-brushed-nickel",
      faucet: true,
    })).toBeNull();
    // An undermount vanity is drilled in the counter; the sheet states no hole count.
    expect(deckPlateForPlacedSink({
      pelicanCode: "PL-3099 White",
      pelicanFaucetProfileId: "pelican-pl-8112-cascade-vanity-brushed-nickel",
      bathroomVanitySink: true,
      faucet: true,
    })).toBeNull();
    expect(deckPlateForPlacedSink({
      pelicanCode: "PL-R4922W",
      pelicanFaucetProfileId: "pelican-pl-8112-cascade-vanity-brushed-nickel",
      faucet: false,
    })).toBeNull();
  });
});
