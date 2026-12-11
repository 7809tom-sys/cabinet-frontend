import { useState, useEffect, useMemo } from "react";
// (useMemo used for featured door-style families)
import { Link, useSearch, useLocation } from "wouter";
import { Search, Filter, ChevronRight, ChevronLeft, Eye, Package, Store, SlidersHorizontal, X } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { trpc } from "@/lib/trpc";
import { styleDisplayName } from "@/lib/styleDisplayName";
import { CabinetImage } from "@/components/CabinetImage";
import { CabinetQuickViewDialog } from "@/components/catalog/CabinetQuickViewDialog";
import { GlassPolicyBadge } from "@/components/GlassPolicyBadge";
import { type CabinetLike, cabinetTypeLabel } from "@/lib/cabinetGraphics";
import { designerCabinetName } from "@/lib/designerCabinetNames";
import {
  CATALOG_CONSTRUCTION_OPTIONS,
  CATALOG_SORT_OPTIONS,
  catalogColorOptions,
  filterCatalogStyles,
  type CatalogConstructionFilter,
  type CatalogSort,
  type CatalogStyleFacet,
} from "@/lib/catalogBrowsing";
import { useLanguage } from "@/contexts/LanguageContext";
import { useZhCopy } from "@/hooks/useZhCopy";
import { useSeo } from "@/hooks/useSeo";
import { translateSpec } from "@/lib/i18n/specPhrases";
import { canonicalMouldingLabel, isCatalogMouldingCategory } from "@shared/catalogCategorySpelling";
import { isCatalogFreeShippingFlag } from "@shared/freeShippingItem";
import { affiliateCabinetDetailHref } from "@/lib/affiliateCabinetDetailRoute";
import {
  affiliateCatalogIndexPath,
  affiliateFamilyPath,
  affiliateStylesPath,
  catalogSearchWithStyle,
  catalogSearchWithoutBrowse,
  overlayAffiliateStyle,
  styleIdFromSearch,
  type AffiliateFamilyOverlay,
} from "@/lib/affiliateBrowse";
import { catalogGlobalSearchTerm, catalogSearchRequest } from "@/lib/catalogSearchQuery";
import { withWallWineRacks } from "@shared/wallWineRack";

// ─── Category presentation config ──────────────────────────────────────────────
// Maps DB category values to a room-scene image + short description. Categories
// not listed here still appear (using a neutral fallback), so the catalog stays
// in sync with the database even if new categories are added.

const HERO_IMAGE = "/manus-storage/cat-hero-kitchen_bfa47868.jpg";

interface CategoryTile {
  match: (cat: string) => boolean;
  image: string;
  blurb: string;
}

const CATEGORY_TILES: Record<string, CategoryTile> = {
  Base: {
    match: (c) => c === "base",
    image: "/manus-storage/cat-base_9a298dfc.jpg",
    blurb: "Floor cabinets — drawer banks, sink bases, doors and corners.",
  },
  Wall: {
    match: (c) => c === "wall",
    image: "/manus-storage/cat-wall_d5380ec2.jpg",
    blurb: "Upper cabinets for dishes, glassware and pantry goods.",
  },
  Tall: {
    match: (c) => c === "tall",
    image: "/manus-storage/cat-tall_7523a9b7.jpg",
    blurb: "Full-height pantry and utility cabinets, floor to ceiling.",
  },
  ADA: {
    match: (c) => c === "ada",
    image: "/manus-storage/cat-ada_885a507c.jpg",
    blurb: "Accessible-height cabinets designed for universal design.",
  },
  Vanity: {
    match: (c) => c === "vanity",
    image: "/manus-storage/cat-vanity_b8e3457c.jpg",
    blurb: "Bathroom vanity bases with sink and storage options.",
  },
  Accessory: {
    match: (c) => c === "accessory" || isCatalogMouldingCategory(c),
    image: "/manus-storage/cat-accessory_c93204c0.jpg",
    blurb: "Crown molding, fillers, end panels, shelves and trim.",
  },
};

function tileFor(category: string): CategoryTile {
  const lc = category.toLowerCase();
  for (const key of Object.keys(CATEGORY_TILES)) {
    if (CATEGORY_TILES[key].match(lc)) return CATEGORY_TILES[key];
  }
  return {
    match: () => false,
    image: HERO_IMAGE,
    blurb: "Browse cabinets in this category.",
  };
}

