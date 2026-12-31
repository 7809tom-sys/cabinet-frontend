import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useFlipAdminBenchmarkApi, type FlipBlindPictureInfo, type FlipBlindPictureResult } from "@/lib/flipAdminBenchmarkApi";
import { useAdminCopy } from "@/hooks/useAdminCopy";


type Row = FlipBlindPictureInfo & { result?: FlipBlindPictureResult; error?: string };
const AT_ONCE = 2;

export function flipBlindSummary(rows: readonly Row[]) {
  const graded = rows.flatMap((row) => (row.result ? [row.result] : []));
  const right = graded.reduce((sum, row) => sum + row.right, 0);
  const total = graded.reduce((sum, row) => sum + row.total, 0);
  return { right, total, percent: total ? (right / total) * 100 : 0, perfect: graded.filter((row) => row.perfect).length, graded: graded.length, failed: rows.filter((row) => row.error).length };
}

/** One picture from each of five kitchens, each from a different angle. */
export function pickFlipBlindSample(pictures: readonly FlipBlindPictureInfo[], count = 5): FlipBlindPictureInfo[] {
  const kitchens = Array.from(new Set(pictures.map((picture) => picture.kitchen)));
  const step = Math.max(1, Math.floor(kitchens.length / count));
  return Array.from({ length: Math.min(count, kitchens.length) }, (_, turn) => {
    const shots = pictures.filter((picture) => picture.kitchen === kitchens[turn * step]);
    return shots[turn % shots.length]!;
  });
}

/** Runs the 50 unlabelled designer pictures through the site's own Gemini key, one at a time. */
export function FlipBlindTestCard() {
  const { tx } = useAdminCopy();
  const api = useFlipAdminBenchmarkApi();
  const pictures = api.adminBlindPictures.useQuery(undefined, { retry: false });
  const { mutateAsync } = api.runAdminBlindPicture.useMutation();
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [measured, setMeasured] = useState(false);
  const [ranMeasured, setRanMeasured] = useState(false);
  const stop = useRef(false);
  useEffect(() => () => { stop.current = true; }, []);

  async function run(list: FlipBlindPictureInfo[]) {
    if (list.length === 0) return;
    stop.current = false;
    setRunning(true);
    setRanMeasured(measured);
    setRows(list);
    let next = 0;
    const worker = async () => {
      while (!stop.current && next < list.length) {
        const picture = list[next++]!;
        const outcome = await mutateAsync({ index: picture.index, measured }).then(
          (result) => ({ result }),
          (error: unknown) => ({ error: error instanceof Error ? error.message : "This picture could not be read." }),
        );
        setRows((now) => now.map((row) => (row.index === picture.index ? { ...row, ...outcome } : row)));
        // A missing key fails every picture the same way, so do not keep going.
        if ("error" in outcome && /GEMINI_API_KEY/.test(outcome.error)) stop.current = true;
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
    setRunning(false);
  }

  const score = flipBlindSummary(rows);
  const total = pictures.data?.length ?? 50;
  const report = () => [
    `Flip blind test, ${ranMeasured ? "back wall measured" : "no measurements"}: ${score.percent.toFixed(1)}% (${score.right}/${score.total}), ${score.perfect} of ${score.graded} pictures perfect, ${score.failed} failed`,
    ...rows.filter((row) => row.error || (row.result && !row.result.perfect)).map((row) => `${row.index + 1}. ${row.kitchen}, ${row.shot}: ${row.error ?? `${row.result!.right}/${row.result!.total}${row.result!.extra ? `, ${row.result!.extra} invented` : ""}. Missed: ${row.result!.misses.join("; ") || "none"}`}`),
  ].join("\n");

  return (
    <Card data-testid="flip-blind-test">
      <CardHeader>
        <CardTitle className="font-serif text-xl">{tx("Blind picture test")}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {tx("Gemini looks at")} {total} {tx("pictures from our own designer with no names or sizes on them. We know every answer and grade it. Each picture uses at least one paid Gemini call.")}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {pictures.error ? <p role="alert" className="text-sm text-red-700">{tx("The blind test is not ready:")} {pictures.error.message}</p> : null}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={measured} disabled={running} onChange={(event) => setMeasured(event.target.checked)} />
          {tx("Give it the real back wall measurement")}
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={running || !pictures.data} onClick={() => void run(pickFlipBlindSample(pictures.data ?? []))}>{tx("Try 5 different kitchens")}</Button>
          <Button type="button" disabled={running || !pictures.data} onClick={() => void run(pictures.data ?? [])}>{tx("Run all")} {total}</Button>
          {running ? <Button type="button" variant="outline" onClick={() => { stop.current = true; }}>{tx("Stop")}</Button> : null}
          {!running && rows.length > 0 ? (
            <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(report()).then(() => toast.success(tx("Results copied.")), () => toast.error(tx("The results could not be copied.")))}>{tx("Copy results")}</Button>
          ) : null}
        </div>
        {rows.length > 0 ? (
          <>
            <p role="status" className="flex items-center gap-2 text-lg font-semibold">
              {running ? <Spinner className="h-4 w-4" aria-hidden="true" /> : null}
              {score.graded > 0 ? tx("{0}% right", { "0": score.percent.toFixed(1) }) : running ? tx("Reading the first pictures") : tx("No picture was graded")}
              <span className="text-sm font-normal text-muted-foreground">
                {score.right} {tx("of")} {score.total} {tx("cabinets,")} {score.perfect} {tx("of")} {score.graded} {tx("pictures perfect")}{score.failed ? tx(", {0} failed", { "0": score.failed }) : ""}. {score.graded + score.failed} {tx("of")} {rows.length} done.
              </span>
            </p>
            <ul className="space-y-1 text-sm">
              {rows.filter((row) => row.result || row.error).map((row) => (
                <li key={row.index} className={`rounded border px-3 py-2 ${row.result?.perfect ? "border-green-600 bg-green-50 text-green-950" : "border-red-600 bg-red-50 text-red-950"}`}>
                  <span className="font-medium">{row.index + 1}. {row.kitchen}, {row.shot}:</span>{" "}
                  {row.error ?? tx("{0} of {1}{2}", { "0": row.result!.right, "1": row.result!.total, "2": row.result!.extra ? `, ${row.result!.extra} invented` : "" })}
                  {row.result && row.result.misses.length > 0 ? <span className="block text-xs">{tx("Missed:")} {row.result.misses.join("; ")}</span> : null}
                  {row.result?.detail ? (
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer">{tx("Show everything Gemini read")}</summary>
                      <pre data-blind-detail={row.index} className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-all bg-white p-2 text-slate-900">{JSON.stringify(row.result.detail)}</pre>
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
