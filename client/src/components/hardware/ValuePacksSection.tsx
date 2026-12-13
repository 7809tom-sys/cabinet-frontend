import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { BadgeCheck, PackagePlus, Tag } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useCart } from "@/contexts/CartContext";
import { usePageZh } from "@/hooks/usePageZh";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

const PAGE_ZH: Record<string, string> = {
  "Value Packs": "超值套装",
  "Save 10% when a knob and a pull share one style and finish.":
    "同一款式和饰面的拉手与旋钮组合购买，立省 10%。",
  "Each pack pairs the best-value knob and pull in that finish; quantities are fixed.":
    "每套搭配该饰面中最超值的旋钮和拉手；数量固定。",
  "Style": "款式",
  "Finish": "饰面",
  "Save {amount}": "节省 {amount}",
  "Add Value Pack": "加入超值套装",
  "Value Pack added to cart": "超值套装已加入购物车",
  "View Cart": "查看购物车",
};

type ValuePackItem = {
  role: "knob" | "pull";
  vendorProductId: number;
  sku: string;
  collection: string;
  productType: string;
  label: string;
  finish: string;
  imageUrl: string | null;
  qty: number;
  regularUnitCents: number;
  packUnitCents: number;
};

type ValuePack = {
  templateId: "starter" | "kitchen" | "bath";
  name: string;
  blurb: string;
  discountBps: number;
  knobQty: number;
  pullQty: number;
  regularTotalCents: number;
  packTotalCents: number;
  savingsCents: number;
  items: ValuePackItem[];
};

type ValuePackCollection = {
  name: string;
  finishes: string[];
};

type ValuePacksResult = {
  collections: ValuePackCollection[];
  selected: { collection: string; finish: string } | null;
  packs: ValuePack[];
};

