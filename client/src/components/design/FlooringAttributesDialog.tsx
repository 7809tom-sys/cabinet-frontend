import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FLOORING_MATERIALS } from "@/lib/design";
import { formatPrice } from "@/lib/pelican";
import { ProductPhotoGrid, ProductPhotoTile } from "./ProductPhotoGrid";

export type FlooringCatalogOption = {
  id: number;
  name: string;
  pelicanCode?: string | null;
  slug?: string | null;
  category?: string | null;
  subCategory?: string | null;
  imageUrl?: string | null;
  materialImageUrl?: string | null;
  sellPrice?: number | null;
  size?: string | null;
  description?: string | null;
  coverageSqFt?: number | null;
};

export type FlooringAttributesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Priced catalog product currently on this plan, when one is chosen. */
  materialName: string | null;
  /** Built-in plan finish. Null means the default floor. */
  finishId: string | null;
  catalog: readonly FlooringCatalogOption[];
  catalogLoading: boolean;
  selectedCatalogId: number | null;
  onSelectFinish: (id: string) => void;
  onSelectCatalog: (option: FlooringCatalogOption) => void;
  onBrowseCatalog: () => void;
  onRemove: () => void;
  canRemove: boolean;
};

const FINISHES = FLOORING_MATERIALS.filter((material) => material.id !== "none");

function priceLine(sellPrice: number | null | undefined): string {
  if (sellPrice === null || sellPrice === undefined) return "Price unavailable";
  return formatPrice(sellPrice);
}

export function FlooringAttributesDialog({
  open,
  onOpenChange,
  materialName,
  finishId,
  catalog,
  catalogLoading,
  selectedCatalogId,
  onSelectFinish,
  onSelectCatalog,
  onBrowseCatalog,
  onRemove,
  canRemove,
}: FlooringAttributesDialogProps) {
  const finishName = FINISHES.find((material) => material.id === finishId)?.name ?? "Default floor";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-3xl" data-testid="flooring-attributes-dialog">
        <DialogHeader>
          <DialogTitle>Flooring attributes</DialogTitle>
          <DialogDescription>
            Change the flooring material or finish on this plan, or remove it and return to the default floor.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-1">
          <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/25 p-3 text-sm" data-testid="flooring-attributes-current">
            <div>
              <span className="block text-xs text-muted-foreground">Material</span>
              <strong>{materialName?.trim() || "No catalog flooring yet"}</strong>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">Plan finish</span>
              <strong>{finishName}</strong>
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-sm font-medium">Finish</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Flooring finish">
              {FINISHES.map((material) => (
                <Button
                  key={material.id}
                  type="button"
                  size="sm"
                  variant={finishId === material.id ? "default" : "outline"}
                  aria-pressed={finishId === material.id}
                  data-testid={`flooring-attributes-finish-${material.id}`}
                  onClick={() => onSelectFinish(material.id)}
                >
                  {material.name}
                </Button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">The finish updates the floor plan pattern. A catalog material below also updates the 3D floor and the estimate.</p>
          </div>
          <div>
            <div className="mb-1.5 text-sm font-medium">Flooring catalog</div>
            {catalogLoading ? (
              <p className="text-sm text-muted-foreground">Loading the catalog…</p>
            ) : catalog.length === 0 ? (
              <p className="text-sm text-muted-foreground">No flooring in the catalog yet. Browse the full catalog to choose one.</p>
            ) : (
              <ProductPhotoGrid testId="flooring-attributes-grid" className="grid-cols-2 sm:grid-cols-3">
                {catalog.map((option) => (
                  <ProductPhotoTile
                    key={option.id}
                    testId={`flooring-attributes-option-${option.id}`}
                    selected={selectedCatalogId === option.id}
                    onSelect={() => onSelectCatalog(option)}
                    imageUrl={option.imageUrl}
                    name={option.name}
                    code={option.pelicanCode}
                    measurement={option.size ?? undefined}
                    price={priceLine(option.sellPrice)}
                  />
                ))}
              </ProductPhotoGrid>
            )}
            <Button type="button" variant="outline" className="mt-2" data-testid="flooring-attributes-browse" onClick={onBrowseCatalog}>
              Browse flooring catalog
            </Button>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" variant="destructive" data-testid="flooring-attributes-remove" onClick={onRemove} disabled={!canRemove}>
            Remove flooring
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
