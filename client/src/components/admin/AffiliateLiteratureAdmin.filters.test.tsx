// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIBRARY_CATEGORIES } from "@shared/libraryVisibility";

const { state } = vi.hoisted(() => ({
  state: {
    rows: [] as Record<string, unknown>[],
    updateInputs: [] as Record<string, unknown>[],
    signedFileInputs: [] as Record<string, unknown>[],
    refresh: [] as Array<() => void>,
  },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: new Proxy({}, {
    get(_target, namespace) {
      if (namespace === "useUtils") {
        return () => ({
          affiliateLiterature: {
            adminList: {
              invalidate: () => {
                for (const refresh of state.refresh) refresh();
                return Promise.resolve();
              },
            },
          },
          affiliateResources: {
            adminSignedFile: {
              fetch: async (input: Record<string, unknown>) => {
                state.signedFileInputs.push(input);
                const row = state.rows.find((entry) => entry.id === input.id);
                const filename = String(row?.filename ?? "file.bin");
                const mimeType = String(row?.mimeType ?? "application/pdf");
                return { url: `https://signed.example/${filename}?token=1`, filename, mimeType };
              },
            },
          },
        });
      }
      if (typeof namespace !== "string") return undefined;
      return new Proxy({}, {
        get(_inner, procedure) {
          if (procedure === "adminList") {
            return {
              useQuery: () => {
                const [, setTick] = useState(0);
                useEffect(() => {
                  const refresh = () => setTick((tick) => tick + 1);
                  state.refresh.push(refresh);
                  return () => {
                    state.refresh = state.refresh.filter((entry) => entry !== refresh);
                  };
                }, []);
                return { data: state.rows, isLoading: false, error: null };
              },
            };
          }
          if (procedure === "adminUpdate") {
            return {
              useMutation: (options?: { onSuccess?: (result: unknown, input: Record<string, unknown>) => void }) => ({
                mutate: (input: Record<string, unknown>) => {
                  state.updateInputs.push(input);
                  const row = state.rows.find((entry) => entry.id === input.id);
                  if (row && typeof input.title === "string") row.title = input.title;
                  if (row && typeof input.category === "string") row.category = input.category;
                  options?.onSuccess?.({ id: input.id }, input);
                },
                mutateAsync: async () => undefined,
                isPending: false,
              }),
            };
          }
          return {
            useMutation: () => ({ mutate: () => undefined, mutateAsync: async () => undefined, isPending: false }),
          };
        },
      });
    },
  }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import AffiliateLiteratureAdmin from "./AffiliateLiteratureAdmin";

function row(partial: Record<string, unknown>) {
  return {
    description: null,
    filename: "doc.pdf",
    url: "/manus-storage/library-documents/doc.pdf",
    mimeType: "application/pdf",
    sizeBytes: 2048,
    isPublished: false,
    sortOrder: 1,
    visibility: "internal",
    documentRole: "literature",
    affiliateToggledAt: null,
    affiliateToggledByName: null,
    ...partial,
  };
}

beforeEach(() => {
  window.history.replaceState({}, "", "/admin?tab=affiliate-literature");
  state.rows = [
    row({ id: 1, title: "Holiday ad", description: "Seasonal spot", category: "Video Ads", filename: "holiday.mp4", mimeType: "video/mp4", createdAt: "2026-12-20T12:00:00.000Z" }),
    row({ id: 2, title: "Sales brochure", description: "Customer overview", category: "Sales", createdAt: "2026-11-05T10:00:00.000Z" }),
    row({ id: 3, title: "Brand kit", description: "Logos and colors", category: "Marketing", createdAt: "2026-12-01T10:00:00.000Z" }),
    row({ id: 4, title: "Internal strategy", description: "Admin only notes", category: "Internal", createdAt: "2026-12-24T18:00:00.000Z" }),
    row({ id: 5, title: "Kitchen Installation Cost Sheet", description: "Labor reference", category: "Installation", filename: "KitchenCostSheet.pdf", createdAt: "2026-10-02T15:00:00.000Z" }),
    row({ id: 6, title: "Portal brochure", description: "Affiliate overview", category: "Sales & Marketing", createdAt: "2026-09-01T00:00:00.000Z" }),
  ];
  state.updateInputs = [];
  state.signedFileInputs = [];
  state.refresh = [];
});

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/");
});

describe("admin literature tabs, search, and sort", () => {
  it("offers Video Ads in the upload category list", () => {
    render(<AffiliateLiteratureAdmin />);
    expect(LIBRARY_CATEGORIES).toContain("Video Ads");
    const select = screen.getByLabelText("Category") as HTMLSelectElement;
    expect(Array.from(select.options).map((option) => option.value)).toContain("Video Ads");
  });

  it("shows category tabs with counts and filters the list", () => {
    render(<AffiliateLiteratureAdmin />);
    expect(screen.getByTestId("library-tab-all").textContent).toBe("All (6)");
    expect(screen.getByTestId("library-tab-video-ads").textContent).toBe("Video Ads (1)");
    expect(screen.getByTestId("library-tab-marketing").textContent).toBe("Marketing (1)");
    expect(screen.getByTestId("library-tab-sales").textContent).toBe("Sales (1)");
    expect(screen.getByTestId("library-tab-installation").textContent).toBe("Installation (1)");
    expect(screen.getByTestId("library-tab-other").textContent).toBe("Other (2)");

    fireEvent.click(screen.getByTestId("library-tab-sales"));
    expect(screen.getByTestId("library-section-literature").textContent).toContain("Sales brochure");
    expect(screen.getByTestId("library-section-literature").textContent).not.toContain("Brand kit");
    expect(screen.queryByTestId("library-document-1")).toBeNull();
    expect(window.location.search).toContain("tab=affiliate-literature");
    expect(window.location.search).toContain("library=sales");

    fireEvent.click(screen.getByTestId("library-tab-other"));
    expect(screen.getByTestId("library-document-4")).toBeTruthy();
    expect(screen.getByTestId("library-document-6")).toBeTruthy();
    expect(screen.queryByTestId("library-document-2")).toBeNull();

    fireEvent.click(screen.getByTestId("library-tab-installation"));
    expect(screen.getByTestId("library-section-reference").textContent).toContain("Kitchen Installation Cost Sheet");
    expect(screen.queryByTestId("library-section-literature")).toBeNull();
  });

  it("restores the selected tab from the URL", () => {
    window.history.replaceState({}, "", "/admin?tab=affiliate-literature&library=video-ads");
    render(<AffiliateLiteratureAdmin />);
    expect(screen.getByTestId("library-tab-video-ads").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("library-document-1")).toBeTruthy();
    expect(screen.queryByTestId("library-document-2")).toBeNull();
  });

  it("filters by title or description and sorts the remaining rows", () => {
    render(<AffiliateLiteratureAdmin />);
    fireEvent.change(screen.getByTestId("library-search"), { target: { value: "brochure" } });
    expect(screen.getByTestId("library-tab-all").textContent).toBe("All (2)");
    expect(screen.getByTestId("library-document-2")).toBeTruthy();
    expect(screen.getByTestId("library-document-6")).toBeTruthy();
    expect(screen.queryByTestId("library-document-3")).toBeNull();

    fireEvent.change(screen.getByTestId("library-search"), { target: { value: "" } });
    fireEvent.change(screen.getByTestId("library-sort"), { target: { value: "az" } });
    const literature = screen.getByTestId("library-section-literature");
    const titles = Array.from(literature.querySelectorAll("[data-testid^='library-document-']")).map((node) => node.querySelector(".font-medium")?.textContent);
    expect(titles).toEqual(["Brand kit", "Holiday ad", "Internal strategy", "Portal brochure", "Sales brochure"]);

    fireEvent.change(screen.getByTestId("library-sort"), { target: { value: "oldest" } });
    const oldest = Array.from(screen.getByTestId("library-section-literature").querySelectorAll("[data-testid^='library-document-']")).map((node) => node.getAttribute("data-testid"));
    expect(oldest[0]).toBe("library-document-6");
    expect(oldest.at(-1)).toBe("library-document-4");
  });

  it("lets an admin change a saved row's title and category", async () => {
    render(<AffiliateLiteratureAdmin />);
    fireEvent.click(screen.getByRole("button", { name: "Edit Sales brochure" }));
    fireEvent.change(screen.getByTestId("library-edit-title-2"), { target: { value: "Updated brochure" } });
    fireEvent.change(screen.getByTestId("library-edit-category-2"), { target: { value: "Video Ads" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(state.updateInputs).toEqual([{ id: 2, title: "Updated brochure", category: "Video Ads" }]);
    await waitFor(() => expect(screen.getByTestId("library-document-2").textContent).toContain("Updated brochure"));
    expect(screen.getByTestId("library-document-2").textContent).toContain("Video Ads");
  });

  it("shows a signed video poster and plays from the existing Play button", async () => {
    render(<AffiliateLiteratureAdmin />);
    await waitFor(() => expect(screen.getByTestId("library-video-poster-1")).toBeTruthy());
    const poster = screen.getByTestId("library-video-poster-1") as HTMLVideoElement;
    expect(poster.getAttribute("src")).toBe("https://signed.example/holiday.mp4?token=1");
    expect(poster.outerHTML).not.toContain("/manus-storage/");
    fireEvent.click(screen.getByRole("button", { name: "Play Holiday ad" }));
    await waitFor(() => expect(screen.getByTestId("literature-video")).toBeTruthy());
    expect(screen.getByTestId("literature-video").getAttribute("src")).toBe("https://signed.example/holiday.mp4?token=1");
  });
});
