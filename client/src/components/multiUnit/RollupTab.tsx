import { useEffect, useMemo, useState, type ReactNode } from "react";
import { trackEvent } from "@/lib/analyticsEvents";
import {
  AlertTriangle, Boxes, CheckCircle2, Download, FileSpreadsheet, Layers,
  MessageSquarePlus, PackageCheck, Send, ShieldCheck, Truck, XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { multiUnitApi, downloadCsv } from "@/lib/multiUnitApi";
import { formatNumber, formatShortDate } from "@/lib/multiUnitUi";
import {
  MULTI_UNIT_SAMPLE_STATUS_LABELS,
  MULTI_UNIT_STATUS_LABELS,
  bathroomFixtureKindLabel,
  finishStandardLabel,
  type MultiUnitSampleStatus,
  type MultiUnitProjectStatus,
} from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

function prettyColorCode(code: string | null | undefined): string {
  const raw = String(code ?? "").trim();
  const match = raw.match(/^SW\s*(\d+)$/i);
  return match ? `SW ${match[1]}` : raw;
}

const EMAIL_STATUS_LABEL: Record<string, string> = {
  sent: "Email sent",
  no_email: "No partner email",
  not_configured: "Email not configured",
  failed: "Email failed",
};

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-stone-500">{label}</p>
      <p className="mt-1.5 font-serif text-3xl text-stone-900 tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-stone-500">{hint}</p> : null}
    </div>
  );
}

function LaneCard({
  title, subtitle, children, accent = "stone",
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  accent?: "stone" | "amber" | "blue";
}) {
  const line = accent === "amber" ? "bg-amber-400" : accent === "blue" ? "bg-sky-500" : "bg-stone-300";
  return (
    <Card className="overflow-hidden border-stone-200 bg-white">
      <div className={`h-1 w-full ${line}`} />
      <CardHeader className="pb-2">
        <CardTitle className="font-serif text-lg">{title}</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="text-sm text-stone-700">{children}</CardContent>
    </Card>
  );
}

