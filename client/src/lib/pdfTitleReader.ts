import type { PdfTitleFacts } from "./libraryTitleSuggestion";

/**
 * Reads a PDF's title facts in the browser for the admin library upload screen.
 *
 * pdf.js (and its worker) are imported inside the function, so Vite splits them
 * into their own chunks that download only when an admin picks a PDF there.
 * Nothing here is imported by the storefront or checkout.
 *
 * Only the document info and page 1 are read. Any failure returns no facts, and
 * the caller falls back to the cleaned filename.
 */

/** Larger files are skipped; the filename suggestion is used instead. */
export const PDF_TITLE_READ_MAX_BYTES = 40 * 1024 * 1024;

type TextItem = { str?: string; hasEOL?: boolean };

/** The first line on the page with at least three letters, from pdf.js text items. */
export function firstTextLine(items: TextItem[]): string | null {
  let line = "";
  const lines: string[] = [];
  for (const item of items) {
    if (typeof item.str !== "string") continue;
    line += item.str;
    if (item.hasEOL) {
      lines.push(line);
      line = "";
    }
  }
  if (line) lines.push(line);
  for (const candidate of lines) {
    const text = candidate.replace(/\s+/g, " ").trim();
    if ((text.match(/\p{L}/gu) ?? []).length >= 3) return text;
  }
  return null;
}

export async function readPdfTitleInBrowser(file: File): Promise<PdfTitleFacts> {
  if (file.size > PDF_TITLE_READ_MAX_BYTES) return {};
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data, isEvalSupported: false });
  const doc = await task.promise;
  try {
    let metadataTitle: string | null = null;
    try {
      const meta = await doc.getMetadata();
      const title = (meta.info as { Title?: unknown } | undefined)?.Title;
      metadataTitle = typeof title === "string" ? title : null;
    } catch {
      metadataTitle = null;
    }
    let firstLine: string | null = null;
    try {
      const page = await doc.getPage(1);
      const content = await page.getTextContent();
      firstLine = firstTextLine(content.items as TextItem[]);
    } catch {
      firstLine = null;
    }
    return { metadataTitle, firstLine };
  } finally {
    await task.destroy();
  }
}
