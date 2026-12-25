import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPrice } from "@/lib/pelican";
import {
  groupMatchingFlooringTrim,
  matchingFlooringTrimForProduct,
  type FlooringTrimCatalogRow,
} from "@/lib/flooringTrimMatch";
import { Minus, Plus, ShoppingCart } from "lucide-react";

export type FlooringTrimPickerItem = FlooringTrimCatalogRow & {
  slug?: string | null;
};

export function FlooringTrimPicker({
  floor,
  catalog,
  isLoading,
  affiliateSlug,
  translate,
  onAddTrim,
}: {
  floor: FlooringTrimCatalogRow;
  catalog: readonly FlooringTrimPickerItem[];
  isLoading: boolean;
  affiliateSlug?: string;
  translate: (value: string) => string;
  onAddTrim: (item: FlooringTrimPickerItem, qty: number) => void;
}) {
  const matched = useMemo(
    () => matchingFlooringTrimForProduct(floor, catalog),
    [floor, catalog],
  );
  const groups = useMemo(() => groupMatchingFlooringTrim(matched), [matched]);
  const [qtyById, setQtyById] = useState<Record<number, number>>({});

  if (!isLoading && matched.length === 0) return null;

  return (
    <section className="mt-10 border-t pt-8" data-testid="flooring-trim-picker">
      <h2 className="text-xl font-semibold">{translate("Matching trim")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {translate("Choose the trim pieces that finish this floor. Prices come from the live catalog.")}
      </p>
      {isLoading ? (
        <p className="mt-4 text-sm text-muted-foreground">{translate("Loading matching trim…")}</p>
      ) : (
        <div className="mt-5 space-y-6">
          {groups.map((group) => (
            <div key={group.type}>
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {translate(group.type)}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {group.items.map((item) => {
                  const qty = qtyById[item.id] ?? 1;
                  const href = item.slug
                    ? (affiliateSlug ? `/store/${affiliateSlug}/surfaces/product/${item.slug}` : `/surfaces/product/${item.slug}`)
                    : null;
                  return (
                    <Card key={item.id} className="overflow-hidden" data-testid={`flooring-trim-${item.id}`}>
                      <div className="flex gap-3 p-3">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted/30">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.name ?? ""} className="h-full w-full object-cover" />
                          ) : (
                            <div className="grid h-full w-full place-items-center px-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                              {translate("Floor trim")}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          {href ? (
                            <Link href={href} className="line-clamp-2 text-sm font-semibold hover:text-primary">
                              {item.name}
                            </Link>
                          ) : (
                            <p className="line-clamp-2 text-sm font-semibold">{item.name}</p>
                          )}
                          {item.size && <p className="text-[11px] text-muted-foreground">{item.size}</p>}
                          <p className="mt-1 text-sm font-bold" data-testid={`flooring-trim-price-${item.id}`}>
                            {translate(formatPrice(item.sellPrice))}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 border-t border-border px-3 py-2.5">
                        <div className="flex items-center gap-1 rounded-lg border border-border">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={translate("Decrease quantity")}
                            onClick={() => setQtyById((current) => ({ ...current, [item.id]: Math.max(1, qty - 1) }))}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <span className="w-6 text-center text-sm">{qty}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={translate("Increase quantity")}
                            onClick={() => setQtyById((current) => ({ ...current, [item.id]: qty + 1 }))}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="min-h-8 flex-1 gap-1"
                          disabled={item.sellPrice == null || item.sellPrice <= 0}
                          onClick={() => onAddTrim(item, qty)}
                        >
                          <ShoppingCart className="h-3.5 w-3.5" /> {translate("Add to Cart")}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
