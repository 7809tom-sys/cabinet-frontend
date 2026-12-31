import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { FileText, Check, Plus } from "lucide-react";
import StripeInvoicesAdmin from "@/components/admin/StripeInvoicesAdmin";
import { membershipOptionsLabel, membershipPriceLabel } from "@shared/affiliate";
import { useAdminCopy } from "@/hooks/useAdminCopy";


function money(cents: number) {
  return (cents / 100).toLocaleString(undefined, { style: "currency", currency: "USD" });
}
function fmt(d: Date | string | number | null) {
  return d ? new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";
}

export default function AffiliateInvoicesAdmin() {
  const { tx } = useAdminCopy();
  const utils = trpc.useUtils();
  const { data: invoices, isLoading } = trpc.affiliateMembership.adminListInvoices.useQuery({ status: "all" });
  const { data: affiliateList } = trpc.affiliates.adminList.useQuery();

  const [affiliateFilter, setAffiliateFilter] = useState<string>("all");
  const [createForId, setCreateForId] = useState<string>("");
  const [payFor, setPayFor] = useState<{ id: number; number: string; amountCents: number } | null>(null);
  const [payMethod, setPayMethod] = useState<"stripe" | "external_card" | "manual">("external_card");
  const [payRef, setPayRef] = useState("");

  const affiliateName = useMemo(() => {
    const m = new Map<number, string>();
    (affiliateList ?? []).forEach((a) => m.set(a.id, a.storeName));
    return m;
  }, [affiliateList]);

  const createInvoice = trpc.affiliateMembership.adminCreateInvoice.useMutation({
    onSuccess: () => {
      utils.affiliateMembership.adminListInvoices.invalidate();
      setCreateForId("");
      toast.success(tx("Invoice created"));
    },
    onError: (e) => toast.error(e.message),
  });

  const markPaid = trpc.affiliateMembership.adminMarkPaid.useMutation({
    onSuccess: () => {
      utils.affiliateMembership.adminListInvoices.invalidate();
      utils.affiliates.adminList.invalidate();
      setPayFor(null);
      setPayRef("");
      toast.success(tx("Payment recorded — membership activated for 1 year"));
    },
    onError: (e) => toast.error(e.message),
  });

  const visibleInvoices = useMemo(() => {
    const list = invoices ?? [];
    if (affiliateFilter === "all") return list;
    return list.filter((invoice) => String(invoice.affiliateId) === affiliateFilter);
  }, [affiliateFilter, invoices]);

  const totals = useMemo(() => {
    const list = visibleInvoices;
    const open = list.filter((i) => i.status === "open");
    const paid = list.filter((i) => i.status === "paid");
    return {
      openCount: open.length,
      openCents: open.reduce((s, i) => s + i.amountCents, 0),
      paidCents: paid.reduce((s, i) => s + i.amountCents, 0),
    };
  }, [visibleInvoices]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner className="h-6 w-6 text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">{tx("Outstanding")}</p>
            <p className="text-2xl font-bold">{money(totals.openCents)}</p>
            <p className="text-xs text-muted-foreground mt-1">{totals.openCount} {tx("open invoice(s)")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">{tx("Collected")}</p>
            <p className="text-2xl font-bold">{money(totals.paidCents)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">{tx("Membership prices")}</p>
            <p className="text-lg font-bold">{membershipOptionsLabel()}</p>
            <p className="text-xs text-muted-foreground mt-1">{tx("Annual invoices default to")} {membershipPriceLabel()}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6 space-y-3">
          <div>
            <label className="text-sm font-medium mb-1.5 block">{tx("Affiliate billing history")}</label>
            <Select value={affiliateFilter} onValueChange={setAffiliateFilter}>
              <SelectTrigger aria-label={tx("Filter affiliate billing")}>
                <SelectValue placeholder={tx("All affiliates")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{tx("All affiliates")}</SelectItem>
                {(affiliateList ?? []).map((affiliate) => (
                  <SelectItem key={affiliate.id} value={String(affiliate.id)}>
                    {affiliate.storeName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-2 text-xs text-muted-foreground">
              {tx("The table below is the internal membership ledger (")}{membershipOptionsLabel()}{tx("). Stripe charges for that affiliate, including\n              customer orders and any membership payment recorded with a Stripe id, are in the payment history under it.\n              Card checkout writes paid, active, past-due, and canceled status from Stripe. Manual entry is still available.")}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6 flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex-1">
            <label className="text-sm font-medium mb-1.5 block">{tx("Generate annual invoice for affiliate")}</label>
            <Select value={createForId} onValueChange={setCreateForId}>
              <SelectTrigger>
                <SelectValue placeholder={tx("Choose an affiliate…")} />
              </SelectTrigger>
              <SelectContent>
                {(affiliateList ?? []).map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.storeName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            className="gap-1.5"
            disabled={!createForId || createInvoice.isPending}
            onClick={() => createInvoice.mutate({ affiliateId: Number(createForId) })}
          >
            <Plus className="h-4 w-4" /> {tx("Create")} {membershipPriceLabel()} {tx("invoice")}
          </Button>
        </CardContent>
      </Card>

      {visibleInvoices.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
          {tx("No membership invoices yet. Generate one above, or an affiliate can request theirs from their\n          partner dashboard.")}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{tx("Invoice #")}</TableHead>
                  <TableHead>{tx("Affiliate")}</TableHead>
                  <TableHead>{tx("Issued")}</TableHead>
                  <TableHead className="text-right">{tx("Amount")}</TableHead>
                  <TableHead>{tx("Status")}</TableHead>
                  <TableHead>{tx("Term ends")}</TableHead>
                  <TableHead className="text-right">{tx("Action")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleInvoices.map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-mono text-xs">{inv.invoiceNumber}</TableCell>
                    <TableCell>{affiliateName.get(inv.affiliateId) ?? tx("#{0}", { "0": inv.affiliateId })}</TableCell>
                    <TableCell className="text-muted-foreground">{fmt(inv.issuedAt)}</TableCell>
                    <TableCell className="text-right font-semibold">{money(inv.amountCents)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={inv.status === "paid" ? "default" : inv.status === "void" ? "destructive" : "outline"}
                        className="capitalize"
                      >
                        {inv.status}
                      </Badge>
                      {inv.status === "paid" && (
                        <span className="block text-xs text-muted-foreground mt-0.5 capitalize">
                          {inv.paymentMethod.replace("_", " ")}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{fmt(inv.periodEnd)}</TableCell>
                    <TableCell className="text-right">
                      {inv.status === "open" ? (
                        <Button
                          size="sm"
                          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                          onClick={() => {
                            setPayFor({ id: inv.id, number: inv.invoiceNumber, amountCents: inv.amountCents });
                            setPayMethod("external_card");
                            setPayRef("");
                          }}
                        >
                          <Check className="h-3.5 w-3.5" /> {tx("Record payment")}
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">{fmt(inv.paidAt)}</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!payFor} onOpenChange={(o) => !o && setPayFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{tx("Record payment —")} {payFor?.number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {tx("Recording")} {payFor ? money(payFor.amountCents) : ""} {tx("activates this affiliate's membership for one\n              year from today.")}
            </p>
            <div>
              <label className="text-sm font-medium mb-1.5 block">{tx("Payment method")}</label>
              <Select value={payMethod} onValueChange={(v) => setPayMethod(v as typeof payMethod)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="external_card">{tx("Credit card (our processor)")}</SelectItem>
                  <SelectItem value="stripe">{tx("Stripe")}</SelectItem>
                  <SelectItem value="manual">{tx("Manual / check / other")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block">{tx("Reference (optional)")}</label>
              <Input
                placeholder={tx("Last 4, txn id, or memo")}
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPayFor(null)}>
              {tx("Cancel")}
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={markPaid.isPending}
              onClick={() =>
                payFor &&
                markPaid.mutate({
                  invoiceId: payFor.id,
                  paymentMethod: payMethod,
                  paymentRef: payRef || undefined,
                })
              }
            >
              {markPaid.isPending ? tx("Saving…") : tx("Confirm payment")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <StripeInvoicesAdmin
        embedded
        lockAffiliate
        affiliateId={affiliateFilter === "all" ? undefined : Number(affiliateFilter)}
      />
    </div>
  );
}
