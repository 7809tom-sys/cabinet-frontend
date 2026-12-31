import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  PackageOpen, Trash2, LayoutGrid, DollarSign, ExternalLink, Eye, EyeOff, MapPin,
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAdminCopy } from "@/hooks/useAdminCopy";


export default function BundleDealsAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const bundles = trpc.priceShop.listBundleDeals.useQuery();
  const toggleMut = trpc.priceShop.toggleBundlePublished.useMutation({
    onSuccess: () => { utils.priceShop.listBundleDeals.invalidate(); },
    onError: (e) => toast.error(e.message),
  });
  const deleteMut = trpc.priceShop.deleteBundleDeal.useMutation({
    onSuccess: () => {
      utils.priceShop.listBundleDeals.invalidate();
      toast.success(tx("Kitchen Package deleted"));
    },
    onError: (e) => toast.error(e.message),
  });

  const [deleteId, setDeleteId] = useState<number | null>(null);

  if (bundles.isLoading) {
    return (
      <div className="p-6 text-center text-muted-foreground">
        <PackageOpen className="h-8 w-8 mx-auto mb-2 animate-pulse opacity-40" />
        {tx("Loading kitchen packages…")}
      </div>
    );
  }

  if (!bundles.data || bundles.data.length === 0) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        <PackageOpen className="h-12 w-12 mx-auto mb-3 opacity-20" />
        <h3 className="font-semibold text-foreground mb-1">{tx("No Kitchen Packages Yet")}</h3>
        <p className="text-sm max-w-sm mx-auto">
          {tx("Open the 3D Designer, create a kitchen layout, then use the More ▾ menu → \"Save as Kitchen Package\" to create your first package.")}
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm text-muted-foreground">{bundles.data.length} {tx("kitchen package")}{bundles.data.length !== 1 ? tx("s") : ""} {tx("total")}</p>
        <a href="/bundles" target="_blank" rel="noopener noreferrer">
          <Button variant="outline" size="sm" className="gap-1.5 text-xs">
            <ExternalLink className="h-3 w-3" /> {tx("View Storefront")}
          </Button>
        </a>
      </div>

      {bundles.data.map((bundle) => (
        <div
          key={bundle.id}
          className={`rounded-lg border p-4 flex gap-3 items-start transition-colors ${
            bundle.isPublished ? "border-border bg-card" : "border-dashed border-muted-foreground/30 bg-muted/20"
          }`}
        >
          {/* Hero image or icon */}
          <div className="shrink-0 w-20 h-20 rounded-md overflow-hidden bg-muted flex items-center justify-center">
            {bundle.floorPlanImageUrl ? (
              <img src={bundle.floorPlanImageUrl} alt={bundle.name} className="w-full h-full object-contain bg-white p-1" />
            ) : bundle.heroImageUrl ? (
              <img src={bundle.heroImageUrl} alt={bundle.name} className="w-full h-full object-cover" />
            ) : (
              <div className="flex flex-col items-center gap-1">
                <MapPin className="h-5 w-5 text-muted-foreground/40" />
                <span className="text-[9px] text-muted-foreground/40">
                  {bundle.roomWidthInches && bundle.roomDepthInches
                    ? tx("{0}' × {1}'", { "0": Math.round(bundle.roomWidthInches / 12), "1": Math.round(bundle.roomDepthInches / 12) })
                    : tx("No plan")}
                </span>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-2 flex-wrap">
              <span className="font-semibold text-sm text-foreground leading-tight">{bundle.name}</span>
              <Badge
                variant={bundle.isPublished ? "default" : "secondary"}
                className={`text-[10px] shrink-0 ${bundle.isPublished ? "bg-green-600 text-white" : ""}`}
              >
                {bundle.isPublished ? <><Eye className="h-2.5 w-2.5 mr-1" />{tx("Published")}</> : <><EyeOff className="h-2.5 w-2.5 mr-1" />{tx("Unpublished")}</>}
              </Badge>
            </div>
            {bundle.description && (
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{bundle.description}</p>
            )}
            <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground flex-wrap">
              {bundle.styleName && <span>{bundle.styleName}</span>}
              {bundle.cabinetCount > 0 && (
                <span className="flex items-center gap-1">
                  <LayoutGrid className="h-3 w-3" />{bundle.cabinetCount} {tx("cabinets")}
                </span>
              )}
              {bundle.homeownerPrice && (
                <span className="flex items-center gap-1 text-[#d4a75a] font-semibold">
                  <DollarSign className="h-3 w-3" />
                  {parseFloat(bundle.homeownerPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              )}
              <span className="text-muted-foreground/50">
                {new Date(bundle.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col items-end gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground">{bundle.isPublished ? tx("Live") : tx("Hidden")}</span>
              <Switch
                checked={bundle.isPublished}
                onCheckedChange={(checked) => {
                  toggleMut.mutate({ id: bundle.id, published: checked });
                  toast.info(checked ? `"${bundle.name}" published` : `"${bundle.name}" unpublished`);
                }}
                disabled={toggleMut.isPending}
              />
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => setDeleteId(bundle.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ))}

      {/* Delete confirmation */}
      <AlertDialog open={deleteId !== null} onOpenChange={(o) => { if (!o) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tx("Delete Kitchen Package?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {tx("This will permanently remove the kitchen package from the storefront. This action cannot be undone.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tx("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-white"
              onClick={() => {
                if (deleteId !== null) deleteMut.mutate({ id: deleteId });
                setDeleteId(null);
              }}
            >
              {tx("Delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
