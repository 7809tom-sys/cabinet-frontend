// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FLIP_BENCHMARK_RUN_TIMEOUT_MS,
  type FlipAdminProjectPriceCompare,
  type FlipBenchmarkReport,
} from "@/lib/flipAdminBenchmark";

const { summaryState, priceState, runMutate, mutationOptions, invalidateSummary } = vi.hoisted(() => ({
  summaryState: {
    current: {
      data: undefined as FlipBenchmarkReport | undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null as { message: string } | null,
      refetch: vi.fn(),
    },
  },
  priceState: {
    current: {
      data: undefined as FlipAdminProjectPriceCompare | undefined,
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null as { message: string } | null,
      refetch: vi.fn(),
    },
  },
  runMutate: vi.fn(),
  mutationOptions: {
    current: null as null | {
      onSuccess?: (result: FlipBenchmarkReport) => void;
      onError?: (error: { message: string }) => void;
    },
  },
  invalidateSummary: vi.fn(),
}));

vi.mock("wouter", () => ({
  Link: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/lib/flipAdminBenchmarkApi", () => ({
  FLIP_ADMIN_PRICE_COMPARE_INPUT: { limit: 25 },
  useFlipAdminBenchmarkApi: () => ({
    adminBenchmarkSummary: { useQuery: () => summaryState.current },
    adminBlindPictures: { useQuery: () => ({ data: [], error: null }) },
      runAdminBlindPicture: { useMutation: () => ({ mutateAsync: vi.fn() }) },
      adminProjectPriceCompare: { useQuery: () => priceState.current },
    runAdminBenchmark: {
      useMutation: (options: typeof mutationOptions.current) => {
        mutationOptions.current = options ?? null;
        return { mutate: runMutate, isPending: false, error: null };
      },
    },
  }),
  useFlipAdminBenchmarkUtils: () => ({
    flip: {
      adminBenchmarkSummary: { invalidate: invalidateSummary },
      adminProjectPriceCompare: { invalidate: vi.fn() },
    },
  }),
}));

import AdminFlipBenchmarkPanel from "./AdminFlipBenchmarkPanel";

const score = {
  expected: 10,
  detected: 9,
  tp: 8,
  fn: 2,
  fp: 1,
  precision: 88.9,
  recall: 80,
  strictAccuracy: 80,
};

