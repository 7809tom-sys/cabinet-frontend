import { describe, expect, it } from "vitest";
import {
  FLIP_BENCHMARK_PROMPT_VERSION,
  FLIP_BENCHMARK_RULES,
  FLIP_BENCHMARK_RUN_TIMEOUT_MS,
  flipBenchmarkRunButtonLabel,
  flipBenchmarkTimeoutMessage,
  flipScoreToPercent,
  formatFlipBenchmarkMode,
  formatFlipScorePercent,
  formatFlipTpFnFp,
  formatFlipUsdRange,
  isFlipBenchmarkSvgDataUrl,
  isMissingFlipBenchmarkProcedure,
  mergeFlipBenchmarkRuleChecks,
} from "./flipAdminBenchmark";

describe("Flip My Kitchen admin benchmark helpers", () => {
  it("formats strict accuracy and precision without inventing a score", () => {
    expect(formatFlipScorePercent(91.24)).toBe("91.2%");
    expect(formatFlipScorePercent(100)).toBe("100%");
    expect(formatFlipScorePercent(null)).toBe("—");
    expect(formatFlipScorePercent(undefined)).toBe("—");
    expect(formatFlipTpFnFp({ tp: 8, fn: 1, fp: 2 })).toBe("8 / 1 / 2");
    expect(formatFlipTpFnFp(null)).toBe("—");
  });

  it("renders 0..1 backend ratios and 0..100 percentages as the same percents", () => {
    expect(flipScoreToPercent(0.8)).toBe(80);
    expect(flipScoreToPercent(1)).toBe(100);
    expect(flipScoreToPercent(0.85)).toBe(85);
    expect(flipScoreToPercent(80)).toBe(80);
    expect(formatFlipScorePercent(0.8)).toBe("80%");
    expect(formatFlipScorePercent(0.9)).toBe("90%");
    expect(formatFlipScorePercent(1)).toBe("100%");
    expect(formatFlipScorePercent(1.0)).toBe("100%");
    expect(formatFlipScorePercent(0.85)).toBe("85%");
    expect(formatFlipScorePercent(0.833)).toBe("83.3%");
    expect(formatFlipScorePercent(0)).toBe("0%");
    expect(formatFlipScorePercent(0.007)).toBe("0.7%");
    expect(formatFlipScorePercent(80)).toBe("80%");
    expect(formatFlipScorePercent(86)).toBe("86%");
  });

  it("uses distinct running labels and timeout copy for each benchmark mode", () => {
    expect(flipBenchmarkRunButtonLabel("calibration_regression", false)).toBe("Run Regression Suite");
    expect(flipBenchmarkRunButtonLabel("calibration_regression", true)).toBe("Running Regression Suite...");
    expect(flipBenchmarkRunButtonLabel("live_vision", false)).toBe("Run Live Vision Test");
    expect(flipBenchmarkRunButtonLabel("live_vision", true)).toBe("Running Live Vision Test...");
    expect(flipBenchmarkTimeoutMessage("live_vision")).toContain("live vision test timed out");
    expect(flipBenchmarkTimeoutMessage("calibration_regression")).toContain("regression suite timed out");
    expect(FLIP_BENCHMARK_RUN_TIMEOUT_MS.live_vision).toBeGreaterThan(FLIP_BENCHMARK_RUN_TIMEOUT_MS.calibration_regression);
  });

  it("formats backend price ranges and leaves missing amounts blank", () => {
    expect(formatFlipUsdRange(4200, 5100)).toBe("$4,200 – $5,100");
    expect(formatFlipUsdRange(4200, 4200)).toBe("$4,200");
    expect(formatFlipUsdRange(null, 5100)).toBe("$5,100");
    expect(formatFlipUsdRange(null, null)).toBe("—");
  });

  it("keeps the five ground-truth rules visible even before a report arrives", () => {
    const pending = mergeFlipBenchmarkRuleChecks([]);
    expect(pending.map((rule) => rule.label)).toEqual(FLIP_BENCHMARK_RULES.map((rule) => rule.label));
    expect(pending.every((rule) => rule.passed == null)).toBe(true);

    const merged = mergeFlipBenchmarkRuleChecks([
      { id: "window_trim_offset", label: '2.5" window trim offset', passed: true, details: "Uppers stay clear of trim." },
      { id: "custom_extra", label: "Extra check", passed: false, details: "Needs review." },
    ]);
    expect(merged.find((rule) => rule.id === "window_trim_offset")?.passed).toBe(true);
    expect(merged.find((rule) => rule.id === "pantry_width")?.passed).toBeNull();
    expect(merged.at(-1)?.label).toBe("Extra check");
  });

  it("recognizes the current prompt, modes, SVG previews, and a missing backend procedure", () => {
    expect(FLIP_BENCHMARK_PROMPT_VERSION).toBe("flip-wall-detection-v6");
    expect(formatFlipBenchmarkMode("calibration_regression")).toBe("Calibration regression");
    expect(formatFlipBenchmarkMode("live_vision")).toBe("Live vision");
    expect(isFlipBenchmarkSvgDataUrl("data:image/svg+xml;utf8,<svg></svg>")).toBe(true);
    expect(isFlipBenchmarkSvgDataUrl("https://example.com/wall.svg")).toBe(false);
    expect(isMissingFlipBenchmarkProcedure('No procedure found on path "flip.adminBenchmarkSummary"')).toBe(true);
    expect(isMissingFlipBenchmarkProcedure("Forbidden")).toBe(false);
  });
});