// ─── Cabinet card ─────────────────────────────────────────────────────────────

interface CabinetItem extends CabinetLike {
  id: number;
  masterCode: string;
  description: string | null;
  category: string | null;
  subCategory: string | null;
  width: string | null;
  height: string | null;
  depth: string | null;
  placementType?: string | null;
  numberOfDoors?: number | null;
  numberOfDrawers?: number | null;
  numberOfAdjShelves?: number | null;
  glassIncluded?: boolean | null;
  freeShipping?: boolean | number | null;
}

function CabinetCard({ cabinet, styleId, distributorLabel, affiliateSlug, onQuickView }: { cabinet: CabinetItem; styleId?: number | null; distributorLabel?: string | null; affiliateSlug?: string; onQuickView: (cabinet: CabinetItem) => void }) {
  const { t, lang } = useLanguage();
  const { copy: z, product } = useZhCopy();
  const rawName = designerCabinetName(cabinet);
  const displayName = lang === "zh" ? product(rawName) : translateSpec(rawName, lang);
  const href = styleId
    ? affiliateCabinetDetailHref({ slug: affiliateSlug, masterCode: cabinet.masterCode, styleId, cabinetId: cabinet.id })
    : affiliateSlug
      ? `/store/${affiliateSlug}/catalog/${encodeURIComponent(cabinet.masterCode)}`
      : `/catalog/${cabinet.masterCode}`;
  return (
    <article className="cabinet-card group overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary/30" data-testid="catalog-cabinet-card">
      <Link href={href} className="block cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
        {/* Every item shows its accurate, to-scale drawing so the picture always
            matches the real item type (drawer base draws drawers, sink base shows
            the sink cutout, glass walls show glass, corners show the L-shape). */}
        <div className="relative flex h-44 items-center justify-center border-b border-border bg-gradient-to-b from-white to-muted/30 p-3">
          <CabinetImage
            cabinet={cabinet}
            className="h-full w-auto max-w-full transition-transform duration-300 group-hover:scale-[1.04]"
          />
        </div>

        <div className="p-4">
          <div className="mb-1 flex items-start justify-between gap-2">
            <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-xs font-semibold text-primary">
              {cabinet.masterCode}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {isCatalogFreeShippingFlag(cabinet.freeShipping) && (
                <Badge className="border-emerald-200 bg-emerald-100 text-[10px] text-emerald-800 hover:bg-emerald-100">{z("Free shipping")}</Badge>
              )}
              <Badge variant="secondary" className="shrink-0 text-xs">
                {product(cabinetTypeLabel(cabinet))}
              </Badge>
            </span>
          </div>

          <GlassPolicyBadge
            masterCode={cabinet.masterCode}
            glassIncluded={cabinet.glassIncluded}
            className="mt-1"
          />

          <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-foreground">
            {displayName}
          </p>

          {(cabinet.width || cabinet.height || cabinet.depth) && (
            <p className="mt-2 text-xs text-muted-foreground">
              {[
                cabinet.width && `${t("cat_w")}: ${cabinet.width}"`,
                cabinet.height && `${t("cat_h")}: ${cabinet.height}"`,
                cabinet.depth && `${t("cat_d")}: ${cabinet.depth}"`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}

          {distributorLabel && (
            <div className="mt-2 flex items-center gap-1">
              <Store className="h-3 w-3 shrink-0 text-amber-600" />
              <span className="truncate rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-700">{distributorLabel}</span>
            </div>
          )}
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-muted-foreground">{t("cat_view_pricing")}</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
          </div>
        </div>
      </Link>
      <div className="border-t border-border bg-muted/20 px-4 py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full gap-2 bg-background"
          onClick={() => onQuickView(cabinet)}
          data-testid="catalog-quick-view-trigger"
          aria-label={`${z("Quick view")} ${cabinet.masterCode}`}
        >
          <Eye className="h-4 w-4" />
          {z("Quick view")}
        </Button>
      </div>
    </article>
  );
}

// ─── Category landing (tiles) ───────────────────────────────────────────────────

function CategoryLanding({
  onSearch,
  affiliateSlug,
  familiesById,
  familiesReady,
}: {
  onSearch: (term: string) => void;
  affiliateSlug?: string;
  familiesById?: Map<number, AffiliateFamilyOverlay>;
  familiesReady?: boolean;
}) {
  const { t } = useLanguage();
  const { copy: z, product } = useZhCopy();
  const [term, setTerm] = useState("");

  // Pull real door styles so the "Shop by Door Style" tiles each link into that
  // family's full catalog (/family/:styleCode), not a generic list page.
  const { data: styles } = trpc.doorStyles.list.useQuery();
  const featuredStyles = useMemo(() => {
    type FeaturedStyle = {
      id: number;
      styleCode: string;
      ourName: string | null;
      aliasName?: string | null;
      featuredLabel?: string | null;
      doorStyle: string | null;
      color: string | null;
      woodSpecies: string | null;
      roomSceneImageUrl: string | null;
    };
    const map = new Map<string, FeaturedStyle>();
    // Only feature styles that have a REAL verified room-scene photo, so every
    // tile shows the style's own name-matched scene (never a guessed bucket).
    if (affiliateSlug && !familiesReady) return [];
    for (const raw of (styles ?? []) as FeaturedStyle[]) {
      if (affiliateSlug && familiesById && !familiesById.has(raw.id)) continue;
      const s = overlayAffiliateStyle(raw, familiesById?.get(raw.id));
      if (!s.roomSceneImageUrl) continue;
      const key = (s.ourName || s.styleCode || String(s.id)).toLowerCase();
      if (!map.has(key)) map.set(key, s);
    }
    return Array.from(map.values()).slice(0, 6);
  }, [affiliateSlug, familiesById, familiesReady, styles]);

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border">
        <img
          src={HERO_IMAGE}
          alt={z("Modern kitchen with full cabinetry — base, wall and tall cabinets")}
          className="absolute inset-0 h-full w-full object-cover"
          fetchPriority="high"
          decoding="async"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--color-navy)]/90 via-[var(--color-navy)]/70 to-transparent" />
        <div className="relative px-6 py-12 md:px-12 md:py-16 max-w-2xl">
          <h1 className="font-serif text-3xl md:text-4xl font-bold text-white mb-3">
            {t("cat_hero_title")}
          </h1>
          <p className="text-white/85 text-sm md:text-base mb-6">
            {t("cat_hero_sub")}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (term.trim()) onSearch(term.trim());
            }}
            className="relative max-w-md"
          >
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("cat_search_placeholder")}
              className="pl-9 bg-white"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </form>
        </div>
      </div>

      {/* Shop by Door Style — the catalog is organized by door style, not Base/Wall/Tall categories */}
      <div className="mt-10 flex flex-wrap items-end justify-between gap-3 mb-1">
        <h2 className="font-serif text-2xl font-bold text-foreground">
          {t("cat_shop_by_style")}
        </h2>
        <Link
          href={affiliateStylesPath(affiliateSlug)}
          className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1"
        >
          {t("cat_view_all_styles")} <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      <p className="text-muted-foreground text-sm mb-6">
        {t("cat_shop_by_style_sub")}
      </p>

      {featuredStyles.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {featuredStyles.map((s) => ({
            // Prefer aliasName (CD_STANDARDS white-label), then the authored
            // feature label and code. No generic family or finish name is added.
            label: product(styleDisplayName(s) || s.featuredLabel || s.styleCode),
            href: affiliateFamilyPath(affiliateSlug, s.styleCode),
            // A tile is allowed only when the supplied record includes this
            // style's actual room scene—never a stock substitute.
            image: s.roomSceneImageUrl as string,
            blurb: product([s.doorStyle, s.woodSpecies].filter(Boolean).join(" · ")) || null,
          })).map((tile) => (
          <Link
            key={tile.label}
            href={tile.href}
            className="group relative h-52 overflow-hidden rounded-2xl border border-border text-left transition-transform duration-200 hover:-translate-y-0.5 block"
          >
            <img
              src={tile.image}
              alt={`${tile.label} ${z("kitchen room scene")}`}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
              decoding="async"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl font-bold text-white">{tile.label}</h3>
                <ChevronRight className="h-5 w-5 text-white/80 group-hover:translate-x-1 transition-transform" />
              </div>
              {tile.blurb && <p className="text-white/80 text-xs mt-1 line-clamp-2">{tile.blurb}</p>}
            </div>
          </Link>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-muted/30 px-5 py-8 text-sm text-muted-foreground">
          {z("Feature styles appear here after their Cabinet Config information and verified room scene are provided.")}
        </div>
      )}

      {/* Cabinet types are intentionally not shown here. Customers choose a
          door-style family first; the family page then exposes contextual Base,
          Wall, Tall, Vanity, and accessory filters for that selected line. */}
    </div>
  );
}

