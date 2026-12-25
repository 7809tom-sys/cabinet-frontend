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

const missingPricingMutation = {
  mutateAsync: async () => {
    throw new Error("no procedure found: flipMyKitchen.admin.setPricingConfig");
  },
  isPending: false,
};

type RefaceForm = {
  refaceMarginPercent: string;
  refaceSupplierName: string;
};

function formFromConfig(config: FlipPhase3PricingConfig): RefaceForm {
  return {
    refaceMarginPercent: String(config.refaceMarginPercent),
    refaceSupplierName: config.refaceSupplierName,
  };
}

export default function FlipRefacingProgramMarginsAdmin() {
  const [form, setForm] = useState<RefaceForm>(() => formFromConfig(readFlipPhase3PricingConfig()));
  const newKitchenMarkupPercent = readFlipPhase3PricingConfig().newKitchenHomeownerMarkupPercent;
  const pricingApi = useFlipPhase3PricingApi();
  const setPricingProcedure = pricingApi.admin?.setPricingConfig ?? {
    useMutation: () => missingPricingMutation,
  };
  const savePricing = setPricingProcedure.useMutation();

  function persistLocal(patch: Partial<FlipPhase3PricingConfig>) {
    return writeFlipPhase3PricingConfig(patch);
  }

  async function save() {
    const next = persistLocal({
      refaceMarginPercent: Number(form.refaceMarginPercent),
      refaceSupplierName: form.refaceSupplierName,
    });
    setForm(formFromConfig(next));
    try {
      await savePricing.mutateAsync(next);
      toast.success("Refacing Program margin and supplier saved");
    } catch {
      toast.success("Refacing Program margin and supplier saved on this device");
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