function report(): FlipBenchmarkReport {
  return {
    generatedAt: "2026-12-25T21:00:00.000Z",
    promptVersion: "flip-wall-detection-v6",
    mode: "calibration_regression",
    overall: { ...score, strictAccuracy: 86 },
    tracks: {
      refacing: {
        track: "refacing",
        label: "Refacing",
        casesCount: 1,
        overall: { ...score, strictAccuracy: 90 },
        byCategory: {
          base: score,
          upper: score,
          pantry: score,
          appliance: score,
          filler: score,
        },
        ruleChecks: [
          { id: "pantry_width", label: '18"/24" pantry width', passed: true, details: "Pantries snapped to 18 or 24 in." },
        ],
        cases: [
          {
            caseId: "reface-1",
            title: "Galley wall",
            wallLengthIn: 144,
            expectedCount: 10,
            detectedCount: 9,
            tp: 8,
            fn: 2,
            fp: 1,
            strictAccuracy: 80,
            photoSvgDataUrl: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg'></svg>",
            notes: "Missed one filler.",
          },
        ],
      },
      newConstruction: {
        track: "new_construction",
        label: "New Construction",
        casesCount: 1,
        overall: { ...score, strictAccuracy: 82 },
        byCategory: {
          base: score,
          upper: score,
          pantry: score,
          appliance: score,
          filler: score,
        },
        ruleChecks: [
          { id: "doorway_hard_exclusion", label: "Doorway hard exclusion", passed: false, details: "A cabinet overlapped the doorway." },
        ],
        cases: [
          {
            caseId: "new-1",
            title: "Sink wall",
            wallLengthIn: 120,
            expectedCount: 8,
            detectedCount: 8,
            tp: 8,
            fn: 0,
            fp: 0,
            strictAccuracy: 100,
            notes: "All items matched.",
          },
        ],
      },
    },
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  runMutate.mockReset();
  invalidateSummary.mockReset();
  mutationOptions.current = null;
  summaryState.current = {
    data: undefined,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
  priceState.current = {
    data: undefined,
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  };
});

describe("Admin Flip My Kitchen benchmark panel", () => {
  it("adds a dedicated Flip Benchmark tab next to Flip My Kitchen", () => {
    const tabs = readFileSync(resolve(process.cwd(), "client/src/components/admin/AdminGroupedTabs.tsx"), "utf8");
    expect(tabs).toContain('{ value: "flip-benchmark", label: "Flip Benchmark" }');
    expect(tabs).toContain(
      '<TabsContent value="flip-benchmark" className="mt-6"><AdminTabErrorBoundary tabName="Flip Benchmark"><AdminFlipBenchmarkPanel /></AdminTabErrorBoundary></TabsContent>',
    );
    const api = readFileSync(resolve(process.cwd(), "client/src/lib/flipAdminBenchmarkApi.ts"), "utf8");
    expect(api).toContain("adminBenchmarkSummary");
    expect(api).toContain("runAdminBenchmark");
    expect(api).toContain("adminProjectPriceCompare");
  });

  it("shows dual-track KPIs, category scores, rules, and price tracks from the backend", () => {
    summaryState.current = { ...summaryState.current, data: report() };
    priceState.current = {
      ...priceState.current,
      data: {
        projects: [
          {
            projectId: 44,
            name: "Test galley",
            status: "ready",
            isTest: true,
            wallCount: 3,
            itemCount: 18,
            promptVersion: "flip-wall-detection-v6",
            updatedAt: "2026-12-25T21:00:00.000Z",
            refaceLowUsd: 4200,
            refaceHighUsd: 5100,
            newKitchenLowUsd: 9800,
            newKitchenHighUsd: 11200,
            savingsLowUsd: 4700,
            savingsHighUsd: 6100,
          },
        ],
      },
    };

    render(<AdminFlipBenchmarkPanel />);

    expect(screen.getByText("Dual-Track Detection Accuracy Benchmark")).toBeTruthy();
    expect(screen.getByTestId("flip-benchmark-kpis").textContent).toContain("86%");
    expect(screen.getByTestId("flip-benchmark-kpis").textContent).toContain("90%");
    expect(screen.getByTestId("flip-benchmark-kpis").textContent).toContain("82%");
    expect(screen.getByTestId("flip-prompt-version").textContent).toBe("flip-wall-detection-v6");
    expect(screen.getByTestId("flip-category-table").textContent).toContain("8 / 2 / 1");
    expect(screen.getByTestId("flip-rule-refacing-pantry_width").textContent).toContain('18"/24" pantry width');
    expect(screen.getByTestId("flip-rule-new-construction-doorway_hard_exclusion").textContent).toContain(
      "Doorway hard exclusion",
    );
    expect(screen.getByText("Reface Price vs. New Kitchen Price Tracks")).toBeTruthy();
    expect(screen.getByTestId("flip-price-row-44").textContent).toContain("$4,200 – $5,100");
    expect(screen.getByTestId("flip-price-row-44").textContent).toContain("$9,800 – $11,200");
    expect(screen.getByTestId("flip-price-row-44").textContent).toContain("TEST");
    expect(screen.getByTestId("flip-price-row-44").querySelector("a")?.getAttribute("href")).toBe(
      "/flip-my-kitchen?project=44",
    );

    fireEvent.click(screen.getByRole("button", { name: /Galley wall/ }));
    expect(screen.getByAltText("Wall elevation for Galley wall")).toBeTruthy();
    expect(screen.getByText("Missed one filler.")).toBeTruthy();
  });

  it("renders live backend 0..1 ratios as whole-number percents", () => {
    const ratioScore = {
      expected: 23,
      detected: 22,
      tp: 22,
      fn: 1,
      fp: 0,
      precision: 1,
      recall: 0.957,
      strictAccuracy: 0.957,
    };
    summaryState.current = {
      ...summaryState.current,
      data: {
        ...report(),
        overall: { ...ratioScore, strictAccuracy: 0.8 },
        tracks: {
          refacing: {
            ...report().tracks.refacing,
            overall: { ...ratioScore, strictAccuracy: 0.8 },
            byCategory: {
              base: ratioScore,
              upper: { ...ratioScore, tp: 17, fn: 9, fp: 7, precision: 0.7, recall: 0.7, strictAccuracy: 0.5 },
              pantry: { ...ratioScore, precision: 1, recall: 1, strictAccuracy: 1 },
              appliance: ratioScore,
              filler: { ...ratioScore, expected: 0, detected: 0, tp: 0, fn: 0, fp: 0, precision: 1, recall: 1, strictAccuracy: 1 },
            },
            cases: [
              {
                ...report().tracks.refacing.cases[0],
                tp: 17,
                fn: 9,
                fp: 7,
                strictAccuracy: 0.7,
              },
            ],
          },
          newConstruction: {
            ...report().tracks.newConstruction,
            overall: { ...ratioScore, strictAccuracy: 0.9 },
            byCategory: {
              base: { ...ratioScore, precision: 0.9, recall: 0.9, strictAccuracy: 0.8 },
              upper: ratioScore,
              pantry: { ...ratioScore, precision: 1, recall: 1, strictAccuracy: 1 },
              appliance: ratioScore,
              filler: { ...ratioScore, precision: 1, recall: 1, strictAccuracy: 1 },
            },
          },
        },
      },
    };
    priceState.current = { ...priceState.current, data: { projects: [] } };
    render(<AdminFlipBenchmarkPanel />);

    const kpis = screen.getByTestId("flip-benchmark-kpis").textContent ?? "";
    expect(kpis).toContain("80%");
    expect(kpis).toContain("90%");
    expect(kpis).not.toContain("0.8%");
    expect(kpis).not.toContain("0.9%");
    const table = screen.getByTestId("flip-category-table").textContent ?? "";
    expect(table).toContain("100%");
    expect(table).toContain("70%");
    expect(table).toContain("50%");
    expect(table).not.toContain("1%");
    expect(screen.getByTestId("flip-case-reface-1").textContent).toContain("70%");
    expect(screen.getByTestId("flip-case-reface-1").textContent).not.toContain("0.7%");
  });

  it("shows the live backend prompt version and falls back to v6 when none is returned", () => {
    summaryState.current = {
      ...summaryState.current,
      data: { ...report(), promptVersion: "flip-wall-detection-v7" },
    };
    priceState.current = { ...priceState.current, data: { projects: [] } };
    const { unmount } = render(<AdminFlipBenchmarkPanel />);
    expect(screen.getByTestId("flip-prompt-version").textContent).toBe("flip-wall-detection-v7");
    unmount();

    summaryState.current = {
      ...summaryState.current,
      data: { ...report(), promptVersion: "" },
    };
    render(<AdminFlipBenchmarkPanel />);
    expect(screen.getByTestId("flip-prompt-version").textContent).toBe("flip-wall-detection-v6");
  });

  it("runs the regression suite and live vision test with the matching modes", () => {
    summaryState.current = { ...summaryState.current, data: report() };
    priceState.current = { ...priceState.current, data: { projects: [] } };
    render(<AdminFlipBenchmarkPanel />);

    fireEvent.click(screen.getByTestId("flip-run-regression"));
    expect(runMutate).toHaveBeenCalledWith({ mode: "calibration_regression" });
    act(() => {
      mutationOptions.current?.onSuccess?.(report());
    });
    fireEvent.click(screen.getByTestId("flip-run-live-vision"));
    expect(runMutate).toHaveBeenCalledWith({ mode: "live_vision" });
  });

  it("shows a distinct loading label for the regression suite and live vision test", () => {
    summaryState.current = { ...summaryState.current, data: report() };
    priceState.current = { ...priceState.current, data: { projects: [] } };
    const { unmount } = render(<AdminFlipBenchmarkPanel />);

    fireEvent.click(screen.getByTestId("flip-run-regression"));
    expect(screen.getByTestId("flip-run-regression").textContent).toContain("Running Regression Suite...");
    expect(screen.getByTestId("flip-run-live-vision").textContent).toContain("Run Live Vision Test");
    expect(screen.getByTestId("flip-run-live-vision").textContent).not.toContain("Running Live Vision Test...");
    expect(screen.getByTestId("flip-benchmark-run-status").textContent).toBe("Running Regression Suite...");
    expect(screen.queryByText("Loading Run Regression Suite")).toBeNull();
    unmount();

    render(<AdminFlipBenchmarkPanel />);
    fireEvent.click(screen.getByTestId("flip-run-live-vision"));
    expect(screen.getByTestId("flip-run-live-vision").textContent).toContain("Running Live Vision Test...");
    expect(screen.getByTestId("flip-run-regression").textContent).toContain("Run Regression Suite");
    expect(screen.getByTestId("flip-run-regression").textContent).not.toContain("Running Regression Suite...");
    expect(screen.getByTestId("flip-benchmark-run-status").textContent).toBe("Running Live Vision Test...");
    expect((screen.getByTestId("flip-run-live-vision") as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId("flip-run-regression") as HTMLButtonElement).disabled).toBe(true);
  });

  it("surfaces live vision errors and timeouts instead of spinning forever", () => {
    summaryState.current = { ...summaryState.current, data: report() };
    priceState.current = { ...priceState.current, data: { projects: [] } };
    const { unmount } = render(<AdminFlipBenchmarkPanel />);

    fireEvent.click(screen.getByTestId("flip-run-live-vision"));
    act(() => {
      mutationOptions.current?.onError?.({ message: "live_vision requires GEMINI_API_KEY." });
    });
    expect(screen.getByTestId("flip-benchmark-run-error").textContent).toContain(
      "live_vision requires GEMINI_API_KEY.",
    );
    expect(screen.queryByTestId("flip-benchmark-run-status")).toBeNull();
    expect(screen.getByTestId("flip-run-live-vision").textContent).toContain("Run Live Vision Test");
    expect((screen.getByTestId("flip-run-live-vision") as HTMLButtonElement).disabled).toBe(false);
    unmount();

    vi.useFakeTimers();
    render(<AdminFlipBenchmarkPanel />);
    fireEvent.click(screen.getByTestId("flip-run-live-vision"));
    expect(screen.getByTestId("flip-benchmark-run-status").textContent).toBe("Running Live Vision Test...");
    act(() => {
      vi.advanceTimersByTime(FLIP_BENCHMARK_RUN_TIMEOUT_MS.live_vision - 1);
    });
    expect(screen.queryByTestId("flip-benchmark-run-error")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByTestId("flip-benchmark-run-error").textContent).toContain(
      "live vision test timed out",
    );
    expect(screen.queryByTestId("flip-benchmark-run-status")).toBeNull();
    expect(screen.getByTestId("flip-run-live-vision").textContent).toContain("Run Live Vision Test");
    expect((screen.getByTestId("flip-run-live-vision") as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows loading, empty, and missing-backend states without inventing prices", () => {
    summaryState.current = { ...summaryState.current, isLoading: true };
    priceState.current = { ...priceState.current, isLoading: true };
    const { unmount } = render(<AdminFlipBenchmarkPanel />);
    expect(screen.getAllByText("Loading…").length).toBeGreaterThan(0);
    unmount();

    summaryState.current = {
      ...summaryState.current,
      isLoading: false,
      isError: true,
      error: { message: 'No procedure found on path "flip.adminBenchmarkSummary"' },
    };
    priceState.current = {
      ...priceState.current,
      isLoading: false,
      data: { projects: [] },
    };
    render(<AdminFlipBenchmarkPanel />);
    expect(screen.getByRole("alert").textContent).toContain("benchmark API is not on this deploy yet");
    expect(screen.getByText("No Flip My Kitchen projects with price tracks yet.")).toBeTruthy();
    expect(screen.queryByText("$0")).toBeNull();
  });
});
