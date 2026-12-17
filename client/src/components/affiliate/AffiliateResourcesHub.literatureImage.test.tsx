// @vitest-environment jsdom
import React from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("streamdown", () => ({ Streamdown: ({ children }: { children?: React.ReactNode }) => children ?? null }));

import { AffiliateResourceBrowser } from "./AffiliateResourcesHub";

const literature = [
  {
    id: 31,
    title: "Shaker door",
    description: "A door finish.",
    category: "Sales",
    filename: "showroom-finish.png",
    mimeType: "image/png",
  },
  {
    id: 32,
    title: "Slab door",
    description: "Another finish.",
    category: "Sales",
    filename: "showroom-finish.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: 33,
    title: "Raised panel",
    description: null,
    category: "Sales",
    filename: "showroom-finish.jpeg",
    mimeType: "image/jpg",
  },
  {
    id: 34,
    title: "WebP swatch",
    description: null,
    category: "Sales",
    filename: "showroom-finish.webp",
    mimeType: "image/webp",
  },
  {
    id: 35,
    title: "Finish from the file name",
    description: null,
    category: "Sales",
    filename: "named-finish.png",
    mimeType: null,
  },
  {
    id: 36,
    title: "Signed type only",
    description: null,
    category: "Sales",
    filename: null,
    mimeType: null,
  },
  {
    id: 21,
    title: "Showroom walkthrough",
    description: "Walk the showroom.",
    category: "Sales",
    filename: "showroom-walkthrough.mp4",
    mimeType: "video/mp4",
  },
  {
    id: 11,
    title: "Showroom guide",
    description: "How to present the showroom.",
    category: "Sales",
    filename: "showroom-guide.pdf",
    mimeType: "application/pdf",
  },
];

function renderPrinted(onOpenLiterature: (id: number) => Promise<{ url: string; mimeType: string | null; filename: string | null }>) {
  return render(
    <AffiliateResourceBrowser
      section="printed"
      items={[]}
      literature={literature}
      progress={[]}
      query=""
      storeName="First Class Cabinets"
      logoUrl={null}
      storefrontUrl="https://firstclass.cabinetdealz.com"
      onToggleComplete={vi.fn()}
      onVideoProgress={vi.fn()}
      onRequestFile={vi.fn()}
      onOpenLiterature={onOpenLiterature}
    />,
  );
}

describe("published literature images", () => {
  let openSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    h.toast.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    openSpy.mockRestore();
  });

  it("shows an image icon and a view control for PNG, JPG, and WebP", () => {
    renderPrinted(vi.fn());
    for (const id of [31, 32, 33, 34, 35]) {
      const card = screen.getByTestId(`literature-image-card-${id}`);
      expect(card.textContent).toContain("Image");
      expect(screen.getByTestId(`literature-image-icon-${id}`)).toBeTruthy();
      expect(screen.getByTestId(`view-literature-${id}`).textContent).toContain("View");
      expect(card.innerHTML).not.toContain("manus-storage");
      expect(card.className).toContain("md:col-span-2");
    }
    expect(screen.getByTestId("open-literature-36").textContent).toContain("Open published literature");
    expect(screen.getByTestId("watch-literature-21").textContent).toContain("Watch");
    expect(screen.getByTestId("open-literature-11").textContent).toContain("Open published literature");
    expect(screen.getByText(/Published PNG, JPG, and WebP images show on this page/)).toBeTruthy();
  });

  it("shows the signed URL inline for PNG, JPG, and WebP and leaves crossOrigin unset", async () => {
    const onOpenLiterature = vi.fn(async (id: number) => {
      const row = literature.find((item) => item.id === id);
      const filename = row?.filename ?? "finish.png";
      const mimeType = id === 33 ? "image/jpeg" : row?.mimeType ?? "image/png";
      return { url: `https://signed.example/${filename}?token=${id}`, mimeType, filename };
    });
    renderPrinted(onOpenLiterature);
    fireEvent.click(screen.getByTestId("view-literature-31"));
    await waitFor(() => expect(screen.getByTestId("literature-image-31")).toBeTruthy());
    const png = screen.getByTestId("literature-image-31") as HTMLImageElement;
    expect(onOpenLiterature).toHaveBeenCalledWith(31);
    expect(png.getAttribute("src")).toBe("https://signed.example/showroom-finish.png?token=31");
    expect(png.getAttribute("alt")).toBe("Shaker door");
    expect(png.hasAttribute("crossorigin")).toBe(false);
    expect(png.outerHTML.toLowerCase()).not.toContain("crossorigin");
    expect(png.outerHTML).not.toContain("manus-storage");
    expect(openSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId("literature-video")).toBeNull();

    fireEvent.click(screen.getByTestId("view-literature-32"));
    await waitFor(() => expect(screen.getByTestId("literature-image-32").getAttribute("src")).toContain("showroom-finish.jpg"));
    fireEvent.click(screen.getByTestId("view-literature-33"));
    await waitFor(() => expect(screen.getByTestId("literature-image-33").getAttribute("src")).toContain("showroom-finish.jpeg"));
    fireEvent.click(screen.getByTestId("view-literature-34"));
    await waitFor(() => expect(screen.getByTestId("literature-image-34").getAttribute("src")).toContain("showroom-finish.webp"));
    fireEvent.click(screen.getByTestId("view-literature-35"));
    await waitFor(() => expect(screen.getByTestId("literature-image-35").getAttribute("src")).toContain("named-finish.png"));
    fireEvent.click(screen.getByTestId("open-literature-36"));
    await waitFor(() => expect(screen.getByTestId("literature-image-36").getAttribute("src")).toContain("finish.png"));
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("shows a loading state while the signed image link is fetched", async () => {
    let finish: (value: { url: string; mimeType: string | null; filename: string | null }) => void = () => {};
    const onOpenLiterature = vi.fn((id: number) => {
      if (id !== 34) return Promise.resolve({ url: "https://signed.example/other.png", mimeType: "image/png", filename: "other.png" });
      return new Promise<{ url: string; mimeType: string | null; filename: string | null }>((resolve) => { finish = resolve; });
    });
    renderPrinted(onOpenLiterature);
    fireEvent.click(screen.getByTestId("view-literature-34"));
    const button = screen.getByTestId("view-literature-34") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("Loading image…");
    await act(async () => { finish({ url: "https://signed.example/showroom-finish.webp?token=webp", mimeType: "image/webp", filename: "showroom-finish.webp" }); });
    expect(screen.getByTestId("literature-image-34").getAttribute("src")).toBe("https://signed.example/showroom-finish.webp?token=webp");
  });

  it("still opens a PDF in a new tab and still offers watch for an MP4", async () => {
    const onOpenLiterature = vi.fn(async (id: number) => {
      if (id === 21) return { url: "https://signed.example/tour.mp4?token=video", mimeType: "video/mp4", filename: "showroom-walkthrough.mp4" };
      return { url: "https://signed.example/guide.pdf?token=pdf", mimeType: "application/pdf", filename: "showroom-guide.pdf" };
    });
    renderPrinted(onOpenLiterature);
    await act(async () => {
      fireEvent.click(screen.getByTestId("open-literature-11"));
    });
    expect(openSpy).toHaveBeenCalledWith("https://signed.example/guide.pdf?token=pdf", "_blank", "noopener,noreferrer");
    expect(screen.queryByTestId("literature-image-11")).toBeNull();
    fireEvent.click(screen.getByTestId("watch-literature-21"));
    await waitFor(() => expect(screen.getByTestId("literature-video").getAttribute("src")).toContain("token=video"));
    expect(openSpy).toHaveBeenCalledTimes(1);
  });
});
