import { useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useSeo } from "@/hooks/useSeo";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePageZh } from "@/hooks/usePageZh";
import {
  categorySlug,
  CATEGORY_GRADIENT,
  formatPrice,
  isPelicanDesignerPaletteAvailable,
  pelicanCategoryLabel,
  pelicanDisplayName,
  pelicanPricePresentation,
  pelicanProductType,
} from "@/lib/pelican";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/_core/hooks/useAuth";
import { usePreferredProducts } from "@/contexts/PreferredProductsContext";
import { ArrowLeft, DollarSign, Minus, PencilRuler, Plus, ShoppingCart, Star, Waves } from "lucide-react";
import { toast } from "sonner";
import { ShippingQuoteBox } from "@/components/shipping/ShippingQuoteBox";
import { FlooringCartonFacts } from "@/components/design/FlooringCartonFacts";
import { pelicanSinkCatalogDescription, pelicanSinkCatalogFactLine, pelicanSinkCatalogName } from "@/lib/pelicanSinkCatalogDescriptions";
import { PelicanCadDownloads } from "@/components/pelican/PelicanCadDownloads";
import { MosaicApplicationBadge } from "@/components/pelican/MosaicApplicationBadge";
import { PelicanProductGallery } from "@/components/pelican/PelicanProductGallery";
import { FlooringTrimPicker } from "@/components/pelican/FlooringTrimPicker";
import { isFlooringPlankOrTileProduct } from "@/lib/flooringTrimMatch";
import { pelicanRoomSceneImageUrl } from "@/lib/pelicanProductImageUpload";

// Page-local English -> Simplified Chinese copy. Keys are the exact English
// strings this page renders. Keys with a trailing or leading space carry the
// separator around a dynamic value (product name, category label, price) so the
// Chinese sentence joins without an English-style gap. Brand names (StoneCreek,
// Pelican, Old Guys Cabinetry), model codes, and Pelican's per-SKU catalog copy are
// intentionally left untranslated. English and Spanish keep the originals.
const PAGE_ZH: Record<string, string> = {
  // Shared labels and actions
  "Surfaces & Fixtures": "台面与配件",
  "Product": "产品",
  "Pelican Product": "Pelican 产品",
  "Product not found": "未找到该产品",
  "This item may no longer be available.": "该商品可能已不再供应。",
  "Back to Surfaces": "返回台面与配件",
  "Back to ": "返回",
  "Featured": "精选",
  "Pricing": "价格",
  "Save": "节省",
  "Trade member pricing · no hidden fees": "会员贸易价格 · 无隐藏费用",
  "Decrease quantity": "减少数量",
  "Increase quantity": "增加数量",
  "Add to Cart": "加入购物车",
  "Preferred": "已收藏",
  "Add to Preferred": "加入收藏",
  "View in Designer Palette": "在设计器调色板中查看",
  "Item code: ": "商品编码：",
  "Source name: ": "来源名称：",
  "Size: ": "尺寸：",
  "Call for pricing": "请致电询价",
  "Added ": "已加入购物车：",
  " to cart": "。",
  "View Cart": "查看购物车",

  // Admin-only cost breakdown
  "Owner view · not shown to customers": "店主视图 · 不向客户显示",
  "My Cost": "我的成本",
  "Sells At": "售价",
  "Margin": "毛利",
  "Source reference price: ": "来源参考价：",
  "· internal comparison only": "· 仅供内部比较",

  // Product types (Pelican schema values, kept exact on the data side)
  "Quartz Countertop Slab": "石英石台面板",
  "Flooring Trim": "地板装饰条",
  "Flooring Underlayment": "地板垫层",
  "Flooring": "地板",
  "Mosaic Tile": "马赛克瓷砖",
  "Wall & Floor Tile": "墙地砖",
  "Sink": "水槽",
  "Faucet": "龙头",
  "Bathroom Sink": "浴室水槽",
  "Bathroom Faucet": "浴室龙头",
  "Bathtub": "浴缸",
  "Disposal & Sink Accessory": "厨余处理器与水槽配件",
  "Sink & Faucet Accessory": "水槽与龙头配件",
  "Kitchen & Bath Fixture": "厨卫配件",
  "Shower or Tub Door": "淋浴或浴缸门",
  "Shower Surround": "淋浴围板",
  "Shower Valve & System": "淋浴阀门与系统",
  "Shower Accessory": "淋浴配件",
  "Shower & Bath Fixture": "淋浴与卫浴配件",
  "Toilet & Bidet Fixture": "马桶与坐便器配件",

  // Raw Pelican categories shown on the image fallback and cart toast
  "Quartz Slabs (Countertops)": "石英石板材（台面）",
  "Tile & Mosaic": "瓷砖与马赛克",
  "Sinks & Faucets": "水槽与龙头",
  "Shower & Bath": "淋浴与浴缸",
  "Toilets & Bidets": "马桶与坐便器",

  // Stored sub-category fallbacks for the product type line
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

  // Complete This Look pairing
  "Complete This Look": "完善这套搭配",
  "Pair with a matching ": "搭配同款",
  "sink": "水槽",
  "faucet": "龙头",
  " for a coordinated finish.": "，打造协调统一的效果。",

  // Flooring gallery and trim picker
  "Product photos": "产品照片",
  "Material photo": "材料照片",
  "Installed room": "安装效果",
  "Matching trim": "配套收边条",
  "Choose the trim pieces that finish this floor. Prices come from the live catalog.": "选择用于收边的配套线条。价格来自实时目录。",
  "Loading matching trim…": "正在加载配套收边条…",
  "Floor trim": "地板收边",
  "T-Molding": "T 型压条",
  "Reducer": "高低扣",
  "Quarter Round": "四分之一圆线",
  "Stair Nose": "楼梯鼻",
  "End Cap": "端盖",
  "Multi-Functional Molding": "多功能压条",
  "Baseboard": "踢脚线",
  "Shoe Molding": "鞋线",
  "Other trim": "其他收边",
};

