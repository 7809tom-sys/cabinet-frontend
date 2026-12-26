// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { mutateAsync } = vi.hoisted(() => ({ mutateAsync: vi.fn() }));
vi.mock("@/lib/flipAdminBenchmarkApi", () => ({
  useFlipAdminBenchmarkApi: () => ({
    adminBlindPictures: { useQuery: () => ({ data: Array.from({ length: 50 }, (_, index) => ({ index, kitchen: `Kitchen ${index}`, shot: "front" })), error: null }) },
    runAdminBlindPicture: { useMutation: () => ({ mutateAsync }) },
  }),
}));
import { FlipBlindTestCard } from "./FlipBlindTestCard";

const result = (index: number, right: number) => ({ index, kitchen: `Kitchen ${index}`, shot: "front", right, total: 10, extra: 0, misses: right === 10 ? [] : ["top wall W12 (12 in)"], perfect: right === 10, promptVersion: "v" });
afterEach(() => { cleanup(); mutateAsync.mockReset(); });

describe("blind picture test on the admin page", () => {
  it("adds up the score, shows misses and keeps going after a failed picture", async () => {
    mutateAsync.mockImplementation(({ index }: { index: number }) => (index === 2 ? Promise.reject(new Error("timed out")) : Promise.resolve(result(index, index === 1 ? 9 : 10))));
    render(<FlipBlindTestCard />);
    fireEvent.click(screen.getByText("Try the first 5"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("5 of 5 done"));
    expect(mutateAsync).toHaveBeenCalledTimes(5);
    expect(mutateAsync.mock.calls[0]![0]).toEqual({ index: 0, measured: false });
    expect(screen.getByRole("status").textContent).toContain("97.5% right");
    expect(screen.getByRole("status").textContent).toContain("1 failed");
    expect(screen.getByText(/top wall W12/)).toBeTruthy();
  });
  it("stops right away when the site has no Gemini key", async () => {
    mutateAsync.mockRejectedValue(new Error("GEMINI_API_KEY is not set on this server."));
    render(<FlipBlindTestCard />);
    fireEvent.click(screen.getByText("Run all 50"));
    await waitFor(() => expect(screen.queryByText("Stop")).toBeNull());
    expect(mutateAsync.mock.calls.length).toBeLessThanOrEqual(2);
  });
});