export function RollupTab({ data, refetch }: { data: any; refetch: () => Promise<unknown> }) {
  const { project, products, plans, rollup, permissions, readiness, factoryPartners, lanes, quoteRequests, currentSample, customRequests } = data;
  const [selectedFactoryIds, setSelectedFactoryIds] = useState<number[]>(() => (factoryPartners ?? []).map((partner: any) => partner.id));
  const [exporting, setExporting] = useState<string | null>(null);
  const [awardFactoryId, setAwardFactoryId] = useState<string>("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrier, setCarrier] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [requestText, setRequestText] = useState("");

  useEffect(() => {
    const liveIds = new Set<number>((factoryPartners ?? []).map((partner: any) => partner.id));
    setSelectedFactoryIds((current) => {
      const retained = current.filter((id) => liveIds.has(id));
      return retained.length > 0 ? retained : Array.from(liveIds);
    });
  }, [factoryPartners]);
  useEffect(() => {
    const factoryRequests = (quoteRequests ?? []).filter((request: any) => request.kind === "factory");
    if (!awardFactoryId && factoryRequests[0]) setAwardFactoryId(String(factoryRequests[0].partnerId));
  }, [quoteRequests, awardFactoryId]);

  const submitQuotes = multiUnitApi.submitQuoteRequests.useMutation({
    onSuccess: async (result: { quoteRequestCount: number; lanes: Array<{ emailStatus: string }> }) => {
      if (result.quoteRequestCount > 0) trackEvent("generate_lead", { lead_type: "multi_unit_quote" });
      toast.success(`${result.quoteRequestCount} quote request${result.quoteRequestCount === 1 ? "" : "s"} recorded`);
      const delivered = result.lanes.filter((lane) => lane.emailStatus === "sent").length;
      if (delivered < result.lanes.length) {
        toast.message("Some partner emails were not delivered", {
          description: "The requests are saved on the project and in the CRM. Check partner email settings.",
        });
      }
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not submit quote requests."),
  });
  const exportBuildList = multiUnitApi.exportBuildList.useMutation();
  const approveSample = multiUnitApi.approveSample.useMutation({
    onSuccess: async () => {
      toast.success("Sample approved", { description: "The order can now be released to production by Old Guys Cabinetry." });
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not approve the sample."),
  });
  const rejectSample = multiUnitApi.rejectSample.useMutation({
    onSuccess: async () => {
      toast.success("Sample rejected", { description: "The project returned to the finish and door style step." });
      setRejectOpen(false);
      setRejectReason("");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not reject the sample."),
  });
  const requestElse = multiUnitApi.requestSomethingElse.useMutation({
    onSuccess: async () => {
      toast.success("Request saved", { description: "Old Guys Cabinetry staff will follow up. It is also on the project CRM record." });
      setRequestText("");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not save the request."),
  });
  const markPriceAgreed = multiUnitApi.adminMarkPriceAgreed.useMutation({
    onSuccess: async () => {
      toast.success("Price recorded as agreed", { description: "Request the factory door sample next." });
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not record the price agreement."),
  });
  const requestSample = multiUnitApi.adminRequestSample.useMutation({
    onSuccess: async (result: { round: number }) => {
      toast.success(`Sample round ${result.round} requested`, { description: "The factory makes the door sample in the chosen style and finish." });
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not request the sample."),
  });
  const markSampleShipped = multiUnitApi.adminMarkSampleShipped.useMutation({
    onSuccess: async () => {
      toast.success("Sample marked shipped", { description: "The builder can now approve or reject it." });
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not mark the sample shipped."),
  });
  const releaseToProduction = multiUnitApi.adminReleaseToProduction.useMutation({
    onSuccess: async () => {
      toast.success("Order released to production");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not release the order."),
  });

  const selectedFactories = useMemo(
    () => (factoryPartners ?? []).filter((partner: any) => selectedFactoryIds.includes(partner.id)),
    [factoryPartners, selectedFactoryIds],
  );
  const batchHasLines = (batch: any) => batch.totalUnits > 0 && batch.lines.length > 0;
  const currentSampleStatus = (currentSample?.status ?? "none") as MultiUnitSampleStatus;
  const sampleStatusLabel = MULTI_UNIT_SAMPLE_STATUS_LABELS[currentSampleStatus] ?? "Not requested";
  const canSubmit = permissions.canSubmitQuoteRequests && readiness.ready && selectedFactories.length > 0;
  const factoryRequests = (quoteRequests ?? []).filter((request: any) => request.kind === "factory");
  const activeAwardOptions = (factoryPartners ?? []).length > 0
    ? factoryPartners
    : factoryRequests.map((request: any) => ({ id: request.partnerId, name: request.partnerName }));

  const runExport = async (partnerId?: number) => {
    const key = partnerId ? `partner-${partnerId}` : "master";
    setExporting(key);
    try {
      const result = await exportBuildList.mutateAsync({ projectId: project.id, partnerId });
      downloadCsv(result.filename, result.csv);
      const missing = (result.missingSkuCount ?? 0) + (result.missingFinishCount ?? 0) + (result.missingDoorStyleCount ?? 0);
      toast.success(`Downloaded ${result.filename}`, {
        description: missing > 0 ? `${missing} factory mapping${missing === 1 ? "" : "s"} still need attention.` : "Factory SKUs and finish names are filled in.",
      });
    } catch (error: any) {
      toast.error(error?.message || "Could not export the build list.");
    } finally {
      setExporting(null);
    }
  };
  const container = rollup.container;
  const containerValue = container.containers == null ? "Not available" : `${container.containers}`;
  const containerHint = container.basis === "unset"
    ? "Assembled-cabinet container count is not set for a factory yet."
    : container.note;

  return (
    <div className="space-y-6">
      {!readiness.ready && (
        <Card className="border-amber-200 bg-amber-50/70">
          <CardContent className="flex items-start gap-3 p-5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h2 className="font-semibold text-amber-950">Finish these before submitting to factories</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-amber-950/80">
                {readiness.blockers.map((blocker: string, index: number) => <li key={index}>{blocker}</li>)}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}
      {readiness.ready && readiness.warnings?.length > 0 && (
        <Card className="border-sky-200 bg-sky-50/70">
          <CardContent className="flex items-start gap-3 p-5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
            <div>
              <h2 className="font-semibold text-sky-950">Optional items not selected</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 text-sky-950/80">
                {readiness.warnings.map((warning: string, index: number) => <li key={index}>{warning}</li>)}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label={project.projectType === "hotel" ? "Room types" : "Floor plans"} value={formatNumber(plans.length)} hint={`${plans.reduce((sum: number, plan: any) => sum + (plan.hasDesign ? 1 : 0), 0)} saved in the Designer`} />
        <Metric label="Units assigned" value={formatNumber(rollup.designedUnits)} hint={`out of ${formatNumber(rollup.targetUnits)} project units`} />
        <Metric label="Cabinets" value={formatNumber(rollup.totalCabinets)} hint="all floor plans × their unit counts" />
        <Metric label="Container estimate" value={containerValue} hint={container.basis === "flat_packed"
          ? `about ${formatNumber(container.cabinetsPerContainer)} flat-packed cabinets / container`
          : container.basis === "assembled"
            ? `${formatNumber(container.cabinetsPerContainer)} assembled cabinets / container`
            : "factory must supply assembled capacity"} />
      </div>
      <div className="-mt-3 flex items-start gap-2 text-xs leading-5 text-stone-500">
        <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>{containerHint} The factory or shipper confirms the real number.</span>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-stone-900">Rolled-up build list</h2>
          <p className="mt-1 text-sm text-stone-600">One master cabinet code per cabinet. Quantities are split by finish batch.</p>
        </div>
      </div>

      {rollup.batches.map((batch: any) => (
        <Card key={batch.id} className={`border-stone-200 bg-white ${batch.isDefault ? "ring-1 ring-amber-200" : ""}`}>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-serif text-xl">{batch.name}</CardTitle>
                  {batch.isDefault && <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900">Project finish</Badge>}
                  <Badge variant="secondary" className="bg-stone-100 text-stone-700">{batch.totalUnits} units</Badge>
                  <Badge variant="secondary" className="bg-stone-100 text-stone-700">{formatNumber(batch.totalCabinets)} cabinets</Badge>
                  {batch.bathroomFixtureCount > 0 && (
                    <Badge variant="secondary" className="bg-sky-50 text-sky-800">
                      {formatNumber(batch.bathroomFixtureCount)} bathroom fixture{batch.bathroomFixtureCount === 1 ? "" : "s"}
                    </Badge>
                  )}
                </div>
                <CardDescription className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-sm border border-black/10" style={{ backgroundColor: batch.finishHex ?? "#e7e5e4" }} />
                    {finishStandardLabel(batch.finishType)} {batch.finishCode ? `${prettyColorCode(batch.finishCode)} · ${batch.finishName ?? ""}` : "not chosen"}
                  </span>
                  <span>Door style: {batch.doorStyleName ?? "not chosen"}</span>
                  <span>Countertop: {batch.countertopProduct?.name ?? products?.countertop?.name ?? "not chosen"}</span>
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {batchHasLines(batch) ? (
              <div className="overflow-x-auto rounded-lg border border-stone-200">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Master cabinet code</th>
                      <th className="px-3 py-2 font-medium">Description</th>
                      <th className="px-3 py-2 text-right font-medium">Total quantity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {batch.lines.map((line: any) => (
                      <tr key={line.codeKey} className="hover:bg-stone-50/60">
                        <td className="px-3 py-2 font-mono text-xs font-semibold text-stone-900">{line.masterCode}</td>
                        <td className="px-3 py-2 text-stone-600">{line.description ?? "—"}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-stone-900">{formatNumber(line.quantity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-lg border border-dashed border-stone-200 px-4 py-5 text-sm text-stone-500">
                {batch.totalUnits === 0
                  ? "No units are assigned to this batch yet."
                  : "No cabinets have been saved on the plans assigned to this batch yet."}
              </p>
            )}
          </CardContent>
        </Card>
      ))}

      <Card className="border-stone-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="font-serif text-xl">All cabinets by master code</CardTitle>
          <CardDescription>Every batch added together. W-1530 and W-15-30 are one cabinet through the shared code lookup.</CardDescription>
        </CardHeader>
        <CardContent>
          {rollup.cabinetTotals.length === 0 ? (
            <p className="rounded-lg border border-dashed border-stone-200 px-4 py-6 text-sm text-stone-500">
              No cabinet quantities yet. Design a floor plan and save it to this project.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-stone-200">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Master cabinet code</th>
                    <th className="px-3 py-2 font-medium">Description</th>
                    <th className="px-3 py-2 text-right font-medium">Total quantity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {rollup.cabinetTotals.map((line: any) => (
                    <tr key={line.codeKey}>
                      <td className="px-3 py-2 font-mono text-xs font-semibold text-stone-900">{line.masterCode}</td>
                      <td className="px-3 py-2 text-stone-600">{line.description ?? "—"}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-stone-900">{formatNumber(line.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-stone-50">
                  <tr>
                    <td colSpan={2} className="px-3 py-2 font-semibold text-stone-900">Total cabinets</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-stone-900">{formatNumber(rollup.totalCabinets)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div>
        <h2 className="font-serif text-2xl text-stone-900">Separate quote lanes</h2>
        <p className="mt-1 max-w-4xl text-sm leading-6 text-stone-600">
          Countertops, hardware and Pelican items are not part of the cabinet factory build list. Each is quoted by its own supplier;
          Old Guys Cabinetry negotiates the best price for the builder and the builder view stays price-free.
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <LaneCard
          title="Quartz countertop"
          subtitle="Sent as its own quote to the connected fabricator. Not billed as part of the cabinet order."
          accent="blue"
        >
          {!products?.countertop && (
            <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">Choose a quartz countertop color in the Finish tab.</p>
          )}
          {rollup.countertopTotals.length === 0 ? (
            <p className="text-stone-500">No countertop area has been measured from the saved floor plans yet.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-stone-100">
                {rollup.countertopTotals.map((entry: any, index: number) => (
                  <tr key={entry.product?.id ?? index}>
                    <td className="py-2 pr-3">
                      <span className="font-medium text-stone-900">{entry.product?.name ?? "Countertop color not selected"}</span>
                      <span className="block text-xs text-stone-500">{entry.squareFeet} sq ft · {entry.percentOfUnits}% of units</span>
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums text-stone-900">
                      {formatNumber(entry.slabs)} slab{entry.slabs === 1 ? "" : "s"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-stone-200">
                  <td className="pt-2 text-sm font-semibold text-stone-900">Total · {rollup.totalCountertopSqFt} sq ft</td>
                  <td className="pt-2 text-right text-sm font-semibold tabular-nums text-stone-900">{formatNumber(rollup.totalCountertopSlabs)} slabs</td>
                </tr>
              </tfoot>
            </table>
          )}
          <p className="mt-3 text-xs leading-5 text-stone-500">
            Whole slabs are pooled across every floor plan and unit count. The fabricator confirms the final slab count and installed pricing.
          </p>
        </LaneCard>

        <LaneCard
          title="Pelican container order"
          subtitle="Backsplash, sink, faucet, flooring and bathroom fixtures. Separate from the cabinet factories and ordered by the container load."
          accent="amber"
        >
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-2">
              <div>
                <p className="font-medium text-stone-900">Backsplash</p>
                <p className="text-xs text-stone-500">{products?.backsplash?.name ?? "Optional — not selected"}</p>
              </div>
              <span className="text-right font-semibold tabular-nums text-stone-900">
                {products?.backsplash && rollup.backsplashSqFt > 0 ? `${rollup.backsplashSqFt} sq ft` : "—"}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-2">
              <div>
                <p className="font-medium text-stone-900">Kitchen sink</p>
                <p className="text-xs text-stone-500">{products?.sink?.name ?? "Not selected"}</p>
              </div>
              <span className="text-right font-semibold tabular-nums text-stone-900">{products?.sink ? `${formatNumber(rollup.sinkCount)} pcs` : "—"}</span>
            </div>
            <div className="flex items-start justify-between gap-3 border-b border-stone-100 pb-2">
              <div>
                <p className="font-medium text-stone-900">Kitchen faucet</p>
                <p className="text-xs text-stone-500">{products?.faucet?.name ?? "Not selected"}</p>
              </div>
              <span className="text-right font-semibold tabular-nums text-stone-900">{products?.faucet ? `${formatNumber(rollup.faucetCount)} pcs` : "—"}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-stone-900">Flooring</p>
                <p className="text-xs text-stone-500">{products?.flooring?.name ?? "Optional — not selected"}</p>
              </div>
              <span className="text-right font-semibold tabular-nums text-stone-900">
                {products?.flooring && rollup.flooringSqFt > 0 ? `${formatNumber(rollup.flooringSqFt)} sq ft` : "—"}
              </span>
            </div>
          </div>
          {rollup.bathroomFixtures?.length > 0 && (
            <div className="mt-3 border-t border-stone-100 pt-3">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium text-stone-900">Bathroom fixtures</p>
                <span className="text-xs text-stone-500">{formatNumber(rollup.bathroomFixtureCount)} pcs total</span>
              </div>
              <ul className="mt-2 space-y-2">
                {rollup.bathroomFixtures.map((fixture: any, index: number) => (
                  <li key={`${fixture.kind}-${fixture.product?.id ?? fixture.product?.code ?? index}`} className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-stone-900">{fixture.product?.name ?? "Bathroom fixture"}</p>
                      <p className="text-xs text-stone-500">
                        {bathroomFixtureKindLabel(fixture.kind)}
                        {fixture.product?.code ? ` · ${fixture.product.code}` : ""}
                      </p>
                    </div>
                    <span className="text-right font-semibold tabular-nums text-stone-900">{formatNumber(fixture.quantity)} pcs</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-3 text-xs leading-5 text-stone-500">
            Container count for Pelican items is confirmed by the supplier. It is not added to the cabinet container estimate.
          </p>
        </LaneCard>

        <LaneCard
          title="Cabinet hardware"
          subtitle="Piece counts from every floor plan, quoted separately by the hardware supplier."
          accent="stone"
        >
          {rollup.hardwareTotals.length === 0 ? (
            <p className="text-stone-500">No hardware pieces yet. The Designer counts knobs and pulls from the cabinets.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-stone-100">
                {rollup.hardwareTotals.map((entry: any, index: number) => (
                  <tr key={index}>
                    <td className="py-2 pr-3">
                      <p className="font-medium text-stone-900">{entry.item?.name ?? "Hardware item not selected"}</p>
                      <p className="text-xs text-stone-500">
                        {entry.pieces.knobs > 0 ? `${entry.pieces.knobs} knobs` : ""}
                        {entry.pieces.knobs > 0 && (entry.pieces.pulls + entry.pieces.cupPulls) > 0 ? " · " : ""}
                        {(entry.pieces.pulls + entry.pieces.cupPulls) > 0 ? `${entry.pieces.pulls + entry.pieces.cupPulls} pulls` : ""}
                        {entry.pieces.cupPulls > 0 ? ` (${entry.pieces.cupPulls} cup)` : ""}
                      </p>
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums text-stone-900">{formatNumber(entry.quantity)} pcs</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-3 text-xs leading-5 text-stone-500">Hardware does not ship with the cabinets.</p>
        </LaneCard>

        <LaneCard
          title="Quote lanes ready"
          subtitle="Who receives each separate quote request."
          accent="blue"
        >
          <ul className="space-y-2">
            <li className="flex items-center justify-between gap-3">
              <span>Countertop fabricator</span>
              <span className={lanes?.countertop ? "font-medium text-emerald-700" : "font-medium text-amber-700"}>{lanes?.countertop?.name ?? "Not configured"}</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Hardware supplier</span>
              <span className={lanes?.hardware ? "font-medium text-emerald-700" : "font-medium text-amber-700"}>{lanes?.hardware?.name ?? "Not configured"}</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Pelican</span>
              <span className={lanes?.pelican ? "font-medium text-emerald-700" : "font-medium text-amber-700"}>{lanes?.pelican?.name ?? "Not configured"}</span>
            </li>
          </ul>
          <p className="mt-3 text-xs leading-5 text-stone-500">Supplier and fabricator assignments are admin settings. Open decisions stay unset until Tom confirms them.</p>
        </LaneCard>
      </div>

      <Card className="border-stone-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 font-serif text-xl"><FileSpreadsheet className="h-5 w-5 text-amber-700" /> Export and send</CardTitle>
          <CardDescription>
            The master build list uses master cabinet codes. A factory build list substitutes that factory's own SKUs, finish names and door-style names.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => runExport()} disabled={exporting === "master"}>
              <Download className="mr-2 h-4 w-4" /> {exporting === "master" ? "Preparing…" : "Master build list (CSV)"}
            </Button>
            {(factoryPartners ?? []).map((partner: any) => (
              <Button key={partner.id} variant="outline" onClick={() => runExport(partner.id)} disabled={exporting === `partner-${partner.id}`}>
                <Download className="mr-2 h-4 w-4" /> {exporting === `partner-${partner.id}` ? "Preparing…" : `${partner.name} (CSV)`}
              </Button>
            ))}
            {(factoryPartners ?? []).length === 0 && (
              <p className="text-sm text-stone-500">No factory is live for quote requests yet. An admin can activate one in partner settings.</p>
            )}
          </div>

          {permissions.canSubmitQuoteRequests ? (
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="font-semibold text-stone-900">Send the same build list to selected partner factories</p>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-stone-600">
                    Each factory gets the rolled-up cabinet list in its own SKUs. The countertop, hardware and Pelican quote lanes go out separately.
                    This moves the project to “Quote requested”.
                  </p>
                </div>
                <Button
                  onClick={() => submitQuotes.mutate({ projectId: project.id, factoryPartnerIds: selectedFactories.map((partner: any) => partner.id) })}
                  disabled={!canSubmit || submitQuotes.isPending}
                  className="shrink-0"
                >
                  <Send className="mr-2 h-4 w-4" />
                  {submitQuotes.isPending ? "Sending…" : "Send quote requests"}
                </Button>
              </div>
              {(factoryPartners ?? []).length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {(factoryPartners ?? []).map((partner: any) => {
                    const checked = selectedFactoryIds.includes(partner.id);
                    return (
                      <label key={partner.id} className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${checked ? "border-amber-300 bg-amber-50 text-amber-950" : "border-stone-200 bg-white text-stone-600"}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => {
                            setSelectedFactoryIds((current) => event.target.checked
                              ? [...current, partner.id]
                              : current.filter((id) => id !== partner.id));
                          }}
                          className="h-4 w-4 accent-amber-600"
                        />
                        {partner.name}{partner.country ? ` · ${partner.country}` : ""}
                      </label>
                    );
                  })}
                </div>
              )}
              {!readiness.ready && (
                <p className="mt-3 text-xs text-amber-800">Resolve the checklist above before sending.</p>
              )}
              {readiness.ready && selectedFactories.length === 0 && (
                <p className="mt-3 text-xs text-amber-800">Select at least one partner factory.</p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-600">
              {project.status === "designing"
                ? "Only the project owner can submit quote requests."
                : "Quote requests have already been sent. The project is now at the “" + MULTI_UNIT_STATUS_LABELS[project.status as MultiUnitProjectStatus] + "” stage."}
            </div>
          )}
        </CardContent>
      </Card>

      <SampleWorkflow
        data={data}
        permissions={permissions}
        currentSample={currentSample}
        currentSampleStatus={currentSampleStatus}
        sampleStatusLabel={sampleStatusLabel}
        factoryRequests={factoryRequests}
        activeAwardOptions={activeAwardOptions}
        awardFactoryId={awardFactoryId}
        setAwardFactoryId={setAwardFactoryId}
        trackingNumber={trackingNumber}
        setTrackingNumber={setTrackingNumber}
        carrier={carrier}
        setCarrier={setCarrier}
        rejectOpen={rejectOpen}
        setRejectOpen={setRejectOpen}
        rejectReason={rejectReason}
        setRejectReason={setRejectReason}
        approveSample={approveSample}
        rejectSample={rejectSample}
        markPriceAgreed={markPriceAgreed}
        requestSample={requestSample}
        markSampleShipped={markSampleShipped}
        releaseToProduction={releaseToProduction}
      />

      <Card className="border-stone-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 font-serif text-xl"><MessageSquarePlus className="h-5 w-5 text-amber-700" /> Request something else</CardTitle>
          <CardDescription>
            Need a finish, product, door style, appliance or anything that is not in the system? Tell Old Guys Cabinetry. It is saved to the project and the CRM, and staff follow up.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={requestText}
            onChange={(event) => setRequestText(event.target.value)}
            placeholder="Describe what you need — for example a factory-specific finish, a different sink brand, or a door profile that is not in the list."
            rows={3}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-stone-500">This is a request, not an order. It does not change the roll-up on its own.</p>
            <Button
              variant="outline"
              disabled={requestText.trim().length < 3 || requestElse.isPending}
              onClick={() => requestElse.mutate({ projectId: project.id, description: requestText.trim() })}
            >
              {requestElse.isPending ? "Saving request…" : "Send request"}
            </Button>
          </div>
          {(customRequests ?? []).length > 0 && (
            <div className="space-y-2 border-t border-stone-100 pt-4">
              {(customRequests as any[]).map((request) => (
                <div key={request.id} className="rounded-lg border border-stone-100 bg-stone-50/70 px-3 py-2">
                  <p className="text-sm text-stone-800">{request.description}</p>
                  <p className="mt-1 text-xs text-stone-500">{formatShortDate(request.createdAt)} · {String(request.status).replace(/_/g, " ")}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-stone-200 bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="font-serif text-xl">Quote request record</CardTitle>
          <CardDescription>Saved to the project and the CRM. Prices are not shown in the builder view.</CardDescription>
        </CardHeader>
        <CardContent>
          {(quoteRequests ?? []).length === 0 ? (
            <p className="text-sm text-stone-500">No quote requests have been sent yet.</p>
          ) : (
            <div className="space-y-2">
              {(quoteRequests as any[]).map((request) => (
                <div key={request.id} className="flex flex-col gap-1 rounded-lg border border-stone-100 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="text-sm font-medium capitalize text-stone-900">{request.kind} quote</span>
                    <span className="ml-2 text-sm text-stone-600">{request.partnerName}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <Badge variant="outline" className="border-stone-200 bg-stone-50 capitalize text-stone-700">{String(request.status).replace(/_/g, " ")}</Badge>
                    <span>{EMAIL_STATUS_LABEL[request.emailStatus] ?? request.emailStatus ?? "Saved"}</span>
                    <span>· {formatShortDate(request.sentAt ?? request.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SampleWorkflow(props: any) {
  const {
    data, permissions, currentSample, currentSampleStatus, sampleStatusLabel, activeAwardOptions,
    awardFactoryId, setAwardFactoryId, trackingNumber, setTrackingNumber, carrier, setCarrier,
    rejectOpen, setRejectOpen, rejectReason, setRejectReason,
    approveSample, rejectSample, markPriceAgreed, requestSample, markSampleShipped, releaseToProduction,
  } = props;
  const { project, isAdmin } = data;
  return (
    <Card className="overflow-hidden border-stone-200 bg-white">
      <div className="h-1 w-full bg-gradient-to-r from-[#142033] to-[#d8ab52]" />
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 font-serif text-xl">
              <ShieldCheck className="h-5 w-5 text-amber-700" /> Door sample and release
            </CardTitle>
            <CardDescription>
              The order cannot move to “Released to production” without “Sample approved”.
              A rejected sample returns the project to the finish or door-style choice and the factory makes a new sample.
            </CardDescription>
          </div>
          <Badge variant="outline" className="border-stone-200 bg-stone-50 text-stone-700">{sampleStatusLabel}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {currentSample ? (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-stone-900">Sample round {currentSample.round}</p>
                <p className="mt-1 text-sm text-stone-600">
                  {currentSample.partnerName ?? "Factory"} · {finishStandardLabel(currentSample.finishType)} {prettyColorCode(currentSample.finishColorCode)} {currentSample.finishColorName ?? ""}
                  {currentSample.factoryFinishName ? ` → factory finish “${currentSample.factoryFinishName}”` : ""}
                </p>
                {currentSample.doorStyleId != null && (
                  <p className="mt-1 text-xs text-stone-500">Door style: {currentSample.doorStyleName ?? `#${currentSample.doorStyleId}`}</p>
                )}
              </div>
              <Badge variant="outline" className={
                currentSample.status === "approved" ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : currentSample.status === "rejected" ? "border-red-200 bg-red-50 text-red-700"
                    : "border-violet-200 bg-violet-50 text-violet-700"
              }>
                {currentSample.status.replace(/_/g, " ")}
              </Badge>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-stone-500">
              <span>Requested {formatShortDate(currentSample.requestedAt)}</span>
              {currentSample.shippedAt && <span>Shipped {formatShortDate(currentSample.shippedAt)}</span>}
              {currentSample.trackingNumber && <span>Tracking {currentSample.trackingNumber}{currentSample.carrier ? ` · ${currentSample.carrier}` : ""}</span>}
              {currentSample.approvedAt && <span>Approved {formatShortDate(currentSample.approvedAt)}</span>}
              {currentSample.rejectedAt && <span>Rejected {formatShortDate(currentSample.rejectedAt)}</span>}
            </div>
            {currentSample.rejectionReason && (
              <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Rejection reason: {currentSample.rejectionReason}</p>
            )}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-stone-200 px-4 py-5 text-sm text-stone-500">
            No sample has been requested yet. The factory makes a door sample in the chosen door style and finish once the price is agreed.
          </p>
        )}

        {!isAdmin && (
          <div className="rounded-xl border border-stone-200 p-4">
            <p className="text-sm font-medium text-stone-900">Your sample decision</p>
            <p className="mt-1 text-xs leading-5 text-stone-500">
              Approve once the real finish matches the {project.finishType === "paint" ? "Sherwin-Williams paint" : "Minwax stain"} you chose.
              If it does not, reject it with the reason and the project returns to the finish choice.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                onClick={() => approveSample.mutate({ projectId: project.id })}
                disabled={!permissions.canApproveSample || approveSample.isPending}
                className="bg-emerald-700 hover:bg-emerald-800"
              >
                <CheckCircle2 className="mr-2 h-4 w-4" /> {approveSample.isPending ? "Approving…" : "Approve sample"}
              </Button>
              <Button
                variant="outline"
                className="border-red-200 text-red-700 hover:bg-red-50"
                onClick={() => setRejectOpen(true)}
                disabled={!permissions.canRejectSample}
              >
                <XCircle className="mr-2 h-4 w-4" /> Reject sample
              </Button>
            </div>
            {!permissions.canApproveSample && !permissions.canRejectSample && (
              <p className="mt-2 text-xs text-stone-500">
                {project.status === "sample_shipped" ? "Waiting for the shipped sample to be recorded." : "Sample approval opens when the sample is marked shipped."}
              </p>
            )}
          </div>
        )}

        {isAdmin && (
          <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
            <div>
              <p className="font-semibold text-stone-900">Old Guys Cabinetry staff controls</p>
              <p className="mt-1 text-xs leading-5 text-stone-600">
                These move the project through the factory workflow. The commission rate is a per-partner setting and is never shown to the builder.
              </p>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-stone-200 bg-white p-3">
                <p className="text-sm font-medium text-stone-900">1 · Price agreed</p>
                <p className="mt-1 text-xs text-stone-500">Choose the factory that won the order.</p>
                <div className="mt-2 flex gap-2">
                  <Select value={awardFactoryId} onValueChange={setAwardFactoryId} disabled={!permissions.canMarkPriceAgreed}>
                    <SelectTrigger><SelectValue placeholder="Choose factory" /></SelectTrigger>
                    <SelectContent>
                      {activeAwardOptions.map((factory: any) => (
                        <SelectItem key={factory.id} value={String(factory.id)}>{factory.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    size="sm"
                    disabled={!permissions.canMarkPriceAgreed || !awardFactoryId || markPriceAgreed.isPending}
                    onClick={() => markPriceAgreed.mutate({ projectId: project.id, factoryPartnerId: Number(awardFactoryId) })}
                  >
                    {markPriceAgreed.isPending ? "Saving…" : "Mark agreed"}
                  </Button>
                </div>
              </div>
              <div className="rounded-lg border border-stone-200 bg-white p-3">
                <p className="text-sm font-medium text-stone-900">2 · Request sample</p>
                <p className="mt-1 text-xs text-stone-500">The factory makes a door sample in the chosen style and finish.</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  disabled={!permissions.canRequestSample || requestSample.isPending}
                  onClick={() => requestSample.mutate({ projectId: project.id, partnerId: project.awardedFactoryPartnerId ?? null })}
                >
                  {requestSample.isPending ? "Requesting…" : "Request sample"}
                </Button>
              </div>
              <div className="rounded-lg border border-stone-200 bg-white p-3">
                <p className="text-sm font-medium text-stone-900">3 · Mark sample shipped</p>
                <p className="mt-1 text-xs text-stone-500">Only after the sample is in production.</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <Input value={carrier} onChange={(event) => setCarrier(event.target.value)} placeholder="Carrier" />
                  <Input value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} placeholder="Tracking number" />
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  disabled={!permissions.canMarkSampleShipped || markSampleShipped.isPending}
                  onClick={() => markSampleShipped.mutate({
                    projectId: project.id,
                    sampleId: currentSample?.id,
                    trackingNumber: trackingNumber.trim() || null,
                    carrier: carrier.trim() || null,
                  })}
                >
                  {markSampleShipped.isPending ? "Saving…" : "Mark shipped"}
                </Button>
              </div>
              <div className="rounded-lg border border-stone-200 bg-white p-3">
                <p className="text-sm font-medium text-stone-900">4 · Release to production</p>
                <p className="mt-1 text-xs text-stone-500">Gated by the builder's sample approval.</p>
                <Button
                  size="sm"
                  className="mt-2 bg-emerald-700 hover:bg-emerald-800"
                  disabled={!permissions.canReleaseToProduction || releaseToProduction.isPending}
                  onClick={() => releaseToProduction.mutate({ projectId: project.id })}
                >
                  {releaseToProduction.isPending ? "Releasing…" : "Release to production"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </CardContent>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Reject the door sample</DialogTitle>
            <DialogDescription>
              The project returns to the finish and door-style choice. The factory makes a new sample after you save the revised choice.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="mu-reject-reason">What did not match?</Label>
            <Textarea
              id="mu-reject-reason"
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              placeholder="e.g. The navy is lighter than the Sherwin-Williams swatch."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={rejectReason.trim().length < 3 || rejectSample.isPending}
              onClick={() => rejectSample.mutate({ projectId: project.id, reason: rejectReason.trim() })}
            >
              {rejectSample.isPending ? "Rejecting…" : "Reject sample"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
