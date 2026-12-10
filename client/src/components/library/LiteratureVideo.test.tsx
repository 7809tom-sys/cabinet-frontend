// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";
import { LiteratureVideo } from "./LiteratureVideo";

const toastError = toast.error as ReturnType<typeof vi.fn>;

afterEach(() => {
  cleanup();
  toastError.mockReset();
});

describe("literature video player", () => {
  it("plays the signed URL with controls and leaves crossOrigin unset", () => {
    render(<LiteratureVideo src="https://signed.example/tour.mp4?token=1" title="Showroom walkthrough" onRefresh={vi.fn()} />);
    const video = screen.getByTestId("literature-video") as HTMLVideoElement;
    expect(video.getAttribute("src")).toBe("https://signed.example/tour.mp4?token=1");
    expect(video.controls).toBe(true);
    expect(video.playsInline).toBe(true);
    expect(video.hasAttribute("crossorigin")).toBe(false);
    expect(video.outerHTML.toLowerCase()).not.toContain("crossorigin");
    expect(video.getAttribute("aria-label")).toBe("Showroom walkthrough");
  });

  it("replaces src when playback or seek fails", async () => {
    const urls = [
      "https://signed.example/tour.mp4?token=2",
      "https://signed.example/tour.mp4?token=3",
    ];
    const onRefresh = vi.fn(async () => urls.shift() ?? "");
    render(<LiteratureVideo src="https://signed.example/tour.mp4?token=1" title="Showroom walkthrough" onRefresh={onRefresh} />);
    fireEvent.error(screen.getByTestId("literature-video"));
    await waitFor(() => expect(screen.getByTestId("literature-video").getAttribute("src")).toBe("https://signed.example/tour.mp4?token=2"));
    fireEvent.error(screen.getByTestId("literature-video"));
    await waitFor(() => expect(screen.getByTestId("literature-video").getAttribute("src")).toBe("https://signed.example/tour.mp4?token=3"));
    expect(onRefresh).toHaveBeenCalledTimes(2);
  });

  it("stops refreshing after two failures and shows try again", async () => {
    const onRefresh = vi.fn(async () => {
      throw Object.assign(new Error("gone"), { data: { code: "NOT_FOUND" } });
    });
    render(<LiteratureVideo src="https://signed.example/tour.mp4?token=1" title="Showroom walkthrough" onRefresh={onRefresh} />);
    fireEvent.error(screen.getByTestId("literature-video"));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("That document is not available."));
    fireEvent.error(screen.getByTestId("literature-video"));
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(2));
    fireEvent.error(screen.getByTestId("literature-video"));
    expect(onRefresh).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("alert").textContent).toContain("That document is not available.");
  });

  it("tells a signed-out viewer and a non-affiliate why play failed", async () => {
    const onRefresh = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error("Please login (10001)"), { data: { code: "UNAUTHORIZED" } }));
    const view = render(<LiteratureVideo src="https://signed.example/a.mp4" title="Tour" onRefresh={onRefresh} />);
    fireEvent.error(screen.getByTestId("literature-video"));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("You are signed out. Sign in to open this."));
    view.unmount();
    toastError.mockReset();
    onRefresh.mockRejectedValueOnce(Object.assign(new Error("Affiliate access required."), { data: { code: "FORBIDDEN" } }));
    render(<LiteratureVideo src="https://signed.example/b.mp4" title="Tour" onRefresh={onRefresh} />);
    fireEvent.error(screen.getByTestId("literature-video"));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Only affiliates can open this."));
  });
});
