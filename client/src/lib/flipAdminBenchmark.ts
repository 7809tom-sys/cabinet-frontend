/**
 * Flip My Kitchen admin benchmark helpers.
 *
 * Scores, ranges, and rule results come from cabinet-backend. These helpers
 * only format values the API already returned and never invent prices.
 */

import { formatUsd } from "@/lib/flipPhase3Quote";

export const FLIP_BENCHMARK_PROMPT_VERSION = "flip-wall-detection-v6";
export const FLIP_BENCHMARK_PRICE_LIMIT = 25;

export const FLIP_BENCHMARK_CATEGORIES = ["base", "upper", "pantry", "appliance", "filler"] as const;
export type FlipBenchmarkCategoryKey = (typeof FLIP_BENCHMARK_CATEGORIES)[number];

export const FLIP_BENCHMARK_CATEGORY_LABELS: Record<FlipBenchmarkCategoryKey, string> = {
  base: "Base",
  upper: "Upper",
  pantry: "Pantry",
  appliance: "Appliance",
  filler: "Filler",
};

export const FLIP_BENCHMARK_MODES = ["calibration_regression", "live_vision"] as const;
export type FlipBenchmarkMode = (typeof FLIP_BENCHMARK_MODES)[number];

export type FlipBenchmarkCategoryScore = {
  expected: number;
  detected: number;
  tp: number;
  fn: number;
  fp: number;
  precision: number;
  recall: number;
  strictAccuracy: number;
};

export type FlipBenchmarkRuleCheck = {
  id: string;
  label: string;
  passed: boolean;
  details: string;
};

export type FlipBenchmarkCase = {
  caseId: string;
  title: string;
  wallLengthIn: number;
  expectedCount: number;
  detectedCount: number;
  tp: number;
  fn: number;
  fp: number;
  strictAccuracy: number;
  photoSvgDataUrl?: string;
  notes: string;
};

export type FlipBenchmarkTrackReport = {
  track: "refacing" | "new_construction";
  label: string;
  casesCount: number;
  overall: FlipBenchmarkCategoryScore;
  byCategory: Record<FlipBenchmarkCategoryKey, FlipBenchmarkCategoryScore>;
  ruleChecks: FlipBenchmarkRuleCheck[];
  cases: FlipBenchmarkCase[];
};

export type FlipBenchmarkReport = {
  generatedAt: string;
  promptVersion: string;
  mode: FlipBenchmarkMode;
  overall: FlipBenchmarkCategoryScore;
  tracks: {
    refacing: FlipBenchmarkTrackReport;
    newConstruction: FlipBenchmarkTrackReport;
  };
};

export type FlipAdminProjectPriceRow = {
  projectId: number;
  name: string;
  status: string;
  isTest: boolean;
  wallCount: number;
  itemCount: number;
  promptVersion: string | null;
  updatedAt: string;
  refaceLowUsd: number | null;
  refaceHighUsd: number | null;
  newKitchenLowUsd: number | null;
  newKitchenHighUsd: number | null;
  savingsLowUsd: number | null;
  savingsHighUsd: number | null;
};

export type FlipAdminProjectPriceCompare = {
  projects: FlipAdminProjectPriceRow[];
};

export const FLIP_BENCHMARK_RULES = [
  { id: "pantry_width", label: '18"/24" pantry width' },
  { id: "window_trim_offset", label: '2.5" window trim offset' },
  { id: "mid_run_upper_continuity", label: "Mid-run upper continuity" },
  { id: "doorway_hard_exclusion", label: "Doorway hard exclusion" },
  { id: "dw_range_anchor_scale", label: "DW/range anchor scale" },
] as const;

export type FlipBenchmarkRuleId = (typeof FLIP_BENCHMARK_RULES)[number]["id"];

export type FlipBenchmarkRuleBadge = {
  id: string;
  label: string;
  passed: boolean | null;
  details: string;
};

const EMPTY_SCORE: FlipBenchmarkCategoryScore = {
  expected: 0,
  detected: 0,
  tp: 0,
  fn: 0,
  fp: 0,
  precision: 0,
  recall: 0,
  strictAccuracy: 0,
};

export function emptyFlipBenchmarkScore(): FlipBenchmarkCategoryScore {
  return { ...EMPTY_SCORE };
}

