import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const pdfjs = vi.hoisted(() => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: vi.fn(),
}));
vi.mock("pdfjs-dist", () => pdfjs);
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({ default: "/assets/pdf.worker.min.mjs" }));

import { PDF_TITLE_READ_MAX_BYTES, firstTextLine, readPdfTitleInBrowser } from "./pdfTitleReader";

function fakeDocument(input: { title?: unknown; items?: Array<{ str?: string; hasEOL?: boolean }>; pageError?: boolean }) {
  const destroy = vi.fn(async () => undefined);
  const doc = {
    getMetadata: vi.fn(async () => ({ info: input.title === undefined ? {} : { Title: input.title } })),
    getPage: vi.fn(async () => {
      if (input.pageError) throw new Error("bad page");
      return { getTextContent: async () => ({ items: input.items ?? [] }) };
    }),
  };
  pdfjs.getDocument.mockReturnValue({ promise: Promise.resolve(doc), destroy });
  return { doc, destroy };
}

const pdf = (bytes = 10) => new File([new Uint8Array(bytes)], "guide.pdf", { type: "application/pdf" });

describe("firstTextLine", () => {
  it("joins items up to the end of a line and skips lines without three letters", () => {
    expect(firstTextLine([
      { str: "12", hasEOL: true },
      { str: "  ", hasEOL: true },
      { str: "Showroom ", hasEOL: false },
      { str: "Sales   Guide", hasEOL: true },
      { str: "Second line", hasEOL: true },
    ])).toBe("Showroom Sales Guide");
  });

  it("returns null when no line has words", () => {
    expect(firstTextLine([{ str: "1", hasEOL: true }, { str: "—", hasEOL: true }])).toBeNull();
    expect(firstTextLine([])).toBeNull();
  });
});

describe("readPdfTitleInBrowser", () => {
  beforeEach(() => {
    pdfjs.getDocument.mockReset();
    pdfjs.GlobalWorkerOptions.workerSrc = "";
  });

  it("returns the document Title and the first line of page 1, then frees the document", async () => {
    const { destroy } = fakeDocument({ title: "Website Improvement Proposal", items: [{ str: "Cover page", hasEOL: true }] });
    await expect(readPdfTitleInBrowser(pdf())).resolves.toEqual({
      metadataTitle: "Website Improvement Proposal",
      firstLine: "Cover page",
    });
    expect(pdfjs.GlobalWorkerOptions.workerSrc).toBe("/assets/pdf.worker.min.mjs");
    expect(pdfjs.getDocument).toHaveBeenCalledWith(expect.objectContaining({ isEvalSupported: false }));
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("keeps whatever it could read when one part fails", async () => {
    const { destroy } = fakeDocument({ title: 42, pageError: true });
    await expect(readPdfTitleInBrowser(pdf())).resolves.toEqual({ metadataTitle: null, firstLine: null });
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("does not open very large files", async () => {
    const big = pdf();
    Object.defineProperty(big, "size", { value: PDF_TITLE_READ_MAX_BYTES + 1 });
    await expect(readPdfTitleInBrowser(big)).resolves.toEqual({});
    expect(pdfjs.getDocument).not.toHaveBeenCalled();
  });

  it("loads pdf.js only inside the function, never at module load", () => {
    const source = readFileSync(new URL("./pdfTitleReader.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/^import [^;]*from "pdfjs-dist/m);
    expect(source).toContain('import("pdfjs-dist")');
    expect(source).toContain('import("pdfjs-dist/build/pdf.worker.min.mjs?url")');
  });
});
