// @vitest-environment jsdom
/**
 * Affiliates could never open a published library document: the card linked the
 * stored /manus-storage/library-documents/... path, which the public storage
 * proxy refuses with 403. The card now asks affiliateResources.signedLiterature
 * for a short-lived signed link and opens that.
 */
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast: h.toast }));
// Streamdown loads a KaTeX stylesheet the test runner cannot import; Printed does not use it.
vi.mock("streamdown", () => ({ Streamdown: ({ children }: { children?: React.ReactNode }) => children ?? null }));

import { AffiliateResourceBrowser } from "./AffiliateResourcesHub";

const literature = [{
  id: 11,
  title: "Showroom guide",
  description: "How to present the showroom.",
  category: "Sales",
  filename: "showroom-guide.pdf",
}];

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

describe("published literature card", () => {
  let openSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    h.toast.error.mockReset();
  });
  afterEach(() => {
    cleanup();
    openSpy.mockRestore();
  });

  it("opens through the signed call, not a link to the stored path", async () => {
    const onOpenLiterature = vi.fn().mockResolvedValue({
      url: "https://signed.example/library-documents/affiliate/showroom-guide.pdf?token=abc",
      mimeType: "application/pdf",
      filename: "showroom-guide.pdf",
    });
    const { container } = renderPrinted(onOpenLiterature);
    expect(container.querySelector("a[href*='manus-storage']")).toBeNull();
    expect(container.innerHTML).not.toContain("library-documents");

    await act(async () => {
      fireEvent.click(screen.getByTestId("open-literature-11"));
    });
    expect(onOpenLiterature).toHaveBeenCalledWith(11);
    expect(openSpy).toHaveBeenCalledWith(
      "https://signed.example/library-documents/affiliate/showroom-guide.pdf?token=abc",
      "_blank",
      "noopener,noreferrer",
    );
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("shows a loading state while the signed link is fetched", async () => {
    let finish: (value: { url: string; mimeType: string | null; filename: string | null }) => void = () => {};
    const onOpenLiterature = vi.fn(() => new Promise<{ url: string; mimeType: string | null; filename: string | null }>((resolve) => { finish = resolve; }));
    renderPrinted(onOpenLiterature);
    act(() => { fireEvent.click(screen.getByTestId("open-literature-11")); });
    const button = screen.getByTestId("open-literature-11") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("Opening…");
    await act(async () => { finish({ url: "https://signed.example/x", mimeType: null, filename: null }); });
    expect(button.disabled).toBe(false);
    expect(button.textContent).toContain("Open published literature");
  });

  it("shows the server's message and opens nothing when the document is not available", async () => {
    const onOpenLiterature = vi.fn().mockRejectedValue(new Error("That document is not available."));
    renderPrinted(onOpenLiterature);
    await act(async () => {
      fireEvent.click(screen.getByTestId("open-literature-11"));
    });
    expect(h.toast.error).toHaveBeenCalledWith("That document is not available.");
    expect(openSpy).not.toHaveBeenCalled();
    expect((screen.getByTestId("open-literature-11") as HTMLButtonElement).disabled).toBe(false);
  });
});
