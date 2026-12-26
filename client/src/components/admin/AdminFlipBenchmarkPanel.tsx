import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, CircleHelp, XCircle } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { FlipBlindTestCard } from "./FlipBlindTestCard";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FLIP_ADMIN_PRICE_COMPARE_INPUT,
  useFlipAdminBenchmarkApi,
  useFlipAdminBenchmarkUtils,
} from "@/lib/flipAdminBenchmarkApi";
import {
  FLIP_BENCHMARK_CATEGORIES,
  FLIP_BENCHMARK_CATEGORY_LABELS,
  FLIP_BENCHMARK_PROMPT_VERSION,
  FLIP_BENCHMARK_RUN_TIMEOUT_MS,
  categoryScore,
  flipBenchmarkRunButtonLabel,
  flipBenchmarkTimeoutMessage,
  formatFlipBenchmarkMode,
  formatFlipScorePercent,
  formatFlipTpFnFp,
  formatFlipUsdRange,
  isFlipBenchmarkSvgDataUrl,
  isMissingFlipBenchmarkProcedure,
  mergeFlipBenchmarkRuleChecks,
  type FlipAdminProjectPriceRow,
  type FlipBenchmarkCase,
  type FlipBenchmarkCategoryScore,
  type FlipBenchmarkMode,
  type FlipBenchmarkReport,
  type FlipBenchmarkRuleBadge,
  type FlipBenchmarkTrackReport,
} from "@/lib/flipAdminBenchmark";

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-background px-3 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-2xl font-bold tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function ScoreCells({ score }: { score: FlipBenchmarkCategoryScore | null }) {
  return (
    <>
      <TableCell className="whitespace-nowrap tabular-nums">{formatFlipTpFnFp(score)}</TableCell>
      <TableCell className="tabular-nums">{formatFlipScorePercent(score?.precision)}</TableCell>
      <TableCell className="tabular-nums">{formatFlipScorePercent(score?.recall)}</TableCell>
      <TableCell className="tabular-nums">{formatFlipScorePercent(score?.strictAccuracy)}</TableCell>
    </>
  );
}

function RuleBadge({ rule, track }: { rule: FlipBenchmarkRuleBadge; track: string }) {
  const Icon = rule.passed === true ? CheckCircle2 : rule.passed === false ? XCircle : CircleHelp;
  const tone =
    rule.passed === true
      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
      : rule.passed === false
        ? "border-red-200 bg-red-50 text-red-950"
        : "border-slate-200 bg-slate-50 text-slate-700";
  return (
    <div className={`rounded-lg border px-3 py-2 ${tone}`} data-testid={`flip-rule-${track}-${rule.id}`}>
      <div className="flex items-start gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-sm font-semibold">{rule.label}</p>
          <p className="mt-0.5 text-xs leading-5">{rule.details || (rule.passed == null ? "Waiting for the benchmark." : "")}</p>
        </div>
      </div>
    </div>
  );
}

function CaseCard({ item }: { item: FlipBenchmarkCase }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-border" data-testid={`flip-case-${item.caseId}`}>
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{item.title}</p>
          <p className="text-xs text-muted-foreground">
            {item.wallLengthIn}" wall · expected {item.expectedCount} · detected {item.detectedCount}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums">{formatFlipScorePercent(item.strictAccuracy)}</p>
          <p className="text-[11px] tabular-nums text-muted-foreground">
            TP/FN/FP {item.tp}/{item.fn}/{item.fp}
          </p>
        </div>
      </button>
      {open ? (
        <div className="space-y-3 border-t px-3 py-3">
          {isFlipBenchmarkSvgDataUrl(item.photoSvgDataUrl) ? (
            <img
              src={item.photoSvgDataUrl}
              alt={`Wall elevation for ${item.title}`}
              className="max-h-64 w-full rounded-md border bg-white object-contain"
            />
          ) : (
            <p className="text-xs text-muted-foreground">No wall elevation preview for this case.</p>
          )}
          <p className="text-sm leading-6 text-muted-foreground">{item.notes || "No notes."}</p>
        </div>
      ) : null}
    </div>
  );
}

