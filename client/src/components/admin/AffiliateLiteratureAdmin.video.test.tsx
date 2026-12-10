// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LITERATURE_MAX_BYTES } from "@/lib/literatureVideo";

const hook = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  uploads: [] as Array<Record<string, unknown>>,
  signed: [] as Array<{ id: number }>,
  nextSigned: null as null | ((id: number) => { url: string; filename: string | null; mimeType: string | null } | Promise<never>),
  isPending: false,
  invalidated: 0,
}));

vi.mock("@/lib/libraryAdminProcedures", async () => {
  const actual = await vi.importActual<typeof import("@/lib/libraryAdminProcedures")>("@/lib/libraryAdminProcedures");
  return {
    ...actual,
    useAffiliateLiteratureAdmin: () => ({
      utils: {
        affiliateLiterature: {
          adminList: {
            invalidate: () => {
              hook.invalidated += 1;
              return Promise.resolve();
            },
          },
        },
        affiliateResources: {
          adminSignedFile: {
            fetch: async (input: { id: number }) => {
              hook.signed.push(input);
              if (!hook.nextSigned) {
                return { url: "https://signed.example/default.mp4?token=1", filename: "tour.mp4", mimeType: "video/mp4" };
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
            options?.onSuccess?.({ id: 50, url: "/manus-storage/library-documents/private.mp4" }, input);
          },
          mutateAsync: async () => undefined,
          isPending: hook.isPending,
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

function videoRow() {
  return {
    id: 4,
    title: "Showroom walkthrough",
    description: "A tour of the showroom.",
    category: "Sales",
    filename: "showroom-walkthrough.mp4",
    url: "/manus-storage/library-documents/showroom-walkthrough.mp4",
    mimeType: "video/mp4",
    sizeBytes: 8_000_000,
    isPublished: true,
    sortOrder: 1,
    visibility: "affiliate",
    documentRole: "literature",
  };
}

function pdfRow() {
  return {
    id: 8,
    title: "Sales brochure",
    description: null,
    category: "Sales",
    filename: "brochure.pdf",
    url: "/manus-storage/library-documents/brochure.pdf",
    mimeType: "application/pdf",
    sizeBytes: 2048,
    isPublished: true,
    sortOrder: 2,
    visibility: "affiliate",
    documentRole: "literature",
  };
}

beforeEach(() => {
  hook.rows = [];
  hook.uploads = [];
  hook.signed = [];
  hook.nextSigned = null;
  hook.isPending = false;
  hook.invalidated = 0;
  toastError.mockReset();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function chooseFile(file: File) {
  await act(async () => {
    fireEvent.change(screen.getByLabelText("Document"), { target: { files: [file] } });
  });
}

describe("admin literature MP4 upload", () => {
  it("accepts MP4 and shows the selected file", async () => {
    render(<AffiliateLiteratureAdmin />);
    const input = screen.getByLabelText("Document") as HTMLInputElement;
    expect(input.accept).toContain(".mp4");
    expect(input.accept).toContain("video/mp4");
    const file = new File(["video-bytes"], "showroom-walkthrough.mp4", { type: "" });
    await chooseFile(file);
    expect(screen.getByTestId("library-selected-file").textContent).toContain("MP4 video");
    expect(screen.getByTestId("library-selected-file").textContent).toContain("showroom-walkthrough.mp4");
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Showroom Walkthrough");
  });

  it("uploads video/mp4 with the affiliate library flag and does not play the private url", async () => {
    render(<AffiliateLiteratureAdmin />);
    const file = new File(["video-bytes"], "showroom-walkthrough.mp4", { type: "" });
    await chooseFile(file);
    fireEvent.click(document.getElementById("affiliate-literature-new-affiliate-library")!);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add to library/i }));
    });
    await waitFor(() => expect(hook.uploads).toHaveLength(1));
    expect(hook.uploads[0]).toMatchObject({
      title: "Showroom Walkthrough",
      filename: "showroom-walkthrough.mp4",
      mimeType: "video/mp4",
      inAffiliateLibrary: true,
      reference: false,
    });
    expect(String(hook.uploads[0].dataBase64).startsWith("data:")).toBe(true);
    expect(screen.queryByTestId("literature-video")).toBeNull();
    expect(document.body.innerHTML).not.toContain("/manus-storage/library-documents/private.mp4");
  });

  it("sends video/mp4 when the file input already reports that type", async () => {
    render(<AffiliateLiteratureAdmin />);
    await chooseFile(new File(["video-bytes"], "tour.mp4", { type: "video/mp4" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add to library/i }));
    });
    await waitFor(() => expect(hook.uploads[0]?.mimeType).toBe("video/mp4"));
  });

  it("shows a friendly error and does not upload a file over 24 MB", async () => {
    render(<AffiliateLiteratureAdmin />);
    const file = new File(["x"], "big-tour.mp4", { type: "video/mp4" });
    Object.defineProperty(file, "size", { value: LITERATURE_MAX_BYTES + 1 });
    await chooseFile(file);
    expect(screen.getByTestId("library-file-error").textContent).toMatch(/24 MB or smaller/);
    expect(toastError).toHaveBeenCalled();
    expect((screen.getByRole("button", { name: /add to library/i }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /add to library/i }));
    expect(hook.uploads).toHaveLength(0);
  });

  it("shows reading progress while a video is prepared, then the uploading state", async () => {
    class SlowReader {
      result: string | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      onprogress: ((event: ProgressEvent) => void) | null = null;
      readAsDataURL() {
        this.onprogress?.({ lengthComputable: true, loaded: 10, total: 40 } as ProgressEvent);
      }
    }
    vi.stubGlobal("FileReader", SlowReader);
    render(<AffiliateLiteratureAdmin />);
    await chooseFile(new File(["video-bytes"], "tour.mp4", { type: "video/mp4" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Showroom walkthrough" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /add to library/i }));
    });
    const status = screen.getByTestId("library-upload-status");
    expect(status.textContent).toContain("Reading the file… 25%");
    expect((screen.getByRole("button", { name: /reading file/i }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows a busy uploading state while the mutation is in flight", () => {
    hook.isPending = true;
    render(<AffiliateLiteratureAdmin />);
    expect(screen.getByTestId("library-upload-status").textContent).toContain("Uploading… A large video can take a minute.");
    expect((screen.getByRole("button", { name: /uploading/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: /uploading/i }).getAttribute("aria-busy")).toBe("true");
  });
});

describe("admin literature video preview", () => {
  let openSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    hook.rows = [videoRow(), pdfRow()];
    openSpy = vi.spyOn(window, "open").mockReturnValue(null);
  });

  afterEach(() => {
    openSpy.mockRestore();
  });

  it("plays a video from the signed link and still opens a document in a new tab", async () => {
    let videoTokens = 0;
    hook.nextSigned = async (id) => {
      if (id === 8) return { url: "https://signed.example/brochure.pdf?token=pdf", filename: "brochure.pdf", mimeType: "application/pdf" };
      videoTokens += 1;
      return { url: `https://signed.example/walkthrough.mp4?token=${videoTokens}`, filename: "showroom-walkthrough.mp4", mimeType: "video/mp4" };
    };
    render(<AffiliateLiteratureAdmin />);
    expect(screen.getByTestId("library-video-icon-4")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Play Showroom walkthrough" }));
    await waitFor(() => expect(screen.getByTestId("literature-video")).toBeTruthy());
    const video = screen.getByTestId("literature-video") as HTMLVideoElement;
    expect(video.getAttribute("src")).toBe("https://signed.example/walkthrough.mp4?token=1");
    expect(video.controls).toBe(true);
    expect(video.playsInline).toBe(true);
    expect(video.hasAttribute("crossorigin")).toBe(false);
    expect(openSpy).not.toHaveBeenCalled();
    expect(video.outerHTML).not.toContain("/manus-storage/");

    fireEvent.error(video);
    await waitFor(() => expect(screen.getByTestId("literature-video").getAttribute("src")).toBe("https://signed.example/walkthrough.mp4?token=2"));

    fireEvent.click(screen.getByRole("button", { name: "Open Sales brochure" }));
    await waitFor(() => expect(openSpy).toHaveBeenCalledWith(
      "https://signed.example/brochure.pdf?token=pdf",
      "_blank",
      "noopener,noreferrer",
    ));
  });

  it("shows the unavailable, signed-out, and non-affiliate messages", async () => {
    const cases = [
      { code: "NOT_FOUND", message: "missing", expected: "That document is not available." },
      { code: "UNAUTHORIZED", message: "Please login (10001)", expected: "You are signed out. Sign in to open this." },
      { code: "FORBIDDEN", message: "Affiliate access required.", expected: "Only affiliates can open this." },
    ];
    for (const item of cases) {
      toastError.mockReset();
      hook.signed = [];
      hook.nextSigned = async () => {
        throw Object.assign(new Error(item.message), { data: { code: item.code } });
      };
      const view = render(<AffiliateLiteratureAdmin />);
      fireEvent.click(screen.getByRole("button", { name: "Play Showroom walkthrough" }));
      await waitFor(() => expect(toastError).toHaveBeenCalledWith(item.expected));
      expect(screen.queryByTestId("literature-video")).toBeNull();
      expect(openSpy).not.toHaveBeenCalled();
      view.unmount();
    }
  });
});
