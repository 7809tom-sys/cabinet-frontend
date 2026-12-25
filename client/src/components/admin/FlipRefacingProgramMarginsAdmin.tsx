import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Percent, Save } from "lucide-react";
import { useFlipPhase3PricingApi } from "@/lib/flipPhase3PricingApi";
import {
  DEFAULT_FLIP_PHASE3_PRICING,
  FLIP_DEFAULT_REFACE_SUPPLIER_NAME,
  readFlipPhase3PricingConfig,
  writeFlipPhase3PricingConfig,
  type FlipPhase3PricingConfig,
} from "@/lib/flipPhase3Quote";
import type { FlipRefaceMaterial } from "@shared/flipPricingConfig";

const missingPricingMutation = {
  mutateAsync: async () => {
    throw new Error("no procedure found: flipMyKitchen.updatePricingConfig");
  },
  isPending: false,
};

type RefaceForm = {
  refaceMarginPercent: string;
  refaceSupplierName: string;
};

type MaterialRateForm = {
  id: string;
  name: string;
  doorPerSqFtUsd: string;
  drawerPerSqFtUsd: string;
  endPanelPerSqFtUsd: string;
};

function formFromConfig(config: FlipPhase3PricingConfig): RefaceForm {
  return {
    refaceMarginPercent: String(config.refaceMarginPercent),
    refaceSupplierName: config.refaceSupplierName,
  };
}

function materialFormsFromConfig(config: FlipPhase3PricingConfig): MaterialRateForm[] {
  return config.refaceMaterials.map((material) => ({
    id: material.id,
    name: material.name,
    doorPerSqFtUsd: String(material.doorPerSqFtUsd),
    drawerPerSqFtUsd: String(material.drawerPerSqFtUsd),
    endPanelPerSqFtUsd: String(material.endPanelPerSqFtUsd),
  }));
}

function materialsFromForms(
  forms: readonly MaterialRateForm[],
  current: readonly FlipRefaceMaterial[],
): FlipRefaceMaterial[] {
  return current.map((material) => {
    const form = forms.find((entry) => entry.id === material.id);
    if (!form) return material;
    const door = Number(form.doorPerSqFtUsd);
    const drawer = Number(form.drawerPerSqFtUsd);
    const endPanel = Number(form.endPanelPerSqFtUsd);
    return {
      ...material,
      doorPerSqFtUsd: Number.isFinite(door) && door > 0 ? door : material.doorPerSqFtUsd,
      drawerPerSqFtUsd: Number.isFinite(drawer) && drawer > 0 ? drawer : material.drawerPerSqFtUsd,
      endPanelPerSqFtUsd: Number.isFinite(endPanel) && endPanel > 0 ? endPanel : material.endPanelPerSqFtUsd,
    };
  });
}

