import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Search, ShieldCheck, Waves } from "lucide-react";
import { PelicanCatalogTableRow, type PelicanCatalogRowItem } from "@/components/admin/PelicanCatalogTableRow";
import { preparePelicanProductImageFile, readPelicanProductImageBase64, useUploadPelicanProductImage } from "@/lib/pelicanProductImageUpload";
import { catalogRowSaveBody } from "@/lib/pelicanCatalogRowSave";
import { ALL_CATEGORIES, catalogCategoryOptions, selectedCatalogCategory } from "@/lib/vendorCatalogFilter";
import {
  countAdminCatalogTabs,
  PELICAN_ADMIN_CATALOG_TABS,
  productMatchesAdminCatalogTab,
  scopeDesignerAudit,
  type PelicanAdminCatalogTabId,
} from "@/lib/pelicanCatalogTabs";
import { usePelicanAdminCatalogPages } from "@/lib/usePelicanAdminCatalogPages";
import { useAdminCopy } from "@/hooks/useAdminCopy";


const ADMIN_PAGE_SIZE = 100;

export default function PelicanCatalogAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const [category, setCategory] = useState<string>(ALL_CATEGORIES);
  const [catalogPage, setCatalogPage] = useState(0);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [unpricedOnly, setUnpricedOnly] = useState(false);
  const [catalogTab, setCatalogTab] = useState<PelicanAdminCatalogTabId>("all");

  // simple debounce
  useMemo(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const categoryOptions = trpc.pelican.categories.useQuery({ scope: "admin" });
  const categories = catalogCategoryOptions(categoryOptions.data);
  const categoryFilter = selectedCatalogCategory(category);
  useEffect(() => { setCatalogPage(0); }, [categoryFilter, debounced, unpricedOnly, catalogTab]);
  const { items: catalogItems, isLoading, error, truncated } = usePelicanAdminCatalogPages({
    category: categoryFilter,
    search: debounced || undefined,
    unpricedOnly,
  });
  const { data: readinessAudit, isLoading: readinessAuditLoading } = trpc.pelican.designerReadinessAudit.useQuery();
  const tabCounts = useMemo(() => countAdminCatalogTabs(catalogItems), [catalogItems]);
  const tabItems = useMemo(
    () => catalogItems.filter((item) => productMatchesAdminCatalogTab(item, catalogTab)),
    [catalogItems, catalogTab],
  );
  const scopedAudit = useMemo(
    () => readinessAudit ? scopeDesignerAudit(readinessAudit, catalogTab) : null,
    [catalogTab, readinessAudit],
  );
  const readinessById = useMemo(
    () => new Map((readinessAudit?.rows ?? []).map((row) => [row.id, row])),
    [readinessAudit],
  );

  const setVisibility = trpc.pelican.setVisibility.useMutation({
    onSuccess: () => {
      void utils.pelican.adminList.invalidate();
      void utils.pelican.categories.invalidate();
      void utils.pelican.designerReadinessAudit.invalidate();
    },
    onError: (e) => toast.error(e.message || "Failed to update"),
  });
  const uploadCatalogPhoto = useUploadPelicanProductImage();
  const saveCatalogRow = (trpc as unknown as {
    pelican: {
      saveAdminCatalogRow: {
        useMutation: () => {
          mutateAsync: (input: ReturnType<typeof catalogRowSaveBody>) => Promise<{ unpublished?: boolean }>;
          isPending: boolean;
        };
      };
    };
  }).pelican.saveAdminCatalogRow.useMutation();
  const dirtyIds = useRef(new Set<number>());
  const [dirtyCount, setDirtyCount] = useState(0);
  const [savingId, setSavingId] = useState<number | null>(null);
  const markDirty = useCallback((id: number, dirty: boolean) => {
    const ids = dirtyIds.current;
    if (dirty) ids.add(id);
    else ids.delete(id);
    setDirtyCount(ids.size);
  }, []);
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirtyIds.current.size === 0) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);
  const confirmLeave = () => {
    if (dirtyIds.current.size === 0) return true;
    return window.confirm(tx("This page has unsaved Pelican catalog edits. Leave without saving?"));
  };
  const saveRow = async (body: ReturnType<typeof catalogRowSaveBody>, photoFile: File | null) => {
    setSavingId(body.id);
    try {
      if (photoFile) {
        const validation = await preparePelicanProductImageFile(photoFile);
        if (!validation.ok) {
          toast.error(validation.message);
          return;
        }
        photoFile = validation.file;
        const dataBase64 = await readPelicanProductImageBase64(photoFile);
        await uploadCatalogPhoto.mutateAsync({
          id: body.id,
          dataBase64,
          contentType: validation.contentType,
          target: "catalog",
          useAsDesignerPhoto: false,
          alsoSetCatalogImage: true,
        });
      }
      const priceOrMeasurements = Object.keys(body).some((key) => key !== "id");
      if (priceOrMeasurements) {
        const result = await saveCatalogRow.mutateAsync(body);
        if (result?.unpublished) {
          toast.warning(tx("No positive verified source price remains. This item is now unavailable and unpublished."));
        } else {
          toast.success(tx("Pelican row saved."));
        }
      } else if (photoFile) {
        toast.success(tx("Catalog photo saved."));
      }
      void utils.pelican.adminList.invalidate();
      void utils.pelican.categories.invalidate();
      void utils.pelican.designerReadinessAudit.invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The row could not be saved.");
    } finally {
      setSavingId(null);
    }
  };
  const setPopular = trpc.pelican.setPopular.useMutation({
    onSuccess: () => { void utils.pelican.adminList.invalidate(); void utils.pelican.categories.invalidate(); },
    onError: (e) => toast.error(e.message || "Failed to update"),
  });
  const setCoverage = trpc.pelican.setCoverage.useMutation({
    onSuccess: () => {
      void utils.pelican.adminList.invalidate();
      void utils.pelican.categories.invalidate();
      void utils.pelican.designerReadinessAudit.invalidate();
    },
    onError: (e) => toast.error(e.message || "Failed to update"),
  });
  const setUnsupportedOverhangLimit = trpc.pelican.setUnsupportedOverhangLimit.useMutation({
    onSuccess: () => {
      void utils.pelican.adminList.invalidate();
      void utils.pelican.categories.invalidate();
      void utils.pelican.designerReadinessAudit.invalidate();
      toast.success(tx("Verified structural overhang limit saved."));
    },
    onError: (e) => toast.error(e.message || "The structural overhang limit could not be saved."),
  });
  const setMaterialImage = trpc.pelican.setMaterialImage.useMutation({
    onSuccess: () => {
      void utils.pelican.adminList.invalidate();
      void utils.pelican.categories.invalidate();
      void utils.pelican.designerReadinessAudit.invalidate();
      toast.success(tx("3D material swatch updated."));
    },
    onError: (e) => toast.error(e.message || "The material swatch could not be updated."),
  });

  const items = tabItems.slice(catalogPage * ADMIN_PAGE_SIZE, (catalogPage + 1) * ADMIN_PAGE_SIZE);
  const visibleTotal = tabItems.length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Waves className="h-5 w-5" /> {tx("Pelican Catalog")}
        </CardTitle>
        <CardDescription>
          {tx("Manage which Pelican items are active, shown in the catalog and\n          designer, and flagged as featured. Sell prices come from the per-category\n          markups on the Pricing & Margins tab.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {readinessAuditLoading ? (
          <div className="h-24 animate-pulse rounded-lg border bg-muted/30" />
        ) : scopedAudit && (
          <section data-testid="pelican-designer-readiness-audit" className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5 dark:border-sky-900 dark:bg-sky-950/20">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-sky-950 dark:text-sky-100">
                  <ShieldCheck className="h-4 w-4" /> {tx("Designer evidence audit")}
                </div>
                <p className="mt-0.5 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                  {tx("Every row marked for Designer is checked against its source price, category role, approved material or measured fixture profile, and the required order/placement evidence. This report does not invent missing dimensions, coverage, or overhang limits.")}
                </p>
              </div>
              <Badge variant={scopedAudit.totals.evidenceComplete === scopedAudit.totals.configured ? "default" : "outline"} className="whitespace-nowrap">
                {scopedAudit.totals.evidenceComplete}/{scopedAudit.totals.configured} {tx("evidence-complete")}
              </Badge>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div className="rounded-md border bg-background/70 p-2.5">
                <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{tx("Configured rows")}</div>
                <div className="mt-0.5 text-xl font-semibold">{scopedAudit.totals.configured}</div>
              </div>
              <div className="rounded-md border border-emerald-200 bg-emerald-50/80 p-2.5 dark:border-emerald-900 dark:bg-emerald-950/30">
                <div className="text-[10px] font-medium uppercase tracking-wide text-emerald-800 dark:text-emerald-300">{tx("Exact palette role ready")}</div>
                <div className="mt-0.5 flex items-center gap-1 text-xl font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" />{scopedAudit.totals.paletteReady}</div>
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50/80 p-2.5 dark:border-amber-900 dark:bg-amber-950/30">
                <div className="text-[10px] font-medium uppercase tracking-wide text-amber-800 dark:text-amber-300">{tx("Evidence needs review")}</div>
                <div className="mt-0.5 flex items-center gap-1 text-xl font-semibold text-amber-700 dark:text-amber-300"><AlertTriangle className="h-4 w-4" />{scopedAudit.totals.configured - scopedAudit.totals.evidenceComplete}</div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{tx("Role coverage")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {scopedAudit.roles.map((role) => (
                    <Badge key={role.role} variant="secondary" className="gap-1 text-[10px]">
                      {role.role}: <strong>{role.paletteReady}/{role.configured}</strong>
                    </Badge>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{tx("Top evidence blockers")}</div>
                <div className="space-y-0.5 text-xs text-muted-foreground">
                  {scopedAudit.blockers.slice(0, 3).map((blocker) => <div key={blocker.reason}>{blocker.count} · {blocker.reason}</div>)}
                  {scopedAudit.blockers.length === 0 && <div>{tx("All configured rows have their required evidence.")}</div>}
                </div>
              </div>
            </div>
          </section>
        )}
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={tx("Pelican catalog groups")}>
          {PELICAN_ADMIN_CATALOG_TABS.map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              role="tab"
              aria-selected={catalogTab === tab.id}
              data-testid={`pelican-catalog-tab-${tab.id}`}
              variant={catalogTab === tab.id ? "default" : "outline"}
              className="h-8"
              onClick={() => { if (confirmLeave()) setCatalogTab(tab.id); }}
            >
              {tab.label}
              <span className="ml-1.5 rounded bg-background/70 px-1.5 text-[10px] font-semibold text-foreground">{isLoading ? "…" : tabCounts[tab.id]}</span>
            </Button>
          ))}
        </div>
        {truncated && (
          <p className="text-xs text-amber-700">{tx("Tab counts cover the first 4,000 matching rows.")}</p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {dirtyCount > 0 && (
            <p data-testid="pelican-catalog-unsaved" className="text-sm font-medium text-amber-800">{tx("Unsaved edits on")} {dirtyCount} {tx("row")}{dirtyCount === 1 ? "" : tx("s")}{tx(". Save each row before leaving.")}</p>
          )}
          <Select value={categoryFilter ?? ALL_CATEGORIES} onValueChange={(value) => { if (confirmLeave()) setCategory(value); }}>
            <SelectTrigger className="w-[240px]" aria-label={tx("Pelican category")}>
              <SelectValue placeholder={tx("All categories")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>{tx("All categories")}</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.category} value={c.category}>
                  {c.category} ({c.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => { if (e.target.value === search || confirmLeave()) setSearch(e.target.value); }}
              placeholder={tx("Search name, code, description…")}
              className="pl-9"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-md border bg-background px-3 py-2 text-xs font-medium text-foreground">
            <Switch
              checked={unpricedOnly}
              onCheckedChange={setUnpricedOnly}
              aria-label={tx("Show only items missing a verified source price")}
            />
            {tx("Needs source price")}
          </label>
          {!isLoading && !error && (
            <span className="text-sm text-muted-foreground">
              {visibleTotal} {tx("item")}{visibleTotal === 1 ? "" : tx("s")}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Spinner />
          </div>
        ) : error ? (
          <p className="py-6 text-center text-sm text-destructive">
            {error.message || tx("Could not load Pelican items.")}
          </p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {unpricedOnly
              ? tx("No unpriced surface items remain in this audit scope.")
              : tx("No Pelican items match your filters.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Item")}</TableHead>
                  <TableHead>{tx("Category")}</TableHead>
                  <TableHead className="min-w-[190px] text-right">{tx("Verified Source Price")}</TableHead>
                  <TableHead className="text-right">{tx("Sell")}</TableHead>
                  <TableHead className="text-center">{tx("Active")}</TableHead>
                  <TableHead className="text-center">{tx("Catalog")}</TableHead>
                  <TableHead className="text-center">{tx("Designer")}</TableHead>
                  <TableHead className="min-w-[160px]">{tx("Readiness")}</TableHead>
                  <TableHead className="text-center">{tx("Featured")}</TableHead>
                  <TableHead className="text-right">{tx("Sq ft/Box")}</TableHead>
                  <TableHead className="min-w-[160px] text-right">{tx("Unsupported overhang (in.)")}</TableHead>
                  <TableHead className="min-w-[220px]">{tx("3D Material Swatch")}</TableHead>
                  <TableHead className="min-w-[280px]">{tx("Measurements and save")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((it) => (
                  <PelicanCatalogTableRow
                    key={it.id}
                    item={it as PelicanCatalogRowItem}
                    readiness={readinessById.get(it.id) ?? null}
                    saving={savingId === it.id}
                    onSave={saveRow}
                    onDirtyChange={markDirty}
                    onVisibility={(patch) => setVisibility.mutate({ id: it.id, ...patch })}
                    onPopular={() => setPopular.mutate({ id: it.id, isPopular: !it.isPopular, popularRank: it.popularRank ?? 0 })}
                    onCoverage={(coverageSqFt) => setCoverage.mutate({ id: it.id, coverageSqFt })}
                    onOverhang={(unsupportedOverhangLimitIn) => setUnsupportedOverhangLimit.mutate({ id: it.id, unsupportedOverhangLimitIn })}
                    onMaterialImage={(materialImageUrl) => setMaterialImage.mutate({ id: it.id, materialImageUrl })}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        {visibleTotal > ADMIN_PAGE_SIZE && (
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{tx("Page")} {catalogPage + 1} {tx("of")} {Math.max(1, Math.ceil(visibleTotal / ADMIN_PAGE_SIZE))}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" aria-label={tx("Previous page")} disabled={catalogPage === 0 || isLoading} onClick={() => { if (confirmLeave()) setCatalogPage((current) => Math.max(0, current - 1)); }}>{tx("Previous page")}</Button>
              <Button variant="outline" size="sm" aria-label={tx("Next page")} disabled={(catalogPage + 1) * ADMIN_PAGE_SIZE >= visibleTotal || isLoading} onClick={() => { if (confirmLeave()) setCatalogPage((current) => current + 1); }}>{tx("Next page")}</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