function money(cents: number | null | undefined): string {
  return Number.isFinite(cents)
    ? (cents! / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
    : "Price unavailable";
}

function newPackId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `vp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function ValuePacksSection({ affiliateSlug }: { affiliateSlug?: string }) {
  const z = usePageZh(PAGE_ZH);
  const [, navigate] = useLocation();
  const { addItem, setStorefrontSlug } = useCart();
  const [collection, setCollection] = useState<string | undefined>();
  const [finish, setFinish] = useState<string | undefined>();

  const packsQuery = trpc.hardware.valuePacks.useQuery({
    collection,
    finish,
    affiliateSlug: affiliateSlug || undefined,
  });
  const data = packsQuery.data as ValuePacksResult | undefined;
  const selectedCollection = data?.selected?.collection;
  const selectedFinish = data?.selected?.finish;

  // The server picks the lowest-priced style until the shopper chooses one.
  useEffect(() => {
    if (!collection && selectedCollection && selectedFinish) {
      setCollection(selectedCollection);
      setFinish(selectedFinish);
    }
  }, [collection, selectedCollection, selectedFinish]);

  // If a stale finish was carried across a style change, adopt the finish the
  // server actually priced instead of leaving the selector blank.
  useEffect(() => {
    if (!selectedCollection || selectedCollection !== collection || !selectedFinish) return;
    if (finish !== selectedFinish) setFinish(selectedFinish);
  }, [collection, selectedCollection, selectedFinish, finish]);

  const finishes = useMemo(
    () => data?.collections.find((option: ValuePackCollection) => option.name === collection)?.finishes ?? [],
    [collection, data?.collections],
  );

  if (packsQuery.isLoading && !data) {
    return (
      <section id="value-packs" className="container scroll-mt-24 pt-7 md:pt-9" aria-label={z("Value Packs")}>
        <Skeleton className="h-56 w-full rounded-xl" />
      </section>
    );
  }
  if (!data || data.collections.length === 0 || data.packs.length === 0) return null;

  const addPack = (pack: ValuePack) => {
    const packId = newPackId();
    if (affiliateSlug) setStorefrontSlug(affiliateSlug);
    const packCollection = pack.items[0]?.collection ?? collection ?? "";
    const packFinish = pack.items[0]?.finish ?? finish ?? "";
    const label = `${pack.name} · ${packCollection} · ${packFinish}`;
    for (const item of pack.items) {
      addItem({
        masterCode: item.sku,
        name: `${item.collection} ${item.label}`,
        styleId: 0,
        styleLabel: `${item.productType} · ${item.finish}`,
        distributorId: null,
        tier: "homeowner",
        unitPrice: item.packUnitCents / 100,
        priceLocked: true,
        productKind: "hardware",
        vendorProductId: item.vendorProductId,
        qty: item.qty,
        imageUrl: item.imageUrl,
        category: item.productType,
        bundleId: packId,
        bundleLabel: label,
        valuePackId: packId,
        valuePackTemplate: pack.templateId,
        valuePackRole: item.role,
      });
    }
    toast.success(z("Value Pack added to cart"), {
      action: {
        label: z("View Cart"),
        onClick: () => navigate(affiliateSlug ? `/store/${affiliateSlug}/cart` : "/cart"),
      },
    });
  };

  return (
    <section id="value-packs" className="container scroll-mt-24 pt-7 md:pt-9" data-testid="hardware-value-packs">
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-[var(--color-gold)]">
            <Tag className="h-4 w-4" /> {z("Value Packs")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            {z("Save 10% when a knob and a pull share one style and finish.")}{" "}
            {z("Each pack pairs the best-value knob and pull in that finish; quantities are fixed.")}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:w-[23rem]">
          <Select
            value={collection ?? ""}
            onValueChange={(next) => {
              setCollection(next);
              setFinish(data.collections.find((option: ValuePackCollection) => option.name === next)?.finishes[0]);
            }}
          >
            <SelectTrigger aria-label={z("Style")} className="h-10 bg-background">
              <SelectValue placeholder={z("Style")} />
            </SelectTrigger>
            <SelectContent>
              {data.collections.map((option: ValuePackCollection) => (
                <SelectItem key={option.name} value={option.name}>{option.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={finish ?? ""}
            onValueChange={setFinish}
            disabled={finishes.length < 2}
          >
            <SelectTrigger aria-label={z("Finish")} className="h-10 bg-background">
              <SelectValue placeholder={z("Finish")} />
            </SelectTrigger>
            <SelectContent>
              {finishes.map((option: string) => (
                <SelectItem key={option} value={option}>{option}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {data.packs.map((pack: ValuePack) => (
          <div
            key={pack.templateId}
            className="flex flex-col overflow-hidden rounded-xl border border-[var(--color-gold)]/30 bg-card text-card-foreground shadow-sm"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border/60 bg-[var(--color-gold)]/5 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">{pack.name}</h3>
                <p className="text-xs text-muted-foreground">{pack.blurb}</p>
              </div>
              <Badge className="shrink-0 border-emerald-200 bg-emerald-50 text-[10px] text-emerald-800 hover:bg-emerald-50">
                <BadgeCheck className="mr-1 h-3 w-3" /> {Math.round(pack.discountBps / 100)}% off
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 p-4">
              {pack.items.map((item) => (
                <div key={`${pack.templateId}-${item.vendorProductId}`} className="min-w-0">
                  <div className="aspect-square overflow-hidden rounded-md border border-border/70 bg-muted/20 p-2">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={`${item.collection} ${item.label}`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain"
                      />
                    ) : null}
                  </div>
                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {item.qty} × {item.productType}
                  </p>
                  <p className="line-clamp-2 text-xs leading-snug text-foreground">{item.label}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{item.sku}</p>
                </div>
              ))}
            </div>
            <div className="mt-auto border-t border-border/60 px-4 py-3">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-bold text-[var(--color-navy)] dark:text-foreground">{money(pack.packTotalCents)}</span>
                <span className="text-xs text-muted-foreground line-through">{money(pack.regularTotalCents)}</span>
              </div>
              <p className="text-xs font-medium text-emerald-700">
                {z("Save {amount}").replace("{amount}", money(pack.savingsCents))}
              </p>
              <Button
                type="button"
                className="mt-3 min-h-11 w-full gap-1.5 bg-[var(--color-navy)] text-white hover:bg-[var(--color-navy)]/90"
                onClick={() => addPack(pack)}
                disabled={packsQuery.isFetching}
              >
                <PackagePlus className="h-4 w-4" /> {z("Add Value Pack")}
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
