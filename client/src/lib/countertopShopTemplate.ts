import type { CountertopFabricationSheet, FabricationPoint, FabricationRun } from "@/lib/countertopFabricationSheet";
import { fabricationLength } from "@/lib/countertopFabricationSheetPdf";
import type { QuoteCountertopCard } from "@/components/admin/countertopQuoteDisplay";
import type { SinkFixture } from "@/lib/design";
import {
  sinkForCutout,
  templateFaucetHole,
  templateSinkCutout,
  type TemplateFaucetHole,
  type TemplateSinkCutout,
} from "@/lib/countertopTemplateCutouts";

/**
 * Dimensioned shop template: one page per countertop piece, with the four slab
 * fields, overhang, seams the design already records, and Pelican cutouts.
 */

const ISLAND = new Set(["island", "raised-bar"]);

export type ShopPiece = {
  label: string;
  card: QuoteCountertopCard | null;
  lengthIn: number;
  depthIn: number;
  areaSqFt: number;
  outline: FabricationPoint[];
  overhangNote: string;
  continuityNote: string;
  sinks: TemplateSinkCutout[];
  faucets: TemplateFaucetHole[];
  cooktops: { label: string; alongIn: number | null; acrossIn: number | null; centerFromStartIn: number | null; centerFromFrontIn: number | null }[];
  seamNotes: string[];
};

export type ShopTemplate = {
  quoteLabel: string;
  pieces: ShopPiece[];
};

function cardFor(run: FabricationRun, cards: readonly QuoteCountertopCard[]): QuoteCountertopCard | null {
  const id = ISLAND.has(run.kind) ? "island" : "perimeter";
  return cards.find((card) => card.id === id) ?? null;
}

export function buildShopTemplate(input: {
  sheet: CountertopFabricationSheet;
  cards: readonly QuoteCountertopCard[];
  sinks?: readonly SinkFixture[];
  islandOverhangIn?: number | null;
  quoteLabel?: string;
}): ShopTemplate {
  const sinks = input.sinks ?? [];
  const pieces: ShopPiece[] = input.sheet.runs.map((run) => {
    const sinkCutouts = run.cutouts.filter((cutout) => cutout.kind === "sink").map((cutout) => {
      const sink = sinkForCutout(cutout, sinks);
      return { cutout: templateSinkCutout(cutout, sink), sink };
    });
    const island = ISLAND.has(run.kind);
    const overhang = island ? (input.islandOverhangIn ?? input.sheet.frontOverhangIn) : input.sheet.frontOverhangIn;
    const seamNotes = input.sheet.corners
      .filter((corner) => corner.runs.includes(run.label) && corner.runs.some((label) => label !== run.label))
      .map((corner) => `${corner.kind} with ${corner.runs.filter((label) => label !== run.label).join(" and ")}.`);
    return {
      label: run.label,
      card: cardFor(run, input.cards),
      lengthIn: run.lengthIn,
      depthIn: run.depthIn,
      areaSqFt: run.areaSqFt,
      outline: run.outline,
      overhangNote: island
        ? `${fabricationLength(overhang)} overhang on every side, past the cabinet.`
        : `Front edge includes a ${fabricationLength(overhang)} overhang past the cabinet face. The back edge sits against the wall.`,
      continuityNote: "One continuous top across adjoining base cabinets. It is not seamed at each cabinet.",
      sinks: sinkCutouts.map((item) => item.cutout),
      faucets: sinkCutouts.flatMap((item) => {
        const hole = templateFaucetHole(item.cutout, item.sink);
        return hole ? [hole] : [];
      }),
      cooktops: run.cutouts.filter((cutout) => cutout.kind === "cooktop").map((cutout) => ({
        label: cutout.label,
        alongIn: cutout.alongIn,
        acrossIn: cutout.acrossIn,
        centerFromStartIn: cutout.centerFromStartIn,
        centerFromFrontIn: cutout.centerFromFrontIn,
      })),
      seamNotes,
    };
  });
  for (const piece of pieces) {
    const siblings = pieces.filter((other) => other.card?.id && other.card.id === piece.card?.id).length;
    if (siblings > 1 && piece.card?.slabCount != null) {
      piece.seamNotes.push(`Slab count ${piece.card.slabCount} is for the whole ${piece.card.countertopName} countertop, across ${siblings} pieces.`);
    }
  }
  return { quoteLabel: input.quoteLabel ?? "Countertop quote", pieces };
}

