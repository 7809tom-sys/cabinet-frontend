import type { FabricationPoint } from "@/lib/countertopFabricationSheet";
import { ensureJsPdf, fabricationLength } from "@/lib/countertopFabricationSheetPdf";
import { shopTemplateFileName, type ShopPiece, type ShopTemplate } from "@/lib/countertopShopTemplate";

const INK = "#111827";
const MUTED = "#4b5563";
const RULE = "#d1d5db";
const SLAB = "#eef2f6";
const FINISHED = "#1d4ed8";
const CUTOUT = "#b91c1c";
const FAUCET = "#1d4ed8";

type Doc = import("jspdf").jsPDF;
type JsPdfConstructor = typeof import("jspdf").jsPDF;
const em = "\u2014";
const field = (value: string | number | null | undefined) => (value == null || String(value).trim() === "" ? em : String(value));

function drawHeader(doc: Doc, template: ShopTemplate, piece: ShopPiece, index: number): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(INK);
  doc.text("Countertop template", 36, 34);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(MUTED);
  doc.text(`${template.quoteLabel}  ·  ${piece.label}  ·  ${index + 1} of ${template.pieces.length}`, 230, 32);
  doc.setDrawColor(RULE);
  doc.line(36, 42, 756, 42);
  const cells: [string, string][] = [
    ["Countertop name", piece.card?.countertopName ?? piece.label],
    ["Slab name", field(piece.card?.slabName)],
    ["Slab size", field(piece.card?.slabSize)],
    ["Slab count", piece.card?.slabCount == null ? em : String(piece.card.slabCount)],
  ];
  cells.forEach((cell, i) => {
    const x = 36 + i * 180;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(MUTED);
    doc.text(cell[0].toUpperCase(), x, 56);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(INK);
    doc.text(cell[1], x, 70);
  });
  doc.setFontSize(8);
  doc.setTextColor(MUTED);
  doc.text(`${fabricationLength(piece.lengthIn)} long × ${fabricationLength(piece.depthIn)} deep · ${piece.areaSqFt} sq ft`, 36, 86);
  return 96;
}

