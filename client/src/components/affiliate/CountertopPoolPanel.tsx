import { useMemo, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, Plus, Truck } from "lucide-react";

type PoolJob = {
  id: number;
  customerName: string;
  address: string | null;
  zip: string | null;
  signedOffAt: string | Date;
  status: "signed" | "paid" | "cancelled";
  paidAt: string | Date | null;
  paymentDeadline: string | Date | null;
};

type Pool = {
  id: number;
  slug: string;
  name: string;
  state: string;
  status: "filling" | "payment" | "ordered" | "delivered";
  targetWeek: string | null;
  confirmedDate: string | null;
  halfTruckSlabs: number;
  fullTruckSlabs: number;
  bufferSlabs: number;
  signed: number;
  paid: number;
  counted: number;
  remainingToHalf: number;
  remainingToFull: number;
  remainingToBuffer: number;
  paidToHalf: number;
  paidToFull: number;
  yourSigned?: number;
  yourPaid?: number;
  yourJobs?: PoolJob[];
};

function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function statusLabel(status: PoolJob["status"]): string {
  if (status === "paid") return "Paid";
  if (status === "cancelled") return "Cancelled";
  return "Signed";
}

export default function CountertopPoolPanel() {
  const api = trpc as unknown as {
    countertopPool: {
      listPools: { useQuery: () => { data?: Pool[]; isLoading: boolean } };
      myPool: {
        useQuery: (
          input: { poolId: number },
          options: { enabled: boolean },
        ) => { data?: Pool; isLoading: boolean; refetch: () => unknown };
      };
      addJob: { useMutation: (options: { onSuccess: () => void; onError: (error: { message?: string }) => void }) => { mutate: (input: Record<string, unknown>) => void; isPending: boolean } };
      cancelJob: { useMutation: (options: { onSuccess: () => void; onError: (error: { message?: string }) => void }) => { mutate: (input: { jobId: number }) => void } };
    };
    useUtils: () => { countertopPool: { listPools: { invalidate: () => unknown }; myPool: { invalidate: () => unknown } } };
  };

  const utils = api.useUtils();
  const poolsQuery = api.countertopPool.listPools.useQuery();
  const pools = poolsQuery.data ?? [];
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const poolId = selectedId ?? pools[0]?.id ?? null;
  const poolQuery = api.countertopPool.myPool.useQuery(
    { poolId: poolId ?? 0 },
    { enabled: poolId != null },
  );
  const pool = poolQuery.data;

  const [dialogOpen, setDialogOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [address, setAddress] = useState("");
  const [zip, setZip] = useState("");

  function refresh() {
    void utils.countertopPool.listPools.invalidate();
    void utils.countertopPool.myPool.invalidate();
  }

  const addJob = api.countertopPool.addJob.useMutation({
    onSuccess: () => {
      toast.success("Countertop job added to the pool");
      setDialogOpen(false);
      setCustomerName("");
      setAddress("");
      setZip("");
      refresh();
    },
    onError: (error) => toast.error(error.message || "Could not add the job"),
  });

  const cancelJob = api.countertopPool.cancelJob.useMutation({
    onSuccess: () => {
      toast.success("Job removed from the pool");
      refresh();
    },
    onError: (error) => toast.error(error.message || "Could not remove the job"),
  });

  const progress = useMemo(() => {
    if (!pool) return 0;
    return Math.min(100, Math.round((pool.counted / pool.fullTruckSlabs) * 100));
  }, [pool]);

  if (poolsQuery.isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading countertop pools…
      </div>
    );
  }

  if (pools.length === 0) {
    return (
      <div className="max-w-3xl space-y-3">
        <h1 className="font-serif text-2xl font-bold">Countertop Pool</h1>
        <p className="text-muted-foreground">
          No open countertop pool in your market yet. When one opens, signed countertop jobs you add count toward the next slab truck.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-primary" />
          <h1 className="font-serif text-2xl font-bold">Countertop Pool</h1>
        </div>
        <p className="mt-2 text-muted-foreground">
          Signed countertop jobs in your market fill one slab truck. No deposit — a job counts only after the customer who bought the cabinets signs off.
        </p>
      </div>

      {pools.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {pools.map((option) => (
            <Button
              key={option.id}
              type="button"
              size="sm"
              variant={option.id === poolId ? "default" : "outline"}
              onClick={() => setSelectedId(option.id)}
            >
              {option.name}
            </Button>
          ))}
        </div>
      )}

      {poolQuery.isLoading && !pool ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading pool…
        </div>
      ) : pool ? (
        <>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <div className="text-sm text-muted-foreground">{pool.name} · {pool.state}</div>
                <div className="font-serif text-3xl font-bold tabular-nums">
                  {pool.counted} <span className="text-lg font-normal text-muted-foreground">of {pool.fullTruckSlabs} slabs</span>
                </div>
              </div>
              <div className="text-sm text-muted-foreground">
                {pool.remainingToHalf > 0
                  ? `${pool.remainingToHalf} more to a half truck`
                  : pool.remainingToFull > 0
                    ? `${pool.remainingToFull} more to a full truck`
                    : "Full truck reached"}
              </div>
            </div>
            <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-4">
              {[
                { label: "Signed", value: pool.signed },
                { label: "Paid", value: pool.paid },
                { label: "Your signed", value: pool.yourSigned ?? 0 },
                { label: "Your paid", value: pool.yourPaid ?? 0 },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-border bg-background p-3">
                  <div className="text-xs text-muted-foreground">{item.label}</div>
                  <div className="text-xl font-semibold tabular-nums">{item.value}</div>
                </div>
              ))}
            </div>
            {pool.status === "payment" && (
              <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Target week: {pool.targetWeek ?? "to be announced"}. Payment is due once we confirm the delivery date; the countertop is final after payment and the slab cut.
              </p>
            )}
            {pool.status === "ordered" && pool.confirmedDate && (
              <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                Delivery date confirmed: {pool.confirmedDate}.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">Your jobs</h2>
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" /> Add signed job
            </Button>
          </div>

          {pool.yourJobs && pool.yourJobs.length > 0 ? (
            <div className="rounded-xl border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>ZIP</TableHead>
                    <TableHead>Signed</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment due</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pool.yourJobs.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell>
                        <div className="font-medium">{job.customerName}</div>
                        {job.address && <div className="text-xs text-muted-foreground">{job.address}</div>}
                      </TableCell>
                      <TableCell>{job.zip ?? "—"}</TableCell>
                      <TableCell>{formatDate(job.signedOffAt)}</TableCell>
                      <TableCell>
                        <Badge variant={job.status === "paid" ? "default" : "secondary"}>{statusLabel(job.status)}</Badge>
                      </TableCell>
                      <TableCell>{formatDate(job.paymentDeadline)}</TableCell>
                      <TableCell className="text-right">
                        {job.status !== "cancelled" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (window.confirm(`Remove ${job.customerName} from the pool?`)) {
                                cancelJob.mutate({ jobId: job.id });
                              }
                            }}
                          >
                            Remove
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
              You have not added a job to this pool yet. Add one after the customer signs off on the countertop.
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            Other stores see only the count. Your customers, addresses and pricing are never shown to them.
          </p>
        </>
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a signed countertop job</DialogTitle>
            <DialogDescription>
              Count this job only after the customer who bought the cabinets has signed off on the countertop. No deposit is collected here.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pool-customer">Customer name</Label>
              <Input id="pool-customer" value={customerName} onChange={(event) => setCustomerName(event.target.value)} maxLength={160} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pool-address">Address (optional)</Label>
              <Input id="pool-address" value={address} onChange={(event) => setAddress(event.target.value)} maxLength={255} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pool-zip">ZIP (optional)</Label>
              <Input id="pool-zip" value={zip} onChange={(event) => setZip(event.target.value.replace(/[^\d]/g, "").slice(0, 5))} inputMode="numeric" />
            </div>
            <Button
              className="w-full"
              disabled={addJob.isPending || customerName.trim().length < 2}
              onClick={() => {
                if (!poolId) return;
                addJob.mutate({
                  poolId,
                  customerName: customerName.trim(),
                  address: address.trim() || undefined,
                  zip: zip.trim() || undefined,
                });
              }}
            >
              {addJob.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add to pool"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
