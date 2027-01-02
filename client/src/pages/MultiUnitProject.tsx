import { useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearch } from "wouter";
import {
  ArrowLeft, Building2, Check, FileSpreadsheet, Layers, Palette, Pencil,
  Settings2, ShieldCheck, Split,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { multiUnitApi } from "@/lib/multiUnitApi";
import { PROJECT_TYPE_OPTIONS, formatShortDate, projectTypeLabel, statusBadgeClass } from "@/lib/multiUnitUi";
import {
  MULTI_UNIT_PROJECT_STATUSES, MULTI_UNIT_STATUS_LABELS, MULTI_UNIT_STATUS_ORDER,
  type MultiUnitProjectStatus,
} from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { FloorPlansTab } from "@/components/multiUnit/FloorPlansTab";
import { FinishTab } from "@/components/multiUnit/FinishTab";
import { BatchesTab } from "@/components/multiUnit/BatchesTab";
import { RollupTab } from "@/components/multiUnit/RollupTab";

type TabKey = "plans" | "finish" | "batches" | "rollup";

const TABS: Array<{ key: TabKey; label: string; icon: typeof Layers }> = [
  { key: "plans", label: "Floor plans", icon: Layers },
  { key: "finish", label: "Finish & door style", icon: Palette },
  { key: "batches", label: "Finish batches", icon: Split },
  { key: "rollup", label: "Roll-up & submit", icon: FileSpreadsheet },
];

function initialTabFromSearch(search: string): TabKey {
  const value = new URLSearchParams(search).get("tab");
  return value === "finish" || value === "batches" || value === "rollup" ? value : "plans";
}

export default function MultiUnitProject() {
  const params = useParams<{ id: string }>();
  const search = useSearch();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const projectId = Number(params.id);
  const [tab, setTab] = useState<TabKey>(() => initialTabFromSearch(search));
  const [editOpen, setEditOpen] = useState(false);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [totalUnitCount, setTotalUnitCount] = useState("");
  const [projectType, setProjectType] = useState("apartment");
  const projectQuery = multiUnitApi.getProject.useQuery(
    { id: projectId },
    { enabled: Number.isInteger(projectId) && projectId > 0, retry: false },
  );
  const updateProject = multiUnitApi.updateProjectInfo.useMutation({
    onSuccess: async () => {
      toast.success("Project details updated");
      setEditOpen(false);
      await projectQuery.refetch();
    },
    onError: (error: { message?: string }) => toast.error(error.message || "Could not update the project."),
  });
  const data = projectQuery.data as any;
  const requiredStatuses = useMemo(() => new Set(MULTI_UNIT_PROJECT_STATUSES), []);
  const status = data?.project?.status as MultiUnitProjectStatus | undefined;
  const currentStageIndex = status && requiredStatuses.has(status) ? MULTI_UNIT_STATUS_ORDER[status] : 0;
  const currentLabel = status ? MULTI_UNIT_STATUS_LABELS[status] : "";

  const openEdit = () => {
    if (!data) return;
    setName(data.project.name ?? "");
    setLocation(data.project.location ?? "");
    setTotalUnitCount(String(data.project.totalUnitCount ?? ""));
    setProjectType(data.project.projectType ?? "apartment");
    setEditOpen(true);
  };
  const submitEdit = () => {
    const units = Number(totalUnitCount);
    if (!name.trim() || name.trim().length < 2) {
      toast.error("Give the project a name.");
      return;
    }
    if (!Number.isInteger(units) || units < 1) {
      toast.error("Enter the total number of units.");
      return;
    }
    updateProject.mutate({
      id: projectId,
      name: name.trim(),
      location: location.trim() || null,
      totalUnitCount: units,
      projectType,
    });
  };
  const goToTab = (next: TabKey) => {
    setTab(next);
    navigate(`/multi-unit-builder/${projectId}?tab=${next}`, { replace: true });
  };
  const refetch = async () => {
    await projectQuery.refetch();
  };

  if (!Number.isInteger(projectId) || projectId <= 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card><CardContent className="p-8 text-center text-stone-700">That project link is not valid.</CardContent></Card>
      </div>
    );
  }
  if (projectQuery.isLoading) {
    return (
      <div className="min-h-screen bg-stone-50">
        <div className="mx-auto max-w-7xl space-y-5 px-4 py-8 sm:px-6">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }
  if (projectQuery.isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-8">
            <h1 className="font-serif text-2xl text-red-900">Could not open this project</h1>
            <p className="mt-2 text-sm text-red-800">{projectQuery.error?.message ?? "The project was not found or you do not have access."}</p>
            <Button asChild variant="outline" className="mt-5 border-red-300 bg-white">
              <Link href="/multi-unit-builder"><ArrowLeft className="mr-2 h-4 w-4" /> Back to projects</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { project, plans, batches, permissions } = data;
  const canApproveNow = permissions.canApproveSample || permissions.canRejectSample;
  const planTabLabel = project.projectType === "hotel" ? "Room types" : "Floor plans";
  const sampleRejected = project.sampleStatus === "rejected";

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 pb-6 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <Link href="/multi-unit-builder" className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 transition-colors hover:text-stone-900">
              <ArrowLeft className="h-4 w-4" /> All projects
            </Link>
            {user?.role === "admin" && (
              <Button asChild variant="outline" size="sm">
                <Link href="/multi-unit-builder/admin"><Settings2 className="mr-2 h-4 w-4" /> Partner settings</Link>
              </Button>
            )}
          </div>
          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-3xl text-stone-900 sm:text-4xl">{project.name}</h1>
                <Badge variant="outline" className={statusBadgeClass(status as MultiUnitProjectStatus)}>{currentLabel}</Badge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-stone-600">
                <span className="inline-flex items-center gap-1.5"><Building2 className="h-4 w-4 text-stone-400" /> {projectTypeLabel(project.projectType)}</span>
                {project.location ? <span>{project.location}</span> : null}
                <span>{Number(project.totalUnitCount).toLocaleString()} project units</span>
                <span>Updated {formatShortDate(project.updatedAt)}</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {permissions.canEditFloorPlans && (
                <Button variant="outline" onClick={openEdit}><Pencil className="mr-2 h-4 w-4" /> Edit details</Button>
              )}
              <Button onClick={() => goToTab("rollup")} className="bg-[#142033] hover:bg-[#20324c]">
                <FileSpreadsheet className="mr-2 h-4 w-4" /> View roll-up
              </Button>
            </div>
          </div>

          <div className="mt-7 overflow-x-auto pb-1">
            <ol className="flex min-w-[820px] items-start">
              {MULTI_UNIT_PROJECT_STATUSES.map((stage, index) => {
                const done = index < currentStageIndex;
                const active = index === currentStageIndex;
                return (
                  <li key={stage} className="flex flex-1 items-start">
                    <div className="flex w-full flex-col items-center">
                      <div className="flex w-full items-center">
                        <span className={`h-px flex-1 ${index === 0 ? "bg-transparent" : done ? "bg-emerald-400" : "bg-stone-200"}`} />
                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                          done ? "border-emerald-400 bg-emerald-500 text-white"
                            : active ? "border-amber-400 bg-amber-400 text-[#142033] shadow-[0_0_0_4px_rgba(251,191,36,0.16)]"
                              : "border-stone-200 bg-white text-stone-400"
                        }`}>
                          {done ? <Check className="h-4 w-4" /> : index + 1}
                        </span>
                        <span className={`h-px flex-1 ${index === MULTI_UNIT_PROJECT_STATUSES.length - 1 ? "bg-transparent" : index < currentStageIndex ? "bg-emerald-400" : "bg-stone-200"}`} />
                      </div>
                      <span className={`mt-2 px-1 text-center text-[11px] leading-4 ${active ? "font-semibold text-stone-900" : done ? "text-stone-600" : "text-stone-400"}`}>
                        {MULTI_UNIT_STATUS_LABELS[stage]}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {sampleRejected && (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-red-950">The door sample was rejected</p>
              <p className="text-sm text-red-900/75">
                {data.currentSample?.rejectionReason ? `Reason: ${data.currentSample.rejectionReason}` : "Revise the finish or door style, then Old Guys Cabinetry requests a new factory sample."}
              </p>
            </div>
            <Button size="sm" variant="outline" className="border-red-200 bg-white" onClick={() => goToTab("finish")}>
              Revise finish
            </Button>
          </div>
        )}
        {canApproveNow && (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" />
              <div>
                <p className="font-semibold text-violet-950">Your door sample has shipped</p>
                <p className="text-sm text-violet-900/75">Check the real finish against the standard, then approve or reject the sample.</p>
              </div>
            </div>
            <Button size="sm" onClick={() => goToTab("rollup")}>Review sample</Button>
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center gap-1 rounded-xl border border-stone-200 bg-white p-1">
          {TABS.map((item) => {
            const active = tab === item.key;
            const count = item.key === "plans" ? plans.length : item.key === "batches" ? batches.length : null;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => goToTab(item.key)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  active ? "bg-[#142033] text-white shadow-sm" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                }`}
              >
                <item.icon className={`h-4 w-4 ${active ? "text-amber-300" : "text-stone-400"}`} />
                {item.key === "plans" ? planTabLabel : item.label}
                {count != null && count > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${active ? "bg-white/10 text-amber-200" : "bg-stone-100 text-stone-500"}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        {tab === "plans" && <FloorPlansTab data={data} refetch={refetch} />}
        {tab === "finish" && <FinishTab data={data} refetch={refetch} />}
        {tab === "batches" && <BatchesTab data={data} refetch={refetch} />}
        {tab === "rollup" && <RollupTab data={data} refetch={refetch} />}
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Project details</DialogTitle>
            <DialogDescription>Project name, location and total units. Floor-plan unit counts are edited on each floor plan.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label htmlFor="mu-edit-name">Project name</Label>
              <Input id="mu-edit-name" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="mu-edit-location">Location</Label>
              <Input id="mu-edit-location" value={location} onChange={(event) => setLocation(event.target.value)} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="mu-edit-units">Total units</Label>
                <Input id="mu-edit-units" type="number" min={1} value={totalUnitCount} onChange={(event) => setTotalUnitCount(event.target.value)} />
              </div>
              <div className="grid gap-2">
                <Label>Project type</Label>
                <Select value={projectType} onValueChange={setProjectType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PROJECT_TYPE_OPTIONS.map((type) => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={submitEdit} disabled={updateProject.isPending}>{updateProject.isPending ? "Saving…" : "Save details"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