// ─── Category drill-in (cabinets grid) ──────────────────────────────────────────

type BrowseFilters = {
  color: string | null;
  construction: CatalogConstructionFilter;
  adaOnly: boolean;
  sort: CatalogSort;
};

function CatalogBrowseSidebar({
  filters,
  colors,
  resultCount,
  onChange,
  onClear,
  idPrefix,
}: {
  filters: BrowseFilters;
  colors: string[];
  resultCount: number | null;
  onChange: (next: BrowseFilters) => void;
  onClear: () => void;
  idPrefix: string;
}) {
  const { copy: z } = useZhCopy();
  const activeCount = Number(Boolean(filters.color)) + Number(filters.construction !== "all") + Number(filters.adaOnly);
  const selectClass = "mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
  return (
    <aside aria-label={z("Cabinet filters and sorting")} data-testid="catalog-browse-sidebar" className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
          <h2 className="font-serif text-lg font-bold text-foreground">{z("Filters & sorting")}</h2>
        </div>
        {activeCount > 0 && (
          <Button type="button" variant="ghost" size="sm" className="h-8 px-2 text-xs" onClick={onClear}>
            {z("Clear")} ({activeCount})
          </Button>
        )}
      </div>

      <div className="mt-4 space-y-5">
        <div>
          <label htmlFor={`${idPrefix}-color`} className="text-sm font-semibold text-foreground">{z("Color")}</label>
          <select
            id={`${idPrefix}-color`}
            value={filters.color ?? ""}
            onChange={(event) => onChange({ ...filters, color: event.target.value || null })}
            className={selectClass}
          >
            <option value="">{z("All stocked colors")}</option>
            {colors.map((color) => <option key={color} value={color}>{color}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-construction`} className="text-sm font-semibold text-foreground">{z("Construction")}</label>
          <select
            id={`${idPrefix}-construction`}
            value={filters.construction}
            onChange={(event) => onChange({ ...filters, construction: event.target.value as CatalogConstructionFilter })}
            className={selectClass}
          >
            {CATALOG_CONSTRUCTION_OPTIONS.map((option) => <option key={option.value} value={option.value}>{z(option.label)}</option>)}
          </select>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{z("Uses the selected line’s documented box, drawer, and hardware construction.")}</p>
        </div>

        <label htmlFor={`${idPrefix}-ada`} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted/30 p-3 text-sm transition-colors hover:bg-muted/50">
          <input
            id={`${idPrefix}-ada`}
            type="checkbox"
            checked={filters.adaOnly}
            onChange={(event) => onChange({ ...filters, adaOnly: event.target.checked })}
            className="mt-0.5 h-4 w-4 rounded border-input text-primary focus:ring-ring"
          />
          <span>
            <span className="block font-semibold text-foreground">{z("ADA-compliant options")}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{z("Show accessible-height cabinets and ADA-coded models only.")}</span>
          </span>
        </label>

        <div className="border-t border-border pt-5">
          <label htmlFor={`${idPrefix}-sort`} className="text-sm font-semibold text-foreground">{z("Sort cabinets")}</label>
          <select
            id={`${idPrefix}-sort`}
            value={filters.sort}
            onChange={(event) => onChange({ ...filters, sort: event.target.value as CatalogSort })}
            className={selectClass}
          >
            {CATALOG_SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{z(option.label)}</option>)}
          </select>
        </div>
      </div>

      <div className="mt-5 border-t border-border pt-4 text-xs text-muted-foreground" aria-live="polite">
        {resultCount == null
          ? z("Choose a door style to see stocked cabinet results.")
          : z("{count} cabinets match these selections.").replace("{count}", resultCount.toLocaleString())}
      </div>
    </aside>
  );
}

function CategoryView({
  category,
  search,
  styleId,
  onStyleChange,
  onBack,
  onSearchChange,
  affiliateSlug,
  familiesById,
  familiesReady,
}: {
  category: string | null;
  search: string;
  styleId: number | null;
  onStyleChange: (styleId: number | null) => void;
  onBack: () => void;
  onSearchChange: (term: string) => void;
  affiliateSlug?: string;
  familiesById?: Map<number, AffiliateFamilyOverlay>;
  familiesReady?: boolean;
}) {
  const { t } = useLanguage();
  const { copy: z, product } = useZhCopy();
  const [debouncedSearch, setDebouncedSearch] = useState(search);
  const [offset, setOffset] = useState(0);
  // Cabinet availability is per door style. The selected line lives in the
  // URL (?style=) so changing it cannot be pinned by state that was read once.
  const [browseFilters, setBrowseFilters] = useState<BrowseFilters>({
    color: null,
    construction: "all",
    adaOnly: false,
    sort: "sku-asc",
  });
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewCabinet, setQuickViewCabinet] = useState<CabinetItem | null>(null);
  const LIMIT = 48;

  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const { data: styles } = trpc.doorStyles.list.useQuery();
  const { data: distributorsList } = trpc.distributors.list.useQuery();

  // Build a map from distributorId → display name (admin only)
  const distributorMap = useMemo(() => {
    if (!isAdmin || !distributorsList) return new Map<number, string>();
    return new Map(distributorsList.map((d) => [d.id, d.name]));
  }, [isAdmin, distributorsList]);

  // Build a map from styleId → distributorId
  const styleDistMap = useMemo(() => {
    type S = { id: number; distributorId?: number | null };
    const map = new Map<number, number>();
    for (const s of (styles ?? []) as S[]) {
      if (s.distributorId) map.set(s.id, s.distributorId);
    }
    return map;
  }, [styles]);

  const allStyleOptions = useMemo(() => {
    type S = CatalogStyleFacet;
    return ((styles ?? []) as S[])
      .filter((style) => !affiliateSlug || (familiesReady && familiesById?.has(style.id)))
      .map((style) => overlayAffiliateStyle(style, familiesById?.get(style.id)))
      .map((s) => ({ ...s, label: styleDisplayName(s) || s.styleCode }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [affiliateSlug, familiesById, familiesReady, styles]);
  const styleOptions = useMemo(
    () => filterCatalogStyles(allStyleOptions, browseFilters) as Array<CatalogStyleFacet & { label: string }>,
    [allStyleOptions, browseFilters],
  );
  const colorOptions = useMemo(() => catalogColorOptions(allStyleOptions), [allStyleOptions]);
  const selectedStyleLabel =
    styleOptions.find((s) => s.id === styleId)?.label ?? null;

  const stylesReady = styles != null && (!affiliateSlug || familiesReady);
  useEffect(() => {
    if (!stylesReady) return;
    if (styleId != null && !styleOptions.some((style) => style.id === styleId)) {
      onStyleChange(null);
    }
  }, [onStyleChange, styleId, styleOptions, stylesReady]);

  // Resolve the distributor label for the currently selected style (admin only)
  const selectedDistributorLabel = useMemo(() => {
    if (!isAdmin || !styleId) return null;
    const distId = styleDistMap.get(styleId);
    return distId ? (distributorMap.get(distId) ?? null) : null;
  }, [isAdmin, styleId, styleDistMap, distributorMap]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setOffset(0);
  }, [category, debouncedSearch, styleId, browseFilters]);

  useEffect(() => {
    setQuickViewCabinet(null);
  }, [styleId]);

  // A selected door style searches that line. A typed query with no style
  // searches the public catalog (SKU fragment or description phrase). With
  // neither, the shopper still has to pick a line before the grid fills in.
  const searchRequest = catalogSearchRequest(styleId, debouncedSearch);
  const { data: styleData, isLoading: styleLoading } = trpc.cabinets.listForStyle.useQuery(
    {
      styleId: styleId ?? 0,
      category: category ?? undefined,
      search: debouncedSearch || undefined,
      adaOnly: browseFilters.adaOnly || undefined,
      sort: browseFilters.sort,
      limit: LIMIT,
      offset,
      affiliateSlug,
    },
    { enabled: searchRequest.kind === "style" }
  );
  const { data: catalogData, isLoading: catalogLoading } = trpc.cabinets.list.useQuery(
    {
      category: category ?? undefined,
      search: searchRequest.kind === "catalog" ? catalogGlobalSearchTerm(searchRequest.search) : undefined,
      limit: LIMIT,
      offset,
    },
    { enabled: searchRequest.kind === "catalog" }
  );
  const data = searchRequest.kind === "style" ? styleData : searchRequest.kind === "catalog" ? catalogData : undefined;
  const isLoading = searchRequest.kind === "style" ? styleLoading : searchRequest.kind === "catalog" ? catalogLoading : false;
  // Fetch the selected line's full sellable set only while a quick-view panel
  // is open. This keeps the normal catalog grid light while offering accessory
  // suggestions that truly belong to the shopper's selected door style.
  const { data: quickViewCatalog, isLoading: isQuickViewCatalogLoading } = trpc.cabinets.listForStyle.useQuery(
    {
      styleId: styleId ?? 0,
      limit: 1000,
      offset: 0,
      sort: "sku-asc",
      affiliateSlug,
    },
    { enabled: styleId != null && quickViewCabinet != null },
  );

  const items = data?.items ?? [];
  // Wall lists are sorted by SKU, so WRC / WXR land after the first page.
  // Pull the racks the selected line already sells onto the page being viewed.
  // Their dimensions and any price fields stay on the catalog row.
  const showLineWineRacks = searchRequest.kind === "style"
    && !debouncedSearch
    && (category == null || category.trim().toLowerCase() === "wall");
  const { data: lineWineRackCatalog } = trpc.cabinets.listForStyle.useQuery(
    {
      styleId: styleId ?? 0,
      limit: 1000,
      offset: 0,
      sort: browseFilters.sort,
      affiliateSlug,
    },
    { enabled: showLineWineRacks },
  );
  const shownItems = useMemo(
    () => showLineWineRacks ? withWallWineRacks(items, lineWineRackCatalog?.items ?? []) : items,
    [items, lineWineRackCatalog?.items, showLineWineRacks],
  );
  const quickViewCatalogItems = (quickViewCatalog?.items ?? []) as CabinetItem[];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / LIMIT);
  const currentPage = Math.floor(offset / LIMIT) + 1;

  const heading = category ?? (debouncedSearch ? `${t("cat_results_for")} "${debouncedSearch}"` : t("cat_all_cabinets"));
  const activeBrowseFilterCount = Number(Boolean(browseFilters.color))
    + Number(browseFilters.construction !== "all")
    + Number(browseFilters.adaOnly);
  const clearBrowseFilters = () => setBrowseFilters({
    color: null,
    construction: "all",
    adaOnly: false,
    sort: browseFilters.sort,
  });

  return (
    <div>
      {/* Back + heading */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ChevronLeft className="h-4 w-4" />
        {t("cat_all_categories")}
      </button>

      {category && (
        <div className="relative overflow-hidden rounded-xl border border-border mb-6 h-28">
          <img
            src={tileFor(category).image}
            alt={`${product(canonicalMouldingLabel(category))} ${z("cabinets")}`}
            className="absolute inset-0 h-full w-full object-cover"
            fetchPriority="high"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--color-navy)]/90 to-transparent" />
          <div className="relative px-6 py-5">
            <h1 className="font-serif text-2xl font-bold text-white">{product(canonicalMouldingLabel(category))}</h1>
            <p className="text-white/80 text-xs mt-0.5">{z(tileFor(category).blurb)}</p>
          </div>
        </div>
      )}

      {!category && (
        <h1 className="font-serif text-2xl font-bold text-foreground mb-4">{heading}</h1>
      )}

      <div className="mb-4 lg:hidden">
        <Button type="button" variant="outline" className="w-full justify-between bg-card" onClick={() => setMobileFiltersOpen(true)}>
          <span className="inline-flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" /> {z("Filter & sort cabinets")}</span>
          {activeBrowseFilterCount > 0 && <Badge className="rounded-full">{activeBrowseFilterCount}</Badge>}
        </Button>
      </div>

      <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
        <SheetContent side="left" className="w-[min(92vw,23rem)] overflow-y-auto p-4 sm:max-w-sm">
          <SheetHeader className="mb-4 text-left">
            <SheetTitle>{z("Filter cabinets")}</SheetTitle>
          </SheetHeader>
          <CatalogBrowseSidebar
            filters={browseFilters}
            colors={colorOptions}
            resultCount={searchRequest.kind === "prompt" ? null : total}
            onChange={setBrowseFilters}
            onClear={clearBrowseFilters}
            idPrefix="mobile-catalog"
          />
        </SheetContent>
      </Sheet>

      <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <div className="sticky top-5 hidden lg:block">
          <CatalogBrowseSidebar
            filters={browseFilters}
            colors={colorOptions}
            resultCount={searchRequest.kind === "prompt" ? null : total}
            onChange={setBrowseFilters}
            onClear={clearBrowseFilters}
            idPrefix="desktop-catalog"
          />
        </div>

        <div>
      {/* Door style narrows availability. A search still runs without one. */}
      <div className="mb-6 rounded-xl border border-border bg-muted/30 p-4">
        <label htmlFor="catalog-door-style" className="block text-sm font-semibold text-foreground mb-2">
          {t("cat_door_style_label")}
        </label>
        <p className="text-xs text-muted-foreground mb-3">
          {t("cat_door_style_help")}
        </p>
          <select
          id="catalog-door-style"
          aria-label={styleId ? z("Change line") : t("cat_door_style_label")}
          value={styleId ?? ""}
          onChange={(e) => onStyleChange(e.target.value ? Number(e.target.value) : null)}
          className="w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="">{t("cat_select_style_option")}</option>
          {styleOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {product(s.label)}
            </option>
          ))}
        </select>
        {selectedStyleLabel && (
          <p className="text-xs text-muted-foreground mt-2">
            {t("cat_showing_in")}{" "}
            <span className="font-medium text-foreground">{product(selectedStyleLabel)}</span>.
          </p>
        )}
      </div>

      <div className="relative mb-6 max-w-lg">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={styleId != null ? t("cat_search_within") : t("cat_search_placeholder")}
          className="pl-9"
          value={search}
          aria-label={z("Search cabinets")}
          data-testid="catalog-search-input"
          onChange={(e) => onSearchChange(e.target.value)}
        />
      </div>

      {/* Active filters */}
      {debouncedSearch && (
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />
          <Badge variant="secondary" className="gap-1">
            "{debouncedSearch}"
            <button onClick={() => onSearchChange("")} className="ml-1 hover:text-destructive">
              ×
            </button>
          </Badge>
          <span className="text-xs text-muted-foreground">{total} {t("cat_results_count")}</span>
        </div>
      )}

      {/* No query and no door style yet: ask for a line. A query renders matches. */}
      {searchRequest.kind === "prompt" ? (
        <div className="text-center py-16 text-muted-foreground">
          <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t("cat_choose_style_title")}</p>
          <p className="text-sm mt-1">
            {t("cat_choose_style_sub")}
          </p>
        </div>
      ) : (
      <>
      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-border overflow-hidden">
              <Skeleton className="h-36 w-full" />
              <div className="p-4 space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
            </div>
          ))}
        </div>
      ) : shownItems.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">{t("cat_none_title")}</p>
          <p className="text-sm mt-1">{t("cat_none_sub")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {shownItems.map((cabinet) => (
            <CabinetCard
              key={cabinet.id}
              cabinet={cabinet as CabinetItem}
              styleId={styleId}
              distributorLabel={selectedDistributorLabel}
              affiliateSlug={affiliateSlug}
              onQuickView={setQuickViewCabinet}
            />
          ))}
        </div>
      )}
      </>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-8 pt-4 border-t border-border">
          <p className="text-sm text-muted-foreground">
            {t("cat_page")} {currentPage} {t("cat_page_of")} {totalPages} · {total} {t("cat_items")}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - LIMIT))}
            >
              {t("cat_prev")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={offset + LIMIT >= total}
              onClick={() => setOffset(offset + LIMIT)}
            >
              {t("cat_next")}
            </Button>
          </div>
        </div>
      )}
      <CabinetQuickViewDialog
        cabinet={quickViewCabinet}
        catalogItems={(quickViewCatalogItems.length > 0 ? quickViewCatalogItems : items) as CabinetItem[]}
        styleId={styleId}
        detailHref={styleId && quickViewCabinet
          ? affiliateCabinetDetailHref({
              slug: affiliateSlug,
              masterCode: quickViewCabinet.masterCode,
              styleId,
              cabinetId: quickViewCabinet.id,
            })
          : undefined}
        open={quickViewCabinet != null}
        accessoryLoading={isQuickViewCatalogLoading}
        onOpenChange={(open) => {
          if (!open) setQuickViewCabinet(null);
        }}
        onSelectCabinet={(cabinet) => setQuickViewCabinet(cabinet as CabinetItem)}
      />
        </div>
      </div>
    </div>
  );
}

// ─── Main Catalog page ────────────────────────────────────────────────────────

export default function Catalog({ affiliateSlug, embedded = false }: { affiliateSlug?: string; embedded?: boolean } = {}) {
  const { t, lang } = useLanguage();
  const affiliate = trpc.affiliates.bySlug.useQuery(
    { slug: affiliateSlug ?? "" },
    { enabled: Boolean(affiliateSlug), staleTime: 60_000 },
  );
  const families = trpc.storefront.families.useQuery(
    { slug: affiliateSlug },
    { enabled: Boolean(affiliateSlug), staleTime: 60_000 },
  );
  const familiesById = useMemo(() => {
    const map = new Map<number, AffiliateFamilyOverlay>();
    for (const row of families.data ?? []) {
      map.set(row.styleId, {
        styleId: row.styleId,
        name: row.name,
        styleCode: row.styleCode,
        roomSceneImageUrl: row.roomSceneImageUrl,
        doorSampleImageUrl: row.doorSampleImageUrl,
      });
    }
    return map;
  }, [families.data]);
  const familiesReady = !affiliateSlug || families.data != null;
  useSeo({
    title: t("seo_catalog_t"),
    description: t("seo_catalog_d"),
    lang,
    siteName: affiliate.data?.storeName || undefined,
    appendSiteName: !affiliateSlug,
    skip: embedded,
  });
  const searchStr = useSearch();
  const [, navigate] = useLocation();
  const base = affiliateCatalogIndexPath(affiliateSlug);
  const params = new URLSearchParams(searchStr);
  const category = params.get("category");
  const styleId = styleIdFromSearch(searchStr);
  const urlQuery = params.get("q") ?? "";
  const [search, setSearch] = useState(urlQuery);
  const showResults = Boolean(category || urlQuery || styleId);

  useEffect(() => {
    setSearch(urlQuery);
  }, [urlQuery]);

  const goToSearch = (term: string) => {
    const next = new URLSearchParams(searchStr);
    next.delete("category");
    // Keep a selected line. Search used to drop ?style=, which left the
    // results page with a query and no catalog request at all.
    if (term.trim()) next.set("q", term.trim());
    else next.delete("q");
    const qs = next.toString();
    setSearch(term.trim());
    navigate(`${base}${qs ? `?${qs}` : ""}`);
  };

  const onSearchChange = (term: string) => {
    setSearch(term);
    if (term.trim()) return;
    const next = new URLSearchParams(searchStr);
    if (!next.has("q")) return;
    next.delete("q");
    const qs = next.toString();
    navigate(`${base}${qs ? `?${qs}` : ""}`);
  };

  const backToLanding = () => {
    setSearch("");
    navigate(`${base}${catalogSearchWithoutBrowse(searchStr)}`);
  };

  const onStyleChange = (nextStyleId: number | null) => {
    const next = catalogSearchWithStyle(searchStr, nextStyleId);
    navigate(`${base}${next}`);
  };

  return (
    <div className="container py-8" data-testid={affiliateSlug ? "affiliate-catalog" : "platform-catalog"}>
      {showResults ? (
        <CategoryView
          category={category}
          search={search}
          styleId={styleId}
          onStyleChange={onStyleChange}
          onBack={backToLanding}
          onSearchChange={onSearchChange}
          affiliateSlug={affiliateSlug}
          familiesById={familiesById}
          familiesReady={familiesReady}
        />
      ) : (
        <CategoryLanding
          onSearch={goToSearch}
          affiliateSlug={affiliateSlug}
          familiesById={familiesById}
          familiesReady={familiesReady}
        />
      )}
    </div>
  );
}
