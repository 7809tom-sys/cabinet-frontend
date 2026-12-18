import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useSeo } from "@/hooks/useSeo";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import { PelicanProductCard } from "@/components/pelican/PelicanProductCard";
import {
  categoryFromSlug,
  categorySlug,
  CATEGORY_BLURB,
  PELICAN_STOREFRONT_CATEGORIES,
  pelicanCategoryLabel,
} from "@/lib/pelican";
import {
  alternateCatalogMouldingSpelling,
  canonicalMouldingLabel,
  catalogCategoryValuesEqual,
} from "@shared/catalogCategorySpelling";
import { shopFlooringWithFloorMosaics } from "@/lib/mosaicFloorTile";
import { ArrowLeft, Search, Star, ChevronLeft, ChevronRight, Waves } from "lucide-react";

const PAGE_SIZE = 24;

// Page-local English -> Simplified Chinese copy. Keys are the exact English
// strings rendered by this page. A few keys end with a space: the space is the
// separator that precedes a dynamic label (for example the category name), so
// Chinese can join the two fragments without an English-style gap. English and
// Spanish keep the original strings.
const PAGE_ZH: Record<string, string> = {
  // Shared labels
  "Surfaces & Fixtures": "台面与配件",
  "Category not found": "未找到该分类",
  "That surfaces category doesn't exist.": "该台面分类不存在。",
  "Back to Surfaces": "返回台面与配件",
  "All Surfaces": "全部台面与配件",

  // Filters and results chrome
  "Search ": "搜索",
  "Refine:": "筛选：",
  "All": "全部",
  "Featured picks": "精选推荐",
  "No products match your search in ": "没有符合您搜索条件的商品，分类：",
  ".": "。",
  "Could not load products.": "无法加载产品。",
  "Retry": "重试",
  "product": "件商品",
  "products": "件商品",
  "Page": "第",
  "of": "页，共",
  "Prev": "上一页",
  "Next": "下一页",

  // Shopper-facing Pelican category labels
  "Quartz Countertops": "石英石台面",
  "Flooring": "地板",
  "Tile & Mosaic": "瓷砖与马赛克",
  "Sinks & Faucets": "水槽与龙头",
  "Shower & Bath": "淋浴与浴缸",
  "Toilets & Bidets": "马桶与坐便器",

  // Category blurbs
  "Durable, low-maintenance quartz surfaces for countertops and vanities.":
    "耐用、易维护的石英石台面，适用于厨房台面与浴室柜。",
  "Waterproof LVP, tile-look, and hardwood-alternative flooring.":
    "防水 LVP、仿瓷砖外观与实木替代地板。",
  "Backsplash, floor, and accent tile in porcelain, ceramic, and mosaic.":
    "用于防溅墙、地面与点缀的瓷质、陶质与马赛克瓷砖。",
  "Kitchen and bath sinks, faucets, and finishing hardware.":
    "厨房与卫浴水槽、龙头及收尾五金。",
  "Shower systems, tubs, glass, and bath fixtures.":
    "淋浴系统、浴缸、玻璃与卫浴配件。",
  "Modern toilets, smart bidets, and water-efficient fixtures.":
    "现代马桶、智能坐便器与节水型卫浴配件。",

  // Stored Pelican sub-category filters
  "Planks & Flooring": "板材与地板",
  "Mouldings & Trim": "装饰线条与收边",
  "Kitchen Sinks": "厨房水槽",
  "Kitchen Faucets": "厨房龙头",
  "Disposals & Accessories": "厨余处理器与配件",
  "Bathroom Sinks": "浴室水槽",
  "Bathroom Faucets": "浴室龙头",
  "Bathtubs": "浴缸",
  "Shower & Tub Doors": "淋浴与浴缸门",
  "Shower Surrounds": "淋浴围板",
  "Shower Valves & Systems": "淋浴阀门与系统",
  "Mosaic": "马赛克",
  "Underlayment": "垫层",
  "Sinks": "水槽",
  "Faucets": "龙头",
  "Sink & Faucet Accessories": "水槽与龙头配件",
  "Shower Accessories": "淋浴配件",
};

