import { CustomerSuppliedSwitch } from "./CustomerSuppliedSwitch";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatPrice } from "@/lib/pelican";
import { formatSinkPickerMeasurement } from "@/lib/sinkPickerMeasurements";
import { ProductPhotoGrid, ProductPhotoTile } from "./ProductPhotoGrid";

export type SinkAttributeOption = {
  id: number;
  name: string;
  pelicanCode?: string | null;
  imageUrl?: string | null;
  sellPrice?: number | null;
  size?: string | null;
};

export type SinkAttributesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentName: string | null;
  sinks: readonly SinkAttributeOption[];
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

export function SinkAttributesDialog({
  open,
  onOpenChange,
  currentName,
  sinks,
  loading,
  selectedId,
  onSelect,
  onRemove,
  customerSupplied = false,
  onCustomerSuppliedChange,
}: SinkAttributesDialogProps) {
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    setShowAll(false);
  }, [open]);
  const visible = showAll ? sinks : sinks.slice(0, MAX_VISIBLE);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-3xl" data-testid="sink-attributes-dialog">
        <DialogHeader>
          <DialogTitle>Sink attributes</DialogTitle>
          <DialogDescription>
            Swap this sink for another model from the same catalog. Remove takes it off this plan and can be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-1">
          <div className="rounded-lg border bg-muted/25 p-3 text-sm" data-testid="sink-attributes-current">
            <span className="block text-xs text-muted-foreground">This sink</span>
            <strong>{currentName?.trim() || "No catalog sink yet"}</strong>
          </div>
          {onCustomerSuppliedChange && (
            <CustomerSuppliedSwitch value={customerSupplied} onChange={onCustomerSuppliedChange} item="sink" testId="sink-customer-supplied" />
          )}
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading the catalog…</p>
          ) : sinks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sinks in the catalog yet.</p>
          ) : (
            <ProductPhotoGrid testId="sink-attributes-grid" className="grid-cols-2 sm:grid-cols-3">
              {visible.map((sink) => {
                const size = formatSinkPickerMeasurement(sink.pelicanCode ?? sink.name);
                return (
                  <ProductPhotoTile
                    key={sink.id}
                    testId={`sink-attributes-option-${sink.id}`}
                    selected={selectedId === sink.id}
                    onSelect={() => onSelect(sink.id)}
                    imageUrl={sink.imageUrl}
                    name={sink.name}
                    code={sink.pelicanCode}
                    measurement={size.primary}
                    price={priceLine(sink.sellPrice)}
                  />
                );
              })}
            </ProductPhotoGrid>
          )}
          {sinks.length > MAX_VISIBLE && (
            <Button type="button" variant="ghost" size="sm" className="self-start" data-testid="sink-attributes-show-all" onClick={() => setShowAll((value) => !value)}>
              {showAll ? "Show fewer" : `Show all (${sinks.length})`}
            </Button>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" variant="destructive" data-testid="sink-attributes-remove" onClick={onRemove}>
            Remove sink
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
