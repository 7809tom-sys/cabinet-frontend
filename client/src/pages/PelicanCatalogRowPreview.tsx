import { useEffect } from "react";
import { PelicanCatalogTableRow } from "@/components/admin/PelicanCatalogTableRow";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const previewItem = {
  id: 1066,
  name: "PL-VS1513 18 Gauge Stainless Steel Single Bowl Undermount Kitchen Sink",
  pelicanCode: "PL-VS1513 18g",
  description: "PL-VS1513 18 Gauge Stainless Steel Single Bowl Undermount Kitchen Sink 15'' x 12 3/4''",
  category: "Sinks & Faucets",
  subCategory: "Sinks",
  imageUrl: "/manus-storage/pelican/1066_91aada68.png",
  yourCost: "48.60",
  listPrice: "48.60",
  sellPrice: 104.49,
  markupBps: 11500,
  isActive: true,
  showInCatalog: true,
  showInDesigner: true,
  isPopular: false,
};

/** Dev-only picture of one Pelican Catalog row with its inline editor open. */
export default function PelicanCatalogRowPreview() {
  useEffect(() => {
    const setValue = (selector: string, value: string) => {
      const input = document.querySelector(selector) as HTMLInputElement | null;
      if (!input) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    };
    setValue('input[aria-label^="Verified cost"]', "49.00");
    setValue("#bw-1066", "13");
  }, []);
  return (
    <div className="mx-auto max-w-[1280px] p-6 [&_table]:w-full [&_thead]:hidden [&_tr]:grid [&_tr]:grid-cols-2 [&_tr]:gap-4 [&_td]:block [&_td]:align-top">
      <Card>
        <CardHeader>
          <CardTitle>Pelican Catalog</CardTitle>
          <CardDescription>
            Manage which Pelican items are active, shown in the catalog and designer, and flagged as featured. Sell prices come from the per-category markups on the Pricing &amp; Margins tab.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Item</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Verified Source Price</TableHead>
                <TableHead>Sell</TableHead>
                <TableHead>Active</TableHead>
                <TableHead>Catalog</TableHead>
                <TableHead>Designer</TableHead>
                <TableHead>Readiness</TableHead>
                <TableHead>Featured</TableHead>
                <TableHead>Sq ft/Box</TableHead>
                <TableHead>Unsupported overhang (in.)</TableHead>
                <TableHead>3D Material Swatch</TableHead>
                <TableHead>Measurements and save</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <PelicanCatalogTableRow
                item={previewItem}
                readiness={{ evidenceComplete: false, role: "sink", blockers: ["Measured technical fixture profile required"] }}
                saving={false}
                onSave={async () => {}}
                onDirtyChange={() => {}}
                onVisibility={() => {}}
                onPopular={() => {}}
                onCoverage={() => {}}
                onOverhang={() => {}}
                onMaterialImage={() => {}}
              />
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