export default function SurfacesCategory({ slug, affiliateSlug }: { slug: string; affiliateSlug?: string }) {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  const [, navigate] = useLocation();
  const queryString = useSearch();
  const category = categoryFromSlug(slug);
  const requestedFamily = useMemo(
    () => new URLSearchParams(queryString).get("family")?.trim() || undefined,
    [queryString]
  );

  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [subCategory, setSubCategory] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset filters when the category or linked product family changes.
  useEffect(() => {
    setSearch("");
    setDebounced("");
    setSubCategory(requestedFamily);
    setPage(0);
  }, [slug, requestedFamily]);

  useSeo({
    title: category
      ? `${z(pelicanCategoryLabel(category))} — ${z("Surfaces & Fixtures")} | Old Guys Cabinetry`
      : `${z("Surfaces & Fixtures")} | Old Guys Cabinetry`,
    description: category ? z(CATEGORY_BLURB[category]) : undefined,
    lang,
  });

  const input = useMemo(
    () => ({
      category: (category ?? "Flooring") as any,
      scope: "catalog" as const,
      search: debounced || undefined,
      subCategory,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
      affiliateSlug,
    }),
    [category, debounced, subCategory, page, affiliateSlug]
  );

  const includeFloorMosaics = category === "Flooring" && (
    !subCategory || catalogCategoryValuesEqual(subCategory, "Planks & Flooring")
  );
  const floorMosaicInput = {
    category: "Tile & Mosaic" as any,
    scope: "catalog" as const,
    search: debounced || undefined,
    limit: 200,
    offset: 0,
    affiliateSlug,
  };
  const floorMosaicQuery = trpc.pelican.byCategory.useQuery(floorMosaicInput, {
    enabled: !!category && includeFloorMosaics,
  });
  const floorMosaicPage2Enabled = !!category && includeFloorMosaics && (floorMosaicQuery.data?.total ?? 0) > (floorMosaicQuery.data?.items.length ?? 0);
  const floorMosaicPage2 = trpc.pelican.byCategory.useQuery(
    { ...floorMosaicInput, offset: 200 },
    { enabled: floorMosaicPage2Enabled },
  );
  const alternateSubCategory = alternateCatalogMouldingSpelling(subCategory);
  const primaryQuery = trpc.pelican.byCategory.useQuery(input, {
    enabled: !!category,
  });
  const alternateQuery = trpc.pelican.byCategory.useQuery(
    { ...input, subCategory: alternateSubCategory ?? undefined },
    {
      enabled: !!category
        && !!alternateSubCategory
        && primaryQuery.isSuccess
        && (primaryQuery.data?.total ?? 0) === 0,
    },
  );
  const data = (primaryQuery.data?.total ?? 0) > 0 || !(alternateQuery.data?.total)
    ? primaryQuery.data
    : alternateQuery.data;
  const isLoading = primaryQuery.isLoading
    || ((primaryQuery.data?.total ?? 0) === 0 && alternateQuery.isFetching)
    || (includeFloorMosaics && floorMosaicQuery.isLoading)
    || (floorMosaicPage2Enabled && floorMosaicPage2.isLoading);
  const error = primaryQuery.error ?? alternateQuery.error;

  if (!category) {
    return (
      <div className="container py-16 text-center">
        <Waves className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold">{z("Category not found")}</h1>
        <p className="mt-2 text-muted-foreground">
          {z("That surfaces category doesn't exist.")}
        </p>
        <Link href={affiliateSlug ? `/store/${affiliateSlug}/surfaces` : "/surfaces"}>
          <Button className="mt-5 gap-2">
            <ArrowLeft className="h-4 w-4" /> {z("Back to Surfaces")}
          </Button>
        </Link>
      </div>
    );
  }

  const flooringRows = (data?.items ?? []) as Array<{ id?: number; category: string; subCategory?: string | null; sellPrice?: number | string | null; showInDesigner?: boolean | null; isActive?: boolean | null; description?: string | null; usableAsFloor?: unknown }>;
  const mosaicRows = (includeFloorMosaics
    ? [...(floorMosaicQuery.data?.items ?? []), ...(floorMosaicPage2.data?.items ?? [])]
    : []) as typeof flooringRows;
  const floorMosaicCount = shopFlooringWithFloorMosaics([], mosaicRows, includeFloorMosaics).length;
  const pageItems = page === 0
    ? shopFlooringWithFloorMosaics(flooringRows, mosaicRows, includeFloorMosaics)
    : flooringRows;
  const total = (data?.total ?? 0) + floorMosaicCount;
  // Mosaics are unioned onto the first page. Page count follows the Flooring query
  // so the extra rows do not invent an empty last page.
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE));
  const showSuggested = page === 0 && !debounced && !subCategory && (data?.suggested?.length ?? 0) > 0;

  return (
    <div className="min-h-screen">
      {/* Category header */}
      <section className="border-b border-border/50 bg-muted/40">
        <div className="container py-8">
          <Link href={affiliateSlug ? `/store/${affiliateSlug}/surfaces` : "/surfaces"}>
            <button className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> {z("All Surfaces")}
            </button>
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-serif text-3xl font-bold">{z(pelicanCategoryLabel(category))}</h1>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                {z(CATEGORY_BLURB[category])}
              </p>
            </div>
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`${z("Search ")}${z(pelicanCategoryLabel(category)).toLowerCase()}…`}
                className="pl-9"
              />
            </div>
          </div>

          {/* Category quick-switch */}
          <div className="mt-4 flex flex-wrap gap-2">
            {PELICAN_STOREFRONT_CATEGORIES.map((c) => (
              <Link key={c} href={affiliateSlug ? `/store/${affiliateSlug}/surfaces/${categorySlug(c)}` : `/surfaces/${categorySlug(c)}`}>
                <Badge
                  variant={c === category ? "default" : "secondary"}
                  className="cursor-pointer"
                >
                  {z(pelicanCategoryLabel(c))}
                </Badge>
              </Link>
            ))}
          </div>

          {/* Sub-category filter */}
          {data && data.subCategories.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">{z("Refine:")}</span>
              <Button
                size="sm"
                variant={subCategory === undefined ? "default" : "outline"}
                className="h-7"
                onClick={() => {
                  setSubCategory(undefined);
                  setPage(0);
                }}
              >
                {z("All")}
              </Button>
              {data.subCategories.map((sc) => (
                <Button
                  key={sc}
                  size="sm"
                variant={catalogCategoryValuesEqual(subCategory, sc) ? "default" : "outline"}
                className="h-7"
                onClick={() => {
                  setSubCategory(sc);
                  setPage(0);
                }}
              >
                {z(canonicalMouldingLabel(sc))}
              </Button>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="container py-8">
        {error ? (
          <Card className="p-10 text-center">
            <p className="text-sm text-destructive">{z("Could not load products.")} {error.message}</p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => navigate(`/surfaces/${slug}`)}
            >
              {z("Retry")}
            </Button>
          </Card>
        ) : isLoading ? (
          <div className="grid gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-72 w-full rounded-xl" />
            ))}
          </div>
        ) : total === 0 ? (
          <Card className="p-10 text-center text-muted-foreground">
            {z("No products match your search in ")}{z(pelicanCategoryLabel(category))}{z(".")}
          </Card>
        ) : (
          <>
            {showSuggested && (
              <div className="mb-8">
                <div className="mb-3 flex items-center gap-2">
                  <Star className="h-4 w-4 fill-[var(--color-gold)] text-[var(--color-gold)]" />
                  <h2 className="text-lg font-bold">{z("Featured picks")}</h2>
                </div>
                <div className="grid gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                  {data!.suggested.map((p: any) => (
                    <PelicanProductCard key={`sug-${p.id}`} product={p} affiliateSlug={affiliateSlug} />
                  ))}
                </div>
                <div className="mt-8 border-t border-border/60" />
              </div>
            )}

            <div className="mb-3 text-sm text-muted-foreground">
              {total} {z(total === 1 ? "product" : "products")}
            </div>
            <div className="grid gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {pageItems.map((p: any) => (
                <PelicanProductCard key={p.id} product={p} affiliateSlug={affiliateSlug} />
              ))}
            </div>

            {pageCount > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="gap-1"
                >
                  <ChevronLeft className="h-4 w-4" /> {z("Prev")}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {z("Page")} {page + 1} {z("of")} {pageCount}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= pageCount}
                  onClick={() => setPage((p) => p + 1)}
                  className="gap-1"
                >
                  {z("Next")} <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
