import { CustomerSuppliedSwitch } from "./CustomerSuppliedSwitch";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { catalogFaucetBrand, catalogFaucetFinish, type AutoDesignFaucetProduct } from "@/lib/autoDesignFaucet";
import { formatPrice } from "@/lib/pelican";
import { customerFacingBrand, ProductPhotoGrid, ProductPhotoTile } from "./ProductPhotoGrid";

export type FaucetAttributesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentName: string | null;
  faucets: readonly AutoDesignFaucetProduct[];
  loading: boolean;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onRemove: () => void;
  /** "I'm buying my own". Hidden when no handler is given. */
  customerSupplied?: boolean;
  onCustomerSuppliedChange?: (next: boolean) => void;
};

const MAX_VISIBLE = 12;

function priceLine(sellPrice: number | null | undefined): string {
  if (sellPrice === null || sellPrice === undefined) return "Price unavailable";
  return formatPrice(sellPrice);
}

export function FaucetAttributesDialog({
  open,
  onOpenChange,
  currentName,
  faucets,
  loading,
  selectedId,
  onSelect,
  onRemove,
  customerSupplied = false,
  onCustomerSuppliedChange,
}: FaucetAttributesDialogProps) {
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    setShowAll(false);
  }, [open]);
  const visible = showAll ? faucets : faucets.slice(0, MAX_VISIBLE);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-3xl" data-testid="faucet-attributes-dialog">
        <DialogHeader>
          <DialogTitle>Faucet attributes</DialogTitle>
          <DialogDescription>
            Swap this faucet for another from the catalog, including StoneCreek finishes of the same model. Remove takes it off this plan and can be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-1">
          <div className="rounded-lg border bg-muted/25 p-3 text-sm" data-testid="faucet-attributes-current">
            <span className="block text-xs text-muted-foreground">This faucet</span>
            <strong>{currentName?.trim() || "No catalog faucet yet"}</strong>
          </div>
          {onCustomerSuppliedChange && (
            <CustomerSuppliedSwitch value={customerSupplied} onChange={onCustomerSuppliedChange} item="faucet" testId="faucet-customer-supplied" />
          )}
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading the catalog…</p>
          ) : faucets.length === 0 ? (
            <p className="text-sm text-muted-foreground">No faucets in the catalog yet.</p>
          ) : (
            <ProductPhotoGrid testId="faucet-attributes-grid" className="grid-cols-2 sm:grid-cols-3">
              {visible.map((faucet) => {
                const finish = catalogFaucetFinish(faucet);
                const brand = customerFacingBrand(catalogFaucetBrand(faucet));
                return (
                  <ProductPhotoTile
                    key={faucet.id}
                    testId={`faucet-attributes-option-${faucet.id}`}
                    selected={selectedId === faucet.id}
                    onSelect={() => onSelect(faucet.id)}
                    imageUrl={faucet.imageUrl}
                    name={faucet.name}
                    code={faucet.pelicanCode}
                    detail={[brand, finish].filter(Boolean).join(" · ")}
                    price={priceLine(faucet.sellPrice)}
                  />
                );
              })}
            </ProductPhotoGrid>
          )}
          {faucets.length > MAX_VISIBLE && (
            <Button type="button" variant="ghost" size="sm" className="self-start" data-testid="faucet-attributes-show-all" onClick={() => setShowAll((value) => !value)}>
              {showAll ? "Show fewer" : `Show all (${faucets.length})`}
            </Button>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" variant="destructive" data-testid="faucet-attributes-remove" onClick={onRemove}>
            Remove faucet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