export default function SurfacesProduct({ slug, affiliateSlug }: { slug: string; affiliateSlug?: string }) {
  const { lang } = useLanguage();
  const z = usePageZh(PAGE_ZH);
  const [, navigate] = useLocation();
  const { data, isLoading, error } = trpc.pelican.bySlug.useQuery({ slug, affiliateSlug });
  const { addItem, setStorefrontSlug } = useCart();
  const { user } = useAuth();
  const { isPreferred, togglePreferred } = usePreferredProducts();
  const [qty, setQty] = useState(1);
  const showTrimPicker = Boolean(data && isFlooringPlankOrTileProduct(data));
  const trimCatalog = trpc.pelican.byCategory.useQuery(
    {
      category: "Flooring" as any,
      scope: "catalog" as const,
      subCategory: "Moldings & Trim",
      limit: 200,
      offset: 0,
      affiliateSlug,
    },
    { enabled: showTrimPicker, staleTime: 60_000 },
  );
  const catalogDescription = data ? pelicanSinkCatalogDescription(data.pelicanCode) ?? data.description : null;
  const catalogFactLine = data ? pelicanSinkCatalogFactLine(data.pelicanCode) : null;
  const displayName = data ? pelicanSinkCatalogName(data.pelicanCode) ?? pelicanDisplayName(data) : "Product";
  const productType = data ? pelicanProductType(data) : "Pelican Product";

  useSeo({
    title: data
      ? `${z(displayName)} — ${z("Surfaces & Fixtures")} | Old Guys Cabinetry`
      : `${z("Product")} — ${z("Surfaces & Fixtures")} | Old Guys Cabinetry`,
    description: catalogDescription ? z(catalogDescription.slice(0, 160)) : undefined,
    type: "product",
    image: data?.imageUrl ?? undefined,
    lang,
  });

  const handleAddToCart = () => {
    if (!data) return;
    if (affiliateSlug) setStorefrontSlug(affiliateSlug);
    const res = addItem({
      masterCode: data.pelicanCode,
      name: data.name,
      styleId: 0, // No style for pelican products
      styleLabel: data.category,
      distributorId: null, // Pelican products bypass distributor lock
      tier: "homeowner",
      unitPrice: data.sellPrice ?? null,
      priceLocked: true,
      productKind: "surface",
      pelicanProductId: data.id,
      qty,
      imageUrl: data.imageUrl ?? null,
      category: data.category,
    });
    if (res.ok) {
      toast.success(`${z("Added ")}${qty}\u00d7 ${data.name}${z(" to cart")}`, {
        description: z(data.category),
        action: { label: z("View Cart"), onClick: () => navigate(affiliateSlug ? `/store/${affiliateSlug}/cart` : "/cart") },
      });
    }
  };

  const handleAddTrim = (item: { id: number; pelicanCode?: string | null; name?: string | null; category?: string | null; sellPrice?: number | null; imageUrl?: string | null }, trimQty: number) => {
    if (item.sellPrice == null || item.sellPrice <= 0) return;
    if (affiliateSlug) setStorefrontSlug(affiliateSlug);
    const res = addItem({
      masterCode: item.pelicanCode ?? `PEL-${item.id}`,
      name: item.name ?? "Flooring trim",
      styleId: 0,
      styleLabel: item.category ?? "Flooring",
      distributorId: null,
      tier: "homeowner",
      unitPrice: item.sellPrice,
      priceLocked: true,
      productKind: "surface",
      pelicanProductId: item.id,
      qty: trimQty,
      imageUrl: item.imageUrl ?? null,
      category: item.category ?? "Flooring",
    });
    if (res.ok) {
      toast.success(`${z("Added ")}${trimQty}\u00d7 ${item.name ?? "Flooring trim"}${z(" to cart")}`, {
        description: z(item.category ?? "Flooring"),
        action: { label: z("View Cart"), onClick: () => navigate(affiliateSlug ? `/store/${affiliateSlug}/cart` : "/cart") },
      });
    }
  };

  if (isLoading) {
    return (
      <div className="container py-10">
        <div className="grid gap-8 md:grid-cols-2">
          <Skeleton className="aspect-[4/3] w-full rounded-xl" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-24 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container py-16 text-center">
        <Waves className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold">{z("Product not found")}</h1>
        <p className="mt-2 text-muted-foreground">
          {z("This item may no longer be available.")}
        </p>
        <Link href="/surfaces">
          <Button className="mt-5 gap-2">
            <ArrowLeft className="h-4 w-4" /> {z("Back to Surfaces")}
          </Button>
        </Link>
      </div>
    );
  }

  const gradient = CATEGORY_GRADIENT[data.category] ?? "linear-gradient(135deg,#e5e7eb,#cbd5e1)";
  const preferred = isPreferred(data.id);
  const isDesignerPaletteAvailable = isPelicanDesignerPaletteAvailable({
    pelicanCode: data.pelicanCode,
    category: data.category,
    showInDesigner: data.showInDesigner,
    sellPrice: data.sellPrice,
  });

  // The configured sell price is the only public price. Internal cost and the
  // imported comparison value are kept in the administrator-only view.
  const sellPrice = data.sellPrice;
  const isOwner = user?.role === "admin";
  const { referencePrice, savingsPercent } = pelicanPricePresentation({
    sellPrice,
    msrp: data.msrp,
    isAdmin: isOwner,
  });
  // Cost breakdown - show our cost (yourCost or listPrice as fallback) only to admins.
  const ourCost = data.yourCost ? Number(data.yourCost) : (data.listPrice ? Number(data.listPrice) : null);
  const marginDollars = isOwner && ourCost != null && sellPrice != null ? Math.round((sellPrice - ourCost) * 100) / 100 : null;
  const marginPct = marginDollars != null && sellPrice != null && sellPrice > 0
    ? Math.round((marginDollars / sellPrice) * 1000) / 10
    : null;

  return (
    <div className="container py-8">
      <button
        onClick={() => navigate(`/surfaces/${categorySlug(data.category)}`)}
        className="mb-5 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {z("Back to ")}{z(pelicanCategoryLabel(data.category))}
      </button>

      <div className="grid gap-8 md:grid-cols-2">
        {/* Image */}
        <PelicanProductGallery
          product={{
            category: data.category,
            imageUrl: data.imageUrl,
            roomSceneImageUrl: pelicanRoomSceneImageUrl((data as { roomSceneImageUrl?: unknown }).roomSceneImageUrl),
          }}
          alt={z(displayName)}
          fallbackLabel={z(data.category)}
          gradient={gradient}
          featured={Boolean(data.isPopular)}
          featuredLabel={z("Featured")}
          translate={z}
        />

        {/* Details */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              {z(productType)}
            </div>
            <MosaicApplicationBadge product={data} />
          </div>
          <h1 className="mt-1 font-serif text-3xl font-bold">{z(displayName)}</h1>

          {/* ─── Pricing Breakdown Card ─── */}
          <div className="mt-4 rounded-xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-semibold text-foreground">{z("Pricing")}</span>
            </div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <div className="text-3xl font-bold text-[var(--color-navy)] dark:text-foreground">
                {z(formatPrice(sellPrice))}
              </div>
              {referencePrice != null && (
                <div className="text-base text-muted-foreground line-through">
                  ${referencePrice.toFixed(2)}
                </div>
              )}
              {savingsPercent != null && savingsPercent > 0 && (
                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                  {z("Save")} {savingsPercent}%
                </Badge>
              )}
            </div>
            <div className="mt-2 text-xs text-muted-foreground">
              {z("Trade member pricing · no hidden fees")}
            </div>

            {/* Owner-only cost breakdown */}
            {isOwner && ourCost != null && (
              <div className="mt-3 pt-3 border-t border-dashed border-amber-500/60 rounded-md bg-amber-500/5 px-3 py-2">
                <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wide text-amber-700 dark:text-amber-400 mb-1">
                  <span>{z("Owner view · not shown to customers")}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <div className="text-xs text-muted-foreground">{z("My Cost")}</div>
                    <div className="font-semibold text-foreground">${ourCost.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{z("Sells At")}</div>
                    <div className="font-semibold text-foreground">
                      {sellPrice != null ? `$${sellPrice.toFixed(2)}` : "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">{z("Margin")}</div>
                    <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {marginDollars != null
                        ? `$${marginDollars.toFixed(2)}${marginPct != null ? ` (${marginPct}%)` : ""}`
                        : "—"}
                    </div>
                  </div>
                </div>
                {referencePrice != null && (
                  <div className="mt-2 border-t border-amber-500/20 pt-2 text-xs text-muted-foreground">
                    {z("Source reference price: ")}${referencePrice.toFixed(2)} {z("· internal comparison only")}
                  </div>
                )}
              </div>
            )}
          </div>

          {data.size && (
            <div className="mt-3 text-sm text-muted-foreground">{z("Size: ")}{data.size}</div>
          )}
          {catalogFactLine && (
            <div data-testid="product-catalog-facts" className="mt-1 text-sm text-muted-foreground">{z(catalogFactLine)}</div>
          )}
          <FlooringCartonFacts product={data} testId="product-flooring-carton-facts" className="mt-3 text-sm" />

          {catalogDescription && (
            <p className="mt-5 whitespace-pre-line leading-relaxed text-foreground/80">
              {z(catalogDescription)}
            </p>
          )}

          <ShippingQuoteBox
            className="mt-5"
            items={[{
              kind: "pelican",
              qty,
              pelicanProductId: data.id,
              merchandiseCents: data.sellPrice != null ? Math.round(data.sellPrice * qty * 100) : undefined,
            }]}
          />

          {/* Quantity + Add to Cart */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg border border-border">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label={z("Decrease quantity")}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-8 text-center text-sm font-medium">{qty}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9"
                onClick={() => setQty((q) => q + 1)}
                aria-label={z("Increase quantity")}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <Button
              onClick={handleAddToCart}
              className="gap-2"
              disabled={!data.sellPrice}
            >
              <ShoppingCart className="h-4 w-4" /> {z("Add to Cart")}
            </Button>
            <Button
              variant={preferred ? "secondary" : "outline"}
              className="gap-2"
              onClick={() => togglePreferred(data)}
              aria-pressed={preferred}
            >
              <Star className={`h-4 w-4 ${preferred ? "fill-current" : ""}`} />
              {preferred ? z("Preferred") : z("Add to Preferred")}
            </Button>
            {isDesignerPaletteAvailable && (
              <Link href="/design">
                <Button variant="outline" className="gap-2" data-testid="open-designer-palette">
                  <PencilRuler className="h-4 w-4" /> {z("View in Designer Palette")}
                </Button>
              </Link>
            )}
          </div>

          <div className="mt-6 space-y-1 text-xs text-muted-foreground">
            <div>{z("Item code: ")}{data.pelicanCode}</div>
            {displayName !== data.name && <div>{z("Source name: ")}{data.name}</div>}
          </div>
          <PelicanCadDownloads pelicanCode={data.pelicanCode} />
        </div>
      </div>

      {showTrimPicker && (
        <FlooringTrimPicker
          floor={{
            id: data.id,
            name: data.name,
            category: data.category,
            subCategory: data.subCategory,
          }}
          catalog={(trimCatalog.data?.items ?? []) as Array<{
            id: number;
            name?: string | null;
            pelicanCode?: string | null;
            slug?: string | null;
            category?: string | null;
            subCategory?: string | null;
            size?: string | null;
            imageUrl?: string | null;
            sellPrice?: number | null;
            isActive?: boolean | null;
          }>}
          isLoading={trimCatalog.isLoading}
          affiliateSlug={affiliateSlug}
          translate={z}
          onAddTrim={handleAddTrim}
        />
      )}

      {/* Complete this look: sink ↔ faucet pairing */}
      {(data.subCategory === "Faucets" || data.subCategory === "Sinks") && (
        <CompleteThisLook slug={slug} pairedType={data.subCategory === "Faucets" ? "Sinks" : "Faucets"} affiliateSlug={affiliateSlug} />
      )}
    </div>
  );
}

function CompleteThisLook({ slug, pairedType, affiliateSlug }: { slug: string; pairedType: string; affiliateSlug?: string }) {
  const z = usePageZh(PAGE_ZH);
  const [, navigate] = useLocation();
  const { addItem, setStorefrontSlug } = useCart();
  const { data: related, isLoading } = trpc.pelican.relatedProducts.useQuery(
    { slug, affiliateSlug, limit: 4 },
    { staleTime: 60_000 }
  );

  if (isLoading) return null;
  if (!related || related.length === 0) return null;

  const handleAddToCart = (product: any) => {
    if (!product.sellPrice) return;
    if (affiliateSlug) setStorefrontSlug(affiliateSlug);
    const res = addItem({
      masterCode: product.pelicanCode,
      name: product.name,
      styleId: 0,
      styleLabel: product.category,
      distributorId: null,
      tier: "homeowner",
      unitPrice: product.sellPrice,
      priceLocked: true,
      productKind: "surface",
      pelicanProductId: product.id,
      qty: 1,
      imageUrl: product.imageUrl ?? null,
      category: product.category,
    });
    if (res.ok) {
      toast.success(`${z("Added ")}${product.name}${z(" to cart")}`, {
        action: { label: z("View Cart"), onClick: () => navigate(affiliateSlug ? `/store/${affiliateSlug}/cart` : "/cart") },
      });
    }
  };

  return (
    <div className="border-t bg-muted/20 py-12">
      <div className="container">
        <h2 className="text-xl font-semibold mb-2">{z("Complete This Look")}</h2>
        <p className="text-sm text-muted-foreground mb-6">
          {z("Pair with a matching ")}{z(pairedType.toLowerCase().replace("s", ""))}{z(" for a coordinated finish.")}
        </p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {related.map((product: any) => (
            <Link key={product.id} href={affiliateSlug ? `/store/${affiliateSlug}/surfaces/product/${product.slug}` : `/surfaces/product/${product.slug}`}>
              <Card className="group overflow-hidden border-border/70 hover:shadow-md transition-all duration-200 cursor-pointer">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt={z(pelicanDisplayName(product))}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Waves className="h-8 w-8 text-muted-foreground/40" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="text-xs font-medium line-clamp-2 group-hover:text-primary transition-colors">
                    {z(pelicanDisplayName(product))}
                  </p>
                  {product.pelicanCode && (
                    <p className="mt-1 text-[10px] font-medium text-muted-foreground">{z("Item code: ")}{product.pelicanCode}</p>
                  )}
                  {product.sellPrice && (
                    <p className="mt-1 text-sm font-semibold text-primary">{z(formatPrice(product.sellPrice))}</p>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="mt-2 w-full text-xs h-7"
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleAddToCart(product); }}
                  >
                    <ShoppingCart className="mr-1 h-3 w-3" /> {z("Add to Cart")}
                  </Button>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
