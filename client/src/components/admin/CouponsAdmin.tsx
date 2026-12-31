import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { FlaskConical, Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { useAdminCopy } from "@/hooks/useAdminCopy";


type CouponRow = {
  id: number;
  code: string;
  label: string | null;
  discountType: "percent" | "fixed_amount";
  discountBps: number;
  discountCents: number;
  minSubtotalCents: number;
  maxUses: number | null;
  timesUsed: number;
  startsAt: string | Date | null;
  endsAt: string | Date | null;
  active: boolean;
  affiliateId: number | null;
  status: "active" | "scheduled" | "expired" | "inactive" | "exhausted";
  valueLabel: string;
};

type StoreOption = { id: number; storeName: string; slug: string; status: string };

type CouponForm = {
  code: string;
  label: string;
  discountType: "percent" | "fixed_amount";
  percentOff: string;
  amountOff: string;
  minSubtotal: string;
  maxUses: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
  affiliateId: string;
};

const EMPTY_FORM: CouponForm = {
  code: "",
  label: "",
  discountType: "percent",
  percentOff: "10",
  amountOff: "25",
  minSubtotal: "0",
  maxUses: "",
  startsAt: "",
  endsAt: "",
  active: true,
  affiliateId: "all",
};

function moneyFromCents(cents: number): string {
  return (Math.max(0, cents) / 100).toFixed(2);
}

function dollarsToCents(value: string): number | null {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * 100);
}

function dateInput(value: string | Date | null): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function statusVariant(status: CouponRow["status"]): "default" | "secondary" | "destructive" | "outline" {
  if (status === "active") return "default";
  if (status === "scheduled") return "secondary";
  if (status === "expired" || status === "inactive") return "outline";
  return "destructive";
}

function formFromRow(row: CouponRow): CouponForm {
  return {
    code: row.code,
    label: row.label ?? "",
    discountType: row.discountType,
    percentOff: row.discountType === "percent" ? String(row.discountBps / 100) : "10",
    amountOff: row.discountType === "fixed_amount" ? moneyFromCents(row.discountCents) : "25",
    minSubtotal: moneyFromCents(row.minSubtotalCents),
    maxUses: row.maxUses == null ? "" : String(row.maxUses),
    startsAt: dateInput(row.startsAt),
    endsAt: dateInput(row.endsAt),
    active: row.active,
    affiliateId: row.affiliateId == null ? "all" : String(row.affiliateId),
  };
}