export default function FlipRefacingProgramMarginsAdmin() {
  const initial = readFlipPhase3PricingConfig();
  const [form, setForm] = useState<RefaceForm>(() => formFromConfig(initial));
  const [materialForms, setMaterialForms] = useState<MaterialRateForm[]>(() => materialFormsFromConfig(initial));
  const newKitchenMarkupPercent = readFlipPhase3PricingConfig().newKitchenHomeownerMarkupPercent;
  const pricingApi = useFlipPhase3PricingApi();
  const setPricingProcedure =
    pricingApi.updatePricingConfig ?? pricingApi.admin?.setPricingConfig ?? {
      useMutation: () => missingPricingMutation,
    };
  const savePricing = setPricingProcedure.useMutation();

  function persistLocal(patch: Partial<FlipPhase3PricingConfig>) {
    return writeFlipPhase3PricingConfig(patch);
  }

  async function save() {
    const current = readFlipPhase3PricingConfig();
    const next = persistLocal({
      refaceMarginPercent: Number(form.refaceMarginPercent),
      refaceSupplierName: form.refaceSupplierName,
      refaceMaterials: materialsFromForms(materialForms, current.refaceMaterials),
    });
    setForm(formFromConfig(next));
    setMaterialForms(materialFormsFromConfig(next));
    try {
      await savePricing.mutateAsync(next);
      toast.success("Refacing Program margin, supplier, and Innovation (Eagle) rates saved");
    } catch {
      toast.success("Refacing Program margin, supplier, and Innovation (Eagle) rates saved on this device");
    }
  }

  return (
    <Card data-testid="admin-reface-program-margins">
      <CardHeader>
        <CardTitle>Refacing Program (Flip My Kitchen)</CardTitle>
        <CardDescription>
          Reface estimates use this gross margin and supplier. The {DEFAULT_FLIP_PHASE3_PRICING.newKitchenHomeownerMarkupPercent}%
          Homeowner markup applies only to New Kitchen RTA cabinets.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="admin-reface-margin" className="text-xs uppercase tracking-wide text-muted-foreground">
              Reface Margin (%)
            </Label>
            <div className="relative mt-1 max-w-[180px]">
              <Input
                id="admin-reface-margin"
                type="number"
                min={0}
                max={80}
                step={0.5}
                value={form.refaceMarginPercent}
                data-testid="admin-reface-margin-input"
                onChange={(event) => {
                  const refaceMarginPercent = event.target.value;
                  setForm({ ...form, refaceMarginPercent });
                  if (refaceMarginPercent.trim() !== "" && Number.isFinite(Number(refaceMarginPercent))) {
                    persistLocal({ refaceMarginPercent: Number(refaceMarginPercent) });
                  }
                }}
              />
              <Percent className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Default 20%. This is Tom&apos;s Reface margin, not the New Kitchen markup.</p>
          </div>
          <div>
            <Label htmlFor="admin-reface-supplier" className="text-xs uppercase tracking-wide text-muted-foreground">
              Reface Supplier Name
            </Label>
            <Input
              id="admin-reface-supplier"
              className="mt-1"
              value={form.refaceSupplierName}
              placeholder={FLIP_DEFAULT_REFACE_SUPPLIER_NAME}
              data-testid="admin-reface-supplier-input"
              onChange={(event) => {
                const refaceSupplierName = event.target.value;
                setForm({ ...form, refaceSupplierName });
                if (refaceSupplierName.trim()) persistLocal({ refaceSupplierName });
              }}
            />
            <p className="mt-1 text-xs text-muted-foreground">Default {FLIP_DEFAULT_REFACE_SUPPLIER_NAME}. Admin can edit this name.</p>
          </div>
        </div>

        <div className="space-y-2" data-testid="admin-reface-material-rates">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Innovation (Eagle) door materials
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Rates are editable planning benchmarks (1 sq ft min per piece) until Brad&apos;s official price sheet is entered.
            </p>
          </div>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full min-w-[36rem] text-left text-xs">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-2 py-2 font-semibold">Species</th>
                  <th className="px-2 py-2 font-semibold">Door $/sq ft</th>
                  <th className="px-2 py-2 font-semibold">Drawer $/sq ft</th>
                  <th className="px-2 py-2 font-semibold">End Panel $/sq ft</th>
                </tr>
              </thead>
              <tbody>
                {materialForms.map((row) => (
                  <tr key={row.id} className="border-t">
                    <td className="px-2 py-2 font-medium">{row.name}</td>
                    <td className="px-2 py-2">
                      <Input
                        type="number"
                        min={0.01}
                        step={0.01}
                        className="h-8"
                        value={row.doorPerSqFtUsd}
                        data-testid={`admin-reface-door-rate-${row.id}`}
                        onChange={(event) => {
                          const doorPerSqFtUsd = event.target.value;
                          setMaterialForms((current) =>
                            current.map((entry) => (entry.id === row.id ? { ...entry, doorPerSqFtUsd } : entry)),
                          );
                        }}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        type="number"
                        min={0.01}
                        step={0.01}
                        className="h-8"
                        value={row.drawerPerSqFtUsd}
                        data-testid={`admin-reface-drawer-rate-${row.id}`}
                        onChange={(event) => {
                          const drawerPerSqFtUsd = event.target.value;
                          setMaterialForms((current) =>
                            current.map((entry) => (entry.id === row.id ? { ...entry, drawerPerSqFtUsd } : entry)),
                          );
                        }}
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        type="number"
                        min={0.01}
                        step={0.01}
                        className="h-8"
                        value={row.endPanelPerSqFtUsd}
                        data-testid={`admin-reface-end-panel-rate-${row.id}`}
                        onChange={(event) => {
                          const endPanelPerSqFtUsd = event.target.value;
                          setMaterialForms((current) =>
                            current.map((entry) => (entry.id === row.id ? { ...entry, endPanelPerSqFtUsd } : entry)),
                          );
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted-foreground">{materialForms.length} Innovation (Eagle) species loaded.</p>
        </div>

        <div className="rounded-lg border border-border bg-muted/30 p-4" data-testid="admin-new-kitchen-rta-markup">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            New Kitchen RTA Homeowner Markup (%)
          </div>
          <div className="mt-1 text-lg font-bold">{newKitchenMarkupPercent}%</div>
          <p className="mt-1 text-xs text-muted-foreground">
            New Kitchen RTA only. This 55% markup is not applied to Reface estimates.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => void save()}
          disabled={savePricing.isPending}
          className="gap-2"
          data-testid="admin-reface-program-save"
        >
          <Save className="h-4 w-4" />
          {savePricing.isPending ? "Saving…" : "Save Refacing Program"}
        </Button>
      </CardContent>
    </Card>
  );
}
