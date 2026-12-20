import { useMemo, useState } from "react";
import { Layers, Pencil, Plus, Split, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { multiUnitApi } from "@/lib/multiUnitApi";
import { doorStyleOptionName } from "@/lib/multiUnitUi";
import { finishStandardLabel } from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Plan = { id: number; name: string; roomType: string; unitCount: number };
type Batch = {
  id: number;
  name: string;
  finishColorCode: string | null;
  finishName: string | null;
  finishHex: string | null;
  doorStyleId: number | null;
  doorStyleName: string | null;
  countertopProduct: { id: string; name: string; code?: string | null } | null;
  notes: string | null;
  allocations: Array<{ floorPlanId: number; units: number }>;
  totalUnits: number;
  bathroomFixtureCount: number;
};

function prettyColorCode(code: string | null | undefined): string {
  const raw = String(code ?? "").trim();
  const match = raw.match(/^SW\s*(\d+)$/i);
  return match ? `SW ${match[1]}` : raw;
}

export function BatchesTab({ data, refetch }: { data: any; refetch: () => Promise<unknown> }) {
  const { project, plans, batches, permissions } = data;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Batch | null>(null);
  const [name, setName] = useState("");
  const [finishColorCode, setFinishColorCode] = useState("");
  const [doorStyleId, setDoorStyleId] = useState("");
  const [countertopId, setCountertopId] = useState("");
  const [allocations, setAllocations] = useState<Record<number, string>>({});
  const finishOptions = multiUnitApi.finishOptions.useQuery(undefined, { staleTime: Infinity });
  const doorStylesQuery = (trpc as any).doorStyles.list.useQuery();
  const countertopsQuery = (trpc as any).surfaces.recommended.useQuery({ role: "countertop", limit: 200 }, { staleTime: 5 * 60_000 });
  const colors = (finishOptions.data?.[project.finishType]?.colors ?? []) as Array<{ code: string; name: string; hex: string }>;
  const countertops = (countertopsQuery.data ?? []) as Array<{ id: number; name: string; pelicanCode?: string | null }>;
  const styles = (doorStylesQuery.data ?? []) as Array<Record<string, unknown>>;
  const saveBatch = multiUnitApi.upsertFinishBatch.useMutation({
    onSuccess: async () => {
      toast.success(editing ? "Finish batch updated" : "Finish batch added");
      setDialogOpen(false);
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not save the batch."),
  });
  const deleteBatch = multiUnitApi.deleteFinishBatch.useMutation({
    onSuccess: async () => {
      toast.success("Finish batch removed");
      await refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not remove the batch."),
  });
  const usedByOtherBatches = useMemo(() => {
    const map = new Map<number, number>();
    for (const batch of batches as Batch[]) {
      if (editing && batch.id === editing.id) continue;
      for (const allocation of batch.allocations) {
        map.set(allocation.floorPlanId, (map.get(allocation.floorPlanId) ?? 0) + allocation.units);
      }
    }
    return map;
  }, [batches, editing]);
  const usedByAllBatches = useMemo(() => {
    const map = new Map<number, number>();
    for (const batch of batches as Batch[]) {
      for (const allocation of batch.allocations) {
        map.set(allocation.floorPlanId, (map.get(allocation.floorPlanId) ?? 0) + allocation.units);
      }
    }
    return map;
  }, [batches]);
  const openCreate = () => {
    setEditing(null);
    setName(`Finish batch ${batches.length + 1}`);
    setFinishColorCode("");
    setDoorStyleId("");
    setCountertopId("");
    setAllocations({});
    setDialogOpen(true);
  };
  const openEdit = (batch: Batch) => {
    setEditing(batch);
    setName(batch.name);
    setFinishColorCode(batch.finishColorCode ?? "");
    setDoorStyleId(batch.doorStyleId != null ? String(batch.doorStyleId) : "");
    setCountertopId(batch.countertopProduct?.id ?? "");
    setAllocations(Object.fromEntries(batch.allocations.map((allocation) => [allocation.floorPlanId, String(allocation.units)])));
    setDialogOpen(true);
  };
  const selectedCountertop = useMemo(() => {
    if (!countertopId) return null;
    const found = countertops.find((item) => String(item.id) === countertopId);
    if (found) return { id: String(found.id), name: found.name, code: found.pelicanCode ?? null };
    if (editing?.countertopProduct?.id === countertopId) return editing.countertopProduct;
    return null;
  }, [countertopId, countertops, editing]);
  const submit = () => {
    if (!name.trim()) {
      toast.error("Name this finish batch.");
      return;
    }
    saveBatch.mutate({
      projectId: project.id,
      id: editing?.id,
      name: name.trim(),
      finishColorCode: finishColorCode ? finishColorCode : null,
      doorStyleId: doorStyleId ? Number(doorStyleId) : null,
      countertopProduct: selectedCountertop,
      allocations: Object.entries(allocations)
        .map(([floorPlanId, units]) => ({ floorPlanId: Number(floorPlanId), units: Number(units) || 0 }))
        .filter((allocation) => allocation.units > 0),
    });
  };
  const remove = (batch: Batch) => {
    if (!window.confirm(`Remove finish batch "${batch.name}"? Its units return to the project finish.`)) return;
    deleteBatch.mutate({ projectId: project.id, batchId: batch.id });
  };
  const locked = !permissions.canEditBatches;
  const assignedInDialog = Object.values(allocations).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const inheritedFinish = `${prettyColorCode(project.finishColorCode)} ${project.finishColorName ?? ""}`.trim() || "Finish not chosen";
  const projectStyle = project.doorStyleName ?? "Project door style";
  const projectCountertop = data.products?.countertop?.name ?? "Project countertop";

  return (
    <div className="space-y-6">
      <Card className="border-stone-200 bg-white">
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Split className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold text-stone-900">Batch overrides are optional</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-stone-600">
                Most projects use one finish. Add a batch only when some units differ — for example 50 units in a second color.
                A batch assigns some units of a floor plan to an override; the rest of that plan keeps the project finish.
                Unit counts stay with the floor plan.
              </p>
            </div>
          </div>
          {permissions.canEditBatches && (
            <Button onClick={openCreate} className="shrink-0">
              <Plus className="mr-2 h-4 w-4" /> Add finish batch
            </Button>
          )}
        </CardContent>
      </Card>

      {locked && (
        <div className="rounded-xl border border-stone-200 bg-stone-100/70 px-4 py-3 text-sm text-stone-700">
          Batches are locked at this stage. A rejected sample returns the project to the finish and batch step.
        </div>
      )}

      <Card className="border-stone-200 bg-white">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="font-serif text-xl">Default — project finish</CardTitle>
              <CardDescription>Every unit not assigned to a batch uses these choices.</CardDescription>
            </div>
            <Badge variant="secondary" className="bg-stone-100 text-stone-700">
              {project.finishType === "paint" ? "Sherwin-Williams" : "Minwax"} · {project.finishType}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
              <p className="text-[11px] uppercase tracking-wide text-stone-500">Finish</p>
              <div className="mt-1 flex items-center gap-2">
                <span className="h-5 w-5 rounded border border-black/10" style={{ backgroundColor: project.finishColorHex ?? "#e7e5e4" }} />
                <span className="text-sm font-medium text-stone-900">{inheritedFinish}</span>
              </div>
            </div>
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
              <p className="text-[11px] uppercase tracking-wide text-stone-500">Door style</p>
              <p className="mt-1 text-sm font-medium text-stone-900">{projectStyle}</p>
            </div>
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-3">
              <p className="text-[11px] uppercase tracking-wide text-stone-500">Countertop</p>
              <p className="mt-1 text-sm font-medium text-stone-900">{projectCountertop}</p>
            </div>
          </div>
          <div className="space-y-2">
            {(plans as Plan[]).map((plan) => {
              const remaining = Math.max(0, plan.unitCount - (usedByAllBatches.get(plan.id) ?? 0));
              return (
                <div key={plan.id} className="flex items-center justify-between rounded-lg border border-stone-100 px-3 py-2 text-sm">
                  <span className="text-stone-700">{plan.name}</span>
                  <span className="font-medium tabular-nums text-stone-900">
                    {remaining} of {plan.unitCount} units
                  </span>
                </div>
              );
            })}
            {(plans as Plan[]).length === 0 && (
              <p className="text-sm text-stone-500">Add a floor plan first, then assign its unit count to a batch if needed.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {(batches as Batch[]).length === 0 ? (
        <Card className="border-dashed border-stone-300 bg-white">
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <Layers className="h-8 w-8 text-stone-400" />
            <h3 className="mt-3 font-semibold text-stone-900">No batch overrides</h3>
            <p className="mt-1 max-w-lg text-sm leading-6 text-stone-600">
              All units use the project finish. Add a batch only if some units need a different color, door style or countertop.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {(batches as Batch[]).map((batch) => (
            <Card key={batch.id} className="border-stone-200 bg-white">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="font-serif text-xl text-stone-900">{batch.name}</CardTitle>
                      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-900">
                        {batch.totalUnits} unit{batch.totalUnits === 1 ? "" : "s"}
                      </Badge>
                      {batch.bathroomFixtureCount > 0 && (
                        <Badge variant="secondary" className="bg-sky-50 text-sky-800">
                          {batch.bathroomFixtureCount} bathroom fixture{batch.bathroomFixtureCount === 1 ? "" : "s"}
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="mt-1">
                      {batch.totalUnits === 0 ? "No units assigned yet — override is saved but not in the order." : "Assigned units use this override."}
                    </CardDescription>
                  </div>
                  {permissions.canEditBatches && (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(batch)} aria-label={`Edit ${batch.name}`}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-stone-500 hover:text-red-700" onClick={() => remove(batch)} aria-label={`Remove ${batch.name}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-stone-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-stone-500">Finish</p>
                    <p className="mt-1 text-sm font-medium text-stone-900">
                      {batch.finishColorCode
                        ? `${prettyColorCode(batch.finishColorCode)} · ${colors.find((color) => color.code === batch.finishColorCode)?.name ?? batch.finishName ?? "Batch finished color"}`
                        : "Inherits project finish"}
                    </p>
                  </div>
                  <div className="rounded-lg bg-stone-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-stone-500">Door style</p>
                    <p className="mt-1 text-sm font-medium text-stone-900">{batch.doorStyleName ?? "Inherits project style"}</p>
                  </div>
                  <div className="rounded-lg bg-stone-50 p-3">
                    <p className="text-[11px] uppercase tracking-wide text-stone-500">Countertop</p>
                    <p className="mt-1 text-sm font-medium text-stone-900">{batch.countertopProduct?.name ?? "Inherits project countertop"}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {batch.allocations.map((allocation) => {
                    const plan = (plans as Plan[]).find((entry) => entry.id === allocation.floorPlanId);
                    return (
                      <Badge key={allocation.floorPlanId} variant="secondary" className="bg-stone-100 font-normal text-stone-700">
                        {plan?.name ?? `Floor plan #${allocation.floorPlanId}`} · {allocation.units} units
                      </Badge>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{editing ? "Edit finish batch" : "Add finish batch"}</DialogTitle>
            <DialogDescription>
              Give the batch a name, choose what it overrides, and assign units from the floor plans.
              Unassigned units use the project finish.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="mu-batch-name">Batch name</Label>
              <Input id="mu-batch-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Dark Navy accent units" autoFocus />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="mu-batch-color">Finish override</Label>
                <select
                  id="mu-batch-color"
                  value={finishColorCode}
                  onChange={(event) => setFinishColorCode(event.target.value)}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Inherit project finish</option>
                  {colors.map((color) => (
                    <option key={color.code} value={color.code}>
                      {prettyColorCode(color.code)} — {color.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-stone-500">{finishStandardLabel(project.finishType)} {project.finishType} colors</p>
              </div>
              <div className="grid gap-2">
                <Label>Door style override</Label>
                <Select value={doorStyleId || "inherit"} onValueChange={(value) => setDoorStyleId(value === "inherit" ? "" : value)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inherit">Inherit project style</SelectItem>
                    {styles.map((style) => (
                      <SelectItem key={String(style.id)} value={String(style.id)}>{doorStyleOptionName(style)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2">
              <Label>Countertop override</Label>
              <Select value={countertopId || "inherit"} onValueChange={(value) => setCountertopId(value === "inherit" ? "" : value)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="inherit">Inherit project countertop</SelectItem>
                  {editing?.countertopProduct && !countertops.some((item) => String(item.id) === editing.countertopProduct?.id) && (
                    <SelectItem value={editing.countertopProduct.id}>{editing.countertopProduct.name}</SelectItem>
                  )}
                  {countertops.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-xl border border-stone-200 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-stone-900">Units assigned to this batch</p>
                  <p className="text-xs text-stone-500">The batch has no unit count of its own. Each number comes out of a floor plan's units.</p>
                </div>
                <Badge variant="secondary" className="bg-stone-100 text-stone-700">{assignedInDialog} units</Badge>
              </div>
              <div className="mt-4 space-y-3">
                {(plans as Plan[]).map((plan) => {
                  const otherUsed = usedByOtherBatches.get(plan.id) ?? 0;
                  const maxForBatch = Math.max(0, plan.unitCount - otherUsed);
                  const current = Number(allocations[plan.id] ?? "");
                  const over = current > maxForBatch;
                  return (
                    <div key={plan.id} className="grid gap-2 sm:grid-cols-[1fr_150px] sm:items-center">
                      <div>
                        <p className="text-sm font-medium text-stone-900">{plan.name}</p>
                        <p className="text-xs text-stone-500">
                          {plan.unitCount} units on this plan · up to {maxForBatch} available to this batch
                        </p>
                      </div>
                      <Input
                        type="number"
                        min={0}
                        max={maxForBatch}
                        step={1}
                        disabled={maxForBatch <= 0}
                        value={allocations[plan.id] ?? ""}
                        onChange={(event) => setAllocations((currentMap) => ({
                          ...currentMap,
                          [plan.id]: event.target.value,
                        }))}
                        className={over ? "border-red-400 focus-visible:ring-red-200" : ""}
                        aria-label={`Units of ${plan.name} in this batch`}
                        placeholder="0"
                      />
                      {over && <p className="text-xs text-red-700 sm:col-start-2">Only {maxForBatch} units remain for this batch.</p>}
                    </div>
                  );
                })}
                {(plans as Plan[]).length === 0 && (
                  <p className="text-sm text-stone-500">No floor plans yet. Add a plan before assigning units to a batch.</p>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={saveBatch.isPending}>
              {saveBatch.isPending ? "Saving…" : "Save finish batch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
