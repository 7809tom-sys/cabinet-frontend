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
    id: 21,
    title: "Showroom walkthrough",
    description: "Walk the showroom with a customer.",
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

describe("published literature video", () => {
  let openSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    h.toast.error.mockReset();
  });

  afterEach(() => {
    cleanup();
    openSpy.mockRestore();
  });

  it("shows a video card with a watch control instead of a document download", () => {
    renderPrinted(vi.fn());
    const card = screen.getByTestId("literature-video-card-21");
    expect(card.textContent).toContain("Video");
    expect(card.querySelector("svg")).toBeTruthy();
    expect(card.className).toContain("md:col-span-2");
    expect(screen.getByTestId("watch-literature-21").textContent).toContain("Watch");
    expect(screen.queryByTestId("open-literature-21")).toBeNull();
    expect(card.innerHTML).not.toContain("manus-storage");
    expect(screen.getByTestId("open-literature-11").textContent).toContain("Open published literature");
  });

  it("plays the signed URL inline and leaves crossOrigin unset", async () => {
    let tokens = 0;
    const onOpenLiterature = vi.fn(async (id: number) => {
      if (id === 11) return { url: "https://signed.example/guide.pdf?token=pdf", mimeType: "application/pdf", filename: "showroom-guide.pdf" };
      tokens += 1;
      return { url: `https://cdn.example/storage/v1/object/sign/library/tour.mp4?token=${tokens}`, mimeType: "video/mp4", filename: "showroom-walkthrough.mp4" };
    });
    renderPrinted(onOpenLiterature);
    fireEvent.click(screen.getByTestId("watch-literature-21"));
    await waitFor(() => expect(screen.getByTestId("literature-video")).toBeTruthy());
    const video = screen.getByTestId("literature-video") as HTMLVideoElement;
    expect(onOpenLiterature).toHaveBeenCalledWith(21);
    expect(video.getAttribute("src")).toContain("token=1");
    expect(video.controls).toBe(true);
    expect(video.playsInline).toBe(true);
    expect(video.hasAttribute("crossorigin")).toBe(false);
    expect(video.outerHTML.toLowerCase()).not.toContain("crossorigin");
    expect(openSpy).not.toHaveBeenCalled();
    expect(video.className).toContain("w-full");

    fireEvent.error(video);
    await waitFor(() => expect(screen.getByTestId("literature-video").getAttribute("src")).toContain("token=2"));
    expect(onOpenLiterature).toHaveBeenCalledTimes(2);
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("shows a loading state while the signed video link is fetched", async () => {
    let finish: (value: { url: string; mimeType: string | null; filename: string | null }) => void = () => {};
    const onOpenLiterature = vi.fn((id: number) => {
      if (id !== 21) return Promise.resolve({ url: "https://signed.example/guide.pdf", mimeType: "application/pdf", filename: "guide.pdf" });
      return new Promise<{ url: string; mimeType: string | null; filename: string | null }>((resolve) => { finish = resolve; });
    });
    renderPrinted(onOpenLiterature);
    fireEvent.click(screen.getByTestId("watch-literature-21"));
    const button = screen.getByTestId("watch-literature-21") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("Loading video…");
    await act(async () => { finish({ url: "https://signed.example/tour.mp4", mimeType: "video/mp4", filename: "tour.mp4" }); });
    expect(screen.getByTestId("literature-video").getAttribute("src")).toBe("https://signed.example/tour.mp4");
  });

  it("still opens a PDF through the signed link", async () => {
    const onOpenLiterature = vi.fn(async () => ({
      url: "https://signed.example/guide.pdf?token=pdf",
      mimeType: "application/pdf",
      filename: "showroom-guide.pdf",
    }));
    renderPrinted(onOpenLiterature);
    await act(async () => {
      fireEvent.click(screen.getByTestId("open-literature-11"));
    });
    expect(openSpy).toHaveBeenCalledWith("https://signed.example/guide.pdf?token=pdf", "_blank", "noopener,noreferrer");
    expect(screen.queryByTestId("literature-video")).toBeNull();
  });

  it("shows unavailable, signed-out, and non-affiliate errors without opening a tab", async () => {
    const cases = [
      { error: Object.assign(new Error("missing"), { data: { code: "NOT_FOUND" } }), expected: "That document is not available." },
      { error: Object.assign(new Error("Please login (10001)"), { data: { code: "UNAUTHORIZED" } }), expected: "You are signed out. Sign in to open this." },
      { error: Object.assign(new Error("Affiliate access required."), { data: { code: "FORBIDDEN" } }), expected: "Only affiliates can open this." },
    ];
    for (const item of cases) {
      h.toast.error.mockReset();
      openSpy.mockClear();
      const view = renderPrinted(vi.fn().mockRejectedValue(item.error));
      await act(async () => {
        fireEvent.click(screen.getByTestId("watch-literature-21"));
      });
      expect(h.toast.error).toHaveBeenCalledWith(item.expected);
      expect(openSpy).not.toHaveBeenCalled();
      expect(screen.queryByTestId("literature-video")).toBeNull();
      expect((screen.getByTestId("watch-literature-21") as HTMLButtonElement).disabled).toBe(false);
      view.unmount();
    }
  });
});