function dxf(code: number, value: string | number): string {
  return `${code}\n${value}\n`;
}
function dxfText(layer: string, x: number, y: number, height: number, text: string): string {
  const safe = text.replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim().slice(0, 180);
  if (!safe) return "";
  return `0\nTEXT\n${dxf(8, layer)}${dxf(10, round(x))}${dxf(20, round(y))}${dxf(30, 0)}${dxf(40, height)}${dxf(1, safe)}`;
}
function dxfLine(layer: string, x1: number, y1: number, x2: number, y2: number): string {
  return `0\nLINE\n${dxf(8, layer)}${dxf(10, round(x1))}${dxf(20, round(y1))}${dxf(30, 0)}${dxf(11, round(x2))}${dxf(21, round(y2))}${dxf(31, 0)}`;
}
function dxfCircle(layer: string, x: number, y: number, radius: number): string {
  return `0\nCIRCLE\n${dxf(8, layer)}${dxf(10, round(x))}${dxf(20, round(y))}${dxf(30, 0)}${dxf(40, round(radius))}`;
}
const round = (value: number) => Math.round(value * 100) / 100;

/** R12 DXF. Front edge is Y = 0. Layers: SLAB, CUTOUT, FAUCET, DIM, TEXT. */
export function buildShopTemplateDxf(template: ShopTemplate): string {
  const entities: string[] = [];
  let origin = 0;
  template.pieces.forEach((piece, index) => {
    const left = origin;
    const outline = piece.outline.length >= 3 ? piece.outline : [
      { x: 0, y: 0 }, { x: piece.lengthIn, y: 0 }, { x: piece.lengthIn, y: piece.depthIn }, { x: 0, y: piece.depthIn },
    ];
    outline.forEach((point, i) => {
      const next = outline[(i + 1) % outline.length]!;
      entities.push(dxfLine("SLAB", left + point.x, point.y, left + next.x, next.y));
    });
    for (const sink of piece.sinks) {
      if (sink.centerFromStartIn == null || sink.centerFromFrontIn == null) continue;
      const x = left + sink.centerFromStartIn;
      const y = sink.centerFromFrontIn;
      const hw = sink.alongIn / 2;
      const hd = sink.acrossIn / 2;
      const corners = [[x - hw, y - hd], [x + hw, y - hd], [x + hw, y + hd], [x - hw, y + hd]];
      corners.forEach((corner, i) => {
        const next = corners[(i + 1) % 4]!;
        entities.push(dxfLine("CUTOUT", corner[0]!, corner[1]!, next[0]!, next[1]!));
      });
      entities.push(dxfText("TEXT", x - hw, y, 1.4, `${sink.sku ?? "SINK"} ${sink.alongIn} x ${sink.acrossIn}`));
    }
    for (const hole of piece.faucets) {
      entities.push(dxfCircle("FAUCET", left + hole.centerFromStartIn, hole.centerFromFrontIn, hole.diameterIn / 2));
      entities.push(dxfText("TEXT", left + hole.centerFromStartIn + hole.diameterIn, hole.centerFromFrontIn, 1.3, `${hole.sku} hole dia ${hole.diameterIn}`));
    }
    const lines = [
      `${index + 1}. ${piece.card?.countertopName ?? piece.label} — ${piece.label}`,
      `Slab name: ${piece.card?.slabName || "-"}`,
      `Slab size: ${piece.card?.slabSize || "-"}`,
      `Slab count: ${piece.card?.slabCount ?? "-"}`,
      piece.continuityNote,
      piece.overhangNote,
      ...piece.sinks.map((sink) => sink.note),
      ...piece.faucets.map((hole) => hole.note),
    ];
    lines.forEach((line, lineIndex) => entities.push(dxfText("TEXT", left, piece.depthIn + 6 + (lines.length - lineIndex) * 2.2, 1.6, line)));
    origin += Math.max(piece.lengthIn, 36) + 24;
  });
  return ["0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES", entities.join(""), "0", "ENDSEC", "0", "EOF", ""].join("\n");
}

export function shopTemplateFileName(quoteId: number, extension: "pdf" | "dxf"): string {
  return `countertop-quote-${quoteId}-shop-template.${extension}`;
}

export function shopTemplateMailto(input: { email: string; quoteId: number; template: ShopTemplate }): string {
  const subject = `Countertop template for quote #${input.quoteId}`;
  const body = [
    "Please quote this countertop from the attached template.",
    "",
    "The PDF and DXF downloaded with this draft. Attach both files before sending. Nothing was sent automatically.",
    "",
    ...input.template.pieces.map((piece) => [
      `${piece.card?.countertopName ?? piece.label} (${piece.label})`,
      `  Slab name: ${piece.card?.slabName || "—"}`,
      `  Slab size: ${piece.card?.slabSize || "—"}`,
      `  Slab count: ${piece.card?.slabCount ?? "—"}`,
      ...piece.sinks.map((sink) => `  ${sink.note}`),
      ...piece.faucets.map((hole) => `  ${hole.note}`),
    ].join("\n")),
  ].join("\n");
  return `mailto:${encodeURIComponent(input.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
