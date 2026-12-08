import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPrice } from "@/lib/pelican";
import {
  catalogFaucetFinish,
  groupFaucetsByBrand,
  type AutoDesignFaucetProduct,
} from "@/lib/autoDesignFaucet";
import { customerFacingBrand, ProductPhotoGrid, ProductPhotoTile } from "./ProductPhotoGrid";

type Props = {
  open: boolean;
  sinkLabel: string;
  sinkCount: number;
  products: readonly AutoDesignFaucetProduct[];
  loading: boolean;
  catalogUnavailable: boolean;
  /** The faucet the customer picked in the designer-open pop-up (rule 1); offered first. */
  preferredProductId?: number | null;
  onKeepDefault: () => void;
  onChoose: (product: AutoDesignFaucetProduct, applyToAll: boolean) => void;
};

export function AutoDesignFaucetDialog({
  open,
  sinkLabel,
  sinkCount,
  products,
  loading,
  catalogUnavailable,
  preferredProductId,
  onKeepDefault,
  onChoose,
}: Props) {
  const [brand, setBrand] = useState("All");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [applyToAll, setApplyToAll] = useState(false);
  useEffect(() => {
    setApplyToAll(false);
    setSelectedId(null);
  }, [open, sinkLabel]);
  useEffect(() => {
    if (!open || preferredProductId == null) return;
    if (products.some((product) => product.id === preferredProductId)) {
      setSelectedId(preferredProductId);
    }
  }, [open, sinkLabel, preferredProductId, products]);
  const groups = useMemo(() => groupFaucetsByBrand(products), [products]);
  const brands = groups.map((group) => group.brand);
  const visible = brand === "All" ? groups : groups.filter((group) => group.brand === brand);

  // The faucet question is the last step before the design is uncovered.
  // A tap applies that faucet (and closes, or advances when more sinks are queued).
  // It does not wait for a second "Use this faucet" click.
  const chooseFaucet = (product: AutoDesignFaucetProduct) => {
    setSelectedId(product.id);
    onChoose(product, sinkCount > 1 && applyToAll);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onKeepDefault(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" data-testid="auto-design-faucet-dialog">
        <DialogHeader>
          <DialogTitle>Choose a faucet</DialogTitle>
          <DialogDescription>
            {sinkCount > 1
              ? `Auto-Design placed a faucet on the countertop behind ${sinkLabel}. Tap a faucet photo to use it. Check “every sink” first if the other sinks should match. Keep the default to leave the one already placed.`
              : `Auto-Design placed a faucet on the countertop behind ${sinkLabel}, centered on the sink. Tap a faucet photo to use it. This is the last choice, so the window closes and the design is shown. Keep the default if you want the one already placed.`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          {brands.length > 1 && (
            <div className="flex flex-wrap gap-1.5" data-testid="auto-design-faucet-brands">
              {["All", ...brands].map((name) => (
                <Button
                  key={name}
                  type="button"
                  size="sm"
                  variant={brand === name ? "default" : "outline"}
                  data-testid={`auto-design-faucet-brand-${name}`}
                  onClick={() => setBrand(name)}
                >
                  {name === "All" ? name : customerFacingBrand(name)}
                </Button>
              ))}
            </div>
          )}
          {loading && <p className="text-sm text-muted-foreground" data-testid="auto-design-faucet-loading">Loading faucets from the catalog…</p>}
          {!loading && catalogUnavailable && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" data-testid="auto-design-faucet-unavailable">
              The faucet catalog did not return any products. Keep the default to leave the deck-mounted faucet in place without a priced catalog selection.
            </p>
          )}
          {!loading && !catalogUnavailable && visible.length === 0 && (
            <p className="text-sm text-muted-foreground" data-testid="auto-design-faucet-empty">No deck-mounted faucets were returned for this brand.</p>
          )}
          {visible.map((group) => (
            <section key={group.brand} data-testid={`auto-design-faucet-group-${group.brand}`} className="grid gap-2">
              <h3 className="text-sm font-semibold">{customerFacingBrand(group.brand)}</h3>
              <ProductPhotoGrid testId={`auto-design-faucet-grid-${group.brand}`} className="grid-cols-2 sm:grid-cols-3">
                {group.products.map((product) => (
                  <ProductPhotoTile
                    key={product.id}
                    testId={`auto-design-faucet-option-${product.id}`}
                    selected={product.id === selectedId}
                    onSelect={() => chooseFaucet(product)}
                    imageUrl={product.imageUrl}
                    name={product.name}
                    code={product.pelicanCode}
                    detail={catalogFaucetFinish(product)}
                    price={product.sellPrice != null ? formatPrice(product.sellPrice) : "Price unavailable"}
                  />
                ))}
              </ProductPhotoGrid>
            </section>
          ))}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="outline" data-testid="auto-design-faucet-keep" onClick={onKeepDefault}>Keep default</Button>
          {sinkCount > 1 && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                data-testid="auto-design-faucet-apply-all"
                checked={applyToAll}
                onChange={(event) => setApplyToAll(event.target.checked)}
              />
              Use the faucet I tap on every sink
            </label>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
