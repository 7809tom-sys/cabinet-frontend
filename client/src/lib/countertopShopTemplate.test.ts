import { describe, expect, it } from "vitest";
import { buildCountertopFabricationSheet } from "./countertopFabricationSheet";
import { quoteRoomSnapshot } from "./countertopQuoteSnapshot";
import { formatQuoteCountertopCard, quoteCountertopCards } from "@/components/admin/countertopQuoteDisplay";
import { buildShopTemplate, buildShopTemplateDxf } from "./countertopShopTemplate";
import { buildShopTemplatePdf } from "./countertopShopTemplatePdf";
import { ensureJsPdf } from "./countertopFabricationSheetPdf";
import { verifiedPelicanFaucetProfile, verifiedPelicanSinkProfile } from "./pelicanFixtureProfiles";
import { nonApronSinkDeckPlacement, type IslandZone, type PlacedCabinet, type RoomData, type SinkFixture } from "./design";

const room: RoomData = { width: 144, depth: 120, ceilingHeight: 96 };
const now = new Date("2026-11-26T18:00:00Z");
const base = (overrides: Partial<PlacedCabinet>): PlacedCabinet => ({
  uid: "base", cabinetId: 1, masterCode: "B-36", description: '36" Base', category: "Base",
  placement: "base", x: 0, y: 0, width: 36, depth: 24, height: 34.5, rotation: 0, ...overrides,
});

describe("Pelican catalog cutouts", () => {
  it("reads the 2026 workstation sinks and the PL-8237 deck hole", () => {
    const stainless = verifiedPelicanSinkProfile("PL-WS4519 R0 16g");
    expect(stainless).toMatchObject({
      pelicanCode: "PL-WS4519",
      exteriorWidthIn: 45, exteriorDepthIn: 19, exteriorHeightIn: 10,
      bowlWidthIn: 43, bowlDepthIn: 17, bowlHeightIn: 9.5,
      apronFront: false,
    });
    const fireclay = verifiedPelicanSinkProfile("PL-FC3118WS");
    expect(fireclay).toMatchObject({
      exteriorWidthIn: 31.25, exteriorDepthIn: 18.25, exteriorHeightIn: 10.125,
      bowlWidthIn: 30.25, bowlDepthIn: 17.25, bowlHeightIn: 10.125,
      apronFront: true,
    });
    expect(verifiedPelicanFaucetProfile("PL-8237 BN")).toMatchObject({
      installation: "single-hole",
      baseDiameterIn: 1.875,
      maxDeckThicknessIn: 1.375,
      overallHeightIn: 12.8125,
      spoutLengthIn: 7.0625,
    });
  });
});

describe("shop template from a saved test kitchen", () => {
  const placed: PlacedCabinet[] = [
    base({ uid: "back-1", x: 0, wallId: "top", wallOffset: 0 }),
    base({ uid: "back-2", x: 36, wallId: "top", wallOffset: 36 }),
    base({ uid: "back-3", x: 72, wallId: "top", wallOffset: 72 }),
    base({ uid: "back-4", x: 108, wallId: "top", wallOffset: 108 }),
    base({ uid: "front-1", masterCode: "B-54", x: 0, y: 96, width: 54, wallId: "bottom", wallOffset: 0 }),
    base({ uid: "sb-36", masterCode: "SB36", description: '36" Sink Base', x: 54, y: 96, width: 36, wallId: "bottom", wallOffset: 54 }),
    base({ uid: "front-2", masterCode: "B-54", x: 90, y: 96, width: 54, wallId: "bottom", wallOffset: 90 }),
    base({ uid: "island-base", masterCode: "B-48", x: 48, y: 46, width: 48, islandFace: "front" }),
  ];
  const sinkBase = placed.find((cabinet) => cabinet.uid === "sb-36")!;
  const deck = nonApronSinkDeckPlacement(sinkBase, room, { width: 45, depth: 19 }, 2);
  const sinks: SinkFixture[] = [{
    uid: "sink-1", type: "single", x: deck.x, y: deck.y, width: deck.planWidth, depth: deck.planDepth,
    faucet: true, wallSide: "bottom", cabinetUid: "sb-36", sourceWidth: 45, sourceDepth: 19,
    pelicanCode: "PL-WS4519 R0 16g", pelicanProductName: "PL-WS4519 R0 Workstation Sink",
    pelicanFaucetProductName: "PL-8237 BN", faucetRearDeckOffsetIn: 1.25, frontSetbackIn: 2,
  }];
  const island: IslandZone = { x: 48, y: 46, width: 48, depth: 24, activeFace: "front" };
  const input = {
    room, placed, island, sinks, edgeProfileId: "eased", now,
    selectedSurfaces: [
      { id: 1, name: "Calacatta Gold", category: "Quartz Slabs (Countertops)", size: '126" x 63"', countertopScope: "perimeter" as const },
      { id: 2, name: "Absolute Black", category: "Quartz Slabs (Countertops)", size: '126" x 63"', countertopScope: "island" as const },
    ],
  };

  it("saves the plan and prints name, slab count, size and name, plus the Pelican cutout", async () => {
    expect(deck.ok).toBe(true);
    expect(deck.frontSetbackIn).toBe(2);
    const sheet = buildCountertopFabricationSheet(input);
    const back = sheet.runs.filter((run) => run.label.startsWith("Back wall"));
    expect(back).toHaveLength(1);
    expect(back[0]!.lengthIn).toBe(144);

    const snapshot = quoteRoomSnapshot(room, input);
    const quote = { id: 42, roomData: snapshot, placedCabinets: placed };
    const cards = quoteCountertopCards(quote);
    expect(cards.map(formatQuoteCountertopCard)).toEqual([
      expect.stringContaining("Perimeter · Calacatta Gold · 126\" x 63\""),
      expect.stringContaining("Island · Absolute Black · 126\" x 63\""),
    ]);
    for (const card of cards) {
      expect(card.slabName).toBeTruthy();
      expect(card.slabSize).toBeTruthy();
      expect(card.slabCount).toBeGreaterThan(0);
    }

    const template = buildShopTemplate({ sheet, cards, sinks, islandOverhangIn: 1.5, quoteLabel: "Countertop quote #42" });
    const front = template.pieces.find((piece) => piece.label === "Front wall")!;
    expect(front.sinks[0]).toMatchObject({ sku: "PL-WS4519", alongIn: 43, acrossIn: 17, source: "pelican-interior" });
    expect(front.sinks[0]!.frontSetbackIn).toBeGreaterThanOrEqual(2);
    expect(front.sinks[0]!.frontSetbackIn).toBeLessThanOrEqual(2.5);
    expect(front.faucets[0]).toMatchObject({ sku: "PL-8237 BN", diameterIn: 1.875 });
    expect(front.faucets[0]!.centerFromFrontIn).toBeGreaterThan(front.sinks[0]!.centerFromFrontIn!);
    expect(front.continuityNote).toMatch(/adjoining base/);

    const dxf = buildShopTemplateDxf(template);
    expect(dxf).toContain("PL-WS4519");
    expect(dxf).toContain("PL-8237 BN");
    expect(dxf).toContain("CIRCLE");
    expect(dxf).toContain("Calacatta Gold");

    const pdf = buildShopTemplatePdf(template, await ensureJsPdf());
    expect(pdf.getNumberOfPages()).toBe(template.pieces.length);
    const bytes = Buffer.from(pdf.output("arraybuffer"));
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const text = bytes.toString("latin1");
    expect(text).toContain("PL-WS4519");
    expect(text).toContain("PL-8237");
    expect(text).toContain("Calacatta Gold");
  });
});
