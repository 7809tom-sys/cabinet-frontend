/**
 * The Auto-Design tall-cabinet pop-up.
 *
 * Tall oven / pantry cabinets are real boxes. Auto-Design never drops one into
 * a run unasked. Add records the pick and closes this pop-up so the
 * questionnaire can continue. Opened on its own, Add places the box and closes.
 * Roll-out trays, valances, moldings and panels are not tall boxes and never
 * appear here.
 */
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  groupTallProducts,
  type AutoDesignTallProduct,
} from "@/lib/autoDesignTallCabinets";

type Props = {
  open: boolean;
  products: readonly AutoDesignTallProduct[];
  /** Tall boxes already picked in this build. */
  picked: readonly AutoDesignTallProduct[];
  onCancel: () => void;
  onAdd: (product: AutoDesignTallProduct) => void;
  onRemove: (productId: number) => void;
  onDone: () => void;
};

export function AutoDesignTallDialog({ open, products, picked, onCancel, onAdd, onRemove, onDone }: Props) {
  const [kind, setKind] = useState<string>("all");
  const groups = useMemo(() => groupTallProducts(products), [products]);
  const visibleGroups = kind === "all" ? groups : groups.filter((group) => group.kind === kind);
  const pickedIds = new Set(picked.map((product) => product.id));

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onCancel(); }}>
      <DialogContent
        className="flex max-h-[min(92dvh,900px)] w-full max-w-[min(640px,calc(100%-1.5rem))] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(640px,calc(100%-1.5rem))]"
        data-testid="auto-design-tall-dialog"
      >
        <DialogHeader className="shrink-0 gap-0.5 border-b px-4 py-2.5 pr-10 text-left">
          <DialogTitle className="font-serif text-base leading-5">Add a tall oven or pantry cabinet</DialogTitle>
          <DialogDescription className="text-xs leading-4">
            Pick a tall cabinet. It's placed in the first free span.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-2.5">
          {groups.length === 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-950" data-testid="auto-design-tall-empty">
              This line's catalog has no source-priced tall oven or pantry cabinet, so none can be placed.
            </p>
          )}
          {groups.length > 1 && (
            <div className="flex flex-wrap gap-1" data-testid="auto-design-tall-kinds">
              <Button type="button" size="sm" variant={kind === "all" ? "default" : "outline"} data-testid="auto-design-tall-kind-all" onClick={() => setKind("all")}>
                All
              </Button>
              {groups.map((group) => (
                <Button
                  key={group.kind}
                  type="button"
                  size="sm"
                  variant={kind === group.kind ? "default" : "outline"}
                  data-testid={`auto-design-tall-kind-${group.kind}`}
                  onClick={() => setKind(group.kind)}
                >
                  {group.label}
                </Button>
              ))}
            </div>
          )}
          {visibleGroups.map((group) => (
            <section key={group.kind} className="grid gap-1.5" data-testid={`auto-design-tall-group-${group.kind}`}>
              <h3 className="text-xs font-semibold">{group.label}</h3>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {group.products.map((product) => {
                  const isPicked = pickedIds.has(product.id);
                  return (
                    <div
                      key={product.id}
                      className={`flex items-start justify-between gap-2 rounded-md border px-2 py-1.5 ${isPicked ? "border-[#1a2744] bg-slate-50" : "border-border"}`}
                      data-testid={`auto-design-tall-option-${product.id}`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold leading-snug">{product.masterCode}</p>
                        <p className="text-xs text-muted-foreground">{`${product.widthIn}″ W × ${product.heightIn}″ H × ${product.depthIn}″ D`}</p>
                        <p className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{product.description}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={isPicked ? "outline" : "default"}
                        className="h-7 shrink-0 px-2.5"
                        data-testid={`auto-design-tall-${isPicked ? "remove" : "add"}-${product.id}`}
                        onClick={() => {
                          if (isPicked) {
                            onRemove(product.id);
                            return;
                          }
                          onAdd(product);
                          onDone();
                        }}
                      >
                        {isPicked ? "Remove" : "Add"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
          {picked.length > 0 && (
            <p className="text-xs text-muted-foreground" data-testid="auto-design-tall-picked">
              Picked: {picked.map((product) => product.masterCode).join(", ")}.
            </p>
          )}
        </div>
        <DialogFooter className="shrink-0 gap-2 border-t px-3 py-2 sm:justify-between">
          <Button type="button" variant="outline" size="sm" data-testid="auto-design-tall-cancel" onClick={onCancel}>No tall cabinet</Button>
          <Button type="button" size="sm" data-testid="auto-design-tall-done" onClick={onDone}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
