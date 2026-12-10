// @vitest-environment jsdom
/**
 * Choosing a file sets the Title: the PDF's embedded Title, then its first line
 * of text, then the cleaned filename. It replaces a title typed before the pick;
 * an edit made after the pick is kept. A PDF that cannot be read keeps the typed
 * title and still uploads.
 */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanFilenameTitle,
  looksLikeFilename,
  titleFromChosenFile,
  suggestLibraryTitle,
  tidyLibraryTitle,
  type PdfTitleReader,
} from "@/lib/libraryTitleSuggestion";

const h = vi.hoisted(() => ({ uploads: [] as Array<Record<string, unknown>> }));

vi.mock("@/lib/libraryAdminProcedures", () => ({
  toLibraryDocument: (row: unknown) => row,
  useAffiliateLiteratureAdmin: () => ({
    utils: { affiliateLiterature: { adminList: { invalidate: vi.fn() } }, affiliateResources: { adminSignedFile: { fetch: vi.fn() } } },
    list: { data: [], isLoading: false, error: null },
    upload: { useMutation: () => ({ mutate: (input: Record<string, unknown>) => h.uploads.push(input), isPending: false }) },
    update: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
    remove: { useMutation: () => ({ mutate: vi.fn(), isPending: false }) },
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import AffiliateLiteratureAdmin from "./AffiliateLiteratureAdmin";

const pdf = (name: string) => new File(["%PDF-1.7 test"], name, { type: "application/pdf" });
const reader = (facts: { metadataTitle?: string | null; firstLine?: string | null }): PdfTitleReader => async () => facts;

describe("title suggestion rules", () => {
  it("uses the PDF's embedded Title", async () => {
    await expect(suggestLibraryTitle(pdf("1733840000000_wip.pdf"), reader({ metadataTitle: "  Website   Improvement Proposal ", firstLine: "Cover" })))
      .resolves.toBe("Website Improvement Proposal");
  });

  it("falls back to the first line when the Title is blank or filename-like", async () => {
    const firstLine = "Showroom Sales Guide";
    for (const metadataTitle of ["", null, "Microsoft Word - guide.pdf", "showroom_guide_v2", "2026-12-10", "20261210"]) {
      await expect(suggestLibraryTitle(pdf("guide.pdf"), reader({ metadataTitle, firstLine }))).resolves.toBe(firstLine);
    }
  });

  it("falls back to the cleaned filename when the text is unusable", async () => {
    for (const firstLine of ["", "12", "Page 1 of 4", "scan_0001.pdf", null]) {
      await expect(suggestLibraryTitle(pdf("1733840000000_kitchen-design_checklist.pdf"), reader({ metadataTitle: "", firstLine })))
        .resolves.toBe("Kitchen Design Checklist");
    }
  });

  it("uses the cleaned filename for non-PDF uploads without reading them", async () => {
    const readPdf = vi.fn();
    const docx = new File(["x"], "2026-12-10_dealer_price-sheet.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    await expect(suggestLibraryTitle(docx, readPdf)).resolves.toBe("Dealer Price Sheet");
    expect(readPdf).not.toHaveBeenCalled();
  });

  it("survives a corrupt PDF", async () => {
    const broken: PdfTitleReader = async () => { throw new Error("Invalid PDF structure"); };
    await expect(suggestLibraryTitle(pdf("broken_file.pdf"), broken)).resolves.toBe("Broken File");
  });

  it("cleans filenames, keeps capitals the author chose, and trims to about 100 characters", () => {
    expect(cleanFilenameTitle("1733840000000_KBIS-Booth_Plan.pdf")).toBe("KBIS Booth Plan");
    expect(cleanFilenameTitle("20261210T0930-show_room.pdf")).toBe("Show Room");
    expect(cleanFilenameTitle(".pdf")).toBe("Untitled document");
    const long = tidyLibraryTitle("word ".repeat(40));
    expect(long.length).toBeLessThanOrEqual(100);
    expect(long.endsWith(" ")).toBe(false);
    expect(looksLikeFilename("Kitchen Guide")).toBe(false);
  });

  it("reports an unreadable PDF as null instead of guessing from the filename", async () => {
    await expect(titleFromChosenFile(pdf("broken_file.pdf"), async () => { throw new Error("bad xref"); })).resolves.toBeNull();
    await expect(titleFromChosenFile(pdf("guide.pdf"), reader({ metadataTitle: "", firstLine: "" }))).resolves.toBe("Guide");
    await expect(titleFromChosenFile(new File(["x"], "price_sheet.xlsx"))).resolves.toBe("Price Sheet");
  });
});

describe("upload form", () => {
  afterEach(() => {
    cleanup();
    h.uploads = [];
  });

  const titleInput = () => screen.getByLabelText("Title") as HTMLInputElement;
  async function choose(file: File) {
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Document"), { target: { files: [file] } });
    });
  }

  it("puts the suggestion in the Title field as an editable suggestion", async () => {
    render(<AffiliateLiteratureAdmin readPdfTitle={reader({ metadataTitle: "Showroom Sales Guide" })} />);
    await choose(pdf("x_1.pdf"));
    expect(titleInput().value).toBe("Showroom Sales Guide");
    expect(screen.getByTestId("library-title-suggested")).toBeTruthy();
    fireEvent.change(titleInput(), { target: { value: "Showroom Guide 2027" } });
    expect(titleInput().value).toBe("Showroom Guide 2027");
    expect(screen.queryByTestId("library-title-suggested")).toBeNull();
  });

  it("replaces a title the admin typed before picking the file", async () => {
    render(<AffiliateLiteratureAdmin readPdfTitle={reader({ metadataTitle: "Showroom Sales Guide" })} />);
    fireEvent.change(titleInput(), { target: { value: "My title" } });
    await choose(pdf("guide.pdf"));
    expect(titleInput().value).toBe("Showroom Sales Guide");
    expect(screen.getByTestId("library-title-suggested")).toBeTruthy();
  });

  it("keeps an edit made after the pick, until a different file is picked", async () => {
    let titleFor = "Showroom Sales Guide";
    render(<AffiliateLiteratureAdmin readPdfTitle={async () => ({ metadataTitle: titleFor })} />);
    await choose(pdf("guide.pdf"));
    fireEvent.change(titleInput(), { target: { value: "Showroom Guide 2027" } });
    expect(titleInput().value).toBe("Showroom Guide 2027");
    titleFor = "Kitchen Design Checklist";
    await choose(pdf("checklist.pdf"));
    expect(titleInput().value).toBe("Kitchen Design Checklist");
  });

  it("keeps an edit typed while the PDF is still being read", async () => {
    let finish: (facts: { metadataTitle: string }) => void = () => {};
    render(<AffiliateLiteratureAdmin readPdfTitle={() => new Promise((resolve) => { finish = resolve; })} />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText("Document"), { target: { files: [pdf("guide.pdf")] } });
    });
    fireEvent.change(titleInput(), { target: { value: "Typed while reading" } });
    await act(async () => { finish({ metadataTitle: "Showroom Sales Guide" }); });
    expect(titleInput().value).toBe("Typed while reading");
  });

  it("keeps the typed title when the PDF cannot be read, and still allows upload", async () => {
    render(<AffiliateLiteratureAdmin readPdfTitle={async () => { throw new Error("bad xref"); }} />);
    fireEvent.change(titleInput(), { target: { value: "My typed title" } });
    await choose(pdf("1733840000000_damaged_brochure.pdf"));
    expect(titleInput().value).toBe("My typed title");
    expect(screen.queryByTestId("library-title-suggested")).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Add to library/ }));
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(h.uploads).toHaveLength(1);
    expect(h.uploads[0]).toMatchObject({ title: "My typed title", filename: "1733840000000_damaged_brochure.pdf" });
  });

  it("replaces its own untouched suggestion when a different file is chosen", async () => {
    render(<AffiliateLiteratureAdmin />);
    await choose(new File(["x"], "first_file.txt", { type: "text/plain" }));
    expect(titleInput().value).toBe("First File");
    await choose(new File(["x"], "second-file.txt", { type: "text/plain" }));
    expect(titleInput().value).toBe("Second File");
  });

  it("an unreadable PDF with a blank Title box is titled from its filename", async () => {
    render(<AffiliateLiteratureAdmin readPdfTitle={async () => { throw new Error("bad xref"); }} />);
    await choose(pdf("1733840000000_damaged_brochure.pdf"));
    expect(titleInput().value).toBe("Damaged Brochure");
  });
});
