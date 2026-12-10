/**
 * Title suggestion for a document uploaded to the admin library.
 *
 * PDF: the embedded Title, unless it is blank or looks like a filename; then the
 * first line of text on page 1; then the cleaned filename. Anything else: the
 * cleaned filename. The result is only a suggestion: the form never replaces a
 * title the admin typed (see shouldApplyTitleSuggestion).
 */

export const LIBRARY_TITLE_MAX_LENGTH = 100;

/** What a PDF reader found. Either field may be missing. */
export type PdfTitleFacts = { metadataTitle?: string | null; firstLine?: string | null };
export type PdfTitleReader = (file: File) => Promise<PdfTitleFacts>;

/** Collapse whitespace, then cut to about 100 characters at a word boundary. */
export function tidyLibraryTitle(value: string | null | undefined): string {
  const text = (value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (text.length <= LIBRARY_TITLE_MAX_LENGTH) return text;
  const cut = text.slice(0, LIBRARY_TITLE_MAX_LENGTH + 1);
  const space = cut.lastIndexOf(" ");
  return (space >= LIBRARY_TITLE_MAX_LENGTH * 0.6 ? cut.slice(0, space) : cut.slice(0, LIBRARY_TITLE_MAX_LENGTH)).trim();
}

/** Blank, ends in .pdf, contains underscores, or is only digits and hyphens. */
export function looksLikeFilename(value: string | null | undefined): boolean {
  const text = (value ?? "").trim();
  if (!text) return true;
  if (/\.pdf$/i.test(text)) return true;
  if (text.includes("_")) return true;
  return /^[\d\s-]+$/.test(text);
}

/** A first line worth using: has letters, is not filename-like, and is not a page number. */
function usableFirstLine(value: string | null | undefined): string | null {
  const text = tidyLibraryTitle(value);
  if (text.length < 3 || !/[a-z]/i.test(text) || looksLikeFilename(text)) return null;
  if (/^page\s*\d+(\s*of\s*\d+)?$/i.test(text)) return null;
  return text;
}

/**
 * The filename as words: no extension, no upload timestamp prefix
 * ("1733840000000_", "20261210-", "2026-12-10_"), underscores and hyphens as
 * spaces. A name that is all lower case gets each word capitalised.
 */
export function cleanFilenameTitle(filename: string): string {
  let name = filename.replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]{1,5}$/i, "");
  name = name
    .replace(/^\d{10,14}[_\-\s]+/, "")
    .replace(/^\d{4}-?\d{2}-?\d{2}(?:[T_\-\s]?\d{2}-?\d{2}(?:-?\d{2})?)?[_\-\s]+/, "");
  let words = tidyLibraryTitle(name.replace(/[_\-.]+/g, " "));
  if (words && words === words.toLowerCase()) {
    words = words.replace(/\b([a-z])/g, (letter) => letter.toUpperCase());
  }
  return words || "Untitled document";
}

function isPdf(file: Pick<File, "name" | "type">): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

/**
 * The title for a chosen file: a PDF's embedded Title, else its first line,
 * else the cleaned filename. Null means the PDF could not be read at all, so
 * the caller keeps whatever title is already in the form. Never throws.
 */
export async function titleFromChosenFile(file: File, readPdf?: PdfTitleReader): Promise<string | null> {
  const fallback = cleanFilenameTitle(file.name);
  if (!isPdf(file) || !readPdf) return fallback;
  let facts: PdfTitleFacts;
  try {
    facts = await readPdf(file);
  } catch {
    return null;
  }
  const metadata = tidyLibraryTitle(facts?.metadataTitle);
  if (!looksLikeFilename(metadata)) return metadata;
  return usableFirstLine(facts?.firstLine) ?? fallback;
}

/** Like titleFromChosenFile, but an unreadable PDF gets the cleaned filename. */
export async function suggestLibraryTitle(file: File, readPdf?: PdfTitleReader): Promise<string> {
  return (await titleFromChosenFile(file, readPdf)) ?? cleanFilenameTitle(file.name);
}
