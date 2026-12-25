// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() } }));
vi.mock("@/lib/trpc", () => ({
  trpc: { flipMyKitchen: { projects: { photoUrl: { useQuery: () => ({ isLoading: false, error: null, data: null }) } } } },
}));

const prepare = vi.fn();
vi.mock("@/lib/flipPhotoUpload", () => ({
  prepareFlipPhotoUpload: (file: File) => prepare(file),
}));

import { FlipWallCard, type FlipWallDraft } from "./FlipWallCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const wall: FlipWallDraft = { id: 7, label: "Back wall", kind: "back", lengthText: "", tapeConfirmed: false };

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  toastError.mockReset();
  prepare.mockReset();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

async function chooseFile(file: File) {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]:not([capture])')!;
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  // Let the async handler settle.
  await act(async () => {
    await Promise.resolve();
  });
}

describe("FlipWallCard upload errors", () => {
  it("shows the exact upload error inline on the wall card and as a toast", async () => {
    prepare.mockRejectedValue(new Error("This phone saved the photo as HEIC, which this browser cannot convert."));
    const onUpload = vi.fn(async () => {});
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={onUpload} />);
    });
    expect(container.querySelector('[data-testid="flip-wall-upload-error"]')).toBeNull();

    await chooseFile(new File([new Uint8Array(4)], "IMG_1.heic", { type: "" }));

    const alert = container.querySelector('[data-testid="flip-wall-upload-error"]');
    expect(alert).not.toBeNull();
    expect(alert?.getAttribute("role")).toBe("alert");
    expect(alert?.textContent).toBe("This phone saved the photo as HEIC, which this browser cannot convert.");
    expect(toastError).toHaveBeenCalledWith("This phone saved the photo as HEIC, which this browser cannot convert.");
    expect(onUpload).not.toHaveBeenCalled();
    // The alert sits right below the photo action buttons.
    const buttons = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("Choose photo"))!;
    expect(buttons.parentElement?.nextElementSibling).toBe(alert);
  });

  it("shows the server error inline when saving the uploaded photo fails, and clears it on the next try", async () => {
    prepare.mockResolvedValue({ fileBase64: "AAAA", mimeType: "image/jpeg", width: 10, height: 10 });
    const onUpload = vi.fn()
      .mockRejectedValueOnce(new Error("Upload failed (413)."))
      .mockResolvedValueOnce(undefined);
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={onUpload} />);
    });
    await chooseFile(new File([new Uint8Array(4)], "a.jpg", { type: "image/jpeg" }));
    expect(container.querySelector('[data-testid="flip-wall-upload-error"]')?.textContent).toBe("Upload failed (413).");

    await chooseFile(new File([new Uint8Array(4)], "b.jpg", { type: "image/jpeg" }));
    expect(container.querySelector('[data-testid="flip-wall-upload-error"]')).toBeNull();
  });

  it("shows an inline error when deleting a photo fails", async () => {
    const onDeletePhoto = vi.fn().mockRejectedValue(new Error("This photo could not be deleted."));
    await act(async () => {
      root.render(
        <FlipWallCard
          wall={wall}
          photo={{ id: 3, wallId: 7, kind: "wall", width: 10, height: 10 }}
          onPatch={() => {}}
          onUpload={async () => {}}
          onDeletePhoto={onDeletePhoto}
        />,
      );
    });
    const del = Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.includes("Delete photo"))!;
    await act(async () => {
      del.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelector('[data-testid="flip-wall-upload-error"]')?.textContent).toBe("This photo could not be deleted.");
    expect(toastError).toHaveBeenCalledWith("This photo could not be deleted.");
  });

  it("shows \"Uploading photo…\" next to the spinner while the upload is busy", async () => {
    let release: () => void = () => {};
    prepare.mockImplementation(() => new Promise((resolve) => {
      release = () => resolve({ fileBase64: "AAAA", mimeType: "image/jpeg", width: 10, height: 10 });
    }));
    await act(async () => {
      root.render(<FlipWallCard wall={wall} onPatch={() => {}} onUpload={async () => {}} />);
    });
    await chooseFile(new File([new Uint8Array(4)], "a.jpg", { type: "image/jpeg" }));
    const overlay = container.querySelector('[data-testid="flip-wall-uploading"]');
    expect(overlay?.textContent).toContain("Uploading photo…");
    await act(async () => {
      release();
      await Promise.resolve();
    });
    expect(container.querySelector('[data-testid="flip-wall-uploading"]')).toBeNull();
  });

  it("shows \"Detecting layout...\" while automatic detection is in flight", async () => {
    await act(async () => {
      root.render(
        <FlipWallCard
          wall={wall}
          photo={{ id: 3, wallId: 7, kind: "wall", width: 10, height: 10 }}
          onPatch={() => {}}
          onUpload={async () => {}}
          detecting
        />,
      );
    });
    const overlay = container.querySelector('[data-testid="flip-wall-detecting"]');
    expect(overlay?.textContent).toContain("Detecting layout...");
    expect(overlay?.getAttribute("role")).toBe("status");
  });

  it("shows a non-blocking detection warning on the wall card", async () => {
    await act(async () => {
      root.render(
        <FlipWallCard
          wall={wall}
          photo={{ id: 3, wallId: 7, kind: "wall", width: 10, height: 10 }}
          onPatch={() => {}}
          onUpload={async () => {}}
          detectWarning="Back wall: automatic detection failed. Network error. Use Detect on the Layout step to try again."
        />,
      );
    });
    const warning = container.querySelector('[data-testid="flip-wall-detect-warning"]');
    expect(warning?.textContent).toContain("automatic detection failed");
    expect(warning?.getAttribute("role")).toBe("status");
  });
});