function drawPiece(doc: Doc, piece: ShopPiece) {
  const maxW = 700;
  const maxH = 250;
  const pad = 28;
  const scale = Math.min((maxW - pad * 2) / Math.max(piece.lengthIn, 1), (maxH - pad * 2) / Math.max(piece.depthIn, 1));
  const left = 36 + pad;
  const front = 108 + maxH - pad;
  const map = (point: FabricationPoint) => ({ x: left + point.x * scale, y: front - point.y * scale });
  const outline = piece.outline.length >= 3 ? piece.outline : [
    { x: 0, y: 0 }, { x: piece.lengthIn, y: 0 }, { x: piece.lengthIn, y: piece.depthIn }, { x: 0, y: piece.depthIn },
  ];
  const mapped = outline.map(map);
  doc.setFillColor(SLAB);
  doc.setDrawColor(INK);
  doc.setLineWidth(1);
  mapped.forEach((point, index) => {
    const next = mapped[(index + 1) % mapped.length]!;
    if (index === 0) doc.moveTo(point.x, point.y);
    doc.lineTo(next.x, next.y);
  });
  doc.close();
  doc.fill();
  mapped.forEach((point, index) => {
    const next = mapped[(index + 1) % mapped.length]!;
    doc.line(point.x, point.y, next.x, next.y);
  });
  doc.setDrawColor(FINISHED);
  doc.setLineWidth(2);
  outline.forEach((point, index) => {
    const next = outline[(index + 1) % outline.length]!;
    if (point.y > 0.4 || next.y > 0.4) return;
    const from = map(point);
    const to = map(next);
    doc.line(from.x, from.y, to.x, to.y);
  });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(FINISHED);
  doc.text("FRONT", left + (piece.lengthIn * scale) / 2, front + 12, { align: "center" });
  doc.setTextColor(MUTED);
  doc.setFont("helvetica", "normal");
  doc.text(fabricationLength(piece.lengthIn), left + (piece.lengthIn * scale) / 2, front + 24, { align: "center" });

  const openings = [
    ...piece.sinks.map((sink) => ({ ...sink, kind: "sink" as const, color: CUTOUT })),
    ...piece.cooktops.map((cook) => ({ ...cook, kind: "cooktop" as const, color: CUTOUT, alongIn: cook.alongIn ?? 0, acrossIn: cook.acrossIn ?? 0 })),
  ];
  for (const opening of openings) {
    if (opening.centerFromStartIn == null || opening.centerFromFrontIn == null || !(opening.alongIn > 0) || !(opening.acrossIn > 0)) continue;
    const center = map({ x: opening.centerFromStartIn, y: opening.centerFromFrontIn });
    const w = opening.alongIn * scale;
    const h = opening.acrossIn * scale;
    doc.setDrawColor(opening.color);
    doc.setFillColor("#ffffff");
    doc.setLineWidth(1.1);
    doc.rect(center.x - w / 2, center.y - h / 2, w, h, "FD");
    doc.setFontSize(7);
    doc.setTextColor(opening.color);
    const sku = "sku" in opening && opening.sku ? opening.sku : opening.kind === "cooktop" ? "COOKTOP" : "SINK";
    doc.text(sku, center.x, center.y - 2, { align: "center" });
    doc.text(`${fabricationLength(opening.alongIn)} × ${fabricationLength(opening.acrossIn)}`, center.x, center.y + 8, { align: "center" });
  }
  doc.setDrawColor(FAUCET);
  for (const hole of piece.faucets) {
    const center = map({ x: hole.centerFromStartIn, y: hole.centerFromFrontIn });
    const radius = Math.max((hole.diameterIn / 2) * scale, 2.5);
    doc.circle(center.x, center.y, radius, "S");
    doc.setFontSize(6.5);
    doc.setTextColor(FAUCET);
    const diameter = Math.abs(hole.diameterIn - 1.875) < 0.001 ? "1 7/8\"" : fabricationLength(hole.diameterIn);
    doc.text(`${hole.sku}  Ø${diameter}`, center.x + radius + 6, center.y - 2);
  }
}

function drawNotes(doc: Doc, piece: ShopPiece) {
  const lines = [piece.continuityNote, piece.overhangNote, ...piece.sinks.map((sink) => sink.note), ...piece.faucets.map((hole) => hole.note), ...piece.seamNotes];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(INK);
  let y = 430;
  for (const line of lines) {
    const wrapped = doc.splitTextToSize(`• ${line}`, 720) as string[];
    if (y > 560) break;
    doc.text(wrapped, 36, y);
    y += wrapped.length * 10;
  }
}

export function buildShopTemplatePdf(template: ShopTemplate, jsPDFConstructor?: JsPdfConstructor): Doc {
  if (!jsPDFConstructor) throw new Error("Call ensureJsPdf() before building a shop template PDF.");
  const doc = new jsPDFConstructor({ orientation: "landscape", unit: "pt", format: "letter" });
  if (template.pieces.length === 0) {
    doc.setFontSize(14);
    doc.text("Countertop template", 36, 48);
    doc.setFontSize(11);
    doc.text("This quote has no countertop piece to draw.", 36, 72);
    return doc;
  }
  template.pieces.forEach((piece, index) => {
    if (index > 0) doc.addPage();
    drawHeader(doc, template, piece, index);
    drawPiece(doc, piece);
    drawNotes(doc, piece);
  });
  return doc;
}

export async function downloadShopTemplatePdf(template: ShopTemplate, quoteId: number): Promise<string> {
  const fileName = shopTemplateFileName(quoteId, "pdf");
  const JsPdf = await ensureJsPdf();
  buildShopTemplatePdf(template, JsPdf).save(fileName);
  return fileName;
}