function CouponDialog({
  open,
  onClose,
  initial,
  stores,
}: {
  open: boolean;
  onClose: () => void;
  initial: CouponRow | null;
  stores: StoreOption[];
}) {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const [form, setForm] = useState<CouponForm>(initial ? formFromRow(initial) : EMPTY_FORM);
  const createCoupon = trpc.coupons.adminCreate.useMutation({
    onSuccess: () => {
      void utils.coupons.adminList.invalidate();
      toast.success(tx("Coupon created"));
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });
  const updateCoupon = trpc.coupons.adminUpdate.useMutation({
    onSuccess: () => {
      void utils.coupons.adminList.invalidate();
      toast.success(tx("Coupon updated"));
      onClose();
    },
    onError: (error) => toast.error(error.message),
  });

  const set = <K extends keyof CouponForm>(key: K, value: CouponForm[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const busy = createCoupon.isPending || updateCoupon.isPending;

  const save = () => {
    const code = form.code.trim();
    if (!code) {
      toast.error(tx("Enter a coupon code."));
      return;
    }
    const minSubtotalCents = dollarsToCents(form.minSubtotal);
    if (minSubtotalCents == null) {
      toast.error(tx("Enter a valid minimum merchandise amount."));
      return;
    }
    let maxUses: number | null = null;
    if (form.maxUses.trim()) {
      const parsed = Number(form.maxUses);
      if (!Number.isInteger(parsed) || parsed < 1) {
        toast.error(tx("Max uses must be a whole number greater than zero, or blank for unlimited."));
        return;
      }
      maxUses = parsed;
    }
    const common = {
      code,
      label: form.label.trim() || undefined,
      discountType: form.discountType,
      minSubtotalCents,
      maxUses,
      startsAt: form.startsAt ? new Date(`${form.startsAt}T00:00:00`) : null,
      endsAt: form.endsAt ? new Date(`${form.endsAt}T23:59:59`) : null,
      active: form.active,
      affiliateId: form.affiliateId === "all" ? null : Number(form.affiliateId),
    };
    if (form.discountType === "percent") {
      const percentOff = Number(form.percentOff);
      if (!Number.isFinite(percentOff) || percentOff <= 0 || percentOff > 100) {
        toast.error(tx("Percent off must be greater than 0 and at most 100."));
        return;
      }
      if (initial) {
        updateCoupon.mutate({ id: initial.id, ...common, percentOff, amountOffCents: null });
      } else {
        createCoupon.mutate({ ...common, percentOff });
      }
      return;
    }
    const amountOffCents = dollarsToCents(form.amountOff);
    if (!amountOffCents || amountOffCents < 1) {
      toast.error(tx("Enter a fixed discount of at least $0.01."));
      return;
    }
    if (initial) {
      updateCoupon.mutate({ id: initial.id, ...common, percentOff: null, amountOffCents });
    } else {
      createCoupon.mutate({ ...common, amountOffCents });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? tx("Edit {0}", { "0": initial.code }) : tx("New coupon code")}</DialogTitle>
          <DialogDescription>
            {tx("Coupons discount merchandise only. Sales tax is calculated after the discount, and the code never changes catalog prices.")}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="coupon-code">{tx("Code")}</Label>
            <Input
              id="coupon-code"
              value={form.code}
              onChange={(event) => set("code", event.target.value.toUpperCase())}
              placeholder={tx("WELCOME10")}
              maxLength={64}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coupon-label">{tx("Label (shown at checkout)")}</Label>
            <Input
              id="coupon-label"
              value={form.label}
              onChange={(event) => set("label", event.target.value)}
              placeholder={tx("Welcome 10% off")}
              maxLength={128}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{tx("Discount type")}</Label>
            <Select
              value={form.discountType}
              onValueChange={(value) => set("discountType", value as CouponForm["discountType"])}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percent">{tx("Percent off")}</SelectItem>
                <SelectItem value="fixed_amount">{tx("Fixed amount off")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coupon-value">
              {form.discountType === "percent" ? tx("Percent off") : tx("Amount off (USD)")}
            </Label>
            {form.discountType === "percent" ? (
              <Input
                id="coupon-value"
                type="number"
                min="0.01"
                max="100"
                step="0.01"
                value={form.percentOff}
                onChange={(event) => set("percentOff", event.target.value)}
              />
            ) : (
              <Input
                id="coupon-value"
                type="number"
                min="0.01"
                step="0.01"
                value={form.amountOff}
                onChange={(event) => set("amountOff", event.target.value)}
              />
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="coupon-min">{tx("Minimum merchandise (USD)")}</Label>
            <Input
              id="coupon-min"
              type="number"
              min="0"
              step="0.01"
              value={form.minSubtotal}
              onChange={(event) => set("minSubtotal", event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coupon-max">{tx("Max uses (blank = unlimited)")}</Label>
            <Input
              id="coupon-max"
              type="number"
              min="1"
              step="1"
              value={form.maxUses}
              onChange={(event) => set("maxUses", event.target.value)}
              placeholder={tx("Unlimited")}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{tx("Store")}</Label>
            <Select value={form.affiliateId} onValueChange={(value) => set("affiliateId", value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tx("All storefronts")}</SelectItem>
                {stores.map((store) => (
                  <SelectItem key={store.id} value={String(store.id)}>
                    {store.storeName} ({store.slug})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end gap-2 pb-1">
            <Switch checked={form.active} onCheckedChange={(checked) => set("active", checked)} id="coupon-active" />
            <Label htmlFor="coupon-active">{tx("Active")}</Label>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="coupon-start">{tx("Starts (optional)")}</Label>
            <Input
              id="coupon-start"
              type="date"
              value={form.startsAt}
              onChange={(event) => set("startsAt", event.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="coupon-end">{tx("Ends (optional)")}</Label>
            <Input
              id="coupon-end"
              type="date"
              value={form.endsAt}
              onChange={(event) => set("endsAt", event.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>{tx("Cancel")}</Button>
          <Button onClick={save} disabled={busy}>
            {busy ? <Spinner className="mr-2 h-4 w-4" /> : null}
            {initial ? tx("Save coupon") : tx("Create coupon")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function CouponsAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const coupons = trpc.coupons.adminList.useQuery(undefined, { retry: false });
  const stores = trpc.affiliates.adminSwitcherList.useQuery(undefined, { retry: false });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CouponRow | null>(null);
  const [testCode, setTestCode] = useState("");
  const [testSubtotal, setTestSubtotal] = useState("100.00");
  const [testStore, setTestStore] = useState("all");
  const [testBusy, setTestBusy] = useState(false);
  const [testResult, setTestResult] = useState<
    | { valid: true; code: string; label: string; amountOffCents: number; discountType: string }
    | { valid: false; code: string; message: string }
    | null
  >(null);

  const storeList = (stores.data ?? []) as StoreOption[];
  const storeById = useMemo(() => new Map(storeList.map((store) => [store.id, store])), [storeList]);

  const deleteCoupon = trpc.coupons.adminDelete.useMutation({
    onSuccess: () => {
      void utils.coupons.adminList.invalidate();
      toast.success(tx("Coupon deleted"));
    },
    onError: (error) => toast.error(error.message),
  });

  const toggleCoupon = trpc.coupons.adminUpdate.useMutation({
    onSuccess: () => {
      void utils.coupons.adminList.invalidate();
    },
    onError: (error) => toast.error(error.message),
  });

  const runTest = async () => {
    const subtotal = Number(testSubtotal);
    if (!testCode.trim()) {
      toast.error(tx("Enter a coupon code to test."));
      return;
    }
    if (!Number.isFinite(subtotal) || subtotal < 0) {
      toast.error(tx("Enter a valid merchandise subtotal."));
      return;
    }
    setTestBusy(true);
    try {
      const store = testStore === "all" ? undefined : storeById.get(Number(testStore))?.slug;
      const result = await utils.coupons.validate.fetch({
        code: testCode.trim(),
        subtotalCents: Math.round(subtotal * 100),
        ...(store ? { storeScope: store } : {}),
      });
      setTestResult(result as typeof testResult);
    } catch (error) {
      setTestResult({
        valid: false,
        code: testCode.trim().toUpperCase(),
        message: error instanceof Error ? error.message : "The test could not run.",
      });
    } finally {
      setTestBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-bold">{tx("Coupon codes")}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {tx("Create checkout codes, limit them to one storefront, and test the exact amount a shopper will see. An order records the\n            code and discount, and payment links and Stripe both charge the discounted merchandise.")}
          </p>
        </div>
        <Button onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus className="mr-2 h-4 w-4" /> {tx("New coupon")}
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><Tag className="h-4 w-4" /> {tx("All coupon codes")}</CardTitle>
        </CardHeader>
        <CardContent>
          {coupons.isLoading ? (
            <div className="flex justify-center py-10"><Spinner className="h-6 w-6 text-primary" /></div>
          ) : coupons.error ? (
            <p className="py-6 text-sm text-destructive">{tx("Could not load coupons:")} {coupons.error.message}</p>
          ) : !coupons.data || coupons.data.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              {tx("No coupon codes yet. Create one and use the tester below before sending it to a customer.")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{tx("Code")}</TableHead>
                    <TableHead>{tx("Discount")}</TableHead>
                    <TableHead>{tx("Store")}</TableHead>
                    <TableHead>{tx("Minimum")}</TableHead>
                    <TableHead>{tx("Uses")}</TableHead>
                    <TableHead>{tx("Window")}</TableHead>
                    <TableHead>{tx("Status")}</TableHead>
                    <TableHead className="text-right">{tx("Actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(coupons.data as CouponRow[]).map((coupon) => {
                    const store = coupon.affiliateId == null ? null : storeById.get(coupon.affiliateId);
                    return (
                      <TableRow key={coupon.id}>
                        <TableCell>
                          <p className="font-mono font-semibold">{coupon.code}</p>
                          {coupon.label ? <p className="text-xs text-muted-foreground">{coupon.label}</p> : null}
                        </TableCell>
                        <TableCell>{coupon.valueLabel}</TableCell>
                        <TableCell className="text-sm">
                          {coupon.affiliateId == null ? tx("All stores") : store?.storeName ?? tx("Store #{0}", { "0": coupon.affiliateId })}
                        </TableCell>
                        <TableCell className="text-sm tabular-nums">
                          {coupon.minSubtotalCents > 0 ? tx("${0}", { "0": moneyFromCents(coupon.minSubtotalCents) }) : "—"}
                        </TableCell>
                        <TableCell className="text-sm tabular-nums">
                          {coupon.timesUsed}{coupon.maxUses == null ? "" : tx(" / {0}", { "0": coupon.maxUses })}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {coupon.startsAt ? dateInput(coupon.startsAt) : tx("Any time")} → {coupon.endsAt ? dateInput(coupon.endsAt) : tx("No end")}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusVariant(coupon.status)} className="capitalize">{coupon.status}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleCoupon.mutate({ id: coupon.id, active: !coupon.active })}
                              disabled={toggleCoupon.isPending}
                            >
                              {coupon.active ? tx("Pause") : tx("Activate")}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={tx("Edit {0}", { "0": coupon.code })}
                              onClick={() => { setEditing(coupon); setDialogOpen(true); }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={tx("Delete {0}", { "0": coupon.code })}
                              onClick={() => {
                                if (window.confirm(tx("Delete coupon {0}? Existing orders keep their discount.", { "0": coupon.code }))) {
                                  deleteCoupon.mutate({ id: coupon.id });
                                }
                              }}
                              disabled={deleteCoupon.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base"><FlaskConical className="h-4 w-4" /> {tx("Test a coupon")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {tx("Runs the same public validation the cart uses. It never records a use or creates an order.")}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="test-code">{tx("Code")}</Label>
              <Input
                id="test-code"
                value={testCode}
                onChange={(event) => setTestCode(event.target.value.toUpperCase())}
                placeholder={tx("WELCOME10")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="test-subtotal">{tx("Merchandise subtotal (USD)")}</Label>
              <Input
                id="test-subtotal"
                type="number"
                min="0"
                step="0.01"
                value={testSubtotal}
                onChange={(event) => setTestSubtotal(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{tx("Store")}</Label>
              <Select value={testStore} onValueChange={setTestStore}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("Old Guys Cabinetry / any store")}</SelectItem>
                  {storeList.map((store) => (
                    <SelectItem key={store.id} value={String(store.id)}>
                      {store.storeName} ({store.slug})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => void runTest()} disabled={testBusy}>
              {testBusy ? <Spinner className="mr-2 h-4 w-4" /> : <FlaskConical className="mr-2 h-4 w-4" />}
              {tx("Run test")}
            </Button>
            {testResult ? (
              testResult.valid ? (
                <div className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                  <strong>{testResult.code}</strong> {tx("is valid:")} {testResult.label} {tx("takes")}{" "}
                  <strong>${(testResult.amountOffCents / 100).toFixed(2)}</strong> {tx("off a $")}{Number(testSubtotal || 0).toFixed(2)} {tx("merchandise subtotal.")}
                </div>
              ) : (
                <div className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                  {testResult.message}
                </div>
              )
            ) : null}
          </div>
        </CardContent>
      </Card>

      {dialogOpen ? (
        <CouponDialog
          open={dialogOpen}
          onClose={() => { setDialogOpen(false); setEditing(null); }}
          initial={editing}
          stores={storeList}
        />
      ) : null}
    </div>
  );
}