function TrackCases({ track }: { track: FlipBenchmarkTrackReport }) {
  if (track.cases.length === 0) {
    return <p className="text-sm text-muted-foreground">No {track.label} cases in this report.</p>;
  }
  return (
    <div className="space-y-2">
      {track.cases.map((item) => (
        <CaseCard key={item.caseId} item={item} />
      ))}
    </div>
  );
}

function PriceRow({ row }: { row: FlipAdminProjectPriceRow }) {
  return (
    <TableRow data-testid={`flip-price-row-${row.projectId}`}>
      <TableCell className="tabular-nums">{row.projectId}</TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{row.name}</span>
          {row.isTest ? (
            <Badge variant="outline" className="border-amber-400 text-amber-800">
              TEST
            </Badge>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">{row.status}</p>
      </TableCell>
      <TableCell className="whitespace-nowrap text-xs">{row.promptVersion || "—"}</TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {row.wallCount} walls · {row.itemCount} items
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {formatFlipUsdRange(row.refaceLowUsd, row.refaceHighUsd)}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {formatFlipUsdRange(row.newKitchenLowUsd, row.newKitchenHighUsd)}
      </TableCell>
      <TableCell className="whitespace-nowrap tabular-nums">
        {formatFlipUsdRange(row.savingsLowUsd, row.savingsHighUsd)}
      </TableCell>
      <TableCell>
        <Button asChild size="sm" variant="outline">
          <Link href={`/flip-my-kitchen?project=${row.projectId}`}>
            Open
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </TableCell>
    </TableRow>
  );
}

function QueryState({
  loading,
  error,
  empty,
  emptyLabel,
  onRetry,
}: {
  loading: boolean;
  error: { message: string } | null;
  empty: boolean;
  emptyLabel: string;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
        <Spinner className="h-4 w-4" /> Loading…
      </div>
    );
  }
  if (error) {
    const missing = isMissingFlipBenchmarkProcedure(error.message);
    return (
      <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
        <p>
          {missing
            ? "The Flip My Kitchen benchmark API is not on this deploy yet. Scores and price tracks will appear here after cabinet-backend ships the admin procedures."
            : `Could not load this Flip My Kitchen view: ${error.message}`}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }
  if (empty) {
    return <p className="py-6 text-sm text-muted-foreground">{emptyLabel}</p>;
  }
  return null;
}

export default function AdminFlipBenchmarkPanel() {
  const api = useFlipAdminBenchmarkApi();
  const utils = useFlipAdminBenchmarkUtils();
  const [liveReport, setLiveReport] = useState<FlipBenchmarkReport | null>(null);
  const [runningMode, setRunningMode] = useState<FlipBenchmarkMode | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const runTimeoutRef = useRef<number | null>(null);
  const runGenerationRef = useRef(0);

  const clearRunTimeout = () => {
    if (runTimeoutRef.current != null) {
      window.clearTimeout(runTimeoutRef.current);
      runTimeoutRef.current = null;
    }
  };

  const finishRun = () => {
    clearRunTimeout();
    setRunningMode(null);
  };

  useEffect(() => () => clearRunTimeout(), []);

  const summary = api.adminBenchmarkSummary.useQuery(undefined, { retry: false });
  const prices = api.adminProjectPriceCompare.useQuery(FLIP_ADMIN_PRICE_COMPARE_INPUT, { retry: false });
  const runBenchmark = api.runAdminBenchmark.useMutation({
    onSuccess: (result) => {
      finishRun();
      setRunError(null);
      setLiveReport(result);
      void utils.flip.adminBenchmarkSummary.invalidate();
      toast.success(
        result.mode === "live_vision" ? "Live vision test finished." : "Regression suite finished.",
      );
    },
    onError: (error) => {
      finishRun();
      const message = error.message || "The Flip My Kitchen benchmark could not run.";
      setRunError(message);
      toast.error(message);
    },
  });

  const report = liveReport ?? summary.data ?? null;
  const promptVersion = report?.promptVersion || FLIP_BENCHMARK_PROMPT_VERSION;
  const priceRows = prices.data?.projects ?? [];
  const isRunning = runningMode != null;

  const run = (mode: FlipBenchmarkMode) => {
    const generation = ++runGenerationRef.current;
    clearRunTimeout();
    setRunError(null);
    setRunningMode(mode);
    runTimeoutRef.current = window.setTimeout(() => {
      if (runGenerationRef.current !== generation) return;
      runTimeoutRef.current = null;
      setRunningMode(null);
      const message = flipBenchmarkTimeoutMessage(mode);
      setRunError(message);
      toast.error(message);
    }, FLIP_BENCHMARK_RUN_TIMEOUT_MS[mode]);
    runBenchmark.mutate({ mode });
  };

  const categoryRows = useMemo(
    () =>
      FLIP_BENCHMARK_CATEGORIES.map((category) => ({
        category,
        label: FLIP_BENCHMARK_CATEGORY_LABELS[category],
        refacing: categoryScore(report?.tracks.refacing, category),
        newConstruction: categoryScore(report?.tracks.newConstruction, category),
      })),
    [report],
  );

  return (
    <div className="space-y-6" data-testid="admin-flip-benchmark-panel">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b88a3d]">Flip My Kitchen</p>
          <h2 className="mt-1 font-serif text-3xl font-bold">Detection benchmark and price tracks</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Ground-truth Refacing vs New Construction detection scores sit next to the Reface Price vs New Kitchen Price
            comparison tracks for recent Flip My Kitchen projects.
          </p>
        </div>
        <Button asChild size="lg" className="w-full shrink-0 sm:w-auto">
          <Link href="/flip-my-kitchen" data-testid="flip-benchmark-open-btn">
            Open Flip My Kitchen
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <FlipBlindTestCard />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle className="font-serif text-xl">Dual-Track Detection Accuracy Benchmark</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Refacing vs. New Construction</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" data-testid="flip-prompt-version">
                {promptVersion}
              </Badge>
              {report ? <Badge variant="secondary">{formatFlipBenchmarkMode(report.mode)}</Badge> : null}
              <Button
                type="button"
                data-testid="flip-run-regression"
                disabled={isRunning}
                onClick={() => run("calibration_regression")}
              >
                {runningMode === "calibration_regression" ? (
                  <Spinner className="h-4 w-4" aria-hidden="true" />
                ) : null}
                {flipBenchmarkRunButtonLabel("calibration_regression", runningMode === "calibration_regression")}
              </Button>
              <Button
                type="button"
                variant="outline"
                data-testid="flip-run-live-vision"
                disabled={isRunning}
                onClick={() => run("live_vision")}
              >
                {runningMode === "live_vision" ? <Spinner className="h-4 w-4" aria-hidden="true" /> : null}
                {flipBenchmarkRunButtonLabel("live_vision", runningMode === "live_vision")}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {runningMode ? (
            <p className="text-sm text-muted-foreground" data-testid="flip-benchmark-run-status" role="status">
              {flipBenchmarkRunButtonLabel(runningMode, true)}
            </p>
          ) : null}
          {runError ? (
            <div
              className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
              role="alert"
              data-testid="flip-benchmark-run-error"
            >
              <p>{runError}</p>
            </div>
          ) : null}
          <QueryState
            loading={summary.isLoading && !report}
            error={!report ? summary.error : null}
            empty={!summary.isLoading && !summary.error && !report}
            emptyLabel="No benchmark report yet. Run the regression suite to score Refacing and New Construction."
            onRetry={() => {
              void summary.refetch();
            }}
          />

          {report ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="flip-benchmark-kpis">
                <KpiCard
                  label="Overall accuracy"
                  value={formatFlipScorePercent(report.overall.strictAccuracy)}
                  hint={`${report.tracks.refacing.casesCount + report.tracks.newConstruction.casesCount} cases`}
                />
                <KpiCard
                  label="Refacing track"
                  value={formatFlipScorePercent(report.tracks.refacing.overall.strictAccuracy)}
                  hint={`${report.tracks.refacing.casesCount} cases`}
                />
                <KpiCard
                  label="New Construction track"
                  value={formatFlipScorePercent(report.tracks.newConstruction.overall.strictAccuracy)}
                  hint={`${report.tracks.newConstruction.casesCount} cases`}
                />
                <KpiCard
                  label="Prompt version"
                  value={promptVersion}
                  hint={report.generatedAt ? `Generated ${report.generatedAt}` : undefined}
                />
              </div>

              <div className="overflow-x-auto rounded-lg border" data-testid="flip-category-table">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead colSpan={4} className="text-center">
                        Refacing
                      </TableHead>
                      <TableHead colSpan={4} className="text-center">
                        New Construction
                      </TableHead>
                    </TableRow>
                    <TableRow>
                      <TableHead />
                      <TableHead>TP / FN / FP</TableHead>
                      <TableHead>Precision</TableHead>
                      <TableHead>Recall</TableHead>
                      <TableHead>Strict accuracy</TableHead>
                      <TableHead>TP / FN / FP</TableHead>
                      <TableHead>Precision</TableHead>
                      <TableHead>Recall</TableHead>
                      <TableHead>Strict accuracy</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categoryRows.map((row) => (
                      <TableRow key={row.category}>
                        <TableCell className="font-medium">{row.label}</TableCell>
                        <ScoreCells score={row.refacing} />
                        <ScoreCells score={row.newConstruction} />
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  <h3 className="font-serif text-lg font-semibold">Refacing rule checks</h3>
                  <div className="grid gap-2">
                    {mergeFlipBenchmarkRuleChecks(report.tracks.refacing.ruleChecks).map((rule) => (
                      <RuleBadge key={`refacing-${rule.id}`} rule={rule} track="refacing" />
                    ))}
                  </div>
                </div>
                <div className="space-y-2">
                  <h3 className="font-serif text-lg font-semibold">New Construction rule checks</h3>
                  <div className="grid gap-2">
                    {mergeFlipBenchmarkRuleChecks(report.tracks.newConstruction.ruleChecks).map((rule) => (
                      <RuleBadge key={`new-${rule.id}`} rule={rule} track="new-construction" />
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-2">
                  <h3 className="font-serif text-lg font-semibold">Refacing cases</h3>
                  <TrackCases track={report.tracks.refacing} />
                </div>
                <div className="space-y-2">
                  <h3 className="font-serif text-lg font-semibold">New Construction cases</h3>
                  <TrackCases track={report.tracks.newConstruction} />
                </div>
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-xl">Reface Price vs. New Kitchen Price Tracks</CardTitle>
          <p className="text-sm text-muted-foreground">
            Recent Flip My Kitchen projects with the stored reface range, new-kitchen range, and estimated savings.
          </p>
        </CardHeader>
        <CardContent>
          <QueryState
            loading={prices.isLoading}
            error={prices.error}
            empty={!prices.isLoading && !prices.error && priceRows.length === 0}
            emptyLabel="No Flip My Kitchen projects with price tracks yet."
            onRetry={() => {
              void prices.refetch();
            }}
          />
          {!prices.isLoading && !prices.error && priceRows.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border" data-testid="flip-price-table">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Prompt</TableHead>
                    <TableHead>Layout</TableHead>
                    <TableHead>Reface Estimate Range</TableHead>
                    <TableHead>New Kitchen Estimate Range</TableHead>
                    <TableHead>Estimated Savings</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {priceRows.map((row) => (
                    <PriceRow key={row.projectId} row={row} />
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
