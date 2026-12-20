import { useState } from "react";
import { useLocation } from "wouter";
import { AlertTriangle, ArrowLeft, Building2, CheckCircle2, Save } from "lucide-react";
import { toast } from "sonner";
import { multiUnitApi } from "@/lib/multiUnitApi";
import type { MultiUnitPlanTakeoff } from "@shared/multiUnitBuilder";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export interface MultiUnitReviewIssue {
  title: string;
  description?: string;
}

/**
 * The normal Designer's bridge into an open Multi-Unit Builder floor plan.
 * It never replaces the Designer: it only adds "Save to project" and carries
 * the current plan, takeoff and NKBA review back to the project.
 */
export function MultiUnitDesignerBar({
  projectId,
  roomId,
  snapshot,
  takeoff,
  conflictCount,
  nkbaAttentionFindings,
}: {
  projectId: number;
  roomId: number;
  snapshot: Record<string, unknown>;
  takeoff: MultiUnitPlanTakeoff;
  conflictCount: number;
  nkbaAttentionFindings: MultiUnitReviewIssue[];
}) {
  const [, navigate] = useLocation();
  const [issuesOpen, setIssuesOpen] = useState(false);
  const context = multiUnitApi.getDesignerContext.useQuery({ projectId, roomId }, { retry: false });
  const save = multiUnitApi.saveFloorPlanDesign.useMutation({
    onSuccess: (result: { kitchenDesignId: number; totalQuantity: number; bathroomFixtureCount?: number }) => {
      const fixtureCount = result.bathroomFixtureCount ?? 0;
      toast.success("Saved to the Multi-Unit Builder project", {
        description: `${result.totalQuantity} cabinet piece${result.totalQuantity === 1 ? "" : "s"}${fixtureCount > 0 ? ` + ${fixtureCount} bathroom fixture${fixtureCount === 1 ? "" : "s"}` : ""} saved on this floor plan.`,
      });
      navigate(`/multi-unit-builder/${projectId}?tab=rollup`);
    },
    onError: (error: { message?: string }) => {
      toast.error(error.message || "Could not save this plan to the project.");
    },
  });
  const blocked = conflictCount > 0 || nkbaAttentionFindings.length > 0;
  const contextData = context.data as {
    projectName?: string;
    planName?: string;
    roomName?: string;
    roomType?: string;
    unitCount?: number;
    canSave?: boolean;
    hasDesign?: boolean;
    projectStatus?: string;
  } | undefined;
  const canSave = contextData?.canSave === true;
  const issueCount = nkbaAttentionFindings.length + (conflictCount > 0 ? 1 : 0);

  const backToProject = () => navigate(`/multi-unit-builder/${projectId}`);
  const saveToProject = () => {
    if (blocked) {
      setIssuesOpen(true);
      return;
    }
    save.mutate({ projectId, roomId, snapshot, takeoff });
  };

  return (
    <>
      <div
        data-testid="multi-unit-designer-bar"
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-300/70 bg-[#142033] px-3 py-2 text-white"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-300 text-[#142033]">
            <Building2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-200">Multi-Unit Builder</p>
            <p className="truncate text-sm font-semibold">
              {contextData?.projectName ?? "Project"} <span className="font-normal text-slate-400">/</span>{" "}
              {contextData?.planName ?? "Floor plan"} <span className="font-normal text-slate-400">/</span>{" "}
              {contextData?.roomName ?? "Room"}
              {contextData?.unitCount != null ? <span className="ml-2 font-normal text-slate-400">{contextData.unitCount} units</span> : null}
            </p>
          </div>
          {contextData?.canSave === false && (
            <Badge variant="outline" className="border-white/20 bg-white/5 text-slate-200">
              Project lock{contextData.projectStatus ? ` · ${contextData.projectStatus.replace(/_/g, " ")}` : ""}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {issueCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-amber-300/50 bg-transparent text-amber-100 hover:bg-amber-300/10 hover:text-amber-50"
              onClick={() => setIssuesOpen(true)}
            >
              <AlertTriangle className="mr-1.5 h-3.5 w-3.5" /> {issueCount} item{issueCount === 1 ? "" : "s"} to resolve
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-slate-200 hover:bg-white/10 hover:text-white"
            onClick={backToProject}
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Project
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-amber-400 text-[#142033] hover:bg-amber-300"
            disabled={!canSave || blocked || save.isPending || context.isLoading}
            onClick={saveToProject}
          >
            {save.isPending ? <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 animate-pulse" /> : <Save className="mr-1.5 h-3.5 w-3.5" />}
            {save.isPending ? "Saving…" : "Save to project"}
          </Button>
        </div>
      </div>
      <Dialog open={issuesOpen} onOpenChange={setIssuesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">Resolve the plan before it can be saved</DialogTitle>
            <DialogDescription>
              The normal Designer's physical conflict checks and NKBA rules engine stay in force for Multi-Unit Builder plans.
              Fix these in the layout, then save the floor plan to the project.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[52vh] space-y-2 overflow-y-auto">
            {conflictCount > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <p className="text-sm font-semibold text-red-900">
                  {conflictCount} physical conflict{conflictCount === 1 ? "" : "s"}
                </p>
                <p className="mt-1 text-xs leading-5 text-red-800">
                  A cabinet, door, drawer or appliance is blocked. Move or remove the conflicting item until the Designer reports no conflicts.
                </p>
              </div>
            )}
            {nkbaAttentionFindings.map((finding, index) => (
              <div key={`${finding.title}-${index}`} className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-950">{finding.title}</p>
                {finding.description ? <p className="mt-1 text-xs leading-5 text-amber-900/80">{finding.description}</p> : null}
              </div>
            ))}
            {issueCount === 0 && (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                There are no open items. You can save this plan to the project.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIssuesOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