/**
 * Backend Flip Benchmark scores are 0..1 ratios (`1` = 100%). Older fixtures
 * and some cached payloads still send 0..100 percentages. Values in 0..1 are
 * treated as ratios so `0.8` renders as `80%` and `1` renders as `100%`.
 */
export function flipScoreToPercent(value: number): number {
  if (value >= 0 && value <= 1) return value * 100;
  return value;
}

export function formatFlipScorePercent(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const rounded = Math.round(flipScoreToPercent(value) * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export const FLIP_BENCHMARK_RUN_TIMEOUT_MS: Record<FlipBenchmarkMode, number> = {
  calibration_regression: 60_000,
  live_vision: 300_000,
};

export function flipBenchmarkRunButtonLabel(mode: FlipBenchmarkMode, running: boolean): string {
  if (mode === "live_vision") return running ? "Running Live Vision Test..." : "Run Live Vision Test";
  return running ? "Running Regression Suite..." : "Run Regression Suite";
}

export function flipBenchmarkTimeoutMessage(mode: FlipBenchmarkMode): string {
  if (mode === "live_vision") {
    return "The live vision test timed out before the backend finished. Try again.";
  }
  return "The regression suite timed out before the backend finished. Try again.";
}

export function formatFlipTpFnFp(score: Pick<FlipBenchmarkCategoryScore, "tp" | "fn" | "fp"> | null | undefined): string {
  if (!score) return "—";
  return `${score.tp} / ${score.fn} / ${score.fp}`;
}

export function formatFlipUsdRange(low: number | null | undefined, high: number | null | undefined): string {
  const hasLow = low != null && Number.isFinite(low);
  const hasHigh = high != null && Number.isFinite(high);
  if (!hasLow && !hasHigh) return "—";
  if (hasLow && hasHigh) {
    if (low === high) return formatUsd(low);
    return `${formatUsd(low)} – ${formatUsd(high)}`;
  }
  return formatUsd((hasLow ? low : high) as number);
}

export function formatFlipBenchmarkMode(mode: string | null | undefined): string {
  if (mode === "live_vision") return "Live vision";
  if (mode === "calibration_regression") return "Calibration regression";
  return "—";
}

export function isFlipBenchmarkSvgDataUrl(value: string | null | undefined): value is string {
  return typeof value === "string" && value.startsWith("data:image/svg+xml");
}

export function isMissingFlipBenchmarkProcedure(message: string | null | undefined): boolean {
  const text = (message ?? "").toLowerCase();
  return (
    text.includes("no procedure found") ||
    text.includes("procedure not found") ||
    text.includes("unknown procedure") ||
    (text.includes("flip.") && text.includes("not found"))
  );
}

function normalizeRuleKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function ruleMatches(check: FlipBenchmarkRuleCheck, rule: (typeof FLIP_BENCHMARK_RULES)[number]): boolean {
  const id = normalizeRuleKey(check.id);
  const label = normalizeRuleKey(check.label);
  const expectedId = normalizeRuleKey(rule.id);
  const expectedLabel = normalizeRuleKey(rule.label);
  return id === expectedId || label === expectedLabel || id.includes(expectedId) || label.includes(expectedLabel);
}

export function mergeFlipBenchmarkRuleChecks(
  checks: readonly FlipBenchmarkRuleCheck[] | null | undefined,
): FlipBenchmarkRuleBadge[] {
  const remaining = [...(checks ?? [])];
  const badges: FlipBenchmarkRuleBadge[] = FLIP_BENCHMARK_RULES.map((rule) => {
    const index = remaining.findIndex((check) => ruleMatches(check, rule));
    if (index === -1) {
      return { id: rule.id, label: rule.label, passed: null, details: "Not reported yet." };
    }
    const [matched] = remaining.splice(index, 1);
    return {
      id: matched.id || rule.id,
      label: matched.label || rule.label,
      passed: matched.passed,
      details: matched.details,
    };
  });
  for (const extra of remaining) {
    badges.push({
      id: extra.id,
      label: extra.label,
      passed: extra.passed,
      details: extra.details,
    });
  }
  return badges;
}

export function categoryScore(
  report: FlipBenchmarkTrackReport | null | undefined,
  category: FlipBenchmarkCategoryKey,
): FlipBenchmarkCategoryScore | null {
  return report?.byCategory?.[category] ?? null;
}
