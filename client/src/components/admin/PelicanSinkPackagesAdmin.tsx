/**
 * Admin list for Pelican sink + bottom-grid add-on packages.
 *
 * One row per package. The package price is never stored: it is derived on every
 * read as the sum of the sink's and the grid's own sell prices, so this table
 * can only ever show the same number the Designer and cart will charge.
 *
 * "Rebuild from catalog" re-discovers membership from the shipped naming rule
 * (the grid's name is the sink model; shared grids name every model) and never
 * reactivates a package an admin turned off.
 */
import { useState } from "react";
import { toast } from "sonner";
import { pelicanSinkPackageApi } from "@/lib/pelicanSinkPackageApi";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function money(value: number | null | undefined): string {
  return value == null ? "—" : `$${value.toFixed(2)}`;
}

export default function PelicanSinkPackagesAdmin() {
  const { tx } = useAdminCopy();
  const api = pelicanSinkPackageApi();
  const utils = api.useUtils();
  const [activeOnly, setActiveOnly] = useState(false);
  const { data, isLoading, error } = api.pelican.listSinkGridPackages.useQuery({ activeOnly });
  const rebuild = api.pelican.rebuildSinkGridPackages.useMutation({
    onSuccess: (result) => {
      toast.success(tx("Rebuilt: {0} package{1} saved, {2} sink{3} without a grid.", { "0": result.saved, "1": result.saved === 1 ? "" : "s", "2": result.unpaired.length, "3": result.unpaired.length === 1 ? "" : "s" }));
      void utils.pelican.listSinkGridPackages.invalidate();
    },
    onError: (mutationError) => toast.error(mutationError.message || "Could not rebuild packages."),
  });
  const setActive = api.pelican.setSinkGridPackageActive.useMutation({
    onSuccess: () => void utils.pelican.listSinkGridPackages.invalidate(),
    onError: (mutationError) => toast.error(mutationError.message || "Could not change the package."),
  });

  const packages = data?.packages ?? [];
  const unpaired = data?.unpaired ?? [];
  const ready = packages.filter((pkg) => pkg.readyToSell).length;
  const blocked = packages.length - ready;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <div>
          <CardTitle>{tx("Sink + bottom grid packages")}</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {tx("The sink and the grid that names its model are sold as one add-on. Package sell = the sum of the two\n            members' own sell prices; the price is derived on every read and never stored.")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={activeOnly} onCheckedChange={setActiveOnly} aria-label={tx("Show active packages only")} />
            {tx("Active only")}
          </label>
          <Button onClick={() => rebuild.mutate()} disabled={rebuild.isPending}>
            {rebuild.isPending ? tx("Rebuilding…") : tx("Rebuild from catalog")}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">{packages.length} {tx("packages")}</Badge>
          <Badge variant="outline">{ready} {tx("ready to sell")}</Badge>
          {blocked > 0 && <Badge variant="destructive">{blocked} {tx("blocked")}</Badge>}
          <Badge variant={unpaired.length > 0 ? "destructive" : "outline"}>{unpaired.length} {tx("sinks without a grid")}</Badge>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><Spinner /> {tx("Loading packages…")}</div>
        ) : error ? (
          <p className="py-6 text-sm text-destructive">{error.message}</p>
        ) : packages.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            {tx("No packages stored yet. Choose")} <strong>{tx("Rebuild from catalog")}</strong> {tx("to pair every sink with the bottom\n            grid that names its model.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Package (sink)")}</TableHead>
                  <TableHead>{tx("Bottom grid")}</TableHead>
                  <TableHead>{tx("Sink cost")}</TableHead>
                  <TableHead>{tx("Grid cost")}</TableHead>
                  <TableHead>{tx("Package cost")}</TableHead>
                  <TableHead>{tx("Package sell")}</TableHead>
                  <TableHead>{tx("Shipping")}</TableHead>
                  <TableHead className="text-right">{tx("Active")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {packages.map((pkg) => (
                  <TableRow key={pkg.id}>
                    <TableCell>
                      <div className="font-mono text-xs font-semibold">{pkg.packageCode}</div>
                      <div className="text-xs text-muted-foreground">{pkg.sink.name}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-mono text-xs">{pkg.grid.code}</div>
                      <div className="text-xs text-muted-foreground">{pkg.grid.subCategory ?? pkg.grid.category}</div>
                    </TableCell>
                    <TableCell className="text-xs">{money(pkg.sink.cost)}</TableCell>
                    <TableCell className="text-xs">{money(pkg.grid.cost)}</TableCell>
                    <TableCell className="text-xs">{money(pkg.packageCost)}</TableCell>
                    <TableCell className="text-sm font-semibold">{money(pkg.packageSellPrice)}</TableCell>
                    <TableCell>
                      {pkg.readyToSell ? (
                        <Badge variant="secondary">{tx("Ready")}</Badge>
                      ) : (
                        <Badge variant="destructive" title={pkg.blockedReason ?? undefined}>
                          {pkg.grid.shippingReady === false ? tx("No grid freight profile") : tx("Blocked")}
                        </Badge>
                      )}
                      {!pkg.readyToSell && pkg.blockedReason && (
                        <div className="mt-1 max-w-[240px] text-[11px] leading-snug text-muted-foreground">{pkg.blockedReason}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Switch
                        checked={pkg.isActive}
                        disabled={setActive.isPending}
                        onCheckedChange={(checked) => setActive.mutate({ sinkCode: pkg.packageCode, isActive: checked })}
                        aria-label={tx("Turn {0} package {1}", { "0": pkg.packageCode, "1": pkg.isActive ? "off" : "on" })}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {unpaired.length > 0 && (
          <details className="rounded-lg border border-border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              {tx("Sinks with no bottom grid (")}{unpaired.length})
            </summary>
            <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
              {unpaired.map((entry) => (
                <li key={entry.sinkCode} className="font-mono">{entry.sinkCode}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              {tx("These need a Pelican catalog row named after the sink model before a package can exist.")}
            </p>
          </details>
        )}
      </CardContent>
    </Card>
  );
}
