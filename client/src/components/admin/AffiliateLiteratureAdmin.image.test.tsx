// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LITERATURE_MAX_BYTES } from "@/lib/literatureVideo";

const hook = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  uploads: [] as Array<Record<string, unknown>>,
  signed: [] as Array<{ id: number }>,
  nextSigned: null as null | ((id: number) => { url: string; filename: string | null; mimeType: string | null } | Promise<never>),
}));

vi.mock("@/lib/libraryAdminProcedures", async () => {
  const actual = await vi.importActual<typeof import("@/lib/libraryAdminProcedures")>("@/lib/libraryAdminProcedures");
  return {
    ...actual,
    useAffiliateLiteratureAdmin: () => ({
      utils: {
        affiliateLiterature: { adminList: { invalidate: () => Promise.resolve() } },
        affiliateResources: {
          adminSignedFile: {
            fetch: async (input: { id: number }) => {
              hook.signed.push(input);
              if (!hook.nextSigned) {
                return { url: "https://signed.example/finish.png?token=1", filename: "finish.png", mimeType: "image/png" };
              }
              return hook.nextSigned(input.id);
            },
          },
        },
      },
      list: { data: hook.rows, isLoading: false, error: null },
      upload: {
        useMutation: (options?: { onSuccess?: (result: { id: number; url: string }, input: Record<string, unknown>) => void }) => ({
          mutate: (input: Record<string, unknown>) => {
            hook.uploads.push(input);
            options?.onSuccess?.({ id: 60, url: "/manus-storage/library-documents/private.png" }, input);
          },
          mutateAsync: async () => undefined,
          isPending: false,
        }),
      },
      update: { useMutation: () => ({ mutate: () => undefined, mutateAsync: async () => undefined, isPending: false }) },
      remove: { useMutation: () => ({ mutate: () => undefined, mutateAsync: async () => undefined, isPending: false }) },
    }),
  };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";
import AffiliateLiteratureAdmin from "./AffiliateLiteratureAdmin";

const toastError = toast.error as ReturnType<typeof vi.fn>;

function imageRow(id: number, filename: string, mimeType: string, title: string) {
  return {
    id,
    title,
    description: null,
    category: "Sales",
    filename,
    url: `/manus-storage/library-documents/${filename}`,
    mimeType,
    sizeBytes: 120_000,
    isPublished: true,
    sortOrder: id,
    visibility: "affiliate",
    documentRole: "literature",
  };
}

beforeEach(() => {
  hook.rows = [];
  hook.uploads = [];
  hook.signed = [];
  hook.nextSigned = null;
  toastError.mockReset();
});

afterEach(() => {
  cleanup();
});

async function chooseFile(file: File) {
  await act(async () => {
    fireEvent.change(screen.getByLabelText("Document"), { target: { files: [file] } });
  });
}

describe("admin literature image upload", () => {
  it("accepts PNG, JPG, and WebP in the file picker and says so", () => {
    render(<AffiliateLiteratureAdmin />);
    const input = screen.getByLabelText("Document") as HTMLInputElement;
    expect(input.accept).toContain(".pdf,.docx,.xlsx,.pptx,.txt,application/pdf");
    expect(input.accept).toContain(".mp4,video/mp4");
    expect(input.accept).toContain(".png,.jpg,.jpeg,.webp,.avif,image/png,image/jpeg,image/webp,image/avif");
    expect(screen.getByText("PDF, DOCX, XLSX, PPTX, TXT, PNG, JPG, WebP, AVIF, or MP4 up to 24 MB.")).toBeTruthy();
  });

  it.each([
    { name: "showroom-finish.png", type: "", mime: "image/png", label: "PNG image" },
    { name: "showroom-finish.jpg", type: "", mime: "image/jpeg", label: "JPG image" },
    { name: "showroom-finish.jpeg", type: "image/jpg", mime: "image/jpeg", label: "JPG image" },
    { name: "showroom-finish.webp", type: "image/webp", mime: "image/webp", label: "WebP image" },
  ])("uploads $name as $mime", async ({ name, type, mime, label }) => {
    render(<AffiliateLiteratureAdmin />);
    await chooseFile(new File(["image-bytes"], name, { type }));
    expect(screen.getByTestId("library-selected-file").textContent).toContain(label);
    expect(screen.getByTestId("library-selected-file").textContent).toContain(name);
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Showroom Finish");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add to library/i }));
    });
    await waitFor(() => expect(hook.uploads).toHaveLength(1));
    expect(hook.uploads[0]).toMatchObject({ filename: name, mimeType: mime });
    expect(String(hook.uploads[0].dataBase64).startsWith("data:")).toBe(true);
    expect(screen.queryByTestId("literature-image")).toBeNull();
    expect(screen.queryByTestId("literature-video")).toBeNull();
    expect(document.body.innerHTML).not.toContain("/manus-storage/library-documents/private.png");
  });

  it("shows a friendly error and does not upload an image over 24 MB", async () => {
    render(<AffiliateLiteratureAdmin />);
    const file = new File(["x"], "big-finish.png", { type: "image/png" });
    Object.defineProperty(file, "size", { value: LITERATURE_MAX_BYTES + 1 });
    await chooseFile(file);
    expect(screen.getByTestId("library-file-error").textContent).toMatch(/24 MB or smaller/);
    expect(toastError).toHaveBeenCalled();
    expect((screen.getByRole("button", { name: /add to library/i }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /add to library/i }));
    expect(hook.uploads).toHaveLength(0);
  });

  it("rejects SVG and HEIC with a clear message and does not upload them", async () => {
    render(<AffiliateLiteratureAdmin />);
    await chooseFile(new File(["<svg></svg>"], "logo.svg", { type: "image/svg+xml" }));
    expect(screen.getByTestId("library-file-error").textContent).toMatch(/PNG, JPG, WebP, or AVIF/);
    expect(screen.getByTestId("library-file-error").textContent).toMatch(/SVG/);
    expect(screen.getByTestId("library-file-error").textContent).toMatch(/HEIC/);
    expect((screen.getByRole("button", { name: /add to library/i }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    hook.uploads = [];
    toastError.mockReset();
    render(<AffiliateLiteratureAdmin />);
    await chooseFile(new File(["heic"], "photo.heic", { type: "" }));
    expect(screen.getByTestId("library-file-error").textContent).toMatch(/HEIC/);
    fireEvent.click(screen.getByRole("button", { name: /add to library/i }));
    expect(hook.uploads).toHaveLength(0);
  });
});

describe("admin literature image preview", () => {
  let openSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    hook.rows = [
      imageRow(31, "showroom-finish.png", "image/png", "Shaker door"),
      imageRow(32, "showroom-finish.jpg", "image/jpeg", "Slab door"),
      imageRow(33, "showroom-finish.jpeg", "image/jpg", "Raised panel"),
      imageRow(34, "showroom-finish.webp", "image/webp", "WebP swatch"),
      imageRow(8, "brochure.pdf", "application/pdf", "Sales brochure"),
    ];
    openSpy = vi.spyOn(window, "open").mockReturnValue(null);
  });

  afterEach(() => {
    openSpy.mockRestore();
  });

  it("shows an image icon for PNG, JPG, and WebP and views the signed URL inline", async () => {
    hook.nextSigned = async (id) => {
      if (id === 8) return { url: "https://signed.example/brochure.pdf?token=pdf", filename: "brochure.pdf", mimeType: "application/pdf" };
      const row = hook.rows.find((item) => item.id === id);
      const filename = String(row?.filename ?? "finish.png");
      return { url: `https://signed.example/${filename}?token=img`, filename, mimeType: String(row?.mimeType ?? "image/png") };
    };
    render(<AffiliateLiteratureAdmin />);
    expect(screen.getByTestId("library-image-icon-31")).toBeTruthy();
    expect(screen.getByTestId("library-image-icon-32")).toBeTruthy();
    expect(screen.getByTestId("library-image-icon-33")).toBeTruthy();
    expect(screen.getByTestId("library-image-icon-34")).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Shaker door" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Slab door" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View Raised panel" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "View WebP swatch" })).toBeTruthy();
    expect(screen.queryByTestId("library-video-icon-31")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "View Shaker door" }));
    await waitFor(() => expect(screen.getByTestId("literature-image")).toBeTruthy());
    const image = screen.getByTestId("literature-image") as HTMLImageElement;
    expect(image.getAttribute("src")).toBe("https://signed.example/showroom-finish.png?token=img");
    expect(image.getAttribute("alt")).toBe("Shaker door");
    expect(image.hasAttribute("crossorigin")).toBe(false);
    expect(image.outerHTML.toLowerCase()).not.toContain("crossorigin");
    expect(image.outerHTML).not.toContain("/manus-storage/");
    expect(screen.getByTestId("library-admin-image").textContent).toContain("Viewing Shaker door");
    expect(openSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId("literature-video")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "View Slab door" }));
    await waitFor(() => expect(screen.getByTestId("literature-image").getAttribute("src")).toBe("https://signed.example/showroom-finish.jpg?token=img"));
    fireEvent.click(screen.getByRole("button", { name: "View Raised panel" }));
    await waitFor(() => expect(screen.getByTestId("literature-image").getAttribute("src")).toBe("https://signed.example/showroom-finish.jpeg?token=img"));
    fireEvent.click(screen.getByRole("button", { name: "View WebP swatch" }));
    await waitFor(() => expect(screen.getByTestId("literature-image").getAttribute("src")).toBe("https://signed.example/showroom-finish.webp?token=img"));
    expect(openSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Open Sales brochure" }));
    await waitFor(() => expect(openSpy).toHaveBeenCalledWith(
      "https://signed.example/brochure.pdf?token=pdf",
      "_blank",
      "noopener,noreferrer",
    ));
    expect(screen.queryByTestId("literature-image")).toBeNull();
  });
});
